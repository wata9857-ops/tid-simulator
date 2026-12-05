# -*- coding: utf-8 -*-
"""留置場の構内配線図 (js/04-depots.js の DEPOT_GEOM) を、配線略図の PDF から書き起こす。

同梱の「配線図kougashitu pdf.pdf」などは haisenryakuzu.net の配線略図をブラウザで
印刷したもので、線路はベクトル (太さ 1.2pt の線) で入っている。画像を目で写すのではなく、
PDF の描画命令から線の座標をそのまま読み取る。

    線 (太さ 1.0pt 以上)        … JR の線路。水平の線が留置線・本線、斜めの線が渡り線・はしご
    細い線                     … 建物の枠・車止め・専用線など (飾りとしてそのまま描く)
    閉じた長方形 (細い線)       … 検修庫・洗浄機などの建屋
    水平の線の端の短い縦線       … 車止め (そちらが行き止まり)
    ほかの線の端が乗っている点   … 分岐器 (そちらから出入りできる)

留置線の両数は、線の長さを「ホームの長さ = 12両」の縮尺で割って出す
(配線略図のホームはどの駅も 39.3pt で描かれている)。

使い方:
    python tools/extract_depot_layouts.py --debug 向日町操    # 線の番号を振った確認用の画像 (.scratch/)
    python tools/extract_depot_layouts.py --write              # js/04-depots.js の自動生成部分を書き換える
"""
import sys, os, re, math, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# 配線略図はリポジトリに入れていない (大きいので)。本体のフォルダから読む。
SRC_DIRS = [ROOT, os.path.join(ROOT, "..", "..", "..")]
PT_PER_CAR = 39.3 / 12.0          # ホーム 39.3pt = 12両

T = "配線図kougashitu pdf.pdf"
S = "sanyoukougashitu.pdf"
K = "koseisennkougashitu.pdf"
F = "hukuchiyamatakaradukakougashitu.pdf"
Z = "touzaikatamachikougashitu.pdf"


def src_path(name):
    for d in SRC_DIRS:
        p = os.path.normpath(os.path.join(d, name))
        if os.path.exists(p):
            return p
    raise FileNotFoundError(name)


# ------------------------------------------------------------------ PDF の読み取り
_cache = {}


def parse(fn, pi):
    key = (fn, pi)
    if key in _cache:
        return _cache[key]
    import pypdf
    import numpy as np
    r = pypdf.PdfReader(src_path(fn))
    c = r.pages[pi].get_contents().get_data().decode("latin1")
    toks = re.findall(r"/[^\s/\[\]()<>]+|\[[^\]]*\]|[-+]?\d*\.\d+|[-+]?\d+|[A-Za-z\*']+", c)
    ctm = np.eye(3); stack = []; st = []; path = []; cur = None; lw = 1.0
    strokes = []; fills = []; rgb = (0, 0, 0); RGB = (0, 0, 0); curved = False

    def num(t):
        try:
            return float(t)
        except ValueError:
            return None

    def Tm(x, y):
        v = np.array([x, y, 1.0]) @ ctm
        return (float(v[0]), float(842 - v[1]))
    for t in toks:
        v = num(t)
        if v is not None or t[0] in "/[":
            st.append(v if v is not None else t); continue
        if t == "cm":
            a, b, c_, d, e, f = st[-6:]
            ctm = np.array([[a, b, 0], [c_, d, 0], [e, f, 1]]) @ ctm
        elif t == "q": stack.append((ctm.copy(), lw, rgb, RGB))
        elif t == "Q": ctm, lw, rgb, RGB = stack.pop()
        elif t == "w": lw = float(st[-1] * abs(ctm[0, 0]))
        elif t == "rg": rgb = tuple(st[-3:])
        elif t == "RG": RGB = tuple(st[-3:])
        elif t == "m": cur = [Tm(st[-2], st[-1])]; path.append(cur)
        elif t == "l": cur.append(Tm(st[-2], st[-1]))
        elif t == "c":
            cur.append(Tm(st[-2], st[-1])); curved = True
        elif t == "re":
            x, y, w, h = st[-4:]
            cur = [Tm(x, y), Tm(x + w, y), Tm(x + w, y + h), Tm(x, y + h), Tm(x, y)]; path.append(cur)
        elif t == "h":
            if cur: cur.append(cur[0])
        elif t in ("S", "s"):
            strokes.append((lw, RGB, path, curved)); path = []; curved = False
        elif t in ("f", "f*", "F", "B", "b", "B*"):
            fills.append((rgb, path, curved)); path = []; curved = False
        elif t == "n":
            path = []; curved = False
        st = []
    _cache[key] = (strokes, fills)
    return strokes, fills


