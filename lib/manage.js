'use strict';
/*
 * إدارة العقارات: الوحدات، العقود، الدفعات، الصيانة، ونظرة عامة.
 * كل المسارات هنا تحت /api/admin وتُستدعى بعد التحقق من جلسة المدير.
 * المنصة تسجّل الدفعات فقط ولا تنفّذ أي عملية دفع.
 */
module.exports = function createManage(ctx) {
  const { pool, json, readJson, text, PHONE, notify } = ctx;

  const TODAY = "(now() at time zone 'Asia/Riyadh')::date";
  const UNIT_TYPES = ['studio', 'apartment', 'villa', 'floor', 'annex'];
  const UNIT_STATUS = ['draft', 'published', 'paused', 'rented', 'in_review', 'rejected'];
  const METHODS = ['transfer', 'cash', 'card', 'other'];
  const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));
  const int = (v, min, max) => { const n = Number(v); return Number.isInteger(n) && n >= min && n <= max ? n : null; };
  const money = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 && n < 10000000 ? Math.round(n * 100) / 100 : null; };
  const list = (v) => (Array.isArray(v) ? v : String(v || '').split(/[،,\n]/)).map((s) => String(s).trim().slice(0, 60)).filter(Boolean).slice(0, 12);
  const bad = (res, msg) => json(res, 400, { error: msg });
  const riyadhToday = () => new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);

  async function districtId(db, name) {
    if (!name) return null;
    const r = await db.query(
      `insert into districts (city_id, name_ar) select id, $1 from cities where name_ar = 'جدة'
       on conflict (city_id, name_ar) do update set name_ar = excluded.name_ar returning id`, [name]);
    return r.rows[0] ? r.rows[0].id : null;
  }

  /* ───── نظرة عامة ───── */
  async function overview(res) {
    const r = await pool.query(`
      select
        (select count(*)::int from unit_inquiries where status = 'new') as new_inquiries,
        (select count(*)::int from leads where status = 'new') as new_leads,
        (select count(*)::int from listings) as units_total,
        (select count(*)::int from listings where status = 'published') as units_published,
        (select count(*)::int from listings where status = 'rented') as units_rented,
        (select count(*)::int from contracts where status = 'active') as contracts_active,
        (select coalesce(sum(monthly_rent), 0)::float8 from contracts where status = 'active') as monthly_income,
        (select count(*)::int from contracts where status = 'active' and end_date <= ${TODAY} + 30) as ending_soon,
        (select count(*)::int from payments p join contracts c on c.id = p.contract_id
           where p.status = 'due' and c.status <> 'cancelled' and p.due_date < ${TODAY}) as overdue_count,
        (select coalesce(sum(p.amount), 0)::float8 from payments p join contracts c on c.id = p.contract_id
           where p.status = 'due' and c.status <> 'cancelled' and p.due_date < ${TODAY}) as overdue_amount,
        (select count(*)::int from payments p join contracts c on c.id = p.contract_id
           where p.status = 'due' and c.status = 'active' and p.due_date between ${TODAY} and ${TODAY} + 7) as due_week_count,
        (select coalesce(sum(p.amount), 0)::float8 from payments p join contracts c on c.id = p.contract_id
           where p.status = 'due' and c.status = 'active' and p.due_date between ${TODAY} and ${TODAY} + 7) as due_week_amount,
        (select coalesce(sum(amount), 0)::float8 from payments
           where status = 'paid' and date_trunc('month', paid_at) = date_trunc('month', ${TODAY})) as collected_month,
        (select count(*)::int from maintenance where status <> 'done') as maintenance_open,
        (select count(*)::int from complaints where status in ('received','in_review','awaiting')) as complaints_open,
        (select coalesce(sum(cost), 0)::float8 from maintenance
           where status = 'done' and date_trunc('month', closed_at at time zone 'Asia/Riyadh') = date_trunc('month', ${TODAY})) as maintenance_cost_month
    `);
    return json(res, 200, r.rows[0]);
  }

  /* ───── الوحدات ───── */
  const UNIT_COLS = `l.id::int as id, l.title, l.unit_type, l.beds, l.baths, l.area_m2, l.furnished,
    l.monthly_price::float8 as monthly_price, l.price_includes, l.price_excludes, l.min_months, l.max_months,
    l.available_from::text as available_from, l.ad_license_number, l.ad_license_expiry::text as ad_license_expiry,
    l.ad_license_link, l.license_verified_at, l.license_verified_by, l.status, l.cover_url, l.owner_name, l.owner_phone, l.notes, d.name_ar as district,
    l.description, l.photos, l.review_note, l.submitted_at, l.units_count, l.video_url,
    case when p.id is null then null else json_build_object('id', p.id, 'name', p.name, 'map_url', p.map_url, 'lat', p.lat, 'lng', p.lng, 'total_units', p.total_units) end as property,
    case when a.id is null then null else json_build_object('id', a.id, 'name', a.name, 'phone', a.phone, 'capacity', a.capacity,
      'fal_license', a.fal_license, 'status', a.status) end as advertiser`;

  async function units(res) {
    const r = await pool.query(`
      select ${UNIT_COLS},
        (select json_build_object('id', c.id, 'tenant_name', c.tenant_name, 'end_date', c.end_date::text)
           from contracts c where c.listing_id = l.id and c.status = 'active' order by c.id desc limit 1) as contract,
        (select count(*)::int from maintenance m where m.listing_id = l.id and m.status <> 'done') as maintenance_open
      from listings l left join districts d on d.id = l.district_id left join advertisers a on a.id = l.advertiser_ref
        left join properties p on p.id = l.property_id
      order by case l.status when 'in_review' then 0 when 'published' then 1 when 'rented' then 2 when 'paused' then 3 else 4 end, l.id`);
    const d = await pool.query("select name_ar from districts order by name_ar");
    const p = await pool.query(`select p.id::int as id, p.name, p.map_url, p.lat, p.lng, p.total_units, d.name_ar as district,
        (select count(*)::int from listings l where l.property_id = p.id) as models
      from properties p left join districts d on d.id = p.district_id order by p.id`);
    return json(res, 200, { units: r.rows, districts: d.rows.map((x) => x.name_ar), properties: p.rows });
  }

  function unitInput(b) {
    const title = text(b.title, 120);
    if (!title) return { error: 'اكتب اسم الوحدة' };
    if (!UNIT_TYPES.includes(b.unit_type)) return { error: 'اختر نوع الوحدة' };
    const price = money(b.monthly_price);
    if (!price) return { error: 'اكتب السعر الشهري' };
    const status = UNIT_STATUS.includes(b.status) ? b.status : 'draft';
    const ownerPhone = text(b.owner_phone, 16);
    if (ownerPhone && !PHONE.test(ownerPhone)) return { error: 'جوال المالك غير صحيح' };
    const expiry = b.ad_license_expiry ? (isDate(b.ad_license_expiry) ? b.ad_license_expiry : undefined) : null;
    if (expiry === undefined) return { error: 'تاريخ انتهاء الترخيص غير صحيح' };
    const from = b.available_from ? (isDate(b.available_from) ? b.available_from : undefined) : null;
    if (from === undefined) return { error: 'تاريخ الإتاحة غير صحيح' };
    let link = null;
    if (b.ad_license_link) {
      try {
        const u = new URL(String(b.ad_license_link).trim());
        if (u.protocol !== 'https:' || !(u.hostname === 'rega.gov.sa' || u.hostname.endsWith('.rega.gov.sa'))) throw 0;
        link = u.href.slice(0, 500);
      } catch (_) { return { error: 'رابط الترخيص لازم يكون من موقع الهيئة العامة للعقار (rega.gov.sa)' }; }
    }
    let video = null;
    if (b.video_url) {
      const raw = String(b.video_url).trim();
      if (/^\/units\/[a-z0-9-]{1,60}\/[a-z0-9-]{1,40}\.mp4$/.test(raw)) video = raw;
      else { try { const u = new URL(raw); if (u.protocol !== 'https:') throw 0; video = u.href.slice(0, 500); } catch (_) { return { error: 'رابط الفيديو لازم يبدأ بـ https' }; } }
    }
    const count = b.units_count === '' || b.units_count == null ? null : int(b.units_count, 1, 5000);
    if (count === null && b.units_count !== '' && b.units_count != null) return { error: 'عدد الوحدات غير صحيح' };
    return {
      link, video, count, propertyId: b.property_id ? int(b.property_id, 1, 1e9) : null,
      v: [title, b.unit_type, int(b.beds, 0, 20) ?? 1, int(b.baths, 0, 20) ?? 1, int(b.area_m2, 1, 100000), b.furnished !== false,
        price, JSON.stringify(list(b.price_includes)), JSON.stringify(list(b.price_excludes)),
        int(b.min_months, 1, 12) ?? 1, int(b.max_months, 1, 12) ?? 12, from,
        text(b.ad_license_number, 40), expiry, status, text(b.owner_name, 120), ownerPhone, text(b.notes, 600)],
      district: text(b.district, 60), status,
    };
  }

  async function saveUnit(req, res, id) {
    const b = await readJson(req);
    const u = unitInput(b);
    if (u.error) return bad(res, u.error);
    const dId = await districtId(pool, u.district);
    const licence = u.v[12];
    const before = id ? (await pool.query('select status, ad_license_number, license_verified_at from listings where id = $1', [id])).rows[0] : null;
    if (id && !before) return json(res, 404, { error: 'الوحدة غير موجودة' });
    const sameLicence = before && (before.ad_license_number || '') === (licence || '');
    const verified = sameLicence && !!before.license_verified_at;
    if (u.status === 'published' && (!before || before.status !== 'published')) {
      if (!licence) return bad(res, 'أدخل رقم ترخيص الإعلان قبل عرض الوحدة في الموقع');
      if (!verified) return bad(res, 'احفظ الوحدة كمسودة، ثم أكّد التحقق من الترخيص قبل عرضها');
    }
    /* تغيير رقم الترخيص لوحدة معروضة يعيدها مسودة حتى يُتحقق من الرقم الجديد */
    let unpublished = false;
    if (u.status === 'published' && before && before.status === 'published' && !sameLicence) { u.status = 'draft'; u.v[14] = 'draft'; unpublished = true; }
    if (u.status === 'published' && u.v[13] && u.v[13] < riyadhToday()) return bad(res, 'ترخيص الإعلان منتهٍ، جدده قبل عرض الوحدة');
    if (id) {
      if (u.status !== 'rented') {
        const a = await pool.query("select 1 from contracts where listing_id = $1 and status = 'active'", [id]);
        if (a.rowCount) return bad(res, 'الوحدة عليها عقد ساري، أنهِ العقد أولاً لتغيير حالتها');
      }
      const r = await pool.query(
        `update listings set title=$1, unit_type=$2, beds=$3, baths=$4, area_m2=$5, furnished=$6, monthly_price=$7,
           price_includes=$8, price_excludes=$9, min_months=$10, max_months=$11, available_from=$12,
           ad_license_number=$13, ad_license_expiry=$14, status=$15, owner_name=$16, owner_phone=$17, notes=$18,
           district_id=$19, published_at = case when $15 = 'published' then coalesce(published_at, now()) else published_at end
         where id=$20`, u.v.concat([dId, id]));
      if (r.rowCount) await pool.query(
        `update listings set ad_license_link = $1,
           license_verified_at = case when $3 then license_verified_at end,
           license_verified_by = case when $3 then license_verified_by end,
           units_count = $4, video_url = $5, property_id = (select id from properties where id = $6) where id = $2`,
        [u.link, id, sameLicence, u.count, u.video, u.propertyId]);
      return json(res, r.rowCount ? 200 : 404, { ok: !!r.rowCount, id, unpublished });
    }
    const r = await pool.query(
      `insert into listings (title, unit_type, beds, baths, area_m2, furnished, monthly_price, price_includes, price_excludes,
         min_months, max_months, available_from, ad_license_number, ad_license_expiry, status, owner_name, owner_phone, notes,
         district_id, city_id, published_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,
         (select id from cities where name_ar = 'جدة'), case when $15 = 'published' then now() end)
       returning id::int as id`, u.v.concat([dId]));
    await pool.query('update listings set ad_license_link = $1, units_count = $3, video_url = $4, property_id = (select id from properties where id = $5) where id = $2',
      [u.link, r.rows[0].id, u.count, u.video, u.propertyId]);
    return json(res, 201, { ok: true, id: r.rows[0].id });
  }

  /* تأكيد التحقق من ترخيص الإعلان: يسجل من طابق الترخيص مع صفحة الهيئة ومتى */
  async function verifyLicence(req, res, id, me) {
    const b = await readJson(req);
    if (b.verified === false) {
      const r = await pool.query('update listings set license_verified_at = null, license_verified_by = null where id = $1', [id]);
      return json(res, r.rowCount ? 200 : 404, { ok: !!r.rowCount });
    }
    const u = await pool.query(
      `select l.ad_license_number, l.ad_license_expiry::text as expiry, l.status, l.monthly_price::float8 as price, a.status as adv_status
         from listings l left join advertisers a on a.id = l.advertiser_ref where l.id = $1`, [id]);
    if (!u.rowCount) return json(res, 404, { error: 'الوحدة غير موجودة' });
    if (!u.rows[0].ad_license_number) return bad(res, 'أدخل رقم ترخيص الإعلان أولاً');
    if (u.rows[0].expiry && u.rows[0].expiry < riyadhToday()) return bad(res, 'ترخيص الإعلان منتهٍ');
    const publish = b.publish === true && ['draft', 'paused', 'in_review'].includes(u.rows[0].status);
    if (publish && !(u.rows[0].price > 0)) return bad(res, 'أدخل السعر الشهري للوحدة قبل نشرها');
    if (publish && u.rows[0].adv_status && u.rows[0].adv_status !== 'approved') return bad(res, 'اعتمد حساب المعلن أولاً من تبويب المعلنين ثم انشر الإعلان');
    await pool.query(
      `update listings set license_verified_at = now(), license_verified_by = $1,
         status = case when $3 then 'published' else status end,
         review_note = case when $3 then null else review_note end,
         published_at = case when $3 then coalesce(published_at, now()) else published_at end where id = $2`,
      [me && me.name ? me.name : 'الإدارة', id, publish]);
    return json(res, 200, { ok: true, published: publish });
  }

  async function unitPhoto(req, res, id) {
    const b = await readJson(req, 2 * 1024 * 1024);
    const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(typeof b.data === 'string' ? b.data : '');
    if (!m) return bad(res, 'الصورة غير صالحة');
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length < 100 || buf.length > 1400 * 1024) return bad(res, 'حجم الصورة كبير');
    const db = await pool.connect();
    try {
      await db.query('begin');
      const u = await db.query('select photos, cover_url from listings where id = $1 for update', [id]);
      if (!u.rowCount) { await db.query('rollback'); return json(res, 404, { error: 'الوحدة غير موجودة' }); }
      const r = await db.query('insert into media (listing_id, mime, data) values ($1, $2, $3) returning id', [id, m[1], buf]);
      const url = '/media/' + r.rows[0].id;
      let old = Array.isArray(u.rows[0].photos) ? u.rows[0].photos.filter((x) => typeof x === 'string') : [];
      if (!old.length && u.rows[0].cover_url) old = [u.rows[0].cover_url];
      const photos = [url].concat(old).slice(0, 24);
      for (const gone of old.slice(23)) { const g = /^\/media\/(\d+)$/.exec(gone); if (g) await db.query('delete from media where id = $1 and listing_id = $2', [Number(g[1]), id]); }
      await db.query('update listings set cover_url = $1, photos = $2 where id = $3', [url, JSON.stringify(photos), id]);
      await db.query('commit');
      return json(res, 200, { ok: true, cover_url: url });
    } catch (e) { await db.query('rollback').catch(() => {}); throw e; } finally { db.release(); }
  }

  /* بيانات العقار: الاسم وعدد الوحدات ورابط الخريطة والإحداثيات */
  async function saveProperty(req, res, id) {
    const b = await readJson(req);
    const name = text(b.name, 120);
    if (!name) return bad(res, 'اكتب اسم العقار');
    let map = null;
    if (b.map_url) {
      try {
        const u = new URL(String(b.map_url).trim());
        if (u.protocol !== 'https:' || !/(^|\.)(google\.com|goo\.gl)$/.test(u.hostname)) throw 0;
        map = u.href.slice(0, 500);
      } catch (_) { return bad(res, 'رابط الموقع لازم يكون من خرائط قوقل'); }
    }
    const num = (v, lo, hi) => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : undefined; };
    const lat = num(b.lat, 20.5, 22.5), lng = num(b.lng, 38.5, 40);
    if (lat === undefined || lng === undefined || (lat === null) !== (lng === null)) return bad(res, 'الإحداثيات غير صحيحة، أدخل خط العرض والطول لموقع داخل جدة');
    const total = b.total_units === '' || b.total_units == null ? null : int(b.total_units, 1, 5000);
    if (total === null && b.total_units !== '' && b.total_units != null) return bad(res, 'عدد الوحدات غير صحيح');
    const dId = await districtId(pool, text(b.district, 60));
    if (id) {
      const r = await pool.query('update properties set name=$1, map_url=$2, lat=$3, lng=$4, total_units=$5, district_id=coalesce($6, district_id) where id=$7',
        [name, map, lat, lng, total, dId, id]);
      return json(res, r.rowCount ? 200 : 404, { ok: !!r.rowCount });
    }
    const slug = 'p-' + Date.now().toString(36);
    const r = await pool.query('insert into properties (slug, name, map_url, lat, lng, total_units, district_id) values ($1,$2,$3,$4,$5,$6,$7) returning id::int as id',
      [slug, name, map, lat, lng, total, dId]);
    return json(res, 201, { ok: true, id: r.rows[0].id });
  }

  async function deleteUnit(res, id) {
    const c = await pool.query(
      'select 1 from contracts where listing_id = $1 union all select 1 from unit_inquiries where listing_id = $1 limit 1', [id]);
    if (c.rowCount) return bad(res, 'الوحدة عليها عقود أو طلبات مسجلة، أوقف عرضها بدل حذفها');
    const r = await pool.query('delete from listings where id = $1', [id]);
    return json(res, r.rowCount ? 200 : 404, { ok: !!r.rowCount });
  }

  /* ───── العقود ───── */
  async function contracts(res) {
    const r = await pool.query(`
      select c.id::int as id, c.listing_id::int as listing_id, l.title as unit, c.tenant_name, c.tenant_phone,
        c.start_date::text as start_date, c.end_date::text as end_date, c.months, c.monthly_rent::float8 as monthly_rent,
        c.deposit::float8 as deposit, c.ejar_number, c.status, c.notes, c.created_at,
        (select count(*)::int from payments p where p.contract_id = c.id) as payments_total,
        (select count(*)::int from payments p where p.contract_id = c.id and p.status = 'paid') as payments_paid,
        (select count(*)::int from payments p where p.contract_id = c.id and p.status = 'due' and p.due_date < ${TODAY}) as payments_overdue,
        (select min(p.due_date)::text from payments p where p.contract_id = c.id and p.status = 'due') as next_due
      from contracts c join listings l on l.id = c.listing_id
      order by case c.status when 'active' then 0 else 1 end, c.end_date desc limit 500`);
    return json(res, 200, { contracts: r.rows });
  }

  async function createContract(req, res) {
    const b = await readJson(req);
    const listingId = int(b.listing_id, 1, 1e9);
    if (!listingId) return bad(res, 'اختر الوحدة');
    const name = text(b.tenant_name, 120);
    if (!name) return bad(res, 'اكتب اسم المستأجر');
    const phone = text(b.tenant_phone, 16);
    if (!phone || !PHONE.test(phone)) return bad(res, 'جوال المستأجر غير صحيح');
    if (!isDate(b.start_date)) return bad(res, 'اختر تاريخ بداية العقد');
    const months = int(b.months, 1, 12);
    if (!months) return bad(res, 'المدة من شهر إلى 12 شهر');
    const rent = money(b.monthly_rent);
    if (!rent) return bad(res, 'اكتب الإيجار الشهري');
    const deposit = b.deposit === '' || b.deposit == null ? 0 : money(b.deposit);
    if (deposit === null) return bad(res, 'مبلغ التأمين غير صحيح');
    const inquiryId = b.inquiry_id ? int(b.inquiry_id, 1, 1e9) : null;

    const db = await pool.connect();
    try {
      await db.query('begin');
      const u = await db.query('select title from listings where id = $1 for update', [listingId]);
      if (!u.rowCount) { await db.query('rollback'); return bad(res, 'الوحدة غير موجودة'); }
      const a = await db.query("select 1 from contracts where listing_id = $1 and status = 'active'", [listingId]);
      if (a.rowCount) { await db.query('rollback'); return bad(res, 'الوحدة عليها عقد ساري'); }
      const c = await db.query(
        `insert into contracts (listing_id, inquiry_id, tenant_name, tenant_phone, start_date, months, end_date, monthly_rent, deposit, ejar_number, notes)
         values ($1, (select id from unit_inquiries where id = $2), $3, $4, $5::date, $6::int,
           ($5::date + make_interval(months => $6::int) - interval '1 day')::date, $7, $8, $9, $10)
         returning id::int as id`,
        [listingId, inquiryId, name, phone, b.start_date, months, rent, deposit, text(b.ejar_number, 40), text(b.notes, 600)]);
      await db.query(
        `insert into payments (contract_id, seq, due_date, amount)
         select $1, g + 1, ($2::date + make_interval(months => g))::date, $3 from generate_series(0, $4::int - 1) g`,
        [c.rows[0].id, b.start_date, rent, months]);
      await db.query("update listings set status = 'rented' where id = $1", [listingId]);
      if (inquiryId) await db.query("update unit_inquiries set status = 'closed' where id = $1", [inquiryId]);
      await db.query('commit');
      return json(res, 201, { ok: true, id: c.rows[0].id });
    } catch (e) { await db.query('rollback').catch(() => {}); throw e; } finally { db.release(); }
  }

  async function updateContract(req, res, id) {
    const b = await readJson(req);
    const db = await pool.connect();
    try {
      await db.query('begin');
      const c = await db.query('select listing_id, status from contracts where id = $1 for update', [id]);
      if (!c.rowCount) { await db.query('rollback'); return json(res, 404, { error: 'العقد غير موجود' }); }
      if ('ejar_number' in b || 'notes' in b) {
        await db.query('update contracts set ejar_number = coalesce($1, ejar_number), notes = coalesce($2, notes) where id = $3',
          ['ejar_number' in b ? (text(b.ejar_number, 40) || '') : null, 'notes' in b ? (text(b.notes, 600) || '') : null, id]);
      }
      if (b.status === 'ended' || b.status === 'cancelled') {
        if (c.rows[0].status !== 'active') { await db.query('rollback'); return bad(res, 'العقد غير ساري'); }
        await db.query('update contracts set status = $1, end_date = least(end_date, ' + TODAY + ') where id = $2', [b.status, id]);
        await db.query("delete from payments where contract_id = $1 and status = 'due' and due_date > " + TODAY, [id]);
        await db.query("update listings set status = 'paused' where id = $1 and status = 'rented'", [c.rows[0].listing_id]);
      }
      await db.query('commit');
      return json(res, 200, { ok: true });
    } catch (e) { await db.query('rollback').catch(() => {}); throw e; } finally { db.release(); }
  }

  /* ───── الدفعات ───── */
  async function payments(res) {
    const r = await pool.query(`
      select p.id::int as id, p.contract_id::int as contract_id, p.seq, c.months, p.due_date::text as due_date,
        p.amount::float8 as amount, p.status, p.paid_at::text as paid_at, p.method, p.note,
        c.tenant_name, c.tenant_phone, l.title as unit, (p.status = 'due' and p.due_date < ${TODAY}) as overdue
      from payments p join contracts c on c.id = p.contract_id join listings l on l.id = c.listing_id
      where c.status <> 'cancelled' or p.status = 'paid'
      order by p.due_date asc, p.id asc limit 1000`);
    return json(res, 200, { payments: r.rows });
  }

  async function updatePayment(req, res, id) {
    const b = await readJson(req);
    if (b.status === 'paid') {
      const paidAt = b.paid_at ? (isDate(b.paid_at) ? b.paid_at : null) : undefined;
      if (paidAt === null) return bad(res, 'تاريخ الدفع غير صحيح');
      const amount = b.amount == null || b.amount === '' ? undefined : money(b.amount);
      if (amount === null || amount === 0) return bad(res, 'المبلغ غير صحيح');
      const r = await pool.query(
        `update payments set status = 'paid', paid_at = coalesce($1::date, ${TODAY}), method = $2, note = $3, amount = coalesce($4, amount) where id = $5`,
        [paidAt || null, METHODS.includes(b.method) ? b.method : 'transfer', text(b.note, 200), amount ?? null, id]);
      return json(res, r.rowCount ? 200 : 404, { ok: !!r.rowCount });
    }
    if (b.status === 'due') {
      const r = await pool.query("update payments set status = 'due', paid_at = null, method = null where id = $1", [id]);
      return json(res, r.rowCount ? 200 : 404, { ok: !!r.rowCount });
    }
    return bad(res, 'طلب غير صالح');
  }

  /* ───── الصيانة ───── */
  async function maintenance(res) {
    const r = await pool.query(`
      select m.id::int as id, m.listing_id::int as listing_id, l.title as unit, m.title, m.details, m.priority, m.status,
        m.cost::float8 as cost, m.created_at, m.closed_at
      from maintenance m join listings l on l.id = m.listing_id
      order by case m.status when 'open' then 0 when 'progress' then 1 else 2 end,
        case m.priority when 'high' then 0 when 'normal' then 1 else 2 end, m.created_at desc limit 500`);
    return json(res, 200, { maintenance: r.rows });
  }

  async function saveMaintenance(req, res, id) {
    const b = await readJson(req);
    if (id) {
      const status = ['open', 'progress', 'done'].includes(b.status) ? b.status : null;
      const cost = b.cost === '' || b.cost == null ? undefined : money(b.cost);
      if (cost === null) return bad(res, 'التكلفة غير صحيحة');
      const r = await pool.query(
        `update maintenance set status = coalesce($1, status), cost = coalesce($2, cost), details = coalesce($3, details),
           closed_at = case when $1 = 'done' then coalesce(closed_at, now()) when $1 is not null then null else closed_at end
         where id = $4`, [status, cost ?? null, 'details' in b ? (text(b.details, 600) || '') : null, id]);
      return json(res, r.rowCount ? 200 : 404, { ok: !!r.rowCount });
    }
    const listingId = int(b.listing_id, 1, 1e9);
    if (!listingId) return bad(res, 'اختر الوحدة');
    const title = text(b.title, 120);
    if (!title) return bad(res, 'اكتب عنوان البلاغ');
    const r = await pool.query(
      `insert into maintenance (listing_id, title, details, priority)
       select id, $2, $3, $4 from listings where id = $1 returning id::int as id`,
      [listingId, title, text(b.details, 600), ['low', 'normal', 'high'].includes(b.priority) ? b.priority : 'normal']);
    if (!r.rowCount) return bad(res, 'الوحدة غير موجودة');
    return json(res, 201, { ok: true, id: r.rows[0].id });
  }

  /* ───── الشكاوى ───── */
  async function complaints(res) {
    const r = await pool.query(`
      select id::int as id, ref, name, phone, category, request_ref, body, status, resolution, created_at, resolved_at,
        (status in ('received','in_review','awaiting') and created_at < now() - interval '7 days') as late
      from complaints order by case when status in ('resolved','escalated') then 1 else 0 end, created_at desc limit 500`);
    return json(res, 200, { complaints: r.rows });
  }
  async function updateComplaint(req, res, id) {
    const b = await readJson(req);
    const status = ['received', 'in_review', 'awaiting', 'resolved', 'escalated'].includes(b.status) ? b.status : null;
    if (!status && !('resolution' in b)) return bad(res, 'طلب غير صالح');
    if (status === 'resolved' && !text(b.resolution, 1000)) {
      const cur = await pool.query('select resolution from complaints where id = $1', [id]);
      if (cur.rowCount && !cur.rows[0].resolution) return bad(res, 'اكتب ما تم في معالجة الشكوى قبل إغلاقها');
    }
    const r = await pool.query(
      `update complaints set status = coalesce($1, status), resolution = coalesce($2, resolution),
         resolved_at = case when $1 = 'resolved' then coalesce(resolved_at, now()) when $1 is not null then null else resolved_at end
       where id = $3`, [status, 'resolution' in b ? (text(b.resolution, 1000) || '') : null, id]);
    return json(res, r.rowCount ? 200 : 404, { ok: !!r.rowCount });
  }

  /* ───── الملخص اليومي: أعداد فقط، بدون أسماء أو أرقام جوالات ───── */
  async function dailyDigest() {
    const now = new Date(Date.now() + 3 * 3600 * 1000);
    if (now.getUTCHours() < 9) return;
    const day = now.toISOString().slice(0, 10);
    const claim = await pool.query(
      `insert into settings (key, value) values ('digest_date', $1)
       on conflict (key) do update set value = excluded.value, updated_at = now() where settings.value <> excluded.value
       returning value`, [day]);
    if (!claim.rowCount) return;
    const r = await pool.query(`
      select
        (select count(*)::int from payments p join contracts c on c.id = p.contract_id where p.status='due' and c.status='active' and p.due_date = ${TODAY}) as today,
        (select count(*)::int from payments p join contracts c on c.id = p.contract_id where p.status='due' and c.status <> 'cancelled' and p.due_date < ${TODAY}) as overdue,
        (select count(*)::int from contracts where status='active' and end_date <= ${TODAY} + 30) as ending,
        (select count(*)::int from listings where status='published' and ad_license_expiry is not null and ad_license_expiry <= ${TODAY} + 14) as licences,
        (select count(*)::int from complaints where status = 'received' and created_at < now() - interval '2 days') as complaints`);
    const s = r.rows[0], lines = [];
    if (s.today) lines.push('دفعات مستحقة اليوم: ' + s.today);
    if (s.overdue) lines.push('دفعات متأخرة: ' + s.overdue);
    if (s.ending) lines.push('عقود تنتهي خلال 30 يوم: ' + s.ending);
    if (s.licences) lines.push('تراخيص إعلان تنتهي خلال 14 يوم: ' + s.licences);
    if (s.complaints) lines.push('شكاوى لم يُرد عليها منذ أكثر من يومين: ' + s.complaints);
    if (lines.length) notify(['ملخص شهري ستاي اليوم'].concat(lines));
  }
  /* الوحدة المعروضة التي انتهى ترخيص إعلانها تُوقف تلقائياً */
  async function pauseExpired() {
    const r = await pool.query(
      `update listings set status = 'paused' where status = 'published' and ad_license_expiry is not null and ad_license_expiry < ${TODAY} returning title`);
    if (r.rowCount) notify(['أُوقف عرض ' + r.rowCount + (r.rowCount === 1 ? ' وحدة' : ' وحدات') + ' لانتهاء ترخيص الإعلان'].concat(r.rows.slice(0, 5).map((x) => x.title)));
  }
  function startDigest() {
    const run = () => pauseExpired().then(dailyDigest).catch((e) => console.error('[digest]', e.message));
    setTimeout(run, 20000).unref();
    setInterval(run, 10 * 60 * 1000).unref();
  }

  /* ───── التوجيه ───── */
  async function handle(req, res, pathname, me) {
    const get = req.method === 'GET', post = req.method === 'POST';
    let m;
    if (pathname === '/api/admin/overview' && get) return overview(res);
    if (pathname === '/api/admin/units' && get) return units(res);
    if (pathname === '/api/admin/units' && post) return saveUnit(req, res, null);
    if ((m = /^\/api\/admin\/units\/(\d{1,9})$/.exec(pathname)) && post) return saveUnit(req, res, Number(m[1]));
    if ((m = /^\/api\/admin\/units\/(\d{1,9})\/photo$/.exec(pathname)) && post) return unitPhoto(req, res, Number(m[1]));
    if ((m = /^\/api\/admin\/units\/(\d{1,9})\/delete$/.exec(pathname)) && post) return deleteUnit(res, Number(m[1]));
    if ((m = /^\/api\/admin\/units\/(\d{1,9})\/verify$/.exec(pathname)) && post) return verifyLicence(req, res, Number(m[1]), me);
    if (pathname === '/api/admin/properties' && post) return saveProperty(req, res, null);
    if ((m = /^\/api\/admin\/properties\/(\d{1,9})$/.exec(pathname)) && post) return saveProperty(req, res, Number(m[1]));
    if (pathname === '/api/admin/contracts' && get) return contracts(res);
    if (pathname === '/api/admin/contracts' && post) return createContract(req, res);
    if ((m = /^\/api\/admin\/contracts\/(\d{1,9})$/.exec(pathname)) && post) return updateContract(req, res, Number(m[1]));
    if (pathname === '/api/admin/payments' && get) return payments(res);
    if ((m = /^\/api\/admin\/payments\/(\d{1,9})$/.exec(pathname)) && post) return updatePayment(req, res, Number(m[1]));
    if (pathname === '/api/admin/complaints' && get) return complaints(res);
    if ((m = /^\/api\/admin\/complaints\/(\d{1,9})$/.exec(pathname)) && post) return updateComplaint(req, res, Number(m[1]));
    if (pathname === '/api/admin/maintenance' && get) return maintenance(res);
    if (pathname === '/api/admin/maintenance' && post) return saveMaintenance(req, res, null);
    if ((m = /^\/api\/admin\/maintenance\/(\d{1,9})$/.exec(pathname)) && post) return saveMaintenance(req, res, Number(m[1]));
    return json(res, 404, { error: 'غير موجود' });
  }

  /* صورة الوحدة للعرض العام */
  async function media(res, id) {
    const r = await pool.query('select mime, data from media where id = $1', [id]);
    if (!r.rowCount) return false;
    res.writeHead(200, { 'Content-Type': r.rows[0].mime, 'Content-Length': r.rows[0].data.length,
      'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' });
    res.end(r.rows[0].data);
    return true;
  }

  return { handle, media, startDigest };
};
