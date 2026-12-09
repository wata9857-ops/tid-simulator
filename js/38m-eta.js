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
    if (name === t.dest || (typeof lineEndForBeyond === "function" && lineEndForBeyond(t.dest, t.trackId) === name)) return true;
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

   JR西日本の駅の LCD の発車標にならって、線区・方面ごとに1面ずつ
     先発・次発・次々発 … 種別 (色の帯)・時刻・行先・両数・のりば・備考
   を並べる。並びは「発車の見込み」の順 (待避で後から出る普通は、先に出る新快速の後ろ)。
   備考は「遅れ約N分」「通過待ち」「待ち合わせ」「当駅始発」など。
   ★線区・方面の分け方 (利用者の指摘 2026-12)
     いろいろな線が出る駅 (大阪・京都・尼崎・山科・相生 など) は、線ごとに別の発車標にする。
       京都 … 琵琶湖線 米原方面 / 湖西線 / JR京都線 大阪方面 / 嵯峨野線
       尼崎 … JR京都線 / JR神戸線 / JR宝塚線 / JR東西線
       大阪 … JR京都線 / JR神戸線 / JR宝塚線
     どの面が要るかは、その駅にホームのある線路 (stationBlockOn) と分岐線の駅の表から決める
     (depBoardPanelKeys)。列車をどの面に出すかは、その列車がこの駅から先に走る線で決める
     (depBoardRouteOf。分岐線の駅に近いうちに入る列車はその線の面、それ以外は本線の面)。
     列車が1本も無い面も、空の発車標として出す (夜中は「本日の運転は終了しました」)。
   ★停車駅の案内 (流れる行) は出さない (利用者の指摘 2026-12。狭い画面で読めないため)。
   ★他の機能が備考を足すときは DEP_BOARD_REMARK_HOOKS に関数を足す
     (fn(train, 駅名, game) → 文字列 または null。Aシート など)。 */
const DEP_BOARD_REMARK_HOOKS = [];
const DEP_BOARD_ROW_LABELS = ["先発", "次発", "次々発", "　"];
/* 種別の色。LED の発車標にならって、黒地に色の付いた字 (led) と細い枠で出す (利用者の指摘 2026-12)。
   bg / fg は以前の帯の色 (ほかで使うときのため残す) */
const DEP_BOARD_TYPE_STYLE = {
    "新快速": { bg: "#0068B7", fg: "#FFFFFF", led: "#4FB4FF" },
    "快速": { bg: "#F08300", fg: "#000000", led: "#FF9A1F" },
    "丹波路快速": { bg: "#FFD600", fg: "#000000", led: "#FFD84A" },
    "特急": { bg: "#D7000F", fg: "#FFFFFF", led: "#FF4A3D" },
    "普通": { bg: "#111111", fg: "#FFFFFF", bd: "#FFFFFF", led: "#F2F2F2" },
    "臨時": { bg: "#2E8B57", fg: "#FFFFFF", led: "#56E07A" },
    "回送": { bg: "#555555", fg: "#FFFFFF", led: "#B8B8B8" },
    "貨物": { bg: "#6B4A18", fg: "#FFFFFF", led: "#E0B060" }
};
/* 分岐線 (線路の名前の頭 → 線の名前・JR西日本の路線記号と色・方面)。本線は depBoardMainLine で決める */
const DEP_BOARD_BRANCH = {
    kosei:   { s: "B", c: "#00A7DB", name: "湖西線", up: "近江今津・敦賀方面", down: "山科・京都方面" },
    fukuchi: { s: "G", c: "#F6AA00", name: "JR宝塚線", up: "尼崎・大阪方面", down: "宝塚・新三田方面" },
    tozai:   { s: "H", c: "#E4007F", name: "JR東西線", up: "京橋・放出・木津方面", down: "北新地・尼崎方面" },
    sagano:  { s: "E", c: "#8E3E97", name: "嵯峨野線", up: "京都方面", down: "嵯峨嵐山・亀岡・園部方面" },
    ako:     { s: "A", c: "#0072BC", name: "赤穂線", up: "相生・姫路方面", down: "播州赤穂方面" }
};
/* 分岐線の列車を、分岐線の面に出す範囲 (この駅から、分岐線の最初の駅までの駅の数)。
   大阪の宝塚線 (塚口まで3駅)・京都の湖西線 (大津京まで2駅) を拾い、新大阪・西大路は拾わない */
const DEP_BOARD_LOOK = { kosei: 2, fukuchi: 3, tozai: 1, sagano: 1, ako: 1 };
/* 面の並び (本線上り・湖西線・本線下り・宝塚線・東西線・嵯峨野線・赤穂線) */
const DEP_BOARD_ORDER = ["main|1", "kosei|1", "main|-1", "fukuchi|-1", "fukuchi|1", "tozai|1", "tozai|-1",
                         "sagano|-1", "sagano|1", "kosei|-1", "ako|-1", "ako|1"];
/* 駅にホームが無くても、乗り入れる列車がふつうにある面 (列車が無い時間も空の発車標を出す) */
const DEP_BOARD_EXTRA = { "大阪": ["fukuchi|-1"], "京都": ["kosei|1"] };
/* 方面の英語 (見出しの下に小さく出す) */
const DEP_BOARD_EN = {
    "大阪": "Ōsaka", "京都": "Kyōto", "新大阪": "Shin-Ōsaka", "高槻": "Takatsuki", "草津": "Kusatsu", "米原": "Maibara",
    "長浜": "Nagahama", "敦賀": "Tsuruga", "三ノ宮": "Sannomiya", "明石": "Akashi", "姫路": "Himeji", "相生": "Aioi",
    "上郡": "Kamigōri", "近江今津": "Ōmi-Imazu", "山科": "Yamashina", "尼崎": "Amagasaki", "宝塚": "Takarazuka",
    "新三田": "Shin-Sanda", "京橋": "Kyōbashi", "放出": "Hanaten", "木津": "Kizu", "北新地": "Kitashinchi",
    "松井山手": "Matsuiyamate", "嵯峨嵐山": "Saga-Arashiyama", "亀岡": "Kameoka", "園部": "Sonobe", "播州赤穂": "Banshū-Akō"
};
const DEP_BOARD_MAIN_TRACKS = ["Up_In", "Up_Out", "Down_In", "Down_Out", "Up_Hoppo", "Down_Hoppo"];

