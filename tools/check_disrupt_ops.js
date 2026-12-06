/* 支障区間の手前での運転 (見合わせ中の抑止・手前の折り返し) を検証する。

   使い方: node tools/harness.js --seed=20261206 tools/check_disrupt_ops.js

   ■ 利用者の指定
     ・駅間で長く止めない。見合わせ区間へ向かう列車は、ホームのある駅で抑止する
       (駅に入れる余地が無いときだけ駅間で待つ)
     ・手前の駅で折り返すと決めた列車は、ふつうに (閉塞・在線の決まりだけで) その駅まで走り、
       すぐに折り返して戻ってくる。先へ行く列車と同じように抑止・徐行で長く待たせない
   ■ 見ること
     ・JR神戸線で90分の人身事故を起こし、見合わせのあいだに
         駅間で止まっていた列車の延べ時間 (見合わせ区間の外 / 中)
         折り返しを決めてから折り返すまでの時間
     ・再開後に見合わせ区間の手前の詰まりが解けるまでの時間
*/
'use strict';

__boot();

let failures = 0;
function ok(label, cond, detail) {
    console.log((cond ? '  OK   ' : '  NG   ') + label + (detail ? (cond ? '  (' : '  -> ') + detail : ''));
    if (!cond) failures++;
}
function head(s) { console.log('\n=== ' + s + ' ==='); }

CONFIG.majorIncidentChance = 0;
game.recovery.majorAt = Infinity;
game.incidents.nextAt = Infinity;
__run(6.0 * 3600);           // 朝ラッシュの終わりごろ

const MAIN = ['Up_Out', 'Up_In', 'Down_In', 'Down_Out'];
const LO = STATION_MAP['芦屋'], HI = STATION_MAP['尼崎'];

// JR神戸線 (芦屋〜尼崎) を走っている列車で人身事故を起こす
head('JR神戸線で90分の人身事故');
const basePick = game.incidents.pickLocation;
game.incidents.pickLocation = function (type) {
    const cand = game.trains.filter(t => MAIN.indexOf(t.trackId) >= 0 && t.currBlockIndex >= 0 && (() => {
        const b = game.trackMgr.blocks[t.trackId][t.currBlockIndex];
        return b && b.stationIdx >= LO && b.stationIdx < HI && !isRealStationBlock(b);
    })());
    if (cand.length) { const t = cand[0]; return { train: t, trackId: t.trackId, index: t.currBlockIndex }; }
    // 区間に列車がいなければ、立花〜尼崎間の線路で起こす (当該列車なし)
    const blk = stationBlockOn(game, 'Down_In', '立花');
    return { train: null, trackId: 'Down_In', index: blk.index + 1 };
};
const inc = game.incidents.trigger('jinshin');
game.incidents.pickLocation = basePick;
ok('人身事故を起こせた', !!inc, inc ? inc.place + (inc.staged ? ' (段階開通あり)' : '') : '');
if (!inc) throw new Error('人身事故を起こせない');
const DUR = 5400;
inc.type = Object.assign({}, inc.type, { maxBlockSec: DUR + 60 });
inc.timer = inc.totalSec = DUR;
inc.announcedAt = game.currentTime + DUR;
const t0 = game.currentTime;

