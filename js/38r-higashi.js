/* おおさか東線 (大阪 (うめきた地下ホーム)〜新大阪〜放出〜久宝寺) と、直通快速 (大阪〜久宝寺〜奈良) の運転。

   ■ 資料
     調査       … docs/research/osaka-higashi.md (2026年3月14日改正後。出典つき)
     配線略図   … docs/data/higashi-haisen.md (スクリーンショット (938)・(939) の書き起こし)
     時刻表     … docs/data/higashi-tt.md (おおさか東線大阪.pdf・おおさか東線放出.pdf。平日 2026年10月3日改正)
   ■ 線路と駅 (js/03-stations.js の HIGASHI_STATIONS_MAP・Higashi_Up / Higashi_Down)
     Higashi_Up (画面の右・dir 1) が 新大阪 → 久宝寺 (下り・列車番号は偶数)、Higashi_Down が 久宝寺 → 新大阪 (上り・奇数)。
     大阪 (うめきた地下ホーム 21〜24番) へは、新大阪から梅田貨物線 (UmedaN) を走る。
     乗り換えの駅 (新大阪・鴫野・放出・久宝寺・大阪 (うめきた)) は1つの駅の共通の番線の表 (MERGED_STATIONS)。
       大阪 (うめきた) … 22・23番がおおさか東線の折り返し (普通はおもに23番、直通快速は22番)。新大阪方の渡り線の形は [未確定]
       放出 … 2番 (久宝寺方面)・3番 (大阪方面)。両端ののどにおおさか東線どうしの渡り線があり、どちら向きにも折り返せる
       久宝寺 … 久宝寺止まりは 2番に着き、八尾方の引上線を通って 3番から出る
     途中の駅 (南吹田〜JR野江・高井田中央〜新加美) は 1番 = 大阪方面・2番 = 久宝寺方面。渡り線は無い (折り返せない)。
   ■ 運転の形
     大阪発の下りは時刻表 (HIGASHI_OSAKA_TT) の時刻・種別・行先どおりに出す (枠 = slot)。
     久宝寺発の上りは時刻表が資料に無いので、調査の時間帯ごとの本数 (毎時 01・16・31・46分など) に合わせた枠 (HIGASHI_KYUHOJI_TT・推定)。
     大阪・久宝寺に着いた列車は次の空いた枠を受け持って折り返す。受け持つ枠が無ければ回送で奈良 (奈良支所) へ帰る
     (大和路線を通る。久宝寺の直通 LINE_JUNCTIONS)。枠の時刻に受け持つ列車が居なければ、その駅で新しく出す。
     夜は 大阪 (うめきた) に1本、放出に2本 (放出止まり → 翌朝の放出始発) が夜を明かす。
     直通快速 … 平日は朝に奈良発大阪行き4本、夕方に大阪発奈良行き4本。土休日は上下4本ずつ (調査の時刻)。
                221系8両。大阪行きは奈良から出し、大阪に着いたら奈良へ回送で帰る。
                奈良行きは70分前に奈良から送り込みの回送を出し、大阪で折り返して受け持つ。
   ■ 編成
     奈良支所の 221系 (普通 6両・直通快速 8両)。編成と車両所は別の担当が足す (group "NARA" を想定)。
     まだ無いときは、おおさか東線の列車は出ない (検査 tools/check_higashi.js だけが仮の編成を使う)。 */

/* ------------------------------------------------------------------ 番線 (配線略図・調査から)

   途中の駅 (おおさか東線だけの駅) の番線。上 (Higashi_Up = 久宝寺方面) が 2番、下 (Higashi_Down = 大阪方面) が 1番。
   乗り換えの駅 (新大阪・鴫野・放出・久宝寺・大阪 (うめきた)) は1つの駅の共通の番線の表
   (js/03-stations.js の MERGED_STATIONS。進路は その表から作る STATION_ROUTES) を使う。
   ここでは 大阪 (うめきた) の番線の使い分け (普通は 23番、直通快速は 22番を先に) だけを足す。 */
const HIGASHI_MID_STATIONS = ["南吹田", "JR淡路", "城北公園通", "JR野江", "高井田中央", "JR河内永和",
                              "JR俊徳道", "JR長瀬", "衣摺加美北", "新加美"];
(function () {
    const R = STATION_PLATFORM_RULES;
    HIGASHI_MID_STATIONS.forEach(n => {
        R[n] = { labels: ["2", "1"], lanes: [true, true] };
        // 仮の番線 (provisional) のまま先に計算された表が残っていたら捨てる
        [_branchLaneCache, _stationSlotShape, _stationLaneMapCache, _stationLaneTrackCache].forEach(c => { delete c[n]; });
    });
    STATION_PLATFORM_USE["大阪 うめきた"] = Object.assign(STATION_PLATFORM_USE["大阪 うめきた"] || {}, {
        "普通": { normal: ["23", "22"] },
        "快速": { normal: ["22", "23"] },
        "回送": { normal: ["23", "22"] }
    });
})();
/* 途中の駅の番線の縦位置 (上り線・下り線に1本ずつ) */
(function () {
    const prev = stationLaneBaseYs;
    stationLaneBaseYs = function (stationName, upOutY, upInY, downInY, downOutY) {
        if (HIGASHI_MID_STATIONS.indexOf(stationName) >= 0) return [upOutY, downOutY];
        return prev(stationName, upOutY, upInY, downInY, downOutY);
    };
})();

/* ------------------------------------------------------------------ 時刻表

   大阪駅 おおさか東線 (地下ホーム) 放出・久宝寺方面 平日 (2026年10月3日改正。docs/data/higashi-tt.md)。
   書式: 分 + 種別 + 行先。無印 普通 / F F直通快速 (うれしート) … 行先 久 久宝寺 / 奈 奈良 */
const HIGASHI_OSAKA_TT = {
    5:  "50久",
    6:  "12久 33久 50久",
    7:  "3久 20久 33久 48久",
    8:  "5久 19久 34久 49久",
    9:  "9久 29久 44久 58久",
    10: "17久 35久 50久",
    11: "5久 20久 35久 50久",
    12: "5久 20久 35久 50久",
    13: "5久 20久 35久 50久",
    14: "5久 20久 35久 50久",
    15: "5久 20久 35久 50久",
    16: "7久 22久 37久 52久",
    17: "8久 23久 36F奈 40久 53久",
    18: "6F奈 10久 23久 36F奈 40久 53久",
    19: "6F奈 10久 23久 38久 53久",
    20: "8久 23久 38久 53久",
    21: "8久 23久 43久",
    22: "5久 23久 46久",
    23: "18久 50久"
};
/* 久宝寺発 (新大阪・大阪方面) の枠。★時刻表は資料に無い。調査 (docs/research/osaka-higashi.md 3-2) の
   時間帯ごとの本数・日中の発車分 (01・16・31・46分)・始発 5:32・大阪行きの最終 22:58・放出止まり 23:19 / 23:47 に合わせた推定。
   直通快速 (6:41・7:13・7:38・8:05 に久宝寺を出る) の前後をあけた。放 = 放出止まり */
const HIGASHI_KYUHOJI_TT = {
    5:  "32久",
    6:  "2大 22大 52大",
    7:  "1大 20大 29大 50大 58大",
    8:  "16大 26大 38大 50大",
    9:  "6大 26大 46大",
    10: "1大 21大 46大",
    11: "1大 16大 31大 46大", 12: "1大 16大 31大 46大", 13: "1大 16大 31大 46大", 14: "1大 16大 31大 46大",
    15: "1大 16大 31大 46大", 16: "1大 16大 31大 46大", 17: "1大 16大 31大 46大", 18: "1大 16大 31大 46大",
    19: "1大 16大 31大 46大", 20: "1大 16大 31大 46大",
    21: "6大 26大 46大",
    22: "11大 34大 58大",
    23: "19放 47放"
};
// 5:32 の「久」は大阪行き (表記をそろえるための印)。行先はすべて大阪 (放出止まりを除く)
/* 放出始発 大阪行き (平日 5:34 2401S・6:34 2407S。土休日は 5:34・7:04) */
const HIGASHI_HANATEN_START = { weekday: [[5, 34, "2401S"], [6, 34, "2407S"]], holiday: [[5, 34, "2401S"], [7, 4, "2409S"]] };
/* 直通快速 (調査 2. の時刻。2026年3月14日改正後)。
   down … 奈良発 大阪行き (久宝寺の発車時刻)。up … 大阪発 奈良行き (大阪の発車時刻)
   平日の大阪発は大阪駅の時刻表 (F奈) と同じ。土休日は大阪駅の時刻表が資料に無いので調査の時刻 */
