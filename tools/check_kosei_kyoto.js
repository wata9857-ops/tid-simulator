/* 湖西線へ向かう普通 (近江今津・永原ゆきなど) が京都〜山科に溜まっていないかの確認。
   ★利用者の指摘: 5回に1回くらい、湖西線方面の普通が京都に大量に溜まる。
   使い方: node tools/harness.js --seed=N tools/check_kosei_kyoto.js */
'use strict';
globalThis.__NO_EVENTS = true;
__boot();
const g = game, tm = g.trackMgr;
const KOSEI = new Set(Object.values(KOSEI_STATIONS_MAP).concat(['敦賀', '近江塩津']).map(String));
KOSEI.delete('山科'); KOSEI.delete('京都');
const idxOf = (tr, name) => (tm.blocks[tr] || []).findIndex(b => b && blockStationName(b) === name);
const rng = {};
for (const tr of ['Up_In', 'Up_Out']) {
    const a = idxOf(tr, '京都'), b = idxOf(tr, '山科');
    rng[tr] = [Math.min(a, b) - 2, Math.max(a, b)];
}
/* 京都発の湖西線ゆきの生成の間隔 (続けて出すと京都のホームに並んでしまう) */
const spawnTimes = [], spawnFrom = {};
const addTrain0 = g.addTrain.bind(g);
g.addTrain = function (cfg) {
    if (cfg && cfg.dir === 1 && cfg.startName === '京都' && KOSEI.has(cfg.dest)) {
        spawnTimes.push(g.currentTime);
        const s = (new Error().stack.split('\n')[2] || '').trim().replace(/^at /, '').replace(/\(.*[\\/]/, '(');
        spawnFrom[s] = (spawnFrom[s] || 0) + 1;
    }
    return addTrain0.apply(null, arguments);
};
let maxN = 0, maxAt = 0, maxList = '', stuckMax = 0, stuckMaxTrain = '';
let tick = 0;
const fmt = (s) => { const h = Math.floor(s / 3600) % 24, m = Math.floor(s % 3600 / 60); return h + ':' + String(m).padStart(2, '0'); };
const hist = [];
/* 山科で湖西線へ入った普通の本数 (時間帯ごと)。生成を絞りすぎていないかを見る */
const onKosei = new Map(), enterByHour = {};
__run(22 * 3600, (gg) => {
    for (const t of gg.trains) {
        const k = t.trackId === 'Kosei_Up' && t.type === '普通';
        if (k && !onKosei.get(t)) { const h = Math.floor(gg.currentTime / 3600) % 24; enterByHour[h] = (enterByHour[h] || 0) + 1; }
        onKosei.set(t, k);
    }
    if ((tick++ % 10) !== 0) return;
    const list = [];
    for (const t of gg.trains) {
        if (t.state === 'finished' || t.state === 'in_depot' || t.overnightStable) continue;
        if (t.dir !== 1 || !KOSEI.has(t.dest)) continue;
        const r = rng[t.trackId];
        if (!r || t.currBlockIndex < r[0] || t.currBlockIndex > r[1]) continue;
        list.push(t);
        if ((t.stuckTime || 0) > stuckMax) {
            stuckMax = t.stuckTime;
            stuckMaxTrain = t.trainNo + '(' + t.type + ' ' + t.dest + ' ' + t.trackId + '#' + t.currBlockIndex + ' ' + t.state + ' ' + fmt(gg.currentTime) + ')';
        }
    }
    if (list.length > maxN) {
        maxN = list.length; maxAt = gg.currentTime;
        maxList = list.map(t => t.trainNo + ':' + t.type + '/' + t.dest + '@' + t.trackId + '#' + t.currBlockIndex + '/' + t.state +
            '/st' + Math.round(t.stuckTime || 0) + '/nx' + t.nextAction + '/from' + t.startName).join('\n    ');
    }
    if (tick % 600 === 1) hist.push(fmt(gg.currentTime) + '=' + list.length);
});
console.log('  範囲 ' + JSON.stringify(rng));
console.log('  京都〜山科の湖西線方面の普通 最大 ' + maxN + ' 本 (' + fmt(maxAt) + ')');
console.log('    ' + maxList);
console.log('  最も長く止まった: ' + Math.round(stuckMax) + '秒 ' + stuckMaxTrain);
console.log('  推移: ' + hist.join(' '));
let burst = 0, minGap = Infinity;
const bursts = [];
for (let i = 1; i < spawnTimes.length; i++) {
    const gap = spawnTimes[i] - spawnTimes[i - 1];
    minGap = Math.min(minGap, gap);
    if (gap < 300) { burst++; bursts.push(fmt(spawnTimes[i]) + '(' + gap + 's)'); }
}
console.log('  京都発の湖西線ゆき ' + spawnTimes.length + '本 最短間隔 ' + minGap + '秒 5分未満で続けて出した ' + burst + '回 ' + bursts.slice(0, 12).join(' '));
console.log('  湖西線へ入った普通 (時台=本数): ' + Object.keys(enterByHour).map(h => h + '=' + enterByHour[h]).join(' ') +
    '  計 ' + Object.values(enterByHour).reduce((a, b) => a + b, 0));
console.log('  出したところ: ' + JSON.stringify(spawnFrom));
const okk = maxN <= 4 && stuckMax < 1800 && burst === 0;
console.log(okk ? '\nすべて合格' : '\n不合格');