/** 線路の名前 → 線の種類 ("main" / "kosei" / "fukuchi" / "tozai" / "ako" / "sagano") */
function depBoardFamily(tid) {
    return lineOfTrack(tid) || "main";
}
/** 分岐線の駅の表 (本線のインデックス → 駅名。js/03-stations.js) */
function depBoardBranchMap(fam) {
    const L = BRANCH_LINE_BY_KEY[fam];
    return L ? L.stations : null;
}
/** 分岐線の駅の位置 (本線のインデックスと同じ目盛り)。その線の駅でなければ undefined */
function depBoardBranchPos(fam, name) {
    const map = depBoardBranchMap(fam);
    if (!map) return undefined;
    for (const k in map) if (map[k] === name) return Number(k);
    return undefined;
}
/** 駅の位置 (分岐線の駅は分岐線の表、それ以外は本線の STATION_MAP) */
function depBoardPos(fam, name) {
    const p = fam !== "main" ? depBoardBranchPos(fam, name) : undefined;
    return p !== undefined ? p : STATION_MAP[name];
}
/** 方面の英語 (「京都・米原方面」→「for Kyōto, Maibara」) */
function depBoardEn(to) {
    const names = to.replace(/方面$/, "").split("・").map(n => DEP_BOARD_EN[n]).filter(Boolean);
    return names.length ? "for " + names.join(", ") : "";
}
/** 本線の面の線名と方面 (駅の位置で JR神戸線・JR京都線・琵琶湖線・北陸線・山陽線 を分ける) */
function depBoardMainLine(name, d) {
    const I = (n) => STATION_MAP[n], s = I(name);
    if (s === undefined) return { line: "本線", to: d === 1 ? "上り" : "下り" };
    if (d === 1) {
        if (s < I("姫路")) return { line: "山陽線", to: "姫路・大阪方面" };
        // 尼崎の上りは JR京都線 (JR東西線・宝塚線から大阪・京都へ向かう列車の面。実物の発車標と同じ)
        if (name === "尼崎") return { line: "JR京都線", to: "大阪・京都方面" };
        if (s < I("大阪")) return { line: "JR神戸線", to: s < I("三ノ宮") ? "三ノ宮・大阪方面" : "大阪・京都方面" };
        if (s < I("京都")) return { line: "JR京都線", to: s < I("高槻") ? "高槻・京都方面" : "京都方面" };
        if (s < I("米原")) return { line: "琵琶湖線", to: s < I("草津") ? "草津・米原方面" : "米原方面" };
        return { line: "北陸線", to: s < I("長浜") ? "長浜・敦賀方面" : "敦賀方面" };
    }
    if (s > I("米原")) return { line: "北陸線", to: "米原・京都方面" };
    if (s > I("京都")) return { line: "琵琶湖線", to: "京都・大阪方面" };
    if (s > I("大阪")) return { line: "JR京都線", to: s > I("高槻") ? "高槻・大阪方面" : "大阪方面" };
    if (s > I("姫路")) return { line: "JR神戸線", to: s > I("三ノ宮") ? "三ノ宮・姫路方面" : s > I("明石") ? "明石・姫路方面" : "姫路方面" };
    return { line: "山陽線", to: "相生・上郡方面" };
}
/** 面の見出し (線名・方面・記号・色) */
function depBoardPanelInfo(name, key) {
    const [fam, ds] = key.split("|"), d = Number(ds);
    if (fam === "main") {
        const m = depBoardMainLine(name, d);
        return { fam: fam, dir: d, line: m.line, label: [m.to, depBoardEn(m.to)], mark: { s: "A", c: "#0072BC" } };
    }
    // 面の見出しの無い線区 (2026-12 に足した線区で、まだ書いていないもの) は線名と向きだけ
    const L0 = BRANCH_LINE_BY_KEY[fam];
    const b = DEP_BOARD_BRANCH[fam] || { s: "", c: "#666666", name: L0 ? L0.name : fam,
        up: (L0 ? L0.upName : "") + "方面", down: (L0 ? L0.downName : "") + "方面" };
    let line = b.name, to = d === 1 ? b.up : b.down;
    // 天王寺の環状線ホーム: 内回りは寺田町・鶴橋・京橋へ、外回りは新今宮・西九条・大阪へ
    if (name === "天王寺" && fam === "loop_w") to = d === 1 ? "鶴橋・京橋方面" : "西九条・大阪方面";
    // 放出より先 (学研都市線) の駅
    if (fam === "tozai" && depBoardPos(fam, name) >= depBoardBranchPos("tozai", "放出")) {
        line = "学研都市線"; to = d === 1 ? "松井山手・木津方面" : "京橋・北新地方面";
    }
    return { fam: fam, dir: d, line: line, label: [to, depBoardEn(to)], mark: { s: b.s, c: b.c } };
}
/** その駅に要る面 (列車の有無によらない)。"線の種類|向き" の並び */
function depBoardPanelKeys(game, name) {
    const keys = [];
    const ft = (typeof FREIGHT_TERMINALS !== "undefined") ? FREIGHT_TERMINALS[name] : null;
    const has = (tid) => !!(game.trackMgr && game.trackMgr.blocks[tid] && stationBlockOn(game, tid, name));
    if (ft || DEP_BOARD_MAIN_TRACKS.some(has)) {
        const s = STATION_MAP[name];
        let lo = Infinity, hi = -Infinity;
        STATIONS.forEach((st, i) => { if (!st.branchOnly && !st.isSeparateLine) { lo = Math.min(lo, i); hi = Math.max(hi, i); } });
        if (s !== hi) keys.push("main|1");
        if (s !== lo) keys.push("main|-1");
    }
    Object.keys(DEP_BOARD_BRANCH).forEach(fam => {
        const map = depBoardBranchMap(fam);
        if (!map) return;
        const T = fam.charAt(0).toUpperCase() + fam.slice(1);
        const inMap = depBoardBranchPos(fam, name) !== undefined;
        if (!inMap && !has(T + "_Up") && !has(T + "_Down")) return;
        const pos = depBoardPos(fam, name);
        [1, -1].forEach(d => { if (Object.keys(map).some(k => (Number(k) - pos) * d > 0)) keys.push(fam + "|" + d); });
    });
    (DEP_BOARD_EXTRA[name] || []).forEach(k => { if (keys.indexOf(k) < 0) keys.push(k); });
    return keys;
}
/** 列車をどの面に出すか ("線の種類|向き")。p は見込みの道筋、k はこの駅の見込みの位置 */
function depBoardRouteOf(p, k, name) {
    const t = p.train, cur = p.stops[k];
    const dirOf = (e) => trackDirOf(e.trackId) || t.dir;
    /* ★はるかは京都の30番 (嵯峨野線の頭端式ホーム) に着くが、JR京都線を大阪方面へ走る列車。嵯峨野線の面に出さない (利用者の指摘 2026-12) */
    if (t.type === "特急" && /はるか/.test(t.trainNo || "")) return "main|" + (t.dir === 1 ? 1 : -1);
    const famCur = depBoardFamily(cur.trackId);
    // 分岐線の駅 (分岐する駅ではない) は、その線の面
    const next = p.stops.slice(k + 1);
    if (famCur !== "main" && depBoardBranchPos(famCur, name) !== undefined) {
        /* ★乗り入れの駅 (天王寺など) では、この駅から出ていく線の面に出す (阪和線・大和路線から環状線へ入る快速は環状線の面。
             以前は着いた線の面に出て、環状線の面が「発車予定はありません」になっていた。利用者の指摘 2026-12) */
        // 行先で別の線区へ移る列車 (LINE_JUNCTIONS。見込みの道筋がこの駅で切れていても)
        const jt = typeof lineJunctionTrack === "function" ? lineJunctionTrack(cur.trackId, depBoardBranchPos(famCur, name), t.dest) : null;
        if (jt && depBoardFamily(jt) !== famCur) return depBoardFamily(jt) + "|" + (trackDirOf(jt) || t.dir);
        const nf = next.length ? depBoardFamily(next[0].trackId) : famCur;
        if (nf !== famCur && nf !== "main" && depBoardBranchPos(nf, name) !== undefined) return nf + "|" + dirOf(next[0]);
        return famCur + "|" + dirOf(cur);
    }
    if (!next.length) return famCur + "|" + dirOf(cur);
    // 近いうちに分岐線の駅に入る列車は、その線の面
    const sPos = STATION_MAP[name];
    for (const n of next.slice(0, 4)) {
        const f = depBoardFamily(n.trackId);
        if (f === "main") continue;
        const np = depBoardBranchPos(f, n.name);
        if (np !== undefined && sPos !== undefined && Math.abs(np - sPos) <= (DEP_BOARD_LOOK[f] || 1)) return f + "|" + dirOf(n);
    }
    return depBoardFamily(next[0].trackId) + "|" + dirOf(next[0]);
}
/** 方面の呼び方 (日本語・英語)。線路の名前から */
function depBoardDirLabel(tid) {
    const fam = depBoardFamily(tid), d = trackDirOf(tid) === 1 ? 1 : -1;
    const B = DEP_BOARD_BRANCH[fam];
    const to = fam === "main" ? (d === 1 ? "大阪・京都方面" : "三ノ宮・姫路方面") : B ? (d === 1 ? B.up : B.down) : "";
    return [to, depBoardEn(to)];
}
function depBoardClock(sec) {
    const s = Math.max(0, Math.round(sec));
    return Math.floor(s / 3600) % 24 + ":" + String(Math.floor((s % 3600) / 60)).padStart(2, "0");
}
function depBoardCars(t) {
    return (t.vehicles || []).reduce((n, v) => n + (v && v.cars ? v.cars : 0), 0);
}

