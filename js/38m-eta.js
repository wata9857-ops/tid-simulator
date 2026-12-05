/* 到着・発車の見込み (ETA)、着く番線の見込み、発車標の並び (利用者の指摘 ④ 2026-12)。

   ■ 以前の見込み
     編成検索 (js/44-tid-duty.js)・駅情報 (js/46-tid-station.js)・発車標 (js/21-ui-board.js) が
     それぞれ別の式で「1閉塞 BLOCK_RUN_SEC 秒 + 停車1回 30〜40秒」と数えていた。
     実際の列車は 15秒ごとの Tick で動くので 48秒の閉塞は 60秒かかり、そこへ続行の信号待ち・
     待避・停車の延びが重なる。1日走らせて測ると (tools/check_eta.js)、
       旧 (編成検索) 偏り +9.3分・平均誤差 9.5分 (15〜40分先は +7.9分)
     と、どの見込みも実際よりずっと早く着くことになっていた。
     番線は「いまの在線のまま」findFreeLane で決めていたので、着くころには空いている番線・
     先に着く列車がふさぐ番線を見ていなかった。発車標は「近い順」に並べていたので、
     待避駅で新快速を待つ普通が先発に出ていた。

   ■ いまの見込み (etaSnapshot)
     全部の列車の見込みを1度にまとめて作り、3つの画面で同じものを使う。
       1. 走る時間 … 種別 × 線区 × 時間帯 (朝夕のラッシュ / それ以外) ごとに、1閉塞の所要と
                      停車駅での所要を実測した値 (ETA_CALIB。信号待ち・続行の減速を含む平均)。
                      道筋は trainRouteAhead (列車の動きと同じ分岐・合流の決まり) でたどる。
       2. いまの状態 … 走行中は残りの時間、停車中は残りの停車時分、抑止・信号待ちは待った長さ、
                      指令の抑止・運転見合わせの区間が前にあれば公表している再開見込みを足す。
       3. 待避 … 普通・快速が待避駅 (PASSING_STATIONS で、その線路に2線以上ある駅) に停まるとき、
                  後ろから来る格上の列車が、発車の判定 (js/13-train-hold.js の checkHold の 3.) と同じ
                  範囲に迫る見込みなら、その列車が出ていくまで待つ (「通過待ち」「待ち合わせ」)。
       4. 続行 … 同じ線路の前の列車より先には着けない (前の列車の着く時刻 + 1閉塞)。
                  前から順に決めるので、遅れは後ろへ伝わる。
     番線 (etaLaneOf) は、駅ごとに着く順に、実際の着発番線の選び方 (Train.findFreeLane。
     進路・種別と時間帯の使い分け・折返線・下待 などの決まりをすべて含む) を、着く時刻に
     まだ残っている列車 (いま在線している列車の発車の見込み・先に着く列車) で番線をふさいだ形で呼ぶ。
     指令の着発番線変更の予約があればそれを使う。

   ★見込みの元の値 (ETA_CALIB) は tools/check_eta.js の「校正」の行から取った (seed 20260922 の1日)。
     走り方 (BLOCK_RUN_SEC・停車時分・待避の決まり) を変えたら測り直すこと。 */

/* 種別|線区 → [1閉塞 (昼), 1閉塞 (朝夕), 停車駅のブロックの所要 − 停車時分 (昼), 同 (朝夕)] [秒]
   線区: in = 内側線 / out = 外側線 (複線区間を含む) / kosei / fukuchi / tozai / ako / other */
const ETA_CALIB = {
    "普通|in": [66, 67, 84, 88], "普通|out": [58, 57, 91, 82], "普通|kosei": [54, 54, 62, 65],
    "普通|fukuchi": [64, 59, 85, 96], "普通|tozai": [62, 60, 74, 83], "普通|ako": [64, 63, 96, 82],
    "快速|in": [64, 64, 77, 67], "快速|out": [58, 55, 99, 98], "快速|fukuchi": [56, 55, 80, 74],
    "快速|tozai": [56, 60, 67, 67],
    "新快速|out": [49, 47, 64, 63], "新快速|kosei": [44, 43, 45, 43],
    "特急|out": [53, 49, 46, 54], "特急|kosei": [41, 44, 46, 46], "特急|fukuchi": [46, 55, 46, 46],
    "回送|out": [55, 53], "回送|in": [70, 70], "回送|kosei": [53, 52], "回送|tozai": [52, 52],
    "臨時|out": [60, 54], "貨物|out": [60, 57], "貨物|kosei": [59, 54], "貨物|other": [68, 60]
};
const ETA_HORIZON_STATIONS = 40;      // 1本の列車の見込みを出す駅の数