const inSus = (t) => game.trackMgr.manualSuspensions.some(m => m.trackId === t.trackId && t.currBlockIndex >= m.start && t.currBlockIndex <= m.end);
const blockOf = (t) => (game.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
function stoppedBetween(t) {
    if (t.state === 'finished' || t.state === 'in_depot' || t.currBlockIndex < 0 || t === inc.train) return false;
    const b = blockOf(t);
    if (!b || b.x === -1000 || isRealStationBlock(b)) return false;
    return t.state === 'holding' || t.state === 'stopped' || (t.stuckTime || 0) > 0;
}

const decided = new Map();    // 列車ID → { at, st }
const turned = [];            // 折り返しまでの秒
let betweenOut = 0, betweenIn = 0, longOut = 0;
const runLen = new Map();     // 駅間で止まり続けている秒
const sample = 15;
function tick() {
    const now = game.currentTime;
    for (const t of game.trains) {
        // 手前の折り返し
        if (t.shortTurnAt && t.dest === t.shortTurnAt && !decided.has(t.id) && t.state !== 'finished') {
            const tb = stationBlockOn(game, t.trackId, t.shortTurnAt);
            decided.set(t.id, { at: now, st: t.shortTurnAt, dir: t.dir, eta: tb ? shortTurnEta(t, tb.index) : 0,
                                from: t.trackId + '#' + t.currBlockIndex, held: 0, between: 0 });
        }
        const d = decided.get(t.id);
        if (d && !d.done && (t.state === 'turning_back' || t.dir !== d.dir || t.dest !== d.st || t.state === 'finished')) {
            d.done = true; turned.push(now - d.at);
            if (__argv.indexOf('--verbose') >= 0 && now - d.at > 1200)
                console.log(`    折返${Math.round((now - d.at) / 60)}分: ${t.trainNo} ${d.from}→${d.st} 見込${Math.round(d.eta / 60)}分 駅で待ち${Math.round(d.held / 60)}分 駅間で止まり${Math.round(d.between / 60)}分`);
        } else if (d && !d.done) {
            const b = blockOf(t);
            if (b && (t.state === 'holding' || t.state === 'stopped' || (t.stuckTime || 0) > 0)) {
                if (isRealStationBlock(b)) d.held += sample; else d.between += sample;
            }
        }
        if (MAIN.indexOf(t.trackId) < 0) continue;
        if (stoppedBetween(t)) {
            if (inSus(t)) betweenIn += sample; else betweenOut += sample;
            const n = (runLen.get(t.id) || 0) + sample;
            runLen.set(t.id, n);
            if (n === 600 && !inSus(t)) {
                longOut++;
                if (__argv.indexOf('--verbose') >= 0) {
                    const b = blockOf(t), nb = (game.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex + t.dir];
                    console.log(`    駅間10分: ${t.trainNo} ${t.type} ${t.trackId}#${t.currBlockIndex} 駅${b.stationIdx >= 0 ? STATIONS[b.stationIdx].name : '?'}付近 ` +
                                `行先${t.dest} 状態${t.state} 折返${t.shortTurnAt || '-'} 抑止${t.isManuallySuspended ? (t.recoveryHold || t.jamHold ? 'R' : 'M') : '-'} ` +
                                `前${nb ? nb.lanes.filter(l => l && l !== t).map(l => l.trainNo + ':' + l.state).join(',') : '?'} 見合わせ${game.trackMgr.isSuspended(t.trackId, t.currBlockIndex + t.dir) ? '前' : '-'}`);
                }
            }
        } else runLen.delete(t.id);
    }
}
while (game.incidents.active.indexOf(inc) >= 0 && game.currentTime - t0 < DUR + 600) { __run(sample); tick(); }
const susMin = Math.round((game.currentTime - t0) / 60);
const pending = [...decided.values()].filter(d => !d.done).length;

head('見合わせ中 (' + susMin + '分)');
console.log(`  駅間で止まっていた延べ時間: 区間の外 ${Math.round(betweenOut / 60)}分 / 区間の中 ${Math.round(betweenIn / 60)}分`);
console.log(`  区間の外で駅間に10分以上止まった列車: ${longOut}本 / 駅での順次抑止 延べ ${Math.round((game.queueHoldTicks || 0) * CONFIG.TICK_SEC / 60)}分`);
turned.sort((a, b) => a - b);
const med = turned.length ? turned[Math.floor(turned.length / 2)] : 0;
const within20 = turned.filter(s => s <= 1200).length;
console.log(`  手前の折り返し: 決定 ${decided.size}本 / 折り返し済み ${turned.length}本 (中央値 ${Math.round(med / 60)}分・20分以内 ${within20}本・最長 ${Math.round((turned[turned.length - 1] || 0) / 60)}分) / 未了 ${pending}本`);

// 再開後: JR神戸線で駅間に止まっている列車がいなくなるまで
head('再開後');
const r0 = game.currentTime;
let clearAt = -1, betweenAfter = 0;
for (let s = 0; s < 3 * 3600; s += sample) {
    __run(sample);
    const n = game.trains.filter(t => MAIN.indexOf(t.trackId) >= 0 && stoppedBetween(t) && (t.stuckTime || 0) >= 120 && (() => {
        const b = blockOf(t); return b && b.stationIdx >= STATION_MAP['西明石'] && b.stationIdx <= STATION_MAP['大阪'];
    })()).length;
    betweenAfter += n * sample;
    if (n === 0 && clearAt < 0 && s >= 300) clearAt = s;
    if (clearAt >= 0 && s - clearAt > 600) break;
}
const plansLeft = game.recovery.plans.filter(p => p.incId === inc.id).length;
console.log(`  駅間で2分以上止まる列車が無くなるまで: ${clearAt < 0 ? '3時間以上' : Math.round(clearAt / 60) + '分'} / その間の延べ ${Math.round(betweenAfter / 60)}分 / 順次解除の残り ${plansLeft}件`);

head('判定');
ok('区間の外で駅間に10分以上止まった列車が少ない (支障の発生時に駅間にいた列車を含む)', longOut <= 10, longOut + '本');
ok('手前の折り返しを決めた列車の多くが20分以内に折り返した',
   turned.length === 0 || within20 >= Math.ceil(turned.length * 0.6), `${within20}/${turned.length}本`);
ok('再開後に詰まりが解けた (2時間以内)', clearAt >= 0 && clearAt <= 7200, clearAt < 0 ? 'なし' : Math.round(clearAt / 60) + '分');

console.log('\n' + (failures ? 'NG ' + failures : 'すべて OK'));

