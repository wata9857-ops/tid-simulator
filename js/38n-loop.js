/* 大阪環状線 (loop_e・loop_w) と 桜島線 (JRゆめ咲線, sakurajima) の運転。

   ■ 線路と駅 (js/03-stations.js の LOOP_E_STATIONS_MAP・LOOP_W_STATIONS_MAP・SAKURAJIMA_STATIONS_MAP)
     輪を 福島〜寺田町 の2つの半分 (京橋方の段 loop_e・西九条方の段 loop_w) に折りたたんでいる。
       外回り (時計回り: 大阪→京橋→天王寺→西九条→大阪) … LoopE_Up → (寺田町) → LoopW_Down → (福島) → LoopE_Up
       内回り                                            … LoopW_Up → (寺田町) → LoopE_Down → (福島) → LoopW_Up
     大阪・京橋は京橋方の段、天王寺・西九条・新今宮・今宮は西九条方の段の途中の駅 (乗り換え駅は MERGED_STATIONS の1つの駅)。
     番線は配線略図 スクリーンショット(940)〜(943) (docs/data/loop-haisen.md) と各駅の「のりば」(docs/research/loop-sakurajima.md)。
       天王寺 11 (内回り) / 12・13 (中の1線) / 14 (外回り)・大阪 1 (内回り) / 2 (外回り)・京橋 3 (内回り) / 4 (外回り)、
       西九条 4 (内回り) / 2・3 (ゆめ咲線の中線) / 1 (外回り)、桜島 1・2 (行き止まり)
   ■ 運転の形 (平日の時刻表。大阪駅・天王寺駅の 大阪環状線 4枚。2026年10月3日改正。docs/data/loop-tt.md)
     この線区の担当は「普通」(環状運転・天王寺/京橋/大阪止まり・ゆめ咲線直通) と ゆめ咲線のシャトル。
     大和路快速・区間快速 (大和路線の担当)、関空快速・紀州路快速 (阪和線の担当) は、時刻表の表は読むが列車は出さない。
       天王寺の発車 … 時刻表のとおりの枠 (slot)。天王寺に着いた普通 (環状運転は一周して天王寺止まり) が次の枠を受け持つ
                      (天王寺で列車番号が変わる。実物と同じ)。受け持つ列車が居なければ天王寺で新しく出す
       大阪の発車   … 天王寺から来る列車で説明できない普通 (大阪始発・京橋始発・ゆめ咲線から来る列車) の枠。
                      内回りは京橋 (森ノ宮支所の出入口) から、外回りは大阪から出す。ゆめ咲線から大阪へ向かう列車が受け持つこともある
       ゆめ咲線     … 天王寺・大阪からの直通 (時刻表の「桜島」行き) と、西九条〜桜島のシャトル。
                      シャトルの本数は調査の本数 (日中 4本/時・朝夕 8〜10本/時) から直通の本数を引いたもの (時刻表が無いので割り切り)
     受け持つ枠が無い列車は、京橋 (森ノ宮支所) へ回送して運用を終える。夜は桜島で2本まで夜を明かす。 */

/* ------------------------------------------------------------------ 時刻表 (docs/data/loop-tt.md の書き起こしをそのまま) */
const LOOP_OSAKA_UCHI_TT = {
    4:  "57環",
    5:  "12環 22環 32環 37環 46環 57環",
    6:  "4関紀関・海 8環 16環 22区快加 26桜 30環 36環 43環 53環 57関紀◎関・和",
    7:  "1環 5環 9環 14環 22環 27環 31関紀関・和 34環 39環 43環 47環 51環 55環 59環",
    8:  "3関紀関・和 7環 11環 15環 18環 21桜 26環 29環 33環 36関紀関・和 40環 43桜 51関紀関・和 54環 58環",
    9:  "5関紀関・和 9桜 12環 15桜 19関紀関・和 22環 29桜 34環 38関紀関・和 42大快奈 46桜 49環 53関紀関・和 57Q大加",
    10: "0桜 4環 8関紀関・和 13Q大奈 19環 23関紀関・和 28Q大加 34環 38関紀関・和 43Q大奈 49環 53関紀関・和 58Q大奈",
    11: "4環 8関紀関・和 13Q大奈 19環 23関紀関・和 28Q大加 34環 38関紀関・和 43Q大奈 49環 53関紀関・和 58Q大奈",
    12: "4環 8関紀関・和 13Q大奈 19環 23関紀関・和 28Q大加 34環 38関紀関・和 43Q大奈 49環 53関紀関・和 58Q大奈",
    13: "4環 8関紀関・和 13Q大奈 19環 23関紀関・和 28Q大加 34環 38関紀関・和 43Q大奈 49環 53関紀関・和 58Q大奈",
    14: "4環 8関紀関・和 13Q大奈 19環 23関紀関・和 28Q大加 34環 38関紀関・和 43Q大奈 49環 53関紀関・和 58Q大加",
    15: "4環 8関紀関・和 13Q大奈 19環 23関紀関・和 28Q大加 34環 38関紀関・和 43Q大奈 49環 53関紀関・和 58Q大加",
    16: "4環 8関紀関・和 12Q大加 15桜 19環 23関紀関・和 27Q大加 30桜 34環 38関紀関・和 42Q大奈 45桜 49環 53関紀関・和 57Q大加 59桜",
    17: "4環 8関紀関・和 12区快奈 14桜 19環 23関紀関・和 27区快加 29桜 34環 38関紀関・和 42区快奈 44桜 49環 53関紀関・和 57区快・加・五 59桜",
    18: "4環 8関紀関・和 12区快奈 14桜 19環 23関紀関・和 27区快加 29桜 34環 38関紀関・和 42区快・奈・高 44桜 49環 53関紀関・和 57区快加 59桜",
    19: "4環 8関紀関・和 12区快・奈・五 14桜 19環 23関紀関・和 27区快加 29桜 34環 38関紀関・和 42Q区奈 44桜 49環 53関紀関・和 57Q区加 59桜",
    20: "4環 8関紀関・和 12Q区奈 19環 23関快関 27Q区加 34環 38関紀関・和 42Q区奈 47環 54快日 57Q区加",
    21: "4環 9関紀関・和 12Q区奈 19環 25関快関 31環 39関紀関・御 42Q区奈 50環 54快岸",
    22: "2環 9関快関 12Q区奈 20環 24関紀関・和 28区快・加・五 36環 43快日 48環 54環",
    23: "0快日 12環 22快日 28環 38快鳳 44天",
    0:  "2天"
};
const LOOP_OSAKA_SOTO_TT = {
    4:  "55環",
    5:  "13環 30環 40環 51環",
    6:  "0環 9環 18環 24環 29環 34環 41環 49天 55環",
    7:  "0天 5天 10環 16天 22環 27環 32環 36天 40Q区天 44環 48天 52Q区天 56環",
    8:  "0天 4天 8天 12天 16環 20環 24天 28天 31京 35天 38京 42天 45環 48京 51Q区天 54環 57天",
    9:  "1京 5天 11環 16天 19京 22天 26京 30天 33環 36京 40Q大天 44天 47環 50京 54Q大天 57京",
    10: "1天 4環 6京 10Q大天 16天 19環 25Q大天 29天 34環 39Q大天 44天 49環 54Q大天 59天",
    11: "4環 9Q大天 14天 19環 24Q大天 29天 34環 39Q大天 44天 49環 54Q大天 59天",
    12: "4環 9Q大天 14天 19環 24Q大天 29天 34環 39Q大天 44天 49環 54Q大天 59天",
    13: "4環 9Q大天 14天 19環 24Q大天 29天 34環 39Q大天 44天 49環 54Q大天 59天",
    14: "4環 9Q大天 14天 19環 24Q大天 29天 34環 39Q大天 44天 49環 54Q大天 59天",
    15: "4環 9Q大天 14天 19環 24Q大天 29天 34環 39Q大天 44天 49環 54Q大天 59天",
    16: "4環 9Q大天 14天 19環 24Q大天 29天 34環 37京 41Q大天 45天 49環 52京 56Q大天",
    17: "0天 3環 7天 11Q区天 15天 18環 22天 26Q区天 30天 33環 37天 41Q区天 45天 48環 52天 56Q区天",
    18: "0天 3環 7天 11Q区天 15天 18環 22天 26Q区天 30天 33環 37天 41Q区天 45天 48環 52天 56天",
    19: "0天 3環 7天 11Q区天 15天 19環 22環 26Q区天 30天 33環 37環 41Q区天 45天 49環 52京 56Q区天",
    20: "0天 4環 7京 11環 16天 21環 26天 30天 34京 37環 41環 46天 51環 56Q区天",
    21: "1天 6環 13環 21環 26京 30天 36環 43天 50環 57環",
    22: "1天 7環 13環 20環 27環 31京 35環 42環 47京 51天 57環",
    23: "2京 6環 13環 23環 33環 37京 42京 50天 54京",
    0:  "3天 9京 16京"
};
const LOOP_TENNOJI_UCHI_TT = {
    4:  "49環",
    5:  "9環 21環 34環 44環 52環 59環",
    6:  "7環 13環 20環 29環 36環 41環 46環 51環 57環",
    7:  "4環 9環 14環 19環 23環 27環 31環 35環 39環 43環 47環 51環 55環 58桜",
    8:  "2環 5環 9環 12環 15環 19桜 23大 26環 30環 33環 37大 40環 44桜 48環 52桜 55環 59環",
    9:  "4桜 10環 14環 18環 22桜 26環 32Q大環 37桜 41環 44環 50Q大環 55環",
    10: "0環 5Q大環 10環 15環 20Q大環 25環 30環 35Q大環 40環 45環 50Q大環 55環",
    11: "0環 5Q大環 10環 15環 20Q大環 25環 30環 35Q大環 40環 45環 50Q大環 55環",
    12: "0環 5Q大環 10環 15環 20Q大環 25環 30環 35Q大環 40環 45環 50Q大環 55環",
    13: "0環 5Q大環 10環 15環 20Q大環 25環 30環 35Q大環 40環 45環 50Q大環 55環",
    14: "0環 5Q大環 10環 15環 20Q大環 25環 30環 35Q大環 40環 45環 50Q大環 55環",
    15: "0環 5Q大環 10環 15環 20Q大環 25環 30環 35Q大環 40環 44環 48Q大環 54環 59環",
    16: "3Q大環 9環 14環 18Q大環 24環 29環 33Q大環 39環 44環 48環 54環 59環",
    17: "3環 9環 14環 18環 24環 29環 33環 39環 44環 48環 52桜 55環 59環",
    18: "3環 7桜 10環 14環 18環 22桜 25環 29環 33環 37桜 40環 44環 48環 52桜 55環 59環",
    19: "3環 7桜 10環 14環 18Q区環 22桜 25環 29環 33Q区環 37桜 41環 47Q区環 52大 56環",
    20: "0環 4Q区環 9環 14環 19Q区環 24環 29環 34Q区環 39環 44環 49Q区環 54環",
    21: "0環 7環 14環 19Q区環 25環 31環 39環 44環 49Q区環 53環",
    22: "0環 5環 13環 23環 31環 37環 49環",
    23: "1環 10大 18環 26大 35環 48大"
};
const LOOP_TENNOJI_SOTO_TT = {
    4:  "52環",
    5:  "9環 19環 29環 36環 46環 54環",
    6:  "4環 11環 19環 26環 33環 38環 42環 48環 54環 59環",
    7:  "5環 10環 14環 18Q区環 21環 26環 30Q区環 34環 38環 42環 46環 50環 52環 57環",
    8:  "2環 6環 9環 14京 17環 21環 26京 30Q区環 34環 38京 41環 49環 56関紀環",
    9:  "0環 7大快京 10環 12関紀環 22Q大環 25京 26関紀環 37Q大環 40環 41関紀環 52Q大環 56関紀環 57環",
    10: "7Q大環 11関紀環 12環 22Q大環 26関紀環 28環 37Q大環 41関紀環 43環 52Q大環 56関紀環 57環",
    11: "7Q大環 11関紀環 12環 22Q大環 26関紀環 27環 37Q大環 41関紀環 42環 52Q大環 56関紀環 57環",
    12: "7Q大環 11関紀環 12環 22Q大環 26関紀環 27環 37Q大環 41関紀環 42環 52Q大環 56関紀環 57環",
    13: "7Q大環 11関紀環 12環 22Q大環 26関紀環 27環 37Q大環 41関紀環 42環 52Q大環 56関紀環 57環",
    14: "7Q大環 11関紀環 12環 22Q大環 26関紀環 27環 37Q大環 41関紀環 42環 52Q大環 56関紀環 57環",
    15: "7Q大環 11関紀環 12環 22Q大環 26関紀環 27環 37Q大環 41関紀環 42環 52Q大環 56関紀環 57環",
    16: "7Q大環 11関紀環 12環 22Q大環 26関紀環 27環 37Q大環 41関紀環 42環 47Q区環 56関紀環 57環",
    17: "2Q区環 11関紀環 12環 17Q区環 26関紀環 27環 32Q区環 41関紀環 42環 47Q区環 56関紀環 57環",
    18: "2Q区環 11関紀環 12環 17Q区環 26関紀環 27環 32環 41関紀環 42環 47Q区環 56関紀環 57環",
    19: "2Q区環 11関紀環 12環 17Q区環 26関紀環 27環 32Q区環 41関紀環 42環 46環 56関紀環 57環",
    20: "2環 8環 11関紀環 16環 26関紀環 27環 32Q区環 40環 41関紀環 50環",
    21: "1環 5京 10環 11関紀環 20環 29環 41環 42関紀環 51環 59環",
    22: "12関紀京 14環 22環 28関紀京 31環 37環 42関快京 44環 52環",
    23: "1環 11環 18関紀京 22京 29環 37環 47京 58関紀京 58大"
};
/* 種別の記号 (最長一致。docs/data/loop-tt.md の「書式」)。無印は普通 */
const LOOP_TT_KINDS = ["関紀◎", "関紀", "関快", "大快", "Q大", "区快・", "区快", "Q区", "快"];
const LOOP_TT_DEST = { "環": "環状", "桜": "桜島", "天": "天王寺", "京": "京橋", "大": "大阪" };

