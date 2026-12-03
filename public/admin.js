(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var S = { tab: 'home', overview: null, inquiries: [], leads: [], units: [], districts: [], contracts: [], payments: [], maintenance: [], complaints: [], advertisers: [], reports: [], advTab: 'accounts', tg: null, me: null, cmpFilter: 'open',
    reqTab: 'inquiry', payFilter: 'open', conFilter: 'active', mntFilter: 'open' };

  var TYPE = { studio: 'استوديو', apartment: 'شقة', villa: 'فيلا', floor: 'دور', annex: 'ملحق' };
  var USTATUS = { published: ['معروضة', 'ok'], rented: ['مؤجرة', 'warn'], paused: ['موقوفة', ''], draft: ['مسودة', ''], in_review: ['بانتظار المراجعة', 'warn'], rejected: ['مرفوض', ''] };
  var ASTATUS = { pending: ['بانتظار الاعتماد', 'warn'], approved: ['معتمد', 'ok'], suspended: ['موقوف', 'bad'] };
  var REASON = { unavailable: 'الوحدة غير متاحة', wrong_price: 'السعر غير صحيح', photos_mismatch: 'الصور لا تطابق الوحدة', wrong_location: 'الموقع غير صحيح', misleading: 'معلومات مضللة', violates_reality: 'مخالف للواقع', duplicate: 'إعلان مكرر', advertiser_issue: 'مشكلة مع المعلن', other: 'سبب آخر' };
  var KIND = { owner: 'مالك وحدة', b2b: 'جهة أو شركة', notify: 'باحث عن سكن' };
  var METHOD = { transfer: 'تحويل بنكي', cash: 'نقد', card: 'بطاقة', other: 'أخرى' };
  var CMP_OPEN = ['received', 'in_review', 'awaiting'];
  var CMP_CAT = { unit: 'وحدة أو إعلان', service: 'الخدمة أو التعامل', contract: 'عقد أو دفعات', privacy: 'الخصوصية والبيانات', ip: 'حقوق ملكية فكرية', other: 'أخرى' };
  var CMP_STATUS = { received: ['مستلمة', 'warn'], in_review: ['قيد المراجعة', 'warn'], awaiting: ['بانتظار العميل', ''], resolved: ['تم الحل', 'ok'], escalated: ['مصعّدة', 'bad'] };
  var REGA_CHECK = encodeURI('https://rega.gov.sa/rega-services/real-estate-inquiries/الاستعلام-عن-ترخيص-الاعلان-العقاري/');
  var PRIO = { high: ['عاجل', 'bad'], normal: ['عادي', ''], low: ['منخفض', ''] };

  /* ───── أدوات ───── */
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function add(parent) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]); return parent; }
  function sar(n) { return Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 }); }
  function day(iso) { if (!iso) return ''; var d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso); return d.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function stamp(iso) { var d = new Date(iso); return d.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { day: 'numeric', month: 'short' }) + '، ' + d.toLocaleTimeString('ar-SA-u-nu-latn', { hour: 'numeric', minute: '2-digit' }); }
  function today() { var d = new Date(Date.now() + 3 * 3600 * 1000); return d.toISOString().slice(0, 10); }
  function intl(p) { p = String(p || '').replace(/[^\d]/g, ''); return p.indexOf('05') === 0 ? '966' + p.slice(1) : p; }
  function months(n) { return n + (n === 1 ? ' شهر' : n === 2 ? ' شهرين' : n <= 10 ? ' أشهر' : ' شهر'); }
  function tag(txt, cls) { return el('span', 'tag' + (cls ? ' ' + cls : ''), txt); }
  function btn(txt, cls, fn) { var b = el('button', cls, txt); b.type = 'button'; b.onclick = fn; return b; }
  function contact(phone) {
    var act = el('div', 'act');
    var call = el('a', 'call', phone); call.href = 'tel:' + phone;
    var wa = el('a', 'wa', 'واتساب'); wa.href = 'https://wa.me/' + intl(phone); wa.target = '_blank'; wa.rel = 'noopener';
    return add(act, call, wa);
  }
  function toast(msg) {
    var t = el('div', 'toast', msg); t.setAttribute('role', 'status'); document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2600);
  }
  function api(path, body) {
    return fetch(path, { method: body ? 'POST' : 'GET', credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.status === 401 && path !== '/api/admin/login') show(false);
        return { status: r.status, ok: r.ok, body: j };
      }); });
  }
  function show(inside) { $('gate').classList.toggle('hidden', inside); $('board').classList.toggle('hidden', !inside); if (!inside) closeSheet(); }

  /* ───── النافذة والنماذج ───── */
  function closeSheet() { $('layer').textContent = ''; document.body.style.overflow = ''; }
  function sheet(title, build) {
    closeSheet();
    var veil = el('div', 'veil'), box = el('div', 'sheet'), h = el('h3');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', title);
    add(h, el('span', null, title), btn('×', 'x', closeSheet)); h.lastChild.setAttribute('aria-label', 'إغلاق');
    add(box, h); build(box); add(veil, box);
    veil.addEventListener('click', function (e) { if (e.target === veil) closeSheet(); });
    $('layer').appendChild(veil); document.body.style.overflow = 'hidden';
    var first = box.querySelector('input,select,textarea'); if (first && window.innerWidth > 640) first.focus();
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });

  /* fields: [{k, label, type, value, options, required, hint, ltr, half}] */
  function form(box, fields, submitText, onSubmit) {
    var f = el('form'), inputs = {}, row = null;
    fields.forEach(function (d) {
      var wrap = el('div', 'f'), input, id = 'f_' + d.k;
      if (d.type === 'check') {
        wrap = el('label', 'check'); input = el('input'); input.type = 'checkbox'; input.checked = !!d.value;
        add(wrap, input, el('span', null, d.label));
      } else {
        var lab = el('label', null, d.label); lab.htmlFor = id; add(wrap, lab);
        if (d.type === 'select') {
          input = el('select', 'in');
          d.options.forEach(function (o) { var op = el('option', null, o[1]); op.value = o[0]; input.appendChild(op); });
          if (d.value != null) input.value = String(d.value);
        } else if (d.type === 'area') { input = el('textarea', 'in'); input.value = d.value || ''; }
        else {
          input = el('input', 'in' + (d.ltr || d.type === 'number' || d.type === 'date' || d.type === 'tel' ? ' ltr' : ''));
          input.type = d.type || 'text'; input.value = d.value == null ? '' : d.value;
          if (d.type === 'number') { input.inputMode = 'decimal'; input.min = '0'; input.step = 'any'; }
          if (d.type === 'tel') { input.inputMode = 'tel'; input.placeholder = '05xxxxxxxx'; }
          if (d.list) { var dl = el('datalist'); dl.id = id + '_l'; d.list.forEach(function (o) { var op = el('option'); op.value = o; dl.appendChild(op); }); input.setAttribute('list', dl.id); wrap.appendChild(dl); }
        }
        input.id = id; if (d.required) input.required = true;
        add(wrap, input); if (d.hint) add(wrap, el('div', 'hint', d.hint));
      }
      inputs[d.k] = input;
      if (d.half) { if (!row) { row = el('div', 'row2'); f.appendChild(row); } row.appendChild(wrap); if (row.children.length === 2) row = null; }
      else { row = null; f.appendChild(wrap); }
    });
    var go = el('button', 'btn', submitText); go.type = 'submit';
    var err = el('div', 'err'); err.setAttribute('role', 'alert');
    add(f, go, err);
    f.addEventListener('submit', function (e) {
      e.preventDefault(); err.textContent = ''; go.disabled = true;
      var v = {}; Object.keys(inputs).forEach(function (k) { var i = inputs[k]; v[k] = i.type === 'checkbox' ? i.checked : i.value.trim(); });
      Promise.resolve(onSubmit(v)).then(function (r) {
        go.disabled = false;
        if (r && r.ok === false) err.textContent = (r.body && r.body.error) || 'تعذر الحفظ';
      }).catch(function () { go.disabled = false; err.textContent = 'تعذر الاتصال، حاول مرة ثانية'; });
    });
    box.appendChild(f);
    return inputs;
  }
  function saved(msg, reload) { return function (r) { if (!r.ok) return r; closeSheet(); toast(msg); return reload().then(function () { return r; }); }; }

  /* ───── التحميل ───── */
  function loadAll() {
    return api('/api/admin/overview').then(function (first) {
      if (first.status === 401) { show(false); return false; }
      return loadRest(first);
    });
  }
  function loadRest(first) {
    return Promise.all([Promise.resolve(first), api('/api/admin/requests'), api('/api/admin/units'), api('/api/admin/contracts'),
      api('/api/admin/payments'), api('/api/admin/maintenance'), api('/api/admin/telegram'), api('/api/admin/me'), api('/api/admin/complaints'), api('/api/admin/advertisers'), api('/api/admin/reports')]).then(function (r) {
      if (r.some(function (x) { return x.status === 401; })) { show(false); return false; }
      if (r.some(function (x) { return !x.ok; })) { show(true); $('stamp').textContent = 'تعذر تحميل البيانات، حاول مرة ثانية'; render(); return true; }
      S.overview = r[0].body; S.inquiries = r[1].body.inquiries; S.leads = r[1].body.leads;
      S.units = r[2].body.units; S.districts = r[2].body.districts; S.properties = r[2].body.properties || []; S.contracts = r[3].body.contracts;
      S.payments = r[4].body.payments; S.maintenance = r[5].body.maintenance; S.tg = r[6].body; S.me = r[7].body; S.complaints = r[8].body.complaints; S.advertisers = r[9].body.advertisers; S.reports = r[10].body.reports;
      $('acct').textContent = S.me.name || 'حسابي';
      show(true);
      $('stamp').textContent = (S.me.role === 'owner' ? 'مالك المنصة' : 'موظف') + '، آخر تحديث ' + new Date().toLocaleTimeString('ar-SA-u-nu-latn', { hour: 'numeric', minute: '2-digit' });
      render(); return true;
    });
  }

  /* ───── التنقل ───── */
  var TABS = [['home', 'الرئيسية'], ['requests', 'الطلبات'], ['units', 'الوحدات'], ['advertisers', 'المعلنون'], ['contracts', 'العقود'], ['payments', 'الدفعات'], ['maintenance', 'الصيانة'], ['complaints', 'الشكاوى']];
  function go(tab) { S.tab = tab; render(); window.scrollTo(0, 0); }
  function counts() {
    var isNew = function (x) { return (x.status || 'new') === 'new'; };
    return {
      requests: S.inquiries.filter(isNew).length + S.leads.filter(isNew).length,
      units: S.units.filter(function (u) { return u.status === 'in_review'; }).length,
      advertisers: S.advertisers.filter(function (a) { return a.status === 'pending'; }).length + S.reports.filter(function (x) { return x.status === 'new'; }).length,
      payments: S.payments.filter(function (p) { return p.overdue; }).length,
      maintenance: S.maintenance.filter(function (m) { return m.status !== 'done'; }).length,
      complaints: S.complaints.filter(function (c) { return CMP_OPEN.indexOf(c.status) >= 0; }).length,
    };
  }
  function renderNav() {
    var nav = $('nav'), c = counts(); nav.textContent = '';
    TABS.forEach(function (t) {
      var b = btn(t[1], null, function () { go(t[0]); });
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(S.tab === t[0]));
      if (c[t[0]]) b.appendChild(el('span', 'dot' + (t[0] === 'payments' || t[0] === 'complaints' ? ' red' : ''), c[t[0]]));
      nav.appendChild(b);
    });
    var cur = nav.querySelector('[aria-selected=true]'); if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  function head(title, sub, addText, addFn) {
    var h = el('div', 'head'), t = el('h2', null, title);
    if (sub) { t.appendChild(document.createTextNode(' ')); t.appendChild(el('span', 'sub', sub)); }
    return add(h, t, addText ? btn(addText, 'add', addFn) : null);
  }
  function chips(options, current, onPick) {
    var c = el('div', 'chips');
    options.forEach(function (o) { var b = btn(o[1], null, function () { onPick(o[0]); }); b.setAttribute('aria-pressed', String(current === o[0])); c.appendChild(b); });
    return c;
  }
  function empty(title, text) { var e = el('div', 'empty'); return add(e, el('b', null, title), document.createTextNode(text || '')); }
  function render() {
    renderNav();
    var v = $('view'); v.textContent = '';
    ({ home: viewHome, requests: viewRequests, units: viewUnits, advertisers: viewAdvertisers, contracts: viewContracts, payments: viewPayments, maintenance: viewMaintenance, complaints: viewComplaints })[S.tab](v);
  }

  /* ───── الرئيسية ───── */
  function tile(k, value, unit, sub, cls, tab) {
    var t = btn(null, 'tile' + (cls ? ' ' + cls : ''), function () { go(tab); });
    var v = el('div', 'v'); v.appendChild(el('span', 'num', value)); if (unit) { v.appendChild(document.createTextNode(' ')); v.appendChild(el('small', null, unit)); }
    return add(t, el('div', 'k', k), v, el('div', 's', sub || ' '));
  }
  function viewHome(v) {
    var o = S.overview; if (!o) { v.appendChild(empty('لا توجد بيانات', '')); return; }
    var g = el('div', 'tiles');
    add(g,
      tile('الدخل الشهري من العقود السارية', sar(o.monthly_income), 'ريال', 'المحصّل هذا الشهر: ' + sar(o.collected_month) + ' ريال', 'wide', 'contracts'),
      tile('طلبات جديدة', o.new_inquiries + o.new_leads, null, o.new_inquiries + ' استئجار، ' + o.new_leads + ' اهتمام', (o.new_inquiries + o.new_leads) ? 'hot' : '', 'requests'),
      tile('دفعات متأخرة', o.overdue_count, null, o.overdue_count ? sar(o.overdue_amount) + ' ريال' : 'لا يوجد تأخير', o.overdue_count ? 'red' : '', 'payments'),
      tile('مستحقة خلال 7 أيام', o.due_week_count, null, o.due_week_count ? sar(o.due_week_amount) + ' ريال' : '', '', 'payments'),
      tile('الوحدات', o.units_total, null, o.units_rented + ' مؤجرة، ' + o.units_published + ' معروضة', '', 'units'),
      tile('عقود سارية', o.contracts_active, null, o.ending_soon ? o.ending_soon + ' تنتهي خلال 30 يوم' : '', o.ending_soon ? 'hot' : '', 'contracts'),
      tile('شكاوى مفتوحة', o.complaints_open, null, o.complaints_open ? 'الرد خلال 3 أيام عمل' : 'لا توجد شكاوى', o.complaints_open ? 'red' : '', 'complaints'),
      tile('صيانة مفتوحة', o.maintenance_open, null, o.maintenance_cost_month ? 'تكلفة الشهر: ' + sar(o.maintenance_cost_month) + ' ريال' : '', '', 'maintenance'));
    v.appendChild(g);
    if (o.units_total) {
      var occ = Math.round(100 * o.units_rented / o.units_total), c = el('div', 'card'); c.style.marginTop = '12px';
      var top = el('div', 'top'); add(top, el('div', 'name', 'نسبة الإشغال'), el('div', 'amount num', occ + '%'));
      var bar = el('div', 'bar2'), fill = el('i'); fill.style.width = occ + '%'; bar.appendChild(fill);
      add(c, top, bar); v.appendChild(c);
    }
    v.appendChild(telegramStrip());
  }
  function telegramStrip(msg) {
    var t = S.tg || {}, box = el('div', 'strip' + (t.linked ? ' on' : ''));
    box.appendChild(el('span', null, msg || (!t.configured ? 'تنبيهات تيليجرام غير مفعلة: رمز البوت غير مضاف.' : t.linked ? 'تنبيهات تيليجرام مفعلة، مع ملخص يومي الساعة 9 صباحاً.' : 'اضغط Start في محادثة البوت ثم اربط التنبيهات.')));
    if (t.configured) {
      var b = btn(t.linked ? 'تنبيه تجريبي' : 'ربط التنبيهات', null, function () {
        b.disabled = true;
        api(t.linked ? '/api/admin/telegram/test' : '/api/admin/telegram/link', {}).then(function (r) {
          var text = !r.ok ? ((r.body && r.body.error) || 'تعذر التنفيذ') : t.linked ? 'أُرسل التنبيه التجريبي.' : 'تم الربط.';
          if (r.ok) t.linked = true;
          box.replaceWith(telegramStrip(text));
        }).catch(function () { b.disabled = false; });
      });
      box.appendChild(b);
    }
    return box;
  }

  /* ───── الطلبات ───── */
  function setStatus(type, x, status) {
    if ((x.status || 'new') === status) return;
    var prev = x.status; x.status = status; render();
    api('/api/admin/status', { type: type, id: x.id, status: status }).then(function (r) { if (!r.ok) { x.status = prev; render(); } })
      .catch(function () { x.status = prev; render(); });
  }
  function statusRow(type, x) {
    var st = el('div', 'st');
    [['new', 'جديد'], ['contacted', 'تم التواصل'], ['closed', 'مغلق']].forEach(function (s) {
      var b = btn(s[1], null, function () { setStatus(type, x, s[0]); }); b.setAttribute('aria-pressed', String((x.status || 'new') === s[0])); st.appendChild(b);
    });
    return st;
  }
  function viewRequests(v) {
    var isNew = function (x) { return (x.status || 'new') === 'new'; };
    v.appendChild(head('الطلبات'));
    v.appendChild(chips([['inquiry', 'طلبات الاستئجار (' + S.inquiries.filter(isNew).length + ')'], ['lead', 'تسجيلات الاهتمام (' + S.leads.filter(isNew).length + ')']], S.reqTab, function (k) { S.reqTab = k; render(); }));
    var rows = S.reqTab === 'inquiry' ? S.inquiries : S.leads, g = el('div', 'grid');
    if (!rows.length) g.appendChild(empty(S.reqTab === 'inquiry' ? 'لا توجد طلبات استئجار بعد' : 'لا توجد تسجيلات اهتمام بعد', ''));
    rows.forEach(function (x) {
      var c = el('div', 'card ' + ((x.status || 'new') === 'new' ? 'new' : x.status === 'closed' ? 'dim' : ''));
      var top = el('div', 'top'); add(top, el('div', 'name', x.name || 'بدون اسم'), el('div', 'when', stamp(x.created_at))); c.appendChild(top);
      var meta = el('div', 'meta');
      if (S.reqTab === 'inquiry') {
        c.appendChild(el('div', 'line', x.unit || 'وحدة محذوفة'));
        if (x.ref) meta.appendChild(tag(x.ref, 'ref'));
        if (x.months) meta.appendChild(tag(months(x.months)));
        if (x.move_in) meta.appendChild(tag('السكن: ' + day(x.move_in)));
        if (x.price) meta.appendChild(tag(sar(x.price) + ' ريال شهرياً'));
      } else { meta.appendChild(tag(KIND[x.kind] || x.kind)); if (x.city) meta.appendChild(tag(x.city)); }
      add(c, meta, contact(x.phone));
      if (S.reqTab === 'inquiry' && x.status !== 'closed') {
        var a = el('div', 'act'); a.appendChild(btn('إنشاء عقد من الطلب', 'prime', function () { contractForm(x); })); c.appendChild(a);
      }
      c.appendChild(statusRow(S.reqTab, x));
      g.appendChild(c);
    });
    v.appendChild(g);
  }

  /* ───── الوحدات ───── */
  function licenceTag(u) {
    if (!u.ad_license_number) return u.status === 'published' ? tag('بدون رقم ترخيص إعلان', 'bad') : tag('بدون ترخيص إعلان');
    if (u.ad_license_expiry && u.ad_license_expiry < today()) return tag('ترخيص الإعلان منتهٍ', 'bad');
    var until = u.ad_license_expiry ? '، حتى ' + day(u.ad_license_expiry) : '';
    if (!u.license_verified_at) return tag('ترخيص ' + u.ad_license_number + ' بانتظار التحقق', 'warn');
    return tag('ترخيص ' + u.ad_license_number + ' متحقق منه' + until, 'ok');
  }
  function licenceBlock(u) {
    if (!u.ad_license_number) return null;
    var box = el('div'), row = el('div', 'act');
    var open = el('a', 'soft', 'فتح صفحة الهيئة'); open.target = '_blank'; open.rel = 'noopener'; open.href = u.ad_license_link || REGA_CHECK;
    row.appendChild(open);
    if (u.license_verified_at) {
      box.appendChild(el('div', 'hint', 'تحقق منه ' + (u.license_verified_by || '') + ' في ' + day(u.license_verified_at)));
      row.appendChild(btn('إلغاء التحقق', 'soft', function () { verify(u, { verified: false }, 'تم إلغاء التحقق'); }));
    } else {
      box.appendChild(el('div', 'hint', 'افتح صفحة الهيئة وابحث برقم الترخيص ' + u.ad_license_number + '، وطابق الوحدة والمعلن وتاريخ الانتهاء، ثم أكّد.'));
      row.appendChild(btn('تأكيد التحقق', 'prime', function () {
        var canPublish = u.status === 'draft' || u.status === 'paused' || u.status === 'in_review';
        var publish = canPublish && window.confirm('تم التحقق. تعرض الوحدة في الموقع الآن؟');
        verify(u, { verified: true, publish: publish }, publish ? 'تم التحقق وعُرضت الوحدة' : 'تم تسجيل التحقق');
      }));
    }
    box.firstChild.style.marginTop = '10px'; box.appendChild(row);
    return box;
  }
  function verify(u, body, msg) {
    api('/api/admin/units/' + u.id + '/verify', body).then(function (r) {
      if (!r.ok) { toast((r.body && r.body.error) || 'تعذر التنفيذ'); return; }
      toast(msg); loadAll();
    });
  }
  /* قراءة رابط الترخيص من رمز QR في صورة الترخيص، داخل المتصفح بدون رفع الصورة */
  function loadQr() {
    if (window.jsQR) return Promise.resolve();
    return new Promise(function (ok, no) { var s = el('script'); s.src = '/vendor/jsQR.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  }
  function readQr(file) {
    return loadQr().then(function () {
      return new Promise(function (ok, no) {
        var url = URL.createObjectURL(file), img = new Image();
        img.onload = function () {
          URL.revokeObjectURL(url);
          var sizes = [1400, 900, 2200], found = null;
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
  function viewUnits(v) {
    v.appendChild(head('الوحدات', S.units.length ? '(' + S.units.length + ')' : '', '+ وحدة', function () { unitForm(null); }));
    if ((S.properties || []).length) {
      var pg = el('div', 'grid');
      S.properties.forEach(function (p) {
        var c = el('div', 'card'), b = el('div', 'body'), meta = el('div', 'meta');
        add(meta, p.district ? tag(p.district) : null, p.total_units ? tag(p.total_units + ' وحدة') : null, tag(p.models + ' نماذج'),
          p.map_url ? tag('رابط الموقع موجود', 'ok') : tag('بدون رابط موقع', 'warn'), p.lat != null ? tag('الإحداثيات مسجلة', 'ok') : null);
        var act = el('div', 'act');
        add(act, btn('تعديل العقار', 'soft', function () { propertyForm(p); }));
        if (p.map_url) { var o = el('a', 'soft', 'فتح الموقع'); o.href = p.map_url; o.target = '_blank'; o.rel = 'noopener'; act.appendChild(o); }
        add(b, el('div', 'name', p.name), meta, act); c.appendChild(b); pg.appendChild(c);
      });
      add(v, el('h3', null, 'العقارات'), pg, el('h3', null, 'الوحدات والنماذج'));
    }
    var g = el('div', 'grid');
    if (!S.units.length) g.appendChild(empty('لا توجد وحدات', 'أضف أول وحدة لتظهر في الموقع.'));
    S.units.forEach(function (u) {
      var c = el('div', 'card ucard'), pic = el('div', 'pic' + (u.cover_url ? '' : ' none'), u.cover_url ? '' : 'بدون صورة'), st = USTATUS[u.status] || [u.status, ''];
      if (u.cover_url) { var im = el('img'); im.src = u.cover_url; im.alt = ''; im.loading = 'lazy'; pic.appendChild(im); }
      pic.appendChild(tag(st[0], st[1]));
      var body = el('div', 'body'), top = el('div', 'top');
      var price = el('div', 'amount'); add(price, el('span', 'num', sar(u.monthly_price)), document.createTextNode(' '), el('small', null, 'ريال'));
      add(top, el('div', 'name', u.title), price);
      var meta = el('div', 'meta');
      add(meta, tag(TYPE[u.unit_type] || u.unit_type), u.district ? tag(u.district) : null, tag(u.beds + ' غرف، ' + u.baths + ' حمام'), u.area_m2 ? tag(u.area_m2 + ' م²') : null,
        tag(u.furnished ? 'مفروشة' : 'غير مفروشة'), licenceTag(u), u.maintenance_open ? tag('صيانة مفتوحة: ' + u.maintenance_open, 'warn') : null);
      add(body, top, meta);
      if (u.contract) body.appendChild(el('div', 'line', 'المستأجر: ' + u.contract.tenant_name + '، حتى ' + day(u.contract.end_date)));
      if (u.property) body.appendChild(el('div', 'line', 'العقار: ' + u.property.name + (u.units_count ? '، ' + u.units_count + ' وحدة من هذا النموذج' : '') + '، الصور: ' + ((u.photos || []).length)));
      if (!(u.monthly_price > 0)) body.appendChild(el('div', 'hint', 'ناقص: السعر الشهري. لا تنشر الوحدة بدونه.'));
      if (u.property && u.notes) body.appendChild(el('div', 'hint', u.notes));
      if (u.owner_name) body.appendChild(el('div', 'hint', 'المالك: ' + u.owner_name));
      if (u.advertiser) {
        var as = ASTATUS[u.advertiser.status] || ['', ''];
        body.appendChild(el('div', 'line', 'المعلن: ' + u.advertiser.name + ' (' + (u.advertiser.capacity === 'broker' ? 'وسيط، فال ' + (u.advertiser.fal_license || '') : 'مالك') + ')، حسابه ' + as[0]));
        if (u.status === 'rejected' && u.review_note) body.appendChild(el('div', 'hint', 'سبب الرفض: ' + u.review_note));
      }
      var act = el('div', 'act');
      add(body, licenceBlock(u));
      add(act, btn('تعديل', 'soft', function () { unitForm(u); }), btn(u.cover_url ? 'تغيير الصورة' : 'إضافة صورة', 'soft', function () { pickPhoto(u); }),
        u.status !== 'rented' && !u.advertiser ? btn('عقد جديد', 'prime', function () { contractForm(null, u); }) : null,
        u.advertiser ? btn('معاينة', 'soft', function () { previewUnit(u); }) : btn('عرض كما يراه العميل', 'soft', function () { window.open('/unit/' + u.id, '_blank'); }),
        u.advertiser && u.status !== 'rejected' && u.status !== 'rented' ? btn('رفض', 'danger', function () { rejectUnit(u); }) : null);
      add(body, act); add(c, pic, body); g.appendChild(c);
    });
    v.appendChild(g);
  }
  function propertyForm(p) {
    p = p || {};
    sheet(p.id ? 'تعديل العقار' : 'عقار جديد', function (box) {
      form(box, [
        { k: 'name', label: 'اسم العقار', value: p.name, required: true },
        { k: 'district', label: 'الحي', value: p.district, list: S.districts, half: true },
        { k: 'total_units', label: 'إجمالي الوحدات', type: 'number', value: p.total_units, half: true },
        { k: 'map_url', label: 'رابط الموقع في خرائط قوقل', value: p.map_url, ltr: true },
        { k: 'lat', label: 'خط العرض', value: p.lat, ltr: true, half: true, hint: 'مثال: 21.5934' },
        { k: 'lng', label: 'خط الطول', value: p.lng, ltr: true, half: true, hint: 'مثال: 39.1512' },
      ], 'حفظ', function (v) {
        return api('/api/admin/properties' + (p.id ? '/' + p.id : ''), v).then(saved('تم حفظ العقار', loadAll));
      });
    });
  }
  function unitForm(u) {
    u = u || {};
    sheet(u.id ? 'تعديل الوحدة' : 'وحدة جديدة', function (box) {
      var inputs = form(box, [
        { k: 'title', label: 'اسم الوحدة', value: u.title, required: true, hint: 'مثال: استوديو مفروش، برج السلامة' },
        { k: 'unit_type', label: 'النوع', type: 'select', value: u.unit_type || 'apartment', options: Object.keys(TYPE).map(function (k) { return [k, TYPE[k]]; }), half: true },
        { k: 'district', label: 'الحي', value: u.district, list: S.districts, half: true },
        { k: 'monthly_price', label: 'السعر الشهري (ريال)', type: 'number', value: u.monthly_price, required: true, half: true },
        { k: 'area_m2', label: 'المساحة (م²)', type: 'number', value: u.area_m2, half: true },
        { k: 'beds', label: 'غرف النوم', type: 'number', value: u.beds == null ? 1 : u.beds, half: true },
        { k: 'baths', label: 'دورات المياه', type: 'number', value: u.baths == null ? 1 : u.baths, half: true },
        { k: 'furnished', label: 'الوحدة مفروشة', type: 'check', value: u.furnished !== false },
        { k: 'price_includes', label: 'السعر يشمل', value: (u.price_includes || []).join('، '), hint: 'افصل بفاصلة: الماء، الإنترنت، الصيانة' },
        { k: 'price_excludes', label: 'السعر لا يشمل', value: (u.price_excludes || []).join('، ') },
        { k: 'status', label: 'الحالة', type: 'select', value: u.status || 'draft', options: (u.contract ? [['rented', 'مؤجرة']] : (USTATUS[u.status] && (u.status === 'in_review' || u.status === 'rejected') ? [[u.status, USTATUS[u.status][0]]] : []).concat([['draft', 'مسودة (لا تظهر في الموقع)'], ['published', 'معروضة في الموقع'], ['paused', 'موقوفة مؤقتاً']])), hint: u.contract ? '' : 'عرض الوحدة يحتاج رقم ترخيص إعلان تم التحقق منه.' },
        { k: 'ad_license_number', label: 'رقم ترخيص الإعلان العقاري', value: u.ad_license_number, ltr: true, half: true },
        { k: 'ad_license_expiry', label: 'انتهاء الترخيص', type: 'date', value: u.ad_license_expiry, half: true },
        { k: 'ad_license_link', label: 'رابط الترخيص من الهيئة', value: u.ad_license_link, ltr: true, hint: 'اختياري. رقم الترخيص يكفي، والرابط يختصر على الزائر خطوة البحث.' },
        { k: 'property_id', label: 'العقار', type: 'select', value: u.property ? String(u.property.id) : '', options: [['', 'بدون عقار']].concat((S.properties || []).map(function (p) { return [String(p.id), p.name]; })), half: true },
        { k: 'units_count', label: 'عدد الوحدات من هذا النموذج', type: 'number', value: u.units_count, half: true },
        { k: 'video_url', label: 'رابط فيديو الوحدة', value: u.video_url, ltr: true, hint: 'اختياري. رابط يوتيوب أو رابط مباشر يبدأ بـ https.' },
        { k: 'owner_name', label: 'اسم المالك', value: u.owner_name, half: true },
        { k: 'owner_phone', label: 'جوال المالك', type: 'tel', value: u.owner_phone, half: true },
        { k: 'notes', label: 'ملاحظات داخلية', type: 'area', value: u.notes },
      ], 'حفظ', function (v) {
        return api('/api/admin/units' + (u.id ? '/' + u.id : ''), v).then(function (r) {
          return saved(r.ok && r.body.unpublished ? 'تغيّر رقم الترخيص: الوحدة صارت مسودة حتى تتحقق منه' : 'تم حفظ الوحدة', loadAll)(r);
        });
      });
      var qr = btn('قراءة الرابط من رمز QR في صورة الترخيص', 'soft', function () {
        var pick = el('input'); pick.type = 'file'; pick.accept = 'image/*';
        pick.onchange = function () {
          var file = pick.files && pick.files[0]; if (!file) return;
          toast('جاري قراءة الرمز');
          readQr(file).then(function (text) {
            if (!isRega(text)) { toast('الرمز لا يحتوي رابطاً من موقع الهيئة العامة للعقار'); return; }
            inputs.ad_license_link.value = text; toast('تمت قراءة رابط الترخيص');
          }).catch(function () { toast('ما قدرنا نقرأ الرمز، جرّب صورة أوضح أو الصق الرابط'); });
        };
        pick.click();
      });
      qr.style.cssText = 'width:100%;border-radius:12px;padding:10px;font-weight:700;font-size:13.5px;margin:-4px 0 13px';
      var linkField = inputs.ad_license_link.parentNode; linkField.parentNode.insertBefore(qr, linkField.nextSibling);
      if (u.id && !u.contract) {
        var del = btn('حذف الوحدة', 'danger', function () {
          if (!window.confirm('حذف الوحدة نهائياً؟')) return;
          api('/api/admin/units/' + u.id + '/delete', {}).then(function (r) {
            if (!r.ok) { toast((r.body && r.body.error) || 'تعذر الحذف'); return; }
            closeSheet(); toast('تم حذف الوحدة'); loadAll();
          });
        });
        del.style.cssText = 'width:100%;border-radius:14px;padding:12px;font-weight:700;margin-top:4px';
        box.appendChild(del);
      }
    });
  }
  function previewUnit(u) {
    sheet('معاينة الإعلان', function (box) {
      box.appendChild(el('div', 'name', u.title));
      var meta = el('div', 'meta'); add(meta, tag(TYPE[u.unit_type] || u.unit_type), u.district ? tag(u.district) : null, tag(sar(u.monthly_price) + ' ريال شهرياً'), u.area_m2 ? tag(u.area_m2 + ' م²') : null, tag(months(u.min_months || 1) + ' إلى ' + months(u.max_months || 12)));
      box.appendChild(meta);
      if (u.description) { var d = el('p', 'hint', u.description); d.style.cssText = 'white-space:pre-line;font-size:14px;color:var(--ink);margin-top:10px'; box.appendChild(d); }
      var inc = (u.price_includes || []).length ? 'يشمل: ' + u.price_includes.join('، ') : '', exc = (u.price_excludes || []).length ? 'لا يشمل: ' + u.price_excludes.join('، ') : '';
      if (inc || exc) box.appendChild(el('div', 'hint', [inc, exc].filter(Boolean).join('. ')));
      var photos = (u.photos && u.photos.length ? u.photos : (u.cover_url ? [u.cover_url] : []));
      if (!photos.length) box.appendChild(el('div', 'hint', 'بدون صور'));
      photos.forEach(function (p) { var im = el('img'); im.src = p; im.alt = ''; im.loading = 'lazy'; im.style.cssText = 'width:100%;border-radius:14px;margin-top:10px;display:block'; box.appendChild(im); });
      if (u.advertiser) { var a = el('div', 'sep', 'المعلن'); box.appendChild(a); box.appendChild(el('div', 'line', u.advertiser.name)); box.appendChild(contact(u.advertiser.phone)); }
    });
  }
  function rejectUnit(u) {
    sheet('رفض الإعلان', function (box) {
      form(box, [{ k: 'note', label: 'سبب الرفض', type: 'area', required: true, hint: 'يظهر للمعلن في حسابه ليعدّل الإعلان ويعيد إرساله.' }], 'رفض الإعلان', function (v) {
        return api('/api/admin/units/' + u.id + '/reject', v).then(saved('تم رفض الإعلان وإبلاغ المعلن في حسابه', loadAll));
      });
    });
  }

  /* ───── المعلنون والبلاغات ───── */
  function setAdvertiser(a, status, note) {
    return api('/api/admin/advertisers/' + a.id, { status: status, note: note || null });
  }
  function viewAdvertisers(v) {
    var pending = S.advertisers.filter(function (a) { return a.status === 'pending'; }).length, fresh = S.reports.filter(function (x) { return x.status === 'new'; }).length;
    v.appendChild(head('المعلنون'));
    v.appendChild(chips([['accounts', 'الحسابات (' + pending + ' بانتظار الاعتماد)'], ['reports', 'بلاغات الإعلانات (' + fresh + ')']], S.advTab, function (k) { S.advTab = k; render(); }));
    var g = el('div', 'grid');
    if (S.advTab === 'accounts') {
      if (!S.advertisers.length) g.appendChild(empty('لا يوجد معلنون بعد', 'حسابات الملاك والوسطاء تظهر هنا عند تسجيلهم من بوابة المعلنين.'));
      S.advertisers.forEach(function (a) {
        var st = ASTATUS[a.status] || [a.status, ''], c = el('div', 'card' + (a.status === 'pending' ? ' new' : a.status === 'suspended' ? ' dim' : ''));
        var top = el('div', 'top'); add(top, el('div', 'name', a.name), el('div', 'when', day(a.created_at))); c.appendChild(top);
        var meta = el('div', 'meta');
        add(meta, tag(st[0], st[1]), tag(a.capacity === 'broker' ? 'وسيط عقاري' : 'مالك'), a.fal_license ? tag('فال ' + a.fal_license, 'ref') : null,
          tag(a.ads + ' إعلان، ' + a.ads_published + ' منشور'), a.identity_verified_at ? tag('الهوية موثقة', 'ok') : null);
        c.appendChild(meta);
        if (a.email) c.appendChild(el('div', 'hint', a.email));
        if (a.status === 'suspended' && a.review_note) c.appendChild(el('div', 'hint', 'سبب الإيقاف: ' + a.review_note));
        if (a.status === 'pending') c.appendChild(el('div', 'hint', a.capacity === 'broker' ? 'تحقق من رخصة فال في خدمة الاستعلام بموقع الهيئة العامة للعقار، ثم اعتمد الحساب.' : 'تواصل مع المالك للتأكد من بياناته، ثم اعتمد الحساب.'));
        c.appendChild(contact(a.phone));
        var act = el('div', 'act');
        if (a.status !== 'approved') act.appendChild(btn('اعتماد الحساب', 'prime', function () {
          setAdvertiser(a, 'approved').then(function (r) { if (!r.ok) { toast((r.body && r.body.error) || 'تعذر التنفيذ'); return; } toast('تم اعتماد المعلن'); loadAll(); });
        }));
        if (a.status !== 'suspended') act.appendChild(btn('إيقاف', 'danger', function () {
          sheet('إيقاف حساب المعلن', function (box) {
            form(box, [{ k: 'note', label: 'سبب الإيقاف', type: 'area', required: true, hint: 'يظهر للمعلن. إيقاف الحساب يوقف عرض إعلاناته المنشورة.' }], 'إيقاف الحساب', function (x) {
              return setAdvertiser(a, 'suspended', x.note).then(saved('تم إيقاف الحساب', loadAll));
            });
          });
        }));
        c.appendChild(act); g.appendChild(c);
      });
    } else {
      if (!S.reports.length) g.appendChild(empty('لا توجد بلاغات', 'بلاغات الزوار عن الإعلانات تظهر هنا.'));
      S.reports.forEach(function (x) {
        var c = el('div', 'card' + (x.status === 'new' ? ' new' : ' dim'));
        var top = el('div', 'top'); add(top, el('div', 'name', REASON[x.reason] || x.reason), el('div', 'when', stamp(x.created_at))); c.appendChild(top);
        c.appendChild(el('div', 'line', x.unit ? x.unit + ' (إعلان ' + x.listing_id + ')' : 'إعلان محذوف'));
        if (x.details) c.appendChild(el('div', 'hint', x.details));
        if (x.phone) c.appendChild(contact(x.phone));
        var act = el('div', 'act');
        if (x.unit) { var open = el('a', 'soft', 'فتح الإعلان'); open.href = '/unit/' + x.listing_id; open.target = '_blank'; act.appendChild(open); }
        act.appendChild(btn(x.status === 'new' ? 'تمت المعالجة' : 'إعادة فتح', x.status === 'new' ? 'prime' : 'soft', function () {
          api('/api/admin/reports/' + x.id, { status: x.status === 'new' ? 'closed' : 'new' }).then(function (r) { if (r.ok) loadAll(); });
        }));
        c.appendChild(act); g.appendChild(c);
      });
    }
    v.appendChild(g);
  }
  function pickPhoto(u) {
    var input = el('input'); input.type = 'file'; input.accept = 'image/*';
    input.onchange = function () {
      var file = input.files && input.files[0]; if (!file) return;
      toast('جاري رفع الصورة');
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var max = 1600, k = Math.min(1, max / Math.max(img.width, img.height)), cv = el('canvas');
        cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
        var q = 0.84, data = cv.toDataURL('image/jpeg', q);
        while (data.length > 1500000 && q > 0.4) { q -= 0.12; data = cv.toDataURL('image/jpeg', q); }
        api('/api/admin/units/' + u.id + '/photo', { data: data }).then(function (r) {
          if (!r.ok) { toast((r.body && r.body.error) || 'تعذر رفع الصورة'); return; }
          toast('تم حفظ الصورة'); loadAll();
        }).catch(function () { toast('تعذر رفع الصورة'); });
      };
      img.onerror = function () { toast('تعذر قراءة الصورة'); };
      img.src = url;
    };
    input.click();
  }

  /* ───── العقود ───── */
  function contractForm(inquiry, unit) {
    var free = S.units.filter(function (u) { return u.status !== 'rented'; });
    if (!free.length) { toast('لا توجد وحدة متاحة للتأجير'); return; }
    var pre = unit || (inquiry && S.units.filter(function (u) { return u.title === inquiry.unit && u.status !== 'rented'; })[0]) || free[0];
    sheet('عقد جديد', function (box) {
      var inputs = form(box, [
        { k: 'listing_id', label: 'الوحدة', type: 'select', value: pre.id, options: free.map(function (u) { return [u.id, u.title]; }) },
        { k: 'tenant_name', label: 'اسم المستأجر', value: inquiry && inquiry.name, required: true, half: true },
        { k: 'tenant_phone', label: 'جوال المستأجر', type: 'tel', value: inquiry && inquiry.phone, required: true, half: true },
        { k: 'start_date', label: 'بداية العقد', type: 'date', value: (inquiry && inquiry.move_in) || today(), required: true, half: true },
        { k: 'months', label: 'المدة', type: 'select', value: (inquiry && inquiry.months) || 1, half: true, options: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (n) { return [n, months(n)]; }) },
        { k: 'monthly_rent', label: 'الإيجار الشهري (ريال)', type: 'number', value: pre.monthly_price, required: true, half: true },
        { k: 'deposit', label: 'التأمين (ريال)', type: 'number', value: '', half: true },
        { k: 'ejar_number', label: 'رقم العقد في إيجار', value: '', ltr: true, hint: 'اختياري، يمكن إضافته لاحقاً بعد التوثيق.' },
        { k: 'notes', label: 'ملاحظات', type: 'area', value: '' },
      ], 'إنشاء العقد وجدول الدفعات', function (v) {
        if (inquiry) v.inquiry_id = inquiry.id;
        return api('/api/admin/contracts', v).then(saved('تم إنشاء العقد', function () { S.tab = 'contracts'; S.conFilter = 'active'; return loadAll(); }));
      });
      inputs.listing_id.addEventListener('change', function () {
        var u = S.units.filter(function (x) { return String(x.id) === inputs.listing_id.value; })[0]; if (u) inputs.monthly_rent.value = u.monthly_price;
      });
      box.insertBefore(el('div', 'hint', 'تُنشأ دفعة لكل شهر، وتتحول الوحدة إلى مؤجرة وتختفي من الموقع.'), box.querySelector('form'));
      box.querySelector('.hint').style.marginBottom = '12px';
    });
  }
  function endContract(c, status) {
    var word = status === 'ended' ? 'إنهاء' : 'إلغاء';
    if (!window.confirm(word + ' عقد ' + c.tenant_name + '؟ تُحذف الدفعات القادمة غير المدفوعة وتصبح الوحدة موقوفة.')) return;
    api('/api/admin/contracts/' + c.id, { status: status }).then(function (r) {
      if (!r.ok) { toast((r.body && r.body.error) || 'تعذر التنفيذ'); return; }
      toast(status === 'ended' ? 'تم إنهاء العقد' : 'تم إلغاء العقد'); loadAll();
    });
  }
  function editContract(c) {
    sheet('بيانات العقد', function (box) {
      form(box, [
        { k: 'ejar_number', label: 'رقم العقد في إيجار', value: c.ejar_number, ltr: true },
        { k: 'notes', label: 'ملاحظات', type: 'area', value: c.notes },
      ], 'حفظ', function (v) { return api('/api/admin/contracts/' + c.id, v).then(saved('تم الحفظ', loadAll)); });
      if (c.status === 'active') {
        var a = el('div', 'act');
        add(a, btn('إنهاء العقد', 'soft', function () { closeSheet(); endContract(c, 'ended'); }), btn('إلغاء العقد', 'danger', function () { closeSheet(); endContract(c, 'cancelled'); }));
        box.appendChild(a);
      }
    });
  }
  function viewContracts(v) {
    v.appendChild(head('العقود', '', '+ عقد', function () { contractForm(null); }));
    v.appendChild(chips([['active', 'سارية'], ['past', 'منتهية وملغاة']], S.conFilter, function (k) { S.conFilter = k; render(); }));
    var rows = S.contracts.filter(function (c) { return S.conFilter === 'active' ? c.status === 'active' : c.status !== 'active'; }), g = el('div', 'grid');
    if (!rows.length) g.appendChild(empty(S.conFilter === 'active' ? 'لا توجد عقود سارية' : 'لا توجد عقود سابقة', S.conFilter === 'active' ? 'أنشئ عقداً من طلب استئجار أو من زر «عقد».' : ''));
    var soon = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    rows.forEach(function (c) {
      var card = el('div', 'card' + (c.payments_overdue ? ' alert' : '') + (c.status !== 'active' ? ' dim' : ''));
      var top = el('div', 'top'), amt = el('div', 'amount'); add(amt, el('span', 'num', sar(c.monthly_rent)), document.createTextNode(' '), el('small', null, 'ريال شهرياً'));
      add(top, el('div', 'name', c.tenant_name), amt);
      var meta = el('div', 'meta');
      add(meta, tag(day(c.start_date) + ' إلى ' + day(c.end_date)), tag(months(c.months)),
        c.status === 'ended' ? tag('منتهٍ') : c.status === 'cancelled' ? tag('ملغى', 'bad') : c.end_date <= soon ? tag('ينتهي قريباً', 'warn') : null,
        c.ejar_number ? tag('إيجار: ' + c.ejar_number, 'ok') : c.status === 'active' ? tag('غير موثق في إيجار بعد', 'warn') : null,
        c.deposit ? tag('تأمين ' + sar(c.deposit) + ' ريال') : null,
        c.payments_overdue ? tag('دفعات متأخرة: ' + c.payments_overdue, 'bad') : null);
      var bar = el('div', 'bar2'), fill = el('i'); fill.style.width = (c.payments_total ? 100 * c.payments_paid / c.payments_total : 0) + '%'; bar.appendChild(fill);
      add(card, top, el('div', 'line', c.unit), meta, bar,
        el('div', 'hint', 'المدفوع ' + c.payments_paid + ' من ' + c.payments_total + (c.next_due ? '، الدفعة القادمة ' + day(c.next_due) : '')), contact(c.tenant_phone));
      var act = el('div', 'act');
      add(act, btn('الدفعات', 'soft', function () { S.payFilter = 'all'; S.payContract = c.id; go('payments'); }), btn('بيانات العقد', 'soft', function () { editContract(c); }));
      card.appendChild(act); g.appendChild(card);
    });
    v.appendChild(g);
  }

  /* ───── الدفعات ───── */
  function payForm(p) {
    sheet('تسجيل دفعة', function (box) {
      box.appendChild(el('div', 'line', p.tenant_name + '، ' + p.unit)); box.lastChild.style.marginBottom = '12px';
      form(box, [
        { k: 'amount', label: 'المبلغ المستلم (ريال)', type: 'number', value: p.amount, required: true, half: true },
        { k: 'paid_at', label: 'تاريخ الدفع', type: 'date', value: today(), required: true, half: true },
        { k: 'method', label: 'طريقة الدفع', type: 'select', value: 'transfer', options: Object.keys(METHOD).map(function (k) { return [k, METHOD[k]]; }) },
        { k: 'note', label: 'ملاحظة', value: '' },
      ], 'تسجيل الدفعة', function (v) { v.status = 'paid'; return api('/api/admin/payments/' + p.id, v).then(saved('تم تسجيل الدفعة', loadAll)); });
    });
  }
  function viewPayments(v) {
    var one = S.payContract && S.contracts.filter(function (c) { return c.id === S.payContract; })[0];
    v.appendChild(head('الدفعات', one ? '(' + one.tenant_name + ')' : ''));
    if (one) v.appendChild(chips([['x', 'عرض كل العقود']], null, function () { S.payContract = null; S.payFilter = 'open'; render(); }));
    else v.appendChild(chips([['open', 'المستحقة'], ['overdue', 'المتأخرة'], ['paid', 'المدفوعة'], ['all', 'الكل']], S.payFilter, function (k) { S.payFilter = k; render(); }));
    var limit = new Date(Date.now() + 35 * 86400000).toISOString().slice(0, 10);
    var rows = S.payments.filter(function (p) {
      if (one) return p.contract_id === one.id;
      if (S.payFilter === 'overdue') return p.overdue;
      if (S.payFilter === 'paid') return p.status === 'paid';
      if (S.payFilter === 'open') return p.status === 'due' && p.due_date <= limit;
      return true;
    });
    if (!one && S.payFilter === 'paid') rows = rows.slice().reverse();
    var total = rows.reduce(function (s, p) { return s + p.amount; }, 0), g = el('div', 'grid');
    if (rows.length) { var sum = el('div', 'hint', 'العدد ' + rows.length + '، الإجمالي ' + sar(total) + ' ريال'); sum.style.margin = '0 2px 10px'; v.appendChild(sum); }
    if (!rows.length) g.appendChild(empty(S.payFilter === 'overdue' ? 'لا توجد دفعات متأخرة' : 'لا توجد دفعات هنا', S.payFilter === 'open' ? 'تظهر هنا الدفعات المستحقة خلال 35 يوم.' : ''));
    rows.forEach(function (p) {
      var c = el('div', 'card' + (p.overdue ? ' alert' : '') + (p.status === 'paid' ? ' dim' : ''));
      var top = el('div', 'top'), amt = el('div', 'amount'); add(amt, el('span', 'num', sar(p.amount)), document.createTextNode(' '), el('small', null, 'ريال'));
      add(top, el('div', 'name', p.tenant_name), amt);
      var meta = el('div', 'meta');
      add(meta, tag('الدفعة ' + p.seq + ' من ' + p.months), tag('الاستحقاق: ' + day(p.due_date), p.overdue ? 'bad' : ''),
        p.status === 'paid' ? tag('مدفوعة ' + day(p.paid_at) + (p.method ? '، ' + (METHOD[p.method] || p.method) : ''), 'ok') : p.overdue ? tag('متأخرة', 'bad') : null,
        p.note ? tag(p.note) : null);
      add(c, top, el('div', 'line', p.unit), meta);
      var act = el('div', 'act');
      if (p.status === 'due') {
        var remind = el('a', 'wa', 'تذكير واتساب'); remind.target = '_blank'; remind.rel = 'noopener';
        remind.href = 'https://wa.me/' + intl(p.tenant_phone) + '?text=' + encodeURIComponent('مرحباً ' + p.tenant_name + '، نذكّرك بدفعة الإيجار لوحدة «' + p.unit + '» بمبلغ ' + sar(p.amount) + ' ريال، وتاريخ استحقاقها ' + day(p.due_date) + '. شكراً لك، شهري ستاي.');
        add(act, btn('تسجيل الدفع', 'prime', function () { payForm(p); }), remind);
      } else {
        add(act, btn('تراجع عن التسجيل', 'soft', function () {
          if (!window.confirm('إرجاع الدفعة إلى غير مدفوعة؟')) return;
          api('/api/admin/payments/' + p.id, { status: 'due' }).then(function (r) { if (r.ok) { toast('تم التراجع'); loadAll(); } });
        }));
      }
      c.appendChild(act); g.appendChild(c);
    });
    v.appendChild(g);
  }

  /* ───── الصيانة ───── */
  function mntForm(m) {
    if (!S.units.length) { toast('أضف وحدة أولاً'); return; }
    sheet(m ? 'تحديث البلاغ' : 'بلاغ صيانة جديد', function (box) {
      if (m) {
        form(box, [
          { k: 'status', label: 'الحالة', type: 'select', value: m.status, options: [['open', 'مفتوح'], ['progress', 'قيد التنفيذ'], ['done', 'منجز']] },
          { k: 'cost', label: 'التكلفة (ريال)', type: 'number', value: m.cost == null ? '' : m.cost },
          { k: 'details', label: 'التفاصيل', type: 'area', value: m.details },
        ], 'حفظ', function (v) { return api('/api/admin/maintenance/' + m.id, v).then(saved('تم التحديث', loadAll)); });
      } else {
        form(box, [
          { k: 'listing_id', label: 'الوحدة', type: 'select', options: S.units.map(function (u) { return [u.id, u.title]; }) },
          { k: 'title', label: 'عنوان البلاغ', required: true, hint: 'مثال: تسريب في المطبخ' },
          { k: 'priority', label: 'الأولوية', type: 'select', value: 'normal', options: [['high', 'عاجل'], ['normal', 'عادي'], ['low', 'منخفض']] },
          { k: 'details', label: 'التفاصيل', type: 'area' },
        ], 'إضافة البلاغ', function (v) { return api('/api/admin/maintenance', v).then(saved('تم إضافة البلاغ', loadAll)); });
      }
    });
  }
  function viewMaintenance(v) {
    v.appendChild(head('الصيانة', '', '+ بلاغ', function () { mntForm(null); }));
    v.appendChild(chips([['open', 'المفتوحة'], ['done', 'المنجزة']], S.mntFilter, function (k) { S.mntFilter = k; render(); }));
    var rows = S.maintenance.filter(function (m) { return S.mntFilter === 'done' ? m.status === 'done' : m.status !== 'done'; }), g = el('div', 'grid');
    if (!rows.length) g.appendChild(empty(S.mntFilter === 'done' ? 'لا توجد بلاغات منجزة' : 'لا توجد بلاغات مفتوحة', ''));
    rows.forEach(function (m) {
      var pr = PRIO[m.priority] || ['', ''], c = el('div', 'card' + (m.priority === 'high' && m.status !== 'done' ? ' alert' : '') + (m.status === 'done' ? ' dim' : ''));
      var top = el('div', 'top'); add(top, el('div', 'name', m.title), el('div', 'when', stamp(m.created_at)));
      var meta = el('div', 'meta');
      add(meta, tag(pr[0], pr[1]), tag(m.status === 'open' ? 'مفتوح' : m.status === 'progress' ? 'قيد التنفيذ' : 'منجز', m.status === 'done' ? 'ok' : m.status === 'progress' ? 'warn' : ''),
        m.cost != null ? tag('التكلفة ' + sar(m.cost) + ' ريال') : null);
      add(c, top, el('div', 'line', m.unit), meta, m.details ? el('div', 'hint', m.details) : null);
      var act = el('div', 'act');
      add(act, btn('تحديث', 'soft', function () { mntForm(m); }),
        m.status !== 'done' ? btn('تم الإنجاز', 'prime', function () { mntForm({ id: m.id, status: 'done', cost: m.cost, details: m.details }); }) : null);
      c.appendChild(act); g.appendChild(c);
    });
    v.appendChild(g);
  }

  /* ───── الشكاوى ───── */
  function cmpForm(c) {
    sheet('معالجة الشكوى ' + c.ref, function (box) {
      box.appendChild(el('div', 'hint', c.body)); box.lastChild.style.cssText = 'margin-bottom:14px;color:#13202E;font-size:14.5px;white-space:pre-wrap';
      form(box, [
        { k: 'status', label: 'الحالة', type: 'select', value: c.status, options: Object.keys(CMP_STATUS).map(function (k) { return [k, CMP_STATUS[k][0]]; }) },
        { k: 'resolution', label: 'ما تم في المعالجة', type: 'area', value: c.resolution, hint: 'مطلوب عند إغلاق الشكوى، ويبقى في سجلها.' },
      ], 'حفظ', function (v) { return api('/api/admin/complaints/' + c.id, v).then(saved('تم تحديث الشكوى', loadAll)); });
    });
  }
  function viewComplaints(v) {
    v.appendChild(head('الشكاوى'));
    v.appendChild(chips([['open', 'المفتوحة'], ['closed', 'المغلقة']], S.cmpFilter, function (k) { S.cmpFilter = k; render(); }));
    var rows = S.complaints.filter(function (c) { return (CMP_OPEN.indexOf(c.status) >= 0) === (S.cmpFilter === 'open'); }), g = el('div', 'grid');
    if (!rows.length) g.appendChild(empty(S.cmpFilter === 'open' ? 'لا توجد شكاوى مفتوحة' : 'لا توجد شكاوى مغلقة', S.cmpFilter === 'open' ? 'الشكاوى تصل من صفحة الشكاوى في الموقع.' : ''));
    rows.forEach(function (c) {
      var st = CMP_STATUS[c.status] || [c.status, ''], card = el('div', 'card' + (c.late ? ' alert' : c.status === 'received' ? ' new' : '') + (CMP_OPEN.indexOf(c.status) < 0 ? ' dim' : ''));
      var top = el('div', 'top'); add(top, el('div', 'name', c.name || 'بدون اسم'), el('div', 'when', stamp(c.created_at)));
      var meta = el('div', 'meta');
      add(meta, tag(c.ref, 'ref'), tag(CMP_CAT[c.category] || c.category), tag(st[0], st[1]), c.request_ref ? tag('الطلب ' + c.request_ref, 'ref') : null, c.late ? tag('تجاوزت 7 أيام', 'bad') : null);
      var text = el('div', 'hint', c.body.length > 220 ? c.body.slice(0, 220) + '…' : c.body); text.style.cssText = 'margin-top:10px;color:#13202E;font-size:14px;white-space:pre-wrap';
      add(card, top, meta, text, c.resolution ? el('div', 'hint', 'المعالجة: ' + c.resolution) : null, contact(c.phone));
      var act = el('div', 'act'); act.appendChild(btn('معالجة الشكوى', CMP_OPEN.indexOf(c.status) >= 0 ? 'prime' : 'soft', function () { cmpForm(c); })); card.appendChild(act);
      g.appendChild(card);
    });
    v.appendChild(g);
  }

  /* ───── الحساب والمستخدمون ───── */
  function accountSheet() {
    var me = S.me || {};
    sheet('حسابي', function (box) {
      var who = el('div', 'urow'); who.style.borderTop = 'none'; who.style.paddingTop = '0';
      var info = el('div'); add(info, el('b', null, me.role === 'owner' ? 'مالك المنصة' : 'موظف'), el('span', null, me.email));
      add(who, info, btn('خروج', null, function () { api('/api/admin/logout', {}).then(function () { show(false); }); }));
      box.appendChild(who);
      form(box, [
        { k: 'name', label: 'الاسم', value: me.name, required: true },
        { k: 'current_password', label: 'كلمة المرور الحالية', type: 'password', ltr: true, hint: 'اتركها فارغة إذا لا تريد تغيير كلمة المرور.' },
        { k: 'new_password', label: 'كلمة المرور الجديدة', type: 'password', ltr: true, hint: '10 أحرف على الأقل.' },
      ], 'حفظ', function (v) {
        if (!v.new_password) { delete v.new_password; delete v.current_password; }
        return api('/api/admin/me', v).then(saved(v.new_password ? 'تم تغيير كلمة المرور' : 'تم الحفظ', loadAll));
      });
      if (me.role === 'owner') usersBlock(box);
    });
  }
  function usersBlock(box) {
    var wrap = el('div'); box.appendChild(wrap);
    function draw() {
      api('/api/admin/users').then(function (r) {
        if (!r.ok) return;
        wrap.textContent = ''; wrap.appendChild(el('div', 'sep', 'مستخدمو لوحة الإدارة'));
        r.body.users.forEach(function (u) {
          var row = el('div', 'urow'), info = el('div');
          add(info, el('b', null, u.name + (u.role === 'owner' ? ' (المالك)' : u.active ? '' : ' (موقوف)')), el('span', null, u.email));
          row.appendChild(info);
          if (u.role !== 'owner') row.appendChild(btn(u.active ? 'إيقاف' : 'تفعيل', null, function () {
            api('/api/admin/users/' + u.id, { active: !u.active }).then(function (x) { if (x.ok) { toast(u.active ? 'تم إيقاف الحساب' : 'تم تفعيل الحساب'); draw(); } });
          }));
          wrap.appendChild(row);
        });
        wrap.appendChild(el('div', 'sep', 'إضافة موظف'));
        form(wrap, [
          { k: 'name', label: 'الاسم', required: true, half: true },
          { k: 'email', label: 'البريد الإلكتروني', type: 'email', ltr: true, required: true, half: true },
          { k: 'password', label: 'كلمة مرور مؤقتة', ltr: true, required: true, hint: '10 أحرف على الأقل. الموظف يدير كل الأقسام ولا يستطيع إدارة المستخدمين.' },
        ], 'إضافة الموظف', function (v) {
          return api('/api/admin/users', v).then(function (x) { if (x.ok) { toast('تمت إضافة الموظف'); draw(); } return x; });
        });
      });
    }
    draw();
  }

  /* ───── البداية ───── */
  $('login').addEventListener('submit', function (e) {
    e.preventDefault(); $('err').textContent = ''; $('enter').disabled = true;
    api('/api/admin/login', { email: $('em').value, password: $('pw').value }).then(function (r) {
      $('enter').disabled = false;
      if (!r.ok) { $('err').textContent = (r.body && r.body.error) || 'تعذر الدخول'; return; }
      $('pw').value = ''; S.tab = 'home'; loadAll();
    }).catch(function () { $('enter').disabled = false; $('err').textContent = 'تعذر الاتصال، حاول مرة ثانية'; });
  });
  /* نسيت كلمة المرور */
  (function () {
    var step = 1;
    function mode(reset) { $('login').classList.toggle('hidden', reset); $('reset').classList.toggle('hidden', !reset); }
    function setStep(n) { step = n; $('rsStep2').classList.toggle('hidden', n === 1); $('rsEm').readOnly = n === 2; $('rsGo').textContent = n === 1 ? 'أرسل الرمز' : 'غيّر كلمة المرور';
      $('rsHint').textContent = n === 1 ? 'اكتب بريدك، ونرسل رمز تحقق من 6 أرقام إلى تيليجرام المربوط بتنبيهات المنصة.' : 'إذا كان البريد مسجلاً فقد وصلك الرمز على تيليجرام. اكتبه مع كلمة المرور الجديدة.'; }
    $('forgot').onclick = function () { $('rsEm').value = $('em').value; $('rsErr').textContent = ''; setStep(1); mode(true); };
    $('rsBack').onclick = function () { mode(false); };
    $('rsCode').addEventListener('input', function () { this.value = this.value.replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/\D/g, '').slice(0, 6); });
    $('reset').addEventListener('submit', function (e) {
      e.preventDefault(); $('rsErr').textContent = '';
      if (step === 2) {
        if ($('rsCode').value.length !== 6) { $('rsErr').textContent = 'الرمز 6 أرقام'; return; }
        if ($('rsPw').value.length < 10) { $('rsErr').textContent = 'كلمة المرور الجديدة 10 أحرف على الأقل'; return; }
      }
      $('rsGo').disabled = true;
      var call = step === 1 ? api('/api/admin/forgot', { email: $('rsEm').value }) : api('/api/admin/reset', { email: $('rsEm').value, code: $('rsCode').value, password: $('rsPw').value });
      call.then(function (r) {
        $('rsGo').disabled = false;
        if (!r.ok) { $('rsErr').textContent = (r.body && r.body.error) || 'تعذر التنفيذ'; return; }
        if (step === 1) { setStep(2); $('rsCode').focus(); return; }
        $('em').value = $('rsEm').value; $('rsCode').value = ''; $('rsPw').value = ''; mode(false); $('err').textContent = ''; toast('تم تغيير كلمة المرور، سجّل دخولك');
      }).catch(function () { $('rsGo').disabled = false; $('rsErr').textContent = 'تعذر الاتصال، حاول مرة ثانية'; });
    });
  })();
  $('acct').onclick = accountSheet;
  document.addEventListener('visibilitychange', function () { if (!document.hidden && !$('board').classList.contains('hidden') && !$('layer').firstChild) loadAll(); });
  loadAll();
})();