function etaGroup(tid) {
    if (/_In$/.test(tid || "")) return "in";
    if (/_Out$/.test(tid || "")) return "out";
    const m = /^(Kosei|Fukuchi|Tozai|Ako)/.exec(tid || "");
    return m ? m[1].toLowerCase() : "other";
}
function etaRush(sec) { const h = (sec / 3600) % 24; return (h >= 7 && h < 9.5) || (h >= 17 && h < 20); }
/** Tick (15秒) に切り上げた基本の所要 (実測の無い種別・線区の代わり) */
function etaBaseRun(type) {
    const r = BLOCK_RUN_SEC[type] || BLOCK_RUN_SEC["普通"];
    return Math.ceil(r / CONFIG.TICK_SEC) * CONFIG.TICK_SEC + 6;
}
function etaCal(type, tid) {
    return ETA_CALIB[type + "|" + etaGroup(tid)] || (etaGroup(tid) !== "out" && ETA_CALIB[type + "|out"]) || null;
}
/** 1閉塞の所要の見込み [秒] */
function etaRun(type, tid, at) {
    const c = etaCal(type, tid);
    return c ? c[etaRush(at) ? 1 : 0] : etaBaseRun(type);
}
/** 停車駅のブロックの所要の、停車時分を除いた分 [秒] (発車して隣の閉塞へ入るまで) */
function etaStopExtra(type, tid, at) {
    const c = etaCal(type, tid);
    const run = etaRun(type, tid, at);
    /* 実測の平均には待避・続行の待ちが入っている。待避と続行は別に見込むので、
       走る時間を超えた分は半分だけ使う (tools/check_eta.js で偏りが 0 に近くなるように合わせた) */
    if (c && c.length >= 4) return run + Math.max(0, c[etaRush(at) ? 3 : 2] - run) * 0.5;
    return run + 10;
}
/** その駅の停車時分 (move() と同じ決まり) */
function etaDwell(t, name) {
    if (t.type === "貨物" || t.type === "臨時") {
        return name === "吹田貨" ? 780 : (["姫路", "神戸", "京都", "ひめじ別所", "鷹取", "西大路"].indexOf(name) >= 0 ? 420 : 300);
    }
    const i = STATION_MAP[name];
    const st = (i !== undefined && STATIONS[i] && STATIONS[i].name === name) ? STATIONS[i] : null;
    return (st && st.stopTime) || 60;
}

/** 従側の画面の列車 (MirrorTrain) にはメソッドが無いので、本物の処理を借りる */
function etaCall(t, fn, args, over) {
    let self = (typeof t[fn] === "function") ? Object.create(t) : Object.assign(Object.create(Train.prototype), t);
    if (over) Object.assign(self, over);
    try { return Train.prototype[fn].apply(self, args); } catch (e) { return null; }
}
function etaStObj(n) {
    const i = STATION_MAP[n];
    return (i !== undefined && STATIONS[i] && STATIONS[i].name === n) ? STATIONS[i] : { name: n, stopTime: 60 };
}
/** その駅 (その線路) で停まるか。行先・線区の端の打ち切りの駅は停まる */
function etaStopsAt(t, name, tid) {
    if (name === t.dest || (typeof lineEndForBeyond === "function" && lineEndForBeyond(t.dest) === name)) return true;
    return !!etaCall(t, "shouldStop", [etaStObj(name)], { trackId: tid });
}

/** 運転見合わせ・指令の抑止がいつ解けるかの見込み [秒] (公表している再開見込み) */
function etaSuspendRemain(game) {
    const now = game.currentTime;
    let r = 0;
    const act = game.incidents && game.incidents.active;
    if (act && act.length && typeof incidentKnownRemain === "function") {
        act.forEach(inc => { r = Math.max(r, incidentKnownRemain(inc, now) || 0); });
    }
    if (!r && game.isEmergency && game.emergencyState) r = game.emergencyState.timer || 0;
    return Math.max(180, r || 600);
}

