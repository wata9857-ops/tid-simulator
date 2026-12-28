/* ==================================================================
   臨時の列車の種類を増やす (検測・除雪・甲種輸送・配給・試運転・団体臨時) (利用者の指摘 2026-12)
   ==================================================================
   js/38b-night-work.js の「決まった筋の事業用列車」(WORK_PATTERNS・仕業 workRuns) に、
   実物 (JR西日本 近畿エリア) で走っている臨時の列車を足す。走らせ方 (毎日の抽選・仕業で編成を持ち続ける・
   居ない車両は使わない・記録の「臨時」に載る) は 38b と同じ。

   ■ 足した列車 (時刻は代表的なもので、実際の運転日・時刻表を写したものではない)
     検測 … 吹田総合車両所京都支所 (向日町操) の キヤ141系 (軌道・信号の検測) と DEC741形
            (電気・軌道総合検測車。2021年から。2両) が、平日の昼に線区を往復して検測する。
            JR京都線・JR神戸線 / 琵琶湖線・北陸線 / 湖西線 / JR宝塚線 / 学研都市線 / 赤穂線。
     除雪 … 金沢車両区敦賀支所の キヤ143形 (除雪車)。冬 (12〜3月) の早朝、敦賀から北陸線 (敦賀〜米原・長浜) を除雪して回る。
            11月は冬に備えた試運転 (敦賀〜米原)。湖西線は道筋の都合で未対応。
     甲種 … 近畿車輛 (徳庵) で落成した私鉄の新製車を、JR貨物の DD200 (愛知機関区) が徳庵から城東貨物線
            (おおさか東線。線路図の外) を通って吹田タへ運び (9894レなど)、吹田タから EF210 が送り先へ運ぶ。
            東武 (東海道線へ → 米原から先は線路図の外)・伊予鉄 (山陽線へ → 上郡から先は線路図の外)・
            南海 (阪和線へ。吹田タから先は線路図の外)。
     配給 … 向日町操の DE10 による 向日町操 ⇔ 宮原操 の部品・機器の配給、クモヤ145 による 網干 ⇔ 吹田 の配給。
     試運転 … 網干総合車両所の出場車 (223系・225系) の 網干〜上郡、吹田総合車両所の出場車の 吹田〜野洲。
     団臨・臨時 … TWILIGHT EXPRESS 瑞風 (87系) の山陽コース (京都発の下り・大阪着の上り。宮原操との回送)、
            WEST EXPRESS 銀河 (117系。京都支所) の 京都 21:13 発 下関行き と 翌朝の上り、
            京都支所の 221系 による 団体臨時列車 (京都〜敦賀)。
   ■ どの日に走るか
     平日 / 土休日 (CONFIG.dayType) と月 (RV_CONFIG.month) で走る組を分け、組ごとの確率で抽選する。
     同じ種類は1日に RV_CONFIG.perKind 本 (組) まで。同じ機関車・編成を使う組は同じ日に重ねない (uses)。
   ■ 車両
     専用の車両 (検測車・除雪車・甲種の新製車・機関車) は RV_STOCK に持ち、それぞれ居場所 (at) を持つ。
     居場所の車両しか使わない (瞬間移動しない)。線路図の外へ出たもの (甲種の新製車・JR貨物の機関車) は、
     出た先の決まった場所 (endAt) に置く。 */

const RV_CONFIG = {
    /* 月 (1〜12)。除雪 (12〜3月)・除雪車の試運転 (11月) を決める。既定は開いた日の月 */
    month: (new Date()).getMonth() + 1,
    scale: 1.0,                 // 抽選の確率に掛ける (検証で増やすときなど)
    perKind: { kensoku: 1, josetsu: 2, koshu: 1, haikyu: 1, test: 1, danrin: 2 }
};

