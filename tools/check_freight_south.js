/* 百済タ・安治川口タの貨物が、線路図の中を着発線まで走るか・見合わせのときターミナルで抑止するか。
   使い方: node tools/harness.js --seed=20260922 tools/check_freight_south.js [--hours=3] [--suspend] [--koshu] [--day] [--from=11] */
'use strict';
const A = (k, d) => { const a = __argv.find(x => x.indexOf('--' + k + '=') === 0); return a ? a.split('=')[1] : d; };
const has = k => __argv.indexOf('--' + k) >= 0;
let ng = 0; const ck = (o, m) => { console.log((o ? '  OK   ' : '  NG   ') + m); if (!o) ng++; };
globalThis.__NO_EVENTS = true;
const KO = ['koshu_tobu', 'koshu_iyo', 'koshu_nankai'];
if (has('koshu')) RV_PATTERNS.forEach(p => { p.p = p.id === 'koshu_nankai' ? 1 : 0; if (p.p) { p.when = null; p.runs.forEach((r, i) => { r.legs[0][6] = 4; r.legs[0][7] = i ? 58 : 6; }); } });
__boot();
CONFIG.majorIncidentChance = 0; game.recovery.majorAt = Infinity; game.incidents.nextAt = Infinity; game.nextMinorTroubleTime = Infinity; game.incidents.trigger = () => null; game.incidents.triggerArea = () => null;
if (A('from', '')) game.currentTime = Number(A('from')) * 3600;   // 途中の時刻から始める (線路は空に近いので、混み具合は実際より軽い)
const S = /百済タ|安治川タ/, logs = {}, clk = t => String(Math.floor(t / 3600) % 24).padStart(2, '0') + ':' + String(Math.floor(t / 60) % 60).padStart(2, '0');
const legs = freightTimetableLegs();
console.log('  時刻表の区間:', legs.filter(l => S.test(l.from + l.dest)).map(l => `${l.no}${l.dir > 0 ? '+' : '-'}${l.from}→${l.dest} ${clk(l.anchor)}`).join(' / '));
if (!has('day') && !has('koshu')) {
    game.spawner.checkFreightSchedule(game.currentTime);
    const F = game.spawner.frt, mk = (no, from, dest, at) => F.queue.push({ key: no, leg: { id: no, no: no, dir: from === '百済タ' ? 1 : -1, from, dest, kind: 'dep', realFrom: from, realTo: dest }, day: 0, spawnAt: game.currentTime + at, depAt: game.currentTime + at + 300, state: 'pending', train: null });
    F.queue = []; mk('T1', '吹田タ', '百済タ', 60); mk('T2', '吹田タ', '安治川タ', 900); mk('T3', '百済タ', '東京タ', 120); mk('T4', '安治川タ', '東京タ', 180); mk('T5', '百済タ', '吹田タ', 1800); mk('T6', '安治川タ', '吹田タ', 2400);
    F.queue.sort((a, b) => a.spawnAt - b.spawnAt);
}
const sus = [];
if (has('suspend')) { ['Higashi_Up', 'Higashi_Down', 'UmedaS_Up', 'UmedaS_Down'].forEach(id => { const s = { trackId: id, start: 150, end: 156, name: 't' }; sus.push(s); game.trackMgr.manualSuspensions.push(s); }); }
const watch = t => t.type === '貨物' ? (S.test(t.dest + t.startName) || logs[t.trainNo]) : (t.workRun && KO.some(k => String(t.workRun.pt.rvId) === k));
const N = Number(A('hours', 3)) * 240; let held = 0;
for (let i = 0; i < N; i++) {
    game.update();
    if (i % 240 === 239) console.log('  …', clk(game.currentTime), JSON.stringify((game.freightStats || {}).arrivals || {}), JSON.stringify((game.freightStats || {}).links || {}), '最長', Math.round(Math.max(0, ...Object.values(logs).map(l => l.max)) / 60) + '分');
    if (sus.length && i === 360) { ck(game.trains.filter(t => /^T[1-4]$/.test(t.trainNo)).every(t => isFreightTerminalTrack(t.trackId)), '見合わせ中は、4本ともターミナルに居る: ' + game.trains.filter(t => /^T/.test(t.trainNo)).map(t => t.trainNo + ' ' + t.trackId + ' ' + t.state + ' ' + (t.freightWaitWhy || '')).join(' / ')); sus.forEach(s => { const k = game.trackMgr.manualSuspensions.indexOf(s); game.trackMgr.manualSuspensions.splice(k, 1); }); }
    game.trains.forEach(t => {
        if (!watch(t)) return;
        const b = game.trackMgr.blocks[t.trackId][t.currBlockIndex]; const L = logs[t.trainNo] = logs[t.trainNo] || { path: [], dest: t.dest, still: 0, at: '', max: 0 };
        const here = t.trackId + '@' + t.currBlockIndex;
        if (here !== L.at) { L.at = here; L.still = 0; const n = (b && blockStationName(b)) || ''; const s = (L.tid !== t.trackId ? ' [' + t.trackId + '] ' : ' ') + (n ? n + clk(game.currentTime) : '·'); L.tid = t.trackId; L.path.push(s); }
        else { L.still += 15; if (!isFreightTerminalTrack(t.trackId) && L.still > L.max) { L.max = L.still; L.where = here + ' ' + t.state; } }
        L.dest = t.dest;
    });
}
Object.keys(logs).forEach(k => { const L = logs[k]; console.log(`  ${k} → ${L.dest} 途中の最長の停止 ${Math.round(L.max / 60)}分 (${L.where || ''})\n     ` + L.path.join('')); });
const arr = (game.freightStats || {}).arrivals || {};
console.log('  到着', JSON.stringify(arr), 'つなぎ', JSON.stringify((game.freightStats || {}).links || {}));
if (!has('koshu')) { ck((arr['百済タ'] || 0) > 0, '百済タの着発線に着く'); ck((arr['安治川タ'] || 0) > 0, '安治川口タの着発線に着く'); }
else ck(Object.values(logs).some(L => L.path.join('').indexOf('[Higashi_Down]') >= 0 && /吹田貨/.test(L.path.join(''))), '甲種輸送が徳庵〜放出〜おおさか東線〜吹田貨 を走る');
ck(Object.values(logs).every(L => L.max < 1200), '途中の線路に20分以上止まらない');
console.log(ng ? 'NG ' + ng : 'すべて OK');