/** いまのブロックを出るまでの残り [秒] */
function etaRemainHere(game, t, now) {
    const tid = t.turnbackTrack || t.trackId;
    const tm = Math.max(0, t.timer || 0);
    const run = etaRun(t.type, tid, now);
    let rem;
    if (t.state === "running") rem = tm;
    else if (t.state === "stopped") rem = tm + etaStopExtra(t.type, tid, now);
    else if (t.state === "turning_back") rem = tm + run + 60;
    else rem = tm + run;                                    // holding / waiting_start
    if (t.state === "holding" && t.stuckTime > 0) rem += Math.min(t.stuckTime, 300) * 0.5;
    if (t.isManuallySuspended) rem += etaSuspendRemain(game);
    if (t.minorTrouble && t.troubleInfo) rem += Math.max(0, t.troubleInfo.timer || 0);
    return rem;
}

/** 1本の列車の、待避・続行を見ない見込み */
function etaFreePlan(game, t, now) {
    const plan = { train: t, stops: [] };
    const tm = game.trackMgr;
    const route = trainRouteAhead(game, t, ETA_HORIZON_STATIONS);
    const rem = etaRemainHere(game, t, now);
    let enter = now + rem, pos = 1;                          // pos 番目の閉塞に入る時刻
    let suspAdded = !!t.isManuallySuspended;
    route.forEach(r => {
        if (r.blocks === 0) {
            // いま居る駅 (まだ発車していない列車だけ)
            if (t.state === "running") return;
            const stops = t.state !== "holding" || etaStopsAt(t, r.name, r.trackId);
            const run = etaRun(t.type, r.trackId, now);
            plan.stops.push({ name: r.name, trackId: r.trackId, idx: r.idx, blocks: 0, here: true, stops: stops,
                              term: r.name === t.dest, arr: now, leave: now + rem,
                              dep: Math.max(now, now + rem - run), lane: t.lane, waitFor: null });
            return;
        }
        // 前に運転見合わせ・抑止の区間があれば、解けるまで待つ
        if (!suspAdded && (tm.isSuspended(r.trackId, r.idx, t) || tm.isSuspended(r.trackId, r.idx - t.dir, t))) {
            enter += etaSuspendRemain(game); suspAdded = true;
        }
        const run = etaRun(t.type, r.trackId, enter);
        const arr = enter + (r.blocks - pos) * run;
        const term = r.name === t.dest;
        const stops = etaStopsAt(t, r.name, r.trackId);
        const blockSec = (stops && !term) ? etaDwell(t, r.name) + etaStopExtra(t.type, r.trackId, arr) : run;
        const leave = arr + blockSec;
        plan.stops.push({ name: r.name, trackId: r.trackId, idx: r.idx, blocks: r.blocks, here: false, stops: stops,
                          term: term, arr: arr, leave: leave, dep: stops ? Math.max(arr, leave - run) : arr,
                          lane: null, waitFor: null });
        enter = leave; pos = r.blocks + 1;
    });
    return plan;
}

/** plan の k 番目の駅から後ろを delta 秒ずらす (発車だけずらすときは fromLeave) */
function etaShift(plan, k, delta, fromLeave) {
    if (!(delta > 0)) return;
    for (let j = k; j < plan.stops.length; j++) {
        const s = plan.stops[j];
        if (j === k && fromLeave) { s.leave += delta; s.dep += delta; continue; }
        if (!s.here) s.arr += delta;
        s.leave += delta; s.dep += delta;
    }
}

/** 待避駅で S が待つ相手になりうる種別か (js/13-train-hold.js の checkHold の 3. と同じ) */
function etaOvertakeTypes(S, name, tid) {
    let tt = ["快速", "新快速", "特急", "貨物", "回送", "臨時"];
    const i = STATION_MAP[name];
    if (i !== undefined && STATIONS[i] && STATIONS[i].name === name && i > STATION_MAP["西明石"] && i < STATION_MAP["草津"]) {
        if (/_In$/.test(tid)) tt = ["快速"];
        else if (S.type === "快速" && /_Out$/.test(tid)) tt = ["特急", "貨物", "回送", "臨時"];
    }
    return tt;
}
function etaPriority(t, tid, name) {
    let p = PRIORITY[t.type] || 0;
    if (t.type === "普通" && /^(Up|Down)_In$/.test(tid)) {
        const i = STATION_MAP[name];
        if (i !== undefined && i >= STATION_MAP["高槻"] && i <= STATION_MAP["京都"]) p = PRIORITY["快速"];
    }
    return p;
}