def clip(a, b, box):
    x0, y0, x1, y1 = box
    dx, dy = b[0] - a[0], b[1] - a[1]
    t0, t1 = 0.0, 1.0
    for p, q in ((-dx, a[0] - x0), (dx, x1 - a[0]), (-dy, a[1] - y0), (dy, y1 - a[1])):
        if p == 0:
            if q < 0: return None
        else:
            r = q / p
            if p < 0:
                if r > t1: return None
                t0 = max(t0, r)
            else:
                if r < t0: return None
                t1 = min(t1, r)
    return (a[0] + t0 * dx, a[1] + t0 * dy), (a[0] + t1 * dx, a[1] + t1 * dy)


def grab(fn, pi, box):
    strokes, fills = parse(fn, pi)
    x0, y0, x1, y1 = box
    inside = lambda p: x0 - .01 <= p[0] <= x1 + .01 and y0 - .01 <= p[1] <= y1 + .01
    thick = []; thin = []; rects = []; circles = []; plats = []
    for lw, RGB, path, curved in strokes:
        gray = sum(RGB) > 0.3
        for sp in path:
            if len(sp) < 2: continue
            xs = [p[0] for p in sp]; ys = [p[1] for p in sp]
            closed = abs(sp[0][0] - sp[-1][0]) < .05 and abs(sp[0][1] - sp[-1][1]) < .05
            if curved and closed and all(inside(p) for p in sp) and len(sp) >= 4:
                w, h = max(xs) - min(xs), max(ys) - min(ys)
                if w > 3 and abs(w - h) < 1.0:     # 円 = 転車台
                    circles.append([(max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2, w / 2]); continue
            if len(sp) in (5, 6) and closed and all(inside(p) for p in sp):
                axis = all(abs(sp[i][0] - sp[i + 1][0]) < .05 or abs(sp[i][1] - sp[i + 1][1]) < .05 for i in range(len(sp) - 1))
                if axis and lw < 1.0 and max(xs) - min(xs) > 1 and max(ys) - min(ys) > 1:
                    rects.append([min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys)]); continue
            for i in range(len(sp) - 1):
                c = clip(sp[i], sp[i + 1], box)
                if not c: continue
                (ax, ay), (bx, by) = c
                if math.hypot(bx - ax, by - ay) < 0.05: continue
                rec = [ax, ay, bx, by]
                if lw >= 1.0 and not gray: thick.append(rec)
                else: thin.append(rec)
    for rgb, path, curved in fills:
        for sp in path:
            if len(sp) == 5 and all(inside(p) for p in sp):
                xs = [p[0] for p in sp]; ys = [p[1] for p in sp]
                w, h = max(xs) - min(xs), max(ys) - min(ys)
                if w > 20 and h < 1.0: plats.append([min(xs), min(ys), w, h])
    return thick, thin, rects, circles, plats


def horiz_lines(thick, eps=0.15):
    hs = sorted([[(s[1] + s[3]) / 2, min(s[0], s[2]), max(s[0], s[2])] for s in thick if abs(s[1] - s[3]) < eps],
                key=lambda h: (round(h[0], 1), h[1]))
    out = []
    for h in hs:
        if out and abs(out[-1][0] - h[0]) < eps and h[1] <= out[-1][2] + 0.3:
            out[-1][2] = max(out[-1][2], h[2])
        else:
            out.append(list(h))
    return out