/**
 * 駅の発車標の中身。線区・方面ごとに、発車の見込みの順に並べる。列車の無い面も出す (rows が空)。
 *   [{ key, fam, dir, line, label: [日本語, 英語], mark, emptyText, maxRows,
 *      rows: [{ train, dep, sched, label, typeLabel, colorKey, dest, cars, platform, delayMin, notes: [...], here }] }]
 */
function departureBoardData(game, stName, maxRows) {
    const snap = etaSnapshot(game);
    const ft = (typeof FREIGHT_TERMINALS !== "undefined") ? FREIGHT_TERMINALS[stName] : null;
    const keys = depBoardPanelKeys(game, stName);
    const groups = {};
    keys.forEach(k => { groups[k] = []; });
    (snap.byStation[stName] || []).forEach(x => {
        const t = x.plan.train, e = x.e;
        if (!e.stops || e.term) return;
        if (ft ? ["貨物", "臨時"].indexOf(t.type) < 0 : PASSENGER_TYPES.indexOf(t.type) < 0) return;
        if (t.dest === stName) return;
        // 線路図の外が行先の列車は、線区の端の駅 (木津 など) で打ち切り (そこからは発車しない)
        if (typeof lineEndForBeyond === "function" && lineEndForBeyond(t.dest, t.trackId) === stName) return;
        const key = ft ? "main|" + (trackDirOf(e.trackId) || t.dir) : depBoardRouteOf(x.plan, x.plan.stops.indexOf(e), stName);
        if (!groups[key]) { groups[key] = []; keys.push(key); }     // 表に無い面 (乗り入れ) は足す
        groups[key].push(x);
    });
    const ord = (k) => { const i = DEP_BOARD_ORDER.indexOf(k); return i < 0 ? 99 : i; };
    keys.sort((a, b) => ord(a) - ord(b));
    const hour = ((snap.at / 3600) % 24 + 24) % 24;
    const emptyText = (hour >= 1 && hour < 4.5) ? "本日の運転は終了しました" : "ただいま、この方面の発車予定はありません";
    return keys.map(key => {
        const L = groups[key].sort((a, b) => a.e.dep - b.e.dep).slice(0, maxRows || 4);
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
            const k = x.plan.stops.indexOf(e);
            // 学研都市線 (JR東西線を含む)・福知山線 (JR宝塚線) の列車 … この駅の線路か面がその線
            const kf = key.split("|")[0], ef = depBoardFamily(e.trackId);
            const branchLine = ["tozai", "fukuchi"].indexOf(kf) >= 0 || ["tozai", "fukuchi"].indexOf(ef) >= 0;
            return {
                train: t, dep: e.dep, sched: sched, label: DEP_BOARD_ROW_LABELS[i] || "",
                typeLabel: (t.type === "特急" ? (t.trainNo || "特急") : trainTypeLabel(t)),
                colorKey: trainColorKey(t), dest: (typeof trainDestLabel === "function" ? trainDestLabel(t) : t.dest) || "", cars: depBoardCars(t),
                platform: etaPlatformOf(snap, e), delayMin: delayMin, notes: notes, here: !!e.here,
                // 普通は行先に「○○方面」を付けない (利用者の指摘 2026-12)
                // 学研都市線・福知山線の列車も「○○方面」を付けない (下の東西線経由・宝塚方面新三田だけ。利用者の指摘 2026-12)
                via: (t.type === "普通" || branchLine) ? "" : depBoardViaRoute(x.plan, k, stName, key),
                branchLine: branchLine,
                // 「東西線経由奈良」「東西線経由西明石」(どちらの発車標も。種別・行先の字数によらない)
                tozai: depBoardTozaiVia(x.plan, k, stName),
                // 新三田行きは、これから宝塚を通るなら「宝塚方面新三田」(宝塚方面の字はとても小さく。どちらの発車標も)
                tinyHub: (t.dest === "新三田" && x.plan.stops.slice(k + 1).some(s => s.name === "宝塚")) ? "宝塚" : ""
            };
        });
        const info = depBoardPanelInfo(stName, key);
        info.key = key; info.rows = rows; info.emptyText = emptyText; info.maxRows = maxRows || 4;
        info.kind = DEP_BOARD_MAJOR.indexOf(stName) >= 0 ? "lcd" : "led";     // 主要駅は液晶、それ以外は LED
        info.station = stName;
        return info;
    });
}

