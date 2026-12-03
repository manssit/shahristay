'use strict';
/*
 * شهري ستاي: خادم الموقع وواجهة البيانات.
 * يخدم صفحات الموقع ويتعامل مع قاعدة بيانات PostgreSQL، والاثنان داخل المملكة.
 * لا توجد أي مفاتيح أو اتصال بقاعدة البيانات من المتصفح.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { Pool } = require('pg');

const PORT = Number(process.env.PORT) || 80;
const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_BODY = 8 * 1024;

/* ───────── قاعدة البيانات ───────── */
/*
 * DATABASE_URL يأتي من المنصة. DB_HOST و DB_PORT يسمحان بتوجيه الاتصال إلى عنوان آخر
 * لنفس القاعدة عندما لا يكون اسمها الداخلي متاحاً من خادم التطبيق. الاتصال مشفر عند
 * تفعيل DB_SSL أو وجود sslmode في الرابط.
 */
function dbConfig() {
  if (!process.env.DATABASE_URL) return null;
  const u = new URL(process.env.DATABASE_URL);
  const wantSsl = process.env.DB_SSL === '1' || /^(require|prefer|verify-ca|verify-full)$/.test(u.searchParams.get('sslmode') || '');
  return {
    host: process.env.DB_HOST || u.hostname,
    port: Number(process.env.DB_PORT || u.port || 5432),
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: decodeURIComponent(u.pathname.slice(1)),
    ssl: wantSsl ? { rejectUnauthorized: false } : false,
    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  };
}
const cfg = dbConfig();
const pool = cfg ? new Pool(cfg) : null;
if (pool) pool.on('error', (e) => console.error('[db] pool error:', e.message));
let dbReady = false;

const SEED_UNITS = [
  ['استوديو مفروش أنيق، برج السلامة', 'studio', 'السلامة', 1, 1, 45, true, 2600, ['الماء', 'الصيانة الدورية', 'موقف خاص'], ['الكهرباء']],
  ['استوديو ببلكونة، برج السلامة', 'studio', 'السلامة', 1, 1, 50, true, 2800, ['الماء', 'الصيانة الدورية'], ['الكهرباء']],
  ['شقة غرفتين مفروشة، برج السلامة', 'apartment', 'السلامة', 2, 2, 95, true, 3800, ['الماء', 'الصيانة الدورية', 'موقف خاص'], ['الكهرباء']],
];

async function districtId(client, name) {
  if (!name) return null;
  const city = await client.query("select id from cities where name_ar = 'جدة'");
  const cityId = city.rows[0].id;
  const r = await client.query(
    `insert into districts (city_id, name_ar) values ($1, $2)
     on conflict (city_id, name_ar) do update set name_ar = excluded.name_ar returning id`,
    [cityId, name]
  );
  return r.rows[0].id;
}