def analyse(thick, thin, box):
    hs = horiz_lines(thick)
    diag = [s for s in thick if abs(s[1] - s[3]) >= 0.15]
    x0, y0, x1, y1 = box
    lines = []
    for y, xa, xb in hs:
        js = []; bL = bR = False
        for s in diag + thin:
            for (px, py), (qx, qy) in (((s[0], s[1]), (s[2], s[3])), ((s[2], s[3]), (s[0], s[1]))):
                if abs(py - y) < 0.7 and xa - 0.7 <= px <= xb + 0.7:
                    if abs(qx - px) < 0.5 and math.hypot(qx - px, qy - py) < 8:      # 車止め
                        if abs(px - xa) < 1.0: bL = True
                        elif abs(px - xb) < 1.0: bR = True
                        continue
                    if s in thin: continue
                    js.append(px)
            # 線が途中を横切る (端が乗らない) 縦の細線 = 共通の車止め
            if s in thin and abs(s[0] - s[2]) < 0.3 and min(s[1], s[3]) - 0.5 <= y <= max(s[1], s[3]) + 0.5:
                if abs(s[0] - xa) < 1.0: bL = True
                elif abs(s[0] - xb) < 1.0: bR = True
        # 他の水平線と端どうしで続く所も分岐とみる
        for y2, xa2, xb2 in hs:
            if abs(y2 - y) < 0.15 and (xa2, xb2) != (xa, xb):
                if abs(xa2 - xb) < 0.5: js.append(xb)
                if abs(xb2 - xa) < 0.5: js.append(xa)
        js.sort()
        main = xa <= x0 + 0.3 or xb >= x1 - 0.3
        lines.append({"y": y, "y2": y, "x1": xa, "x2": xb, "j": js, "bL": bL, "bR": bR, "main": main})

    # 斜めの行き止まり線 (扇形に並ぶ留置線)。片方の端に車止め (線に直交する短い線) がある斜めの線
    def L_(s): return math.hypot(s[2] - s[0], s[3] - s[1])

    def near_seg(p, o, e=0.8):
        """点 p が線分 o の上 (またはごく近く) にあるか。車止めは線の端をまたいで描かれる"""
        dx, dy = o[2] - o[0], o[3] - o[1]
        t = max(0.0, min(1.0, ((p[0] - o[0]) * dx + (p[1] - o[1]) * dy) / (dx * dx + dy * dy)))
        return math.hypot(o[0] + t * dx - p[0], o[1] + t * dy - p[1]) < e
    keep = []
    for s in diag:
        if L_(s) < PT_PER_CAR * 3:
            keep.append(s); continue
        ux, uy = (s[2] - s[0]) / L_(s), (s[3] - s[1]) / L_(s)
        ends = [(s[0], s[1]), (s[2], s[3])]
        bump = []
        for p in ends:
            b = False
            for o in thick + thin:
                if o is s or L_(o) > 8 or L_(o) < 0.3: continue
                if not near_seg(p, o): continue
                cos = abs(ux * (o[2] - o[0]) + uy * (o[3] - o[1])) / L_(o)
                if cos < 0.62: b = True
            bump.append(b)
        if bump[0] != bump[1]:
            a, b = (ends[0], ends[1]) if ends[0][0] <= ends[1][0] else (ends[1], ends[0])
            bumpA = bump[0] if a == ends[0] else bump[1]
            lines.append({"y": a[1], "y2": b[1], "x1": a[0], "x2": b[0], "j": [], "bL": bumpA, "bR": not bumpA,
                          "main": False, "diag": True})
        else:
            keep.append(s)
    return lines, keep


# ------------------------------------------------------------------ 留置場ごとの設定
"""
box    … PDF の頁の座標 (pt, 左上原点) での切り出し範囲
yard   … 留置線として扱う範囲 (この中の水平線が留置線。外は本線・駅の線として描くだけ)
main   … 本線として扱う線の番号 (枠の端に届く線は自動で本線)
drop   … 留置線から外す線の番号 (短い渡り・ホームの枠など)
groups … 線群。box に中心が入る線をその線群にする。prefix が線名の頭
kind   … 線ごとの種別の上書き (shed 検修庫 / wash 洗浄線 / arr 着発線 / siding 引上・入出区線 / loco 機待線)
use    … 線ごとの用途 (express 特急 / loco 機関車)
"""
CONFIG = {}


def cfg(name, **kw):
    CONFIG[name] = kw


cfg("向日町操", pdf=T, page=2, box=(150, 262, 482, 436), src="配線図kougashitu pdf.pdf 3頁 (スクリーンショット (681).png)",
    yard=[(195, 262, 482, 405)],
    main=[83, 88, 92, 96],
    groups=[
        dict(name="着発線", prefix="着", box=(225, 330, 296, 362), kind="arr"),
        dict(name="入出区線", prefix="出", ids=[19, 31, 34, 55, 97], kind="siding"),
        dict(name="機待線", prefix="機", ids=[4, 5, 94, 56, 57, 60, 74], kind="loco", use="loco"),
        dict(name="特急 留置線 (北群)", prefix="特", box=(375, 300, 470, 345), use="express"),
        dict(name="電留線 (中群)", prefix="中", box=(296, 300, 362, 370)),
        dict(name="電留線 (東群)", prefix="東", box=(362, 360, 432, 405)),
        dict(name="電留線 (南群)", prefix="南", box=(432, 345, 482, 400)),
    ])