/* ------------------------------------------------------------------ 専用の車両 */
const RV_STOCK_DEFS = {
    dec741:   [{ type: "DEC741形 (電気・軌道総合検測車)", id: "DEC741-1", cars: 2, base: "吹田総合車両所京都支所", at: "向日町操" }],
    kiya143:  [{ type: "キヤ143形 (除雪車)", id: "キヤ143-2", cars: 1, base: "金沢車両区敦賀支所", at: "敦賀" },
               { type: "キヤ143形 (除雪車)", id: "キヤ143-5", cars: 1, base: "金沢車両区敦賀支所", at: "敦賀" }],
    dd200:    [{ type: "DD200形 (JR貨物 愛知機関区)", id: "DD200-14", cars: 1, base: "JR貨物 愛知機関区", at: "吹田貨", loco: true }],
    ef210k:   [{ type: "EF210形 (JR貨物 吹田機関区)", id: "EF210-317", cars: 1, base: "JR貨物 吹田機関区", at: "吹田貨", loco: true }],
    k_tobu:   [{ type: "東武鉄道 80000系 (近畿車輛 新製・甲種)", id: "東武81501F", cars: 5, base: "近畿車輛", at: "徳庵" }],
    k_iyo:    [{ type: "伊予鉄道 7000形 (近畿車輛 新製・甲種)", id: "伊予鉄7303+7304", cars: 6, base: "近畿車輛", at: "徳庵" }],
    k_nankai: [{ type: "南海電鉄 8300系 (近畿車輛 新製・甲種)", id: "南海8330F", cars: 6, base: "近畿車輛", at: "徳庵" }],
    kumoya:   [{ type: "クモヤ145形 (牽引車・配給)", id: "クモヤ145-1101", cars: 1, base: "吹田総合車両所", at: "吹田貨" },
               // ★網干総合車両所の構内入換・配給用 (構内図の網干に置く。2026-12)
               { type: "クモヤ145形 (牽引車・配給)", id: "クモヤ145-1001", cars: 1, base: "網干総合車両所", at: "網干" }],
    haikyusha:[{ type: "配給車 (部品・機器の輸送)", id: "配給 1組", cars: 2, base: "吹田総合車両所京都支所", at: "向日町操" }],
    ginga:    [{ type: "117系 (WEST EXPRESS 銀河)", id: "キトM1", cars: 6, base: "吹田総合車両所京都支所", at: "向日町操" }]
};
let _rvStock = null;
function rvStock() {
    if (_rvStock) return _rvStock;
    _rvStock = {};
    for (const k in RV_STOCK_DEFS) {
        _rvStock[k] = RV_STOCK_DEFS[k].map(d => {
            const v = new Vehicle(d.type, d.id, d.cars, "臨時の列車の専用車両", d.base, "WORK");
            v.workStock = "rv"; v.rvKey = k; v.at = d.at || null;
            if (d.loco) v.isLoco = true;
            return v;
        });
    }
    return _rvStock;
}
/** その場所に居る専用車両を1両 (1組) 借りる */
function rvTake(key, at) {
    const p = rvStock()[key];
    if (!p) return null;
    const i = p.findIndex(v => !v.at || v.at === at);
    return i >= 0 ? p.splice(i, 1)[0] : null;
}

/* ------------------------------------------------------------------ 組 (仕業) の定義
   kind  … 記録の「臨時」の種別 (RINJI_KINDS)。uses … 同じ日に重ねない車両の名前
   p     … 1日に走る確率 (ctx を受け取る関数でもよい)。when(ctx) … 走れる日 (月・平日/土休日)
   runs  … 仕業の並び。1つの仕業は同じ編成で最初の区間から最後の区間まで走る。
     rv    … 専用の車両 (RV_STOCK_DEFS の名前の並び)。stock / loco / cars … 38b と同じ (在庫の電車・機関車と貨車)
     endAt … 仕業が終わったあと、専用の車両をどこに置くか (線路図の外へ出たもの)。名前 → 場所
     legs  … [列車番号の頭, 番号の千の位, 百の位の候補, 末尾, 発駅, 着駅, 発車 時, 分]
             向きを変えずに行けない区間は尼崎で向きを変える (kourinLegs)。列車番号は下り奇数・上り偶数。
     work  … 列車の種類 (列車情報の「列車の種類」・旅客の扱いから外す印。t.workTrain) */