/* نقل الوحدات مرة واحدة من القاعدة السابقة إذا كانت القاعدة الجديدة فارغة */
async function importPreviousListings(client) {
  const url = process.env.LEGACY_LISTINGS_URL;
  const key = process.env.LEGACY_LISTINGS_KEY;
  if (!url || !key) return 0;
  const res = await fetch(url, {
    headers: { apikey: key, Authorization: 'Bearer ' + key },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error('legacy source answered ' + res.status);
  const rows = await res.json();
  if (!Array.isArray(rows)) throw new Error('legacy source returned no list');
  const cityId = (await client.query("select id from cities where name_ar = 'جدة'")).rows[0].id;
  let n = 0;
  for (const u of rows) {
    if (!u || !u.title || !u.unit_type || u.monthly_price == null) continue;
    const dId = await districtId(client, u.districts && u.districts.name_ar);
    await client.query(
      `insert into listings
        (title, unit_type, city_id, district_id, lat, lng, beds, baths, area_m2, furnished,
         monthly_price, price_includes, price_excludes, min_months, max_months, available_from,
         ad_license_number, ad_license_state, ad_license_expiry, verified_via, status,
         cover_url, photos, published_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)`,
      [
        u.title, u.unit_type, cityId, dId, u.lat, u.lng, u.beds, u.baths, u.area_m2, u.furnished,
        u.monthly_price, JSON.stringify(u.price_includes || []), JSON.stringify(u.price_excludes || []),
        u.min_months || 1, 12, u.available_from,
        u.ad_license_number, u.ad_license_state || 'pending', u.ad_license_expiry,
        u.verified_via || 'manual', u.status || 'published',
        u.cover_url, JSON.stringify(u.photos || []), u.published_at,
      ]
    );
    n++;
  }
  return n;
}

async function seedUnits(client) {
  const cityId = (await client.query("select id from cities where name_ar = 'جدة'")).rows[0].id;
  for (const [title, type, hood, beds, baths, area, furn, price, inc, exc] of SEED_UNITS) {
    const dId = await districtId(client, hood);
    await client.query(
      `insert into listings (title, unit_type, city_id, district_id, beds, baths, area_m2, furnished,
         monthly_price, price_includes, price_excludes, status, published_at, available_from)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'published', now(), current_date)`,
      [title, type, cityId, dId, beds, baths, area, furn, price, JSON.stringify(inc), JSON.stringify(exc)]
    );
  }
  return SEED_UNITS.length;
}

/* أحياء جدة من ملف الخريطة: تضاف مرة واحدة ليختار منها المعلن */
async function seedDistricts() {
  try {
    const file = JSON.parse(fs.readFileSync(path.join(__dirname, 'public', 'data', 'jeddah-districts.json'), 'utf8'));
    const names = [...new Set(file.districts.filter((d) => d.k === 'res').map((d) => d.ar))];
    const r = await pool.query(
      `insert into districts (city_id, name_ar) select c.id, n from cities c, unnest($1::text[]) n where c.name_ar = 'جدة'
       on conflict (city_id, name_ar) do nothing`, [names]);
    if (r.rowCount) console.log('[db] added ' + r.rowCount + ' Jeddah districts');
  } catch (e) { console.error('[db] districts seed failed:', e.message); }
}

/* عقارات ووحدات المنصة من ملف db/portfolio.json: تضاف مرة واحدة كمسودات ولا تُعدَّل بعدها حتى لا تُمسح تعديلات الإدارة */
async function seedPortfolio() {
  try {
    const file = JSON.parse(fs.readFileSync(path.join(__dirname, 'db', 'portfolio.json'), 'utf8'));
    const cityId = (await pool.query("select id from cities where name_ar = 'جدة'")).rows[0].id;
    const ids = {};
    for (const p of file.properties) {
      const dId = await districtId(pool, p.district);
      const r = await pool.query(
        `insert into properties (slug, name, district_id, lat, lng, map_url, total_units) values ($1,$2,$3,$4,$5,$6,$7)
         on conflict (slug) do update set slug = excluded.slug returning id`,
        [p.slug, p.name, dId, p.lat ?? null, p.lng ?? null, p.map_url || null, p.total_units ?? null]);
      ids[p.slug] = { id: r.rows[0].id, dId };
    }
    let n = 0;
    for (const u of file.listings) {
      const pr = ids[u.property];
      if (!pr) continue;
      const photos = (u.photos || []).filter((x) => /^\/units\/[a-z0-9-]+\/\d{2}\.jpg$/.test(x));
      const r = await pool.query(
        `insert into listings (seed_key, property_id, title, unit_type, city_id, district_id, beds, baths, furnished, monthly_price,
           units_count, description, notes, photos, cover_url, status)
         values ($1,$2,$3,$4,$5,$6,$7,$8,true,0,$9,$10,$11,$12,$13,'draft')
         on conflict (seed_key) where seed_key is not null do nothing`,
        [u.key, pr.id, u.title, u.unit_type, cityId, pr.dId, u.beds, u.baths, u.units_count ?? null, u.description || null, u.notes || null,
          JSON.stringify(photos), photos[0] || null]);
      n += r.rowCount;
    }
    if (n) console.log('[db] added ' + n + ' portfolio listings as drafts');
  } catch (e) { console.error('[db] portfolio seed failed:', e.message); }
}

async function initDb() {
  if (!pool) {
    console.error('[db] DATABASE_URL is not set; the API will answer 503');
    return;
  }
  const schema = fs.readFileSync(path.join(__dirname, 'db', 'schema.sql'), 'utf8');
  for (let attempt = 1; ; attempt++) {
    try {
      await pool.query(schema);
      const client = await pool.connect();
      try {
        await client.query('begin');
        await client.query("select pg_advisory_xact_lock(771001)");
        const c = await client.query('select count(*)::int as n from listings');
        if (c.rows[0].n === 0) {
          let n = 0;
          try {
            await client.query('savepoint legacy');
            n = await importPreviousListings(client);
            if (n) console.log('[db] imported ' + n + ' listings from the previous database');
          } catch (e) {
            await client.query('rollback to savepoint legacy');
            console.error('[db] import from previous database skipped:', e.message);
            n = 0;
          }
          if (!n) {
            n = await seedUnits(client);
            console.log('[db] seeded ' + n + ' opening units');
          }
        }
        await client.query('commit');
      } catch (e) {
        await client.query('rollback').catch(() => {});
        throw e;
      } finally {
        client.release();
      }
      await seedDistricts();
      await seedPortfolio();
      await ensureOwner();
      await loadTelegramChat();
      manage.startDigest();
      dbReady = true;
      console.log('[db] ready');
      return;
    } catch (e) {
      console.error('[db] init attempt ' + attempt + ' failed:', e.message);
      await new Promise((r) => setTimeout(r, Math.min(30000, 2000 * attempt)));
    }
  }
}

/* ───────── الملفات الثابتة ───────── */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const files = new Map();
(function load(dir, prefix) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) { if (prefix + name !== '/units') load(full, prefix + name + '/'); continue; }
    const ext = path.extname(name).toLowerCase();
    const raw = fs.readFileSync(full);
    const type = TYPES[ext] || 'application/octet-stream';
    const compressible = /^(text\/|application\/(javascript|json|xml|manifest))/.test(type);
    const entry = {
      type, raw,
      gz: compressible && raw.length > 1024 ? zlib.gzipSync(raw, { level: 9 }) : null,
      cache: ext === '.woff2' ? 'public, max-age=31536000, immutable' : 'public, max-age=300',
    };
    files.set(prefix + name, entry);
    if (ext === '.html') files.set(prefix + name.slice(0, -5), entry);
  }
})(PUBLIC_DIR, '/');
if (files.has('/index.html')) files.set('/', files.get('/index.html'));

