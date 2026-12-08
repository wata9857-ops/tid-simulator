/* 新線 (阪和線・関空線・羽衣線・大和路線・奈良線・大阪環状線・桜島線・おおさか東線・草津線・梅田貨物線) の
   指令パッド・臨時・保守工事 (2026-12 利用者の指摘)。

   ■ 指令パッド … 抑止の駅・運転見合わせの区間・行先の候補に新線の駅を入れる。
   ■ 工臨・単機回送・事業用列車 (js/38h・38k) の行き方
       奈良方面・紀伊方面 (大和路線・奈良線・阪和線・関空線・環状線・桜島線) へは 本線 → 新大阪 → 梅田貨物線 (うめきた) を通る。
       学研都市線の放出より先へは JR東西線 (尼崎) ではなく おおさか東線 (新大阪 → 放出) を通る。
       戻りも同じ道 (新大阪で向きを変えて本線へ)。
   ■ 夜の保守工事 … 新線の区間も作業の候補にする (NIGHT_WORK_SITES)。 */

const NEWLINE_OPS_HUBS = ["新大阪", "放出", "天王寺"];
let NL_OPS_G = null;
/* 本体 (js/39-boot.js の const game) は globalThis に載らないので、列車を足すときに控えておく */
(function () {
    const prev = GameSystem.prototype.addTrain;
    GameSystem.prototype.addTrain = function () { NL_OPS_G = this; return prev.apply(this, arguments); };
})();
function nlOpsGame() { return (typeof game !== "undefined" && game) || globalThis.game || NL_OPS_G; }

function nlOpsIsNew(name) {
    const L = BRANCH_LINE_BY_KEY[routeLineOf(name)];
    return !!(L && L.isNew);
}
/** 学研都市線の放出より先 (おおさか東線から入る) */
function nlOpsTozaiEast(name) {
    if (routeLineOf(name) !== "tozai") return false;
    const p = routePosOf(name), h = routePosOf("放出");
    return p !== null && h !== null && p >= h;
}
/** lineReachable と同じだが、乗り移りはその行先を受け付けるもの (LINE_JUNCTIONS の dests) だけをたどる。
    junction=false なら同じ線路の上だけ */
function nlOpsReach(B, trackId, fromIdx, dest, junction) {
    const seen = {};
    const q = [[trackId, fromIdx]];
    while (q.length) {
        const [tid, at] = q.shift();
        if (seen[tid + "@" + at]) continue;
        seen[tid + "@" + at] = true;
        const blks = B[tid], dir = trackDirOf(tid);
        if (!blks || !dir) continue;
        for (let i = at; i >= 0 && i * UNITS_PER_STATION < blks.length; i += dir) {
            const b = blks[i * UNITS_PER_STATION];
            if (!b || b.x === -1000) break;
            if (isRealStationBlock(b) && blockStationName(b) === dest) return true;
            if (!junction) continue;
            const ok = (j) => !j.dests || j.dests.indexOf(dest) >= 0;
            LINE_JUNCTIONS.forEach(j => { if (j.at === i && j.from === tid && ok(j)) q.push([j.to, i]); });
            LINE_TURNS.forEach(u => { if (u.at === i && u.from === tid && ok(u)) q.push([u.to, u.toAt !== undefined ? u.toAt : i]); });
        }
    }
    return false;
}
/** a から b へ向きを変えずに行ける線路 (新線の線路を先に)。無ければ null */
function nlOpsTrack(a, b) {
    const g = nlOpsGame();
    const B = g && g.trackMgr ? g.trackMgr.blocks : null;
    if (!B) return null;
    const ids = Object.keys(B).filter(tid => trackDirOf(tid));
    const isNewTrack = (tid) => { const L = branchLineOfTrack(tid); return !!(L && L.isNew); };
    // 学研都市線・おおさか東線へはおおさか東線を先に (梅田貨物線から環状線・大和路線を回って木津から入らない)
    const east = (nlOpsTozaiEast(b) && lineStationIdx("yamatoji", b) === undefined && lineStationIdx("nara", b) === undefined) || routeLineOf(b) === "higashi";
    const pref = east ? { Higashi_Down: -3, Higashi_Up: -2, UmedaN_Down: -1 } : { UmedaN_Down: -3, Higashi_Down: -2, Higashi_Up: -1 };
    const tozaiOk = (tid) => /^Tozai_/.test(tid) && nlOpsTozaiEast(a);      // 学研都市線の中は乗り移らずに行けるときだけ
    ids.sort((p, q) => ((pref[p] || 0) - (pref[q] || 0)) || ((isNewTrack(p) ? 0 : 1) - (isNewTrack(q) ? 0 : 1)));
    for (const tid of ids) {
        if (!isNewTrack(tid) && !tozaiOk(tid) && !(a === "新大阪" && pref[tid])) continue;
        const k = B[tid].findIndex(x => isRealStationBlock(x) && blockStationName(x) === a);
        if (k < 0) continue;
        if (nlOpsReach(B, tid, Math.round(k / UNITS_PER_STATION), b, !/^Tozai_/.test(tid))) return tid;
    }
    return null;
}

