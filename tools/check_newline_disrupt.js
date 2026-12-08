/* 新線の輸送障害 (人身事故 60分) で、手前の折り返し・直通の打ち切り・再開後の回復を確かめる。
   使い方: node tools/harness.js --seed=20260922 tools/check_newline_disrupt.js --line=hanwa
   ■ 見ること
     ・見合わせのあいだ、区間の外で 20分以上動けない列車が少ない (手前で折り返す・抑止は駅で)
     ・再開後 90分で 20分以上動けない列車が無くなる
     ・例外が出ない */
'use strict';
__boot();
const key = ((__argv.find(a => a.indexOf('--line=') === 0) || '--line=hanwa').split('=')[1]);
const L = BRANCH_LINE_BY_KEY[key];
let failures = 0;
function ok(label, cond, detail) { console.log((cond ? '  OK   ' : '  NG   ') + label + (detail ? '  (' + detail + ')' : '')); if (!cond) failures++; }
CONFIG.majorIncidentChance = 0;
game.recovery.majorAt = Infinity;
game.incidents.nextAt = Infinity;
__run(9.0 * 3600);
const tracks = [lineTrackId(key, 1), lineTrackId(key, -1)];
const n = Object.keys(L.stations).length;
const basePick = game.incidents.pickLocation;
game.incidents.pickLocation = function () {
    const blks = (tid) => game.trackMgr.blocks[tid] || [];
    const cand = game.trains.filter(t => tracks.indexOf(t.trackId) >= 0 && t.state !== 'finished' && t.currBlockIndex >= 0 && (() => {
        const b = blks(t.trackId)[t.currBlockIndex];
        return b && !isRealStationBlock(b) && b.x !== -1000;
    })());
    cand.sort((a, b) => Math.abs(a.currBlockIndex - blks(a.trackId).length / 2) - Math.abs(b.currBlockIndex - blks(b.trackId).length / 2));
    if (cand.length) { const t = cand[0]; return { train: t, trackId: t.trackId, index: t.currBlockIndex }; }
    return basePick.apply(this, arguments);
};
const inc = game.incidents.trigger('jinshin');
game.incidents.pickLocation = basePick;
ok('人身事故を起こせた', !!inc, inc ? inc.place : '');
if (!inc) { console.log('>>> 1 件 不合格'); process.exit(0); }
const DUR = 3600;
inc.type = Object.assign({}, inc.type, { maxBlockSec: DUR + 60 });
inc.timer = inc.totalSec = DUR;
inc.announcedAt = game.currentTime + DUR;
const t0 = game.currentTime;
const inSus = (t) => game.trackMgr.manualSuspensions.some(m => m.trackId === t.trackId && t.currBlockIndex >= m.start && t.currBlockIndex <= m.end);
const still = new Map();
const pos = (t) => t.trackId + '#' + t.currBlockIndex + t.state;
const longOut = new Map(), longAfter = new Map();
let turns = 0;
const sample = 30;
function tick(after) {
    for (const t of game.trains) {
        if (t.state === 'finished' || t.state === 'in_depot' || t.currBlockIndex < 0 || t === inc.train) { still.delete(t.id); continue; }
        if (t.shortTurnAt && !t._ndTurn) { t._ndTurn = true; turns++; }
        const p = pos(t), s = still.get(t.id);
        if (!s || s.p !== p) { still.set(t.id, { p: p, since: game.currentTime }); continue; }
        const dur = game.currentTime - s.since;
        if (dur >= 1200 && t.state !== 'stopped_at_depot' && !(t.state === 'stopped' && t.isFinalStop) && !/回送|臨時/.test(t.type) || dur >= 3600) {
            const b = (game.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
            const where = (b && b.stationIdx >= 0 && blockStationName(b)) || t.trackId + '#' + t.currBlockIndex;
            const rec = `${t.trainNo} ${t.trackId} ${where} ${t.state} 行先${t.dest}`;
            if (!after && !inSus(t)) longOut.set(t.id, rec);
            if (after && dur >= 1200) longAfter.set(t.id, rec + ' ' + Math.round(dur / 60) + '分');
        }
    }
}
let err = null;
try {
    while (game.incidents.active.indexOf(inc) >= 0 && game.currentTime - t0 < DUR + 900) { __run(sample); tick(false); }
    for (let s = 0; s < 90 * 60; s += sample) { __run(sample); if (s >= 30 * 60) tick(true); else still.clear(); }
} catch (e) { err = e; }
console.log(`  ${L.name || key} 見合わせ ${inc.place}  手前の折り返し ${turns}本`);
ok('例外が出ない', !err, err ? err.stack.split('\n').slice(0, 3).join(' / ') : '');
ok('見合わせ中、区間の外で20分以上動けない列車が 6本以下', longOut.size <= 6, longOut.size + '本 ' + [...longOut.values()].slice(0, 6).join(' | '));
ok('再開後 (30〜90分) に20分以上動けない列車が 3本以下', longAfter.size <= 3, longAfter.size + '本 ' + [...longAfter.values()].slice(0, 6).join(' | '));
console.log(failures ? `>>> ${failures} 件 不合格` : '>>> すべて合格');