cfg("宮原操", pdf=T, page=5, box=(29, 29, 320, 182), src="配線図kougashitu pdf.pdf 6頁 (スクリーンショット (683).png)",
    main=[16, 21, 64, 65], drop=[70, 71],
    groups=[
        dict(name="着発線", prefix="着", ids=[25, 29, 35], kind="arr"),
        dict(name="機待線", prefix="機", ids=[39, 20, 61, 63, 24, 41], kind="loco", use="loco"),
        dict(name="電留線 (北群)", prefix="北", box=(120, 45, 215, 92)),
        dict(name="扇形線 (北)", prefix="扇", ids=[72, 73, 74, 75, 76, 77]),
        dict(name="扇形線 (西)", prefix="西", ids=[66, 67, 68, 69]),
        dict(name="電留線 (中群)", prefix="中", box=(120, 92, 180, 116)),
        dict(name="特急 留置線 (南群)", prefix="特", box=(130, 138, 215, 172), use="express"),
    ])
cfg("高槻", pdf=T, page=2, box=(34, 560, 330, 740), src="配線図kougashitu pdf.pdf 3頁 (スクリーンショット (682).png)",
    main=[4, 7, 10, 14], yard=[(34, 640, 240, 740)],
    groups=[
        dict(name="引上線", prefix="引", ids=[16, 18, 23], kind="siding"),
        dict(name="電留線", prefix="電", box=(34, 650, 240, 740)),
    ])
cfg("京都", pdf=T, page=2, box=(29, 25, 520, 245), src="配線図kougashitu pdf.pdf 3頁 (スクリーンショット (680).png)",
    yard=[(160, 135, 240, 200), (330, 128, 420, 205)],
    groups=[dict(name="京都駅 南側 留置線", prefix="留", box=(160, 135, 240, 200), open="R"),
            dict(name="京都貨物・梅小路 側線", prefix="梅", box=(330, 128, 420, 205))])
cfg("草津", pdf=T, page=1, box=(33, 275, 280, 395), src="配線図kougashitu pdf.pdf 2頁 (スクリーンショット (679).png)",
    yard=[(0, 0, 0, 0)],
    groups=[
        dict(name="電留線", prefix="電", ids=[9, 11]),
        dict(name="着発線・待避線", prefix="待", ids=[0, 4, 5, 18], kind="siding"),
    ])
cfg("野洲", pdf=T, page=1, box=(33, 133, 330, 250), src="配線図kougashitu pdf.pdf 2頁 (スクリーンショット (678).png)",
    main=[0, 19, 23], drop=[31, 32, 33], yard=[(33, 140, 225, 215)],
    groups=[
        dict(name="入出区線", prefix="出", ids=[18, 30], kind="siding"),
        dict(name="電留線 (北群)", prefix="北", box=(110, 140, 175, 160)),
        dict(name="電留線 (中群)", prefix="中", box=(110, 160, 190, 192)),
        dict(name="電留線 (西群)", prefix="西", box=(33, 160, 110, 205)),
        dict(name="電留線 (南群)", prefix="南", box=(110, 192, 200, 215)),
    ])
cfg("米原", pdf=T, page=0, box=(33, 405, 570, 668), src="配線図kougashitu pdf.pdf 1頁 (スクリーンショット (677).png)",
    main=[0, 3, 14, 15, 18, 28, 32, 39, 44, 45, 48, 49, 52, 54, 62, 63], drop=[64, 65, 66, 67, 68],
    yard=[(140, 425, 245, 555), (355, 470, 480, 555)],
    groups=[
        dict(name="電留線 (北群)", prefix="北", box=(140, 425, 245, 482)),
        dict(name="電留線 (中群)", prefix="中", box=(140, 482, 245, 525)),
        dict(name="電留線 (南群)", prefix="南", box=(140, 525, 245, 555)),
        dict(name="駅東 電留線 (彦根方)", prefix="東", box=(355, 470, 480, 555)),
    ])
cfg("西明石", pdf=S, page=1, box=(29, 27, 570, 180), src="sanyoukougashitu.pdf 2頁 (スクリーンショット (684).png)",
    main=[4, 20, 25, 39, 55, 57, 59, 49, 56, 10, 24, 29, 44], drop=[12, 34, 37, 62, 63, 64, 65, 66],
    yard=[(285, 25, 425, 150), (470, 40, 530, 95)],
    groups=[
        dict(name="着発線", prefix="着", ids=[58, 60, 61], kind="arr"),
        dict(name="電留線 (北群)", prefix="北", box=(285, 25, 425, 60)),
        dict(name="電留線 (中群)", prefix="中", box=(285, 60, 425, 82)),
        dict(name="電留線 (南群)", prefix="南", box=(285, 82, 425, 112)),
        dict(name="西明石駅 留置線", prefix="留", box=(470, 40, 530, 95)),
    ])
