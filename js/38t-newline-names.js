/* 新しい線区の快速の名前と色 (2026-12。利用者の指摘)。

   ■ 名前 (trainServiceName。列車情報・列車一覧・発車標・線路図の札が使う)
     大和路線     … 大和路快速 (時刻表の「大快」)。ほかは 快速・区間快速 のまま
     おおさか東線 … 直通快速 (新大阪・大阪〜久宝寺〜奈良。大和路線の上を走るときも)
     奈良線       … みやこ路快速 (区間快速はそのまま)
     阪和線       … 関空快速・紀州路快速 (併結した8両と、時刻表の「直」は「関空快速・紀州路快速」)
     それ以外の新しい線区の快速は 快速
   ■ 色 (trainColorKey → TID_TYPE_COLORS・CONFIG.colors)
     直通快速 … 紺色 / 関空快速 … 青 / 紀州路快速 … 橙 (ふつうの快速とは別の色) / 関空快速・紀州路快速 (8両) … 青 */

const NEWLINE_TYPE_COLORS = {
    "直通快速":            { bg: "#1B2A6B", text: "#FFFFFF" },   // 紺色
    "関空快速":            { bg: "#0B6FC4", text: "#FFFFFF" },   // 青
    "紀州路快速":          { bg: "#F2A900", text: "#101014" },   // 橙 (快速の #E57B1A より明るい)
    "関空快速・紀州路快速": { bg: "#0B6FC4", text: "#FFFFFF" }
};

/** 新しい線区の快速の名前。当てはまらなければ null */
function newLineRapidName(t) {
    if (!t || t.type !== "快速") return null;
    // 天王寺11番・12番から内回りに出る大和路快速・関空紀州路快速は、寺田町までは「普通 大阪環状線」(誤乗防止。利用者の指定 2026-12)
    if (t.hanwaFinalDest || t.yjFinalDest) return "普通";
    // おおさか東線の直通快速 (大和路線の上を走るときも)
    if (t.higashiRapid || /^21[01]\dM$/.test(t.trainNo || "")) return "直通快速";
    if (t.yjKind === "direct") return "直通快速";
    // 奈良線
    if (t.naraKind === "みやこ路快速") return "みやこ路快速";
    if (t.naraKind === "区間快速") return "区間快速";
    // 大和路線
    if (t.yjKind === "yamatoji") return "大和路快速";
    if (t.yjKind === "section") return "区間快速";
    if (t.yjKind === "rapid") return "快速";
    // 阪和線
    if (t.hanwaKind) {
        // 時刻表の「直」は、日根野で併結して環状線へ直通する関空快速・紀州路快速
        if (t.hanwaKind === "直通快速") return "関空快速・紀州路快速";
        if (t.hanwaKind === "関空快速" || t.hanwaKind === "紀州路快速" || t.hanwaKind === "関空快速・紀州路快速" || t.hanwaKind === "区間快速") return t.hanwaKind;
        return "快速";
    }
    // そのほかの新しい線区の快速
    const L = typeof branchLineOfTrack === "function" ? branchLineOfTrack(t.trackId) : null;
    if (L && L.isNew) return "快速";
    return null;
}

if (typeof trainServiceName === "function") {
    const prevName = trainServiceName;
    trainServiceName = function (t) {
        const n = newLineRapidName(t);
        if (n) {
            // 併結した8両 (関空快速 + 紀州路快速) は両方の名前
            if ((n === "関空快速" || n === "紀州路快速") && (t.vehicles || []).length >= 2 && t.hanwaKind && t.hanwaKind.indexOf("・") >= 0) return t.hanwaKind;
            return n;
        }
        return prevName(t);
    };
}
if (typeof trainColorKey === "function") {
    const prevColor = trainColorKey;
    trainColorKey = function (t) {
        const n = newLineRapidName(t);
        if (n && NEWLINE_TYPE_COLORS[n]) return n;
        return prevColor(t);
    };
}
// 色の表に足す (Super-TID の TID_TYPE_COLORS・線路図の CONFIG.colors)
if (typeof TID_TYPE_COLORS !== "undefined") Object.assign(TID_TYPE_COLORS, NEWLINE_TYPE_COLORS);
if (typeof CONFIG !== "undefined" && CONFIG.colors) {
    for (const k in NEWLINE_TYPE_COLORS) {
        if (!CONFIG.colors[k]) CONFIG.colors[k] = { bg: NEWLINE_TYPE_COLORS[k].bg, text: NEWLINE_TYPE_COLORS[k].text === "#FFFFFF" ? "#fff" : "#000" };
    }
}

