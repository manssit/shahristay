(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var root = $('root'), layer = $('layer');
  var S = { me: null, ads: [], districts: [], maxPhotos: 8 };
  var TYPE = { studio: 'استوديو', apartment: 'شقة', villa: 'فيلا', floor: 'دور', annex: 'ملحق' };
  var STATUS = { draft: ['مسودة', ''], in_review: ['قيد المراجعة', 'warn'], published: ['منشور', 'ok'], paused: ['موقوف', ''], rejected: ['يحتاج تعديل', 'bad'], rented: ['مؤجرة', 'dark'] };
  var SERVICES = ['الماء', 'الكهرباء', 'الإنترنت', 'الصيانة الدورية', 'موقف خاص', 'النظافة', 'الغاز'];

  /* ───── أدوات ───── */
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function add(parent) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]); return parent; }
  function btn(txt, cls, fn) { var b = el('button', cls, txt); b.type = 'button'; b.onclick = fn; return b; }
  function sar(n) { return Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 }); }
  function today() { return new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10); }
  function day(iso) { if (!iso) return ''; var d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso); return d.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function vph(v) { return /^05\d{8}$/.test(v) || /^\+?9665\d{8}$/.test(v); }
  function toast(msg) { var t = el('div', 'toast', msg); t.setAttribute('role', 'status'); document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2800); }
  function api(path, body) {
    return fetch(path, { method: body ? 'POST' : 'GET', credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, ok: r.ok, body: j }; }); });
  }
  function msg(r, fallback) { return (r && r.body && r.body.error) || fallback || 'تعذر التنفيذ، حاول مرة ثانية'; }
  function dateBox(i) {
    var b = el('div', 'datebox'), p = el('span', 'ph', 'اختر التاريخ'), s = function () { i.classList.toggle('empty', !i.value); };
    i.classList.remove('ltr'); i.addEventListener('input', s); i.addEventListener('change', s); s(); add(b, i, p); return b;
  }
  function field(label, input, hint) {
    var w = el('div', 'f'), l = el('label', null, label); if (!input.id) input.id = 'i' + Math.random().toString(36).slice(2, 8); l.htmlFor = input.id; add(w, l, input.type === 'date' ? dateBox(input) : input);
    if (hint) w.appendChild(el('div', 'hint', hint)); return w;
  }
  function input(type, value, opts) {
    opts = opts || {};
    var i = el(type === 'area' ? 'textarea' : 'input', 'in' + (opts.ltr || type === 'number' || type === 'date' || type === 'tel' ? ' ltr' : ''));
    if (type !== 'area') i.type = type === 'number' ? 'text' : type;
    if (type === 'number') { i.inputMode = opts.decimal ? 'decimal' : 'numeric'; i.addEventListener('input', function () { i.value = toLatin(i.value).replace(/[^\d.]/g, ''); }); }
    if (type === 'tel') { i.inputMode = 'tel'; i.placeholder = '05XXXXXXXX'; i.autocomplete = 'tel'; i.addEventListener('input', function () { var s = toLatin(i.value).replace(/[^\d+]/g, ''); i.value = s.slice(0, s.charAt(0) === '+' ? 13 : 12); }); }
    i.value = value == null ? '' : value;
    if (opts.placeholder) i.placeholder = opts.placeholder;
    if (opts.max) i.maxLength = opts.max;
    if (opts.auto) i.autocomplete = opts.auto;
    return i;
  }
  function toLatin(s) { return String(s).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); }); }
  function select(options, value) { var s = el('select', 'in'); options.forEach(function (o) { var op = el('option', null, o[1]); op.value = o[0]; s.appendChild(op); }); if (value != null) s.value = String(value); return s; }
  function closeSheet() { layer.textContent = ''; document.body.style.overflow = ''; }
  function sheet(title, build) {
    closeSheet();
    var veil = el('div', 'veil'), box = el('div', 'sheet'), h = el('h3'), x = btn('×', 'x', closeSheet);
    x.setAttribute('aria-label', 'إغلاق'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', title);
    add(h, el('span', null, title), x); box.appendChild(h); build(box); veil.appendChild(box);
    veil.addEventListener('click', function (e) { if (e.target === veil) closeSheet(); });
    layer.appendChild(veil); document.body.style.overflow = 'hidden';
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });
  function confirmSheet(title, text, yes, fn, danger) {
    sheet(title, function (box) {
      var p = el('p', null, text); p.style.cssText = 'color:var(--sub);font-size:14.5px;margin-bottom:16px';
      var row = el('div', 'foot'); row.style.marginTop = '0';
      add(row, btn('رجوع', 'btn btn-soft', closeSheet), btn(yes, 'btn ' + (danger ? 'btn-danger' : 'btn-main'), function () { closeSheet(); fn(); }));
      add(box, p, row);
    });
  }

  /* ───── الدخول والتسجيل ───── */
  function viewAuth(mode) {
    $('acct').classList.add('hidden'); root.textContent = '';
    var sec = el('section', 'auth'), wrap = el('div', 'wrap'), cols = el('div', 'cols'), left = el('div'), card = el('div', 'card');
    var h = el('h1', null, 'أعلن عن وحدتك'); h.appendChild(el('span', null, 'للإيجار الشهري في جدة'));
    var how = el('ol', 'how');
    [['أنشئ حساب معلن', 'كمالك للوحدة أو كوسيط عقاري مرخص برخصة فال.'],
     ['أضف إعلانك برقم ترخيصه', 'بيانات الوحدة والسعر والصور، مع رقم ترخيص الإعلان العقاري الصادر من الهيئة العامة للعقار.'],
     ['نراجع ونتحقق', 'نتحقق من ترخيص الإعلان في موقع الهيئة قبل النشر.'],
     ['إعلانك ينشر وتوصلك الطلبات', 'الطلبات تسجل في المنصة، والعقد يوثق عبر شبكة إيجار.']].forEach(function (s) {
      var li = el('li'); add(li, el('b', null, s[0]), document.createTextNode(s[1])); how.appendChild(li);
    });
    add(left, h, el('p', 'lead', 'شهري ستاي منصة للإيجار السكني الشهري من شهر إلى 12 شهرًا. كل إعلان ينشر بعد التحقق من ترخيصه.'), how);
    var seg = el('div', 'seg'), body = el('div');
    var bIn = btn('دخول', null, function () { draw('login'); }), bUp = btn('حساب معلن جديد', null, function () { draw('register'); });
    seg.setAttribute('role', 'tablist'); add(seg, bIn, bUp); add(card, seg, body);
    function draw(m) {
      bIn.setAttribute('aria-selected', String(m === 'login')); bUp.setAttribute('aria-selected', String(m === 'register'));
      body.textContent = ''; (m === 'login' ? loginForm : registerForm)(body);
    }
    add(cols, left, card); add(wrap, cols); add(sec, wrap); root.appendChild(sec);
    draw(mode || 'login');
  }
  /* ───── التحقق من الحقول أثناء الكتابة ─────
   * الخطأ يظهر تحت الحقل نفسه بعد مغادرته أو عند الإرسال، لا مع أول حرف.
   * أثناء الكتابة يظهر تلميح محايد (كم باقي)، وعلامة صحيحة عند اكتمال القيمة.
   */
  var MAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
  var MAIL_FIX = { 'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gnail.com': 'gmail.com', 'gmail.con': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.cm': 'gmail.com',
    'hotmial.com': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'hotmal.com': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'hotmail.co': 'hotmail.com',
    'outlok.com': 'outlook.com', 'outloo.com': 'outlook.com', 'outlook.con': 'outlook.com', 'yaho.com': 'yahoo.com', 'yahooo.com': 'yahoo.com', 'yahoo.con': 'yahoo.com', 'iclod.com': 'icloud.com', 'icloud.con': 'icloud.com' };
  function digitsRule(len, start, empty, what) {
    return function (v) {
      if (!v) return { msg: empty };
      if (start && v.slice(0, start.length) !== start.slice(0, v.length)) return { msg: what + ' يبدأ بـ' + start, now: true };
      if (v.length < len) return { msg: what + ' ' + len + ' أرقام، كتبت ' + v.length, soft: 'باقي ' + (len - v.length) + ' من ' + len + ' أرقام' };
      return { ok: true };
    };
  }
  var RULES = {
    phone: digitsRule(10, '05', 'اكتب رقم الجوال', 'رقم الجوال'),
    fal: digitsRule(10, '', 'اكتب رقم رخصة فال', 'رقم رخصة فال'),
    name: function (v) {
      v = v.trim();
      if (!v) return { msg: 'اكتب اسمك الكامل' };
      if (/[0-9٠-٩]/.test(v)) return { msg: 'الاسم بدون أرقام', now: true };
      if (v.split(/\s+/).filter(function (w) { return w.length > 1; }).length < 2) return { msg: 'اكتب الاسم الأول واسم العائلة' };
      return { ok: true };
    },
    email: function (v) {
      v = v.trim();
      if (!v) return { msg: 'اكتب بريدك الإلكتروني' };
      if (/[؀-ۿ]/.test(v)) return { msg: 'البريد يكتب بأحرف إنجليزية', now: true };
      if (/\s/.test(v)) return { msg: 'البريد بدون مسافات', now: true };
      if (v.indexOf('@') < 0) return { msg: 'البريد ينقصه @، مثال: name@example.com' };
      if (!MAIL.test(v)) return { msg: 'صيغة البريد غير صحيحة، مثال: name@example.com' };
      var dom = v.split('@')[1].toLowerCase();
      if (MAIL_FIX[dom]) return { ok: true, fix: v.split('@')[0] + '@' + MAIL_FIX[dom] };
      return { ok: true };
    },
    password: function (v) {
      if (!v) return { msg: 'اكتب كلمة المرور' };
      if (v.length < 10) return { msg: 'كلمة المرور 10 أحرف على الأقل، كتبت ' + v.length, soft: 'باقي ' + (10 - v.length) + ' من 10 أحرف' };
      return { ok: true };
    },
    required: function (v) { return v ? { ok: true } : { msg: 'هذا الحقل مطلوب' }; }
  };
  /* يحوّل ما يكتبه المستخدم إلى أرقام إنجليزية فقط، ويقبل لصق الرقم بصيغة 966+ */
  function digitsOnly(i, len, phone) {
    i.inputMode = 'numeric'; i.maxLength = len + 6; i.classList.add('ltr');
    i.addEventListener('input', function () {
      var d = toLatin(i.value).replace(/\D/g, '');
      if (phone) { if (d.indexOf('00966') === 0) d = '0' + d.slice(5); else if (d.indexOf('966') === 0) d = '0' + d.slice(3); else if (d.charAt(0) === '5') d = '0' + d; }
      d = d.slice(0, len); if (i.value !== d) i.value = d;
    });
  }
  function vfield(label, inp, hint, rule, opts) {
    opts = opts || {};
    var w = field(label, inp), note = el('div', 'hint', hint || ''), touched = false, base = hint || '';
    note.id = inp.id + '_n'; inp.setAttribute('aria-describedby', note.id); w.appendChild(note);
    if (opts.required !== false) inp.setAttribute('aria-required', 'true');
    function paint(r, show) {
      var bad = !r.ok && (show || r.now);
      w.classList.toggle('bad', bad); w.classList.toggle('good', !!r.ok);
      inp.setAttribute('aria-invalid', String(bad));
      note.textContent = ''; note.className = 'hint' + (bad ? ' no' : '');
      if (bad) { note.setAttribute('role', 'alert'); note.textContent = r.msg; return; }
      note.removeAttribute('role');
      if (r.fix) {
        note.appendChild(document.createTextNode('هل تقصد '));
        var fx = btn(r.fix, 'fix', function () { inp.value = r.fix; run(true); }); fx.setAttribute('dir', 'ltr'); note.appendChild(fx);
        note.appendChild(document.createTextNode('؟')); return;
      }
      note.textContent = r.ok ? (opts.okText || '') : (inp.value && r.soft ? r.soft : base);
    }
    function run(show) { var r = rule(inp.value); paint(r, show); return !!r.ok; }
    inp.addEventListener('input', function () { run(touched); });
    inp.addEventListener('blur', function () {
      if (opts.trim) inp.value = inp.value.trim();
      if (opts.lower) inp.value = inp.value.toLowerCase();
      if (inp.value || touched) { touched = true; run(true); }
    });
    w.check = function () { touched = true; return run(true); };
    w.input = inp;
    if (inp.value) run(false);
    return w;
  }
  function passField(label, inp, hint, rule) {
    var w = vfield(label, inp, hint, rule), box = el('div', 'pw'), eye = btn('إظهار', 'eye', function () {
      var show = inp.type === 'password'; inp.type = show ? 'text' : 'password'; eye.textContent = show ? 'إخفاء' : 'إظهار'; eye.setAttribute('aria-pressed', String(show)); inp.focus();
    });
    eye.setAttribute('aria-pressed', 'false'); w.insertBefore(box, inp); add(box, inp, eye); return w;
  }
  /* يتحقق من كل الحقول ويضع المؤشر على أول حقل فيه خطأ */
  function checkAll(fields) {
    var first = null;
    fields.forEach(function (f) { if (!f.classList.contains('hidden') && !f.check() && !first) first = f; });
    if (first) { first.input.focus(); if (first.scrollIntoView) first.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    return !first;
  }

  function loginForm(box) {
    var f = el('form'), ph = input('text'), pw = input('password', '', { ltr: true, auto: 'current-password' }), go = el('button', 'btn btn-main block', 'دخول'), err = el('div', 'err');
    f.noValidate = true; ph.autocomplete = 'username'; ph.placeholder = '05XXXXXXXX'; digitsOnly(ph, 10, true); go.type = 'submit'; err.setAttribute('role', 'alert');
    var fPh = vfield('رقم الجوال', ph, '10 أرقام تبدأ بـ05', RULES.phone), fPw = passField('كلمة المرور', pw, '', RULES.required);
    add(f, fPh, fPw, go, err);
    var help = el('p', 'hint'); help.style.textAlign = 'center';
    help.appendChild(document.createTextNode('نسيت كلمة المرور؟ ')); var wa = el('a', null, 'راسلنا واتساب'); wa.href = 'https://wa.me/966504627929'; wa.target = '_blank'; wa.rel = 'noopener'; wa.style.cssText = 'color:#0B7A66;font-weight:700'; help.appendChild(wa);
    f.appendChild(help);
    f.addEventListener('submit', function (e) {
      e.preventDefault(); err.textContent = '';
      if (!checkAll([fPh, fPw])) return;
      go.disabled = true;
      api('/api/adv/login', { phone: ph.value, password: pw.value }).then(function (r) {
        go.disabled = false; if (!r.ok) { err.textContent = msg(r, 'تعذر الدخول'); return; }
        S.me = r.body.me; loadBoard();
      }).catch(function () { go.disabled = false; err.textContent = 'تعذر الاتصال، حاول مرة ثانية'; });
    });
    box.appendChild(f);
  }
  function registerForm(box) {
    var f = el('form'), cap = 'owner'; f.noValidate = true;
    var name = input('text', '', { auto: 'name', max: 80 }), ph = input('text'), em = input('email', '', { ltr: true, auto: 'email', placeholder: 'name@example.com' });
    var fal = input('text'), pw = input('password', '', { ltr: true, auto: 'new-password' });
    ph.autocomplete = 'tel'; ph.placeholder = '05XXXXXXXX'; digitsOnly(ph, 10, true); digitsOnly(fal, 10, false); em.inputMode = 'email'; em.autocapitalize = 'off'; em.spellcheck = false;
    var fName = vfield('الاسم الكامل', name, 'كما في الهوية أو السجل التجاري.', RULES.name, { trim: true });
    var fPh = vfield('رقم الجوال', ph, '10 أرقام تبدأ بـ05. تدخل به لحسابك.', RULES.phone);
    var fFal = vfield('رقم رخصة فال للوساطة والتسويق العقاري', fal, '10 أرقام كما في الرخصة. تظهر في إعلاناتك.', RULES.fal);
    var fEm = vfield('البريد الإلكتروني', em, 'نرسل عليه إشعارات حسابك وإعلاناتك.', RULES.email, { trim: true, lower: true });
    var fPw = passField('كلمة المرور', pw, '10 أحرف على الأقل.', RULES.password);
    var pick = el('div', 'pick'), bO = btn(null, null, function () { set('owner'); }), bB = btn(null, null, function () { set('broker'); });
    add(bO, document.createTextNode('مالك'), el('small', null, 'أعلن عن وحدتي'));
    add(bB, document.createTextNode('وسيط عقاري'), el('small', null, 'مرخص برخصة فال'));
    add(pick, bO, bB);
    function set(c) { cap = c; bO.setAttribute('aria-pressed', String(c === 'owner')); bB.setAttribute('aria-pressed', String(c === 'broker')); fFal.classList.toggle('hidden', c !== 'broker'); }
    var capWrap = el('div', 'f'); add(capWrap, el('label', null, 'صفتك'), pick);
    var ok = el('label', 'check'), okBox = el('input'); okBox.type = 'checkbox';
    var okText = el('span'); okText.appendChild(document.createTextNode('أوافق على '));
    var t1 = el('a', null, 'الشروط والأحكام'); t1.href = '/terms'; t1.target = '_blank'; var t2 = el('a', null, 'سياسة الخصوصية'); t2.href = '/privacy'; t2.target = '_blank';
    add(okText, t1, document.createTextNode(' و'), t2, document.createTextNode('، وأقر بصحة بياناتي وبأن إعلاناتي مرخصة من الهيئة العامة للعقار.'));
    add(ok, okBox, okText);
    var okErr = el('div', 'hint no'); okErr.setAttribute('role', 'alert'); okErr.style.margin = '-8px 0 12px';
    okBox.addEventListener('change', function () { if (okBox.checked) okErr.textContent = ''; });
    var go = el('button', 'btn btn-main block', 'إنشاء الحساب'), err = el('div', 'err'); go.type = 'submit'; err.setAttribute('role', 'alert');
    add(f, capWrap, fName, fPh, fFal, fEm, fPw, ok, okErr, go, err);
    set('owner');
    f.addEventListener('submit', function (e) {
      e.preventDefault(); err.textContent = '';
      var good = checkAll([fName, fPh, fFal, fEm, fPw]);
      if (!okBox.checked) { okErr.textContent = 'الموافقة على الشروط وسياسة الخصوصية مطلوبة'; if (good) okBox.focus(); good = false; }
      if (!good) return;
      go.disabled = true; go.textContent = 'جاري إنشاء الحساب';
      api('/api/adv/register', { name: name.value.trim(), phone: ph.value, email: em.value.trim(), capacity: cap, fal_license: cap === 'broker' ? fal.value : null, password: pw.value, accept: true }).then(function (r) {
        go.disabled = false; go.textContent = 'إنشاء الحساب'; if (!r.ok) { err.textContent = msg(r, 'تعذر إنشاء الحساب'); return; }
        S.me = r.body.me; toast('تم إنشاء حسابك'); loadBoard();
      }).catch(function () { go.disabled = false; go.textContent = 'إنشاء الحساب'; err.textContent = 'تعذر الاتصال، حاول مرة ثانية'; });
    });
    box.appendChild(f);
  }

  /* ───── اللوحة ───── */
  function loadBoard() {
    return api('/api/adv/ads').then(function (r) {
      if (r.status === 401) { S.me = null; viewAuth(); return; }
      if (!r.ok) { toast('تعذر تحميل إعلاناتك'); return; }
      S.ads = r.body.ads; S.districts = r.body.districts; S.maxPhotos = r.body.max_photos || 8; viewBoard();
    });
  }
  function missing(a) {
    var m = [];
    if (!a.ad_license_number) m.push('رقم ترخيص الإعلان');
    if (!a.ad_license_expiry) m.push('تاريخ انتهاء الترخيص');
    if (!a.area_m2) m.push('المساحة');
    if (!(a.photos && a.photos.length)) m.push('صورة واحدة على الأقل');
    return m;
  }
  function viewBoard() {
    var me = S.me; $('acct').classList.remove('hidden'); root.textContent = ''; window.scrollTo(0, 0);
    var hero = el('section', 'hero2'), hw = el('div', 'wrap'), h = el('h1', null, 'أهلًا ' + me.name.split(' ')[0]);
    h.appendChild(el('small', null, (me.capacity === 'broker' ? 'وسيط عقاري، رخصة فال ' + (me.fal_license || '') : 'مالك')));
    add(hw, h, btn('+ إعلان جديد', 'btn btn-main', function () { editor(null); })); hero.appendChild(hw);
    var main = el('main', 'wrap board');
    if (me.status === 'pending') main.appendChild(el('div', 'banner warn', 'حسابك قيد المراجعة. جهّز إعلاناتك وأرسلها الآن، وتنشر بعد اعتماد حسابك والتحقق من ترخيص كل إعلان.'));
    if (me.status === 'suspended') main.appendChild(el('div', 'banner bad', 'حسابك موقوف' + (me.review_note ? ': ' + me.review_note : '') + '. تواصل معنا لمعالجة السبب.'));
    var c = function (st) { return S.ads.filter(function (a) { return a.status === st; }).length; };
    var stats = el('div', 'stats');
    [['منشورة', c('published')], ['قيد المراجعة', c('in_review')], ['مسودات', c('draft') + c('rejected')], ['طلبات استئجار', S.ads.reduce(function (n, a) { return n + (a.requests || 0); }, 0)]].forEach(function (s) {
      var b = el('div', 'stat'); add(b, el('div', 'k', s[0]), el('div', 'v num', s[1])); stats.appendChild(b);
    });
    main.appendChild(stats);
    var head = el('div', 'head'); head.appendChild(el('h2', null, 'إعلاناتي')); main.appendChild(head);
    if (!S.ads.length) {
      var e = el('div', 'empty'); add(e, el('b', null, 'ما عندك إعلانات بعد'), document.createTextNode('أضف أول إعلان لوحدتك، ويأخذ منك دقائق.'), el('br'), btn('أضف إعلانك الأول', 'btn btn-main', function () { editor(null); }));
      main.appendChild(e);
    } else {
      var g = el('div', 'grid'); S.ads.forEach(function (a) { g.appendChild(adCard(a)); }); main.appendChild(g);
    }
    add(root, hero, main);
  }
  function adCard(a) {
    var c = el('article', 'ad'), pic = el('div', 'pic', a.cover_url ? '' : 'بدون صور'), st = STATUS[a.status] || [a.status, ''];
    if (a.cover_url) { var im = el('img'); im.src = a.cover_url; im.alt = ''; im.loading = 'lazy'; pic.appendChild(im); }
    pic.appendChild(el('span', 'tag ' + st[1], st[0]));
    var body = el('div', 'body'), amount = el('div', 'amount');
    add(amount, el('span', 'num', sar(a.monthly_price)), document.createTextNode(' ريال '), el('small', null, 'في الشهر'));
    add(body, el('h3', null, a.title), el('div', 'meta', [TYPE[a.unit_type], a.district ? 'حي ' + a.district : null, a.requests ? a.requests + ' طلب استئجار' : null].filter(Boolean).join('، ')), amount);
    var miss = missing(a);
    if (a.status === 'rejected' && a.review_note) body.appendChild(el('div', 'why', 'ملاحظة المراجعة: ' + a.review_note));
    if ((a.status === 'draft' || a.status === 'rejected') && miss.length) body.appendChild(el('div', 'todo', 'ناقص: ' + miss.join('، ')));
    if (a.status === 'in_review') body.appendChild(el('div', 'meta', 'أرسل للمراجعة ' + day(a.submitted_at) + '. نتحقق من الترخيص وننشره.'));
    if (a.status === 'published' && a.ad_license_expiry) body.appendChild(el('div', 'meta', 'ترخيص الإعلان ساري حتى ' + day(a.ad_license_expiry)));
    var act = el('div', 'act');
    var setSt = function (status, done) { return function () { api('/api/adv/ads/' + a.id + '/status', { status: status }).then(function (r) { if (!r.ok) { toast(msg(r)); return; } toast(done); loadBoard(); }); }; };
    if (a.status === 'draft' || a.status === 'rejected') {
      act.appendChild(btn(miss.length ? 'أكمل الإعلان' : 'تعديل', 'btn btn-soft', function () { editor(a, miss.length ? null : 3); }));
      if (!miss.length) act.appendChild(btn('أرسل للمراجعة', 'btn btn-main', function () { submit(a.id); }));
      act.appendChild(btn('حذف', 'btn btn-danger', function () { confirmSheet('حذف الإعلان', 'يحذف الإعلان وصوره نهائيًا.', 'حذف', function () { remove(a.id); }, true); }));
    } else if (a.status === 'in_review') {
      add(act, btn('تعديل', 'btn btn-soft', function () { editor(a); }), btn('سحب من المراجعة', 'btn btn-soft', setSt('draft', 'رجع الإعلان مسودة')));
    } else if (a.status === 'published') {
      var view = el('a', 'btn btn-dark', 'عرض الإعلان'); view.href = '/unit/' + a.id; view.target = '_blank';
      add(act, view, btn('تعديل', 'btn btn-soft', function () { editor(a); }), btn('إيقاف العرض', 'btn btn-soft', setSt('paused', 'تم إيقاف عرض الإعلان')));
    } else if (a.status === 'paused') {
      add(act, btn('إعادة العرض', 'btn btn-main', setSt('published', 'رجع الإعلان للعرض')), btn('تعديل', 'btn btn-soft', function () { editor(a); }),
        btn('حذف', 'btn btn-danger', function () { confirmSheet('حذف الإعلان', 'يحذف الإعلان وصوره نهائيًا.', 'حذف', function () { remove(a.id); }, true); }));
    }
    if (act.firstChild) body.appendChild(act);
    add(c, pic, body); return c;
  }
  function submit(id) {
    return api('/api/adv/ads/' + id + '/submit', {}).then(function (r) {
      if (!r.ok) { toast(msg(r)); return false; }
      toast('وصلنا إعلانك، نراجعه وننشره بعد التحقق من الترخيص'); return loadBoard().then(function () { return true; });
    });
  }
  function remove(id) { api('/api/adv/ads/' + id + '/delete', {}).then(function (r) { if (!r.ok) { toast(msg(r)); return; } toast('تم حذف الإعلان'); loadBoard(); }); }

  /* ───── محرر الإعلان ───── */
  var STEPS = ['الأساسيات', 'التفاصيل', 'الترخيص', 'الصور والإرسال'];
  function editor(ad, startAt) {
    var A = ad ? JSON.parse(JSON.stringify(ad)) : { unit_type: 'apartment', beds: 1, baths: 1, furnished: true, min_months: 1, max_months: 12, price_includes: [], price_excludes: [], photos: [] };
    A.photos = A.photos || []; var step = startAt || 0, collect = function () {};
    root.textContent = ''; window.scrollTo(0, 0);
    var hero = el('section', 'hero2'), hw = el('div', 'wrap'), h = el('h1', null, ad ? 'تعديل الإعلان' : 'إعلان جديد');
    h.appendChild(el('small', null, 'يحفظ تلقائيًا كمسودة مع كل خطوة'));
    add(hw, h, btn('إغلاق', 'btn btn-soft', function () { loadBoard(); })); hero.appendChild(hw);
    var box = el('main', 'editor'), nav = el('div', 'steps'), pane = el('div', 'pane');
    add(box, nav, pane); add(root, hero, box);

    function payload() {
      return { title: A.title, unit_type: A.unit_type, district: A.district, monthly_price: A.monthly_price, area_m2: A.area_m2, beds: A.beds, baths: A.baths, furnished: A.furnished,
        description: A.description, price_includes: A.price_includes, price_excludes: A.price_excludes, min_months: A.min_months, max_months: A.max_months, available_from: A.available_from || null,
        ad_license_number: A.ad_license_number, ad_license_expiry: A.ad_license_expiry || null, ad_license_link: A.ad_license_link || null };
    }
    function save() {
      return api('/api/adv/ads' + (A.id ? '/' + A.id : ''), payload()).then(function (r) {
        if (r.ok) { A.id = r.body.id; if (r.body.status) A.status = r.body.status; if (r.body.back_to_review) toast('تغيرت بيانات الترخيص: الإعلان رجع للمراجعة'); }
        return r;
      });
    }
    function goTo(n) { step = n; draw(); window.scrollTo(0, 0); }
    function next(err, go) {
      var bad = collect(); err.textContent = '';
      if (bad) { err.textContent = bad; return; }
      go.disabled = true;
      save().then(function (r) { go.disabled = false; if (!r.ok) { err.textContent = msg(r, 'تعذر الحفظ'); return; } goTo(step + 1); })
        .catch(function () { go.disabled = false; err.textContent = 'تعذر الاتصال، حاول مرة ثانية'; });
    }
    function footer(nextText) {
      var err = el('div', 'err'), foot = el('div', 'foot'); err.setAttribute('role', 'alert');
      var go = btn(nextText || 'حفظ ومتابعة', 'btn btn-main', function () { next(err, go); });
      if (step > 0) foot.appendChild(btn('السابق', 'btn btn-soft', function () { collect(); goTo(step - 1); }));
      foot.appendChild(go); add(pane, foot, err);
    }
    function draw() {
      nav.textContent = '';
      STEPS.forEach(function (s, i) {
        var b = btn((i + 1) + '. ' + s, i < step ? 'done' : null, function () { if (i < step) { collect(); goTo(i); } });
        if (i === step) b.setAttribute('aria-current', 'step'); if (i > step) b.disabled = true; nav.appendChild(b);
      });
      var cur = nav.querySelector('[aria-current]'); if (cur && window.innerWidth < 520) nav.querySelectorAll('button').forEach(function (b, i) { if (i !== step) b.textContent = String(i + 1); });
      pane.textContent = ''; [stepBasics, stepDetails, stepLicence, stepPhotos][step]();
    }

    function stepBasics() {
      add(pane, el('h2', null, 'بيانات الوحدة الأساسية'), el('p', 'sub', 'هذه البيانات تظهر في بطاقة الإعلان.'));
      var title = input('text', A.title, { max: 120, placeholder: 'مثال: شقة غرفتين مفروشة قريبة من الكورنيش' });
      var type = select(Object.keys(TYPE).map(function (k) { return [k, TYPE[k]]; }), A.unit_type);
      var dist = input('text', A.district, { max: 60, placeholder: 'ابحث باسم الحي واختره' }), dl = el('datalist'); dl.id = 'dlist';
      S.districts.forEach(function (d) { var o = el('option'); o.value = d; dl.appendChild(o); }); dist.setAttribute('list', 'dlist');
      var price = input('number', A.monthly_price), area = input('number', A.area_m2);
      var beds = select([[0, 'بدون (استوديو)'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6 أو أكثر']], A.beds == null ? 1 : Math.min(6, A.beds));
      var baths = select([[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5 أو أكثر']], A.baths == null ? 1 : Math.min(5, Math.max(1, A.baths)));
      var furn = select([['1', 'مفروشة'], ['0', 'غير مفروشة']], A.furnished === false ? '0' : '1');
      var r1 = el('div', 'row2'), r2 = el('div', 'row2'), r3 = el('div', 'row2');
      add(r1, field('نوع الوحدة', type), field('الحي (جدة)', dist, 'اختر من قائمة أحياء جدة.')); r1.appendChild(dl);
      add(r2, field('السعر الشهري (ريال)', price), field('المساحة (م²)', area));
      add(r3, field('غرف النوم', beds), field('دورات المياه', baths));
      add(pane, field('عنوان الإعلان', title, 'اكتب نوع الوحدة وأهم ميزة وموقعها.'), r1, r2, r3, field('التأثيث', furn));
      collect = function () {
        A.title = title.value.trim(); A.unit_type = type.value; A.district = dist.value.trim(); A.monthly_price = price.value; A.area_m2 = area.value || null;
        A.beds = +beds.value; A.baths = +baths.value; A.furnished = furn.value === '1';
        if (A.title.length < 8) return 'اكتب عنوانًا واضحًا للإعلان (8 أحرف على الأقل)';
        A.district = A.district.replace(/^حي\s+/, '');
        if (!A.district) return 'اختر الحي';
        if (S.districts.length && S.districts.indexOf(A.district) < 0) return 'اختر الحي من القائمة';
        if (!(+A.monthly_price > 0)) return 'اكتب السعر الشهري بالريال';
        if (!(+A.area_m2 > 0)) return 'اكتب مساحة الوحدة بالمتر المربع';
        return null;
      };
      footer();
    }

    function stepDetails() {
      add(pane, el('h2', null, 'تفاصيل السعر والمدة'), el('p', 'sub', 'وضّح للمستأجر وش يشمل السعر قبل ما يطلب.'));
      var incl = (A.price_includes || []).slice(), excl = (A.price_excludes || []).slice();
      var all = SERVICES.concat(incl, excl).filter(function (x, i, arr) { return arr.indexOf(x) === i; });
      var o1 = el('div', 'opts'), o2 = el('div', 'opts no');
      function chips() {
        o1.textContent = ''; o2.textContent = '';
        all.forEach(function (s) {
          var a = btn(s, null, function () { toggle(incl, excl, s); }), b = btn(s, null, function () { toggle(excl, incl, s); });
          a.setAttribute('aria-pressed', String(incl.indexOf(s) >= 0)); b.setAttribute('aria-pressed', String(excl.indexOf(s) >= 0)); o1.appendChild(a); o2.appendChild(b);
        });
      }
      function toggle(mine, other, s) { var i = mine.indexOf(s); if (i >= 0) mine.splice(i, 1); else { mine.push(s); var j = other.indexOf(s); if (j >= 0) other.splice(j, 1); } chips(); }
      chips();
      var w1 = el('div', 'f'), w2 = el('div', 'f'); add(w1, el('label', null, 'السعر يشمل'), o1); add(w2, el('label', null, 'السعر لا يشمل'), o2);
      var mo = []; for (var i = 1; i <= 12; i++) mo.push([i, i === 1 ? 'شهر' : i === 2 ? 'شهران' : i === 12 ? 'سنة (12 شهرًا)' : i <= 10 ? i + ' أشهر' : i + ' شهرًا']);
      var min = select(mo, A.min_months || 1), max = select(mo, A.max_months || 12), from = input('date', A.available_from), desc = input('area', A.description, { max: 1500, placeholder: 'اكتب وصفًا صادقًا للوحدة: التجهيزات، الدور، القرب من الخدمات، وأي شروط للسكن.' });
      var r = el('div', 'row2'); add(r, field('أقل مدة إيجار', min), field('أقصى مدة إيجار', max));
      add(pane, w1, w2, r, field('متاحة من تاريخ (اختياري)', from), field('وصف الوحدة', desc, 'الوصف لازم يطابق واقع الوحدة وبيانات ترخيص الإعلان.'));
      collect = function () {
        A.price_includes = incl; A.price_excludes = excl; A.min_months = +min.value; A.max_months = +max.value; A.available_from = from.value || null; A.description = desc.value.trim();
        if (A.min_months > A.max_months) return 'أقل مدة لازم تكون أصغر من أو تساوي أقصى مدة';
        return null;
      };
      footer();
    }

    function stepLicence() {
      add(pane, el('h2', null, 'ترخيص الإعلان العقاري'), el('p', 'sub', 'نظام الوساطة العقارية يشترط ترخيصًا لكل إعلان عقاري.'));
      var info = el('div', 'info');
      add(info, el('b', null, 'من وين أجيب رقم الترخيص؟ '), document.createTextNode('تصدره من منصة الهيئة العامة للعقار، ويظهر في شهادة ترخيص الإعلان مع رمز QR. نتحقق منه في موقع الهيئة قبل نشر إعلانك، ويظهر للزوار مع رابط التحقق.'));
      var num = input('text', A.ad_license_number, { ltr: true, max: 40, placeholder: 'رقم الترخيص كما في الشهادة' });
      num.addEventListener('input', function () { num.value = toLatin(num.value).replace(/\s+/g, ''); });
      var exp = input('date', A.ad_license_expiry), link = input('url', A.ad_license_link, { ltr: true, placeholder: 'https://...rega.gov.sa/...' });
      var qr = btn('اقرأ الرابط من رمز QR في شهادة الترخيص', 'btn btn-soft block', function () {
        var pick = el('input'); pick.type = 'file'; pick.accept = 'image/*';
        pick.onchange = function () {
          var file = pick.files && pick.files[0]; if (!file) return; toast('جاري قراءة الرمز');
          readQr(file).then(function (text) { if (!isRega(text)) { toast('الرمز لا يحتوي رابطًا من موقع الهيئة العامة للعقار'); return; } link.value = text; toast('تمت قراءة رابط الترخيص'); })
            .catch(function () { toast('ما قدرنا نقرأ الرمز، جرّب صورة أوضح أو اترك الرابط فارغًا'); });
        };
        pick.click();
      });
      qr.style.marginBottom = '14px';
      var r = el('div', 'row2'); add(r, field('رقم ترخيص الإعلان', num), field('تاريخ انتهاء الترخيص', exp));
      add(pane, info, r, field('رابط الترخيص من الهيئة (اختياري)', link, 'الصورة تُقرأ داخل جهازك ولا تُرفع. الرابط يختصر على الزائر خطوة البحث.'), qr);
      collect = function () {
        A.ad_license_number = num.value.trim(); A.ad_license_expiry = exp.value || null; A.ad_license_link = link.value.trim() || null;
        if (A.ad_license_number && !/^[0-9A-Za-z\-\/]{4,40}$/.test(A.ad_license_number)) return 'رقم ترخيص الإعلان غير صحيح';
        if (A.ad_license_expiry && A.ad_license_expiry < today()) return 'ترخيص الإعلان منتهٍ، جدده من منصة الهيئة';
        if (A.ad_license_link && !isRega(A.ad_license_link)) return 'رابط الترخيص لازم يكون من موقع الهيئة العامة للعقار (rega.gov.sa)';
        return null;
      };
      footer();
    }

    function stepPhotos() {
      collect = function () { return null; };
      add(pane, el('h2', null, 'صور الوحدة'), el('p', 'sub', 'صور حقيقية وحديثة للوحدة نفسها، حتى ' + S.maxPhotos + ' صور. أول صورة هي الغلاف.'));
      var grid = el('div', 'photos'), sum = el('ul', 'sum'), err = el('div', 'err'), foot = el('div', 'foot'); err.setAttribute('role', 'alert');
      var send = btn('أرسل للمراجعة', 'btn btn-main', function () {
        send.disabled = true; err.textContent = '';
        api('/api/adv/ads/' + A.id + '/submit', {}).then(function (r) {
          send.disabled = false; if (!r.ok) { err.textContent = msg(r); return; }
          toast('وصلنا إعلانك، نراجعه وننشره بعد التحقق من الترخيص'); loadBoard();
        }).catch(function () { send.disabled = false; err.textContent = 'تعذر الاتصال، حاول مرة ثانية'; });
      });
      function change(url, action) { api('/api/adv/ads/' + A.id + '/photos', { url: url, action: action }).then(function (r) { if (!r.ok) { toast(msg(r)); return; } A.photos = r.body.photos; A.cover_url = A.photos[0] || null; paint(); }); }
      function paint() {
        grid.textContent = '';
        A.photos.forEach(function (p, i) {
          var c = el('div', 'ph'), im = el('img'), tools = el('div', 'tools'); im.src = p; im.alt = 'صورة ' + (i + 1); c.appendChild(im);
          if (i === 0) c.appendChild(el('span', 'tag dark', 'الغلاف')); else tools.appendChild(btn('اجعلها الغلاف', null, function () { change(p, 'cover'); }));
          tools.appendChild(btn('حذف', null, function () { change(p, 'delete'); })); c.appendChild(tools); grid.appendChild(c);
        });
        if (A.photos.length < S.maxPhotos) grid.appendChild(btn('+ أضف صورًا', 'addph', pickPhotos));
        sum.textContent = '';
        var checks = [[!!A.ad_license_number, 'رقم ترخيص الإعلان'], [!!A.ad_license_expiry, 'تاريخ انتهاء الترخيص'], [+A.area_m2 > 0, 'مساحة الوحدة'], [A.photos.length > 0, 'صورة واحدة على الأقل']];
        checks.forEach(function (k) { var li = el('li', k[0] ? 'y' : 'n'); add(li, el('i', null, k[0] ? '✓' : '!'), document.createTextNode(k[1] + (k[0] ? '' : ' ناقص'))); sum.appendChild(li); });
        var ready = checks.every(function (k) { return k[0]; }), can = !A.status || A.status === 'draft' || A.status === 'rejected';
        send.classList.toggle('hidden', !can); send.disabled = !ready;
      }
      function pickPhotos() {
        var pick = el('input'); pick.type = 'file'; pick.accept = 'image/*'; pick.multiple = true;
        pick.onchange = function () {
          var files = [].slice.call(pick.files || [], 0, S.maxPhotos - A.photos.length); if (!files.length) return;
          toast('جاري رفع ' + (files.length === 1 ? 'الصورة' : files.length + ' صور'));
          files.reduce(function (p, f) { return p.then(function () { return upload(f); }); }, Promise.resolve()).then(function () { toast('تم حفظ الصور'); }).catch(function (e) { toast(e && e.message ? e.message : 'تعذر رفع الصورة'); });
        };
        pick.click();
      }
      function upload(file) {
        return shrink(file).then(function (data) { return api('/api/adv/ads/' + A.id + '/photo', { data: data }); }).then(function (r) {
          if (!r.ok) throw new Error(msg(r, 'تعذر رفع الصورة')); A.photos = r.body.photos; A.cover_url = A.photos[0]; paint();
        });
      }
      foot.appendChild(btn('السابق', 'btn btn-soft', function () { goTo(step - 1); }));
      foot.appendChild(btn('حفظ وإغلاق', 'btn btn-soft', function () { toast('تم حفظ الإعلان'); loadBoard(); }));
      foot.appendChild(send);
      add(pane, grid, sum, el('p', 'hint', 'بعد الإرسال نتحقق من ترخيص الإعلان في موقع الهيئة العامة للعقار، ثم ينشر إعلانك. لو فيه ملاحظة تظهر لك هنا.'), foot, err);
      paint();
    }
    draw();
  }

  /* تصغير الصورة قبل الرفع */
  function shrink(file) {
    return new Promise(function (ok, no) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var k = Math.min(1, 1600 / Math.max(img.width, img.height)), cv = el('canvas');
        cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
        var q = 0.84, data = cv.toDataURL('image/jpeg', q);
        while (data.length > 1500000 && q > 0.4) { q -= 0.12; data = cv.toDataURL('image/jpeg', q); }
        ok(data);
      };
      img.onerror = function () { no(new Error('تعذر قراءة الصورة')); };
      img.src = url;
    });
  }
  /* قراءة رابط الترخيص من رمز QR داخل المتصفح، بدون رفع الصورة */
  function loadQr() { if (window.jsQR) return Promise.resolve(); return new Promise(function (ok, no) { var s = el('script'); s.src = '/vendor/jsQR.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  function readQr(file) {
    return loadQr().then(function () {
      return new Promise(function (ok, no) {
        var url = URL.createObjectURL(file), img = new Image();
        img.onload = function () {
          URL.revokeObjectURL(url); var sizes = [1400, 900, 2200], found = null;
          for (var i = 0; i < sizes.length && !found; i++) {
            var k = Math.min(1, sizes[i] / Math.max(img.width, img.height)), cv = el('canvas');
            cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k));
            var cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, cv.width, cv.height);
            var d = cx.getImageData(0, 0, cv.width, cv.height), q = window.jsQR(d.data, d.width, d.height);
            if (q && q.data) found = q.data.trim();
          }
          found ? ok(found) : no(new Error('none'));
        };
        img.onerror = function () { no(new Error('image')); };
        img.src = url;
      });
    });
  }
  function isRega(link) { try { var u = new URL(link); return u.protocol === 'https:' && (u.hostname === 'rega.gov.sa' || /\.rega\.gov\.sa$/.test(u.hostname)); } catch (e) { return false; } }

  /* ───── حسابي ───── */
  function accountSheet() {
    var me = S.me; if (!me) return;
    sheet('حسابي', function (box) {
      var who = el('div', 'urow'), info = el('div'), stTxt = me.status === 'approved' ? 'حساب معتمد' : me.status === 'pending' ? 'قيد المراجعة' : 'موقوف';
      add(info, el('b', null, me.capacity === 'broker' ? 'وسيط عقاري' : 'مالك'), el('span', 'num', me.phone));
      add(who, info, el('span', 'tag ' + (me.status === 'approved' ? 'ok' : me.status === 'pending' ? 'warn' : 'bad'), stTxt)); box.appendChild(who);
      var f = el('form'), name = input('text', me.name, { max: 80 }), em = input('email', me.email, { ltr: true, placeholder: 'name@example.com' }), cur = input('password', '', { ltr: true, auto: 'current-password' }), nw = input('password', '', { ltr: true, auto: 'new-password' });
      f.noValidate = true; em.autocapitalize = 'off'; em.spellcheck = false;
      var fName = vfield('الاسم', name, '', RULES.name, { trim: true }), fEm = vfield('البريد الإلكتروني', em, '', RULES.email, { trim: true, lower: true });
      var fNw = passField('كلمة المرور الجديدة', nw, '10 أحرف على الأقل.', function (v) { return v ? RULES.password(v) : { ok: true }; });
      var fCur = passField('كلمة المرور الحالية', cur, 'اتركها فارغة إذا لا تريد تغيير كلمة المرور.', function (v) { return v || !nw.value ? { ok: true } : { msg: 'اكتب كلمة المرور الحالية لتغييرها' }; });
      var go = el('button', 'btn btn-main block', 'حفظ'), err = el('div', 'err'); go.type = 'submit'; err.setAttribute('role', 'alert');
      add(f, fName, fEm);
      if (me.capacity === 'broker') { var fl = input('text', me.fal_license, { ltr: true }); fl.disabled = true; f.appendChild(field('رقم رخصة فال', fl, 'لتعديل الرخصة تواصل مع إدارة المنصة.')); }
      add(f, fCur, fNw, go, err);
      f.addEventListener('submit', function (e) {
        e.preventDefault(); err.textContent = '';
        if (!checkAll([fName, fEm, fCur, fNw])) return;
        go.disabled = true;
        var v = { name: name.value.trim(), email: em.value.trim() }; if (nw.value) { v.current_password = cur.value; v.new_password = nw.value; }
        api('/api/adv/me', v).then(function (r) {
          go.disabled = false; if (!r.ok) { err.textContent = msg(r, 'تعذر الحفظ'); return; }
          me.name = v.name || me.name; me.email = v.email; closeSheet(); toast(nw.value ? 'تم تغيير كلمة المرور' : 'تم الحفظ'); viewBoard();
        }).catch(function () { go.disabled = false; err.textContent = 'تعذر الاتصال، حاول مرة ثانية'; });
      });
      box.appendChild(f);
      var out = btn('تسجيل الخروج', 'btn btn-soft block', function () { api('/api/adv/logout', {}).then(function () { closeSheet(); S.me = null; viewAuth(); }); });
      out.style.marginTop = '8px'; box.appendChild(out);
    });
  }
  $('acct').onclick = accountSheet;

  /* ───── البداية ───── */
  api('/api/adv/me').then(function (r) {
    if (r.ok) { S.me = r.body; loadBoard(); }
    else viewAuth(/[?&#]new\b/.test(location.search + location.hash) ? 'register' : 'login');
  }).catch(function () { viewAuth(); });
})();