cfg("姫路", pdf=S, page=1, box=(29, 528, 560, 668), src="sanyoukougashitu.pdf 2頁 (スクリーンショット (685).png)",
    main=[0, 1, 7, 9, 12, 15, 17, 21, 24, 35, 36], drop=[4, 11, 19, 37],
    yard=[(340, 570, 480, 640)],
    groups=[
        dict(name="姫路電留線 (東姫路方)", prefix="電", ids=[3, 10, 16, 22], open="R"),
        dict(name="姫新線・播但線 側線", prefix="姫", box=(390, 595, 480, 640)),
    ])
cfg("網干", pdf=S, page=2, box=(27, 27, 565, 182), src="sanyoukougashitu.pdf 3頁 (スクリーンショット (725).png)",
    main=[34, 39, 41, 42, 44], drop=[1, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58],
    yard=[(70, 40, 370, 120)],
    groups=[
        dict(name="入出区線", prefix="出", ids=[24, 31, 35], kind="siding"),
        dict(name="網干駅 電留線", prefix="駅", box=(70, 60, 160, 95)),
        dict(name="電留線 (西群)", prefix="西", box=(220, 40, 300, 120)),
        dict(name="電留線 (東群)", prefix="東", box=(300, 40, 370, 120)),
    ])
cfg("尼崎", pdf=F, page=0, box=(30, 320, 566, 446), src="hukuchiyamatakaradukakougashitu.pdf 1頁 (スクリーンショット (709).png)",
    main=[5, 7, 12, 13, 15, 16, 22, 25], yard=[(0, 0, 0, 0)],
    groups=[
        dict(name="引上線", prefix="引", ids=[14, 19, 24], kind="siding"),
        dict(name="電留線", prefix="電", ids=[10, 18, 26]),
    ])
cfg("新三田", pdf=F, page=1, box=(23, 22, 540, 120), src="hukuchiyamatakaradukakougashitu.pdf 2頁",
    main=[21, 22, 23, 26], drop=[9, 31], yard=[(230, 25, 400, 80)],
    groups=[
        dict(name="入出区線", prefix="出", ids=[8, 13], kind="siding"),
        dict(name="電留線", prefix="電", box=(330, 25, 400, 80), open="L"),
    ])
cfg("放出", pdf=Z, page=1, box=(20, 140, 470, 262), src="touzaikatamachikougashitu.pdf 2頁",
    main=[22, 25, 26, 30, 31, 33, 34, 35, 37, 39], drop=[41, 42, 43, 9],
    yard=[(200, 145, 300, 230)],
    groups=[
        dict(name="入出区線", prefix="出", ids=[15, 18, 20], kind="siding"),
        dict(name="電留線", prefix="電", box=(200, 145, 260, 215), open="R"),
    ])
cfg("祝園", pdf=Z, page=0, box=(28, 405, 220, 482), src="touzaikatamachikougashitu.pdf 1頁 (スクリーンショット (728).png)",
    main=[2], yard=[(0, 0, 0, 0)],
    groups=[dict(name="留置線", prefix="留", ids=[6, 7], open="R")])
cfg("近江今津", pdf=K, page=0, box=(110, 450, 280, 515), src="koseisennkougashitu.pdf 1頁",
    main=[1, 5, 7, 8, 10, 14, 16], yard=[(0, 0, 0, 0)],
    kind={3: "stab", 6: "stab", 9: "stab", 12: "stab"},
    groups=[
        dict(name="電留線 (上屋つき)", prefix="電", ids=[3, 6, 9, 12], open="L"),
        dict(name="側線", prefix="側", ids=[0, 15], kind="siding"),
    ])

# 配線略図の無い所 (模式図)。線群名・両数・線名
cfg("敦賀", synth=[("留置線", 16, "留%d" % k) for k in range(1, 9)] + [("留置線", 12, "留9"), ("留置線", 12, "留10")],
    src="模式図 (北陸本線の配線略図が同梱されていないため、本数・長さは代表値)")
cfg("木津", synth=[("電留線", 14, "電%d" % k) for k in range(1, 7)] + [("電留線", 7, "電%d" % k) for k in range(7, 11)],
    src="模式図 (奈良支所は線路図の範囲外。本数・長さは代表値)")

# ------------------------------------------------------------------ 出力
def inbox(x, y, b):
    return b[0] <= x <= b[2] and b[1] <= y <= b[3]


