/* 到着の見込み (ETA)・着く番線の見込み・発車の順番 (先発) の当たり具合を測る (利用者の指摘 ④ 2026-12)。
   使い方: node tools/harness.js --seed=20260922 --tid tools/check_eta.js
           (既定は1日)

   ■ 測り方
     2分ごとに、走っている列車の「これから停まる駅」ごとに着く時刻と番線の見込みを記録しておき、
     実際にその駅に着いた (その駅のブロックに入った) ときに、見込みとの差を取る。
       誤差 = 実際 − 見込み (正 = 見込みより遅れて着いた)
     見込みを出したのが何分前か (先読みの長さ) で分けて、平均 (偏り)・平均絶対誤差・中央値・90% を出す。
     比べるもの
       旧 (編成検索) … 以前の js/44-tid-duty.js の式 (1閉塞 BLOCK_RUN_SEC・停車1回40秒)
       旧 (駅情報)   … 以前の js/46-tid-station.js の式 (停車1回30秒) と、いまの在線で findFreeLane した番線
       新            … js/38m-eta.js の etaSnapshot (実測の所要・停車・待避・続行・抑止を見込む)
     発車の順番: 2分ごとに、駅・向きごとに「先発」と見込んだ列車が、実際にいちばん先に発車したかを数える。
       旧 … 以前の js/21-ui-board.js の並べ方 (近い順に並べ、2分の間隔を空けて時刻を補正)
     あわせて、種別・線区ごとの1閉塞の所要と停車の実測 (校正の値) を出す。 */