/* ------------------------------------------------------------------ 見た目 (実物の写真にならう。利用者の指摘 2026-12)
   ■ 主要駅 (DEP_BOARD_MAJOR) … 液晶の発車標 (hasshahyou.jpg / hasshahyou1-1.jpg)
       見出し: 路線記号の四角 + 線名 (英語の線名を下に小さく) | 方面 (大きな白字) + 「方面」+ 英語の方面
       欄の名前の行: 種別 Type | 遅れ Delay | 時刻 Departure Time | 行先 Destination | のりば Track
       行: 種別は色を塗った帯に白字 (特急は赤い帯に名前を2段) / 遅れは赤字 / 時刻は大きな淡い黄色 /
           行先は白字 / 両数 (写真には無いが、前回の決まりで残す) / のりばは大きな淡い黄色。行の間に細い灰色の線
   ■ それ以外の駅 … LED の電光掲示板 (hasshahyou2.jpg / hasshahyou2-2.jpg)
       見出し: のりばの番号 (大きな白字) + 路線記号 + 線名 | 方面 + 英語の方面
       欄の名前の行: 種別 Type | 列車名／乗車位置 Train Name/Boarding Position | 時刻 Departure Time | 行先 Destination | 遅れ Delay
       行: 種別は色の字 (新快速・特急=赤 / 快速=橙 / 普通=黄緑) / 乗車位置は「白△ 1〜12」(印と両数) /
           時刻は橙 / 行先は黄緑 / 遅れは赤。点の粗い LED に見えるよう、細かい点の模様を敷いて字を光らせる
   ■ どちらも、種別と行先は日本語と英語を交互に出す (CSS のアニメーション。動きを減らす設定では日本語のまま)
   ★写真の下の段の停車駅・ご案内の流れる行は出さない (利用者の指摘 2026-12) */
const DEP_BOARD_MAJOR = ["大阪", "新大阪", "京都", "尼崎", "三ノ宮", "神戸", "姫路", "西明石", "明石", "加古川", "芦屋",
                         "高槻", "山科", "草津", "米原", "敦賀", "京橋", "宝塚", "近江今津"];
/* 種別の色 (液晶 = 帯の色 / LED = 字の色) */
const DEP_BOARD_KIND_COLOR = {
    "新快速": { lcd: "#1A6FE0", led: "#FF4A2A" }, "快速": { lcd: "#F08300", led: "#FF9A1F" },
    "丹波路快速": { lcd: "#E5B800", led: "#FFB21F" }, "特急": { lcd: "#D7303C", led: "#FF4A2A" },
    "普通": { lcd: "#3A3F48", led: "#A8E83A" }, "臨時": { lcd: "#2E8B57", led: "#A8E83A" },
    "回送": { lcd: "#555555", led: "#C8C8C8" }, "貨物": { lcd: "#6B4A18", led: "#FFB21F" }
};
const DEP_BOARD_TYPE_EN = { "新快速": "Special Rapid", "快速": "Rapid", "丹波路快速": "Tambaji Rapid", "特急": "Ltd. Exp.",
                            "普通": "Local", "臨時": "Extra", "回送": "Out of Service", "貨物": "Freight", "区間快速": "Regional Rapid" };