const _isWinter = (c) => c.month === 12 || c.month <= 3;
const RV_PATTERNS = [
    /* ---- 検測 (平日の昼) */
    { id: "ken_kobe", kind: "kensoku", uses: "kiya141", name: "キヤ141系 検測 (JR京都線・JR神戸線)", p: 0.14, when: c => !c.holiday,
      runs: [{ stock: "kiya141", work: "検測", legs: [["試", 9, [2], "D", "向日町操", "網干", 10, 5], ["試", 9, [2], "D", "網干", "向日町操", 13, 35]] }] },
    { id: "ken_biwako", kind: "kensoku", uses: "kiya141", name: "キヤ141系 検測 (琵琶湖線・北陸線)", p: 0.12, when: c => !c.holiday,
      runs: [{ stock: "kiya141", work: "検測", legs: [["試", 9, [2], "D", "向日町操", "敦賀", 9, 40], ["試", 9, [2], "D", "敦賀", "向日町操", 13, 10]] }] },
    { id: "ken_gakken", kind: "kensoku", uses: "kiya141", name: "キヤ141系 検測 (JR東西線・学研都市線)", p: 0.07, when: c => !c.holiday,
      runs: [{ stock: "kiya141", work: "検測", legs: [["試", 9, [2], "D", "向日町操", "木津", 9, 50], ["試", 9, [2], "D", "木津", "向日町操", 13, 20]] }] },
    { id: "ken_kosei", kind: "kensoku", uses: "dec741", name: "DEC741形 電気・軌道総合検測 (湖西線)", p: 0.12, when: c => !c.holiday,
      runs: [{ rv: ["dec741"], work: "検測", legs: [["試", 9, [3], "D", "向日町操", "近江今津", 10, 20], ["試", 9, [3], "D", "近江今津", "向日町操", 12, 50]] }] },
    { id: "ken_fukuchi", kind: "kensoku", uses: "dec741", name: "DEC741形 電気・軌道総合検測 (JR宝塚線)", p: 0.1, when: c => !c.holiday,
      runs: [{ rv: ["dec741"], work: "検測", legs: [["試", 9, [3], "D", "向日町操", "新三田", 9, 55], ["試", 9, [3], "D", "新三田", "向日町操", 12, 30]] }] },
    { id: "ken_ako", kind: "kensoku", uses: "dec741", name: "DEC741形 電気・軌道総合検測 (山陽本線・赤穂線)", p: 0.07, when: c => !c.holiday,
      runs: [{ rv: ["dec741"], work: "検測", legs: [["試", 9, [3], "D", "向日町操", "播州赤穂", 9, 30], ["試", 9, [3], "D", "播州赤穂", "向日町操", 13, 0]] }] },

    /* ---- 除雪 (冬の早朝) と除雪車の試運転 (11月) */
    { id: "snow_hokuriku", kind: "josetsu", name: "キヤ143形 除雪 (北陸線 敦賀〜米原)", p: 0.4, when: _isWinter,
      runs: [{ rv: ["kiya143"], work: "除雪", legs: [["", 9, [4], "D", "敦賀", "米原", 4, 20], ["", 9, [4], "D", "米原", "敦賀", 6, 30]] }] },
    /* ★湖西線 (敦賀 → 近江塩津 → 近江今津) は、敦賀から向きを変えずに湖西線へ入る仕業の道筋 (kourinLegs) が無く、
         尼崎まわりになってしまうので入れていない。北陸線の短い区間 (敦賀〜長浜) にする */
    { id: "snow_nagahama", kind: "josetsu", name: "キヤ143形 除雪 (北陸線 敦賀〜長浜)", p: 0.35, when: _isWinter,
      runs: [{ rv: ["kiya143"], work: "除雪", legs: [["", 9, [4], "D", "敦賀", "長浜", 4, 10], ["", 9, [4], "D", "長浜", "敦賀", 5, 50]] }] },
    { id: "snow_test", kind: "test", name: "キヤ143形 冬に備えた試運転 (北陸線 敦賀〜米原)", p: 0.3, when: c => c.month === 11,
      runs: [{ rv: ["kiya143"], work: "試運転", legs: [["試", 9, [4], "D", "敦賀", "米原", 10, 30], ["試", 9, [4], "D", "米原", "敦賀", 12, 15]] }] },

    /* ---- 甲種輸送 (平日。近畿車輛 → 徳庵 → 城東貨物線 → 吹田タ → 送り先) */
    { id: "koshu_tobu", kind: "koshu", uses: "dd200", name: "甲種輸送 東武 80000系 (近畿車輛 → 東海道線)", p: 0.08, when: c => !c.holiday,
      runs: [
        { rv: ["dd200"], work: "単機", endAt: {}, legs: [["単", 9, [8], "", "吹田貨", "徳庵", 10, 5]] },
        { rv: ["dd200", "k_tobu"], work: "甲種", endAt: { dd200: "吹田貨", k_tobu: "吹田貨" }, legs: [["", 9, [8], "レ", "徳庵", "吹田貨", 11, 40]] },
        { rv: ["ef210k", "k_tobu"], work: "甲種", endAt: { ef210k: "吹田貨", k_tobu: "徳庵" }, legs: [["", 9, [8], "レ", "吹田貨", "米原", 14, 40]] }
      ] },
    { id: "koshu_iyo", kind: "koshu", uses: "dd200", name: "甲種輸送 伊予鉄道 7000形 (近畿車輛 → 山陽線)", p: 0.06, when: c => !c.holiday,
      runs: [
        { rv: ["dd200"], work: "単機", endAt: {}, legs: [["単", 9, [8], "", "吹田貨", "徳庵", 10, 5]] },
        { rv: ["dd200", "k_iyo"], work: "甲種", endAt: { dd200: "吹田貨", k_iyo: "吹田貨" }, legs: [["", 9, [8], "レ", "徳庵", "吹田貨", 11, 40]] },
        { rv: ["ef210k", "k_iyo"], work: "甲種", endAt: { ef210k: "吹田貨", k_iyo: "徳庵" }, legs: [["", 9, [8], "レ", "吹田貨", "上郡", 14, 50]] }
      ] },
    { id: "koshu_nankai", kind: "koshu", uses: "dd200", name: "甲種輸送 南海 8300系 (近畿車輛 → 吹田タ → 阪和線)", p: 0.06, when: c => !c.holiday,
      runs: [
        { rv: ["dd200"], work: "単機", endAt: {}, legs: [["単", 9, [8], "", "吹田貨", "徳庵", 10, 5]] },
        { rv: ["dd200", "k_nankai"], work: "甲種", endAt: { dd200: "吹田貨", k_nankai: "徳庵" }, legs: [["", 9, [8], "レ", "徳庵", "吹田貨", 11, 40]] }
      ] },

    /* ---- 配給 */
    { id: "hai_miyahara", kind: "haikyu", uses: "de10", name: "配給 (DE10 向日町操 ⇔ 宮原操 部品・機器)", p: 0.15, when: c => !c.holiday,
      runs: [{ loco: "de10", rv: ["haikyusha"], work: "配給", legs: [["配", 9, [6], "", "向日町操", "宮原操", 10, 40], ["配", 9, [6], "", "宮原操", "向日町操", 14, 20]] }] },
    { id: "hai_aboshi", kind: "haikyu", uses: "kumoya", name: "配給 (クモヤ145 吹田 ⇔ 網干 検査部品)", p: 0.12, when: c => !c.holiday,
      runs: [{ rv: ["kumoya"], work: "配給", legs: [["配", 9, [6], "M", "吹田貨", "網干", 10, 25], ["配", 9, [6], "M", "網干", "吹田貨", 14, 5]] }] },

    /* ---- 試運転 */
    { id: "test_aboshi_w", kind: "test", name: "網干出場試運転 (223系・225系 網干〜上郡)", p: 0.15, when: c => !c.holiday,
      runs: [{ stock: "aboshi", work: "試運転", legs: [["試", 6, [7], "M", "網干", "上郡", 13, 10], ["試", 6, [7], "M", "上郡", "網干", 13, 58]] }] },
    { id: "test_suita_e", kind: "test", name: "吹田出場試運転 (吹田〜野洲)", p: 0.15, when: c => !c.holiday,
      runs: [{ stock: "suita", work: "試運転", legs: [["試", 6, [7], "M", "吹田貨", "野洲", 10, 30], ["試", 6, [7], "M", "野洲", "向日町操", 12, 5]] }] },

    /* ---- 団体臨時・臨時列車 */
    { id: "mizukaze_down", kind: "danrin", uses: "mizukaze", name: "団臨 TWILIGHT EXPRESS 瑞風 山陽コース (下り 京都発)", p: c => c.holiday ? 0.3 : 0.18,
      runs: [{ stock: "mizukaze", work: "団臨", legs: [["回", 9, [0], "D", "宮原操", "京都", 9, 15], ["", 9, [0], "D", "京都", "上郡", 10, 25]] }] },
    { id: "mizukaze_up", kind: "danrin", uses: "mizukaze", name: "団臨 TWILIGHT EXPRESS 瑞風 山陽コース (上り 大阪着)", p: c => c.holiday ? 0.3 : 0.18,
      runs: [{ stock: "mizukaze", work: "団臨", legs: [["", 9, [0], "D", "上郡", "大阪", 15, 30], ["回", 9, [0], "D", "大阪", "宮原操", 17, 55]] }] },
    { id: "ginga_down", kind: "danrin", uses: "ginga", name: "臨時 WEST EXPRESS 銀河 (京都 21:13 発 下関行き)", p: 0.28,
      runs: [{ rv: ["ginga"], work: "臨時", endAt: { ginga: "上郡" },
               legs: [["回", 9, [0], "M", "向日町操", "京都", 20, 35], ["", 9, [0], "M", "京都", "上郡", 21, 13]] }] },
    { id: "ginga_up", kind: "danrin", uses: "ginga", name: "臨時 WEST EXPRESS 銀河 (下関発 京都行き 上り)", p: 0.28,
      runs: [{ rv: ["ginga"], work: "臨時", endAt: { ginga: "向日町操" },
               legs: [["", 9, [0], "M", "上郡", "京都", 6, 45], ["回", 9, [0], "M", "京都", "向日町操", 9, 50]] }] },
    { id: "dan_221", kind: "danrin", uses: "dan221", name: "団体臨時列車 (221系 京都〜敦賀)", p: c => c.holiday ? 0.2 : 0.08,
      runs: [{ stock: "dan221", work: "団臨", legs: [["回", 9, [1], "M", "向日町操", "京都", 8, 25], ["", 9, [1], "M", "京都", "敦賀", 9, 5],
                                                     ["", 9, [1], "M", "敦賀", "京都", 15, 40], ["回", 9, [1], "M", "京都", "向日町操", 17, 50]] }] }
];

