/* 百済タ・安治川口タの貨物列車と、徳庵 (近畿車輛) の甲種輸送の走る道 (2026-12 利用者の指摘)。

   以前は、百済タ行きは吹田タで線路図の外へ出たことにして消し、安治川口タ行きは構内が無いので安治川口駅の
   1線に20分止めていて、後ろがつかえていた。どちらも本物の着発線 (js/03-stations.js の FREIGHT_TERMINALS) に着ける。

     百済タ     … 吹田タ → (城東貨物線・神崎川信号場) → 南吹田〜淡路のあいだでおおさか東線 → 放出 → 衣摺加美北
                    → (正覚寺信号場。新加美は通らない) → 大和路線の平野 → 百済タ。帰りはその逆
     安治川口タ … 吹田タ → 北方貨物線 → 新大阪 → 梅田貨物線 (うめきた) → 西九条 → 桜島線 → 安治川口タ。帰りはその逆
     甲種輸送   … 徳庵 → 放出 → おおさか東線 → (神崎川信号場) → 吹田貨。機関車は先に吹田貨から単機で行く

   線路図に無い短い貨物線は FREIGHT_LINKS で、駅でない所どうしをつなぐ (run 秒かけて走る)。
   途中で運転見合わせ (線路閉鎖を含む) があれば、発車する前のターミナルで抑止する。 */

const _fkU = UNITS_PER_STATION;
const FREIGHT_KUDARA_POS = FREIGHT_TERMINALS["百済タ"].pos, FREIGHT_SUITA_POS = FREIGHT_TERMINALS["吹田タ"].pos;
const _fkNorth = (t) => t.dest !== "百済タ" && t.dest !== "安治川タ";
/* from の at の閉塞から、to の toIdx の閉塞へ。dir は移ったあとの向き。at・toIdx は閉塞の番号 (駅は3の倍数) */
const FREIGHT_LINKS = [
    { from: "Frt_Suita_Down", at: FREIGHT_SUITA_POS, to: "Higashi_Up", toIdx: 49 * _fkU + 1, run: 240, ok: t => t.dest === "百済タ", via: "吹田タ〜淡路" },
    { from: "Down_Hoppo", at: 50 * _fkU, to: "Higashi_Up", toIdx: 49 * _fkU + 1, run: 240, ok: t => t.dest === "徳庵" && !!t.workRun, via: "吹田〜淡路" },
    { from: "Higashi_Up", at: 60 * _fkU + 1, to: "Yamatoji_Down", toIdx: 61 * _fkU + 1, run: 45, merge: true, ok: t => t.dest === "百済タ", via: "衣摺加美北〜平野" },
    { from: "Yamatoji_Up", at: 61 * _fkU + 1, to: "Higashi_Down", toIdx: 60 * _fkU + 1, run: 45, merge: true, ok: t => t.type === "貨物" && t.startName === "百済タ" && _fkNorth(t), via: "平野〜衣摺加美北" },
    { from: "Higashi_Down", at: 49 * _fkU + 2, to: "Frt_Suita_Up", toIdx: FREIGHT_SUITA_POS, run: 60, ok: t => t.type === "貨物" && _fkNorth(t), via: "淡路〜吹田タ" },
    { from: "Higashi_Down", at: 49 * _fkU + 2, to: "Up_Hoppo", toIdx: 50 * _fkU, run: 60, ok: t => t.dest === "吹田貨" && !!t.workRun, via: "淡路〜吹田" }
];
/** 発車するターミナルから、行先 (または吹田タ) までに通る閉塞 [線路, はじめ, おわり] */
function freightSouthPath(from, dest) {
    if (from === "吹田タ" && dest === "百済タ")
        return [["Higashi_Up", 49 * _fkU + 1, 60 * _fkU + 1], ["Yamatoji_Down", FREIGHT_KUDARA_POS, 61 * _fkU + 1]];
    if (from === "吹田タ" && dest === "安治川タ")
        return [["Down_Hoppo", 48 * _fkU, FREIGHT_SUITA_POS - 1], ["UmedaN_Down", 47 * _fkU, 48 * _fkU],
                ["UmedaS_Up", 47 * _fkU, 53 * _fkU], ["Sakurajima_Up", 53 * _fkU, FREIGHT_TERMINALS["安治川タ"].pos]];
    if (from === "百済タ") return [["Yamatoji_Up", FREIGHT_KUDARA_POS, 61 * _fkU + 1], ["Higashi_Down", 49 * _fkU + 2, 60 * _fkU + 1]];
    if (from === "安治川タ")
        return [["Sakurajima_Down", 53 * _fkU, FREIGHT_TERMINALS["安治川タ"].pos], ["UmedaS_Down", 47 * _fkU, 53 * _fkU],
                ["UmedaN_Up", 47 * _fkU, 48 * _fkU], ["Up_Hoppo", 48 * _fkU, FREIGHT_SUITA_POS - 1]];
    return null;
}
/** 貨物の行先へ、いまの線路から行けるか (lineReachable から)。貨物の行先でなければ false */
function freightLinkReach(trackId, fromIdx, dest) {
    if (dest === "百済タ") {
        if (trackId === "Higashi_Up") return fromIdx <= 60;
        return trackId === "Yamatoji_Down" && fromIdx >= 60 && fromIdx <= 62;
    }
    if (dest === "安治川タ") return /^(Down_Hoppo|UmedaN_Down|UmedaS_Up)$/.test(trackId) || (trackId === "Sakurajima_Up" && fromIdx <= 54);
    if (UMEDA_FREIGHT_NORTH.indexOf(dest) >= 0) {
        if (/^(Higashi_Down|Sakurajima_Down|UmedaS_Down|UmedaN_Up)$/.test(trackId)) return true;
        return trackId === "Yamatoji_Up" && fromIdx >= 60 && fromIdx <= 62;
    }
    return false;
}