const DEP_BOARD_LINE_EN = { "JR京都線": "JR Kyoto Line", "JR神戸線": "JR Kobe Line", "琵琶湖線": "Biwako Line", "湖西線": "Kosei Line",
                            "JR宝塚線": "JR Takarazuka Line", "JR東西線": "JR Tozai Line", "学研都市線": "Gakkentoshi Line",
                            "嵯峨野線": "Sagano Line", "赤穂線": "Ako Line", "北陸線": "Hokuriku Line", "山陽線": "Sanyo Line" };
/* 行先の英語 (方面の英語 DEP_BOARD_EN に足りないもの) */
const DEP_BOARD_DEST_EN = {
    "野洲": "Yasu", "西明石": "Nishi-Akashi", "網干": "Aboshi", "加古川": "Kakogawa", "須磨": "Suma", "神戸": "Kōbe",
    "近江塩津": "Ōmi-Shiotsu", "堅田": "Katata", "永原": "Nagahara", "守山": "Moriyama", "篠山口": "Sasayamaguchi",
    "福知山": "Fukuchiyama", "城崎温泉": "Kinosaki-Onsen", "豊岡": "Toyooka", "四条畷": "Shijōnawate", "京田辺": "Kyōtanabe",
    "同志社前": "Dōshishamae", "関西空港": "Kansai Airport", "鳥取": "Tottori", "金沢": "Kanazawa", "近江舞子": "Ōmi-Maiko",
    "彦根": "Hikone", "長岡京": "Nagaokakyō", "川西池田": "Kawanishi-Ikeda", "三田": "Sanda", "大津": "Ōtsu", "石山": "Ishiyama",
    "近江八幡": "Ōmi-Hachiman", "二条": "Nijō", "放出": "Hanaten", "上郡": "Kamigōri", "白浜": "Shirahama", "新宮": "Shingū"
};
function depBoardDestEn(name) { return DEP_BOARD_DEST_EN[name] || DEP_BOARD_EN[name] || ""; }
/** 日本語と英語を交互に出す (英語が無ければ日本語だけ。どちらも HTML) */
function depBoardAltHtml(ja, en) {
    if (!en) return ja;
    return `<span class="dbd-alt"><span class="dbd-ja">${ja}</span><span class="dbd-en">${en}</span></span>`;
}

/* ------------------------------------------------------------------ 字の大きさと幅 (利用者の指摘 2026-12)
   掲示板の字は、種別・行先・遅れ・両数も時刻の数字と同じ大きさ (--dbd-big)。小さくするのは「方面」の字だけ。
   長い種別 (特急の名前など)・行先・遅れは、実物の発車標のように横に詰めて (scaleX) 決まった幅に収める。
   列の幅が行ごとに変わらないので、列の間隔を等分にできる。 */
/* 列ごとの幅 (時刻の数字の大きさを 1 とした字の数) */
const DEP_BOARD_CAP = {
    lcd: { type: 5.6, delay: 3.6, time: 2.9, dest: 5.6, cars: 2.2, plat: 1.3 },
    led: { type: 3.6, pos: 3.6, time: 2.9, dest: 4.6, delay: 3.6, plat: 1.3 }
};
/** 字の幅 (全角 = 1、半角 = 0.62。少し広めに見積もって、字が欠けないようにする) */
function depBoardTextWidth(text) {
    let w = 0;
    for (const ch of String(text)) w += /[\x20-\x7e]/.test(ch) ? 0.62 : 1;
    return w;
}
/** 数字は時刻と同じ大きさ、ほかの字 (「遅れ約」「分」「両」) は「方面」と同じ小さな字 (0.6倍)。{ html, w } */
function depBoardUnitHtml(text, small) {
    // small … 数字以外の字の大きさ (既定 0.6。遅れは 0.5 で、2〜3桁の分でも「分」が見切れないように)
    const sz = small || 0.6;
    let html = "", w = 0;
    String(text).split(/([0-9]+)/).forEach((part, i) => {
        if (!part) return;
        // 幅は少し広めに見積もる (字体によって数字が広いことがあるので)
        if (i % 2) { html += `<span class="dbd-num">${part}</span>`; w += part.length * 0.68; }
        else { html += `<small class="dbd-unit"${sz !== 0.6 ? ` style="font-size:${sz}em"` : ""}>${escapeLogHtml(part)}</small>`; w += depBoardTextWidth(part) * sz * 1.05; }
    });
    return { html: html, w: w };
}
/**
 * 決まった幅 (cap 字ぶん) に収める。はみ出すときは横に詰める。
 *   html … 中身 / w … 中身の字の幅 / align … "left" | "center"
 */
function depBoardSqueezeHtml(html, w, cap, align) {
    const sx = w > cap ? Math.max(0.35, cap / w) : 1;
    return `<span class="dbd-sq${align === "left" ? " is-left" : align === "right" ? " is-right" : ""}" style="--w:${cap};--sx:${sx.toFixed(3)}"><span>${html}</span></span>`;
}

/* 主要駅の発車標の行先の「○○方面」(利用者の指摘 2026-12)。
   線区・向きごとの方面の駅 (向きの順)。行先がこの駅から見てその方面の駅より先なら、
   この駅と行先のあいだにある方面の駅のうち、いちばん行先に近い駅を「○○方面」として前に付ける。
     例: 大阪の上り … 野洲行き → 京都方面野洲 / 米原行き → 京都方面米原 / 敦賀行き → 米原方面敦賀
         大阪の下り … 網干行き → 姫路方面網干 / 西明石行き → 西明石 (方面の駅より手前) */
