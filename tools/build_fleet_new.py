# -*- coding: utf-8 -*-
"""新しく足した線区 (2026-12) の通勤形の編成を js/02-fleet-data.js に書き足す。

元データは docs/data/fleet-new.md (4号車の5号車寄り「JR車両編成表」の書き起こし)。
js/02-fleet-data.js の「新線の編成 ここから / ここまで」の印のあいだを毎回書き直す
(tools/build_fleet_data.py の元の index.html はもう無いので、既存の行には触らない)。

  森ノ宮支所 323系         -> g = MORINOMIYA
  日根野支所 225系・223系  -> g = HINENO
  奈良支所   221系・205系  -> g = NARA
  京都支所                 -> すべて既存 (g = KYOTO) にあるので足さない

特急形 (日根野の 271系・281系・283系・287系・289系) は通勤形の在庫に入れない。
js/24-service-rules.js の EXPRESS_FLEET (はるか・くろしお) に手で書いてある。

使い方: python tools/build_fleet_new.py
"""
import os
import re
import sys

sys.stdout.reconfigure(encoding='utf-8')
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SRC = os.path.join(ROOT, 'docs', 'data', 'fleet-new.md')
DST = os.path.join(ROOT, 'js', '02-fleet-data.js')

BASES = {
    '森ノ宮支所': ('MORINOMIYA', '吹田総合車両所森ノ宮支所'),
    '日根野支所': ('HINENO', '吹田総合車両所日根野支所'),
    '奈良支所': ('NARA', '吹田総合車両所奈良支所'),
}
EXPRESS = re.compile(r'^(271|281|283|287|289)系')

rows = []
base = None
for line in open(SRC, encoding='utf-8'):
    if line.startswith('## '):
        base = None
        for k, v in BASES.items():
            if k in line:
                base = v
        continue
    if not base:
        continue
    m = re.match(r'\| ([A-Z][A-Z0-9]*) \| ([^|]+?) \| (\d+) \| [^|]* \| ([^|]*?) \|\s*$', line)
    if not m:
        continue
    ident, typ, cars, note = m.group(1), m.group(2).strip(), int(m.group(3)), m.group(4).strip()
    if EXPRESS.match(typ):
        continue
    if typ == '323系':
        typ = '323系0番台'
    note = note.replace('"', "'").replace('**', '')
    rows.append((base[0], base[1], typ, ident, cars, note))

seen = set()
for r in rows:
    if (r[0], r[3]) in seen:
        print('!! 編成番号の重複: %s %s' % (r[0], r[3]))
    seen.add((r[0], r[3]))

BEGIN = '/* ==== 新線の編成 ここから (tools/build_fleet_new.py が書く。手で直さない) ==== */'
END = '/* ==== 新線の編成 ここまで ==== */'
out = [BEGIN,
       '/* 2026-12 に足した線区の車両所。出典 docs/data/fleet-new.md。',
       '     MORINOMIYA 吹田総合車両所森ノ宮支所 (323系 … 大阪環状線・桜島線)',
       '     HINENO     吹田総合車両所日根野支所 (225系5000/5100番台・223系0/2500番台 … 阪和線・関西空港線・羽衣線)',
       '     NARA       吹田総合車両所奈良支所   (221系・205系 … 大和路線・奈良線・おおさか東線)',
       '   特急形 (271系・281系・283系・287系・289系) は js/24-service-rules.js の EXPRESS_FLEET。 */',
       'EXCEL_VEHICLES.push(']
for i, (g, b, t, ident, c, n) in enumerate(rows):
    out.append('{g:"%s", b:"%s", t:"%s", i:"%s", c:%d, n:"%s"}%s'
               % (g, b, t, ident, c, n, ',' if i < len(rows) - 1 else ''))
out.append(');')
summary = {}
for g, b, t, ident, c, n in rows:
    s = summary.setdefault(g, {})
    s[c] = s.get(c, 0) + 1
out.append('/* 集計')
for g, s in summary.items():
    out.append('   %-10s %3d本 %5d両  (%s)' % (g, sum(s.values()), sum(c * k for c, k in s.items()),
                                          ' '.join('%d両x%d本' % (c, s[c]) for c in sorted(s))))
out.append('*/')
out.append(END)
block = '\n'.join(out) + '\n'

text = open(DST, encoding='utf-8').read()
if BEGIN in text:
    text = re.sub(re.escape(BEGIN) + r'.*?' + re.escape(END) + r'\n', lambda _: block, text, flags=re.S)
else:
    text = text.rstrip('\n') + '\n\n' + block
open(DST, 'w', encoding='utf-8', newline='\n').write(text)
print('\n'.join(out[-len(summary) - 3:]))
print('-> %s (%d 本)' % (DST, len(rows)))