/* ------------------------------------------------------------------ 発車標 (js/38m-eta.js)。2026-12 に足した線区の面
   路線記号と色は JR西日本の路線記号 (阪和線 R・関西空港線 S・大和路線 Q・奈良線 D・おおさか東線 F・草津線 C)。
   up … インデックスの大きい方 (_Up の線路) へ向かう面、down … その逆 */
if (typeof DEP_BOARD_BRANCH !== "undefined") {
    Object.assign(DEP_BOARD_BRANCH, {
        hanwa:    { s: "R", c: "#F39800", name: "阪和線",       up: "日根野・和歌山方面",   down: "天王寺・大阪方面" },
        kanku:    { s: "S", c: "#1E50A2", name: "関西空港線",   up: "関西空港方面",         down: "日根野・天王寺方面" },
        hagoromo: { s: "R", c: "#F39800", name: "羽衣線",       up: "東羽衣方面",           down: "鳳・天王寺方面" },
        yamatoji: { s: "Q", c: "#009944", name: "大和路線",     up: "王寺・奈良方面",       down: "天王寺・JR難波方面" },
        nara:     { s: "D", c: "#8C6E3F", name: "奈良線",       up: "宇治・京都方面",       down: "木津・奈良方面" },
        higashi:  { s: "F", c: "#2B5FAB", name: "おおさか東線", up: "放出・久宝寺方面",     down: "新大阪・大阪方面" },
        kusatsu:  { s: "C", c: "#77B729", name: "草津線",       up: "貴生川・柘植方面",     down: "草津・京都方面" }
    });
}
if (typeof DEP_BOARD_MAJOR !== "undefined") {
    ["天王寺", "奈良", "和歌山", "関西空港", "日根野", "鳳", "久宝寺", "王寺", "木津", "宇治", "西九条", "新今宮", "JR難波", "放出"]
        .forEach(n => { if (DEP_BOARD_MAJOR.indexOf(n) < 0) DEP_BOARD_MAJOR.push(n); });
}
if (typeof DEP_BOARD_EN !== "undefined") Object.assign(DEP_BOARD_EN, {
    "天王寺": "Tennōji", "和歌山": "Wakayama", "日根野": "Hineno", "関西空港": "Kansai Airport", "東羽衣": "Higashi-Hagoromo",
    "鳳": "Ōtori", "王寺": "Ōji", "奈良": "Nara", "JR難波": "JR Namba", "宇治": "Uji", "久宝寺": "Kyūhōji",
    "貴生川": "Kibukawa", "柘植": "Tsuge", "新大阪": "Shin-Ōsaka"
});
if (typeof DEP_BOARD_KIND_COLOR !== "undefined") Object.assign(DEP_BOARD_KIND_COLOR, {
    "大和路快速":  { lcd: "#F08300", led: "#FF9A1F" },
    "みやこ路快速": { lcd: "#F08300", led: "#FF9A1F" },
    "区間快速":    { lcd: "#1E8E5A", led: "#52D17A" },
    "直通快速":    { lcd: "#1B2A6B", led: "#6E8BFF" },
    "関空快速":    { lcd: "#0B6FC4", led: "#4FA8FF" },
    "紀州路快速":  { lcd: "#F2A900", led: "#FFC233" },
    "関空快速・紀州路快速": { lcd: "#0B6FC4", led: "#4FA8FF" }
});
/* 奈良行きの「東西線経由」は、学研都市線・JR東西線の列車だけ (大和路線・おおさか東線・奈良線の奈良行きは「奈良」だけ。利用者の指摘 2026-12) */
if (typeof depBoardTozaiVia === "function") {
    const prevVia = depBoardTozaiVia;
    depBoardTozaiVia = function (plan, k, stName) {
        const t = plan && plan.train;
        if (t && t.dest === "奈良" && !/^Tozai_/.test(t.trackId || "")) return false;
        return prevVia(plan, k, stName);
    };
}