/**
 * 全部の列車の見込み。同じ時刻のあいだは作り直さない。
 *   { at, plans: Map(列車 → { train, stops: [{ name, trackId, idx, blocks, here, stops, term,
 *                                                 arr, dep, leave, lane, waitFor }] }),
 *     byStation: { 駅名: [{ plan, e }] } }
 *   arr … その駅のブロックに入る (着く) 時刻 / dep … 発車する時刻 / leave … 次の閉塞へ入る時刻
 *   waitFor … その駅で待つ列車 { train, trainNo, type, kind: "通過待ち" | "待ち合わせ" }
 */
function etaSnapshot(game) {
    const now = game.currentTime;
    if (game._etaSnap && game._etaSnap.at === now && game._etaSnap.n === game.trains.length) return game._etaSnap;
    const plans = new Map();
    const live = game.trains.filter(t => t && t.dir && t.state !== "finished" && t.state !== "in_depot" &&
                                         t.type !== "留置" && !t.overnightStable);
    live.forEach(t => { try { plans.set(t, etaFreePlan(game, t, now)); } catch (e) { /* 見込みを出せない列車は出さない */ } });

    // 駅|線路 → [{ plan, e }]
    const byKey = {};
    plans.forEach(p => p.stops.forEach(e => { (byKey[e.name + "|" + e.trackId] || (byKey[e.name + "|" + e.trackId] = [])).push({ plan: p, e: e }); }));

    // ---- 待避: 普通・快速が待避駅で格上の列車に先を譲る
    plans.forEach(P => {
        const S = P.train;
        if (S.type !== "普通" && S.type !== "快速") return;
        for (let k = 0; k < P.stops.length; k++) {
            const e = P.stops[k];
            if (!e.stops || e.term || PASSING_STATIONS.indexOf(e.name) < 0) continue;
            const blk = (game.trackMgr.blocks[e.trackId] || [])[e.idx];
            if (!blk || blk.lanes.length < 2) continue;
            const types = etaOvertakeTypes(S, e.name, e.trackId);
            const myP = etaPriority(S, e.trackId, e.name);
            const strict = ["米原", "草津", "京都", "姫路"].indexOf(e.name) >= 0;
            const look = Math.ceil(UNITS_PER_STATION * (strict ? 5 : 3));
            const cands = (byKey[e.name + "|" + e.trackId] || []).filter(x => {
                const F = x.plan.train;
                return F !== S && F.dir === S.dir && !x.e.here && x.e.arr > e.arr && types.indexOf(F.type) >= 0 &&
                       (PRIORITY[F.type] || 0) > myP && !(F.stuckTime > 30);
            }).sort((a, b) => a.e.arr - b.e.arr);
            for (const x of cands) {
                const F = x.plan.train;
                const runF = etaRun(F.type, e.trackId, x.e.arr);
                // 発車しようとする時刻に、F がこの駅の手前 look 閉塞の内 (かつ6分以内) に来ているか
                if (x.e.arr - e.leave > Math.min(360, look * runF)) break;
                let similar = false;
                try { similar = typeof stopPatternSimilar === "function" && stopPatternSimilar(S, F); } catch (er) { similar = false; }
                if (similar) continue;
                const need = x.e.leave + runF;
                if (need > e.leave) {
                    etaShift(P, k, need - e.leave, true);
                    e.waitFor = { train: F, trainNo: F.trainNo, type: F.type, kind: x.e.stops ? "待ち合わせ" : "通過待ち" };
                }
            }
        }
    });

    // ---- 続行: 同じ線路の前の列車より先には着けない (前の列車から順に決める)
    const lines = {};
    plans.forEach(p => {
        const t = p.train;
        const k = (t.turnbackTrack || t.trackId) + "|" + t.dir;
        (lines[k] || (lines[k] = [])).push(p);
    });
    Object.keys(lines).forEach(k => {
        const L = lines[k];
        L.sort((a, b) => (b.train.currBlockIndex - a.train.currBlockIndex) * a.train.dir);
        for (let n = 1; n < L.length; n++) {
            const lead = L[n - 1], F = L[n];
            const idx = {};
            lead.stops.forEach((e, j) => { idx[e.name + "|" + e.trackId] = j; });
            for (let j = 0; j < F.stops.length; j++) {
                const e = F.stops[j];
                const lj = idx[e.name + "|" + e.trackId];
                if (lj === undefined || e.here) continue;
                const le = lead.stops[lj];
                // 前の列車がここまでに F に先を譲るなら、そこから先は前後が入れ替わる
                if (lead.stops.slice(0, lj + 1).some(x => x.waitFor && x.waitFor.train === F.train)) break;
                const runF = etaRun(F.train.type, e.trackId, e.arr);
                const runL = etaRun(lead.train.type, e.trackId, le.arr);
                const needArr = (le.here ? now : le.arr) + runF - e.arr;
                if (needArr > 0) etaShift(F, j, needArr, false);
                const needLeave = le.leave + runL - e.leave;
                if (needLeave > 0) etaShift(F, j, needLeave, true);
            }
        }
    });

    const byStation = {};
    plans.forEach(p => p.stops.forEach(e => { (byStation[e.name] || (byStation[e.name] = [])).push({ plan: p, e: e }); }));
    const snap = { at: now, n: game.trains.length, plans: plans, byStation: byStation, lanesDone: {}, game: game };
    game._etaSnap = snap;
    return snap;
}

