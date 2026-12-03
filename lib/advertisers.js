'use strict';
/*
 * المعلنون: تسجيل الملاك والوسطاء، وإضافة إعلاناتهم بأنفسهم، ومراجعة الإدارة لها.
 * الإعلان لا يُعرض للعامة إلا بعد اعتماد حساب المعلن وتحقق الإدارة من ترخيص الإعلان
 * في صفحة الهيئة العامة للعقار. التحقق يدوي، ولا يُنسخ أي محتوى من موقع الهيئة.
 */
const crypto = require('crypto');

module.exports = function createAdvertisers(ctx) {
  const { pool, json, readJson, text, PHONE, EMAIL, notify, sign, hashPassword, checkPassword, strong, loginBlocked, limited, DUMMY_HASH } = ctx;

  const SESSION_HOURS = 72;
  const MAX_PHOTOS = 8;
  const UNIT_TYPES = ['studio', 'apartment', 'villa', 'floor', 'annex'];
  const REPORT_REASONS = ['unavailable', 'wrong_price', 'photos_mismatch', 'wrong_location', 'misleading', 'violates_reality', 'duplicate', 'advertiser_issue', 'other'];
  const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));
  const int = (v, min, max) => { const n = Number(v); return Number.isInteger(n) && n >= min && n <= max ? n : null; };
  const money = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 && n < 10000000 ? Math.round(n * 100) / 100 : null; };
  const list = (v) => (Array.isArray(v) ? v : String(v || '').split(/[،,\n]/)).map((s) => String(s).trim().slice(0, 60)).filter(Boolean).slice(0, 12);
  const bad = (res, msg) => json(res, 400, { error: msg });
  const riyadhToday = () => new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);
  const localPhone = (p) => String(p || '').replace(/[^\d+]/g, '').replace(/^\+?966/, '0');
  const fingerprint = (u) => crypto.createHash('sha256').update(u.pass).digest('base64url').slice(0, 16);
  const cookie = (value, maxAge) => 'ss_adv=' + value + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + maxAge;
  const newSession = (u) => { const head = u.id + '.' + (Date.now() + SESSION_HOURS * 3600 * 1000); return head + '.' + sign('adv.' + head + '.' + fingerprint(u)); };
  const pub = (u) => ({
    id: u.id, name: u.name, phone: u.phone, email: u.email, capacity: u.capacity, fal_license: u.fal_license,
    status: u.status, review_note: u.status === 'approved' ? null : u.review_note, identity_verified: !!u.identity_verified_at,
  });
  const COLS = 'id::int as id, name, phone, email, capacity, fal_license, status, review_note, identity_verified_at, pass';

  async function current(req) {
    const m = /(?:^|;\s*)ss_adv=([^;]+)/.exec(req.headers.cookie || '');
    if (!m) return null;
    const [id, exp, mac] = m[1].split('.');
    if (!mac || !/^\d{1,9}$/.test(id || '') || !/^\d+$/.test(exp || '') || Number(exp) < Date.now()) return null;
    const r = await pool.query('select ' + COLS + ' from advertisers where id = $1', [Number(id)]);
    if (!r.rowCount) return null;
    const a = Buffer.from(mac), b = Buffer.from(sign('adv.' + id + '.' + exp + '.' + fingerprint(r.rows[0])));
    return a.length === b.length && crypto.timingSafeEqual(a, b) ? r.rows[0] : null;
  }

  /* المعلن يختار الحي من قائمة أحياء جدة المعتمدة، ولا يضيف أحياء جديدة */
  async function districtId(name) {
    if (!name) return null;
    const r = await pool.query(
      `select d.id from districts d join cities c on c.id = d.city_id where c.name_ar = 'جدة' and d.name_ar = $1`, [name.replace(/^حي\s+/, '')]);
    return r.rows[0] ? r.rows[0].id : null;
  }

  /* ───── الحساب ───── */
  async function register(req, res) {
    if (limited(req)) return json(res, 429, { error: 'محاولات كثيرة، حاول بعد قليل' });
    const b = await readJson(req);
    const name = text(b.name, 80), phone = localPhone(b.phone);
    if (!name || name.length < 3) return bad(res, 'اكتب اسمك الكامل');
    if (!/^05\d{8}$/.test(phone)) return bad(res, 'رقم الجوال 10 أرقام تبدأ بـ05');
    const email = b.email ? String(b.email).trim().toLowerCase() : null;
    if (!email) return bad(res, 'اكتب بريدك الإلكتروني');
    if (!EMAIL.test(email)) return bad(res, 'البريد الإلكتروني غير صحيح');
    if (!['owner', 'broker'].includes(b.capacity)) return bad(res, 'اختر صفتك: مالك أو وسيط عقاري');
    const fal = text(b.fal_license, 20);
    if (b.capacity === 'broker' && !/^\d{10}$/.test(fal || '')) return bad(res, 'رقم رخصة فال 10 أرقام');
    if (!strong(b.password)) return bad(res, 'كلمة المرور 10 أحرف على الأقل');
    if (b.accept !== true) return bad(res, 'الموافقة على الشروط والأحكام وسياسة الخصوصية مطلوبة');
    const r = await pool.query(
      `insert into advertisers (name, phone, email, capacity, fal_license, pass) values ($1,$2,$3,$4,$5,$6)
       on conflict (phone) do nothing returning ` + COLS,
      [name, phone, email, b.capacity, b.capacity === 'broker' ? fal : null, await hashPassword(b.password)]);
    if (!r.rowCount) return bad(res, 'هذا الجوال مسجل من قبل، سجّل الدخول');
    res.setHeader('Set-Cookie', cookie(newSession(r.rows[0]), SESSION_HOURS * 3600));
    notify(['معلن جديد بانتظار الاعتماد في شهري ستاي', 'الصفة: ' + (b.capacity === 'broker' ? 'وسيط عقاري' : 'مالك')]);
    return json(res, 201, { ok: true, me: pub(r.rows[0]) });
  }

  async function login(req, res) {
    const gate = loginBlocked(req);
    if (gate.blocked) return json(res, 429, { error: 'محاولات كثيرة، حاول بعد ربع ساعة' });
    const b = await readJson(req);
    const r = await pool.query('select ' + COLS + ' from advertisers where phone = $1', [localPhone(b.phone)]);
    const ok = await checkPassword(b.password, r.rowCount ? r.rows[0].pass : DUMMY_HASH);
    if (!r.rowCount || !ok) { gate.fail(); return json(res, 401, { error: 'رقم الجوال أو كلمة المرور غير صحيحة' }); }
    res.setHeader('Set-Cookie', cookie(newSession(r.rows[0]), SESSION_HOURS * 3600));
    pool.query('update advertisers set last_login = now() where id = $1', [r.rows[0].id]).catch(() => {});
    return json(res, 200, { ok: true, me: pub(r.rows[0]) });
  }

  async function updateMe(req, res, me) {
    const b = await readJson(req);
    const name = text(b.name, 80);
    const email = b.email ? String(b.email).trim().toLowerCase() : null;
    if (!email) return bad(res, 'اكتب بريدك الإلكتروني');
    if (!EMAIL.test(email)) return bad(res, 'البريد الإلكتروني غير صحيح');
    if (b.new_password) {
      if (!(await checkPassword(b.current_password, me.pass))) return bad(res, 'كلمة المرور الحالية غير صحيحة');
      if (!strong(b.new_password)) return bad(res, 'كلمة المرور الجديدة 10 أحرف على الأقل');
      me.pass = await hashPassword(b.new_password);
      await pool.query('update advertisers set pass = $1 where id = $2', [me.pass, me.id]);
      res.setHeader('Set-Cookie', cookie(newSession(me), SESSION_HOURS * 3600));
    }
    await pool.query('update advertisers set name = coalesce($1, name), email = $2 where id = $3', [name, email, me.id]);
    return json(res, 200, { ok: true });
  }

  /* ───── إعلانات المعلن ───── */
  const AD_COLS = `l.id::int as id, l.title, l.unit_type, l.beds, l.baths, l.area_m2, l.furnished, l.monthly_price::float8 as monthly_price,
    l.price_includes, l.price_excludes, l.min_months, l.max_months, l.available_from::text as available_from, l.description,
    l.ad_license_number, l.ad_license_expiry::text as ad_license_expiry, l.ad_license_link, (l.license_verified_at is not null) as license_verified,
    l.status, l.review_note, l.cover_url, l.photos, l.submitted_at, l.published_at, d.name_ar as district`;

  async function myAds(res, me) {
    const r = await pool.query(
      `select ${AD_COLS}, (select count(*)::int from unit_inquiries q where q.listing_id = l.id) as requests
         from listings l left join districts d on d.id = l.district_id
        where l.advertiser_ref = $1 order by l.id desc`, [me.id]);
    const d = await pool.query("select d.name_ar from districts d join cities c on c.id = d.city_id where c.name_ar = 'جدة' order by d.name_ar");
    return json(res, 200, { ads: r.rows, districts: d.rows.map((x) => x.name_ar), max_photos: MAX_PHOTOS });
  }

  function adInput(b) {
    const title = text(b.title, 120);
    if (!title || title.length < 8) return { error: 'اكتب عنوانًا واضحًا للإعلان (8 أحرف على الأقل)' };
    if (!UNIT_TYPES.includes(b.unit_type)) return { error: 'اختر نوع الوحدة' };
    const district = text(b.district, 60);
    if (!district) return { error: 'اختر الحي' };
    const price = money(b.monthly_price);
    if (!price) return { error: 'اكتب السعر الشهري بالريال' };
    const expiry = b.ad_license_expiry ? (isDate(b.ad_license_expiry) ? b.ad_license_expiry : undefined) : null;
    if (expiry === undefined) return { error: 'تاريخ انتهاء الترخيص غير صحيح' };
    const from = b.available_from ? (isDate(b.available_from) ? b.available_from : undefined) : null;
    if (from === undefined) return { error: 'تاريخ الإتاحة غير صحيح' };
    const licence = text(b.ad_license_number, 40);
    if (licence && !/^[0-9A-Za-z\-\/]{4,40}$/.test(licence)) return { error: 'رقم ترخيص الإعلان غير صحيح' };
    let link = null;
    if (b.ad_license_link) {
      try {
        const u = new URL(String(b.ad_license_link).trim());
        if (u.protocol !== 'https:' || !(u.hostname === 'rega.gov.sa' || u.hostname.endsWith('.rega.gov.sa'))) throw 0;
        link = u.href.slice(0, 500);
      } catch (_) { return { error: 'رابط الترخيص لازم يكون من موقع الهيئة العامة للعقار (rega.gov.sa)' }; }
    }
    const min = int(b.min_months, 1, 12) ?? 1, max = int(b.max_months, 1, 12) ?? 12;
    if (min > max) return { error: 'أقل مدة لازم تكون أصغر من أو تساوي أقصى مدة' };
    return {
      district, licence,
      v: [title, b.unit_type, int(b.beds, 0, 20) ?? 1, int(b.baths, 0, 20) ?? 1, int(b.area_m2, 1, 100000), b.furnished !== false,
        price, JSON.stringify(list(b.price_includes)), JSON.stringify(list(b.price_excludes)), min, max, from,
        text(b.description, 1500), licence, expiry, link],
    };
  }

  async function saveAd(req, res, me, id) {
    if (me.status === 'suspended') return json(res, 403, { error: 'حسابك موقوف، تواصل مع إدارة المنصة' });
    const b = await readJson(req, 16 * 1024);
    const a = adInput(b);
    if (a.error) return bad(res, a.error);
    const dId = await districtId(a.district);
    if (!dId) return bad(res, 'اختر الحي من القائمة');
    if (!id) {
      const n = await pool.query('select count(*)::int as n from listings where advertiser_ref = $1', [me.id]);
      if (n.rows[0].n >= 200) return bad(res, 'وصلت الحد الأعلى لعدد الإعلانات');
      const r = await pool.query(
        `insert into listings (title, unit_type, beds, baths, area_m2, furnished, monthly_price, price_includes, price_excludes,
           min_months, max_months, available_from, description, ad_license_number, ad_license_expiry, ad_license_link,
           district_id, city_id, advertiser_ref, status, verified_via)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,(select id from cities where name_ar = 'جدة'),$18,'draft','manual')
         returning id::int as id`, a.v.concat([dId, me.id]));
      return json(res, 201, { ok: true, id: r.rows[0].id });
    }
    const cur = await pool.query('select status, ad_license_number, ad_license_expiry::text as expiry from listings where id = $1 and advertiser_ref = $2', [id, me.id]);
    if (!cur.rowCount) return json(res, 404, { error: 'الإعلان غير موجود' });
    const before = cur.rows[0];
    if (before.status === 'rented') return bad(res, 'الوحدة مؤجرة حاليًا، التعديل متاح بعد انتهاء العقد');
    const sameLicence = (before.ad_license_number || '') === (a.licence || '') && (before.expiry || null) === (a.v[14] || null);
    /* تغيير بيانات الترخيص لإعلان منشور أو قيد المراجعة يعيده للمراجعة ويلغي التحقق السابق */
    let status = before.status;
    if (!sameLicence && ['published', 'paused', 'in_review'].includes(status)) status = a.licence ? 'in_review' : 'draft';
    await pool.query(
      `update listings set title=$1, unit_type=$2, beds=$3, baths=$4, area_m2=$5, furnished=$6, monthly_price=$7,
         price_includes=$8, price_excludes=$9, min_months=$10, max_months=$11, available_from=$12, description=$13,
         ad_license_number=$14, ad_license_expiry=$15, ad_license_link=$16, district_id=$17, status=$18,
         license_verified_at = case when $19 then license_verified_at end,
         license_verified_by = case when $19 then license_verified_by end
       where id=$20 and advertiser_ref=$21`, a.v.concat([dId, status, sameLicence, id, me.id]));
    if (status !== before.status && status === 'in_review') notify(['إعلان عُدّل ترخيصه ويحتاج مراجعة في شهري ستاي', 'الإعلان: ' + a.v[0]]);
    return json(res, 200, { ok: true, id, status, back_to_review: status !== before.status });
  }

  async function addPhoto(req, res, me, id) {
    const b = await readJson(req, 2 * 1024 * 1024);
    const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(typeof b.data === 'string' ? b.data : '');
    if (!m) return bad(res, 'الصورة غير صالحة');
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length < 100 || buf.length > 1400 * 1024) return bad(res, 'حجم الصورة كبير');
    const db = await pool.connect();
    try {
      await db.query('begin');
      const u = await db.query('select photos, cover_url from listings where id = $1 and advertiser_ref = $2 for update', [id, me.id]);
      if (!u.rowCount) { await db.query('rollback'); return json(res, 404, { error: 'الإعلان غير موجود' }); }
      const photos = Array.isArray(u.rows[0].photos) ? u.rows[0].photos.filter((x) => typeof x === 'string') : [];
      if (photos.length >= MAX_PHOTOS) { await db.query('rollback'); return bad(res, 'الحد الأعلى ' + MAX_PHOTOS + ' صور لكل إعلان'); }
      const r = await db.query('insert into media (listing_id, mime, data) values ($1, $2, $3) returning id', [id, m[1], buf]);
      photos.push('/media/' + r.rows[0].id);
      await db.query('update listings set photos = $1, cover_url = $2 where id = $3', [JSON.stringify(photos), photos[0], id]);
      await db.query('commit');
      return json(res, 200, { ok: true, photos });
    } catch (e) { await db.query('rollback').catch(() => {}); throw e; } finally { db.release(); }
  }

  async function changePhotos(req, res, me, id) {
    const b = await readJson(req);
    const db = await pool.connect();
    try {
      await db.query('begin');
      const u = await db.query('select photos from listings where id = $1 and advertiser_ref = $2 for update', [id, me.id]);
      if (!u.rowCount) { await db.query('rollback'); return json(res, 404, { error: 'الإعلان غير موجود' }); }
      let photos = Array.isArray(u.rows[0].photos) ? u.rows[0].photos.filter((x) => typeof x === 'string') : [];
      const url = typeof b.url === 'string' ? b.url : '';
      if (!photos.includes(url)) { await db.query('rollback'); return bad(res, 'الصورة غير موجودة'); }
      if (b.action === 'cover') photos = [url].concat(photos.filter((x) => x !== url));
      else {
        photos = photos.filter((x) => x !== url);
        const mid = /^\/media\/(\d+)$/.exec(url);
        if (mid) await db.query('delete from media where id = $1 and listing_id = $2', [Number(mid[1]), id]);
      }
      await db.query('update listings set photos = $1, cover_url = $2 where id = $3', [JSON.stringify(photos), photos[0] || null, id]);
      await db.query('commit');
      return json(res, 200, { ok: true, photos });
    } catch (e) { await db.query('rollback').catch(() => {}); throw e; } finally { db.release(); }
  }

  async function submitAd(res, me, id) {
    if (me.status === 'suspended') return json(res, 403, { error: 'حسابك موقوف، تواصل مع إدارة المنصة' });
    const r = await pool.query(
      `select title, status, ad_license_number, ad_license_expiry::text as expiry, area_m2, jsonb_array_length(coalesce(photos, '[]'::jsonb)) as photos
         from listings where id = $1 and advertiser_ref = $2`, [id, me.id]);
    if (!r.rowCount) return json(res, 404, { error: 'الإعلان غير موجود' });
    const a = r.rows[0];
    if (!['draft', 'rejected'].includes(a.status)) return bad(res, 'الإعلان مرسل من قبل');
    if (!a.ad_license_number) return bad(res, 'أدخل رقم ترخيص الإعلان العقاري الصادر من الهيئة العامة للعقار');
    if (!a.expiry) return bad(res, 'أدخل تاريخ انتهاء ترخيص الإعلان');
    if (a.expiry < riyadhToday()) return bad(res, 'ترخيص الإعلان منتهٍ، جدده قبل الإرسال');
    if (!a.area_m2) return bad(res, 'أدخل مساحة الوحدة');
    if (!a.photos) return bad(res, 'أضف صورة واحدة على الأقل للوحدة');
    await pool.query("update listings set status = 'in_review', submitted_at = now(), review_note = null where id = $1", [id]);
    notify(['إعلان جديد بانتظار المراجعة في شهري ستاي', 'الإعلان: ' + a.title, 'المطلوب: التحقق من ترخيص الإعلان ثم النشر']);
    return json(res, 200, { ok: true, status: 'in_review' });
  }

  async function setAdStatus(req, res, me, id) {
    const b = await readJson(req);
    if (b.status === 'paused') {
      const r = await pool.query("update listings set status = 'paused' where id = $1 and advertiser_ref = $2 and status = 'published'", [id, me.id]);
      return r.rowCount ? json(res, 200, { ok: true, status: 'paused' }) : bad(res, 'الإعلان غير معروض حاليًا');
    }
    if (b.status === 'published') {
      if (me.status !== 'approved') return bad(res, 'حسابك غير معتمد بعد');
      const r = await pool.query(
        `update listings set status = 'published' where id = $1 and advertiser_ref = $2 and status = 'paused'
           and license_verified_at is not null and ad_license_number <> ''
           and (ad_license_expiry is null or ad_license_expiry >= (now() at time zone 'Asia/Riyadh')::date)`, [id, me.id]);
      return r.rowCount ? json(res, 200, { ok: true, status: 'published' }) : bad(res, 'تعذر إعادة العرض: تأكد من سريان ترخيص الإعلان');
    }
    if (b.status === 'draft') {
      const r = await pool.query("update listings set status = 'draft' where id = $1 and advertiser_ref = $2 and status = 'in_review'", [id, me.id]);
      return r.rowCount ? json(res, 200, { ok: true, status: 'draft' }) : bad(res, 'الإعلان ليس قيد المراجعة');
    }
    return bad(res, 'طلب غير صالح');
  }

  async function deleteAd(res, me, id) {
    const c = await pool.query(
      'select 1 from contracts where listing_id = $1 union all select 1 from unit_inquiries where listing_id = $1 limit 1', [id]);
    if (c.rowCount) return bad(res, 'الإعلان عليه طلبات مسجلة، أوقف عرضه بدل حذفه');
    const r = await pool.query("delete from listings where id = $1 and advertiser_ref = $2 and status in ('draft','rejected','paused','in_review')", [id, me.id]);
    return r.rowCount ? json(res, 200, { ok: true }) : bad(res, 'أوقف عرض الإعلان أولًا ثم احذفه');
  }

  /* ───── مسارات المعلن ───── */
  async function handle(req, res, pathname) {
    const get = req.method === 'GET', post = req.method === 'POST';
    if (pathname === '/api/adv/register' && post) return register(req, res);
    if (pathname === '/api/adv/login' && post) return login(req, res);
    if (pathname === '/api/adv/logout' && post) { res.setHeader('Set-Cookie', cookie('x', 0)); return json(res, 200, { ok: true }); }
    const me = await current(req);
    if (!me) return json(res, 401, { error: 'سجّل الدخول أولًا' });
    let m;
    if (pathname === '/api/adv/me' && get) return json(res, 200, pub(me));
    if (pathname === '/api/adv/me' && post) return updateMe(req, res, me);
    if (pathname === '/api/adv/ads' && get) return myAds(res, me);
    if (pathname === '/api/adv/ads' && post) return saveAd(req, res, me, null);
    if ((m = /^\/api\/adv\/ads\/(\d{1,9})$/.exec(pathname)) && post) return saveAd(req, res, me, Number(m[1]));
    if ((m = /^\/api\/adv\/ads\/(\d{1,9})\/photo$/.exec(pathname)) && post) return addPhoto(req, res, me, Number(m[1]));
    if ((m = /^\/api\/adv\/ads\/(\d{1,9})\/photos$/.exec(pathname)) && post) return changePhotos(req, res, me, Number(m[1]));
    if ((m = /^\/api\/adv\/ads\/(\d{1,9})\/submit$/.exec(pathname)) && post) return submitAd(res, me, Number(m[1]));
    if ((m = /^\/api\/adv\/ads\/(\d{1,9})\/status$/.exec(pathname)) && post) return setAdStatus(req, res, me, Number(m[1]));
    if ((m = /^\/api\/adv\/ads\/(\d{1,9})\/delete$/.exec(pathname)) && post) return deleteAd(res, me, Number(m[1]));
    return json(res, 404, { error: 'غير موجود' });
  }

  /* ───── مسارات الإدارة ───── */
  async function admin(req, res, pathname, me) {
    const get = req.method === 'GET', post = req.method === 'POST';
    let m;
    if (pathname === '/api/admin/advertisers' && get) {
      const r = await pool.query(
        `select a.id::int as id, a.name, a.phone, a.email, a.capacity, a.fal_license, a.status, a.review_note,
                a.identity_verified_at, a.approved_at, a.approved_by, a.created_at, a.last_login,
                (select count(*)::int from listings l where l.advertiser_ref = a.id) as ads,
                (select count(*)::int from listings l where l.advertiser_ref = a.id and l.status = 'published') as ads_published
           from advertisers a order by case a.status when 'pending' then 0 when 'approved' then 1 else 2 end, a.id desc limit 500`);
      return json(res, 200, { advertisers: r.rows });
    }
    if ((m = /^\/api\/admin\/advertisers\/(\d{1,9})$/.exec(pathname)) && post) {
      const b = await readJson(req), id = Number(m[1]);
      if (!['approved', 'suspended', 'pending'].includes(b.status)) return bad(res, 'طلب غير صالح');
      const note = text(b.note, 400);
      if (b.status === 'suspended' && !note) return bad(res, 'اكتب سبب الإيقاف، يظهر للمعلن');
      const r = await pool.query(
        `update advertisers set status = $1, review_note = $2,
           approved_at = case when $1 = 'approved' then now() else approved_at end,
           approved_by = case when $1 = 'approved' then $3 else approved_by end where id = $4`,
        [b.status, b.status === 'approved' ? null : note, me && me.name ? me.name : 'الإدارة', id]);
      if (!r.rowCount) return json(res, 404, { error: 'المعلن غير موجود' });
      /* إيقاف المعلن يوقف عرض إعلاناته */
      if (b.status !== 'approved') await pool.query("update listings set status = 'paused' where advertiser_ref = $1 and status = 'published'", [id]);
      return json(res, 200, { ok: true });
    }
    if ((m = /^\/api\/admin\/units\/(\d{1,9})\/reject$/.exec(pathname)) && post) {
      const b = await readJson(req), note = text(b.note, 400);
      if (!note) return bad(res, 'اكتب سبب الرفض، يظهر للمعلن');
      const r = await pool.query(
        `update listings set status = 'rejected', review_note = $1, license_verified_at = null, license_verified_by = null
          where id = $2 and status in ('in_review','published','paused','draft') and advertiser_ref is not null`, [note, Number(m[1])]);
      return r.rowCount ? json(res, 200, { ok: true }) : bad(res, 'الرفض متاح لإعلانات المعلنين فقط');
    }
    if (pathname === '/api/admin/reports' && get) {
      const r = await pool.query(
        `select r.id::int as id, r.listing_id::int as listing_id, l.title as unit, r.reason, r.details, r.phone, r.status, r.created_at
           from listing_reports r left join listings l on l.id = r.listing_id order by r.status = 'new' desc, r.id desc limit 300`);
      return json(res, 200, { reports: r.rows });
    }
    if ((m = /^\/api\/admin\/reports\/(\d{1,9})$/.exec(pathname)) && post) {
      const b = await readJson(req);
      if (!['new', 'closed'].includes(b.status)) return bad(res, 'طلب غير صالح');
      const r = await pool.query('update listing_reports set status = $1 where id = $2', [b.status, Number(m[1])]);
      return json(res, r.rowCount ? 200 : 404, { ok: !!r.rowCount });
    }
    return false;
  }

  /* ───── البلاغ عن إعلان (عام) ───── */
  async function report(res, b) {
    const listingId = Number(b.listing_id);
    if (!Number.isInteger(listingId) || listingId < 1) return bad(res, 'الإعلان غير محدد');
    if (!REPORT_REASONS.includes(b.reason)) return bad(res, 'اختر سبب البلاغ');
    const phone = b.phone ? localPhone(b.phone) : null;
    if (phone && !PHONE.test(phone)) return bad(res, 'رقم الجوال غير صحيح');
    const r = await pool.query(
      `insert into listing_reports (listing_id, reason, details, phone)
       select l.id, $2, $3, $4 from listings l where l.id = $1 and l.status = 'published' returning id`,
      [listingId, b.reason, text(b.details, 600), phone]);
    if (!r.rowCount) return json(res, 404, { error: 'الإعلان غير متاح' });
    notify(['بلاغ عن إعلان في شهري ستاي', 'رقم الإعلان: ' + listingId, 'راجعه من لوحة الإدارة']);
    return json(res, 201, { ok: true });
  }

  return { handle, admin, report };
};
