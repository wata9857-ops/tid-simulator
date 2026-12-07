/* 調べる道具: 大阪から外回りで天王寺・大和路線へ向かう試しの列車がどこで止まるか */
'use strict';
globalThis.__NO_LOOP_SPAWN = true;
__boot();
const g = game, tm = g.trackMgr;
g.currentTime = Math.floor(g.currentTime / 86400) * 86400 + 11 * 3600;
const veh = g.spawner.assignVehicles('京都', '普通', 'Up_Out', '京都');
const t = new Train({ type: '回送', dir: 1, trackId: 'LoopE_Up', startName: '大阪', dest: '奈良', name: '試', nextAction: 'turnback', vehicles: veh }, g);
t.dest = '奈良';
g.trains.push(t);
for (let k = 0; k < 120; k++) {
    __run(30);
    const b = tm.blocks[t.trackId][t.currBlockIndex];
    const nb = tm.blocks[t.trackId][t.currBlockIndex + t.dir];
    console.log(k, t.trackId, t.currBlockIndex, b && isRealStationBlock(b) ? blockStationName(b) : '', t.state, t.dest, Math.round(t.timer),
                'next', nb ? (nb.x === -1000 ? 'X' : (blockStationName(nb) || '') + ' ' + nb.lanes.map(o => o ? o.trainNo : '-').join(',')) : '-');
    if (t.trackId.indexOf('Yamatoji') === 0) break;
}
const y = tm.blocks.Yamatoji_Up.find(b => b.stationIdx === loopIdx('天王寺') && b.x !== -1000);
console.log('大和路線 天王寺', y && y.lanes.map(o => o ? o.trainNo : '-'), lineJunctionTrack('LoopE_Up', loopIdx('天王寺'), '奈良'));