/**
 * その駅に着く列車の番線を、着く順に決める (etaLaneOf から呼ぶ)。
 * 着く時刻にまだ在線している列車 (発車の見込みより前) と、先に着いた列車で番線をふさいだ形で
 * findFreeLane を呼ぶ。満線なら、ふだん使う番線のうちいちばん早く空く番線を待つ。
 */
function etaStationLanes(snap, name) {
    if (snap.lanesDone[name]) return;
    snap.lanesDone[name] = true;
    const game = snap.game, now = snap.at;
    const list = (snap.byStation[name] || []);
    const busy = {};                                         // 線路|レーン → [{ from, to, t }]
    const add = (tid, l, from, to, t) => { (busy[tid + "|" + l] || (busy[tid + "|" + l] = [])).push({ from: from, to: to, t: t }); };
    // いま在線している列車 (すべての線路)
    const leaveOf = (t) => {
        const p = snap.plans.get(t);
        const h = p && p.stops.find(s => s.here && s.name === name);
        if (h) return h.leave;
        if (t.state === "running") return now + Math.max(0, t.timer || 0);
        return Infinity;                                     // 留置・見込みの無い列車は居続ける
    };
    const blocksOf = {};
    list.forEach(x => { if (!blocksOf[x.e.trackId]) blocksOf[x.e.trackId] = stationBlockOn(game, x.e.trackId, name); });
    Object.keys(blocksOf).forEach(tid => {
        const b = blocksOf[tid];
        if (b) b.lanes.forEach((o, l) => { if (o) add(tid, l, now, leaveOf(o), o); });
    });
    const upcoming = list.filter(x => !x.e.here).sort((a, b) => a.e.arr - b.e.arr);
    const hour = (at) => (at / 3600) % 24;
    upcoming.forEach(x => {
        const e = x.e, t = x.plan.train, tid = e.trackId;
        const blk = blocksOf[tid];
        if (!blk) return;
        const res = t.trackChangeReservation;
        let lane = -1;
        if (res && res.status === "pending" && res.stationName === name && res.targetTrackId === tid) lane = res.targetLane;
        if (lane < 0) {
            const fake = Object.create(blk);
            fake.lanes = blk.lanes.map((o, l) => {
                const B = busy[tid + "|" + l];
                const hit = B && B.find(iv => iv.from <= e.arr + 1 && iv.to > e.arr);
                return hit ? hit.t : null;
            });
            const g2 = Object.create(game); g2.currentTime = e.arr;
            const r = etaCall(t, "findFreeLane", [fake, tid], { trackId: tid, turnbackTrack: null, game: g2, stuckTime: 0 });
            lane = (typeof r === "number") ? r : -1;
            if (lane < 0) {
                // 満線: ふだん使う番線のうち、いちばん早く空く番線を待つ
                const pref = stationPreferredLanes(name, tid, t.type, hour(e.arr), "arrive") || [];
                let best = pref.length ? pref[0] : 0, bt = Infinity;
                pref.forEach(l => {
                    const B = busy[tid + "|" + l] || [];
                    const free = B.reduce((m, iv) => (iv.to > e.arr ? Math.max(m, iv.to) : m), e.arr);
                    if (free < bt) { bt = free; best = l; }
                });
                lane = best;
            }
        }
        e.lane = lane;
        add(tid, lane, e.arr, e.leave, t);
    });
}