KIND_NAME = {"shed": "検修庫", "wash": "洗浄線", "arr": "着発線", "siding": "引上線", "loco": "機待線", "stab": "留置線"}
KIND_PREFIX = {"shed": "検", "wash": "洗", "arr": "着", "siding": "引", "loco": "機", "stab": "留"}


def classify(name):
    """線を本線・留置線・飾りに分け、留置線に名前・種別・出入りできる端・両数を付ける"""
    c = CONFIG[name]
    box = c["box"]
    thick, thin, rects, circles, plats = grab(c["pdf"], c["page"], box)
    lines, diag = analyse(thick, thin, box)
    mains = set(c.get("main", [])); drops = set(c.get("drop", []))
    yards = c.get("yard", [box])
    groups = c.get("groups", [])
    min_len = c.get("minLen", PT_PER_CAR * 3)
    tracks = []; main = []; extra = []
    for i, ln in enumerate(lines):
        L = math.hypot(ln["x2"] - ln["x1"], ln["y2"] - ln["y"])
        mx = (ln["x1"] + ln["x2"]) / 2
        my = (ln["y"] + ln["y2"]) / 2
        if (ln["main"] or i in mains) and i not in c.get("notMain", []):
            main.append(ln); continue
        # 線群: 番号で指定したものを先に、範囲で指定したものを後に見る
        g = None
        for gi, gr in enumerate(groups):
            if gr.get("ids") and i in gr["ids"]:
                g = gi; break
        if g is None:
            for gi, gr in enumerate(groups):
                if gr.get("box") and inbox(mx, my, gr["box"]):
                    g = gi; break
        named = g is not None and bool(groups[g].get("ids"))
        if i in drops or (L < min_len and not named) or not (named or any(inbox(mx, my, yb) for yb in yards)):
            extra.append(ln); continue
        # 出入りできる端: 車止めが無く、端の近くに分岐がある側
        near = max(3.5, 0.3 * L)
        oL = (not ln["bL"]) and any(j - ln["x1"] < near for j in ln["j"])
        oR = (not ln["bR"]) and any(ln["x2"] - j < near for j in ln["j"])
        if ln.get("diag"):
            oL, oR = not ln["bL"], not ln["bR"]
        if not oL and not oR:
            if ln["j"]:
                oL = (sum(ln["j"]) / len(ln["j"])) < mx
                oR = not oL
            else:
                oL = not ln["bL"]; oR = not ln["bR"] and not oL
        o = c.get("open", {}).get(i) or (groups[g].get("open") if g is not None else None) or \
            ("LR" if (oL and oR) else "L" if oL else "R")
        kind = "stab"
        for r in rects:
            if r[1] - 0.3 <= ln["y"] <= r[1] + r[3] + 0.3 and min(ln["x2"], r[0] + r[2]) - max(ln["x1"], r[0]) > 2:
                kind = "shed" if r[2] >= 12 else "wash"
        if g is not None and groups[g].get("kind") and (kind == "stab" or named):
            kind = groups[g]["kind"]
        kind = c.get("kind", {}).get(i, kind)
        use = c.get("use", {}).get(i) or (groups[g].get("use") if g is not None else None)
        cars = max(1, int((L - 1.0) / PT_PER_CAR))
        if cars < 3 and use != "loco":           # 短い渡りの切れ端は留置線にしない
            extra.append(ln); continue
        tracks.append({"i": i, "y": ln["y"], "y2": ln["y2"], "x1": ln["x1"], "x2": ln["x2"], "o": o, "k": kind,
                       "c": cars, "g": g, "u": use})
    gnames = [gr["name"] for gr in groups]
    for t in tracks:
        if t["g"] is None or (t["k"] in ("shed", "wash") and not groups[t["g"]].get("kind")):
            nm = c.get("defaultGroup") if t["k"] == "stab" and c.get("defaultGroup") else KIND_NAME[t["k"]]
            if nm not in gnames: gnames.append(nm)
            t["g"] = gnames.index(nm)
    order = sorted(tracks, key=lambda t: (t["g"], round(t["y"], 1), t["x1"]))
    cnt = {}
    for t in order:
        gr = groups[t["g"]] if t["g"] < len(groups) else {}
        pre = gr.get("prefix") or KIND_PREFIX[t["k"]]
        cnt[pre] = cnt.get(pre, 0) + 1
        t["id"] = c.get("names", {}).get(t["i"]) or (pre + str(cnt[pre]))
    return {"box": box, "tracks": order, "main": main, "extra": extra, "diag": diag, "thin": thin,
            "rects": rects, "circles": circles, "plats": plats, "groups": gnames, "lines": lines}


