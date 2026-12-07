/* 調べる道具: ほかの列車の居ない環状線で、普通1本が天王寺から一周する時間と、駅ごとの通過時刻 */
'use strict';
globalThis.__NO_LOOP_SPAWN = true;
__boot();
const g = game, tm = g.trackMgr;
g.currentTime = Math.floor(g.currentTime / 86400) * 86400 + 11 * 3600;
const ring = (__argv.find(a => a === 'soto') ? 'soto' : 'uchi');
const veh = g.fleet.assign('森ノ宮', '普通', 'LoopE_Up', '天王寺', '試', null);
const trk = ring === 'uchi' ? 'LoopW_Up' : 'LoopW_Down';
const t = new Train({ type: '普通', dir: trackDirOf(trk), trackId: trk, startName: '天王寺', dest: '大阪', name: '試', nextAction: 'turnback', vehicles: veh }, g);
t.dest = '天王寺'; t.loopSvc = false;
g.trains.push(t);
const t0 = g.currentTime;
let last = '天王寺', log = [];
for (let k = 0; k < 120 * 60 / CONFIG.TICK_SEC; k++) {
    g.update();
    const b = tm.blocks[t.trackId][t.currBlockIndex];
    const n = b && isRealStationBlock(b) ? blockStationName(b) : null;
    if (t.stuckTime === 600) {
        const ahead = [1, 2, 3, 4].map(d => { const x = tm.blocks[t.trackId][t.currBlockIndex + d * t.dir]; return x ? (x.x === -1000 ? 'X' : x.lanes.map(o => o ? o.trainNo + ':' + o.state : '-').join(',')) : '?'; });
        console.log('止まっている', t.trackId, t.currBlockIndex, n, t.state, Math.round(t.timer), '前', ahead.join(' | '),
                    '信号', g.signals && g.signals.aspectAhead ? g.signals.aspectAhead(t) : '', '見合わせ', g.trackMgr.isSuspended(t.trackId, t.currBlockIndex + t.dir, t));
    }
    if (n && n !== last) { log.push(n + ' ' + ((g.currentTime - t0) / 60).toFixed(1)); last = n; if (n === '天王寺') break; }
}
console.log(ring, log.join(' / '));