const SEC_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Strict-Transport-Security': 'max-age=31536000',
};

function sendStatic(req, res, pathname) {
  const f = files.get(pathname) || files.get(pathname.replace(/\/+$/, ''));
  if (!f) return send(res, 404, 'text/plain; charset=utf-8', 'الصفحة غير موجودة', { 'Cache-Control': 'no-store' });
  const gz = f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  const body = gz ? f.gz : f.raw;
  const h = { ...SEC_HEADERS, 'Content-Type': f.type, 'Content-Length': body.length, 'Cache-Control': f.cache, Vary: 'Accept-Encoding' };
  if (gz) h['Content-Encoding'] = 'gzip';
  res.writeHead(200, h);
  res.end(req.method === 'HEAD' ? undefined : body);
}

/* صور وفيديوهات الوحدات تُقرأ من القرص مباشرة (لا تُحمَّل في الذاكرة) مع دعم Range للفيديو */
const UNITS_DIR = path.join(PUBLIC_DIR, 'units');
const UNIT_FILE = /^\/units\/([a-z0-9-]{1,60})\/([a-z0-9-]{1,40}\.(jpg|mp4))$/;
function sendUnitFile(req, res, m) {
  const full = path.join(UNITS_DIR, m[1], m[2]);
  fs.stat(full, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, 'text/plain; charset=utf-8', 'not found', { 'Cache-Control': 'no-store' });
    const h = { ...SEC_HEADERS, 'Content-Type': m[3] === 'mp4' ? 'video/mp4' : 'image/jpeg', 'Cache-Control': 'public, max-age=2592000', 'Accept-Ranges': 'bytes' };
    let start = 0, end = st.size - 1, status = 200;
    const r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (r && (r[1] || r[2])) {
      if (r[1]) { start = Number(r[1]); if (r[2]) end = Math.min(end, Number(r[2])); } else start = Math.max(0, st.size - Number(r[2]));
      if (start > end || start >= st.size) { res.writeHead(416, { ...SEC_HEADERS, 'Content-Range': 'bytes */' + st.size }); return res.end(); }
      status = 206; h['Content-Range'] = 'bytes ' + start + '-' + end + '/' + st.size;
    }
    h['Content-Length'] = end - start + 1;
    res.writeHead(status, h);
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(full, { start, end }).on('error', () => res.destroy()).pipe(res);
  });
}

function send(res, status, type, body, extra) {
  const buf = Buffer.from(body);
  res.writeHead(status, { ...SEC_HEADERS, 'Content-Type': type, 'Content-Length': buf.length, ...(extra || {}) });
  res.end(buf);
}
function json(res, status, obj) {
  send(res, status, 'application/json; charset=utf-8', JSON.stringify(obj), { 'Cache-Control': 'no-store' });
}

/* ───────── أدوات الواجهة ───────── */
const hits = new Map();
function limited(req) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  if (list.length >= 12) { hits.set(ip, list); return true; }
  list.push(now); hits.set(ip, list);
  return false;
}
setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (!v.some((t) => now - t < 10 * 60 * 1000)) hits.delete(k); }, 5 * 60 * 1000).unref();

function readJson(req, max) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > (max || MAX_BODY)) reject(Object.assign(new Error('too large'), { status: 413 })); else chunks.push(c); });
    req.on('end', () => { try { const v = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); if (!v || typeof v !== 'object' || Array.isArray(v)) throw 0; resolve(v); } catch (_) { reject(Object.assign(new Error('bad json'), { status: 400 })); } });
    req.on('error', reject);
  });
}
const PHONE = /^(05\d{8}|\+?9665\d{8})$/;
const text = (v, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);

/* ───────── حسابات الإدارة والجلسات ─────────
 * لكل مستخدم حسابه (بريد وكلمة مرور). كلمات المرور تُحفظ مجزأة بـ scrypt.
 * الجلسة كوكي موقّع يرتبط ببصمة كلمة المرور، فتغييرها يُنهي الجلسات القديمة.
 */