/* 面の方面 (「王寺・奈良方面」など) を、その駅から先の主な駅で決める (奈良で「王寺・奈良方面」と出ていた。2026-12) */
const NEWLINE_BOARD_HUBS = {
    hanwa:    ["天王寺", "鳳", "日根野", "和歌山"],
    kanku:    ["日根野", "関西空港"],
    hagoromo: ["鳳", "東羽衣"],
    yamatoji: ["JR難波", "天王寺", "王寺", "奈良", "木津"],
    nara:     ["木津", "宇治", "京都"],
    higashi:  ["新大阪", "放出", "久宝寺"],
    kusatsu:  ["草津", "貴生川", "柘植"]
};
/* その先 (線路図の外・直通の先) の行き先を足す方面 */
const NEWLINE_BOARD_BEYOND = {
    "yamatoji|1": "加茂", "yamatoji|-1": "", "hanwa|-1": "大阪", "higashi|-1": "大阪", "nara|-1": "奈良",
    "kusatsu|-1": "京都", "kanku|-1": "天王寺", "hagoromo|-1": "天王寺"
};
if (typeof depBoardPanelInfo === "function") {
    const prevInfo = depBoardPanelInfo;
    depBoardPanelInfo = function (name, key) {
        const r = prevInfo(name, key);
        const [fam, ds] = key.split("|"), d = Number(ds);
        const hubs = NEWLINE_BOARD_HUBS[fam];
        const pos = depBoardPos(fam, name);
        if (!hubs || pos === undefined) return r;
        const ahead = hubs.filter(h => { const p = depBoardBranchPos(fam, h); return p !== undefined && h !== name && (p - pos) * d > 0; })
                          .sort((a, b) => (depBoardBranchPos(fam, a) - depBoardBranchPos(fam, b)) * d);
        const extra = NEWLINE_BOARD_BEYOND[key];
        let names = ahead.slice(0, 1).concat(ahead.length > 1 ? [ahead[ahead.length - 1]] : []);
        if (extra && names.indexOf(extra) < 0 && extra !== name) names = names.length ? [names[0], extra] : [extra];
        if (!names.length) return r;
        const to = names.join("・") + "方面";
        r.label = [to, depBoardEn(to)];
        return r;
    };
}

/* ------------------------------------------------------------------ 新しい線区の行先の受け皿 (2026-12)
   運転整理・折り返しで行先を決め直すとき、本線向けの決め方のままだと 大和路線の列車に尼崎・草津のような
   本線の行先が付いていた (利用者の指摘「JR難波で草津行きが生まれた」)。阪和線 (js/38o-hanwa.js) と同じく、
   その線区の上ではその線区で折り返せる駅を行先にする。向きは線路の向き (_Up = インデックスの大きい方) */
const NEWLINE_TURN_ENDS = {
    yamatoji:   { up: ["王寺", "奈良"], down: ["天王寺", "JR難波"] },
    nara:       { up: ["宇治", "京都"], down: ["木津"] },
    higashi:    { up: ["放出", "久宝寺"], down: ["新大阪"] },
    umeda_n:    { up: ["新大阪"], down: ["大阪"] },
    loop_e:     { up: ["京橋", "天王寺"], down: ["大阪"] },
    loop_w:     { up: ["天王寺"], down: ["西九条", "大阪"] },
    sakurajima: { up: ["桜島"], down: ["西九条"] },
    kusatsu:    { up: ["貴生川", "柘植"], down: ["草津"] }
};
function newLineCtxKey(trackId) {
    const L = typeof branchLineOfTrack === "function" ? branchLineOfTrack(trackId) : null;
    return L && L.isNew && NEWLINE_TURN_ENDS[L.key] ? L.key : null;
}
function newLineFallbackDest(dir, startName, trackId) {
    const key = newLineCtxKey(trackId), E = NEWLINE_TURN_ENDS[key];
    const up = (trackDirOf(trackId) || dir) === 1;
    const L = BRANCH_LINE_BY_KEY[key];
    const here = lineStationIdx(key, startName);
    const list = (up ? E.up : E.down).filter(n => {
        const p = lineStationIdx(key, n);
        return n !== startName && (here === undefined || p === undefined || (p - here) * (up ? 1 : -1) > 0);
    });
    return list.length ? list[0] : (up ? E.up[E.up.length - 1] : E.down[E.down.length - 1]);
}
function newLineDestOk(startName, dest, dir, trackId) {
    const g = globalThis.game;
    if (!dest || dest === startName) return false;
    const key = newLineCtxKey(trackId);
    const idx = lineStationIdx(key, startName);
    if (!g || !g.trackMgr || idx === undefined) return true;
    return lineReachable(g.trackMgr.blocks, lineTrackId(trackId, dir) || trackId, idx, lineEndForBeyond(dest, trackId) || dest);
}
(function () {
    const prevFb = Spawner.prototype.fallbackTerminal;
    Spawner.prototype.fallbackTerminal = function (dir, startName, trackId) {
        if (!newLineCtxKey(trackId)) return prevFb.call(this, dir, startName, trackId);
        return newLineFallbackDest(dir, startName, trackId);
    };
    const prevSan = Spawner.prototype.sanitizeDestination;
    Spawner.prototype.sanitizeDestination = function (dest, dir, startName, type, trackId) {
        if (!newLineCtxKey(trackId)) return prevSan.call(this, dest, dir, startName, type, trackId);
        if (newLineDestOk(startName, dest, dir, trackId)) return dest;
        return newLineFallbackDest(dir, startName, trackId);
    };
    const prevDest = Spawner.prototype.getDestination;
    Spawner.prototype.getDestination = function (type, dir, startName, trackId) {
        if (!newLineCtxKey(trackId)) return prevDest.call(this, type, dir, startName, trackId);
        const d = prevDest.call(this, type, dir, startName, trackId);
        return newLineDestOk(startName, d, dir, trackId) ? d : newLineFallbackDest(dir, startName, trackId);
    };
})();