'use strict';
__boot();
const DAY = (typeof __etaDay === 'number' && __etaDay) || 24 * 3600;
const SAMPLE = 120;                  // 見込みを記録する間隔 [秒]
const HORIZON = 40 * 60;             // これより先の見込みは記録しない
const BUCKETS = [[0, 5], [5, 15], [15, 40]];
const fails = [];
function ok(c, msg, extra) { console.log((c ? '  OK   ' : '  NG   ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails.push(msg); }
const hasNew = typeof etaSnapshot === 'function';

// ------------------------------------------------------------------ 旧の見込み (以前の式をそのまま写したもの)
function stObjOf(n) {
    return (STATION_MAP[n] !== undefined && STATIONS[STATION_MAP[n]] && STATIONS[STATION_MAP[n]].name === n) ? STATIONS[STATION_MAP[n]] : { name: n };
}
function stopsAt(t, n, trackId) {
    try { const v = Object.create(t); v.trackId = trackId; return n === t.dest || !!t.shouldStop.call(v, stObjOf(n)); } catch (e) { return false; }
}
function oldDuty(g, t) {
    const list = trainRouteAhead(g, t, 40);
    const per = BLOCK_RUN_SEC[t.type] || 48;
    let sec = Math.max(0, t.timer || 0), prev = 0;
    const out = {};
    list.forEach(r => {
        sec += (r.blocks - prev) * per; prev = r.blocks;
        const s = stopsAt(t, r.name, r.trackId);
        if (r.blocks > 0 && s && out[r.name] === undefined) out[r.name] = g.currentTime + sec;
        if (s) sec += 40;
    });
    return out;
}
function oldStation(g, t) {
    const list = trainRouteAhead(g, t, 40);
    const run = BLOCK_RUN_SEC[t.type] || BLOCK_RUN_SEC['普通'];
    const out = {};
    let stopsBefore = 0;
    list.forEach(r => {
        const s = stopsAt(t, r.name, r.trackId);
        if (r.blocks > 0 && s && out[r.name] === undefined) {
            let eta = Math.max(0, t.timer || 0) + Math.max(0, r.blocks - 1) * run + stopsBefore * 30;
            if (t.isManuallySuspended) eta += 300;
            if (t.minorTrouble && t.troubleInfo) eta += Math.max(0, t.troubleInfo.timer || 0);
            out[r.name] = g.currentTime + eta;
        }
        if (r.blocks > 0 && s) stopsBefore++;
    });
    return out;
}
/** 旧の番線: いまの在線のまま findFreeLane (js/46-tid-station.js と同じ) */
function oldPlatform(g, t, name, trackId) {
    const sb = stationBlockOn(g, trackId, name);
    if (!sb) return null;
    const v = Object.create(t); v.trackId = trackId;
    let lane = -1;
    try { lane = t.findFreeLane.call(v, sb, trackId); } catch (e) { lane = -1; }
    if (lane === null || lane < 0) {
        const pref = stationPreferredLanes(name, trackId, t.type, (g.currentTime / 3600) % 24, 'arrive');
        lane = (pref && pref.length) ? pref[0] : 0;
    }
    return displayPlatformLabel(name, trackId, lane);
}

// ------------------------------------------------------------------ 記録
const pending = new Map();           // t → Map(駅 → [{made, old1, old2, neu, pOld, pNew}])
const lastDir = new Map();
const res = { old1: [], old2: [], neu: [] };       // {lead, err, dist}
const plat = { old: [0, 0], neu: [0, 0] };         // [当たり, 数]
const lastPos = new Map();           // t → {key, at, stop, st, holdTicks, type, grp, stopTime}
const calib = {};                    // 種別|線区|帯 → {run:[s,n], pass:[s,n], stop:[s,n]}
const depLog = new Map();            // t → Map(駅 → [発車時刻...])
const orderPreds = [];               // {st, dir, made, cand:[t...], oldFirst, newFirst}

function grpOf(tid) {
    if (/_In$/.test(tid)) return 'in';
    if (/_Out$/.test(tid)) return 'out';
    const m = /^(Kosei|Fukuchi|Tozai|Ako|Hoppo)/.exec(tid);
    return m ? m[1].toLowerCase() : 'other';
}
function bandOf(sec) { const h = (sec / 3600) % 24; return ((h >= 7 && h < 9.5) || (h >= 17 && h < 20)) ? 'rush' : 'day'; }
function addC(k, f, v) { const c = calib[k] || (calib[k] = { run: [0, 0], pass: [0, 0], stop: [0, 0], stopFree: [0, 0] }); c[f][0] += v; c[f][1]++; }

let disrupted = false;
__run(DAY, (g, i) => {
    const now = g.currentTime;
    disrupted = __disrupted(1800);
    // ---- 実測: ブロックを出入りした時刻
    g.trains.forEach(t => {
        if (t.state === 'finished' || t.state === 'in_depot') { lastPos.delete(t); return; }
        if (lastDir.get(t) !== t.dir) { pending.delete(t); lastDir.set(t, t.dir); }
        const key = t.trackId + '|' + t.currBlockIndex;
        const lp = lastPos.get(t);
        if (lp && lp.key === key) { if (t.state === 'holding') lp.hold++; return; }
        const b = (g.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
        const isSt = isRealStationBlock(b);
        const name = isSt ? blockStationName(b) : null;
        if (lp && lp.type === t.type && !disrupted) {
            const dt = now - lp.at;
            const k = t.type + '|' + lp.grp + '|' + bandOf(now);
            if (dt > 0 && dt < 3600) {
                if (!lp.st) addC(k, 'run', dt);
                else if (lp.stop) { addC(k, 'stop', dt - lp.stopTime); if (lp.hold === 0) addC(k, 'stopFree', dt - lp.stopTime); }
                else addC(k, 'pass', dt);
            }
        }
        if (lp && lp.st) {
            // 駅を発車した
            const m = depLog.get(t) || new Map(); depLog.set(t, m);
            (m.get(lp.st) || m.set(lp.st, []).get(lp.st)).push(now);
        }
        const stops = isSt && t.state === 'stopped';
        lastPos.set(t, { key: key, at: now, st: name, stop: stops, hold: 0, type: t.type, grp: grpOf(t.trackId),
                         stopTime: stops ? (STATIONS[b.stationIdx] && !b.hoppoStationName ? (STATIONS[b.stationIdx].stopTime || 60) : 60) : 0 });
        // ---- 着いた: 見込みと比べる
        if (!isSt) return;
        const pm = pending.get(t);
        const list = pm && pm.get(name);
        if (!list) return;
        pm.delete(name);
        const actualPl = displayPlatformLabel(name, t.trackId, t.lane);
        list.forEach(p => {
            const lead = now - p.made;
            if (p.dis) return;
            if (p.old1 !== undefined) res.old1.push({ lead: lead, err: now - p.old1 });
            if (p.old2 !== undefined) res.old2.push({ lead: lead, err: now - p.old2 });
            if (p.neu !== undefined) res.neu.push({ lead: lead, err: now - p.neu });
            if (lead <= 30 * 60) {
                if (p.pOld !== undefined) { plat.old[1]++; if (String(p.pOld) === String(actualPl)) plat.old[0]++; }
                if (p.pNew !== undefined) { plat.neu[1]++; if (String(p.pNew) === String(actualPl)) plat.neu[0]++; }
            }
        });
    });

    // ---- 見込みを記録する
    if ((i * CONFIG.TICK_SEC) % SAMPLE !== 0) return;
    const snap = hasNew ? etaSnapshot(g) : null;
    const boardOld = {};             // 駅|向き → [{t, dist, eta}]
    const boardNew = {};
    g.trains.forEach(t => {
        if (t.state === 'finished' || t.state === 'in_depot' || !t.dir || PASSENGER_TYPES.indexOf(t.type) < 0) return;
        const o1 = oldDuty(g, t), o2 = oldStation(g, t);
        const route = trainRouteAhead(g, t, 40);
        const plan = snap ? snap.plans.get(t) : null;
        const pm = pending.get(t) || new Map(); pending.set(t, pm);
        route.forEach(r => {
            if (o1[r.name] === undefined) return;
            if (o1[r.name] - now > HORIZON) return;
            const pe = plan ? plan.stops.find(s => s.name === r.name && !s.here) : null;
            const rec = { made: now, old1: o1[r.name], old2: o2[r.name], dis: disrupted };
            if (pe) { rec.neu = pe.arr; if (o1[r.name] - now <= 30 * 60) { const pl = etaPlatformOf(snap, pe); rec.pNew = pl; } }
            if (o1[r.name] - now <= 30 * 60) rec.pOld = oldPlatform(g, t, r.name, r.trackId);
            (pm.get(r.name) || pm.set(r.name, []).get(r.name)).push(rec);
            // 発車の順番 (旧): 駅を出る時刻 = 着く見込み + 停車
            if (r.name !== t.dest) {
                const k = r.name + '|' + trackDirOf(r.trackId);
                (boardOld[k] || (boardOld[k] = [])).push({ t: t, dist: r.blocks, eta: o2[r.name] + 60 });
                if (pe && pe.dep !== undefined) (boardNew[k] || (boardNew[k] = [])).push({ t: t, dep: pe.dep });
            }
        });
        // いま駅に停まっている列車 (まだ発車していない)
        const b = (g.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
        if (isRealStationBlock(b) && t.state !== 'running' && blockStationName(b) !== t.dest) {
            const n = blockStationName(b);
            const k = n + '|' + t.dir;
            (boardOld[k] || (boardOld[k] = [])).push({ t: t, dist: 0, eta: now + Math.max(0, t.timer || 0) });
            const pe = plan ? plan.stops.find(s => s.name === n && s.here) : null;
            if (pe) (boardNew[k] || (boardNew[k] = [])).push({ t: t, dep: pe.dep });
        }
    });
    if (disrupted) return;
    for (const k in boardOld) {
        const L = boardOld[k];
        if (L.length < 2) continue;
        // 以前の js/21-ui-board.js: 近い順 (同じなら優先度の高い順) → 2分の間隔 → 時刻順
        L.sort((a, b) => (a.dist - b.dist) || (PRIORITY[b.t.type] - PRIORITY[a.t.type]));
        let last = -1;
        L.forEach(d => { if (last !== -1 && d.eta < last + 120) d.eta = last + 120; last = d.eta; });
        L.sort((a, b) => a.eta - b.eta);
        const N = (boardNew[k] || []).slice().sort((a, b) => a.dep - b.dep);
        orderPreds.push({ st: k.split('|')[0], made: now, cand: L.slice(0, 4).map(d => d.t),
                          oldFirst: L[0].t, newFirst: N.length ? N[0].t : null });
    }
});

// ------------------------------------------------------------------ 集計
function stats(arr) {
    if (!arr.length) return null;
    const e = arr.map(x => x.err), a = e.map(Math.abs).sort((x, y) => x - y);
    const mean = e.reduce((s, x) => s + x, 0) / e.length;
    return { n: e.length, bias: mean, mae: a.reduce((s, x) => s + x, 0) / a.length, med: a[Math.floor(a.length / 2)], p90: a[Math.floor(a.length * 0.9)] };
}
const fmt = (s) => s ? `n=${s.n} 偏り ${(s.bias / 60).toFixed(2)}分 平均誤差 ${(s.mae / 60).toFixed(2)}分 中央値 ${(s.med / 60).toFixed(2)}分 90% ${(s.p90 / 60).toFixed(2)}分` : '—';
const summary = {};
['old1', 'old2', 'neu'].forEach(k => {
    const name = { old1: '旧 (編成検索)', old2: '旧 (駅情報)  ', neu: '新           ' }[k];
    console.log('  ' + name + ' 全体: ' + fmt(stats(res[k])));
    BUCKETS.forEach(bk => console.log('      ' + bk[0] + '〜' + bk[1] + '分前: ' + fmt(stats(res[k].filter(x => x.lead >= bk[0] * 60 && x.lead < bk[1] * 60)))));
    summary[k] = stats(res[k]);
});
const pr = (p) => p[1] ? (100 * p[0] / p[1]).toFixed(1) + '% (' + p[0] + '/' + p[1] + ')' : '—';
console.log('  番線の当たり (30分前まで): 旧 ' + pr(plat.old) + ' / 新 ' + pr(plat.neu));

// 発車の順番: 候補のうち、見込みを出したあとにいちばん先に発車した列車
let oOk = 0, nOk = 0, oN = 0;
orderPreds.forEach(p => {
    let first = null, ft = Infinity;
    p.cand.concat(p.newFirst ? [p.newFirst] : []).forEach(t => {
        const m = depLog.get(t); const L = m && m.get(p.st);
        if (!L) return;
        const d = L.find(x => x > p.made);
        if (d !== undefined && d < ft) { ft = d; first = t; }
    });
    if (!first) return;
    oN++;
    if (p.oldFirst === first) oOk++;
    if (p.newFirst === first) nOk++;
});
console.log('  先発の当たり: 旧 ' + pr([oOk, oN]) + ' / 新 ' + pr([nOk, oN]));

// 校正の値 (種別|線区|帯 → 1閉塞の平均・通過駅・停車の増し)
const cal = {};
Object.keys(calib).sort().forEach(k => {
    const c = calib[k];
    const m = (f) => c[f][1] >= 20 ? Math.round(c[f][0] / c[f][1]) : null;
    cal[k] = [m('run'), m('pass'), m('stop'), m('stopFree'), c.run[1]];
});
console.log('  校正 (run, pass, stop増し, stop増し(待ち無し), 数): ' + JSON.stringify(cal));

if (hasNew && summary.neu && summary.old1) {
    ok(Math.abs(summary.neu.bias) < 60, '新の見込みの偏りが1分未満', (summary.neu.bias / 60).toFixed(2) + '分');
    ok(summary.neu.mae < Math.min(summary.old1.mae, summary.old2.mae), '新の平均誤差が旧より小さい',
       (summary.neu.mae / 60).toFixed(2) + '分 < ' + (Math.min(summary.old1.mae, summary.old2.mae) / 60).toFixed(2) + '分');
    ok(plat.neu[0] / Math.max(1, plat.neu[1]) >= plat.old[0] / Math.max(1, plat.old[1]), '番線の当たりが旧以上');
    ok(nOk >= oOk - oN * 0.01, '先発の当たりが旧と同じくらい以上 (1ポイントの内)');
}
console.log(fails.length ? 'NG ' + fails.length : 'OK');