const DEP_BOARD_HUBS = {
    "main|1": ["姫路", "大阪", "京都", "米原"],
    "main|-1": ["米原", "京都", "大阪", "姫路"],
    "kosei|1": ["近江今津"],
    "fukuchi|-1": ["宝塚"],
    "tozai|1": ["京橋", "松井山手"],
    "sagano|-1": ["亀岡"]
};
/** 行先の前に付ける方面の駅 (無ければ "") */
function depBoardViaOf(panelKey, stName, dest) {
    const hubs = DEP_BOARD_HUBS[panelKey];
    if (!hubs || !dest || dest === stName) return "";
    const [fam, ds] = panelKey.split("|"), d = Number(ds);
    const sPos = depBoardPos(fam, stName);
    let dPos = depBoardPos(fam, dest);
    if (sPos === undefined) return "";
    if (dPos === undefined) {
        // 線路図の外 (福知山・城崎温泉・金沢など) はこの向きの先。ほかの分岐線の駅なら付けない
        // ほかの分岐線の駅なら、分岐する駅のすぐ先として数える。線路図の外は、この向きの先
        const JCT = { kosei: "山科", fukuchi: "尼崎", tozai: "尼崎", sagano: "京都", ako: "相生" };
        const other = Object.keys(DEP_BOARD_BRANCH).find(f => f !== fam && depBoardBranchPos(f, dest) !== undefined);
        dPos = other ? depBoardPos(fam, JCT[other]) + d * 0.5 : d * Infinity;
    }
    const hit = hubs.filter(h => {
        const hp = depBoardPos(fam, h);
        return hp !== undefined && h !== dest && (hp - sPos) * d > 0 && (dPos - hp) * d > 0;
    });
    return hit.length ? hit[hit.length - 1] : "";
}

/* 行先の前に付ける方面の駅 (列車の道筋で決める。利用者の指摘 2026-12: 線区の判定によっては付かない列車があった)。
   この駅から行先までに通る駅のうち、いちばん行先に近い方面の駅。道筋が行先まで届かない
   (見込みの先が線路図の外) ときは、行先が線路図の中なら駅の位置で決める (depBoardViaOf) */
const DEP_BOARD_HUB_SET = ["姫路", "大阪", "京都", "米原", "敦賀", "近江今津", "宝塚", "京橋", "松井山手", "亀岡"];
function depBoardViaRoute(plan, k, stName, panelKey) {
    const t = plan.train, dest = t.dest || "";
    if (!dest || dest === stName || k < 0) return "";
    // 湖西線経由の列車 (isKoseiRoute) は湖西線の方面 (近江今津方面敦賀 など)。米原方面は琵琶湖線経由のときだけ
    if (t.isKoseiRoute && /\|1$/.test(panelKey)) {
        const kv = depBoardViaOf("kosei|1", stName, dest);
        if (kv) return kv;
    }
    const names = plan.stops.slice(k + 1).map(e => e.name);
    const di = names.indexOf(dest);
    const route = di >= 0 ? names.slice(0, di) : names;
    const hubs = route.filter(n => n !== stName && n !== dest && DEP_BOARD_HUB_SET.indexOf(n) >= 0 && !(t.isKoseiRoute && n === "米原"));
    if (hubs.length) return hubs[hubs.length - 1];
    if (di >= 0) return "";
    const onMap = STATION_MAP[dest] !== undefined || Object.keys(DEP_BOARD_BRANCH).some(f => depBoardBranchPos(f, dest) !== undefined);
    return onMap ? depBoardViaOf(panelKey, stName, dest) : "";
}

/* JR東西線を通る列車の行先 (利用者の指摘 2026-12)。どちらの発車標も、種別・行先の字数によらず
     奈良行き … 「東西線経由奈良」
     学研都市線・JR東西線から JR神戸線へ直通する西明石行き … 「東西線経由西明石」。
       尼崎より西の JR神戸線の駅 (立花・芦屋 など) では、ほかの列車と同じ「西明石」
   「東西線経由」の字は小さく、詰めて出す (depBoardRowHtml) */
function depBoardTozaiVia(plan, k, stName) {
    const t = plan.train, dest = t.dest || "";
    if (dest === "奈良") return true;
    if (dest !== "西明石" || k < 0) return false;
    if (depBoardBranchPos("tozai", stName) === undefined && STATION_MAP[stName] !== undefined && STATION_MAP[stName] < STATION_MAP["尼崎"]) return false;
    // この駅までに東西線を通る (この駅の線路・いまの線路・始発駅のどれかが東西線・学研都市線)
    return plan.stops.slice(0, k + 1).some(e => depBoardFamily(e.trackId) === "tozai") ||
           depBoardFamily(t.trackId) === "tozai" || depBoardBranchPos("tozai", t.startName) !== undefined;
}