/* ------------------------------------------------------------------ 環状線を一周する快速の行先 (2026-12 利用者の指摘)
   阪和線の関空快速・紀州路快速と大和路線の大和路快速・区間快速・快速は、天王寺から環状線を一周して天王寺へ戻り、
   そのまま阪和線・大和路線の次の下りになる。内部の行先は京橋 (京橋で次の下りの枠を受け持つ) だが、京橋止まりではないので
   画面 (列車の札・列車情報・発車標) には「天王寺」と出す */
function newLineLoopRun(t) {
    if (!t || t.dest !== "京橋") return false;
    if (t.hanwaLoopUp || t.hanwaKind) return true;
    if (t.yjKind && t.yjKind !== "local") return true;
    return t.type === "快速" && !!(typeof branchLineOfTrack === "function" && branchLineOfTrack(t.trackId) && branchLineOfTrack(t.trackId).isNew);
}
if (typeof trainDestLabel === "function") {
    const prevDL = trainDestLabel;
    trainDestLabel = function (t) {
        if (newLineLoopRun(t)) return "天王寺";
        return prevDL(t);
    };
} else {
    trainDestLabel = function (t) { return newLineLoopRun(t) ? "天王寺" : (t && t.dest) || ""; };
}

/* 環状線の上の列車の行先の表記 (2026-12 利用者の指摘): 京橋行き・桜島方面以外は「内回り」「外回り」と出す
   (環状運転の普通・環状線を一周する快速。どちらも天王寺・大阪行きと出すと見分けにくい)。向きは走っている線路の向き
   (BRANCH_LINES の loop_e: _Up 外回り / _Down 内回り、loop_w: _Up 内回り / _Down 外回り) */
function loopCircleLabel(t) {
    const L = t && typeof branchLineOfTrack === "function" ? branchLineOfTrack(t.trackId) : null;
    if (!L || (L.key !== "loop_e" && L.key !== "loop_w")) return null;
    if (t.dest === "京橋" && !newLineLoopRun(t)) return null;            // 京橋止まり
    if (SAKURAJIMA_PLACES.indexOf(t.dest) >= 0 || t.type === "回送" || t.type === "特急" || t.type === "貨物") return null;
    // 環状線の外へ抜ける列車 (加茂・奈良・関西空港・和歌山行きなど) はその行先のまま
    if (LOOP_PLACES.indexOf(t.dest) < 0 && !newLineLoopRun(t)) return null;
    return /_Up$/.test(t.trackId) ? L.upName : L.downName;
}
{
    const prevDL2 = trainDestLabel;
    trainDestLabel = function (t) {
        const c = loopCircleLabel(t);
        return c || prevDL2(t);
    };
}

/* 天王寺11番・12番から内回りに出る快速 (行先を寺田町まで伏せている間) の行先は「大阪環状線」 */
{
    const prevDL3 = trainDestLabel;
    trainDestLabel = function (t) {
        if (t && t.type === "快速" && (t.hanwaFinalDest || t.yjFinalDest)) return "大阪環状線";
        return prevDL3(t);
    };
}