/** 時刻表を [{ min (0時からの分。0〜3時は 24時台として数える), kind ("" = 普通), code (行先の記号) }] にする */
function loopParseTT(tt) {
    const out = [];
    Object.keys(tt).map(Number).forEach(h => {
        tt[h].split(/\s+/).forEach(tok => {
            const m = /^(\d+)(.*)$/.exec(tok);
            if (!m) return;
            let rest = m[2], kind = "";
            for (const k of LOOP_TT_KINDS) if (rest.indexOf(k) === 0) { kind = k; rest = rest.slice(k.length); break; }
            out.push({ min: (h < 4 ? h + 24 : h) * 60 + Number(m[1]), kind: kind, code: rest });
        });
    });
    return out.sort((a, b) => a.min - b.min);
}

/* 天王寺 → 大阪 の所要 (時刻表から: 内回り 京橋経由 約23分・外回り 西九条経由 約21分)。
   大阪の発車をこの差で天王寺の発車と突き合わせ、合わないもの (大阪・京橋の始発、ゆめ咲線からの列車) を大阪の枠にする */
const LOOP_TN_TO_OSAKA = { uchi: 23, soto: 21 };
const LOOP_MATCH_TOL = 3;
/* ゆめ咲線 (西九条発 桜島行き) の1時間あたりの本数の目安。調査 (docs/research/loop-sakurajima.md §3) の
   日中 4本 (シャトル)・朝ラッシュ 約6分間隔・夕方 8本 (うち直通 4本)。時刻表の資料が無いので割り切り */
const YUME_PER_HOUR = { 5: 3, 6: 4, 7: 9, 8: 10, 9: 8, 10: 4, 11: 4, 12: 4, 13: 4, 14: 4, 15: 4,
                        16: 8, 17: 8, 18: 8, 19: 8, 20: 4, 21: 4, 22: 4, 23: 3 };
/* 西九条 → 大阪 (外回り) と 大阪 → 西九条 (内回り)・桜島 → 西九条 の所要の目安 (分) */
const YUME_SAKURAJIMA_TO_OSAKA = 14;
const LOOP_OSAKA_TO_NISHIKUJO = 3;
/* 京橋 → 大阪 (内回り) の所要 (分)。大阪始発の内回りの枠は京橋 (森ノ宮支所の出入口) から出す */
const LOOP_KYOBASHI_TO_OSAKA = 7;