const HIGASHI_RAPID = {
    weekday: { down: [[6, 41, "2101M"], [7, 13, "2103M"], [7, 38, "2105M"], [8, 5, "2107M"]],
               up:   [[17, 36, "2110M"], [18, 6, "2112M"], [18, 36, "2114M"], [19, 6, "2116M"]] },
    holiday: { down: [[7, 54, "2101M"], [8, 54, "2103M"], [16, 16, "2111M"], [17, 16, "2113M"]],
               up:   [[10, 14, "2102M"], [11, 15, "2104M"], [17, 5, "2110M"], [18, 5, "2112M"]] }
};
/* 直通快速の停車駅 (おおさか東線の中は 南吹田・鴫野・JR俊徳道・JR長瀬・衣摺加美北・新加美 を通過。
   大和路線の中は 久宝寺・王寺 と 王寺〜奈良 の各駅) */
const HIGASHI_RAPID_STOPS = ["大阪", "新大阪", "JR淡路", "城北公園通", "JR野江", "放出", "高井田中央", "JR河内永和", "久宝寺",
                             "王寺", "法隆寺", "大和小泉", "郡山", "奈良"];
/* 奈良 → 久宝寺 の所要 (直通快速。奈良〜王寺は各駅)。奈良を出す時刻 = 久宝寺の時刻 − これ */
const HIGASHI_NARA_TO_KYUHOJI = 24 * 60;

/** 枠の一覧を作る (時刻順)。{ st, h, m, type, dest, name, rapid } */
function higashiTimetable(holiday) {
    const key = holiday ? "holiday" : "weekday";
    higashiTimetable.cache = higashiTimetable.cache || {};
    if (higashiTimetable.cache[key]) return higashiTimetable.cache[key];
    const out = [];
    let evenNo = 2402;
    Object.keys(HIGASHI_OSAKA_TT).map(Number).sort((a, b) => a - b).forEach(h => {
        HIGASHI_OSAKA_TT[h].split(/\s+/).forEach(tok => {
            const m = /^(\d+)(F)?(.)$/.exec(tok);
            if (!m || m[2]) return;           // 直通快速は下の HIGASHI_RAPID から (平日の時刻は大阪駅の時刻表と同じ)
            out.push({ st: "大阪", h: h, m: Number(m[1]), type: "普通", dest: "久宝寺", name: evenNo + "S" });
            evenNo += 2;
        });
    });
    HIGASHI_RAPID[key].up.forEach(([h, m, no]) => out.push({ st: "大阪", h: h, m: m, type: "快速", dest: "奈良", name: no, rapid: true }));
    let oddNo = 2403;
    Object.keys(HIGASHI_KYUHOJI_TT).map(Number).sort((a, b) => a - b).forEach(h => {
        HIGASHI_KYUHOJI_TT[h].split(/\s+/).forEach(tok => {
            const m = /^(\d+)(.)$/.exec(tok);
            if (!m) return;
            if (oddNo === 2407 || oddNo === 2409) oddNo = 2411;   // 2401S・2407S・2409S は放出始発
            out.push({ st: "久宝寺", h: h, m: Number(m[1]), type: "普通", dest: m[2] === "放" ? "放出" : "大阪", name: oddNo + "S" });
            oddNo += 2;
        });
    });
    HIGASHI_HANATEN_START[key].forEach(([h, m, no]) => out.push({ st: "放出", h: h, m: m, type: "普通", dest: "大阪", name: no }));
    out.sort((a, b) => (a.h * 60 + a.m) - (b.h * 60 + b.m));
    return (higashiTimetable.cache[key] = out);
}

/* ------------------------------------------------------------------ 編成 (奈良支所の 221系)

   運用の規則 (js/24-service-rules.js の SERVICE_RULES) の前のほうに足す。おおさか東線の線路を走る列車と、
   直通快速・奈良との回送 (列車番号を HIGASHI_NOS に持つ) は 奈良支所の 221系 (group "NARA")。
   ★学研都市線の駅 (放出・鴫野) を行先・始発に持つと「東西線・学研都市線 (207系/321系の7両)」の規則に
     当たってしまうので、その規則より前に置く。 */
const HIGASHI_NOS = new Set();
function higashiServiceCtx(c) {
    return (c.trackId || "").indexOf("Higashi_") === 0 || HIGASHI_NOS.has(c.trainNo);
}
(function () {
    const at = SERVICE_RULES.findIndex(r => r.id === "tozai");
    SERVICE_RULES.splice(at < 0 ? 0 : at, 0, {
        id: "higashi",
        label: "おおさか東線の普通・直通快速 (奈良支所の221系。普通6両・直通快速8両)",
        when: (c) => higashiServiceCtx(c) && c.type !== "特急" && c.type !== "貨物",
        /* 利用者の指摘 (2026-12): 普通は必ず 6両、直通快速は必ず 8両 (4両+4両などで組まない)。
                           回送は普通と同じ 6両の編成 (直通快速の送り込み・返しは 8両) */
        profile: (c) => {
            const want = (c.type === "快速" || (c.trainNo && /^21[01]\dM$/.test(c.trainNo))) ? 8 : 6;
            return { groups: ["NARA"], /* 直通快速は「合わせて8両」(8両の固定編成か 4両+4両)。両数ごとの判定にすると 4両+4両 が運用違反になり、
               久宝寺で行先を縮められて普通に変わっていた (2026-12) */
            pred: (v) => v.group === "NARA" && VEH.is221(v) && (want === 8 ? (v.cars === 8 || v.cars === 4) : v.cars === 6),
                     minCars: want, label: "おおさか東線" };
        }
    });
})();
/** 奈良支所の編成があるか (無ければ、おおさか東線の列車は出さない。検査だけは仮の編成 HIGASHI_STUB_STOCK を使う) */
function higashiHasStock(g) { return g.fleet.all.some(v => v.group === "NARA" && VEH.is221(v)); }
let HIGASHI_STUB_STOCK = false;
let _higashiStubNo = 0;
/** 編成を取る (その駅に無ければ奈良支所から借りる) */
function higashiTakeStock(g, st, type, trackId, dest, name) {
    if (name) HIGASHI_NOS.add(name);     // 大和路線の上 (奈良) から出す列車も、おおさか東線の規則で編成を選ぶ
    let vs = null;
    try {
        vs = g.fleet.assign(st, type, trackId, dest, name, { noBorrow: true });
        if (!vs || !vs.length) vs = g.fleet.assign(st, type, trackId, dest, name, null);
    } catch (e) { vs = null; }
    if ((!vs || !vs.length) && HIGASHI_STUB_STOCK && !FLEET_BASES.some(B => (B.groups || []).indexOf("NARA") >= 0)) {
        // 検査用: 奈良支所がまだ無いときは、仮の編成を毎回作る (返した編成は在庫のどこからも引けないため)
        const cars = type === "快速" ? 8 : 6;
        const v = new Vehicle("221系", (cars === 8 ? "NB8" : "NC6") + String(++_higashiStubNo).padStart(2, "0") + "(仮)", cars,
                              "検査用の仮の編成", "吹田総合車両所奈良支所", "NARA");
        g.fleet.all.push(v);
        vs = [v];
    }
    /* ★直通快速は 8両だけ (利用者の指摘 2026-12「直通快速が久宝寺でおおさか東線へ入らず難波まで走る」)。
         大和路線の線路 (奈良) で編成を選ぶと大和路線の規則で 6両が付き、久宝寺でおおさか東線に入ったところで
         運用違反として打ち切られて (fixIllegalStock)、大和路線を走り続けていた。8両が無ければ出さない (1分後に試し直す) */
    if (vs && vs.length && type === "快速" && vs.reduce((n, v) => n + (v.cars || 0), 0) !== 8) {
        try { g.fleet.release(st, vs); } catch (e) { }
        vs = null;
    }
    return (vs && vs.length) ? vs : null;
}