const SESSION_KEY = crypto.createHash('sha256').update('shahri-session|' + (process.env.SESSION_SECRET || '') + '|' + (process.env.DATABASE_URL || '')).digest();
const SESSION_HOURS = 12;
const sign = (v) => crypto.createHmac('sha256', SESSION_KEY).update(v).digest('base64url');
const scrypt = (pw, salt) => new Promise((ok, no) => crypto.scrypt(pw, salt, 32, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? no(e) : ok(k))));
async function hashPassword(pw) { const salt = crypto.randomBytes(16); return 'scrypt$' + salt.toString('base64') + '$' + (await scrypt(pw, salt)).toString('base64'); }
async function checkPassword(pw, stored) {
  const m = /^scrypt\$([^$]+)\$([^$]+)$/.exec(stored || '');
  if (!m || typeof pw !== 'string') return false;
  const want = Buffer.from(m[2], 'base64'), got = await scrypt(pw, Buffer.from(m[1], 'base64'));
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}
const DUMMY_HASH = 'scrypt$' + Buffer.alloc(16).toString('base64') + '$' + Buffer.alloc(32).toString('base64');
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const fingerprint = (u) => crypto.createHash('sha256').update(u.pass).digest('base64url').slice(0, 16);
function newSession(u) { const head = u.id + '.' + (Date.now() + SESSION_HOURS * 3600 * 1000); return head + '.' + sign(head + '.' + fingerprint(u)); }
async function currentUser(req) {
  const m = /(?:^|;\s*)ss_admin=([^;]+)/.exec(req.headers.cookie || '');
  if (!m) return null;
  const [id, exp, mac] = m[1].split('.');
  if (!mac || !/^\d{1,9}$/.test(id || '') || !/^\d+$/.test(exp || '') || Number(exp) < Date.now()) return null;
  const r = await pool.query('select id::int as id, name, email, role, pass from admin_users where id = $1 and active', [Number(id)]);
  if (!r.rowCount) return null;
  const a = Buffer.from(mac), b = Buffer.from(sign(id + '.' + exp + '.' + fingerprint(r.rows[0])));
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? r.rows[0] : null;
}
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role });
const strong = (pw) => typeof pw === 'string' && pw.length >= 10 && pw.length <= 200;

/* إنشاء حساب المالك عند أول تشغيل من متغيرات البيئة */
async function ensureOwner() {
  const email = (process.env.OWNER_EMAIL || '').trim().toLowerCase(), pw = process.env.OWNER_PASSWORD;
  if (!email || !pw) return;
  const r = await pool.query(
    `insert into admin_users (name, email, role, pass) values ($1, $2, 'owner', $3) on conflict (email) do nothing returning id`,
    [process.env.OWNER_NAME || 'مالك المنصة', email, await hashPassword(pw)]);
  if (r.rowCount) console.log('[auth] owner account created');
}

const logins = new Map();
function loginBlocked(req) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  const now = Date.now();
  const list = (logins.get(ip) || []).filter((t) => now - t < 15 * 60 * 1000);
  logins.set(ip, list);
  return { blocked: list.length >= 6, fail: () => { list.push(now); logins.set(ip, list); } };
}
const cookie = (value, maxAge) => 'ss_admin=' + value + '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=' + maxAge;