/* 種別の字間 (時刻の数字の大きさを 1 とした幅。行先の均等割り付けの字間の半分以下) */
const DEP_BOARD_TYPE_LS = 0.08;
/* 「東西線経由」の字間 (その字の大きさを 1 として。負の値で詰める。css の .dbd-via と同じ) */
const DEP_BOARD_VIA_LS = -0.06;
/* 「宝塚方面新三田」の「宝塚方面」の字の大きさ (方面の 0.6 よりさらに小さく。css の .dbd-tiny と同じ) */
const DEP_BOARD_TINY = 0.42;
/** 種別の文字 (1段。長いものは横に詰める) */
function depBoardTypeText(r, kind) {
    if (r.train.type === "特急" && r.typeLabel !== "特急") return "特急" + r.typeLabel;
    // ほかの駅の掲示板は「(京都まで普通)」などの補足を出さず、種別名だけ (A快速 など。利用者の指摘 2026-12)
    if (kind === "led") return r.typeLabel.replace(/\s*[（(].*[）)]$/, "");
    return r.typeLabel.replace(/\s*[（(](.+)[）)]$/, "($1)");
}
/* 遅れの「遅れ約」「分」の字の大きさ (時刻の数字を 1 として) */
const DEP_BOARD_DELAY_UNIT = 0.5;
/** 数字の字 (クラスを付けておく。大きさはほかの字と同じ) */
function depBoardNumHtml(text) {
    return escapeLogHtml(String(text)).replace(/[0-9０-９]+/g, m => `<span class="dbd-num">${m}</span>`);
}
/** 遅れの欄 (「遅れ約N分」だけ。待ち合わせ・当駅始発などの備考は掲示板には出さない) */
function depBoardDelayText(r) {
    return r.notes.filter(n => /^遅れ/.test(n)).join(" ");
}
/** 乗車位置 (LED の「列車名／乗車位置」の欄。印 + 1〜両数) */
function depBoardPosText(r) {
    const mark = { "新快速": "白△", "快速": "黄◇", "特急": "", "普通": "白○" }[r.train.type] || "";
    return { mark: mark, cars: r.cars ? "1〜" + r.cars : "" };
}

/** 発車標の1行 (kind: "lcd" 主要駅 / "led" それ以外)。panel は面 (方面の駅を決めるのに使う) */
function depBoardRowHtml(r, kind, panel) {
    const esc = escapeLogHtml;
    const cap = DEP_BOARD_CAP[kind];
    const typeKey = DEP_BOARD_KIND_COLOR[r.colorKey] ? r.colorKey : DEP_BOARD_KIND_COLOR[r.train.type] ? r.train.type : "臨時";
    const col = DEP_BOARD_KIND_COLOR[typeKey];
    const typeText = depBoardTypeText(r, kind);
    const typeEn = DEP_BOARD_TYPE_EN[r.typeLabel] || "";
    // 種別にも少しだけ字間を空ける (行先の字間の半分以下。枠に入らない長い種別は字間 0。利用者の指摘 2026-12)
    const typeW = depBoardTextWidth(typeText), typeN = [...typeText].length;
    const typeLs = typeN >= 2 && typeW + DEP_BOARD_TYPE_LS * typeN <= cap.type ? DEP_BOARD_TYPE_LS : 0;
    const typeJa = typeLs ? `<span class="dbd-ls" style="letter-spacing:${typeLs}em;margin-right:-${typeLs}em">${esc(typeText)}</span>` : esc(typeText);
    const typeCell = depBoardAltHtml(depBoardSqueezeHtml(typeJa, typeW + typeLs * (typeN - 1), cap.type, "center"),
                                     typeEn && depBoardSqueezeHtml(esc(typeEn), depBoardTextWidth(typeEn), cap.type, "center"));
    // 行先 (主要駅は「○○方面○○」。「方面」の字だけ小さく)
    // 方面は行先が2字以下のときだけ (3字以上は行先だけで、均等割り付けの決まりに従う。利用者の指摘 2026-12)
    const via0 = kind === "lcd" ? (r.via !== undefined ? r.via : panel ? depBoardViaOf(panel.key, panel.station, r.dest) : "") : "";
    // 「東西線経由○○」の列車は方面を付けない (depBoardTozaiVia)
    const tozai = !!r.tozai, tiny = tozai ? "" : (r.tinyHub || "");
    const via = [...r.dest].length <= 2 && !tozai && !tiny && !r.branchLine ? via0 : "";
    // 方面の付かない2〜3字の行先は、4字ぶんの幅に均等割り付け (「京　都」「西 明 石」。利用者の指摘 2026-12)
    const jt = !via && !tozai && !tiny && r.dest.length >= 2 && r.dest.length <= 3 && !/[\x20-\x7e]/.test(r.dest);
    // 湖西線経由の列車は「○○方面」ではなく「湖西経由」(例: 湖西経由敦賀。利用者の指摘 2026-12)
    //   湖西線の駅を方面にするとき (これから湖西線へ入る列車) だけ。湖西線から来て神戸線へ行く列車は通常の方面
    const kosei = !!(via && r.train && r.train.isKoseiRoute && depBoardBranchPos("kosei", via) !== undefined);
    const destJa = jt ? `<span class="dbd-jt">${esc(r.dest)}</span>`
                      : (tozai ? `<small class="dbd-hou dbd-via">東西線経由</small>`
                       : tiny ? `<small class="dbd-hou dbd-tiny">${esc(tiny)}方面</small>`
                       : kosei ? `湖西<small class="dbd-hou">経由</small>`
                               : via ? `${esc(via)}<small class="dbd-hou">方面</small>` : "") + esc(r.dest);
    // 均等割り付けの幅は 4字ぶん (主要駅の発車標は少し狭めて 3.6字ぶん。css の .is-lcd .dbd-jt と同じ)
    //   「東西線経由」は 0.6倍の字 5字を詰めて (字間 DEP_BOARD_VIA_LS) 出す
    const destW = jt ? (kind === "lcd" ? 3.6 : 4)
                : tozai ? 5 * 0.6 * (1 + DEP_BOARD_VIA_LS) + depBoardTextWidth(r.dest)
                : tiny ? depBoardTextWidth(tiny + "方面") * DEP_BOARD_TINY + depBoardTextWidth(r.dest)
                : depBoardTextWidth((kosei ? "湖西" : via) + r.dest) - (via ? 0.8 : 0);
    const destEn = depBoardDestEn(r.dest);
    const destCell = depBoardAltHtml(depBoardSqueezeHtml(destJa, destW, cap.dest, "center"),
                                     destEn && depBoardSqueezeHtml(esc(destEn), depBoardTextWidth(destEn), cap.dest, "center"));
    const delay = depBoardDelayText(r);
    // 遅れの欄は遅れが無くても出す (空白のまま。列の位置が変わらないように)
    const du = depBoardUnitHtml(delay, DEP_BOARD_DELAY_UNIT);
    const delayCell = `<div class="dbd-c dbd-notes">${depBoardSqueezeHtml(delay ? `<span class="dbd-note is-delay">${du.html}</span>` : "", du.w, cap.delay, "center")}</div>`;
    const pl = r.platform === null || r.platform === undefined ? "−" : String(r.platform);
    // のりばは右端にぴったり (右寄せ)
    const platCell = `<div class="dbd-c dbd-plat">${depBoardSqueezeHtml(depBoardNumHtml(pl), depBoardTextWidth(pl), cap.plat, "right")}</div>`;
    const clk = depBoardClock(r.sched);
    const time = `<div class="dbd-c dbd-time">${depBoardSqueezeHtml(depBoardNumHtml(clk), depBoardTextWidth(clk), cap.time, "center")}</div>`;
    const typeStyle = kind === "led" ? `color:${col.led}` : `background:${col.lcd}`;
    const typeDiv = `<div class="dbd-c dbd-type"><span class="dbd-chip" style="${typeStyle}" title="${esc(r.typeLabel)}">${typeCell}</span></div>`;
    const head = `<div class="dbd-row${r.label === "先発" ? " is-first" : ""}">`;
    if (kind === "led") {
        const p = depBoardPosText(r);
        const posHtml = (p.mark ? `<span class="dbd-pos-mark">${esc(p.mark)}</span>` : "") + (p.cars ? `<span class="dbd-pos-cars">${depBoardNumHtml(p.cars)}</span>` : "");
        return head + typeDiv +
            `<div class="dbd-c dbd-pos">${depBoardSqueezeHtml(posHtml, depBoardTextWidth(p.mark) * 0.8 + depBoardTextWidth(p.cars), cap.pos, "left")}</div>` + time +
            `<div class="dbd-c dbd-dest">${destCell}</div>` + delayCell + platCell + `</div>`;
    }
    const cu = depBoardUnitHtml(r.cars ? r.cars + "両" : "");
    return head + typeDiv + delayCell + time +
        `<div class="dbd-c dbd-dest">${destCell}</div>` +
        `<div class="dbd-c dbd-cars">${depBoardSqueezeHtml(cu.html, cu.w, cap.cars, "center")}</div>` +
        platCell + `</div>`;
}

