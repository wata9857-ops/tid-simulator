/* 大阪環状線の列車の様子を30分ごとに出す (調べるための小道具)。
   使い方: node tools/harness.js --seed=20260922 tools/probe_loop.js [時間数] */
'use strict';
__boot();
const g = game, tm = g.trackMgr;
const t0 = Date.now();
const N = Number((__argv.find(a => /^\d+$/.test(a))) || 6);
function snap() {
    const ts = g.trains.filter(t => t.state !== 'finished' && (isLoopTrack(t.trackId) || isYumeTrack(t.trackId)));
    const h = ((g.currentTime / 3600) % 24).toFixed(2);
    console.log(h, '環状線・ゆめ咲線の列車', ts.length, '生成', g.spawner.loopSpawned || 0, '実時間', ((Date.now() - t0) / 1000).toFixed(0) + 's');
    ts.forEach(t => {
        const b = tm.blocks[t.trackId][t.currBlockIndex];
        console.log('   ', t.trainNo, t.type, t.dest, t.trackId, b && isRealStationBlock(b) ? blockStationName(b) + ':' + platformLabelOf(blockStationName(b), t.trackId, t.lane) : t.currBlockIndex,
                    t.state, Math.round(t.timer), 'stuck', Math.round(t.stuckTime), (t.vehicles || []).map(v => v.fullId).join('+'));
    });
}
for (let i = 0; i < N * 2; i++) { __run(1800); snap(); }