def build(name, debug=False):
    r = classify(name)
    if debug:
        draw_debug(name, r["box"], r["lines"], r["diag"], r["thin"], r["rects"], r["circles"], r["plats"])
        for t in r["tracks"]:
            print("%3d %-6s %-5s %-2s %3d g=%s %s" % (t["i"], t["id"], t["k"], t["o"], t["c"], r["groups"][t["g"]], t["u"] or ""))
        print("total", len(r["tracks"]), "tracks", sum(t["c"] for t in r["tracks"]), "cars")
    return r


def fmt(v):
    s = ("%.1f" % v).rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def emit_synth(name):
    """配線略図の無い留置場 (線路図の外の奈良支所・北陸線の敦賀)。櫛形の留置線を並べた模式図"""
    c = CONFIG[name]
    sp = 4.0; x0 = 20.0
    tr = c["synth"]
    H = 14 + sp * (len(tr) + 1)
    main_y = H - 6
    W = x0 + 20 + max(cars for _, cars, _ in tr) * PT_PER_CAR + 30
    rail = []; tracks = []
    for k, (gname, cars, label) in enumerate(tr):
        y = 8 + sp * k
        xa = x0 + 14 + (len(tr) - k) * 1.5
        xb = xa + cars * PT_PER_CAR + 1.0
        rail.append(",".join(fmt(v) for v in (xa, y, xa - (main_y - y) * 0.5, main_y)))
        rail.append(",".join(fmt(v) for v in (xb, y - 1.5, xb, y + 1.5)))     # 車止め
        tracks.append((label, gname, cars, y, xa, xb))
    gnames = []
    for _, g, _, _, _, _ in tracks:
        if g not in gnames: gnames.append(g)
    out = ['    "%s": {' % name]
    out.append('        src: %s, w: %s, h: %s,' % (json.dumps(c["src"], ensure_ascii=False), fmt(W), fmt(H)))
    out.append('        groups: %s,' % json.dumps(gnames, ensure_ascii=False))
    out.append('        main: "%s",' % ",".join(fmt(v) for v in (0, main_y, W, main_y)))
    out.append('        rail: "%s",' % " ".join(rail))
    out.append('        thin: "", rects: "", plats: "", circles: "",')
    out.append('        tracks: [')
    for label, g, cars, y, xa, xb in tracks:
        out.append('            { id: "%s", g: %d, k: "stab", o: "L", c: %d, y: %s, x1: %s, x2: %s },' %
                   (label, gnames.index(g), cars, fmt(y), fmt(xa), fmt(xb)))
    out.append('        ]')
    out.append('    }')
    return "\n".join(out)


def emit(name):
    """DEPOT_GEOM の1項目 (JS) を作る。座標は切り出し範囲の左上を原点にした pt"""
    c = CONFIG[name]
    if c.get("synth"):
        return emit_synth(name)
    r = classify(name)
    x0, y0, x1, y1 = r["box"]
    X = lambda v: fmt(v - x0)
    Y = lambda v: fmt(v - y0)
    seg = lambda s: ",".join([X(s[0]), Y(s[1]), X(s[2]), Y(s[3])])
    rail = [seg(s) for s in r["diag"]] + [seg([l["x1"], l["y"], l["x2"], l["y2"]]) for l in r["extra"]]
    main = [seg([l["x1"], l["y"], l["x2"], l["y2"]]) for l in r["main"]]
    thin = [seg(s) for s in r["thin"]]
    q4 = lambda q: ",".join([X(q[0]), Y(q[1]), fmt(q[2]), fmt(max(q[3], 0.6))])
    out = ['    "%s": {' % name]
    out.append('        src: %s, w: %s, h: %s,' % (json.dumps(c["src"], ensure_ascii=False), fmt(x1 - x0), fmt(y1 - y0)))
    if c.get("labels"):
        out.append('        labels: %s,' % json.dumps([[l[0], float(fmt(l[1] - x0)), float(fmt(l[2] - y0))] + list(l[3:]) for l in c["labels"]], ensure_ascii=False))
    out.append('        groups: %s,' % json.dumps(r["groups"], ensure_ascii=False))
    out.append('        main: "%s",' % " ".join(main))
    out.append('        rail: "%s",' % " ".join(rail))
    out.append('        thin: "%s",' % " ".join(thin))
    out.append('        rects: "%s",' % " ".join(q4(q) for q in r["rects"]))
    out.append('        plats: "%s",' % " ".join(q4(q) for q in r["plats"]))
    out.append('        circles: "%s",' % " ".join(",".join([X(q[0]), Y(q[1]), fmt(q[2])]) for q in r["circles"]))
    out.append('        tracks: [')
    for t in r["tracks"]:
        ex = (', u: "%s"' % t["u"]) if t["u"] else ""
        if abs(t["y2"] - t["y"]) > 0.05: ex = (", y2: %s" % Y(t["y2"])) + ex
        out.append('            { id: "%s", g: %d, k: "%s", o: "%s", c: %d, y: %s, x1: %s, x2: %s%s },' %
                   (t["id"], t["g"], t["k"], t["o"], t["c"], Y(t["y"]), X(t["x1"]), X(t["x2"]), ex))
    out.append('        ]')
    out.append('    }')
    return "\n".join(out)


