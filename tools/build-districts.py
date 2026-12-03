#!/usr/bin/env python3
"""يبني ملف أحياء جدة للخريطة من بيانات مفتوحة.

المصدر: https://github.com/homaily/Saudi-Arabia-Regions-Cities-and-Districts (رخصة GPL-2.0)،
وأصل بياناته العنوان الوطني maps.address.gov.sa. الملف الناتج عمل مشتق ويبقى تحت الرخصة نفسها.

الاستخدام: python3 tools/build-districts.py path/to/districts.json > public/data/jeddah-districts.json
"""
import json, math, sys

JEDDAH = '18'
TOL = 0.0007           # تبسيط الحدود بالدرجات (حوالي 70 مترًا)
FIX = {'ابحر': 'أبحر', 'الامير': 'الأمير', 'الاندلس': 'الأندلس', 'الامواج': 'الأمواج', 'الاجاويد': 'الأجاويد', 'الاجواد': 'الأجواد',
       'الاصالة': 'الأصالة', 'ام': 'أم', 'ابرق': 'أبرق', 'المنتزة': 'المنتزه', 'المرسي': 'المرسى', 'الوزيريه': 'الوزيرية',
       'بنى': 'بني', 'الجنوبى': 'الجنوبي', 'الشمالى': 'الشمالي', 'الصوارى': 'الصواري'}

def dist(p, a, b):
    (x, y), (x1, y1), (x2, y2) = p, a, b
    dx, dy = x2 - x1, y2 - y1
    if dx == 0 and dy == 0: return math.hypot(x - x1, y - y1)
    t = max(0, min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)))
    return math.hypot(x - x1 - t * dx, y - y1 - t * dy)

def simplify(pts, tol):
    if len(pts) < 3: return pts
    keep, stack = {0, len(pts) - 1}, [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop(); best, at = 0, None
        for i in range(a + 1, b):
            d = dist(pts[i], pts[a], pts[b])
            if d > best: best, at = d, i
        if at is not None and best > tol: keep.add(at); stack += [(a, at), (at, b)]
    return [pts[i] for i in sorted(keep)]

def centroid(ring):
    a = cx = cy = 0
    for (y1, x1), (y2, x2) in zip(ring, ring[1:] + ring[:1]):
        f = x1 * y2 - x2 * y1; a += f; cx += (x1 + x2) * f; cy += (y1 + y2) * f
    if abs(a) < 1e-12: return [round(sum(p[0] for p in ring) / len(ring), 5), round(sum(p[1] for p in ring) / len(ring), 5)], 0
    return [round(cy / (3 * a), 5), round(cx / (3 * a), 5)], abs(a) / 2

out = []
for d in json.load(open(sys.argv[1], encoding='utf-8')):
    if str(d['city_id']) != JEDDAH: continue
    raw = d['name_ar'].strip()
    kind = 'res' if raw.startswith('حي ') and raw not in ('حي صناعي',) else 'other'
    name = ' '.join(FIX.get(w, w) for w in raw.replace('حي ', '', 1).split())
    en = d['name_en'].replace(' Dist.', '').replace(' Dist', '').strip()
    rings = json.loads(d['boundaries']) if isinstance(d['boundaries'], str) else d['boundaries']
    rings = [r for r in rings if len(r) >= 3]
    if not rings: continue
    big = max(rings, key=lambda r: centroid(r)[1])
    c, _ = centroid(big)
    polys = []
    for r in rings:
        s = simplify([(p[0], p[1]) for p in r], TOL)
        if len(s) >= 3: polys.append([[round(p[0], 4), round(p[1], 4)] for p in s])
    out.append({'ar': name, 'en': en, 'k': kind, 'c': [round(c[0], 4), round(c[1], 4)], 'p': polys})

out.sort(key=lambda x: x['ar'])
json.dump({'source': 'homaily/Saudi-Arabia-Regions-Cities-and-Districts (GPL-2.0), maps.address.gov.sa', 'districts': out},
          sys.stdout, ensure_ascii=False, separators=(',', ':'))