/** その駅でその列車が入る番線のレーン番号 (いま居るならいまのレーン) */
function etaLaneOf(snap, e) {
    if (!e) return null;
    if (e.here) return e.lane;
    if (e.lane === null) etaStationLanes(snap, e.name);
    return e.lane;
}
/** その駅でその列車が入る番線の名前 (「4」「上待」など) */
function etaPlatformOf(snap, e) {
    const l = etaLaneOf(snap, e);
    if (l === null || l === undefined || l < 0) return null;
    if (typeof isFreightTerminalTrack === "function" && isFreightTerminalTrack(e.trackId)) return freightTerminalLaneLabel(e.trackId, l);
    return displayPlatformLabel(e.name, e.trackId, l);
}

/** 列車のこれからの駅ごとの見込み (編成検索の「これから」の表) */
function etaTrainRows(game, t) {
    const snap = etaSnapshot(game);
    const p = snap.plans.get(t);
    if (!p) return [];
    return p.stops.filter(e => !e.here).map(e => ({
        name: e.name, at: e.arr, dep: e.dep, stops: e.stops, term: e.term,
        platform: e.stops ? etaPlatformOf(snap, e) : null,
        note: e.waitFor ? e.waitFor.trainNo + " (" + e.waitFor.type + ") の" + e.waitFor.kind : ""
    }));
}

/* ================================================================== 発車標

   JR西日本の駅の LCD の発車標にならって、方面ごとに
     先発・次発・次々発 … 種別 (色の帯)・時刻・行先・両数・のりば・備考
   を並べ、先発の下に停車駅の案内を流す。
   並びは「発車の見込み」の順 (待避で後から出る普通は、先に出る新快速の後ろ)。
   備考は「遅れ約N分」「通過待ち」「待ち合わせ」「当駅始発」など。
   ★他の機能が備考を足すときは DEP_BOARD_REMARK_HOOKS に関数を足す
     (fn(train, 駅名, game) → 文字列 または null。Aシート など)。 */
const DEP_BOARD_REMARK_HOOKS = [];
const DEP_BOARD_ROW_LABELS = ["先発", "次発", "次々発", "　"];
const DEP_BOARD_TYPE_STYLE = {
    "新快速": { bg: "#0068B7", fg: "#FFFFFF" },
    "快速": { bg: "#F08300", fg: "#000000" },
    "丹波路快速": { bg: "#FFD600", fg: "#000000" },
    "特急": { bg: "#D7000F", fg: "#FFFFFF" },
    "普通": { bg: "#111111", fg: "#FFFFFF", bd: "#FFFFFF" },
    "臨時": { bg: "#2E8B57", fg: "#FFFFFF" },
    "回送": { bg: "#555555", fg: "#FFFFFF" },
    "貨物": { bg: "#6B4A18", fg: "#FFFFFF" }
};
/** 線区の記号と色 (JR西日本の路線記号) */
function depBoardLineMark(tid) {
    if (/^Kosei/.test(tid)) return { s: "B", c: "#00A7DB" };
    if (/^Fukuchi/.test(tid)) return { s: "G", c: "#F6AA00" };
    if (/^Tozai/.test(tid)) return { s: "H", c: "#E4007F" };
    return { s: "A", c: "#0072BC" };
}
/** 方面の呼び方 (日本語・英語) */
function depBoardDirLabel(tid) {
    const up = trackDirOf(tid) === 1;
    if (/^Kosei/.test(tid)) return up ? ["近江今津・敦賀方面", "for Ōmi-Imazu, Tsuruga"] : ["山科・京都方面", "for Yamashina, Kyōto"];
    if (/^Fukuchi/.test(tid)) return up ? ["尼崎・大阪方面", "for Amagasaki, Ōsaka"] : ["宝塚・新三田方面", "for Takarazuka, Shin-Sanda"];
    if (/^Tozai/.test(tid)) return up ? ["京橋・放出・木津方面", "for Kyōbashi, Hanaten, Kizu"] : ["北新地・尼崎方面", "for Kitashinchi, Amagasaki"];
    if (/^Ako/.test(tid)) return up ? ["相生・姫路方面", "for Aioi, Himeji"] : ["播州赤穂方面", "for Banshū-Akō"];
    return up ? ["大阪・京都方面", "for Ōsaka, Kyōto"] : ["三ノ宮・姫路方面", "for Sannomiya, Himeji"];
}
function depBoardClock(sec) {
    const s = Math.max(0, Math.round(sec));
    return Math.floor(s / 3600) % 24 + ":" + String(Math.floor((s % 3600) / 60)).padStart(2, "0");
}
function depBoardCars(t) {
    return (t.vehicles || []).reduce((n, v) => n + (v && v.cars ? v.cars : 0), 0);
}

