/* 工臨 (ロングレールの輸送) と DD51 の単機回送を確かめる (js/38h-kourin.js)。
   使い方: node tools/harness.js --seed=20260922 tools/check_kourin.js [--hours=50]

   ■ 何を見るか
     1. 昼 (8〜16時) に向日町操を出る工臨があり、行き先が翌晩・翌々晩の作業の場所 (の最寄り駅) であること
     2. その返空 (空のチキ) が走り、向日町操へ帰り着くこと
     3. 23時ごろ (22〜24時) に向日町操を出る夜の工臨があること
     4. 工臨の始発はすべて向日町操であること
     5. DD51 の単機回送 (宮原操 ⇔ 向日町操 など) があること
     6. 作業の場所 (昼の工臨で運ぶ先) が複数の線区にまたがること
     7. 途中で例外が出ないこと */
'use strict';
globalThis.__NO_EVENTS = true;
__boot();

const hArg = (__argv.find(a => a.indexOf('--hours=') === 0) || '').split('=')[1];
const HOURS = Number(hArg) || 50;
const fails = [];
function check(ok, msg) { console.log((ok ? '  OK   ' : '  NG   ') + msg); if (!ok) fails.push(msg); }
const clk = (t) => { const h = Math.floor((t / 3600) % 24), m = Math.floor((t % 3600) / 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };

const legs = [];         // 発車した区間
const arrivals = [];     // 着いた区間
const baseLeg = Spawner.prototype.spawnWorkLeg;
Spawner.prototype.spawnWorkLeg = function (run) {
    const ok = baseLeg.call(this, run);
    if (ok && run.kr) {
        const L = run.pt.legs[run.idx];
        legs.push({ kind: run.kr.kind, no: L.no, from: L.from, dest: L.dest, t: game.currentTime, idx: run.idx,
                    empty: !!L.empty, unload: !!L.unload, work: run.kr.work || null, run: run,
                    veh: (run.train && run.train.vehicles || []).map(v => v.type).join('+') });
    }
    return ok;
};
const baseArrive = Spawner.prototype.workRunArrive;
Spawner.prototype.workRunArrive = function (t) {
    const run = t.workRun;
    if (run && run.kr && run.train === t) {
        const L = run.pt.legs[run.idx];
        arrivals.push({ kind: run.kr.kind, no: L.no, dest: L.dest, t: game.currentTime, empty: !!L.empty, unload: !!L.unload, run: run });
    }
    return baseArrive.call(this, t);
};

let err = null;
try {
    __run(HOURS * 3600);
} catch (e) { err = e; console.log(e && e.stack); }
check(!err, '走らせている間に例外が出ない');

console.log('\n--- 工臨・単機の区間 (発車) ---');
legs.forEach(x => console.log(`  ${clk(x.t)} ${x.kind.padEnd(5)} ${x.no} ${x.from}→${x.dest}${x.unload ? ' (取り卸し)' : ''}${x.empty ? ' (返空)' : ''} ${x.veh}` +
    (x.work ? ` … ${x.work.site.line} ${x.work.site.from}〜${x.work.site.to} ${x.work.kind.kind} (作業 ${clk(x.work.from)} / ${Math.floor(x.work.base / 86400)}日目の夜)` : '')));
console.log('--- 着いた区間 ---');
arrivals.forEach(x => console.log(`  ${clk(x.t)} ${x.kind.padEnd(5)} ${x.no} →${x.dest}${x.unload ? ' (取り卸し)' : ''}${x.empty ? ' (返空)' : ''}`));

// 1. 昼の工臨 (先の夜の作業へ)
const dayGo = legs.filter(x => x.kind === 'day' && x.idx === 0);
const dayFuture = dayGo.filter(x => { const h = (x.t / 3600) % 24; return h >= 8 && h < 17 && x.work && x.work.base > x.t; });
check(dayFuture.length >= 2, `昼に向日町操を出て、翌晩・翌々晩の作業の場所へレールを運ぶ工臨がある (${dayFuture.length}本)`);
const unloaded = arrivals.filter(x => x.kind === 'day' && x.unload);
check(unloaded.length >= 1, `昼の工臨が作業の場所の最寄り駅に着いて取り卸しをした (${unloaded.length}回)`);
// 2. 返空
const empties = legs.filter(x => x.empty && x.kind !== 'light');
const emptyHome = arrivals.filter(x => x.empty && x.kind !== 'light' && x.dest === '向日町操');
check(empties.length >= 1, `返空 (空のチキ) が走る (${empties.length}区間)`);
check(emptyHome.length >= 1, `返空が向日町操へ帰り着く (${emptyHome.length}本)`);
// 3. 23時ごろの工臨
const nightGo = legs.filter(x => x.kind === 'night' && x.idx === 0);
const night23 = nightGo.filter(x => { const h = (x.t / 3600) % 24; return h >= 21.9 && h < 24; });
check(night23.length >= 1, `23時ごろに向日町操を出る夜の工臨がある (${night23.length}本: ${night23.map(x => clk(x.t) + ' ' + x.no).join('・')})`);
// 4. 始発は向日町操
const goes = legs.filter(x => (x.kind === 'day' || x.kind === 'night') && x.idx === 0);
check(goes.length > 0 && goes.every(x => x.from === '向日町操'), `工臨の始発はすべて向日町操 (${goes.length}本)`);
check(goes.every(x => /DD51/.test(x.veh) && /チキ|ホキ/.test(x.veh)), '工臨は DD51 + チキ (ホキ) で組む');
// 5. 単機回送
const lights = legs.filter(x => x.kind === 'light');
check(lights.length >= 1, `DD51 の単機回送がある (${lights.length}区間: ${lights.map(x => x.from + '→' + x.dest).join('・')})`);
check(lights.every(x => /DD51/.test(x.veh) && !/チキ|ホキ/.test(x.veh)), '単機回送は機関車だけ');
// 6. 線区
const lines = new Set(dayGo.filter(x => x.work).map(x => x.work.site.line));
const planned = new Set();
const ops = game.ops;
Object.values(ops.nwFuture || {}).forEach(ws => ws.forEach(w => planned.add(w.site.line)));
(ops.nightWorks || []).forEach(w => planned.add(w.site.line));
check(lines.size >= 2, `昼の工臨の行き先が複数の線区にまたがる (${[...lines].join('・')})`);
check(planned.size >= 3, `計画した作業の場所が複数の線区にまたがる (${[...planned].join('・')})`);
check(Object.keys(ops.nwFuture || {}).length >= 1, `2晩先までの作業の計画を持っている (${Object.keys(ops.nwFuture || {}).map(d => d + '日目').join('・')})`);
// 機関車が消えていない
const p = ServiceRules.workPool;
const dd51 = p.locos.filter(v => v.workKey === 'dd51');
const running = (game.spawner.workRuns || []).filter(r => r.pt.loco === 'dd51' && r.vehicles && r.vehicles.length).length +
    game.trains.filter(t => t.state !== 'finished' && (t.vehicles || []).some(v => v.workKey === 'dd51')).length;
console.log(`  DD51 の居場所: ${dd51.map(v => v.id + '@' + v.at).join(' ')} / 走行・待機中 ${running}`);
check(dd51.length + running >= 5, `DD51 5両の行方が分かる (在庫 ${dd51.length} + 走行・待機 ${running})`);

console.log(fails.length ? `\nNG ${fails.length}件` : '\nすべて OK');
if (fails.length) process.exitCode = 1;