async function adminApi(req, res, pathname) {
  const get = req.method === 'GET', post = req.method === 'POST';
  if (pathname === '/api/admin/login' && post) {
    const gate = loginBlocked(req);
    if (gate.blocked) return json(res, 429, { error: 'محاولات كثيرة، حاول بعد ربع ساعة' });
    const b = await readJson(req);
    const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
    const r = await pool.query('select id::int as id, name, email, role, pass from admin_users where email = $1 and active', [email]);
    const ok = await checkPassword(b.password, r.rowCount ? r.rows[0].pass : DUMMY_HASH);
    if (!r.rowCount || !ok) { gate.fail(); return json(res, 401, { error: 'البريد أو كلمة المرور غير صحيحة' }); }
    res.setHeader('Set-Cookie', cookie(newSession(r.rows[0]), SESSION_HOURS * 3600));
    pool.query('update admin_users set last_login = now() where id = $1', [r.rows[0].id]).catch(() => {});
    return json(res, 200, { ok: true, user: publicUser(r.rows[0]) });
  }
  /* نسيت كلمة المرور: رمز من 6 أرقام يصل إلى محادثة تيليجرام المربوطة بالمنصة، صالح 15 دقيقة ولمرة واحدة */
  if (pathname === '/api/admin/forgot' && post) {
    const gate = loginBlocked(req);
    if (gate.blocked) return json(res, 429, { error: 'محاولات كثيرة، حاول بعد ربع ساعة' });
    gate.fail();
    if (!process.env.TELEGRAM_BOT_TOKEN || !tgChat) return json(res, 400, { error: 'الاستعادة غير متاحة لأن تنبيهات تيليجرام غير مربوطة. تواصل مع مسؤول المنصة.' });
    const b = await readJson(req);
    const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
    const r = await pool.query('select id::int as id, name from admin_users where email = $1 and active', [email]);
    if (r.rowCount) {
      const recent = await pool.query("select 1 from admin_resets where user_id = $1 and created_at > now() - interval '60 seconds'", [r.rows[0].id]);
      if (!recent.rowCount) {
        const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
        await pool.query('update admin_resets set used_at = now() where user_id = $1 and used_at is null', [r.rows[0].id]);
        await pool.query("insert into admin_resets (user_id, code_hash, expires_at) values ($1, $2, now() + interval '15 minutes')", [r.rows[0].id, sign('reset.' + r.rows[0].id + '.' + code)]);
        try {
          await tg('sendMessage', { chat_id: tgChat, text: ['رمز استعادة كلمة المرور للوحة شهري ستاي', 'الحساب: ' + r.rows[0].name, 'الرمز: ' + code, 'صالح 15 دقيقة ولمرة واحدة. إذا لم تطلبه تجاهل هذه الرسالة.'].join('\n') });
        } catch (e) { console.error('[auth] reset code:', e.message); return json(res, 502, { error: 'تعذر إرسال الرمز عبر تيليجرام، حاول بعد قليل' }); }
      }
    }
    return json(res, 200, { ok: true });
  }
  if (pathname === '/api/admin/reset' && post) {
    const gate = loginBlocked(req);
    if (gate.blocked) return json(res, 429, { error: 'محاولات كثيرة، حاول بعد ربع ساعة' });
    const b = await readJson(req);
    const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
    const code = String(b.code || '').replace(/\D/g, '');
    if (!strong(b.password)) return json(res, 400, { error: 'كلمة المرور الجديدة 10 أحرف على الأقل' });
    const r = await pool.query(
      `select t.id, t.code_hash, u.id::int as user_id from admin_resets t join admin_users u on u.id = t.user_id
       where u.email = $1 and u.active and t.used_at is null and t.expires_at > now() and t.tries < 5 order by t.id desc limit 1`, [email]);
    const want = r.rowCount ? r.rows[0].code_hash : sign('reset.none');
    const got = sign('reset.' + (r.rowCount ? r.rows[0].user_id : 0) + '.' + code);
    const ok = r.rowCount && code.length === 6 && crypto.timingSafeEqual(Buffer.from(want), Buffer.from(got));
    if (!ok) {
      gate.fail();
      if (r.rowCount) await pool.query('update admin_resets set tries = tries + 1 where id = $1', [r.rows[0].id]);
      return json(res, 400, { error: 'الرمز غير صحيح أو انتهت صلاحيته' });
    }
    await pool.query('update admin_users set pass = $1 where id = $2', [await hashPassword(b.password), r.rows[0].user_id]);
    await pool.query('update admin_resets set used_at = now() where user_id = $1 and used_at is null', [r.rows[0].user_id]);
    notify(['تم تغيير كلمة مرور لوحة الإدارة عبر رمز الاستعادة']);
    return json(res, 200, { ok: true });
  }
  if (pathname === '/api/admin/logout' && post) {
    res.setHeader('Set-Cookie', cookie('x', 0));
    return json(res, 200, { ok: true });
  }
  const me = await currentUser(req);
  if (!me) return json(res, 401, { error: 'سجّل الدخول أولاً' });

  if (pathname === '/api/admin/me' && get) return json(res, 200, publicUser(me));
  if (pathname === '/api/admin/me' && post) {
    const b = await readJson(req);
    const name = text(b.name, 80);
    if (b.new_password) {
      if (!(await checkPassword(b.current_password, me.pass))) return json(res, 400, { error: 'كلمة المرور الحالية غير صحيحة' });
      if (!strong(b.new_password)) return json(res, 400, { error: 'كلمة المرور الجديدة 10 أحرف على الأقل' });
      me.pass = await hashPassword(b.new_password);
      await pool.query('update admin_users set pass = $1, name = coalesce($2, name) where id = $3', [me.pass, name, me.id]);
      res.setHeader('Set-Cookie', cookie(newSession(me), SESSION_HOURS * 3600));
    } else if (name) {
      await pool.query('update admin_users set name = $1 where id = $2', [name, me.id]);
    }
    return json(res, 200, { ok: true });
  }
  if (pathname.startsWith('/api/admin/users')) {
    if (me.role !== 'owner') return json(res, 403, { error: 'هذه الصلاحية لمالك المنصة فقط' });
    if (pathname === '/api/admin/users' && get) {
      const r = await pool.query('select id::int as id, name, email, role, active, last_login from admin_users order by role = \'owner\' desc, id');
      return json(res, 200, { users: r.rows });
    }
    if (pathname === '/api/admin/users' && post) {
      const b = await readJson(req);
      const name = text(b.name, 80), email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
      if (!name) return json(res, 400, { error: 'اكتب اسم المستخدم' });
      if (!EMAIL.test(email)) return json(res, 400, { error: 'البريد الإلكتروني غير صحيح' });
      if (!strong(b.password)) return json(res, 400, { error: 'كلمة المرور 10 أحرف على الأقل' });
      const r = await pool.query(
        `insert into admin_users (name, email, role, pass) values ($1, $2, 'staff', $3) on conflict (email) do nothing returning id::int as id`,
        [name, email, await hashPassword(b.password)]);
      if (!r.rowCount) return json(res, 400, { error: 'هذا البريد مسجل من قبل' });
      return json(res, 201, { ok: true, id: r.rows[0].id });
    }
    const m = /^\/api\/admin\/users\/(\d{1,9})$/.exec(pathname);
    if (m && post) {
      const id = Number(m[1]), b = await readJson(req);
      if (id === me.id) return json(res, 400, { error: 'عدّل حسابك من «حسابي»' });
      if (b.password != null && !strong(b.password)) return json(res, 400, { error: 'كلمة المرور 10 أحرف على الأقل' });
      const r = await pool.query(
        `update admin_users set active = coalesce($1, active), pass = coalesce($2, pass) where id = $3 and role <> 'owner'`,
        [typeof b.active === 'boolean' ? b.active : null, b.password ? await hashPassword(b.password) : null, id]);
      return json(res, r.rowCount ? 200 : 404, { ok: !!r.rowCount });
    }
    return json(res, 404, { error: 'غير موجود' });
  }

  if (pathname === '/api/admin/requests' && req.method === 'GET') {
    const inq = await pool.query(
      `select u.id::int as id, u.name, u.phone, u.move_in::text as move_in, u.months, u.status, u.created_at,
              nullif(substring(u.note from 'ref:(RQ-[0-9]+)'), '') as ref,
              l.title as unit, l.monthly_price::float8 as price
         from unit_inquiries u left join listings l on l.id = u.listing_id
        order by u.created_at desc limit 300`
    );
    const leads = await pool.query(
      `select id::int as id, kind, name, phone, city, status, created_at from leads order by created_at desc limit 300`
    );
    return json(res, 200, { inquiries: inq.rows, leads: leads.rows });
  }
  if (pathname === '/api/admin/telegram' && req.method === 'GET') {
    return json(res, 200, { configured: !!process.env.TELEGRAM_BOT_TOKEN, linked: !!tgChat });
  }
  if (pathname === '/api/admin/telegram/link' && req.method === 'POST') {
    if (!process.env.TELEGRAM_BOT_TOKEN) return json(res, 400, { error: 'رمز البوت غير مضاف في إعدادات التطبيق' });
    let updates;
    try { updates = await tg('getUpdates', { allowed_updates: ['message'], limit: 50 }); }
    catch (e) { console.error('[telegram] link:', e.message); return json(res, 502, { error: /401|404/.test(e.message) ? 'رمز البوت غير صحيح' : 'تعذر الاتصال بتيليجرام' }); }
    const starts = updates.filter((u) => u.message && u.message.chat && u.message.chat.type === 'private');
    if (!starts.length) return json(res, 404, { error: 'افتح محادثة البوت في تيليجرام واضغط Start ثم حاول مرة ثانية' });
    const chat = starts[starts.length - 1].message.chat;
    tgChat = String(chat.id);
    await pool.query("insert into settings (key, value) values ('telegram_chat_id', $1) on conflict (key) do update set value = excluded.value, updated_at = now()", [tgChat]);
    try { await tg('sendMessage', { chat_id: tgChat, text: 'تم ربط تنبيهات شهري ستاي بهذه المحادثة. سيصلك هنا تنبيه عند كل طلب جديد.' }); }
    catch (e) { console.error('[telegram] welcome:', e.message); }
    return json(res, 200, { ok: true, name: [chat.first_name, chat.last_name].filter(Boolean).join(' ') || chat.username || '' });
  }
  if (pathname === '/api/admin/telegram/test' && req.method === 'POST') {
    if (!process.env.TELEGRAM_BOT_TOKEN || !tgChat) return json(res, 400, { error: 'التنبيهات غير مربوطة بعد' });
    try { await tg('sendMessage', { chat_id: tgChat, text: 'تنبيه تجريبي من لوحة طلبات شهري ستاي.' }); }
    catch (e) { console.error('[telegram] test:', e.message); return json(res, 502, { error: 'تعذر إرسال التنبيه' }); }
    return json(res, 200, { ok: true });
  }
  if (pathname === '/api/admin/status' && req.method === 'POST') {
    const b = await readJson(req);
    const table = b.type === 'inquiry' ? 'unit_inquiries' : b.type === 'lead' ? 'leads' : null;
    const id = Number(b.id);
    if (!table || !Number.isInteger(id) || !['new', 'contacted', 'closed'].includes(b.status)) return json(res, 400, { error: 'طلب غير صالح' });
    const r = await pool.query('update ' + table + ' set status = $1 where id = $2', [b.status, id]);
    return json(res, r.rowCount ? 200 : 404, { ok: !!r.rowCount });
  }
  const handled = await adv.admin(req, res, pathname, me);
  if (handled !== false) return handled;
  return manage.handle(req, res, pathname, me);
}