/** 停車駅の案内の文 (見込みの道筋から作る) */
function depBoardStopsText(snap, p, fromName) {
    const t = p.train;
    const k = p.stops.findIndex(e => e.name === fromName);
    const rest = p.stops.slice(k + 1);
    if (!rest.length) return "";
    const stopNames = rest.filter(e => e.stops).map(e => e.name);
    const end = rest[rest.length - 1];
    const reaches = end.term || end.name === t.dest || (typeof lineEndForBeyond === "function" && lineEndForBeyond(t.dest) === end.name);
    const destTxt = t.dest + (reaches || end.name === t.dest ? "" : " (" + end.name + "から先は線路図の外)");
    let s;
    if (stopNames.length === rest.length) s = "この列車は、" + (reaches ? t.dest + "まで" : end.name + "まで") + "の各駅に止まります。";
    else s = "この列車の停車駅は、" + stopNames.join("、") + "です。";
    if (!reaches) s += " (" + destTxt + ")";
    const w = rest.find(e => e.waitFor && e.stops && !e.term);
    if (w) s += " この列車は" + w.name + "で" + (w.waitFor.type === "貨物" || w.waitFor.type === "回送" ? "列車" : w.waitFor.type) +
                (w.waitFor.kind === "待ち合わせ" ? "と待ち合わせをします。" : "の通過を待ちます。");
    return s;
}

/**
 * 駅の発車標の中身。方面 (向き) ごとに、発車の見込みの順に並べる。
 *   [{ dir, trackId, label: [日本語, 英語], mark, rows: [{ train, dep, sched, typeLabel, colorKey, dest, cars,
 *                                                         platform, delayMin, notes: [...], stopsText, infoText }] }]
 */
function departureBoardData(game, stName, maxRows) {
    const snap = etaSnapshot(game);
    const ft = (typeof FREIGHT_TERMINALS !== "undefined") ? FREIGHT_TERMINALS[stName] : null;
    const dirs = { "1": [], "-1": [] };
    (snap.byStation[stName] || []).forEach(x => {
        const t = x.plan.train, e = x.e;
        if (!e.stops || e.term) return;
        if (ft ? ["貨物", "臨時"].indexOf(t.type) < 0 : PASSENGER_TYPES.indexOf(t.type) < 0) return;
        if (t.dest === stName) return;
        const d = trackDirOf(e.trackId) || t.dir;
        (dirs[String(d)] || (dirs[String(d)] = [])).push(x);
    });
    const out = [];
    [1, -1].forEach(d => {
        const L = (dirs[String(d)] || []).sort((a, b) => a.e.dep - b.e.dep).slice(0, maxRows || 4);
        const tid0 = L.length ? L[0].e.trackId : (d === 1 ? "Up_In" : "Down_In");
        const rows = L.map((x, i) => {
            const t = x.plan.train, e = x.e;
            const delayMin = Math.floor((t.delayTime || 0) / 60);
            const notes = [];
            if (delayMin >= 1) notes.push("遅れ約" + delayMin + "分");
            if (e.waitFor) notes.push(e.waitFor.kind);
            if (e.here && !t.hasDeparted) notes.push("当駅始発");
            if (t.isManuallySuspended) notes.push("抑止中");
            if (typeof isEventSpecialTrain === "function" && isEventSpecialTrain(t)) notes.push("臨時");
            DEP_BOARD_REMARK_HOOKS.forEach(fn => { try { const r = fn(t, stName, game); if (r) notes.push(r); } catch (er) { /* 備考の付け足しの失敗は無視 */ } });
            // 定刻 = 見込み − 遅れ (遅れは備考に出す)
            const sched = e.dep - (delayMin >= 1 ? delayMin * 60 : 0);
            let info = "";
            if (e.waitFor) {
                const by = (e.waitFor.type === "貨物" || e.waitFor.type === "回送") ? "列車" : e.waitFor.type;
                info = e.waitFor.kind === "待ち合わせ"
                    ? "この列車は当駅で" + by + "と待ち合わせをします。" + by + "が先に発車します。"
                    : "この列車は当駅で" + by + "の通過を待ちます。";
            }
            return {
                train: t, dep: e.dep, sched: sched, label: DEP_BOARD_ROW_LABELS[i] || "",
                typeLabel: (t.type === "特急" ? (t.trainNo || "特急") : trainTypeLabel(t)),
                colorKey: trainColorKey(t), dest: t.dest, cars: depBoardCars(t),
                platform: etaPlatformOf(snap, e), delayMin: delayMin, notes: notes,
                here: !!e.here, stopsText: i === 0 ? depBoardStopsText(snap, x.plan, stName) : "", infoText: info
            };
        });
        out.push({ dir: d, trackId: tid0, label: depBoardDirLabel(tid0), mark: depBoardLineMark(tid0), rows: rows });
    });
    return out;
}