/* ------------------------------------------------------------------ 組を仕業の形 (38b の pt) にする */
/** その月・曜日の種別 */
function rvContext() {
    return { month: RV_CONFIG.month, holiday: typeof isWeekday === "function" ? !isWeekday() : false };
}
/** 1つの仕業 (run) を、38b の仕業の形 { id, name, legs:[{ no, from, dest, at, dir, track }] } にする。行けなければ null */
function rvBuildRun(sp, spec, r, i) {
    const legs = [];
    for (const d of r.legs) {
        const [lead, k, hs, suf, from, dest, h, m] = d;
        const parts = kourinLegs(from, dest);
        if (!parts) return null;
        let at = h * 3600 + m * 60;
        parts.forEach((P, j) => {
            if (j > 0) at += kourinRunSec(parts[j - 1].from, parts[j - 1].dest) + 600;   // 尼崎で向きを変える
            legs.push({ no: sp.allocTrainNo(lead, k, hs, suf, P.dir === -1 ? 1 : 0), from: P.from, dest: P.dest,
                        at: at % 86400, dir: P.dir, track: P.track });
        });
    }
    const runs = spec.runs.length;
    return { id: spec.id + (runs > 1 ? "_" + (i + 1) : ""), rvId: spec.id, name: spec.name + (runs > 1 ? ` (${i + 1}/${runs})` : ""),
             rjKind: r.work === "単機" ? "light" : spec.kind, rv: r.rv || null, stock: r.stock, loco: r.loco || null, cars: r.cars || null,
             rvEnd: r.endAt || null, work: r.work, legs: legs };
}

