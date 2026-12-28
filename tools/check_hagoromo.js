/* 羽衣線 (鳳 5番 ⇔ 東羽衣。1本の編成が往復) で支障が起きても、鳳の5番に別の列車が現れて、東羽衣から戻る列車が入れなくならないか。
   使い方: node tools/harness.js --seed=5 tools/check_hagoromo.js [--v] */
'use strict';
__boot();
const V = __argv.indexOf('--v') >= 0, B = () => game.trackMgr.blocks;
CONFIG.majorIncidentChance = 0; game.recovery.majorAt = Infinity; game.incidents.nextAt = Infinity; game.nextMinorTroubleTime = Infinity;
let fail = 0; const ok = (l, c, d) => { console.log((c ? '  OK   ' : '  NG   ') + l + (d ? '  (' + d + ')' : '')); if (!c) fail++; };
const live = (t) => t.state !== 'finished' && t.state !== 'in_depot';
const H = () => game.trains.filter(t => live(t) && /^Hagoromo/.test(t.trackId || ''));
const d = (x) => x ? [x.trainNo, x.type, x.dest, x.trackId, '#' + x.currBlockIndex, 'dir' + x.dir, x.state, 'tm' + Math.round(x.timer || 0), 'tb' + (x.turnbackTrack || ''), x.isManuallySuspended ? 'MS' : '', x._holdWhy || '', '止' + Math.round((x.stuckTime || 0) / 60)].filter(Boolean).join(' ') : '.';
const own = stationBlockOn(game, 'Hagoromo_Down', '鳳'), L5 = stationRouteLanes('鳳', 'Hagoromo_Down', 'arrive');
if (V) console.log('鳳', JSON.stringify(own.lanes.length), '羽衣線の着', JSON.stringify(L5), 'Hanwa_Up', JSON.stringify(stationRouteLanes('鳳', 'Hanwa_Up', 'arrive')), JSON.stringify(stationRouteLanes('鳳', 'Hanwa_Down', 'arrive')));
while (game.currentTime % 86400 < 7 * 3600) __run(60);
const only = (__argv.find(a => a.indexOf('--case=') === 0) || '').slice(7);      // 例: --case=syaryo:-1,shingo:1
const cases = [['jinshin', 1], ['syaryo', 1], ['shingo', 1], ['shingo', -1], ['syaryo', -1], ['cmd', 1], ['cmd', -1]].filter(c => !only || only.split(',').indexOf(c.join(':')) >= 0);
for (const [id, dir] of cases) {
    // 羽衣線の列車がその向きで駅間に出るのを待つ
    let t = null; for (let k = 0; k < 90 * 4 && !t; k++) { __run(15); t = H().find(o => o.dir === dir && !isRealStationBlock(B()[o.trackId][o.currBlockIndex])); }
    if (!t) { ok(id + ' ' + dir + ' の前に羽衣線の列車が走っている', false, H().map(d).join(' | ')); continue; }
    const at = { trackId: t.trackId, index: t.currBlockIndex }; let inc = null, sus = null;
    if (id === 'cmd') { sus = [{ trackId: 'Hagoromo_Up', start: 216, end: 219, owner: 'test' }, { trackId: 'Hagoromo_Down', start: 216, end: 219, owner: 'test' }]; sus.forEach(m => game.trackMgr.manualSuspensions.push(m)); }
    else { const p = game.incidents.pickLocation; game.incidents.pickLocation = () => ({ train: id === 'shingo' ? null : t, trackId: at.trackId, index: at.index }); inc = game.incidents.trigger(id); game.incidents.pickLocation = p;
        if (!inc) { ok(id + ' を起こせる', false); continue; } inc.timer = inc.totalSec = 1500; inc.announcedAt = game.currentTime + 1500; if (inc.train) inc.train.minorTroubleTimer = 1500; }
    const T0 = game.currentTime; let max = 0, extra = '', last = '', block = '';
    for (let m = 0; m < 75; m++) { __run(60); if (sus && m === 25) game.trackMgr.manualSuspensions = game.trackMgr.manualSuspensions.filter(x => sus.indexOf(x) < 0);
        const hs = H(), o5 = L5.map(i => own.lanes[i]).filter(Boolean); if (hs.length > max) { max = hs.length; extra = (m + 1) + '分後 ' + hs.map(d).join(' | '); }
        const x = hs.map(d).join(' | ') + ' 5番: ' + o5.map(d).join(','); if (V && x.replace(/tm\d+|止\d+/g, '') !== last) { last = x.replace(/tm\d+|止\d+/g, ''); console.log('   ', m + 1, x); } }
    const hs = H();
    ok(`${id} (${dir > 0 ? '東羽衣行き' : '鳳行き'}): 羽衣線の編成は1本のまま`, max <= 1, max > 1 ? extra : '');
    ok(`${id} (${dir > 0 ? '東羽衣行き' : '鳳行き'}): 再開50分後に往復している`, hs.length >= 1 && hs.every(o => (o.stuckTime || 0) < 900 && o.dest === (o.dir === 1 ? "東羽衣" : "鳳") || o.state === "turning_back"), hs.map(d).join(' | ') + ' 5番 ' + L5.map(i => d(own.lanes[i])).join(','));
}
console.log(fail ? `>>> ${fail} 件 不合格` : '>>> すべて合格');