/* ------------------------------------------------------------------ 共通の小道具 */
function isHigashiTrack(trackId) { return /^Higashi_/.test(trackId || ""); }
/** おおさか東線の列車が走る線路か (おおさか東線と、大阪 (うめきた)〜新大阪の梅田貨物線 UmedaN を走るおおさか東線の列車) */
function higashiOnLine(t) {
    if (!t) return false;
    if (isHigashiTrack(t.trackId)) return true;
    return /^UmedaN_/.test(t.trackId || "") && (!!t.higashi || HIGASHI_NOS.has(t.trainNo));
}
/** 線区の中の駅の位置 (おおさか東線のインデックス) */
function higashiIdx(name) { return lineStationIdx("higashi", name); }
/** いまの駅の名前 (駅のブロックに居なければ "") */
function higashiHere(t) {
    const b = (t.game.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
    return b && isRealStationBlock(b) ? blockStationName(b) : "";
}
function higashiBlock(g, trackId, st) { return stationBlockOn(g, trackId, st); }
/** 番線の札 → レーン番号 (おおさか東線の線路で) */
function higashiLane(st, trackId, label) { return stationLaneIndexOf(st, trackId, label); }
function higashiLabelOf(t) {
    const b = (t.game.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
    return b ? platformLabelOf(blockStationName(b), t.trackId, b.lanes.indexOf(t)) : null;
}
/** 奈良に着いた列車の扱い (奈良支所があれば入区、無ければ線路図の外へ) */
function higashiNaraAction() { return (typeof DEPOTS !== "undefined" && DEPOTS["奈良"]) ? "depot" : "remove"; }
/** 奈良支所の車両所の駅 (平城山にまとめる予定。まだなら奈良) */
function higashiDepot() {
    if (typeof DEPOTS === "undefined") return null;
    return DEPOTS["平城山"] ? "平城山" : (DEPOTS["奈良"] ? "奈良" : null);
}
function higashiNewNo(t, no) {
    const sp = t.game.spawner;
    sp.activeTrainNos.delete(t.trainNo);
    t.trainNo = no; t.dutyName = no;
    HIGASHI_NOS.add(no);
    sp.activeTrainNos.add(no);
}
function higashiDeadNo(g, dir) {
    const no = g.ops.deadheadNo("M", dir);
    HIGASHI_NOS.add(no);
    return no;
}
/** 発車を待つ状態にする */
function higashiReady(t, timer) {
    t.state = "waiting_start"; t.timer = Math.max(30, timer);
    t.hasDeparted = false; t.hasStoppedAtCurrent = false; t.isFinalStop = false; t.stuckTime = 0;
    t.serviceChange = null;
}

/**
 * 駅に新しく列車を置く (addTrain を通さない。始発駅の留置場 (放出の学研都市線の電留線) に入れない・
 * 種別と行先の読み替え (normalizeServiceConfig) を受けない)。labels の順に空いた番線を探す。
 */
function higashiPlace(g, o) {
    const b = higashiBlock(g, o.trackId, o.st);
    if (!b) return null;
    let lane = -1;
    if (o.labels) {
        for (const lb of o.labels) {
            const l = higashiLane(o.st, o.trackId, lb);
            if (l >= 0 && b.lanes[l] === null) { lane = l; break; }
        }
    } else {
        lane = pickRouteLane(b, o.st, o.trackId, "depart", o.type, (g.currentTime / 3600) % 24, false);
    }
    if (lane < 0) return null;
    if (spawnConflict(g, o.trackId, b, lane, null, o.dir)) return null;
    const t = new Train({ type: o.type, dir: o.dir, trackId: "__higashi__", startName: o.st, dest: o.dest, name: o.name }, g);
    t.vehicles = o.vehicles;
    t.trackId = o.trackId; t.dir = o.dir; t.currBlockIndex = b.index; t.lane = lane; b.lanes[lane] = t;
    t.type = o.type; t.dest = o.dest; t.startName = o.st;
    t.trainNo = o.name; t.dutyName = o.name;
    t.nextAction = o.nextAction || "turnback";
    HIGASHI_NOS.add(o.name);
    g.spawner.activeTrainNos.add(o.name);
    t.higashi = true;
    higashiReady(t, o.timer || 300);
    g.trains.push(t);
    return t;
}

/** 上下で番線を共有する駅 (大阪 うめきた・新大阪・放出) で、その番線のまま向きを変える */
function higashiFlipShared(t) {
    const g = t.game;
    const blks = g.trackMgr.blocks[t.trackId];
    const blk = blks && blks[t.currBlockIndex];
    if (!blk) return false;
    const st = blockStationName(blk);
    const newDir = -t.dir;
    const to = lineTrackId(t.trackId, newDir);   // おおさか東線、大阪 (うめきた) では梅田貨物線 (UmedaN)
    const nb = (g.trackMgr.blocks[to] || []).find(b => b.x !== -1000 && Math.abs(b.x - blk.x) < 5);
    if (!nb || nb.lanes !== blk.lanes) return false;
    const lane = blk.lanes.indexOf(t);
    if (lane < 0) return false;
    const allowed = stationRouteLanes(st, to, "depart");
    if (allowed && allowed.indexOf(lane) < 0) return false;
    t.trackId = to; t.dir = newDir; t.currBlockIndex = nb.index; t.lane = lane;
    t.turnbackTrack = null;
    return true;
}
/* 久宝寺の八尾方の引上線 (3番の延長。配線略図 939・953)。2番に着いた久宝寺止まりが入り、向きを変えて 3番へ戻る */
(function () {
    const idx = lineStationIdx("higashi", "久宝寺");
    if (idx === undefined || SIDINGS["久宝寺"]) return;
    SIDINGS["久宝寺"] = { id: "Kyuhoji", name: "引上線 (八尾方)", pos: idx * UNITS_PER_STATION + 1, side: "L",
                         from: ["Higashi_Up"], labels: ["2"], returnLabels: ["3"], lanes: 1, mustUse: true,
                         rows: ["Yamatoji_Up", "Yamatoji_Down"], ref: "スクリーンショット (939)・(953)" };
    TRACKS.push({ id: "Sid_Kyuhoji", label: "久宝寺 引上線", dir: 0, type: "siding", siding: "久宝寺" });
    const prevLayout = TrackManager.prototype.initLayout;
    TrackManager.prototype.initLayout = function () {
        prevLayout.call(this);
        if (this.trackY["Yamatoji_Down"] !== undefined) this.trackY["Sid_Kyuhoji"] = this.trackY["Yamatoji_Down"];
    };
    /* 引上線から 3番へ戻るのは、直通快速 (大阪行き) が八尾方から 3番へ近づいていないときだけ */
    const prevRet = Train.prototype.sidingReturn;
    Train.prototype.sidingReturn = function (force) {
        if (!force && sidingOfTrack(this.trackId) === "久宝寺" && higashiRapidApproachingKyuhoji(this.game)) {
            this.state = "waiting_start"; this.timer = Math.max(this.timer || 0, SIDING_RETURN_SEC + 15);
            return false;
        }
        return prevRet.call(this, force);
    };
})();
/** 大和路線の下り (八尾方) を、おおさか東線へ入る直通快速が久宝寺へ近づいているか (久宝寺の手前 3駅ぶん) */
function higashiRapidApproachingKyuhoji(g) {
    const idx = lineStationIdx("yamatoji", "久宝寺");
    if (idx === undefined) return false;
    const at = idx * UNITS_PER_STATION, U = UNITS_PER_STATION;
    return g.trains.some(o => o.state !== "finished" && o.higashiRapid && o.trackId === "Yamatoji_Down" &&
                              o.currBlockIndex > at && o.currBlockIndex <= at + 3 * U);
}
/** 直通快速の送り込みの回送 (奈良支所 → 大阪) が 3番を通りに来るか。折り返しの列車の発車まで4分を切っていれば、先に 3番へ戻して出す。
    (3番で発車を8〜15分待つあいだ回送が駅の手前で止まり、大和路線の下りが柏原まで詰まっていた) */
function higashiDeadApproachingKyuhoji(t) {
    const g = t.game, at = lineStationIdx("yamatoji", "久宝寺") * UNITS_PER_STATION, s = t.higashiSlot || t.higashiClaim;
    const due = s && s.at !== undefined && s.at - g.currentTime < 240;
    if (due) return false;
    // 後ろのおおさか東線の列車が 3駅以内に来ていれば、2番を空けるのを先にする
    const me = lineStationIdx("higashi", "久宝寺") * UNITS_PER_STATION;
    if (g.trains.some(o => o !== t && o.state !== "finished" && o.trackId === "Higashi_Up" && o.currBlockIndex < me && o.currBlockIndex >= me - 3 * UNITS_PER_STATION)) return false;
    return g.trains.some(o => o.state !== "finished" && o.type === "回送" && o.dest === "大阪" && o.trackId === "Yamatoji_Down" &&
                              o.currBlockIndex > at && o.currBlockIndex <= at + 4 * UNITS_PER_STATION);
}
/** 久宝寺: 2番 (Higashi_Up) から八尾方の引上線を通って 3番 (Higashi_Down) へ (1つの駅の共通の番線の表。上下で同じレーンの配列) */
function higashiPulloutKyuhoji(t) {
    const g = t.game;
    const blk = g.trackMgr.blocks[t.trackId][t.currBlockIndex];
    const nb = higashiBlock(g, "Higashi_Down", "久宝寺");
    if (!blk || !nb) return false;
    const l3 = higashiLane("久宝寺", "Higashi_Down", "3");
    if (l3 < 0 || nb.lanes[l3] !== null) return false;
    freeOwnLane(blk.lanes, t);
    t.trackId = "Higashi_Down"; t.dir = -1; t.currBlockIndex = nb.index; t.lane = l3; nb.lanes[l3] = t;
    t.turnbackTrack = null;
    g.ops.stats.higashiPullout = (g.ops.stats.higashiPullout || 0) + 1;
    return true;
}

/* ------------------------------------------------------------------ 枠 (時刻表の1本ずつ)

   枠 = { at (秒), st, type, dest, name, rapid, train (受け持つ列車), done, missed } を日ごとに作る */
Spawner.prototype.higashiSlotsOf = function (day) {
    this.higashiSlotDays = this.higashiSlotDays || {};
    if (this.higashiSlotDays[day]) return this.higashiSlotDays[day];
    for (const k in this.higashiSlotDays) if (Number(k) < day - 1) delete this.higashiSlotDays[k];
    const list = higashiTimetable(!isWeekday()).map(e => ({
        at: day * 86400 + e.h * 3600 + e.m * 60, st: e.st, type: e.type, dest: e.dest, name: e.name,
        rapid: !!e.rapid, train: null, done: false, nextTry: 0
    }));
    return (this.higashiSlotDays[day] = list);
};
function higashiSlotHolder(s) {
    const t = s.train;
    return (t && t.state !== "finished" && t.higashiSlot === s) ? t : null;
}
/** その駅の、次の空いた枠 (lead 秒以上先・maxLead 秒以内)。rapid … 直通快速の枠か */
Spawner.prototype.higashiNextSlot = function (st, rapid, minLead, maxLead) {
    const now = this.game.currentTime;
    const day = Math.floor(now / 86400);
    for (const d of [day, day + 1]) {
        for (const s of this.higashiSlotsOf(d)) {
            if (s.st !== st || s.done || higashiSlotHolder(s) || s.rapid !== rapid || s.at - now < minLead) continue;
            if (maxLead !== undefined && s.at - now > maxLead) return null;
            return s;
        }
    }
    return null;
};
/** 列車に枠の列車番号・種別・行先を付けて発車を待たせる */
function higashiTakeSlot(t, s) {
    const g = t.game;
    higashiNewNo(t, s.name);
    t.type = s.type; t.dest = s.dest; t.startName = s.st;
    t.higashi = true;
    t.higashiRapid = !!s.rapid;
    t.ureshi = !!s.rapid;
    t.higashiStable = false;
    t.nextAction = (s.dest === "奈良") ? higashiNaraAction() : "turnback";
    t.higashiSlot = s; s.train = t;
    higashiReady(t, s.at - g.currentTime);
    t.delayTime = 0;
    if (!g.fleet.canServe(t.vehicles, s.st, t.type, t.trackId, t.dest, t.dutyName)) {
        const v = g.fleet.reassign(s.st, t.type, t.trackId, t.dest, t.dutyName, t.vehicles);
        if (v && v.length) t.vehicles = v;
    }
}
/** 回送で奈良 (奈良支所) へ帰す。いまの線路のまま久宝寺から大和路線へ入る (Higashi_Up に居ること) */
function higashiToNara(t, why) {
    const g = t.game;
    const old = t.trainNo;
    /* ★大阪・新大阪で運用を終えた編成は、放出の電留線に空きがあれば放出へ入れる (奈良支所まで大和路線を回送すると、
         久宝寺で大和路線へ入るところで大和路線の列車とぶつかって詰まっていた。利用者の指摘 2026-12「東線の回送は放出へ」) */
    const here0 = higashiHere(t);
    if ((here0 === "大阪" || here0 === "新大阪") && t.dir === 1 && higashiHanatenDepotRoom(g) && !t.higashiRapid) {
        higashiNewNo(t, higashiDeadNo(g, 1));
        t.type = "回送"; t.dest = "放出"; t.nextAction = "depot"; t.higashiHanatenDepot = true;
        t.startName = here0;
        t.higashi = true; t.higashiSlot = null; t.higashiStable = false;
        higashiReady(t, 120);
        g.ops.stats.higashiToHanaten = (g.ops.stats.higashiToHanaten || 0) + 1;
        g.ui.updateBanner(`【おおさか東線】${old} は${here0}で運用を終え、${t.trainNo} (回送) として放出の電留線へ入ります。`, "banner-blue");
        return;
    }
    higashiNewNo(t, higashiDeadNo(g, 1));
    const dep = higashiDepot();
    t.type = "回送"; t.dest = dep || "奈良"; t.nextAction = dep ? "depot" : "remove";
    t.startName = higashiHere(t) || t.startName;
    t.higashi = true; t.higashiRapid = false; t.higashiSlot = null; t.higashiStable = false;
    higashiReady(t, 120);
    higashiOntoYamatoji(t);
    g.ops.stats.higashiToNara = (g.ops.stats.higashiToNara || 0) + 1;
    const w = g.ops.stats.higashiToNaraWhy = g.ops.stats.higashiToNaraWhy || {};
    const wk = (t.startName || "") + " " + (why || "");
    w[wk] = (w[wk] || 0) + 1;
    g.ui.updateBanner(`【おおさか東線】${old} は${t.startName}で運用を終え、${t.trainNo} (回送) として奈良支所へ帰ります${why ? " (" + why + ")" : ""}。`, "banner-blue");
}
/** 久宝寺の 2番に居る列車を、同じ番線のまま大和路線の線路 (Yamatoji_Up) に載せる (1つの駅で番線を共有)。
    おおさか東線の線路は久宝寺で終わるので、そのまま発車を待つと「線区の端」として折り返しの処理に戻ってしまう */
function higashiOntoYamatoji(t) {
    if (t.trackId !== "Higashi_Up" || higashiHere(t) !== "久宝寺") return false;
    const tm = t.game.trackMgr;
    const cur = tm.blocks[t.trackId][t.currBlockIndex];
    const yb = (tm.blocks["Yamatoji_Up"] || [])[t.currBlockIndex];
    if (!cur || !yb || yb.lanes !== cur.lanes || yb.x === -1000) return false;
    t.trackId = "Yamatoji_Up";
    t.turnbackTrack = null;
    return true;
}
/** 駅で朝まで夜を明かす (枠 s の15分前に列車番号を付ける) */
function higashiStable(t, s) {
    const g = t.game;
    const old = t.trainNo;
    g.spawner.activeTrainNos.delete(t.trainNo);
    t.type = "留置"; t.trainNo = ""; t.dutyName = "";
    t.dest = s.dest; t.startName = s.st;
    t.higashi = true; t.higashiStable = true; t.higashiSlot = s; s.train = t;
    t.nextAction = "turnback";
    higashiReady(t, s.at - g.currentTime);
    t.delayTime = 0;
    g.ops.stats.stabled = (g.ops.stats.stabled || 0) + 1;
    if (old) g.ui.updateBanner(`【夜間留置】${old} は${s.st}で運用を終え、編成 ${(t.vehicles || []).map(v => v.fullId || v.id).join("+")} は` +
                               `${stabledPlatformLabel(t)}で朝まで留置します (翌朝 ${stabledClock((s.at / 3600) % 24)} 発に充当)。`, "banner-blue");
}
/** その駅で夜を明かしている列車 */
function higashiStabledAt(g, st) {
    return g.trains.filter(o => o.state !== "finished" && o.higashiStable && higashiOnLine(o) && higashiHere(o) === st);
}
const HIGASHI_STABLE_MAX = { "大阪": 1, "放出": 2 };
/* ★2026-12 (利用者の指示): 学研都市線の放出の電留線 (DEPOTS["放出"]) に、おおさか東線の 221系を夜に少しだけ置いてよい
   (学研都市線の 207系/321系の留置の邪魔にならない範囲)。放出で夜を明かす編成は、電留線に空きがあれば入区し、
   翌朝の放出始発 (higashiSpawnSlot) は放出の在庫から 221系を引く (higashiTakeStock)。 */
const HIGASHI_HANATEN_DEPOT_MAX = 6;   // ★2026-12 利用者の指示「東線の車両が放出を自由に使えるように」(2 → 4。学研都市線のぶんは1本空ける)
function higashiHanatenDepotRoom(g) {
    const dep = DEPOTS["放出"];
    if (!dep) return false;
    if ((dep.trains || []).length >= (dep.capacity || 0) - 1) return false;          // 学研都市線のぶんを1本は空けておく
    return higashiHanatenNaraCount(g.fleet) < HIGASHI_HANATEN_DEPOT_MAX;
}
function higashiHanatenNaraCount(fleet) {
    return ((fleet && fleet.pools && fleet.pools["放出"]) || []).filter(v => v && v.group === "NARA").length;
}
/* 放出の電留線は学研都市線の車両所グループ (AKASHI) しか置かない決まり (js/06-fleet.js の homeForVehicle)。
   おおさか東線の 221系 (NARA) を放出で入区させたときだけ、2本まで放出の在庫に置く */
(function () {
    if (typeof FleetManager === "undefined" || !FleetManager.prototype.homeForVehicle) return;
    const prev = FleetManager.prototype.homeForVehicle;
    FleetManager.prototype.homeForVehicle = function (veh, nearName) {
        if (nearName === "放出" && veh && veh.group === "NARA" && this.pools && this.pools["放出"] &&
            higashiHanatenNaraCount(this) < HIGASHI_HANATEN_DEPOT_MAX) return "放出";
        return prev.call(this, veh, nearName);
    };
})();

/* ------------------------------------------------------------------ 終着駅での折り返し

   おおさか東線の線路で、大阪・久宝寺・放出・新大阪に着いて運用を終えた普通・快速・回送は、ここで扱う
   (既定の折り返し (js/14-train-turnback.js) は通さない。放出の学研都市線の電留線へ入れない)。 */
function higashiOwnsTurn(t, st) {
    if (!higashiOnLine(t) || ["特急", "貨物", "臨時"].indexOf(t.type) >= 0) return false;
    if (/はるか|くろしお|まほろば/.test(t.trainNo || "")) return false;
    return ["大阪", "久宝寺", "放出", "新大阪"].indexOf(st) >= 0;
}
(function () {
    const prev = Train.prototype.executeTurnBack;
    Train.prototype.executeTurnBack = function () {
        const g = this.game;
        const st = higashiHere(this);
        // 放出の電留線へ入る回送 (higashiToNara)
        if (st === "放出" && this.type === "回送" && this.higashiHanatenDepot && this.dest === "放出") { this.enterDepot("放出"); return; }
        // おおさか東線の見合わせで久宝寺止まりにした直通快速・送り込みの回送 (大和路線の線路の上) は奈良支所へ帰す
        if (st === "久宝寺" && this.trackId === "Yamatoji_Down" && (this.higashiRapid || this.higashiFeed) && this.dest === "久宝寺") {
            if (!higashiKyuhojiToNara(this)) this.timer = 30;
            return;
        }
        if (!higashiOwnsTurn(this, st)) return prev.call(this);
        // 奈良支所へ帰る回送が久宝寺で止まった … 大和路線へ載せ直して発車を待つ (行き来を繰り返さない)
        if (this.type === "回送" && st === "久宝寺" && this.dest === (higashiDepot() || "奈良")) {
            higashiOntoYamatoji(this);
            higashiReady(this, 60);
            return;
        }
        const sp = g.spawner;
        const now = g.currentTime, h = (now / 3600) % 24;
        this.higashi = true;
        if (this.higashiSlot && higashiSlotHolder(this.higashiSlot) === this && !this.higashiSlot.done && this.higashiSlot.st === st &&
            this.dir === (st === "大阪" ? 1 : -1)) {
            // もう枠を受け持って向きも変えてある (番線が空くのを待っていた) … 発車を待つ
            higashiReady(this, this.higashiSlot.at - now);
            return;
        }

        if ((st === "放出" || st === "新大阪" || st === "久宝寺") && higashiMidTurn(this, st)) return;

        if (st === "大阪") {
            // 送り込みの回送が直通快速の枠を受け持つ
            const feed = this.higashiFeed && !this.higashiFeed.done && !higashiSlotHolder(this.higashiFeed) ? this.higashiFeed : null;
            if (this.dir === -1 && !higashiFlipShared(this)) { this.timer = 30; return; }
            if (feed) { this.higashiFeed = null; higashiTakeSlot(this, feed); return; }
            // 8両 (直通快速の編成) は奈良へ帰す
            // (編成の両数では分けない。普通は 4両+4両 の 8両で組むこともある)
            if (this.higashiRapid) { higashiToNara(this, "直通快速の編成"); return; }
            if (this.nextAction !== "depot") {
                const s = sp.higashiNextSlot("大阪", false, 240, 2400);
                if (s) { higashiTakeSlot(this, s); return; }
                /* 夜を明かすのは、今夜の大阪発がもう無い (次の枠が翌朝) ときだけ。
                   22・23番の1本をふさぐと、まだ着く列車と発車を待つ列車で満線になる */
                const night = (h >= 22.5 || h < 4.5);
                const m = sp.higashiNextSlot("大阪", false, 240);
                if (night && m && m.at - now > 3 * 3600 && higashiStabledAt(g, "大阪").length < HIGASHI_STABLE_MAX["大阪"]) { higashiStable(this, m); return; }
            }
            // 放出まで (車両所が満線なら久宝寺まで) が見合わせなら、大阪で待つ
            if (higashiSuspendedTo(g, "Higashi_Up", "新大阪", higashiHanatenDepotRoom(g) ? "放出" : "久宝寺")) { this.timer = 60; return; }
            higashiToNara(this, "受け持つ列車が無い");
            return;
        }

        if (st === "久宝寺") {
            if (this.dir === -1) {
                // 大和路線から来て久宝寺で止まった (運転整理) … 次の枠へ。無ければ奈良へは戻れないので大阪方へ回送
                const s = sp.higashiNextSlot("久宝寺", false, 60, 2700);
                if (s && this.nextAction !== "depot") { higashiTakeSlot(this, s); return; }
                const old = this.trainNo;
                higashiNewNo(this, higashiDeadNo(g, -1));
                this.type = "回送"; this.dest = "大阪"; this.nextAction = "turnback"; this.startName = "久宝寺";
                higashiReady(this, 120);
                g.ui.updateBanner(`【おおさか東線】${old} は久宝寺から ${this.trainNo} (回送) として大阪へ向かいます。`, "banner-blue");
                return;
            }
            // 2番に着いた … 受け持つ枠を決めてから、八尾方の引上線を通って 3番へ
            let s = this.higashiClaim && !this.higashiClaim.done && this.higashiClaim.train === this ? this.higashiClaim : null;
            if (!s && this.nextAction !== "depot") {
                s = sp.higashiNextSlot("久宝寺", false, 360, 2700);
                if (s) { s.train = this; this.higashiClaim = s; this.higashiSlot = s; this.higashiPullAt = now + 240; }
            }
            if (!s) { this.higashiClaim = null; this.higashiSlot = null; higashiToNara(this, "受け持つ列車が無い"); return; }
            // (時計が戻ったとき (検査で時刻を付け直したとき) に何時間も待たない)
            if (now < (this.higashiPullAt || 0) && this.higashiPullAt - now <= 600) { this.timer = Math.max(15, this.higashiPullAt - now); return; }
            /* ★2026-12 総点検: 3番 (下り副本線) は、大和路線から来る直通快速 (大阪行き) がおおさか東線へ入る唯一の番線
                 (配線略図 939・953。八尾方の下り本線 → 3番 の片渡りだけ)。枠の 40分前から 3番をふさぐと、
                 直通快速が八尾方で止まり、後ろの大和路線の下りが 20分以上動けなくなった (種 20260922 の 8:50)。
                 実物は引上線で待つので、3番へ据え付けるのは枠の 5分前から (それまでは 2番で待つ) */
            /* ★2026-12 (利用者の指摘「久宝寺の手前で大渋滞」): 枠の5分前まで 2番で待たせると 2番がふさがり、後ろのおおさか東線の列車が
                 久宝寺に入れずに詰まっていた。また、引上線 (SIDINGS["久宝寺"]) へはおおさか東線の線路の端の先なので入れず、2番に居座っていた。
                 2番に着いたらすぐ 3番へ移る (直通快速 (大阪行き) が八尾方から 3番へ近づいているときだけ待つ) */
            if (higashiRapidApproachingKyuhoji(g) || higashiDeadApproachingKyuhoji(this)) { this.timer = 30; return; }
            if (!higashiPulloutKyuhoji(this)) {
                this.timer = 30;
                // 3番が空かないまま枠の時刻を過ぎた … 枠を手放して奈良へ
                if (now > s.at + 600) { s.train = null; this.higashiClaim = null; this.higashiSlot = null; higashiToNara(this, "3番が空かない"); }
                return;
            }
            this.higashiClaim = null;
            higashiTakeSlot(this, s);
            return;
        }

        if (st === "放出") {
            // 放出止まり … 朝まで夜を明かす (翌朝の放出始発)。番線はそのまま (大阪方面の向き)
            if (this.dir === 1 && !higashiFlipShared(this)) { this.timer = 30; return; }
            const m = sp.higashiNextSlot("放出", false, 600);
            const night = (h >= 22.0 || h < 5.0);
            /* 放出の 2・3番は通る列車も使う。2本目が夜を明かすのは、通る列車がもう無いときだけ
               (2本で両方の番線をふさぐと、あとの列車が放出を通れない) */
            const here = higashiStabledAt(g, "放出").length;
            const passing = g.trains.some(o => o !== this && o.state !== "finished" && higashiOnLine(o) &&
                                               !o.higashiStable && ["普通", "快速", "回送"].indexOf(o.type) >= 0);
            /* 翌朝の放出始発がある夜は、電留線に空きがあれば入区する (編成は放出の在庫。朝の始発はそこから引く) */
            if (m && night && higashiHanatenDepotRoom(g)) {
                const old = this.trainNo;
                this.higashiHanatenDepot = true;
                g.ops.stats.higashiHanatenDepot = (g.ops.stats.higashiHanatenDepot || 0) + 1;
                g.ui.updateBanner(`【おおさか東線】${old} は放出で運用を終え、放出の電留線に入って夜を明かします。`, "banner-blue");
                this.enterDepot("放出");
                return;
            }
            if (m && night && here < HIGASHI_STABLE_MAX["放出"] && (here === 0 || !passing)) {
                /* おおさか東線の列車は 2番 (久宝寺方面)・3番 (大阪方面) にしか着けないので、夜を明かす編成は渡り線で
                   1番 (学研都市線の上り。実物も放出止まりの1本が1番で夜を明かす) へ移す。1番が埋まっていれば 2番 */
                const b = g.trackMgr.blocks[this.trackId][this.currBlockIndex];
                for (const lb of ["2", "1"]) {   // 2 学研都市線の上り (木津方面)・1 おおさか東線 久宝寺方面 (2026-12 番号を実物どおりに)
                    const l = higashiLane("放出", this.trackId, lb);
                    if (!b || l < 0 || b.lanes[l] !== null) continue;
                    freeOwnLane(b.lanes, this); b.lanes[l] = this; this.lane = l;
                    break;
                }
                higashiStable(this, m); return;
            }
            // 夜を明かせない … 向きを変えて久宝寺から奈良へ
            if (!higashiFlipShared(this)) { this.timer = 30; return; }
            higashiToNara(this, "放出で夜を明かせない");
            return;
        }

        // 新大阪 (運転整理で打ち切ったとき) … 2番で向きを変える。大阪方面へ着いたら大阪へ、久宝寺方面なら奈良へ
        if (!higashiFlipShared(this)) { this.timer = 30; return; }
        if (this.dir === 1) { higashiToNara(this, "新大阪で打ち切り"); return; }
        const old = this.trainNo;
        higashiNewNo(this, higashiDeadNo(g, -1));
        this.type = "回送"; this.dest = "大阪"; this.nextAction = "turnback"; this.startName = "新大阪";
        higashiReady(this, 120);
        g.ui.updateBanner(`【おおさか東線】${old} は新大阪で向きを変え、${this.trainNo} (回送) として大阪へ向かいます。`, "banner-blue");
    };
})();

/* ------------------------------------------------------------------ 途中の駅で打ち切ったあと (利用者の指摘 2026-12-26)

   ・放出で打ち切った列車は、放出の電留線に空きがあれば入区する (平城山まで回送しない)。
     見合わせで折り返し運転をしているときは、来た方へ営業列車として折り返す
   ・新大阪で打ち切った列車は、来た方 (大阪) へ折り返す。向きを変えられずに居座らない
   ・久宝寺からおおさか東線へ入れない (見合わせ) 上りは、奈良支所へ帰す */
/** 駅 a から駅 b までのあいだに見合わせがあるか */
function higashiSuspendedTo(g, trackId, a, b) {
    const x = higashiBlock(g, trackId, a), y = higashiBlock(g, trackId, b);
    if (!x || !y) return false;
    for (let i = Math.min(x.index, y.index); i <= Math.max(x.index, y.index); i++) if (g.trackMgr.isSuspended(trackId, i)) return true;
    return false;
}
/** 向きを変える。いまの番線から出られなければ、その駅の空いている番線へ移る (渡り線)。5分たっても空かなければその番線のまま */
function higashiFlipAny(t) {
    if (higashiFlipShared(t)) { t.higashiFlipWait = null; return true; }
    const g = t.game, b = (g.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex], st = higashiHere(t), to = lineTrackId(t.trackId, -t.dir);
    const nb = b && higashiBlock(g, to, st);
    if (!nb) return false;
    const allowed = stationRouteLanes(st, to, "depart") || nb.lanes.map((x, i) => i);
    let lane = allowed.find(l => nb.lanes[l] === null);
    t.higashiFlipWait = t.higashiFlipWait || g.currentTime;
    if (lane === undefined && nb.lanes === b.lanes && g.currentTime - t.higashiFlipWait >= 300) lane = b.lanes.indexOf(t);
    if (lane === undefined || lane < 0) return false;
    freeOwnLane(b.lanes, t);
    t.trackId = to; t.dir = -t.dir; t.currBlockIndex = nb.index; t.lane = lane; nb.lanes[lane] = t;
    t.turnbackTrack = null; t.higashiFlipWait = null;
    return true;
}
/** その駅から、いまの向きの営業列車 (普通) として折り返す */
function higashiTurnService(t, st, dest) {
    const g = t.game, sp = g.spawner, old = t.trainNo;
    const no = sp.generateTrainNumber("普通", t.dir, st, t.trackId, dest);
    higashiNewNo(t, no);
    t.type = "普通"; t.dest = dest; t.startName = st; t.nextAction = "turnback";
    t.higashiRapid = false; t.higashiSlot = null; t.higashiClaim = null; t.shortTurnAt = null; t.shortTurnPrev = null; t.capThinned = null;
    higashiReady(t, 180);
    g.ops.stats.higashiMidTurn = (g.ops.stats.higashiMidTurn || 0) + 1;
    g.ui.updateBanner(`【おおさか東線】${old} は${st}で折り返し、${no} (${dest}行き) として運転します。`, "banner-blue");
}
function higashiKyuhojiToNara(t) {
    const g = t.game, yb = stationBlockOn(g, "Yamatoji_Up", "久宝寺"), b = (g.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
    if (!yb || !b) return false;
    const allowed = stationRouteLanes("久宝寺", "Yamatoji_Up", "depart") || yb.lanes.map((x, i) => i);
    let lane = allowed.indexOf(b.lanes.indexOf(t)) >= 0 && yb.lanes === b.lanes ? b.lanes.indexOf(t) : allowed.find(l => yb.lanes[l] === null);
    if (lane === undefined || lane < 0) return false;
    freeOwnLane(b.lanes, t);
    t.trackId = "Yamatoji_Up"; t.dir = 1; t.currBlockIndex = yb.index; t.lane = lane; yb.lanes[lane] = t; t.turnbackTrack = null;
    t.higashiFeed = null;
    higashiToNara(t, "おおさか東線の見合わせ");
    return true;
}
function higashiMidTurn(t, st) {
    const g = t.game, sc = g.strictCtl, h = (g.currentTime / 3600) % 24;
    const trouble = !!(sc && sc.active("higashi")), eight = (t.vehicles || []).reduce((n, v) => n + (v.cars || 0), 0) !== 6;
    if (st === "久宝寺") {
        if (t.dir !== -1 || !higashiSuspendedTo(g, "Higashi_Down", "久宝寺", "放出")) return false;
        if (!higashiKyuhojiToNara(t)) t.timer = 30;
        return true;
    }
    const back = t.dir === 1 ? "大阪" : "久宝寺", backTrack = t.dir === 1 ? "Higashi_Down" : "Higashi_Up";
    const backOk = !higashiSuspendedTo(g, backTrack, st, back === "大阪" ? "新大阪" : back);
    if (st === "放出") {
        if ((h >= 22.0 || h < 5.0) && !trouble) return false;          // 夜を明かす手順 (下) に任せる
        const depot = !eight && higashiHanatenDepotRoom(g);
        const over = capOverLimit(g, t.trackId, st) || t.nextAction === "depot" || t.type === "回送";
        if (depot && (!trouble || over || !backOk)) {
            const old = t.trainNo;
            t.higashiSlot = null; t.higashiClaim = null; t.shortTurnAt = null; t.higashiHanatenDepot = true;
            g.ops.stats.higashiHanatenDepot = (g.ops.stats.higashiHanatenDepot || 0) + 1;
            g.ui.updateBanner(`【おおさか東線】${old} は放出で運転を打ち切り、放出の電留線に入区します。`, "banner-blue");
            t.enterDepot("放出");
            return true;
        }
        if (!backOk || eight) return false;
        if (!higashiFlipAny(t)) { t.timer = 30; return true; }
        higashiTurnService(t, st, back);
        return true;
    }
    // 新大阪
    if (!backOk) { t.timer = 60; return true; }
    if (!higashiFlipAny(t)) { t.timer = 30; return true; }
    if (eight || t.type === "回送") {
        if (t.dir === 1) { higashiToNara(t, "新大阪で打ち切り"); return true; }
        const old = t.trainNo;
        higashiNewNo(t, higashiDeadNo(g, -1));
        t.type = "回送"; t.dest = "大阪"; t.nextAction = "turnback"; t.startName = "新大阪"; t.higashiRapid = false; t.shortTurnAt = null;
        higashiReady(t, 120);
        g.ui.updateBanner(`【おおさか東線】${old} は新大阪で向きを変え、${t.trainNo} (回送) として大阪へ向かいます。`, "banner-blue");
        return true;
    }
    higashiTurnService(t, st, back);
    return true;
}

/* おおさか東線の線路から、学研都市線の放出の電留線・本線の留置場へは入れない。入区の代わりに折り返しの処理へ回す */
(function () {
    const prev = Train.prototype.enterDepot;
    Train.prototype.enterDepot = function (stName) {
        if (stName === "放出" && this.higashiHanatenDepot) { this.higashiHanatenDepot = false; return prev.call(this, stName); }
        if (higashiOwnsTurn(this, stName)) {
            this.nextAction = "depot";
            this.state = "turning_back";
            this.timer = 15;
            return;
        }
        return prev.call(this, stName);
    };
    const prevConv = Train.prototype.tryConvertDeadhead;
    Train.prototype.tryConvertDeadhead = function (stName) {
        if (higashiOwnsTurn(this, stName)) {
            this.nextAction = "depot";
            this.state = "turning_back";
            this.timer = 15;
            return true;
        }
        /* 奈良支所へ帰ったおおさか東線の編成 (回送・直通快速) が車両所に入れない (満線) ときは、
           折り返させずに運用を終える (編成は在庫へ)。以前は既定の処理で折り返して大阪へ向かい、
           大阪で再び奈良へ回送される行き来を夜じゅう繰り返して、久宝寺の 2番をふさいでいた */
        if ((this.higashi || HIGASHI_NOS.has(this.trainNo)) && !isHigashiTrack(this.trackId) &&
            (stName === higashiDepot() || stName === "奈良")) return false;
        return prevConv.call(this, stName);
    };
    /* 故障・運転整理で回送になった列車の向かう先。おおさか東線に車両所は無いので、
       久宝寺方へ向いていれば久宝寺 (そこから奈良へ)、大阪方へ向いていれば大阪 */
    const prevNear = OperationsManager.prototype.nearestDepotAhead;
    OperationsManager.prototype.nearestDepotAhead = function (train, hereName) {
        if (!train || !higashiOnLine(train)) return prevNear.call(this, train, hereName);
        const name = train.dir === 1 ? "久宝寺" : "大阪";
        const a = higashiIdx(hereName), b = higashiIdx(name);
        if (a === undefined || b === undefined) return prevNear.call(this, train, hereName);
        return { name: name, idx: b, dist: Math.abs(b - a), ahead: true };
    };
})();

/* 停車駅: おおさか東線の普通は各駅、直通快速は HIGASHI_RAPID_STOPS (大和路線の中も)。回送は停まらない */
(function () {
    const prev = Train.prototype.shouldStop;
    Train.prototype.shouldStop = function (st) {
        if (st && st.name && (higashiOnLine(this) || (this.higashiRapid && HIGASHI_NOS.has(this.trainNo) && /^Yamatoji_/.test(this.trackId)))) {
            if (this.serviceChange && this.serviceChange.at === st.name) return true;
            if (st.name.indexOf("通過") >= 0) return false;
            if (["回送", "貨物", "臨時", "留置"].indexOf(this.type) >= 0) return false;
            if ((this.higashiRapid && HIGASHI_NOS.has(this.trainNo)) || (this.type === "快速" && higashiOnLine(this))) return HIGASHI_RAPID_STOPS.indexOf(st.name) >= 0;
            if (this.type === "特急") return ["大阪", "新大阪"].indexOf(st.name) >= 0;
            if (higashiOnLine(this)) return true;
        }
        return prev.call(this, st);
    };
})();

(function () {
    const prev = Train.prototype.findFreeLane;
    Train.prototype.findFreeLane = function (block, toTrack) {
        /* おおさか東線から別の線区の線路へ移る所 (新大阪の梅田貨物線・久宝寺の大和路線) では、入る先の線路の進路で番線を選ぶ
           (いまの線路 (おおさか東線) の進路の表を、別の線路のブロックに当てはめない) */
        if (block && block.trackId && isHigashiTrack(this.trackId) && !isHigashiTrack(block.trackId)) {
            const save = this.trackId;
            this.trackId = block.trackId;
            try { return prev.call(this, block, toTrack); } finally { this.trackId = save; }
        }
        return prev.call(this, block, toTrack);
    };
    /* 枠どおりに出る列車は、発車の間隔の調整 (始発駅から続けて出さない・優等列車に譲る) を通さない (嵯峨野線と同じ) */
    const prevHold = Train.prototype.checkHold;
    Train.prototype.checkHold = function (isStarting) {
        if (isStarting && this.higashiSlot && higashiOnLine(this)) return prevHold.call(this, false);
        /* ★2026-12 総点検: 久宝寺の 3番 (下り副本線) に居る大和路線の下りは、後ろから来る直通快速 (大阪行き) を待避して待たない。
             直通快速がおおさか東線へ入れるのは 3番だけ (八尾方の下り本線 → 3番 の片渡り。配線略図 939・953) なので、
             3番で待つと直通快速も後ろの列車も動けなくなった (種 20260922 の 8:05〜8:24。1761K が 3番で 18分待ち)。 */
        if (this.trackId === "Yamatoji_Down" && !this.higashiRapid && platformLabelOf("久宝寺", this.trackId, this.lane) === "3" &&
            yjBlockName(this.game, this) === "久宝寺" && higashiRapidApproachingKyuhoji(this.game)) return false;
        return prevHold.call(this, isStarting);
    };
    /* おおさか東線の中に居る列車に、おおさか東線で着けない行先 (本線の駅など) が付いたら直す */
    const prevLogic = Train.prototype.checkLogicUpdates;
    Train.prototype.checkLogicUpdates = function () {
        prevLogic.call(this);
        if (this.state === "finished" || this.state === "in_depot" || !isHigashiTrack(this.trackId)) return;
        if (["特急", "貨物"].indexOf(this.type) >= 0 || this.higashiStable) return;
        if (!this.higashi && !HIGASHI_NOS.has(this.trainNo)) return;
        const blks = this.game.trackMgr.blocks;
        /* ★後ろの駅が行先のまま走らせない (環状線を一周すれば着けるので lineReachable は「着ける」と答えてしまい、
             久宝寺行きの上りがおおさか東線の中を走っていた。利用者の指摘 2026-12-26) */
        const di = higashiIdx(this.dest), hi = this.currBlockIndex / UNITS_PER_STATION;
        const behind = di !== undefined && this.dest !== "大阪" && (di - hi) * this.dir < 0;
        if (!behind && this.dest && lineReachable(blks, this.trackId, Math.round(hi), this.dest)) return;
        this.dest = (this.dir === 1) ? "久宝寺" : "大阪";
    };
})();

/* 行先の受け皿 (運転整理などで行先を選び直すとき)。おおさか東線の中は 久宝寺 / 大阪 */
(function () {
    const prevDest = Spawner.prototype.getDestination;
    Spawner.prototype.getDestination = function (type, dir, startName, trackId) {
        if (!isHigashiTrack(trackId)) return prevDest.call(this, type, dir, startName, trackId);
        return dir === 1 ? "久宝寺" : "大阪";
    };
    const prevFb = Spawner.prototype.fallbackTerminal;
    Spawner.prototype.fallbackTerminal = function (dir, startName, trackId) {
        if (!isHigashiTrack(trackId)) return prevFb.call(this, dir, startName, trackId);
        return dir === 1 ? "久宝寺" : "大阪";
    };
})();

/* ------------------------------------------------------------------ 列車を出す */
Spawner.prototype.checkHigashiSpawns = function (ct) {
    const g = this.game;
    if (!g.trackMgr.blocks["Higashi_Up"]) return;
    if (!higashiHasStock(g) && !HIGASHI_STUB_STOCK) return;     // 奈良支所の編成がまだ無い
    const day = Math.floor(ct / 86400);
    if (this.higashiDay !== day) {
        this.higashiDay = day;
        const base = day * 86400;
        const key = isWeekday() ? "weekday" : "holiday";
        // 直通快速 奈良発 大阪行き (奈良から出す)
        this.higashiRapidDown = HIGASHI_RAPID[key].down.map(([h, m, no]) =>
            ({ at: base + h * 3600 + m * 60 - HIGASHI_NARA_TO_KYUHOJI, name: no, done: false }));
    }
    if (!this.higashiDay1) { this.higashiDay1 = true; this.higashiPlaceInitial(ct); }
    this.higashiSlotStep(ct);
    for (const r of this.higashiRapidDown) {
        if (r.done || ct < r.at) continue;
        if (ct > r.at + 1800) { r.done = true; r.missed = true; continue; }
        if (ct < (r.nextTry || 0)) continue;
        r.nextTry = ct + 60;
        const vs = higashiTakeStock(g, "奈良", "快速", "Higashi_Down", "大阪", r.name);   // おおさか東線の規則 (8両) で選ぶ
        if (!vs) continue;
        const t = higashiPlace(g, { type: "快速", dir: -1, trackId: "Yamatoji_Down", st: "奈良", dest: "大阪", name: r.name,
                                    vehicles: vs, timer: 60 });
        if (!t) { g.fleet.release("奈良", vs); continue; }
        t.higashiRapid = true; t.ureshi = true;
        r.done = true;
        g.ui.updateBanner(`【おおさか東線】直通快速 ${r.name} (大阪行き) が奈良を発車します。`, "banner-blue");
    }
};

/** 枠の見張り: 受け持つ列車の発車・夜を明かした列車への列車番号の付与・受け持ちの無い枠の生成 */
Spawner.prototype.higashiSlotStep = function (ct) {
    const g = this.game;
    const day = Math.floor(ct / 86400);
    for (const d of [day - 1, day]) {
        const list = (this.higashiSlotDays && this.higashiSlotDays[d]) ? this.higashiSlotDays[d] : (d === day ? this.higashiSlotsOf(d) : null);
        if (!list) continue;
        for (const s of list) {
            if (s.done) continue;
            const t = higashiSlotHolder(s);
            if (t) {
                if (t.hasDeparted && higashiHere(t) !== s.st) {
                    s.done = true; s.departedAt = ct; s.late = Math.max(0, ct - s.at); t.higashiSlot = null;
                    continue;
                }
                if (t.higashiStable && ct >= s.at - 900) {
                    // 放出の 1番で夜を明かした編成は、渡り線で 3番 (または 2番) へ移ってから発車を待つ
                    if (s.st === "放出" && ["1", "3"].indexOf(higashiLabelOf(t)) < 0) {
                        const b = g.trackMgr.blocks[t.trackId][t.currBlockIndex];
                        const to = ["3", "1"].map(lb => higashiLane("放出", t.trackId, lb)).find(l => l >= 0 && b.lanes[l] === null);
                        if (to === undefined) continue;
                        freeOwnLane(b.lanes, t); b.lanes[to] = t; t.lane = to;
                    }
                    higashiTakeSlot(t, s);
                }
                continue;
            }
            if (ct > s.at + 1800) { s.done = true; s.missed = true; continue; }
            /* 送り込みは100分前 (奈良→大阪は 普通のあとを続いて走るので 60〜70分かかる) */
            if (s.rapid && !s.feed && ct >= s.at - 6000 && ct < s.at - 1800) {
                // 直通快速 (大阪発 奈良行き) … 奈良から送り込みの回送 (大和路線 → 久宝寺 → おおさか東線 → 大阪)
                s.nextTry = Math.max(s.nextTry, ct + 120);
                const no = higashiDeadNo(g, -1);
                const dep = higashiDepot() || "奈良";
                const vs = higashiTakeStock(g, dep, "快速", "Yamatoji_Down", "大阪", no);
                if (vs) {
                    const f = higashiPlace(g, { type: "回送", dir: -1, trackId: "Yamatoji_Down", st: dep, dest: "大阪", name: no,
                                                vehicles: vs, timer: Math.max(60, s.at - 4800 - ct), nextAction: "turnback" });   // 80分前に出る
                    if (f) { f.higashiFeed = s; s.feed = no; }
                    else g.fleet.release(dep, vs);
                }
            }
            if (ct < s.nextTry) continue;
            if (ct >= s.at - 300) this.higashiSpawnSlot(s, ct);
        }
    }
};

/** 受け持つ列車の居ない枠の列車を、その駅で新しく出す */
Spawner.prototype.higashiSpawnSlot = function (s, ct) {
    const g = this.game;
    s.nextTry = ct + 60;
    /* 送り込みの回送が大阪の近く (新大阪〜JR野江・梅田貨物線) まで来ていれば待つ。
       まだ遠い (久宝寺の 3番が空かずに大和路線で待っているなど) ときは、待たずに大阪で編成を出し、
       送り込みの回送は大阪に着いてから奈良支所へ帰す (以前は待ち続けて、夕方の奈良行きが半分出なかった) */
    if (s.rapid && s.feed) {
        const f = g.trains.find(o => o.state !== "finished" && o.trainNo === s.feed && o.higashiFeed === s);
        const near = f && (/^UmedaN_/.test(f.trackId) || (f.trackId === "Higashi_Down" && f.currBlockIndex <= 52 * UNITS_PER_STATION));
        if (near && ct < s.at) return false;
        if (f) f.higashiFeed = null;
    }
    const trackId = s.st === "大阪" ? "UmedaN_Up" : "Higashi_Down";   // 大阪 (うめきた) は梅田貨物線の上
    // 見合わせ中・本数を減らしているあいだは、始発駅から新しく出さない (利用者の指摘 2026-12-26)
    if (g.strictCtl && (g.strictCtl.plans.some(p => p.group === "higashi" && p.stage !== "gate") || capOverLimit(g, "Higashi_Up", s.st))) {
        g.strictCtl.stats.veto++;
        s.done = true; s.cancelled = true;
        return false;
    }
    const vs = higashiTakeStock(g, s.st, s.type, trackId, s.dest, s.name);
    if (!vs) return false;
    const labels = s.st === "大阪" ? (s.rapid ? ["22", "23"] : ["23", "22"]) : s.st === "久宝寺" ? ["3"] : ["3", "2"];
    const t = higashiPlace(g, { type: s.type, dir: s.st === "大阪" ? 1 : -1, trackId: trackId, st: s.st, dest: s.dest, name: s.name,
                                vehicles: vs, labels: labels, timer: Math.max(60, s.at - ct) });
    if (!t) { g.fleet.release(s.st, vs); return false; }
    higashiTakeSlot(t, s);
    s.spawned = true;
    return true;
};

/** 起動の朝 (1日目の4時): 大阪 (うめきた) に1本・放出に2本、夜を明かした編成を置く */
Spawner.prototype.higashiPlaceInitial = function (ct) {
    const g = this.game;
    const h = (ct / 3600) % 24;
    if (h < 3.5 || h >= 4.5 || globalThis.__NO_STATION_STABLING || globalThis.__NO_DAY1_STABLING) return;
    const day = Math.floor(ct / 86400);
    const put = (st, trackId, labels, n) => {
        const slots = this.higashiSlotsOf(day).filter(s => s.st === st && !s.rapid && !s.done && !higashiSlotHolder(s));
        for (let k = 0; k < n && k < slots.length; k++) {
            const s = slots[k];
            const vs = higashiTakeStock(g, st, "普通", trackId, s.dest, "留置" + st + k);
            if (!vs) return;
            const t = higashiPlace(g, { type: "普通", dir: trackDirOfBranch(trackId), trackId: trackId, st: st, dest: s.dest,
                                        name: "留置" + st + k, vehicles: vs, labels: labels, timer: 600 });
            if (!t) { g.fleet.release(st, vs); return; }
            g.spawner.activeTrainNos.delete(t.trainNo);
            t.trainNo = "";
            higashiStable(t, s);
            g.ops.stats.stabledDay1 = (g.ops.stats.stabledDay1 || 0) + 1;
        }
    };
    put("大阪", "UmedaN_Up", ["22", "23"], HIGASHI_STABLE_MAX["大阪"]);
    put("放出", "Higashi_Down", ["3", "1"], HIGASHI_STABLE_MAX["放出"]);
};

(function () {
    const prev = Spawner.prototype.update;
    Spawner.prototype.update = function (currentTime) {
        const r = prev.call(this, currentTime);
        try { this.checkHigashiSpawns(currentTime); } catch (e) { console.error("おおさか東線の生成: " + e + " " + (e.stack || "")); }
        return r;
    };
})();

/* 奈良からの回送 (送り込み) と直通快速は、大和路線の上でも おおさか東線の印を持ったまま走る。
   行先の見張り (js/27-operations.js の fixUnreachableDest) は、久宝寺の直通 (LINE_JUNCTIONS) をたどって見るので
   そのままでよい。大和路線から来た列車は久宝寺で Higashi_Down に移る */

/* ★直通快速 (奈良支所の 221系 8両) は大和路線の上でも おおさか東線の規則で見る (2026-12 利用者の指摘「直通快速が久宝寺で
     おおさか東線へ入らず難波まで走る」)。大和路線の規則では 8両が運用違反になり奈良で、6両だと久宝寺で、
     行先を縮められて (fixIllegalStock) 大和路線を走り続けていた */
(function () {
    const prev = OperationsManager.prototype.fixIllegalStock;
    OperationsManager.prototype.fixIllegalStock = function (t) {
        if (t && t.higashiRapid && t.vehicles && t.vehicles.length &&
            t.vehicles.every(v => v.group === "NARA") && t.vehicles.reduce((n, v) => n + (v.cars || 0), 0) === 8) return false;
        return prev.apply(this, arguments);
    };
})();