/** 1日ぶんの枠の元 (時刻表から1回だけ作る) */
function loopSlotPlan() {
    if (loopSlotPlan.cache) return loopSlotPlan.cache;
    const tu = loopParseTT(LOOP_TENNOJI_UCHI_TT), ts = loopParseTT(LOOP_TENNOJI_SOTO_TT);
    const ou = loopParseTT(LOOP_OSAKA_UCHI_TT), os = loopParseTT(LOOP_OSAKA_SOTO_TT);
    const plan = [];
    const destOf = (code) => (code === "環") ? "天王寺" : (LOOP_TT_DEST[code] || "天王寺");
    // 天王寺の発車 (普通だけ)
    tu.filter(e => e.kind === "").forEach(e => plan.push({ min: e.min, at: "天王寺", ring: "uchi", track: "LoopW_Up",
        code: e.code, dest: destOf(e.code), kind: e.code === "桜" ? "yume" : (e.code === "環" ? "loop" : "short") }));
    ts.filter(e => e.kind === "").forEach(e => plan.push({ min: e.min, at: "天王寺", ring: "soto", track: "LoopW_Down",
        code: e.code, dest: destOf(e.code), kind: e.code === "環" ? "loop" : "short" }));
    // 大阪の発車のうち、天王寺から来る普通で説明できないもの
    const matched = (list, min, off) => list.some(x => x.kind === "" && Math.abs(x.min + off - min) <= LOOP_MATCH_TOL);
    ou.filter(e => e.kind === "" && !matched(tu, e.min, LOOP_TN_TO_OSAKA.uchi)).forEach(e => plan.push({
        min: e.min, at: "大阪", ring: "uchi", track: "LoopE_Down", code: e.code, dest: destOf(e.code),
        kind: e.code === "桜" ? "yume" : "loop" }));
    os.filter(e => e.kind === "" && !matched(ts, e.min, LOOP_TN_TO_OSAKA.soto)).forEach(e => plan.push({
        min: e.min, at: "大阪", ring: "soto", track: "LoopE_Up", code: e.code, dest: destOf(e.code),
        kind: e.code === "京" ? "short" : "loop" }));
    // ゆめ咲線のシャトル (西九条発)。1時間の目安から、その時間に西九条を通る直通 (大阪の内回りの「桜島」行き) を引いた本数
    const through = ou.filter(e => e.kind === "" && e.code === "桜").map(e => e.min + LOOP_OSAKA_TO_NISHIKUJO);
    Object.keys(YUME_PER_HOUR).map(Number).forEach(h => {
        const inHour = through.filter(m => m >= h * 60 && m < h * 60 + 60);
        const n = Math.max(0, YUME_PER_HOUR[h] - inHour.length);
        if (!n) return;
        const step = 60 / n;
        for (let k = 0; k < n; k++) {
            let m = Math.round(h * 60 + 5 + k * step);
            // 直通と2分以内に重なるときはずらす (中線は1線)
            if (inHour.some(x => Math.abs(x - m) < 3)) m += 3;
            plan.push({ min: m, at: "西九条", ring: "yume", track: "Sakurajima_Up", code: "桜", dest: "桜島", kind: "shuttle" });
        }
    });
    plan.sort((a, b) => a.min - b.min);
    return (loopSlotPlan.cache = plan);
}

/* ------------------------------------------------------------------ 線区・駅の小道具 */
function isLoopTrack(trackId) { return /^(LoopE|LoopW)_/.test(trackId || ""); }
function isYumeTrack(trackId) { return /^Sakurajima_/.test(trackId || ""); }
/** この線区の担当の列車か (時刻表の枠・シャトル・直通・回送) */
function loopOwned(t) { return !!t && !!t.loopSvc; }
/** 森ノ宮支所 (吹田総合車両所森ノ宮支所) の留置場の名前。編成の担当が作るまでは null */
function loopDepotName() {
    for (const k of ["森ノ宮", "森ノ宮支所", "大阪城公園", "京橋 環状線"]) if (typeof DEPOTS !== "undefined" && DEPOTS[k]) return k;
    return null;
}
/** いま駅に居るなら、その駅のブロックと駅名 */
function loopHere(t) {
    const blks = t.game.trackMgr.blocks[t.trackId];
    const b = blks && blks[t.currBlockIndex];
    if (!b || !isRealStationBlock(b)) return null;
    return { block: b, name: blockStationName(b) };
}
/** 同じ駅の、番線を共有する別の線路のブロックへ移る (番線はそのまま。向きは線路の向き)。移れたら true */
function loopSwitchTrack(t, newTrack) {
    if (t.trackId === newTrack) return true;
    const blks = t.game.trackMgr.blocks;
    const cur = blks[t.trackId] && blks[t.trackId][t.currBlockIndex];
    const nb = cur && (blks[newTrack] || []).find(b => b.stationIdx === cur.stationIdx && b.x !== -1000);
    if (!nb || nb.lanes !== cur.lanes || nb.lanes.indexOf(t) < 0) return false;
    t.trackId = newTrack;
    t.currBlockIndex = nb.index;
    t.dir = trackDirOf(newTrack);
    t.turnbackTrack = null;
    return true;
}
/** その駅のその線路のブロック */
function loopStationBlock(g, trackId, idx) {
    return (g.trackMgr.blocks[trackId] || []).find(b => b.stationIdx === idx && b.x !== -1000) || null;
}
/** 環状線・ゆめ咲線の駅のインデックス (位置を直に書かない。配置が変わっても駅名から引く) */
function loopIdx(name) {
    for (const k of ["loop_e", "loop_w", "sakurajima"]) {
        const i = lineStationIdx(k, name);
        if (i !== undefined) return i;
    }
    return STATION_MAP[name];
}

/* ------------------------------------------------------------------ 列車番号
   (docs/research/loop-sakurajima.md §3.4: 内回りが奇数。環状運転を続ける列車は 1000番台、途中駅止まりは 2000番台。
    ゆめ咲線直通は末尾 E (2300〜2500番台)、シャトルは 600・700番台) */
Spawner.prototype.loopTrainNo = function (slot) {
    const sp = this;
    sp.loopNoSeq = sp.loopNoSeq || {};
    const odd = slot.ring !== "soto";
    let base, suffix = "";
    if (slot.kind === "shuttle") { base = 601; }
    else if (slot.kind === "yume") { base = 2301; suffix = "E"; }
    else if (slot.kind === "short" || slot.dest !== "天王寺") { base = odd ? 2001 : 2000; }
    else { base = odd ? 1001 : 1000; }
    const key = base + suffix;
    for (let k = 0; k < 400; k++) {
        const n = (sp.loopNoSeq[key] = (sp.loopNoSeq[key] === undefined ? 0 : sp.loopNoSeq[key] + 2));
        const no = String(base + (n % 398)) + suffix;
        if (!sp.activeTrainNos.has(no)) { sp.activeTrainNos.add(no); return no; }
    }
    return sp.generateTrainNumber("普通", odd ? -1 : 1, slot.at, slot.track, slot.dest);
};
/** ゆめ咲線から大阪方へ向かう列車 (直通の戻り・シャトルの上り) の番号 */
Spawner.prototype.loopYumeUpNo = function (through) {
    const sp = this;
    sp.loopNoSeq = sp.loopNoSeq || {};
    const base = through ? 2400 : 700, suffix = through ? "E" : "", key = "up" + base;
    for (let k = 0; k < 400; k++) {
        const n = (sp.loopNoSeq[key] = (sp.loopNoSeq[key] === undefined ? 0 : sp.loopNoSeq[key] + 2));
        const no = String(base + (n % 198)) + suffix;
        if (!sp.activeTrainNos.has(no)) { sp.activeTrainNos.add(no); return no; }
    }
    return sp.generateTrainNumber("普通", 1, "桜島", "Sakurajima_Down", "西九条");
};

/* ------------------------------------------------------------------ 枠 (slot)

   1日ぶんの枠を日ごとに作る。枠 = { at (秒), station (天王寺/大阪/西九条), ring, track, dest, kind, train, done } */
Spawner.prototype.loopSlotsOf = function (day) {
    this.loopSlotDays = this.loopSlotDays || {};
    if (this.loopSlotDays[day]) return this.loopSlotDays[day];
    for (const k in this.loopSlotDays) if (Number(k) < day - 1) delete this.loopSlotDays[k];
    const list = loopSlotPlan().map(p => ({ at: day * 86400 + p.min * 60, station: p.at, ring: p.ring, track: p.track,
        code: p.code, dest: p.dest, kind: p.kind, train: null, done: false, nextTry: 0 }));
    return (this.loopSlotDays[day] = list);
};
/** 枠を受け持っている列車 (外れていれば null) */
function loopSlotHolder(s) {
    const t = s.train;
    return (t && t.state !== "finished" && t.loopSlot === s) ? t : null;
}
/** その駅の、受け持てる次の空いた枠。rings … 受け持てる回り ("uchi"/"soto"/"yume")。lead は今から何秒後か */
Spawner.prototype.loopNextSlot = function (station, rings, minLead, maxLead) {
    const now = this.game.currentTime;
    const day = Math.floor(now / 86400);
    let best = null;
    for (const d of [day - 1, day, day + 1]) {
        // 前の日の枠は、もう作ってあるときだけ見る (起動の前の日の枠を作らない)
        const list = (d < day) ? (this.loopSlotDays && this.loopSlotDays[d]) : this.loopSlotsOf(d);
        if (!list) continue;
        for (const s of list) {
            if (s.station !== station || s.done || loopSlotHolder(s) || rings.indexOf(s.ring) < 0) continue;
            const lead = s.at - now;
            if (lead < minLead || lead > maxLead) continue;
            if (!best || s.at < best.at) best = s;
        }
    }
    return best;
};

