/*
 * شهري ستاي: خريطة أحياء جدة.
 * خريطة متجهة مرسومة من حدود الأحياء، بدون خرائط أو متتبعات من طرف ثالث.
 * الوحدات تُعرض على مستوى الحي، والعنوان الدقيق لا يُنشر.
 */
(function () {
  'use strict';
  var EN = window.ssLang === 'en', NS = 'http://www.w3.org/2000/svg';
  var K = 1000, LNG0 = 38.95, LAT0 = 22.02, COS = Math.cos(21.55 * Math.PI / 180);
  var px = function (lng) { return (lng - LNG0) * COS * K; }, py = function (lat) { return (LAT0 - lat) * K; };
  var key = function (s) { return String(s || '').replace(/^حي\s+/, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim(); };
  var fmt = function (n) { return Number(n).toLocaleString('en-US'); };
  var el = function (t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  var T = EN ? { from: 'from ', sar: ' SAR', unit: 'unit', units: 'units', none: 'No units listed in this district right now', ask: 'Request housing here', pm: 'per month', zin: 'Zoom in', zout: 'Zoom out', fit: 'Show all units', close: 'Close',
      sea: 'Red Sea', hint: 'Tap a district to see its units', district: ' District', only: 'The map shows the district only. The exact address is shared when arranging a viewing.', fail: 'Could not load the map' }
    : { from: 'من ', sar: ' ريال', unit: 'وحدة', units: 'وحدات', none: 'ما فيه وحدات معروضة في هذا الحي حاليًا', ask: 'اطلب سكن في هذا الحي', pm: 'في الشهر', zin: 'تكبير', zout: 'تصغير', fit: 'كل الوحدات', close: 'إغلاق',
      sea: 'البحر الأحمر', hint: 'اضغط على الحي لعرض وحداته', district: '', only: 'الخريطة تعرض موقع الحي فقط. العنوان الدقيق يُشارك عند تنسيق المعاينة.', fail: 'تعذر تحميل الخريطة' };
  var dname = function (d) { return EN ? d.en + (d.k === 'res' ? T.district : '') : (d.k === 'res' ? 'حي ' : '') + d.ar; };

  var css = document.createElement('style');
  css.textContent = '.ssmap{position:relative;border-radius:26px;overflow:hidden;background:#D5E8F1;touch-action:none;user-select:none;-webkit-user-select:none;direction:ltr}' +
    '.ssmap svg{display:block;width:100%;height:100%;cursor:grab}.ssmap.drag svg{cursor:grabbing}' +
    '.ssmap path{vector-effect:non-scaling-stroke;stroke:#fff;stroke-width:1.2;fill:#F3F7F5;transition:fill .15s}' +
    '.ssmap path.o{fill:#E2E7EA;stroke:#F3F7F5}.ssmap path.has{fill:#9FE7D6;cursor:pointer}.ssmap path.r{cursor:pointer}.ssmap path.r:hover{fill:#E3F1EC}.ssmap path.has:hover{fill:#7DDFC9}.ssmap path.sel,.ssmap path.sel:hover{fill:#0D1B2A}' +
    '.ssmap .lay{position:absolute;inset:0;pointer-events:none;overflow:hidden}' +
    '.ssmap .nm{position:absolute;transform:translate(-50%,-50%);font:500 11px/1.2 "IBM Plex Sans Arabic",sans-serif;color:#6B7B8A;white-space:nowrap;text-shadow:0 0 3px #fff,0 0 3px #fff}' +
    '.ssmap .nm.o{font-style:italic;color:#8795A2}.ssmap .nm.sea{color:#6FA3BD;font-size:13px;letter-spacing:1px}.ssmap .nm.on{color:#fff;text-shadow:none;font-weight:700}' +
    '.ssmap .pin{position:absolute;transform:translate(-50%,-100%);pointer-events:auto;border:none;background:#0D1B2A;color:#fff;border-radius:99px;padding:5px 11px;font:700 12.5px/1.4 "IBM Plex Sans Arabic",sans-serif;white-space:nowrap;cursor:pointer;box-shadow:0 4px 14px rgba(13,27,42,.28);direction:' + (EN ? 'ltr' : 'rtl') + '}' +
    '.ssmap .pin:after{content:"";position:absolute;left:50%;bottom:-5px;margin-left:-5px;border:5px solid transparent;border-bottom:0;border-top-color:#0D1B2A}' +
    '.ssmap .pin i{font-style:normal;background:#2EE6C3;color:#06211B;border-radius:99px;padding:0 6px;margin-inline-start:6px;font-size:11px}' +
    '.ssmap .pin.sel{background:#17C9A9;color:#06211B}.ssmap .pin.sel:after{border-top-color:#17C9A9}.ssmap .pin.sel i{background:#0D1B2A;color:#fff}' +
    '.ssmap .ctl{position:absolute;top:12px;left:12px;display:flex;flex-direction:column;gap:6px}' +
    '.ssmap .ctl button{width:40px;height:40px;border-radius:13px;border:none;background:#fff;color:#0D1B2A;font:700 20px/1 sans-serif;cursor:pointer;box-shadow:0 3px 12px rgba(13,27,42,.14)}' +
    '.ssmap .ctl button.fit{font:700 10.5px/1.2 "IBM Plex Sans Arabic",sans-serif;height:auto;padding:8px 2px}' +
    '.ssmap .tip{position:absolute;top:12px;right:12px;background:rgba(13,27,42,.82);color:#fff;border-radius:99px;padding:5px 13px;font:600 12px/1.6 "IBM Plex Sans Arabic",sans-serif;pointer-events:none;direction:' + (EN ? 'ltr' : 'rtl') + '}' +
    '.ssmap .tray{position:absolute;right:10px;left:10px;bottom:10px;background:#fff;border-radius:22px;padding:12px 14px 14px;box-shadow:0 10px 40px rgba(13,27,42,.22);direction:' + (EN ? 'ltr' : 'rtl') + ';font-family:"IBM Plex Sans Arabic",sans-serif;touch-action:pan-x}' +
    '.ssmap .tray header{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px}.ssmap .tray header b{font-size:16px;color:#0D1B2A}.ssmap .tray header span{font-size:12.5px;color:#5B6B7A;font-weight:600}' +
    '.ssmap .tray .cx{border:none;background:#F6FBF9;width:32px;height:32px;border-radius:50%;font-size:17px;line-height:1;color:#0D1B2A;cursor:pointer;flex:none}' +
    '.ssmap .row{display:flex;gap:10px;overflow-x:auto;scrollbar-width:none;scroll-snap-type:x proximity}.ssmap .row::-webkit-scrollbar{display:none}' +
    '.ssmap .mc{flex:0 0 min(270px,82%);display:flex;gap:10px;background:#F6FBF9;border-radius:16px;padding:8px;text-decoration:none;color:inherit;scroll-snap-align:start;align-items:center}' +
    '.ssmap .mc .im{flex:none;width:76px;height:64px;border-radius:12px;background:linear-gradient(150deg,#0F3A4D,#17C9A9) center/cover}' +
    '.ssmap .mc b{display:block;font-size:13.5px;line-height:1.5;color:#0D1B2A;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.ssmap .mc em{font-style:normal;font-weight:700;font-size:14px;color:#0B7A66}.ssmap .mc em small{font-weight:500;color:#5B6B7A;font-size:11.5px}' +
    '.ssmap .tray p{font-size:13.5px;color:#5B6B7A;margin-bottom:8px}.ssmap .tray a.go{display:inline-block;background:#0D1B2A;color:#fff;border-radius:12px;padding:9px 16px;font-weight:700;font-size:13.5px;text-decoration:none}' +
    '.ssmap.mini{border-radius:18px;touch-action:auto}.ssmap.mini svg{cursor:default}.ssmap.mini path{cursor:default!important}.ssmapnote{font-size:12.5px;color:#5B6B7A;margin-top:8px;line-height:1.7}';
  document.head.appendChild(css);

  var cache = null;
  function load() {
    if (!cache) cache = fetch('/data/jeddah-districts.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
      j.districts.forEach(function (d, i) {
        d.i = i; d.key = key(d.ar); d.x = px(d.c[1]); d.y = py(d.c[0]);
        var x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9, path = '';
        d.p.forEach(function (ring) { ring.forEach(function (pt, n) { var x = px(pt[1]), y = py(pt[0]); if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; path += (n ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); }); path += 'Z'; });
        d.box = [x1, y1, x2, y2]; d.path = path;
      });
      return j.districts;
    });
    return cache;
  }

  function Map(host, opts) {
    opts = opts || {};
    var mini = !!opts.mini, box = el('div', 'ssmap' + (mini ? ' mini' : '')), svg = document.createElementNS(NS, 'svg'), g = document.createElementNS(NS, 'g'), lay = el('div', 'lay');
    box.setAttribute('data-noi18n', ''); box.style.height = opts.height || (mini ? '230px' : 'min(72vh,640px)');
    svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', EN ? 'Map of Jeddah districts' : 'خريطة أحياء جدة'); /* خلفية تقريبية: بحر غرب خط الساحل ويابسة شرقه، والانتقال يقع تحت الأحياء */
    (function () {
      var a = [px(39.115), py(21.60)], b = [px(39.215), py(21.30)], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len;
      if (nx < 0) { nx = -nx; ny = -ny; }
      var defs = document.createElementNS(NS, 'defs'), lg = document.createElementNS(NS, 'linearGradient'), id = 'ssland' + Math.random().toString(36).slice(2, 7), r = document.createElementNS(NS, 'rect');
      lg.setAttribute('id', id); lg.setAttribute('gradientUnits', 'userSpaceOnUse');
      lg.setAttribute('x1', a[0] + nx * 8); lg.setAttribute('y1', a[1] + ny * 8); lg.setAttribute('x2', a[0] + nx * 34); lg.setAttribute('y2', a[1] + ny * 34);
      [['0', '#D5E8F1'], ['1', '#ECF0ED']].forEach(function (st) { var e = document.createElementNS(NS, 'stop'); e.setAttribute('offset', st[0]); e.setAttribute('stop-color', st[1]); lg.appendChild(e); });
      r.setAttribute('x', -3000); r.setAttribute('y', -3000); r.setAttribute('width', 7000); r.setAttribute('height', 7000); r.setAttribute('fill', 'url(#' + id + ')');
      defs.appendChild(lg); svg.appendChild(defs); svg.appendChild(r);
    })();
    svg.appendChild(g); add(box, svg, lay); host.appendChild(box);
    function add(p) { for (var i = 1; i < arguments.length; i++) p.appendChild(arguments[i]); return p; }
    var D = [], paths = [], by = {}, V = { cx: 0, cy: 0, s: 1 }, groups = {}, sel = null, tray = null, raf = 0, names = [], pins = [], self = this;
    var W = function () { return box.clientWidth || 320; }, H = function () { return box.clientHeight || 400; };

    function draw() {
      raf = 0; var w = W(), h = H(), vw = w / V.s, vh = h / V.s, vx = V.cx - vw / 2, vy = V.cy - vh / 2;
      svg.setAttribute('viewBox', vx.toFixed(2) + ' ' + vy.toFixed(2) + ' ' + vw.toFixed(2) + ' ' + vh.toFixed(2));
      var sx = function (x) { return (x - vx) * V.s; }, sy = function (y) { return (y - vy) * V.s; };
      /* اللافتات المتراكبة ترتفع فوق بعضها بدل أن تغطي إحداها الأخرى */
      var placed = [];
      pins.slice().sort(function (a, b) { return b.d.y - a.d.y; }).forEach(function (p) {
        var x = sx(p.d.x), y = sy(p.d.y) - 4, pw = p.w || (p.w = p.e.offsetWidth || 90), ph = p.h || (p.h = p.e.offsetHeight || 28), tries = 0;
        var hit = function () { return placed.some(function (q) { return Math.abs(q[0] - x) < (q[2] + pw) / 2 + 4 && Math.abs(q[1] - y) < ph + 3; }); };
        while (hit() && tries++ < 6) y -= ph + 6;
        placed.push([x, y, pw]);
        p.e.style.display = x < -60 || y < -20 || x > w + 60 || y > h + 60 ? 'none' : ''; p.e.style.left = x + 'px'; p.e.style.top = y + 'px';
      });
      names.forEach(function (n) {
        var d = n.d, bw = (d.box[2] - d.box[0]) * V.s, bh = (d.box[3] - d.box[1]) * V.s, x = sx(d.x), y = sy(d.y);
        var show = n.sea || (!groups[d.key] || sel === d ? bw > n.w + 14 && bh > 26 : false) || (sel === d && bw > n.w);
        if (mini && d === sel) show = true;
        if (x < 0 || y < 0 || x > w || y > h) show = false;
        n.e.style.display = show ? '' : 'none'; if (show) { n.e.style.left = x + 'px'; n.e.style.top = y + 'px'; }
      });
    }
    function redraw() { if (!raf) raf = requestAnimationFrame(draw); }
    function fit(b, pad, minSpan) {
      var w = W(), h = H(), bw = Math.max(b[2] - b[0], minSpan || 1), bh = Math.max(b[3] - b[1], minSpan || 1);
      V.cx = (b[0] + b[2]) / 2; V.cy = (b[1] + b[3]) / 2; V.s = Math.min(w / (bw * (pad || 1.2)), h / (bh * (pad || 1.2))); clamp(); redraw();
    }
    function clamp() { V.s = Math.max(1.2, Math.min(70, V.s)); V.cx = Math.max(-50, Math.min(560, V.cx)); V.cy = Math.max(0, Math.min(1000, V.cy)); }
    function zoom(f, ax, ay) {
      var w = W(), h = H(); ax = ax == null ? w / 2 : ax; ay = ay == null ? h / 2 : ay;
      var wx = V.cx + (ax - w / 2) / V.s, wy = V.cy + (ay - h / 2) / V.s, s = Math.max(1.2, Math.min(70, V.s * f));
      V.cx = wx - (ax - w / 2) / s; V.cy = wy - (ay - h / 2) / s; V.s = s; clamp(); redraw();
    }
    function home() {
      var ks = Object.keys(groups);
      if (ks.length) { var b = [1e9, 1e9, -1e9, -1e9]; ks.forEach(function (k) { var d = by[k]; b[0] = Math.min(b[0], d.box[0]); b[1] = Math.min(b[1], d.box[1]); b[2] = Math.max(b[2], d.box[2]); b[3] = Math.max(b[3], d.box[3]); }); fit(b, 1.5, 130); }
      else fit([px(39.08), py(21.80), px(39.28), py(21.44)], 1.05);
    }

    function closeTray() { if (tray) { tray.remove(); tray = null; } }
    function select(d, quiet) {
      if (sel) { paths[sel.i].classList.remove('sel'); }
      pins.forEach(function (p) { p.e.classList.toggle('sel', p.d === d); }); names.forEach(function (n) { n.e.classList.toggle('on', n.d === d && !n.sea); });
      sel = d; closeTray(); if (!d) { redraw(); return; }
      paths[d.i].classList.add('sel'); redraw();
      if (mini || quiet) return;
      var list = groups[d.key] || [], head = el('header'), hb = el('div'), x = el('button', 'cx', '×');
      x.type = 'button'; x.setAttribute('aria-label', T.close); x.onclick = function () { select(null); };
      add(hb, el('b', null, dname(d)), document.createTextNode(' '), el('span', null, list.length ? list.length + ' ' + (list.length === 1 ? T.unit : T.units) : ''));
      tray = el('div', 'tray'); add(head, hb, x); tray.appendChild(head);
      if (!list.length) { var a = el('a', 'go', T.ask); a.href = '/#join'; add(tray, el('p', null, T.none), a); }
      else {
        var row = el('div', 'row');
        list.forEach(function (u) {
          var c = el('a', 'mc'), im = el('div', 'im'), tx = el('div'), pr = el('em'); c.href = '/unit/' + u.id;
          if (u.cover_url) im.style.backgroundImage = 'url("' + String(u.cover_url).replace(/["\\\n]/g, '') + '")';
          add(pr, document.createTextNode(fmt(u.monthly_price) + T.sar + ' '), el('small', null, T.pm)); add(tx, el('b', null, u.title), pr); add(c, im, tx); row.appendChild(c);
        });
        tray.appendChild(row);
      }
      ['pointerdown', 'wheel', 'click'].forEach(function (ev) { tray.addEventListener(ev, function (e) { e.stopPropagation(); }); });
      box.appendChild(tray);
      /* يرفع الحي فوق البطاقة لو كان مغطى بها */
      var y = (d.y - (V.cy - H() / 2 / V.s)) * V.s, limit = H() - tray.offsetHeight - 40; if (y > limit) { V.cy += (y - limit) / V.s; redraw(); }
    }

    this.setUnits = function (units) {
      groups = {}; var off = 0;
      (units || []).forEach(function (u) { var k = key(u.districts && u.districts.name_ar); if (by[k]) (groups[k] = groups[k] || []).push(u); else off++; });
      paths.forEach(function (p, i) { p.classList.toggle('has', !!groups[D[i].key]); });
      pins.forEach(function (p) { p.e.remove(); }); pins = [];
      Object.keys(groups).forEach(function (k) {
        var d = by[k], list = groups[k], min = Math.min.apply(null, list.map(function (u) { return u.monthly_price; })), b = el('button', 'pin');
        b.type = 'button'; b.appendChild(document.createTextNode((list.length > 1 ? T.from : '') + fmt(min) + T.sar)); if (list.length > 1) b.appendChild(el('i', null, list.length));
        b.setAttribute('aria-label', dname(d) + ', ' + list.length + ' ' + (list.length === 1 ? T.unit : T.units));
        b.onclick = function (e) { e.stopPropagation(); select(d); }; b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
        lay.appendChild(b); pins.push({ d: d, e: b });
      });
      if (sel && !mini) select(groups[sel.key] ? sel : null); redraw(); return off;
    };
    this.home = home;
    this.focus = function (name) { var d = by[key(name)]; if (!d) return false; select(d, true); fit(d.box, mini ? 5 : 2.2, 40); return true; };
    this.resize = function () { redraw(); };

    this.ready = load().then(function (list) {
      D = list;
      D.forEach(function (d) {
        var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d.path); p.setAttribute('class', d.k === 'res' ? 'r' : 'o'); p.setAttribute('data-i', d.i);
        if (d.k === 'res') { by[d.key] = by[d.key] || d; g.appendChild(p); } else g.insertBefore(p, g.firstChild);
        paths[d.i] = p;
        var n = el('span', 'nm' + (d.k === 'res' ? '' : ' o'), EN ? d.en : d.ar); lay.appendChild(n); names.push({ d: d, e: n, w: 0 });
      });
      var sea = el('span', 'nm sea', T.sea); lay.appendChild(sea); names.push({ d: { x: px(39.03), y: py(21.56), box: [0, 0, 0, 0] }, e: sea, sea: true, w: 0 });
      names.forEach(function (n) { n.w = n.e.offsetWidth || 60; });
      if (!mini) {
        var ctl = el('div', 'ctl'), zi = el('button', null, '+'), zo = el('button', null, '−'), ft = el('button', 'fit', T.fit);
        [zi, zo, ft].forEach(function (b) { b.type = 'button'; b.addEventListener('pointerdown', function (e) { e.stopPropagation(); }); });
        zi.setAttribute('aria-label', T.zin); zo.setAttribute('aria-label', T.zout); zi.onclick = function () { zoom(1.6); }; zo.onclick = function () { zoom(1 / 1.6); }; ft.onclick = function () { select(null); home(); };
        add(ctl, zi, zo, ft); box.appendChild(ctl);
        var tip = el('div', 'tip', T.hint); box.appendChild(tip); setTimeout(function () { tip.style.transition = 'opacity .6s'; tip.style.opacity = '0'; }, 4500);
        gestures();
      }
      home();
      if (window.ResizeObserver) new ResizeObserver(redraw).observe(box);
      return self;
    });
    this.ready.catch(function () { box.textContent = ''; var f = el('div', 'nm', T.fail); f.style.cssText = 'left:50%;top:50%'; box.appendChild(f); });

    function gestures() {
      var pts = {}, moved = 0, start = null, pinch = 0;
      var pos = function (e) { var r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      box.addEventListener('pointerdown', function (e) {
        if (e.button) return; try { box.setPointerCapture(e.pointerId); } catch (x) {}
        pts[e.pointerId] = pos(e); var ids = Object.keys(pts);
        if (ids.length === 1) { moved = 0; start = { p: pos(e), cx: V.cx, cy: V.cy, t: e.target }; }
        if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); moved = 99; }
      });
      box.addEventListener('pointermove', function (e) {
        if (!pts[e.pointerId]) return; var p = pos(e), ids = Object.keys(pts);
        if (ids.length === 1 && start) { var dx = p[0] - start.p[0], dy = p[1] - start.p[1]; moved = Math.max(moved, Math.hypot(dx, dy)); if (moved > 5) { box.classList.add('drag'); V.cx = start.cx - dx / V.s; V.cy = start.cy - dy / V.s; clamp(); redraw(); } }
        pts[e.pointerId] = p;
        if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch > 0 && d > 0) zoom(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; }
      });
      var up = function (e) {
        if (!pts[e.pointerId]) return; delete pts[e.pointerId]; box.classList.remove('drag');
        if (!Object.keys(pts).length && start && moved <= 5) { var hit = document.elementFromPoint(e.clientX, e.clientY), i = hit && hit.getAttribute && hit.getAttribute('data-i'); if (i != null && D[i] && D[i].k === 'res') select(D[i] === sel ? null : D[i]); else if (hit && hit.tagName === 'rect') select(null); }
        if (!Object.keys(pts).length) start = null; else { var id = Object.keys(pts)[0]; start = { p: pts[id], cx: V.cx, cy: V.cy }; moved = 99; }
      };
      box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
      box.addEventListener('wheel', function (e) { e.preventDefault(); var p = pos(e); zoom(Math.pow(1.0018, -e.deltaY), p[0], p[1]); }, { passive: false });
      box.addEventListener('dblclick', function (e) { var p = pos(e); zoom(1.8, p[0], p[1]); });
    }
  }

  window.ssMap = {
    create: function (host, opts) { return new Map(host, opts); },
    /* خريطة صغيرة ثابتة تبرز حيًا واحدًا، لصفحة الإعلان */
    mini: function (host, district) {
      var m = new Map(host, { mini: true });
      return m.ready.then(function () { if (!m.focus(district)) { host.textContent = ''; return false; } host.appendChild(el('div', 'ssmapnote', T.only)); return true; });
    },
    names: function () { return load().then(function (l) { return l.filter(function (d) { return d.k === 'res'; }); }); }
  };
})();
