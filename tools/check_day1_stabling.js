/* 起動の朝 (1日目の 4時) から駅泊の編成が駅に居て、1日目の朝から駅泊の駅の始発が出るかを確かめる
   (js/27-operations.js の placeInitialStabling)。
   使い方: node tools/harness.js --seed=20260922 tools/check_day1_stabling.js

   ■ 何を見るか
     1. 起動して最初の数分で、駅泊の駅 (STATION_STABLING) に「留置」の編成が置かれている
     2. 置いた駅が2日目の 4時 (前の晩の終電で留置した形) と同じで、本数は設定 (max) 以内
     3. 1日目の朝 (4:30〜6:30) に、その編成がそのまま駅泊の駅の始発として発車する
     4. 置いた編成どうし・走っている列車と編成が重ならない (同じ編成が2か所に居ない)
     5. 置いた編成は、その駅の始発に入れる編成 (fleet.canServe) */
'use strict';
globalThis.__NO_EVENTS = true;
__boot();

const fails = [];
function check(ok, msg) { console.log((ok ? '  OK   ' : '  NG   ') + msg); if (!ok) fails.push(msg); }
const hhmm = (s) => { const h = Math.floor(s / 3600) % 24, m = Math.floor((s % 3600) / 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };
const vehKey = (t) => (t.vehicles || []).map(v => v.fullId).join('+');

function snapshot(g) {
    const out = {};
    g.trains.filter(t => t.state !== 'finished' && t.overnightStable).forEach(t => {
        const st = t.overnightStable.st;
        (out[st] = out[st] || []).push({ t: t, veh: vehKey(t), leave: t.overnightStable.leaveAt });
    });
    return out;
}
const fmt = (snap) => Object.keys(snap).map(k => k + ' ' + snap[k].length).join(' / ') || '(なし)';

// 1. 起動直後 (4:00 → 4:02)
__run(120);
const day1 = snapshot(game);
const n1 = Object.values(day1).reduce((a, x) => a + x.length, 0);
console.log('=== 1日目 4:02 の駅泊 ===');
console.log('  ' + fmt(day1));
Object.keys(day1).forEach(st => day1[st].forEach(x => console.log(`    ${st} ${x.veh} (${x.t.vehicles[0].type}) → ${hhmm(x.leave)} 発の始発`)));
check(n1 >= 8, `起動の朝に駅泊の駅に編成が留置されている (${n1}本)`);
check(Object.keys(day1).length >= 6, `駅泊の駅の多くに置かれている (${Object.keys(day1).length}駅 / ${Object.keys(STATION_STABLING).length}駅)`);
// 5. 始発に入れる編成
const badServe = [];
Object.keys(day1).forEach(st => day1[st].forEach(x => {
    const cfg = STATION_STABLING[st];
    if (!cfg.dest.some(d => game.fleet.canServe(x.t.vehicles, st, cfg.as, x.t.trackId, d, null))) badServe.push(st + ' ' + x.veh);
}));
check(badServe.length === 0, `置いた編成はその駅の始発に入れる (${badServe.join('・') || '全部'})`);
// 4. 編成が重ならない
const seen = new Map(), dup = [];
game.trains.filter(t => t.state !== 'finished').forEach(t => (t.vehicles || []).forEach(v => {
    if (seen.has(v.fullId) && seen.get(v.fullId) !== t) dup.push(v.fullId); else seen.set(v.fullId, t);
}));
for (const name in game.fleet.pools) (game.fleet.pools[name] || []).forEach(v => {
    const t = seen.get(v.fullId);
    if (t && t.overnightStable) dup.push(v.fullId + '(在庫にも)');
});
check(dup.length === 0, `同じ編成が2か所に居ない (${dup.slice(0, 6).join('・') || 'なし'})`);

// 3. 1日目の朝の発車
const watch = new Map();
Object.keys(day1).forEach(st => day1[st].forEach(x => watch.set(x.t, { st: st, veh: x.veh })));
const departed = [];
__run(2.6 * 3600, (g) => {
    for (const [t, w] of watch) {
        if (w.done) continue;
        if (!t.overnightStable && t.hasDeparted && t.type !== '留置') {
            w.done = true;
            departed.push({ st: w.st, at: hhmm(g.currentTime), no: t.trainNo, type: t.type, dest: t.dest, ok: vehKey(t) === w.veh });
        }
    }
});
console.log('=== 1日目の朝、駅泊の編成の発車 (〜6:38) ===');
departed.forEach(d => console.log(`    ${d.at} ${d.st} ${d.no} ${d.type} ${d.dest}行き${d.ok ? '' : ' (編成が違う)'}`));
check(departed.length >= Math.max(6, Math.floor(n1 * 0.7)), `1日目の朝に駅泊の編成が始発として発車した (${departed.length}/${n1}本)`);
check(departed.every(d => d.ok), '発車した始発は、留置していた編成そのまま');
check(departed.every(d => d.type !== '回送'), '始発は営業列車 (回送ではない)');

// 2. 2日目の 4時と比べる
__run((28 * 3600 + 120) - game.currentTime);
const day2 = snapshot(game);
const n2 = Object.values(day2).reduce((a, x) => a + x.length, 0);
console.log('=== 2日目 4:02 の駅泊 (前の晩の終電で留置したもの) ===');
console.log('  ' + fmt(day2));
const common = Object.keys(day1).filter(st => day2[st]).length;
/* 2日目は前の晩の終電の都合で設定の本数まで入らないことがある (9〜12本)。1日目は設定どおり (max) まで置く */
const maxAll = Object.values(STATION_STABLING).reduce((a, c) => a + c.max, 0);
check(n1 >= n2 && n1 <= maxAll, `1日目は2日目以上・設定の本数以内 (1日目 ${n1} / 2日目 ${n2} / 設定 ${maxAll})`);
check(n2 === 0 || common >= Math.min(Object.keys(day2).length, Object.keys(day1).length) - 3,
      `1日目と2日目で同じ駅に置いている (共通 ${common}駅)`);

console.log(fails.length ? `\nNG ${fails.length}件` : '\nすべて OK');
if (fails.length && typeof process !== 'undefined') process.exitCode = 1;