(function () {
    const wait = (t, sec, why) => { t.state = "holding"; t.timer = sec; t.freightWaitWhy = why || null; };
    /* ターミナルで抑止するか。見合わせている線区の呼び名を返す */
    const heldBy = (t) => {
        const path = freightSouthPath(freightTerminalOfTrack(t.trackId), t.dest);
        if (!path) return null;
        const tm = t.game.trackMgr;
        for (const [tid, a, b] of path) for (let i = a; i <= b; i++) if (tm.isSuspended(tid, i, t))
            return /Hoppo/.test(tid) ? "北方貨物線" : ((branchLineOfTrack(tid) || {}).name || trackLabelOf(tid));
        return null;
    };
    const clearMerge = (t, L) => {                       // 本線へ出るとき、後ろから来る列車の前へ割り込まない (3分まで待つ)
        if (!L.merge || (t._fkWait || 0) > 180) return true;
        const dir = trackDirOf(L.to), B = t.game.trackMgr.blocks[L.to];
        for (let k = 1; k <= 2; k++) { const b = B[L.toIdx - dir * k]; if (b && b.lanes.some(x => x && x !== t)) return false; }
        return true;
    };
    const step = (t) => {
        const g = t.game;
        if (isFreightTerminalTrack(t.trackId)) {
            const why = heldBy(t);
            if (why) {
                if (!t.freightHeld) {
                    t.freightHeld = true;
                    g.ui.updateBanner(`【貨物】${t.trainNo} は${why}の運転見合わせのため、${FREIGHT_TERMINALS[freightTerminalOfTrack(t.trackId)].name}で抑止します。`, "banner-orange");
                }
                wait(t, 30, why + "の運転見合わせ");
                return true;
            }
            if (t.freightHeld) {
                t.freightHeld = false; t.freightWaitWhy = null;
                g.ui.updateBanner(`【貨物】${t.trainNo} の抑止を解除しました。${FREIGHT_TERMINALS[freightTerminalOfTrack(t.trackId)].name}を発車します。`, "banner-blue");
            }
        }
        const L = FREIGHT_LINKS.find(x => x.from === t.trackId && x.at === t.currBlockIndex && x.ok(t));
        if (!L) return false;
        const key = L.from + "@" + L.at;
        if (t._fkRun !== key) { t._fkRun = key; t._fkWait = 0; wait(t, L.run); return true; }   // 線路図に無い貨物線を走る時間
        let to = L.to, idx = L.toIdx, lane = -1;
        const b = g.trackMgr.blocks[to][idx];
        const dest = trackDirOf(to);
        if (!g.trackMgr.isSuspended(to, idx, t) && clearMerge(t, L)) {
            lane = b.freightTerminal ? freightTerminalLaneFor(b, _fkIntent(t, b.freightTerminal)) : b.lanes.indexOf(null);
        }
        // 吹田タの着発線が空かないときは、5分待って北方貨物線へ抜ける (吹田タ止まりでない列車)
        if (lane < 0 && b.freightTerminal && t._fkWait > 300 && t.dest !== "吹田タ" && t.dest !== "大阪タ") {
            const h = g.trackMgr.blocks.Up_Hoppo[idx + 1];
            if (h && h.lanes[0] === null) { to = "Up_Hoppo"; idx = idx + 1; lane = 0; }
        }
        if (lane < 0) { t._fkWait += 15; wait(t, 15); return true; }
        const nb = g.trackMgr.blocks[to][idx];
        freeOwnLane(g.trackMgr.blocks[t.trackId][t.currBlockIndex].lanes, t);
        t.trackId = to; t.currBlockIndex = idx; t.lane = lane; t.dir = dest; nb.lanes[lane] = t;
        t.turnbackTrack = null; t._fkRun = null; t.freightWaitWhy = null; t.stuckTime = 0;
        t.hasDeparted = true; t.hasStoppedAtCurrent = false;
        g.freightStats = g.freightStats || { arrivals: {}, departures: {} };
        g.freightStats.links = g.freightStats.links || {};
        g.freightStats.links[L.via] = (g.freightStats.links[L.via] || 0) + 1;
        if (nb.freightTerminal) { t.arriveFreightTerminal(nb.freightTerminal); return true; }
        t.terminalWork = null;
        if (blockStationName(nb) === t.dest || nb.hoppoStationName === t.dest) {
            t.state = "stopped"; t.hasStoppedAtCurrent = true; t.isFinalStop = true; t.timer = 15;
            if (!t.nextAction || t.nextAction === "turnback") t.nextAction = "remove";
            return true;
        }
        t.state = "running"; t.timer = t.calcTravelTime();
        return true;
    };
    const _fkIntent = (t, key) => (t.dest === key || t.dest === "大阪タ") ? "dest" : "through";
    const prev = Train.prototype.move;
    Train.prototype.move = function () {
        if ((this.type === "貨物" || (this.workRun && this.type === "臨時")) && step(this)) return;
        return prev.apply(this, arguments);
    };

    /* 放出の1・3番 (おおさか東線) は、夜を明かす編成が朝までふさぐ。貨物は、同じ向きの学研都市線の番線 (2・4番) が
       空いていればそこを通る (早朝の百済タ行きが放出の手前で1時間近く止まっていた) */
    const prevLane = Train.prototype.findFreeLane;
    Train.prototype.findFreeLane = function (block, toTrack) {
        const lane = prevLane.apply(this, arguments);
        if (lane >= 0 || !block || (this.type !== "貨物" && !this.workRun) || !/^Higashi_/.test(toTrack || this.trackId) ||
            blockStationName(block) !== "放出") return lane;
        const want = this.dir === 1 ? "2" : "4";
        return block.lanes.findIndex((x, l) => x === null && String(platformLabelOf("放出", block.trackId, l)) === want);
    };

    /* 徳庵 ⇔ 吹田貨 の甲種輸送と単機 */
    const baseLegs = kourinLegs;
    kourinLegs = function (from, to) {
        if (from === "徳庵" && to === "吹田貨") return [{ from: from, dest: to, dir: -1, track: "Tozai_Down" }];
        if (from === "吹田貨" && to === "徳庵") return [{ from: from, dest: to, dir: -1, track: "Down_Hoppo" }];
        return baseLegs(from, to);
    };
    const baseReach = OperationsManager.prototype.canReach;
    OperationsManager.prototype.canReach = function (t) {
        if (t.workRun && (t.dest === "徳庵" || t.dest === "吹田貨") && /^(Tozai|Higashi)_|^Down_Hoppo$/.test(t.trackId)) return true;
        if (t.type === "貨物" && (t.dest === "百済タ" || t.dest === "安治川タ") &&
            (t.dir === -1 || isFreightTerminalTrack(t.trackId) || /^(Higashi|UmedaS|Sakurajima)_/.test(t.trackId))) return true;   // 本線・北方貨物線を吹田タ・新大阪の方へ
        return baseReach.call(this, t);
    };
})();