/* ───────── إشعار الطلب الجديد ─────────
 * الإشعار لا يحمل أي بيانات شخصية (لا اسم ولا جوال)، فقط أن طلباً وصل ورابط لوحة الطلبات.
 * التفاصيل تبقى في قاعدة البيانات وتُعرض من لوحة الطلبات فقط.
 */
let tgChat = process.env.TELEGRAM_CHAT_ID || null;
async function tg(method, body) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error('no bot token');
  const r = await fetch((process.env.TELEGRAM_API || 'https://api.telegram.org') + '/bot' + token + '/' + method, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
    signal: AbortSignal.timeout(8000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error('telegram ' + r.status + (j.description ? ': ' + j.description : ''));
  return j.result;
}
async function loadTelegramChat() {
  if (tgChat || !pool) return;
  const r = await pool.query("select value from settings where key = 'telegram_chat_id'");
  if (r.rowCount) tgChat = r.rows[0].value;
}
function notify(lines) {
  if (!process.env.TELEGRAM_BOT_TOKEN || !tgChat) return;
  const site = process.env.SITE_URL || 'https://shahristay.sa';
  tg('sendMessage', { chat_id: tgChat, text: lines.concat(['', 'التفاصيل: ' + site + '/admin']).join('\n'), disable_web_page_preview: true })
    .catch((e) => console.error('[notify] failed:', e.message));
}

const manage = require('./lib/manage')({ pool, json, readJson, text, PHONE, notify });
const adv = require('./lib/advertisers')({ pool, json, readJson, text, PHONE, EMAIL, notify, sign, hashPassword, checkPassword, strong, loginBlocked, limited, DUMMY_HASH });

/* بيانات المنصة كمعلن للوحدات التي تديرها مباشرة */
const PLATFORM_FAL = process.env.PLATFORM_FAL || '1200018629';
const LICENSED = `l.ad_license_number <> '' and l.license_verified_at is not null and (l.ad_license_expiry is null or l.ad_license_expiry >= (now() at time zone 'Asia/Riyadh')::date)`;
const PUBLIC_COLS = `l.id::int as id, l.title, l.unit_type, l.monthly_price::float8 as monthly_price, l.beds, l.baths, l.area_m2,
  l.furnished, l.cover_url, l.photos, l.description, l.price_includes, l.price_excludes, l.min_months, l.max_months,
  l.available_from::text as available_from, l.published_at, l.units_count, l.video_url,
  case when p.id is null then null else json_build_object('name', p.name, 'map_url', p.map_url, 'lat', p.lat, 'lng', p.lng, 'total_units', p.total_units) end as property,
  case when ${LICENSED} then l.ad_license_number end as ad_license_number,
  case when ${LICENSED} then l.ad_license_link end as ad_license_link,
  case when ${LICENSED} then l.ad_license_expiry::text end as ad_license_expiry,
  json_build_object(
    'name', coalesce(a.name, 'شهري ستاي'),
    'capacity', coalesce(a.capacity, 'broker'),
    'fal_license', case when a.id is null then '${PLATFORM_FAL}' else a.fal_license end,
    'platform', a.id is null) as advertiser,
  case when d.id is null then null else json_build_object('name_ar', d.name_ar) end as districts`;
const PUBLIC_FROM = `from listings l left join districts d on d.id = l.district_id left join advertisers a on a.id = l.advertiser_ref
  left join properties p on p.id = l.property_id
  where l.status = 'published' and l.monthly_price > 0 and (a.id is null or a.status = 'approved')`;

/* ───────── المسارات ───────── */
async function api(req, res, pathname) {
  if (pathname === '/api/health') return json(res, dbReady ? 200 : 503, { ok: dbReady });
  if (!dbReady) return json(res, 503, { error: 'الخدمة غير متاحة مؤقتاً' });

  if (pathname.startsWith('/api/admin/')) return adminApi(req, res, pathname);

  if (pathname.startsWith('/api/adv/')) return adv.handle(req, res, pathname);

  if (pathname === '/api/listings' && req.method === 'GET') {
    const r = await pool.query(`select ${PUBLIC_COLS} ${PUBLIC_FROM} order by l.published_at desc nulls last, l.id desc`);
    return json(res, 200, r.rows);
  }
  const one = /^\/api\/listings\/(\d{1,9})$/.exec(pathname);
  if (one && req.method === 'GET') {
    const r = await pool.query(`select ${PUBLIC_COLS} ${PUBLIC_FROM} and l.id = $1`, [Number(one[1])]);
    if (r.rowCount) return json(res, 200, r.rows[0]);
    /* معاينة الإدارة: المسودات تظهر لصاحب جلسة الإدارة فقط، مع علامة preview */
    if (await currentUser(req)) {
      const d = await pool.query(`select ${PUBLIC_COLS}, l.status ${PUBLIC_FROM.split('where')[0]} where l.id = $1`, [Number(one[1])]);
      if (d.rowCount) { res.setHeader('Cache-Control', 'no-store'); return json(res, 200, { ...d.rows[0], preview: true }); }
    }
    return json(res, 404, { error: 'الإعلان غير متاح' });
  }

  if (req.method !== 'POST') return json(res, 405, { error: 'طريقة غير مدعومة' });
  if (limited(req)) return json(res, 429, { error: 'محاولات كثيرة، حاول بعد قليل' });
  const b = await readJson(req);

  if (pathname === '/api/leads') {
    const phone = text(b.phone, 16);
    if (!phone || !PHONE.test(phone)) return json(res, 400, { error: 'رقم الجوال غير صحيح' });
    const kind = ['notify', 'owner', 'b2b'].includes(b.kind) ? b.kind : 'notify';
    await pool.query('insert into leads (kind, name, phone, city, source) values ($1,$2,$3,$4,$5)',
      [kind, text(b.name, 120), phone, text(b.city, 60) || 'جدة', text(b.source, 60) || 'landing']);
    notify(['طلب تواصل جديد في شهري ستاي', 'النوع: ' + (kind === 'owner' ? 'مالك وحدة' : kind === 'b2b' ? 'جهة أو شركة' : 'باحث عن سكن')]);
    return json(res, 201, { ok: true });
  }

  if (pathname === '/api/complaints') {
    const phone = text(b.phone, 16);
    if (!phone || !PHONE.test(phone)) return json(res, 400, { error: 'رقم الجوال غير صحيح' });
    const CATS = { unit: 'وحدة أو إعلان', service: 'الخدمة أو التعامل', contract: 'عقد أو دفعات', privacy: 'الخصوصية والبيانات', ip: 'حقوق ملكية فكرية', other: 'أخرى' };
    if (!Object.prototype.hasOwnProperty.call(CATS, b.category)) return json(res, 400, { error: 'اختر نوع الشكوى' });
    const body = text(b.body, 2000);
    if (!body || body.length < 10) return json(res, 400, { error: 'اكتب تفاصيل الشكوى' });
    const ref = /^RQ-\d{1,10}$/.test(String(b.request_ref || '').trim()) ? String(b.request_ref).trim() : null;
    const r = await pool.query(
      'insert into complaints (name, phone, category, request_ref, body) values ($1,$2,$3,$4,$5) returning ref',
      [text(b.name, 120), phone, b.category, ref, body]);
    notify(['شكوى جديدة في شهري ستاي', 'المرجع: ' + r.rows[0].ref, 'النوع: ' + CATS[b.category], 'مهلة الرد: 3 أيام عمل']);
    return json(res, 201, { ok: true, ref: r.rows[0].ref });
  }

  if (pathname === '/api/listing-reports') return adv.report(res, b);

  if (pathname === '/api/unit-inquiries') {
    const phone = text(b.phone, 16);
    if (!phone || !PHONE.test(phone)) return json(res, 400, { error: 'رقم الجوال غير صحيح' });
    const listingId = Number(b.listing_id);
    if (!Number.isInteger(listingId) || listingId < 1) return json(res, 400, { error: 'الوحدة غير محددة' });
    const months = Number(b.months);
    if (!Number.isInteger(months) || months < 1 || months > 12) return json(res, 400, { error: 'المدة من شهر إلى 12 شهر' });
    const moveIn = typeof b.move_in === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.move_in) && !isNaN(Date.parse(b.move_in)) ? b.move_in : null;
    const r = await pool.query(
      `insert into unit_inquiries (listing_id, name, phone, move_in, months, note)
       select l.id, $2, $3, $4::date, $5, $6 from listings l where l.id = $1 and l.status = 'published'
       returning id, (select title from listings where id = $1) as unit`,
      [listingId, text(b.name, 120), phone, moveIn, months, text(b.note, 300)]
    );
    if (!r.rowCount) return json(res, 404, { error: 'الوحدة غير متاحة' });
    const ref = /ref:(RQ-\d+)/.exec(typeof b.note === 'string' ? b.note : '');
    notify(['طلب استئجار جديد في شهري ستاي', ref ? 'المرجع: ' + ref[1] : null, 'الوحدة: ' + r.rows[0].unit,
      'المدة: ' + months + (months === 1 ? ' شهر' : ' أشهر'), moveIn ? 'تاريخ السكن: ' + moveIn : null].filter(Boolean));
    return json(res, 201, { ok: true });
  }

  return json(res, 404, { error: 'غير موجود' });
}