/** 駅に居る列車に、枠の列車番号・行先を付けて発車を待たせる (向きは枠の線路) */
function loopTakeSlot(t, s, lead) {
    const g = t.game, sp = g.spawner;
    if (!loopSwitchTrack(t, s.track)) return false;
    sp.activeTrainNos.delete(t.trainNo);
    t.type = "普通";
    t.dest = s.dest;
    t.trainNo = sp.loopTrainNo(s);
    t.dutyName = t.trainNo;
    t.startName = s.station;
    t.nextAction = "turnback";
    t.loopSvc = true;
    t.loopSlot = s; s.train = t;
    t.loopStable = false; t.loopFeeder = false;
    t.serviceChange = null;
    t.state = "waiting_start";
    t.timer = Math.max(lead === undefined ? 30 : lead, s.at - g.currentTime);
    t.hasDeparted = false; t.hasStoppedAtCurrent = false; t.isFinalStop = false; t.stuckTime = 0; t.delayTime = 0;
    return true;
}
/** 駅に居る列車を、そのまま次の区間へ出す (枠を持たない。ゆめ咲線のシャトルの上り・直通の戻り・回送) */
function loopRunOn(t, cfg) {
    const g = t.game, sp = g.spawner;
    if (cfg.track && !loopSwitchTrack(t, cfg.track)) return false;
    sp.activeTrainNos.delete(t.trainNo);
    t.type = cfg.type || "普通";
    t.dest = cfg.dest;
    t.trainNo = cfg.no || sp.generateTrainNumber(t.type, t.dir, cfg.from, t.trackId, cfg.dest);
    sp.activeTrainNos.add(t.trainNo);
    t.dutyName = t.trainNo;
    t.startName = cfg.from;
    t.nextAction = cfg.nextAction || "turnback";
    t.loopSvc = true;
    t.loopSlot = cfg.slot || null;
    if (cfg.slot) cfg.slot.train = t;
    t.loopStable = false;
    t.serviceChange = null;
    t.state = "waiting_start";
    t.timer = Math.max(30, cfg.wait || 0);
    t.hasDeparted = false; t.hasStoppedAtCurrent = false; t.isFinalStop = false; t.stuckTime = 0; t.delayTime = 0;
    return true;
}

/* ------------------------------------------------------------------ 着いた列車の次の仕事

   天王寺 … 同じ回りの次の枠 (25分以内) を受け持つ (環状運転を続ける)。無ければもう一方の回りの枠、それも無ければ森ノ宮支所へ
   大阪   … 大阪の枠 (内回り・外回りとも。引上線で向きを変える) を受け持つ。無ければ森ノ宮支所へ
   京橋   … 森ノ宮支所へ入る
   西九条 (ゆめ咲線の中線) … 次のシャトルの枠を受け持つ。無ければ大阪の枠 (外回りで大阪へ)、それも無ければ森ノ宮支所へ回送
   桜島   … 大阪の外回りの枠 (14分先) が空いていれば直通で大阪・京橋・天王寺方へ。無ければ西九条行きのシャトル。夜は駅で夜を明かす */
const LOOP_STABLE_SAKURAJIMA_MAX = 2;

/** 送り込み (loopFeeder) が自分のために出された枠 (まだ受け持つ列車が居なければ)。無ければ null */
function loopFeederSlot(sp, t, station) {
    if (!t.loopFeeder) return null;
    for (const d of Object.keys(sp.loopSlotDays || {})) {
        for (const s of sp.loopSlotDays[d]) {
            if (s.feeder === t && s.station === station && !s.done && !loopSlotHolder(s)) return s;
        }
    }
    return null;
}
/* 天王寺に着いた列車が受け持つ枠: 同じ回り (12分前の遅れた枠〜15分先) と反対回り (8分前〜15分先) のうち早い方。
   反対回りは引上線で向きを変えるので、同じ回りの枠が 3分以内の差なら同じ回りを先にする */
const LOOP_TN_TAKE = { sameBack: 12 * 60, otherBack: 8 * 60, ahead: 15 * 60 };
function loopPickSlotAt(sp, station, same, other) {
    const a = sp.loopNextSlot(station, [same], -LOOP_TN_TAKE.sameBack, LOOP_TN_TAKE.ahead);
    const b = sp.loopNextSlot(station, [other], -LOOP_TN_TAKE.otherBack, LOOP_TN_TAKE.ahead);
    if (a && (!b || a.at <= b.at + 180)) return a;
    return b || a;
}

/* ------------------------------------------------------------------ 環状線の上の位置と、天王寺・大阪へ着くまでの見込み
   輪を一周の目盛り (閉塞) にのばして数える。外回り: 福島 → (LoopE_Up) → 寺田町 → 半円 → 天王寺 → (LoopW_Down) → 福島、
   内回り: 福島 → (LoopW_Up) → 天王寺 → 半円 → 寺田町 → (LoopE_Down) → 福島。1目盛り (駅1つぶん) を約1.6分と見る */
const LOOP_MIN_PER_STATION = 1.6;
function loopRingPos(trackId, blockIdx) {
    const U = UNITS_PER_STATION;
    const fk = loopIdx("福島") * U, tn = loopIdx("天王寺") * U, td = lineStationIdx("loop_e", "寺田町") * U;
    const eLen = td - fk, wLen = tn - fk;
    if (trackId === "LoopE_Up") return { ring: "soto", pos: blockIdx - fk, len: eLen + U + wLen };
    if (trackId === "LoopW_Down") return { ring: "soto", pos: eLen + U + (tn - blockIdx), len: eLen + U + wLen };
    if (trackId === "LoopW_Up") return { ring: "uchi", pos: blockIdx - fk, len: eLen + U + wLen };
    if (trackId === "LoopE_Down") return { ring: "uchi", pos: wLen + U + (td - blockIdx), len: eLen + U + wLen };
    return null;
}
/** 列車がその駅 (天王寺・大阪) に着くまでの見込み (分)。環状線の上に居なければ null */
function loopEtaMin(t, station) {
    const p = loopRingPos(t.trackId, t.currBlockIndex);
    if (!p) return null;
    const U = UNITS_PER_STATION;
    const track = station === "天王寺" ? (p.ring === "soto" ? "LoopW_Down" : "LoopW_Up")
                                      : (p.ring === "soto" ? "LoopE_Up" : "LoopE_Down");
    const idx = station === "天王寺" ? loopIdx("天王寺") : lineStationIdx("loop_e", station);
    if (idx === undefined) return null;
    const q = loopRingPos(track, idx * U);
    const d = ((q.pos - p.pos) % p.len + p.len) % p.len;
    return d / U * LOOP_MIN_PER_STATION;
}
/** その駅に着いて枠を受け持てる列車のうち、within 分以内に着きそうな数 (送り込みを含む) */
function loopArrivingWithin(g, station, within) {
    let n = 0;
    for (const t of g.trains) {
        if (t.state === "finished" || t.state === "in_depot" || !loopOwned(t) || t.dest !== station || t.loopToDepot) continue;
        if (t.yjKind || t.hanwaKind || t.hanwaLoopUp || t.type === "回送" && !t.loopFeeder) continue;
        if (t.loopSlot && !t.hasDeparted) continue;              // 発車前の枠の列車
        const hi = loopHere(t);
        if (t.loopSlot && hi && hi.name === t.loopSlot.station) continue;
        const eta = (hi && hi.name === station) ? 0 : loopEtaMin(t, station);
        if (eta === null) { if (t.loopFeeder) n++; continue; }
        if (eta <= within) n++;
    }
    return n;
}

/* ------------------------------------------------------------------ 環状線の引上線 (2026-12 総点検。描くだけでなく列車が入る線路)
   キーは本線・東西線の引上線とぶつからないよう「大阪 環状線」のように駅名と別にし、駅名を station に持つ (sidingKeyOf)。
     大阪 環状線   … 環状線ホーム (1・2番) の福島方、上下線のあいだに引上線 2本 (X 字でどちらの線からも入れる。942)
     京橋 環状線   … 大阪城公園方の上下本線のあいだの中の線 1本 (引上線・森ノ宮支所の入出区線。941)
     天王寺 環状線 … 環状線ホーム (12・13番・14番) の新今宮方に引上線 2本 (940)
   天王寺・大阪で向きを変えて反対回りの枠を受け持つ列車は、ここへ入ってから発車の 2分前にホームへ戻る (js/35-sidings.js) */
const LOOP_SIDINGS = {
    "大阪 環状線":   { station: "大阪",   line: "loop_e", id: "OsakaLoop",   name: "引上線 (福島方)",   side: "R", off: -1, from: ["LoopE_Up", "LoopE_Down"], labels: ["1", "2"],       lanes: 2, ref: "スクリーンショット (942)" },
    "京橋 環状線":   { station: "京橋",   line: "loop_e", id: "KyobashiLoop", name: "引上線 (天王寺方)", side: "L", off: 1,  from: ["LoopE_Up", "LoopE_Down"], labels: ["3", "4"],       lanes: 1, ref: "スクリーンショット (941)" },
    "天王寺 環状線": { station: "天王寺", line: "loop_w", id: "TennojiLoop", name: "引上線 (新今宮方)", side: "R", off: -1, from: ["LoopW_Up", "LoopW_Down"], labels: ["12・13", "14"], lanes: 2, ref: "スクリーンショット (940)" }
};
(function () {
    for (const k in LOOP_SIDINGS) {
        const d = LOOP_SIDINGS[k], idx = lineStationIdx(d.line, d.station);
        if (idx === undefined || SIDINGS[k]) continue;
        const P = BRANCH_LINE_BY_KEY[d.line].prefix;
        SIDINGS[k] = { id: d.id, station: d.station, idx: idx, name: d.name, pos: idx * UNITS_PER_STATION + d.off, side: d.side,
                       from: d.from, labels: d.labels, lanes: d.lanes, mustUse: true, rows: [P + "_Up", P + "_Down"], ref: d.ref };
        TRACKS.push({ id: "Sid_" + d.id, label: k + " " + d.name, dir: 0, type: "siding", siding: k });
    }
    const prevLayout = TrackManager.prototype.initLayout;
    TrackManager.prototype.initLayout = function () {
        prevLayout.call(this);
        for (const k in LOOP_SIDINGS) {
            const P = BRANCH_LINE_BY_KEY[LOOP_SIDINGS[k].line].prefix;
            if (this.trackY[P + "_Up"] !== undefined) this.trackY["Sid_" + LOOP_SIDINGS[k].id] = this.trackY[P + "_Up"];
        }
    };
})();
/* ★天王寺の環状線ホーム (11・12・13・14番) で発車を長く待つ列車は、引上線が空いていれば引上線で待つ (2026-12 利用者の指摘
     「天王寺駅周辺でかなり詰まる。特に京橋・鶴橋から天王寺に入ってくる側」)。
     外回りで着いて内回りの枠を待つ関空快速・紀州路快速 (中央 約15分)・区間快速・早く着いた環状線の列車がホームを3線とも
     ふさぎ、鶴橋・寺田町から来る外回りが寺田町の手前で 15分以上止まっていた。どの線区の列車でも、6分以上待つなら引上線へ
     (引上線は 12・13番・14番につながる。11番の列車は入れない)。発車の 2分前にホームへ戻る (js/35-sidings.js) */