(function () {
    if (typeof kourinLegs !== "function") return;
    const prev = kourinLegs;
    const one = (a, b) => {
        if (!(nlOpsIsNew(a) || nlOpsIsNew(b) || nlOpsTozaiEast(a) || nlOpsTozaiEast(b))) {
            const r = prev(a, b);           // 本線どうしは本線を
            return r && r.length === 1 ? r : null;
        }
        const t = nlOpsTrack(a, b);
        return t ? [{ from: a, dest: b, dir: trackDirOf(t), track: t }] : null;
    };
    kourinLegs = function (from, to) {
        if (!from || !to || from === to) return null;
        const touches = nlOpsIsNew(from) || nlOpsIsNew(to) ||
            (nlOpsTozaiEast(to) && routeLineOf(from) !== "tozai") || (nlOpsTozaiEast(from) && routeLineOf(to) !== "tozai");
        if (!touches) return prev(from, to);
        // 草津線は草津で本線とつながる
        const hubs = (routeLineOf(from) === "kusatsu" || routeLineOf(to) === "kusatsu") ? ["草津"] : NEWLINE_OPS_HUBS;
        const search = (a, depth, used) => {
            const d = one(a, to);
            if (d) return d;
            if (!depth) return null;
            for (const hub of hubs) {
                if (hub === a || hub === to || used.indexOf(hub) >= 0) continue;
                const x = one(a, hub), y = x && search(hub, depth - 1, used.concat([hub]));
                if (x && y) return x.concat(y);
            }
            return null;
        };
        return search(from, 2, [from]) || prev(from, to);
    };
})();

/* ---------------------------------------------------------------- 指令パッドの駅・行先 */
(function () {
    const newStations = () => {
        const out = [];
        BRANCH_LINES.filter(L => L.isNew).forEach(L => Object.values(L.stations).forEach(n => { if (out.indexOf(n) < 0) out.push(n); }));
        return out;
    };
    if (typeof dispatchAllStations === "function") {
        const prev = dispatchAllStations;
        dispatchAllStations = function () {
            const out = prev.apply(this, arguments);
            newStations().forEach(n => { if (out.indexOf(n) < 0) out.push(n); });
            return out;
        };
    }
    if (typeof dispatchDestinationCandidates === "function" && typeof NEWLINE_TURN_ENDS !== "undefined") {
        const prev = dispatchDestinationCandidates;
        // 新線で折り返せる駅 (行先の表示に使う駅) と 関西空港・和歌山・東羽衣・桜島 などの終点
        const extra = ["天王寺", "鳳", "日根野", "熊取", "和歌山", "関西空港", "東羽衣", "JR難波", "王寺", "奈良",
                       "京都", "宇治", "城陽", "木津", "新大阪", "放出", "久宝寺", "大阪", "京橋", "西九条", "桜島",
                       "安治川口", "貴生川", "柘植"];
        dispatchDestinationCandidates = function () {
            const out = prev.apply(this, arguments);
            const off = typeof DISPATCH_OFF_DIAGRAM_DESTS !== "undefined" ? DISPATCH_OFF_DIAGRAM_DESTS : [];
            const firstOff = out.findIndex(n => off.indexOf(n) >= 0);
            const add = extra.filter(n => out.indexOf(n) < 0 && routePosOf(n) !== null);
            if (firstOff < 0) return out.concat(add);
            return out.slice(0, firstOff).concat(add, out.slice(firstOff));
        };
    }
})();

