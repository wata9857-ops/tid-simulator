/* 調べる道具: 7時に西九条の中線に何が居るか・ゆめ咲線の列車を出したときの列車番号 */
'use strict';
__boot();
const g = game;
__run(3600 * 7);
const before = new Set(g.trains);
const blk = loopStationBlock(g, 'Sakurajima_Up', loopIdx('西九条'));
console.log('中線', blk.lanes.map(o => o ? o.trainNo + ' ' + o.type + ' ' + o.dest + ' ' + o.state + ' loopSvc=' + !!o.loopSvc + ' slot=' + !!o.loopSlot : '-'));
g.trains.filter(t => t.state !== 'finished' && isYumeTrack(t.trackId)).forEach(t =>
    console.log('  ゆめ咲', t.trainNo, t.type, t.dest, t.state, 'loopSvc=' + !!t.loopSvc, (t.vehicles || []).map(v => v.fullId).join('+')));
const vs = g.fleet.assign('桜島', '普通', 'Sakurajima_Down', '西九条', '701', null);
const b2 = loopStationBlock(g, 'Sakurajima_Down', loopIdx('桜島'));
console.log('桜島', b2.lanes.map(o => o ? o.trainNo : '-'), 'vs', vs && vs.map(v => v.fullId));
const ok = g.addTrain({ type: '普通', dir: -1, trackId: 'Sakurajima_Down', dest: '西九条', startName: '桜島', name: '701', nextAction: 'turnback', vehicles: vs });
console.log('ok', ok, g.trains.filter(t => !before.has(t)).map(t => t.trainNo + ' ' + t.trackId + ' ' + t.state + ' ' + t.dest));