const LOOP_TN_SIDING_WAIT = SIDING_MIN_LAYOVER + SIDING_RETURN_SEC;
(function () {
    const prev = Train.prototype.update;
    Train.prototype.update = function () {
        if (this.state === "waiting_start" && (this.timer || 0) >= LOOP_TN_SIDING_WAIT && !this.turnbackAt && !this.sidingBack &&
            (this.trackId === "LoopW_Up" || this.trackId === "LoopW_Down") && this.game.currentTime >= (this._tnSidTry || 0)) {
            this._tnSidTry = this.game.currentTime + 30;
            const hi = loopHere(this);
            if (hi && hi.name === "天王寺" && ["普通", "快速"].indexOf(this.type) >= 0) this.turnbackAt = "天王寺";
        }
        return prev.apply(this, arguments);
    };
})();
/** 向きを変えて反対回りの枠を受け持った列車を、その駅の環状線の引上線へ入れる (空いていなければホームで待つ) */
function loopUseSiding(t, here, arrivedTrack) {
    if (t.trackId !== arrivedTrack && sidingKeyOf(here, t.trackId)) t.turnbackAt = here;
}
/* ★京橋・大阪の環状線ホームから出す列車 (始発・森ノ宮支所からの出区・引上線からの戻り) の番線。
     進路の表 (STATION_ROUTES) では渡り線で 3・4番 (大阪は 1・2番) のどちらからも出られるが、
     始発の列車はその向きのホーム (京橋 3 = 内回り・4 = 外回り、大阪 1 = 内回り・2 = 外回り) から出す。
     以前は発車の進路の表の順 (4 → 3) で選び、京橋始発の内回り (大和路快速・送り込み) が 4番に現れていた (2026-12 利用者の指摘)。
     京橋は向きを変える列車が居ない (着いた列車は森ノ宮支所へ入る) ので、その向きのホームだけにする。
     大阪は引上線で向きを変えるので、その向きのホームを先に選ぶだけ */
const LOOP_OWN_PLATFORM_ONLY = { "京橋": true, "大阪": false };
(function () {
    const prevPick = pickRouteLane;
    pickRouteLane = function (block, stName, trackId, mode, type, hour, outer) {
        if (mode === "depart" && block && LOOP_OWN_PLATFORM_ONLY[stName] !== undefined && isLoopTrack(trackId)) {
            const own = stationRouteLanes(stName, trackId, "arrive") || [];
            for (const l of own) if (l < block.lanes.length && block.lanes[l] === null) return l;
            if (LOOP_OWN_PLATFORM_ONLY[stName] && own.length) return -1;
        }
        return prevPick(block, stName, trackId, mode, type, hour, outer);
    };
})();

function loopToDepot(t, here) {
    const g = t.game, sp = g.spawner;
    const dep = loopDepotName();
    const target = dep ? dep : "京橋";
    // 京橋 (森ノ宮支所の出入口) へ向かう線路。京橋は京橋方の段 (LoopE) にしか無い
    let track = null;
    /* ★森ノ宮支所へは京橋から入る (京橋〜大阪城公園の大阪城公園の隣。京橋の分岐からだけ入れる)。入る列車は外回りの
         京橋行き普通 (回送にしない。2026-12 利用者の指摘) */
    if (here === "天王寺") track = "LoopW_Down";    // 外回りで新今宮・西九条・大阪を回って京橋へ
    else if (here === "大阪") track = "LoopE_Up";
    else if (here === "西九条") track = t.trackId === "Sakurajima_Up" ? "Sakurajima_Down" : null;   // 中線から外回り (野田方) へ
    if (track && !loopSwitchTrack(t, track)) return false;
    const old = t.trainNo;
    loopRunOn(t, { type: "普通", dest: "京橋", from: here, nextAction: "turnback", wait: 120 });
    t.loopToDepot = true; t.moriDepot = true;
    g.ui.updateBanner(`【大阪環状線】${old} は${here}で運用を終え、${t.trainNo} (外回り 京橋行き) として京橋から森ノ宮支所へ入ります。`, "banner-blue");
    return true;
}

(function () {
    const prev = Train.prototype.executeTurnBack;
    Train.prototype.executeTurnBack = function () {
        const hereInfo = (isLoopTrack(this.trackId) || isYumeTrack(this.trackId)) ? loopHere(this) : null;
        /* 環状線・ゆめ咲線で折り返す普通・回送は、ほかの処理から来た列車でもこの線区の列車として扱う
           (以前は本線の折り返しの処理に回り、本線の行先 (西明石・高槻) が付いてその場で消えていた) */
        if (hereInfo && !loopOwned(this) && (this.type === "普通" || this.type === "回送" ||
            (this.type === "快速" && !this.yjKind && !this.hanwaKind && !this.higashiRapid)) &&
            ["天王寺", "大阪", "京橋", "西九条", "桜島"].indexOf(hereInfo.name) >= 0 && !this.workRun) this.loopSvc = true;
        if (!hereInfo || !loopOwned(this)) return prev.call(this);
        const here = hereInfo.name;
        const g = this.game, sp = g.spawner, now = g.currentTime;
        const h = (now / 3600) % 24;
        if (this.loopSlot) { this.loopSlot.train = null; this.loopSlot = null; }

        if (here === "天王寺") {
            if (this.type !== "回送" || this.loopFeeder) {
                const same = this.trackId === "LoopW_Up" ? "uchi" : "soto";
                const other = same === "uchi" ? "soto" : "uchi";
                const arrived = this.trackId;
                /* ★受け持つ枠を広く探す (2026-12 利用者の指摘「京橋行きが多い」)。以前は同じ回り 7分先・反対回り 5分先までで、
                     早く着いた送り込み・遅れて着いた列車がそこで枠を見つけられず、外回りの京橋行きとして森ノ宮支所へ戻っていた
                     (4〜20時に約56本。時刻表の天王寺発の京橋行きは数本)。送り込みは自分の枠を、ほかは 15分先までの早い方を受け持つ。
                     待ちが長いときは引上線で待つ (loopTennojiSidingWait) */
                const s = loopFeederSlot(sp, this, "天王寺") || loopPickSlotAt(sp, "天王寺", same, other);
                if (s && loopTakeSlot(this, s)) { loopUseSiding(this, here, arrived); return; }
            }
            if (loopToDepot(this, here)) return;
            this.timer = 30; return;
        }
        if (here === "大阪") {
            if (this.type !== "回送" || this.loopFeeder) {
                const arrived = this.trackId;
                const s = loopFeederSlot(sp, this, "大阪") || sp.loopNextSlot("大阪", ["soto", "uchi"], -5 * 60, 5 * 60);
                if (s && loopTakeSlot(this, s)) { loopUseSiding(this, here, arrived); return; }
            }
            if (loopToDepot(this, here)) return;
            this.timer = 30; return;
        }
        if (here === "京橋") {
            /* 京橋止まり … 森ノ宮支所 (京橋の天王寺方の入出区線) へ入る。外回りの線路で支所の駅 (森ノ宮) まで回送する */
            const dep = loopDepotName();
            // 京橋の分岐からそのまま森ノ宮支所へ入る (森ノ宮駅まで回送しない)
            if (dep) { this.enterDepot(dep); return; }
            this.nextAction = "remove";
            g.ui.updateBanner(`【大阪環状線】${this.trainNo} は京橋で運用を終え、森ノ宮支所へ入区します。`, "banner-blue");
            this.remove();
            return;
        }
        if (here === "西九条" && isYumeTrack(this.trackId)) {
            if (this.type !== "回送") {
                const s = sp.loopNextSlot("西九条", ["yume"], -8 * 60, 12 * 60);
                if (s && loopTakeSlot(this, s)) return;
                // 外回りで大阪へ (中線から野田方へ。Sakurajima_Down のまま西九条で環状線へ移る)
                const o = sp.loopNextSlot("大阪", ["soto"], 4 * 60, 25 * 60);
                if (o && loopSwitchTrack(this, "Sakurajima_Down")) {
                    loopRunOn(this, { dest: o.dest, from: "西九条", no: sp.loopYumeUpNo(true), slot: o,
                                      wait: Math.max(30, o.at - now - LOOP_OSAKA_TO_NISHIKUJO * 60) });
                    o.done = true;
                    return;
                }
            }
            if (loopToDepot(this, here)) return;
            this.timer = 30; return;
        }
        if (here === "桜島") {
            if (!loopSwitchTrack(this, "Sakurajima_Down")) { this.timer = 30; return; }
            const night = h >= 22.75 || h < 4.0;
            const stabled = g.trains.filter(o => o !== this && o.state !== "finished" && o.loopStable && isYumeTrack(o.trackId)).length;
            if (night && stabled < LOOP_STABLE_SAKURAJIMA_MAX && !sp.loopNextSlot("西九条", ["yume"], 0, 30 * 60)) {
                loopStableAtSakurajima(this, false);
                return;
            }
            // 直通の戻り (大阪の外回りの枠)
            const o = (h >= 6 && h < 23) ? sp.loopNextSlot("大阪", ["soto"], (YUME_SAKURAJIMA_TO_OSAKA + 3) * 60, (YUME_SAKURAJIMA_TO_OSAKA + 10) * 60) : null;
            if (o) {
                loopRunOn(this, { dest: o.dest, from: "桜島", no: sp.loopYumeUpNo(true), slot: o,
                                  wait: Math.max(180, o.at - now - YUME_SAKURAJIMA_TO_OSAKA * 60) });
                o.done = true;
                return;
            }
            loopRunOn(this, { dest: "西九条", from: "桜島", no: sp.loopYumeUpNo(false), wait: 180 + Math.random() * 120 });
            return;
        }
        return prev.call(this);
    };
})();