/** 発車標の1行 */
function depBoardRowHtml(r) {
    const esc = escapeLogHtml;
    const st = DEP_BOARD_TYPE_STYLE[r.colorKey] || DEP_BOARD_TYPE_STYLE[r.train.type] || DEP_BOARD_TYPE_STYLE["臨時"];
    const typeLong = r.typeLabel.length >= 5;
    const pl = r.platform === null || r.platform === undefined ? "−" : String(r.platform);
    const plLong = pl.length > 2;
    const noteHtml = r.notes.map(n => {
        const cls = /^遅れ/.test(n) ? "is-delay" : /待/.test(n) ? "is-wait" : "";
        return `<span class="dbd-note ${cls}">${esc(n)}</span>`;
    }).join("");
    return `<div class="dbd-row${r.label === "先発" ? " is-first" : ""}">` +
        `<div class="dbd-c dbd-order">${esc(r.label)}</div>` +
        `<div class="dbd-c dbd-type"><span class="dbd-chip${typeLong ? " is-long" : ""}" style="background:${st.bg};color:${st.fg};` +
        `${st.bd ? "border-color:" + st.bd + ";" : ""}">${esc(r.typeLabel)}</span></div>` +
        `<div class="dbd-c dbd-time">${esc(depBoardClock(r.sched))}</div>` +
        `<div class="dbd-c dbd-dest${r.dest.length >= 5 ? " is-long" : ""}">${esc(r.dest)}</div>` +
        `<div class="dbd-c dbd-cars">${r.cars ? r.cars + "<small>両</small>" : ""}</div>` +
        `<div class="dbd-c dbd-plat${plLong ? " is-long" : ""}">${esc(pl)}</div>` +
        `<div class="dbd-c dbd-notes">${noteHtml}</div></div>`;
}

/** 方面1つぶんの見出し */
function depBoardHeadHtml(panel, stDisplay) {
    const esc = escapeLogHtml;
    return `<div class="dbd-head"><span class="dbd-mark" style="background:${panel.mark.c}">${esc(panel.mark.s)}</span>` +
        `<span class="dbd-dir"><b>${panel.dir === 1 ? "上り" : "下り"} ${esc(panel.label[0])}</b><small>${esc(panel.label[1])}</small></span>` +
        `<span class="dbd-st"><b>${esc(stDisplay)}</b><small>Departures</small></span></div>` +
        `<div class="dbd-cols"><span class="dbd-order"></span><span class="dbd-type">種別<small>Type</small></span>` +
        `<span class="dbd-time">時刻<small>Time</small></span><span class="dbd-dest">行先<small>For</small></span>` +
        `<span class="dbd-cars">両数<small>Cars</small></span><span class="dbd-plat">のりば<small>Track</small></span>` +
        `<span class="dbd-notes">備考<small>Remarks</small></span></div>`;
}

/** 方面1つぶんの全体 (見出し・行・停車駅の案内)。compact は Super-TID の駅情報の中に出す小さい版 (流さない) */
function depBoardPanelHtml(panel, stDisplay, opts) {
    const o = opts || {};
    const esc = escapeLogHtml;
    const rows = panel.rows;
    let body;
    if (!rows.length) body = '<div class="dbd-empty">この方面の発車予定はありません。</div>';
    else {
        const first = rows[0];
        const msg = [first.infoText, first.stopsText].filter(Boolean).join("　");
        const line = o.compact ? `<div class="dbd-msg is-static"><span class="dbd-msg-tag">停車駅</span><span class="dbd-msg-text">${esc(msg)}</span></div>`
                               : `<div class="dbd-msg"><span class="dbd-msg-tag">停車駅</span><span class="dbd-msg-view"><span class="dbd-msg-text" style="animation-duration:${Math.max(12, msg.length * 0.32).toFixed(0)}s">${esc(msg)}</span></span></div>`;
        body = depBoardRowHtml(first) + line + rows.slice(1).map(depBoardRowHtml).join("");
    }
    return `<div class="dep-board${o.compact ? " is-compact" : ""}">` + depBoardHeadHtml(panel, stDisplay) + body + `</div>`;
}