/* その日に走らせる仕業を選ぶ (38b の抽選のあとに、この組を足す) */
(function () {
    const basePick = Spawner.prototype.pickWorkPatterns;
    Spawner.prototype.pickWorkPatterns = function () {
        const out = basePick.call(this);
        if (globalThis.__NO_RINJI_VARIETY) return out;
        const ctx = rvContext();
        const used = new Set(out.map(p => p.uses).filter(Boolean));
        const per = {};
        this.rvPicked = [];
        RV_PATTERNS.slice().sort(() => Math.random() - 0.5).forEach(spec => {
            if (spec.when && !spec.when(ctx)) return;
            const p = (typeof spec.p === "function" ? spec.p(ctx) : spec.p) * RV_CONFIG.scale;
            if (Math.random() >= p) return;
            if (spec.uses && used.has(spec.uses)) return;
            if ((per[spec.kind] || 0) >= (RV_CONFIG.perKind[spec.kind] || 1)) return;
            const pts = spec.runs.map((r, i) => rvBuildRun(this, spec, r, i));
            if (pts.some(x => !x)) return;
            if (spec.uses) used.add(spec.uses);
            per[spec.kind] = (per[spec.kind] || 0) + 1;
            this.rvPicked.push(spec.id);
            pts.forEach(x => out.push(x));
        });
        return out;
    };

    /* 編成を取る: 専用の車両 (rv) と、221系の団臨 (dan221) */
    const baseTake = Spawner.prototype.takeWorkSet;
    Spawner.prototype.takeWorkSet = function (pt, L) {
        if (pt.stock === "dan221") {
            const pool = this.game.fleet.pools[L.from] || [];
            const i = pool.findIndex(v => /221系/.test(v.type) && !v.repair && v.cars >= 6);
            if (i < 0) return null;
            const v = pool.splice(i, 1)[0];
            v._workSrc = "fleet";
            return [v];
        }
        if (!pt.rv) return baseTake.call(this, pt, L);
        const out = [];
        if (pt.loco) {
            const l = ServiceRules.takeWork(pt.loco, null, L.from, L.dest);
            if (!l) return null;
            l.forEach(v => { v._workSrc = "loco"; out.push(v); });
        }
        for (const key of pt.rv) {
            const v = rvTake(key, L.from);
            if (!v) { this.giveBackWorkSet(out, L.from); return null; }
            v._workSrc = "rv";
            v._rvEnd = (pt.rvEnd && pt.rvEnd[key]) || null;
            out.push(v);
        }
        return out;
    };
    const baseGive = Spawner.prototype.giveBackWorkSet;
    Spawner.prototype.giveBackWorkSet = function (vs, at) {
        const rest = [];
        (vs || []).forEach(v => {
            if (v._workSrc !== "rv") { rest.push(v); return; }
            v._workSrc = null;
            v.at = v._rvEnd || at || v.at;            // 線路図の外へ出たものは、出た先の決まった場所へ
            v._rvEnd = null;
            const p = rvStock()[v.rvKey];
            if (p && p.indexOf(v) < 0) p.push(v);
        });
        return baseGive.call(this, rest, at);
    };

    /* 列車に種類の印を付ける (列車情報・旅客の扱い・記録の種別) */
    const baseArm = Spawner.prototype.armWorkTrain;
    Spawner.prototype.armWorkTrain = function (t, run) {
        baseArm.call(this, t, run);
        if (run.pt && run.pt.rvId) {
            t.workTrain = run.pt.work || t.workTrain || "臨時";
            t.rvKind = run.pt.rjKind;
        }
    };
})();

/** 列車の種類の説明 (Super-TID の列車情報。js/42-tid-ui.js) */
function rvWorkTrainText(t) {
    const vs = t.vehicles || [];
    const list = vs.map(v => v.type + (v.isWorkCar ? " " + v.cars + "両" : "")).join(" + ");
    const run = t.workRun;
    const name = run && run.pt && run.pt.rvId ? " (" + run.pt.name + ")" : "";
    switch (t.workTrain) {
        case "工臨": return "工事用臨時列車 (工臨) … " + list;
        case "単機": return "単機回送 … " + ((vs[0] || {}).type || "") + " (" + ((vs[0] || {}).base || "") + ")" + name;
        case "検測": return "検測列車" + name + " … " + list;
        case "除雪": return "除雪列車" + name + " … " + list;
        case "甲種": return "甲種輸送 (新製車の輸送)" + name + " … " + list;
        case "配給": return "配給列車" + name + " … " + list;
        case "試運転": return "試運転" + name + " … " + list;
        case "団臨": return "団体臨時列車" + name + " … " + list;
        default: return (t.workTrain || "臨時") + name + " … " + list;
    }
}