/** 桜島で夜を明かす (翌朝の最初のシャトルの時刻に西九条へ向けて出る) */
function loopStableAtSakurajima(t, initial) {
    const g = t.game, sp = g.spawner;
    const old = t.trainNo;
    sp.activeTrainNos.delete(t.trainNo);
    t.type = "留置"; t.trainNo = ""; t.dutyName = "";
    t.dest = "西九条"; t.startName = "桜島";
    t.loopStable = true; t.loopSvc = true; t.loopSlot = null;
    t.serviceChange = null; t.nextAction = "turnback";
    // 翌朝 5時台はじめ (西九条の最初のシャトルの少し前) に動き出す
    const now = g.currentTime;
    const day = initial ? Math.floor(now / 86400) : Math.floor((now - 4 * 3600) / 86400) + 1;
    const wake = day * 86400 + 5 * 3600 + (initial ? 0 : 10 * 60) + Math.random() * 300;
    t.loopWakeAt = wake;
    // 起こすのは loopWake (時刻の10分あとまで発車の扱いにしない)
    t.state = "waiting_start"; t.timer = Math.max(60, wake - now + 600);
    t.hasDeparted = false; t.hasStoppedAtCurrent = false; t.isFinalStop = false; t.stuckTime = 0; t.delayTime = 0;
    g.ops.stats.stabled = (g.ops.stats.stabled || 0) + 1;
    if (!initial) g.ui.updateBanner(`【夜間留置】${old} は桜島で運用を終え、編成 ${t.vehicles.map(v => v.fullId).join("+")} は桜島で朝まで留置します。`, "banner-blue");
}

/* ------------------------------------------------------------------ 生成と枠の見張り */
Spawner.prototype.loopSpawnSlot = function (s, ct) {
    const g = this.game;
    s.nextTry = ct + 60;
    // 大阪の内回りの枠は京橋 (森ノ宮支所の出入口) から出す。ほかはその駅から
    const fromKyobashi = false;
    const start = fromKyobashi ? "京橋" : s.station;
    const track = fromKyobashi ? "LoopE_Down" : s.track;
    const idx = loopIdx(start);
    const fails = this.loopSpawnFail = this.loopSpawnFail || {};
    const blk = loopStationBlock(g, track, idx);
    if (!blk || !blk.lanes.some(l => l === null)) { fails["番線が満線 " + start] = (fails["番線が満線 " + start] || 0) + 1; return false; }
    const tmpNo = this.loopTrainNo(s);
    const tmpDest = (s.dest === start) ? (s.ring === "uchi" ? "大阪" : "京橋") : s.dest;
    /* 編成は森ノ宮支所 (323系)。始発の駅に留置場が無い (天王寺・大阪・京橋・西九条) ので、支所の在庫から借りる
       (送り込みの回送は出さない。嵯峨野線の京都発と同じ割り切り) */
    const vs = g.fleet.assign(start, "普通", track, tmpDest, tmpNo, { noBorrow: true }) ||
               g.fleet.assign(start, "普通", track, tmpDest, tmpNo, null);
    if (!vs || !vs.length) { this.activeTrainNos.delete(tmpNo); fails["編成が無い"] = (fails["編成が無い"] || 0) + 1; return false; }
    /* 京橋・大阪の留置場 (東西線・本線) の出区の扱いに入らないよう、駅の番線から直接出す */
    const saveDep = DEPOTS[start];
    delete DEPOTS[start];
    let ok;
    try {
        ok = g.addTrain({ type: "普通", dir: trackDirOf(track), trackId: track, dest: tmpDest, startName: start,
                          name: tmpNo, nextAction: "turnback", vehicles: vs });
    } finally { if (saveDep) DEPOTS[start] = saveDep; }
    const t = ok === false ? null : g.trains.find(o => o.state !== "finished" && o.trainNo === tmpNo && o.trackId === track);
    if (!t) {
        const stray = g.trains.find(o => o.state !== "finished" && o.trainNo === tmpNo);
        const key = "置けない " + start + (stray ? " (" + stray.trackId + " " + stray.state + ")" : "");
        fails[key] = (fails[key] || 0) + 1;
        if (stray && stray.loopSvc && (isLoopTrack(stray.trackId) || isYumeTrack(stray.trackId))) stray.remove(); else if (ok === false) g.fleet.release(start, vs);
        this.activeTrainNos.delete(tmpNo); return false;
    }
    t.loopSvc = true;
    if (fromKyobashi) {
        // 京橋から大阪まで走ってその枠の列車になる (列車番号・行先はここで付ける)
        this.activeTrainNos.delete(t.trainNo);
        t.dest = s.dest; t.trainNo = tmpNo; this.activeTrainNos.add(tmpNo); t.dutyName = tmpNo;
        t.timer = Math.max(30, s.at - LOOP_KYOBASHI_TO_OSAKA * 60 - ct);
        s.train = t; t.loopSlot = s; s.done = true;
        return true;
    }
    this.activeTrainNos.delete(tmpNo);
    loopTakeSlot(t, s);
    this.loopSpawned = (this.loopSpawned || 0) + 1;
    return true;
};

Spawner.prototype.loopSlotStep = function (ct) {
    const g = this.game;
    const day = Math.floor(ct / 86400);
    for (const d of [day - 1, day]) {
        const list = (this.loopSlotDays && this.loopSlotDays[d]) ? this.loopSlotDays[d] : (d === day ? this.loopSlotsOf(d) : null);
        if (!list) continue;
        for (const s of list) {
            if (s.done) continue;
            const t = loopSlotHolder(s);
            if (t) {
                const hi = loopHere(t);
                if (t.hasDeparted && (!hi || hi.name !== s.station)) { s.done = true; s.departedAt = ct; t.loopSlot = null; }
                continue;
            }
            if (ct > s.at + 900) { s.done = true; s.missed = true; continue; }
            if (ct < s.nextTry) continue;
            // 森ノ宮支所からの送り込み (着いて受け持つ列車が足りないとき)
            if (LOOP_FEED_LEAD[s.station] && !s.feeder && ct >= s.at - LOOP_FEED_LEAD[s.station] && ct < s.at - 300) {
                this.loopMaybeFeed(s, ct);
                continue;
            }
            if (ct < s.at + 120) continue;
            /* ★着いて受け持つ列車がすぐ来るなら、新しく出さずに待つ (10分遅れまで)。以前は 2分過ぎると支所の在庫から
                 列車を出し、遅れて着いた列車が余って京橋行きで支所へ戻っていた */
            if (ct < s.at + 600 && this.loopLateCover(s, ct)) { s.nextTry = ct + 30; continue; }
            this.loopSpawnSlot(s, ct);
        }
    }
};

/* 森ノ宮支所からの送り込み。天王寺へは外回りの線路 (京橋→鶴橋→寺田町→天王寺)、大阪へは内回りの線路 (京橋→大阪)。
   枠の何秒前から考えるか。京橋のホームに直に置いて 1分で出るので、走る時間 (天王寺へ約13分・大阪へ約10分) に余裕を足したぶん。
   ★以前は 32・34分前から出し、枠の 15〜20分前に着いた送り込みが「7分先までの枠」を見つけられずに
     そのまま外回りの京橋行きで森ノ宮支所へ戻っていた (京橋行きが多い原因の1つ。2026-12 利用者の指摘) */