const server = http.createServer((req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (_) { return send(res, 400, 'text/plain', 'bad request'); }
  if (pathname.startsWith('/api/')) {
    api(req, res, pathname).catch((e) => {
      if (!e.status) console.error('[api] ' + req.method + ' ' + pathname + ':', e.message);
      if (!res.headersSent) json(res, e.status || 500, { error: e.status ? 'طلب غير صالح' : 'خطأ في الخادم' });
    });
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'text/plain', 'method not allowed');
  const mm = /^\/media\/(\d{1,12})$/.exec(pathname);
  if (mm) {
    if (!dbReady) return send(res, 503, 'text/plain', 'unavailable', { 'Cache-Control': 'no-store' });
    manage.media(res, Number(mm[1]))
      .then((found) => { if (!found) send(res, 404, 'text/plain', 'not found', { 'Cache-Control': 'no-store' }); })
      .catch((e) => { console.error('[media]', e.message); if (!res.headersSent) send(res, 500, 'text/plain', 'error', { 'Cache-Control': 'no-store' }); });
    return;
  }
  const uf = UNIT_FILE.exec(pathname);
  if (uf) return sendUnitFile(req, res, uf);
  sendStatic(req, res, /^\/unit\/\d{1,9}$/.test(pathname) ? '/unit.html' : pathname);
});
server.requestTimeout = 15000;
server.headersTimeout = 10000;

server.listen(PORT, () => {
  console.log('[web] listening on ' + PORT);
  initDb();
  /* عنوان الخروج العام للخادم، يُسجَّل مرة عند التشغيل لطلبات السماح في جدران الحماية */
  fetch('https://api.ipify.org', { signal: AbortSignal.timeout(8000) })
    .then((r) => r.text()).then((ip) => console.log('[net] egress ip: ' + ip.trim()))
    .catch((e) => console.error('[net] egress ip lookup failed:', e.message));
});
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { server.close(() => (pool ? pool.end() : Promise.resolve()).finally(() => process.exit(0))); setTimeout(() => process.exit(0), 8000).unref(); });