/* ---------------------------------------------------------------- 夜の保守工事の区間 */
if (typeof NIGHT_WORK_SITES !== "undefined" && BRANCH_LINE_BY_KEY.hanwa) {
    NIGHT_WORK_SITES.push(
        { line: "阪和線",       from: "鳳",       to: "和泉府中", tracks: ["Hanwa_Up", "Hanwa_Down"] },
        { line: "阪和線",       from: "熊取",     to: "和泉砂川", tracks: ["Hanwa_Up", "Hanwa_Down"] },
        { line: "大和路線",     from: "王寺",     to: "法隆寺",   tracks: ["Yamatoji_Up", "Yamatoji_Down"] },
        { line: "大和路線",     from: "久宝寺",   to: "八尾",     tracks: ["Yamatoji_Up", "Yamatoji_Down"] },
        { line: "奈良線",       from: "宇治",     to: "黄檗",     tracks: ["Nara_Up", "Nara_Down"] },
        { line: "おおさか東線", from: "放出",     to: "高井田中央", tracks: ["Higashi_Up", "Higashi_Down"] },
        { line: "大阪環状線",   from: "森ノ宮",   to: "玉造",     tracks: ["LoopE_Up", "LoopE_Down"] },
        { line: "大阪環状線",   from: "福島",     to: "野田",     tracks: ["LoopW_Up", "LoopW_Down"] },
        { line: "草津線",       from: "貴生川",   to: "三雲",     tracks: ["Kusatsu_Up", "Kusatsu_Down"] }
    );
    // 駅名が線路に無い区間は外す (線路図の駅名と合わないと閉鎖の区間を作れない)
    for (let i = NIGHT_WORK_SITES.length - 1; i >= 0; i--) {
        const s = NIGHT_WORK_SITES[i];
        if (!s.tracks.some(t => /^(Hanwa|Yamatoji|Nara|Higashi|Loop[EW]|Kusatsu)_/.test(t))) continue;
        if (routePosOf(s.from) === null || routePosOf(s.to) === null) NIGHT_WORK_SITES.splice(i, 1);
    }
}

/* 工臨・単機が途中の駅 (放出 など留置場のある駅) で構内に入って待ったあと、次の区間を決めた線路から出す。
   ★以前は留置場の面している線区 (放出なら学研都市線) から出てしまい、放出 → 新大阪 の区間が JR東西線を通って尼崎へ行っていた */
(function () {
    const prev = Train.prototype.tryDepotOut;
    Train.prototype.tryDepotOut = function (depotName, force, prepSec) {
        const want = this.state === "in_depot" && (this.workRun || this.workTrain) && this.trackId ? this.trackId : null;
        const L = want ? branchLineOfTrack(want) : null;
        if (!L || !L.isNew) return prev.apply(this, arguments);
        const saved = depotTrackId;
        depotTrackId = function (d, dir) { return dir === trackDirOf(want) ? want : saved.apply(this, arguments); };
        try { return prev.apply(this, arguments); } finally { depotTrackId = saved; }
    };
})();

/* 放出の おおさか東線 → 学研都市線 の連絡 (工臨・回送が 新大阪 → おおさか東線 → 放出 → 学研都市線 と走る。戻りは放出で向きを変える。
   学研都市線・JR東西線で輸送障害があったときの回送もここを通る)。ふだんの列車はこの行先を持たないので通らない */
if (BRANCH_LINE_BY_KEY.higashi && typeof TOZAI_STATIONS_MAP !== "undefined") {
    const hIdx = lineStationIdx("higashi", "放出");
    const east = Object.values(TOZAI_STATIONS_MAP).filter(n => {
        const p = routePosOf(n), h = routePosOf("放出");
        return routeLineOf(n) === "tozai" && p !== null && p > h && n !== "木津" && n !== "奈良" &&
               lineStationIdx("yamatoji", n) === undefined;
    });
    if (hIdx !== undefined) {
        LINE_JUNCTIONS.push({ at: hIdx, from: "Higashi_Up", to: "Tozai_Up", dests: east, nlOps: true });
    }
}