const LOOP_FEED_LEAD = { "天王寺": 20 * 60, "大阪": 16 * 60 };
const LOOP_FEED_TRACK = { "天王寺": "LoopE_Up", "大阪": "LoopE_Down" };   // 天王寺へは外回りで寺田町を回って、大阪へは内回りで京橋から
/** その駅へ向かっていて、枠の時刻 (within 分後) までに着いて受け持てそうな列車の数 (送り込みを含む)。
    ★以前は駅の手前 9駅の中だけを数え、その外から一周して来る列車を数えなかったので、送り込みを出しすぎていた
      (余った列車が外回りの京橋行きで支所へ戻る) */
function loopApproaching(g, station, within) {
    return loopArrivingWithin(g, station, within === undefined ? 20 : within);
}
/** 受け持つ列車の居ない枠 s に、遅れて着く列車が間に合いそうか (この枠より前の受け持ち手の要る枠のぶんも数える) */
Spawner.prototype.loopLateCover = function (s, ct) {
    if (s.station !== "天王寺" && s.station !== "大阪") return false;
    let pending = 0;
    for (const d of Object.keys(this.loopSlotDays || {})) {
        for (const x of this.loopSlotDays[d]) {
            if (x.station !== s.station || x.done || loopSlotHolder(x) || x.at > s.at || x.at < ct - 900) continue;
            pending++;
        }
    }
    return loopArrivingWithin(this.game, s.station, 6) >= pending;
};
Spawner.prototype.loopMaybeFeed = function (s, ct) {
    const g = this.game, dep = loopDepotName();
    s.nextTry = ct + 60;
    if (!dep) return false;
    // この枠までに受け持ち手の要る枠の数と、着きそうな列車の数を比べる
    let pending = 0;
    for (const d of Object.keys(this.loopSlotDays || {})) {
        for (const x of this.loopSlotDays[d]) {
            if (x.station !== s.station || x.done || loopSlotHolder(x) || x.at > s.at || x.at < ct - 600) continue;
            pending++;
        }
    }
    if (loopApproaching(g, s.station, (s.at - ct) / 60 + 1) >= pending) return false;
    /* ★森ノ宮支所から出る列車は京橋始発の普通 (京橋の分岐から出る。回送にしない。2026-12 利用者の指摘)。
         天王寺へは外回り (京橋→鶴橋→寺田町→天王寺)、大阪へは内回り (京橋→大阪) */
    const track = LOOP_FEED_TRACK[s.station];
    if (!nlKyobashiFree(g, track)) return false;      // 京橋のホームが空いていなければ編成を取り出さない
    const no = this.generateTrainNumber("普通", trackDirOf(track), "京橋", track, s.station);
    let vs = null;
    try { vs = g.fleet.assign(dep, "普通", track, s.station, no, { noBorrow: true }); } catch (e) { vs = null; }
    if (!vs || !vs.length) { this.activeTrainNos.delete(no); return false; }
    const ok = g.addTrain({ type: "普通", dir: trackDirOf(track), trackId: track, startName: "京橋", dest: s.station, name: no, nextAction: "turnback", vehicles: vs });
    const t = ok === false ? null : g.trains.find(o => o.state !== "finished" &&
        (o.trainNo === no || (o.depotOutConfig && o.depotOutConfig.trainNo === no)));
    const fails = this.loopSpawnFail = this.loopSpawnFail || {};
    if (!t) { fails["送り込みできない"] = (fails["送り込みできない"] || 0) + 1; this.activeTrainNos.delete(no); return false; }
    t.loopSvc = true; t.loopFeeder = true;
    s.feeder = t;
    // 京橋の2線 (3・4番) を長くふさがない (出区してきた列車は1分で発車。利用者の指摘 2026-12)
    if (t.state === "waiting_start") t.timer = Math.min(t.timer, 60);
    this.loopFed = (this.loopFed || 0) + 1;
    return true;
};

/** 起動の朝 (1日目の 4時): 桜島に夜を明かした編成を2本置く */
Spawner.prototype.loopPlaceInitial = function (ct) {
    const g = this.game;
    const h = (ct / 3600) % 24;
    if (h < 3.5 || h >= 4.5 || globalThis.__NO_STATION_STABLING || globalThis.__NO_DAY1_STABLING) return;
    const blk = loopStationBlock(g, "Sakurajima_Down", loopIdx("桜島"));
    if (!blk) return;
    let k = 0;
    for (let lane = 0; lane < blk.lanes.length && k < LOOP_STABLE_SAKURAJIMA_MAX; lane++) {
        if (blk.lanes[lane]) continue;
        const vs = g.fleet.assign("桜島", "普通", "Sakurajima_Down", "西九条", "", null);
        if (!vs || !vs.length) break;
        const t = new Train({ type: "回送", dir: -1, trackId: "__day1__", startName: "桜島", dest: "西九条", name: "留置" }, g);
        t.vehicles = vs;
        t.trackId = "Sakurajima_Down"; t.currBlockIndex = blk.index; t.lane = lane; blk.lanes[lane] = t;
        g.spawner.activeTrainNos.delete(t.trainNo);
        g.trains.push(t);
        loopStableAtSakurajima(t, true);
        k++;
    }
    g.ops.stats.stabledDay1 = (g.ops.stats.stabledDay1 || 0) + k;
};

/** 桜島で夜を明かした編成を朝に起こす (西九条行き、または大阪の外回りの枠へ直通) */
Spawner.prototype.loopWake = function (ct) {
    const g = this.game;
    for (const t of g.trains) {
        if (t.state === "finished" || !t.loopStable || !isYumeTrack(t.trackId)) continue;
        if (ct < (t.loopWakeAt || 0)) continue;
        t.loopStable = false;
        const o = this.loopNextSlot("大阪", ["soto"], (YUME_SAKURAJIMA_TO_OSAKA + 3) * 60, 30 * 60);
        if (o) { loopRunOn(t, { dest: o.dest, from: "桜島", no: this.loopYumeUpNo(true), slot: o,
                                wait: Math.max(60, o.at - ct - YUME_SAKURAJIMA_TO_OSAKA * 60) }); o.done = true; }
        else loopRunOn(t, { dest: "西九条", from: "桜島", no: this.loopYumeUpNo(false), wait: 60 });
    }
};

Spawner.prototype.checkLoopSpawns = function (ct) {
    if (!BRANCH_LINE_BY_KEY.loop_e || !BRANCH_LINE_BY_KEY.sakurajima) return;
    if (globalThis.__NO_LOOP_SPAWN) return;      // 線路のつながりだけを試す検査 (tools/check_newlines.js) では出さない
    // ゆめ咲線の上で、ゆめ咲線・環状線で着けない行先の列車 (発車待ちのまま居るものも) を直す (1分ごと)
    if (ct >= (this.loopDestCheckAt || 0)) {
        this.loopDestCheckAt = ct + 60;
        for (const t of this.game.trains) {
            if (t.state === "finished" || t.state === "in_depot" || !isYumeTrack(t.trackId) || t.loopStable) continue;
            if (LOOP_PLACES.indexOf(t.dest) >= 0 || SAKURAJIMA_PLACES.indexOf(t.dest) >= 0 || t.dest === "西九条" || t.dest === loopDepotName()) continue;
            if (t.type === "特急" || t.type === "貨物" || t.workRun) continue;
            (this.loopDestFixed = this.loopDestFixed || []).push(t.trainNo + " " + t.type + " " + t.dest + " (" + (t.startName || "") + ")");
            t.dest = t.dir === 1 ? "桜島" : "西九条";
            t.loopSvc = true; t.nextAction = "turnback";
        }
    }
    if (!this.loopDay1) { this.loopDay1 = true; this.loopPlaceInitial(ct); }
    this.loopWake(ct);
    this.loopSlotStep(ct);
};

(function () {
    const prev = Spawner.prototype.update;
    Spawner.prototype.update = function (currentTime) {
        const r = prev.call(this, currentTime);
        try { this.checkLoopSpawns(currentTime); } catch (e) { console.error("大阪環状線の生成: " + e + " " + (e.stack || "")); }
        return r;
    };
})();