BEGIN = "/* ==== DEPOT_GEOM ここから (tools/extract_depot_layouts.py が書き出す。手で直さない) ==== */"
END = "/* ==== DEPOT_GEOM ここまで ==== */"


def write_js():
    body = BEGIN + "\nconst DEPOT_GEOM = {\n" + ",\n".join(emit(n) for n in CONFIG) + "\n};\n" + END
    p = os.path.join(ROOT, "js", "04-depots.js")
    s = open(p, encoding="utf-8").read()
    if BEGIN in s:
        a = s.index(BEGIN); b = s.index(END) + len(END)
        s = s[:a] + body + s[b:]
    else:
        s = s.rstrip("\n") + "\n\n" + body + "\n"
    open(p, "w", encoding="utf-8", newline="\n").write(s)
    print("wrote", len(body), "bytes")


def draw_debug(name, box, lines, diag, thin, rects, circles, plats, S_=5):
    import cv2, numpy as np
    x0, y0, x1, y1 = box
    img = np.full((int((y1 - y0) * S_) + 1, int((x1 - x0) * S_) + 1, 3), 255, np.uint8)
    P = lambda x, y: (int((x - x0) * S_), int((y - y0) * S_))
    # 頁の座標の目盛り (10pt ごと) … 線群の範囲を書くときの目安
    for gx in range(int(x0 // 10 + 1) * 10, int(x1), 10):
        cv2.line(img, P(gx, y0), P(gx, y1), (235, 225, 255) if gx % 50 else (200, 170, 255), 1)
        if gx % 50 == 0: cv2.putText(img, str(gx), P(gx + 0.5, y0 + 3), cv2.FONT_HERSHEY_SIMPLEX, 0.35, (150, 0, 150), 1)
    for gy in range(int(y0 // 10 + 1) * 10, int(y1), 10):
        cv2.line(img, P(x0, gy), P(x1, gy), (235, 225, 255) if gy % 50 else (200, 170, 255), 1)
        if gy % 50 == 0: cv2.putText(img, str(gy), P(x0 + 0.5, gy - 0.5), cv2.FONT_HERSHEY_SIMPLEX, 0.35, (150, 0, 150), 1)
    for s in thin: cv2.line(img, P(s[0], s[1]), P(s[2], s[3]), (170, 170, 170), 1)
    for r in rects: cv2.rectangle(img, P(r[0], r[1]), P(r[0] + r[2], r[1] + r[3]), (200, 120, 0), 1)
    for r in plats: cv2.rectangle(img, P(r[0], r[1]), P(r[0] + r[2], r[1] + r[3]), (120, 120, 120), 2)
    for ci in circles: cv2.circle(img, P(ci[0], ci[1]), int(ci[2] * S_), (0, 120, 200), 2)
    for s in diag: cv2.line(img, P(s[0], s[1]), P(s[2], s[3]), (0, 0, 0), 2)
    for i, t in enumerate(lines):
        col = (0, 0, 255) if t["main"] else (0, 140, 0)
        cv2.line(img, P(t["x1"], t["y"]), P(t["x2"], t["y2"]), col, 3)
        cv2.putText(img, str(i), P((t["x1"] + t["x2"]) / 2 - 2, t["y"] - 0.5), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (255, 0, 0), 1)
    os.makedirs(os.path.join(ROOT, ".scratch"), exist_ok=True)
    # cv2.imwrite は日本語を含むパスに書けないので、符号化してから書く
    with open(os.path.join(ROOT, ".scratch", "dbg_" + str(list(CONFIG).index(name)) + ".png"), "wb") as fp:
        fp.write(cv2.imencode(".png", img)[1].tobytes())


if __name__ == "__main__":
    if "--debug" in sys.argv:
        build(sys.argv[sys.argv.index("--debug") + 1], True)
    if "--write" in sys.argv:
        write_js()