/** 面1つぶんの見出し (路線記号・線名・方面 (線名と同じ大きさ)・英語、欄の名前) */
function depBoardHeadHtml(panel, stDisplay) {
    const esc = escapeLogHtml;
    const to = panel.label[0].replace(/方面$/, "");
    const lineHtml = `<span class="dbd-mark" style="background:${panel.mark.c}">${esc(panel.mark.s)}</span>` +
        `<span class="dbd-line"><b>${esc(panel.line)}</b><small>${esc(DEP_BOARD_LINE_EN[panel.line] || "")}</small></span>`;
    const dirHtml = `<span class="dbd-dir"><b><span class="dbd-to">${esc(to)}</span><span class="dbd-hou">方面</span></b>` +
        `<small>${esc(panel.label[1])}</small></span>`;
    if (panel.kind === "led") {
        const p = panel.rows.length && panel.rows[0].platform !== null && panel.rows[0].platform !== undefined ? String(panel.rows[0].platform) : "";
        return `<div class="dbd-head"><span class="dbd-plno">${esc(p)}</span>${lineHtml}${dirHtml}</div>` +
            `<div class="dbd-cols"><span class="dbd-type">種別<small>Type</small></span>` +
            `<span class="dbd-pos">列車名／乗車位置<small>Train Name/Boarding Position</small></span>` +
            `<span class="dbd-time">時刻<small>Departure Time</small></span><span class="dbd-dest">行先<small>Destination</small></span>` +
            `<span class="dbd-notes">遅れ<small>Delay</small></span><span class="dbd-plat">のりば<small>Track</small></span></div>`;
    }
    return `<div class="dbd-head">${lineHtml}${dirHtml}<span class="dbd-st"><b>${esc(stDisplay)}</b></span></div>` +
        `<div class="dbd-cols"><span class="dbd-type">種別<small>Type</small></span>` +
        `<span class="dbd-notes">遅れ<small>Delay</small></span><span class="dbd-time">時刻<small>Departure Time</small></span>` +
        `<span class="dbd-dest">行先<small>Destination</small></span><span class="dbd-cars">両数<small>Cars</small></span>` +
        `<span class="dbd-plat">のりば<small>Track</small></span></div>`;
}

/** 面1つぶんの全体 (見出し・行)。列車が無い面も空の行を並べて出す。compact は Super-TID の駅情報の中に出す版 */
function depBoardPanelHtml(panel, stDisplay, opts) {
    const o = opts || {};
    const esc = escapeLogHtml;
    const kind = panel.kind === "lcd" ? "lcd" : "led";
    const rows = panel.rows || [];
    const n = Math.max(1, panel.maxRows || 3);
    let body = rows.map(r => depBoardRowHtml(r, kind, panel)).join("");
    if (!rows.length) body += `<div class="dbd-row is-blank"><div class="dbd-empty">${esc(panel.emptyText || "")}</div></div>`;
    for (let i = Math.max(rows.length, 1); i < n; i++) body += '<div class="dbd-row is-blank"></div>';
    // 欄の名前の行と各行は1つの格子 (dbd-body) の中に入れて、列の幅を全部の行でそろえる (CSS の subgrid)
    const head = depBoardHeadHtml(Object.assign({ kind: kind }, panel), stDisplay);
    const k = head.indexOf('<div class="dbd-cols">');
    return `<section class="dep-board is-${kind}${o.compact ? " is-compact" : ""}" data-line="${esc(panel.key || "")}">` +
        head.slice(0, k) + `<div class="dbd-body">` + head.slice(k) + body + `</div></section>`;
}