/* 枠を受け持って始発駅から出る列車は、枠の時刻になったら前が空いていれば出す (嵯峨野線と同じ。発車の間隔の調整を通さない) */
(function () {
    const prev = Train.prototype.checkHold;
    Train.prototype.checkHold = function (isStarting) {
        if (isStarting && this.loopSlot && loopOwned(this)) {
            const hi = loopHere(this);
            if (hi && hi.name === this.loopSlot.station) return prev.call(this, false);
        }
        /* 西九条は1つの駅 (環状線の 4・1番、ゆめ咲線の中線、梅田貨物線の線が同じブロック)。
           続行の判定がブロックの中のほかの線区の列車 (同じ向き) を前の列車と見て、入れる番線が空いていても
           駅の手前で止まり続けていた (ゆめ咲線のシャトルが 15分以上)。入れる番線が空いていれば進める */
        const held = prev.call(this, isStarting);
        if (!held || !(isLoopTrack(this.trackId) || isYumeTrack(this.trackId))) return held;
        const blks = this.game.trackMgr.blocks[this.trackId];
        const nb = blks && blks[this.currBlockIndex + this.dir];
        if (!nb || !isRealStationBlock(nb) || blockStationName(nb) !== "西九条" || this.turnbackTrack) return held;
        if (this.game.signals && this.game.signals.hasFault(this.trackId, this.currBlockIndex + this.dir)) return held;
        if (this.game.trackMgr.isSuspended(this.trackId, this.currBlockIndex + this.dir, this)) return held;
        const jt = lineJunctionTrack(this.trackId, nb.stationIdx, this.dest) || this.trackId;
        const tb = loopStationBlock(this.game, jt, nb.stationIdx);
        return !(tb && this.findFreeLane(tb, jt) >= 0);
    };
})();

/* ゆめ咲線の線路の上の列車に、ゆめ咲線・環状線で着けない行先 (京都など。本線向けの処理が付けることがある) が
   付いたら直す。ゆめ咲線の中で迷った列車は、この線区の列車として扱う (桜島・西九条で次の仕事を決める) */
(function () {
    const prev = Train.prototype.checkLogicUpdates;
    Train.prototype.checkLogicUpdates = function () {
        prev.call(this);
        if (this.state === "finished" || this.state === "in_depot") return;
        const yume = isYumeTrack(this.trackId), loop = isLoopTrack(this.trackId);
        if (!yume && !(loop && loopOwned(this))) return;
        const okDest = LOOP_PLACES.indexOf(this.dest) >= 0 || SAKURAJIMA_PLACES.indexOf(this.dest) >= 0 ||
                       this.dest === "西九条" || this.dest === loopDepotName();
        if (okDest || this.loopStable) return;
        if (yume && !loopOwned(this) && (this.type === "特急" || this.type === "貨物" || this.type === "臨時")) return;
        this.dest = yume ? (this.dir === 1 ? "桜島" : "西九条") : "天王寺";
        this.loopSvc = true;
        this.nextAction = "turnback";
    };
})();

/* ------------------------------------------------------------------ 走る時間と停車時間

   環状線は輪を福島〜寺田町の2つの半分に折りたたみ、駅を本線の目盛り (1駅 = 3閉塞) に置いているので、
   本線の閉塞の時間 (普通 48秒) のままだと一周 (84閉塞・19駅) に約86分かかる。実物は約40分
   (docs/research/loop-sakurajima.md §6.8。外回り・内回りとも)。駅の間は実物で平均 1.15km (福島〜寺田町 約11〜12km を14目盛り)。
     閉塞の時間 … 本線の 0.43 倍 (普通 約21秒/閉塞)
     停車時間   … 35秒 (分岐線の駅は既定で60秒)
   で、一周 84閉塞 × 21秒 + 19駅 × 35秒 ≒ 40分 になる。
   ゆめ咲線は西九条〜桜島 4.1km・3目盛りで約7分 (閉塞の時間 0.8 倍)。 */
const LOOP_RUN_FACTOR = 0.3, YUME_RUN_FACTOR = 0.6, LOOP_DWELL_SEC = 30;
(function () {
    const prev = Train.prototype.calcTravelTime;
    Train.prototype.calcTravelTime = function () {
        const r = prev.call(this);
        if (isLoopTrack(this.trackId)) return Math.max(8, Math.round(r * LOOP_RUN_FACTOR));
        if (isYumeTrack(this.trackId)) return Math.max(8, Math.round(r * YUME_RUN_FACTOR));
        return r;
    };
    /* 天王寺発の内回りの環状運転 (行先 天王寺) は、天王寺 (西九条方の段の右の端) から半円を通って寺田町へ出る。
       線区の端を出る判定 (departBridge・move の半円) は「その駅が行先なら出ない」ので、発車のあいだだけ行先を外して見せる */
    const loopDepartingHome = (t) => {
        if (!loopOwned(t) || !t.loopSlot || t.loopSlot.station !== t.dest) return false;
        const hi = loopHere(t);
        return !!hi && hi.name === t.dest;
    };
    const prevBridge = Train.prototype.departBridge;
    if (prevBridge) Train.prototype.departBridge = function () {
        if (!loopDepartingHome(this)) return prevBridge.apply(this, arguments);
        const d = this.dest; this.dest = "(環状運転)";
        try { return prevBridge.apply(this, arguments); } finally { this.dest = d; }
    };
    const prevMove = Train.prototype.move;
    Train.prototype.move = function () {
        const before = this.state;
        let r;
        if (loopDepartingHome(this)) {
            const d = this.dest; this.dest = "(環状運転)";
            try { r = prevMove.apply(this, arguments); } finally { if (this.dest === "(環状運転)") this.dest = d; }
        } else r = prevMove.apply(this, arguments);
        // 途中駅の停車 (終着でない) を 35秒に
        if (before !== "stopped" && this.state === "stopped" && !this.isFinalStop && this.timer === 60 &&
            (isLoopTrack(this.trackId) || isYumeTrack(this.trackId))) this.timer = LOOP_DWELL_SEC;
        return r;
    };
})();

/* 発車標の面 (js/38m-eta.js)。環状線は路線記号 O (赤)、ゆめ咲線は P (青) */
if (typeof DEP_BOARD_BRANCH !== "undefined") {
    Object.assign(DEP_BOARD_BRANCH, {
        loop_e:     { s: "O", c: "#E60012", name: "大阪環状線", up: "京橋・鶴橋方面", down: "京橋・大阪方面" },
        loop_w:     { s: "O", c: "#E60012", name: "大阪環状線", up: "西九条・天王寺方面", down: "西九条・大阪方面" },
        sakurajima: { s: "P", c: "#2E3192", name: "JRゆめ咲線", up: "ユニバーサルシティ・桜島方面", down: "西九条・大阪方面" }
    });
}

/* 生成のときに渡した印 (loopSvc) を列車に移す */
(function () {
    const prev = GameSystem.prototype.addTrain;
    GameSystem.prototype.addTrain = function (config) {
        const r = prev.call(this, config);
        if (config && config.loopSvc && config.name) {
            for (const t of this.trains) if (t && t.state !== "finished" && t.trainNo === config.name) t.loopSvc = true;
        }
        return r;
    };
})();

/* この線区の列車の行先の見張り: 環状線の上で、着けない行先が付いたら (本線向けの処理など) 直す。
   天王寺行きの環状運転の列車は、天王寺を出た直後も行先が天王寺のまま (一周して戻る) */
(function () {
    const prevReach = OperationsManager.prototype.canReach;
    OperationsManager.prototype.canReach = function (train) {
        if (train && loopOwned(train) && (isLoopTrack(train.trackId) || isYumeTrack(train.trackId)) &&
            (train.loopStable || LOOP_PLACES.indexOf(train.dest) >= 0 || SAKURAJIMA_PLACES.indexOf(train.dest) >= 0 ||
             train.dest === loopDepotName())) return true;
        return prevReach.call(this, train);
    };
})();

/* ★送り込みの回送 (loopFeeder) は、行先 (天王寺・大阪) に着いても消さずに枠を受け持たせる。
     回送は行先に着くと既定で「運用を終えて消す」(js/12-train-move.js) になるので、天王寺・大阪で消えて
     その枠を受け持つ列車が居なくなり、さらに次の送り込みを出す、を繰り返していた (12時間で約100本。利用者の指摘 2026-12) */
(function () {
    const prev = Train.prototype.move;
    Train.prototype.move = function () {
        const r = prev.apply(this, arguments);
        if (this.loopFeeder && this.nextAction === "remove" && this.state === "stopped") this.nextAction = "turnback";
        return r;
    };
})();

/* ★環状線の中を日根野・鳳・佐保 (平城山)・奈良・王寺へ向かう回送は出さない (2026-12 利用者の指摘「環状線内で日根野行き回送や
     佐保行きの回送は絶対あり得ない。森ノ宮で休ませてもいい」)。どこから付いた行先でも、環状線の上なら森ノ宮支所へ入れる */
const LOOP_FOREIGN_DEPOTS = ["日根野", "鳳", "平城山", "奈良", "王寺"];
(function () {
    const prev = Train.prototype.checkLogicUpdates;
    Train.prototype.checkLogicUpdates = function () {
        prev.call(this);
        if (this.type !== "回送" || !isLoopTrack(this.trackId) || !DEPOTS["森ノ宮"]) return;
        if (LOOP_FOREIGN_DEPOTS.indexOf(this.dest) < 0 && this.dest !== "森ノ宮") return;
        const B = this.game.trackMgr.blocks;
        if (!lineReachable(B, this.trackId, Math.round(this.currBlockIndex / UNITS_PER_STATION), "京橋")) return;
        // 京橋行きの普通にして、京橋の分岐から森ノ宮支所へ入れる (環状線で回送は走らせない)
        nlMoriRename(this);
    };
})();
