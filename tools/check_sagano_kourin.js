/* 嵯峨野線の工臨と、臨時の予定の指令 (中止・早発・遅発)・はるかの行先を確かめる (利用者の指摘 2026-12)。
   使い方: node tools/harness.js --seed=20260922 tools/check_sagano_kourin.js

   ■ 何を見るか
     1. 向日町操 → 京都 (渡り線で嵯峨野線ホーム) → 嵯峨嵐山 (取り卸し) → 京都 → 向日町操 の昼の工臨が最後まで走り切る
        (以前は返空が京都の手前で止まり続けた: 臨時の列車が 30番しか選べず、はるかの来る間は 30番を使わせないため)
     2. 京都で向きを変える区間が、京都駅の留置線 (本線側) に入らない (in_depot にならない)
     3. 嵯峨野線ホーム行きの区間が本線の京都に着かない
     4. 臨時の予定の表に指令のボタンが出て、早発・遅発で時刻が変わり、中止で取りやめになる
     5. はるかの行先が関西空港で、新大阪で線路図の外へ出る */
'use strict';
globalThis.__NO_EVENTS = true;
__boot();
const fails = [];
function check(ok, msg) { console.log((ok ? '  OK   ' : '  NG   ') + msg); if (!ok) fails.push(msg); }
const clk = (t) => { const h = Math.floor((t / 3600) % 24), m = Math.floor((t % 3600) / 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };

__run(Math.max(60, 8 * 3600 - game.currentTime));
const site = NIGHT_WORK_SITES.find(s => s.line === '嵯峨野線');
const kind = NIGHT_WORK_KINDS.find(k => KOURIN_RAIL_KINDS.indexOf(k.kind) >= 0 && (!k.on || k.on === 'branch'));
const w = { site, kind, state: 'plan', from: 0, dur: 3600, base: 2 * 86400, giveUp: 0 };
nwPrepareWork(game, w);
const run = kourinDayRun(game, w, game.currentTime + 300, 0);
check(!!run, `嵯峨野線 (${site.from}〜${site.to}) の昼の工臨を組める: ${run ? run.pt.legs.map(L => L.from + '→' + L.dest).join(' / ') : 'なし'}`);

// 指令を試すための仕業 (向日町操 → 宮原操 の単機を2本。1本は早発→遅発、1本は中止)
const r1 = kourinLightRun(game, '向日町操', '宮原操', game.currentTime + 3 * 3600, '検査');
const r2 = kourinLightRun(game, '向日町操', '宮原操', game.currentTime + 4 * 3600, '検査');
game.spawner.checkWorkPatterns(game.currentTime);
const rows = rinjiScheduleRows(game);
const row1 = rows.find(r => r.ctl && r.ctl.id === r1.rjId);
check(!!row1 && /中止/.test(rinjiCtlHtml(row1)) && /早発/.test(rinjiCtlHtml(row1)), '臨時の予定の行に 中止・早発・遅発 のボタンが出る');
const t0 = r1.times[0];
let res = game.dispatch({ name: 'rinji', op: 'shift', kind: 'run', id: r1.rjId, min: -20 });
check(res.ok && r1.times[0] === t0 - 1200, `早発 20分で発車の時刻が ${clk(t0)} → ${clk(r1.times[0])} になる (${res.msg})`);
res = game.dispatch({ name: 'rinji', op: 'shift', kind: 'run', id: r1.rjId, min: 5 });
check(res.ok && r1.times[0] === t0 - 900, `遅発 5分で ${clk(r1.times[0])} になる`);
res = game.dispatch({ name: 'rinji', op: 'cancel', kind: 'run', id: r2.rjId });
check(res.ok && r2.state === 'done', `中止で仕業が取りやめになる (${res.msg})`);
const cancelRows = rinjiScheduleRows(game).filter(r => r.status === '取消' && r.no === r2.pt.legs.concat(r2.rjCutLegs || [])[0].no);
check(cancelRows.length >= 1, '取りやめた区間が表に「取消」で残る');

// 夜の工臨 (まだ仕業になっていないもの) の中止・時刻変更
const nw = (game.ops.nwFuture && Object.values(game.ops.nwFuture).flat().find(x => x.railTrain && !x.railSpawned)) || null;
if (nw) {
    rinjiScheduleRows(game);
    const d0 = nw.railTrain.depart;
    res = game.dispatch({ name: 'rinji', op: 'shift', kind: 'work', id: rinjiWorkId(nw), min: -30 });
    check(res.ok && nw.railTrain.depart === d0 - 1800, `夜の工臨を 30分早発にできる (${clk(d0)} → ${clk(nw.railTrain.depart)})`);
    res = game.dispatch({ name: 'rinji', op: 'cancel', kind: 'work', id: rinjiWorkId(nw) });
    check(res.ok && !nw.railTrain, '夜の工臨を中止できる (レール運搬車で運ぶ形に戻る)');
}

let last = '', mainKyoto = 0, kyotoDepot = 0, stuckMax = 0, harukaDests = new Set(), harukaGone = 0;
const harukaSeen = new Map();
__run(7 * 3600, (g) => {
    const t = run.train;
    if (t && t.state !== 'finished') {
        const b = (g.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
        const st = b && isRealStationBlock(b) ? blockStationName(b) : '';
        if (st === '京都' && !isSaganoTrack(t.trackId)) mainKyoto++;
        if (t.state === 'in_depot' && (t.startName === '京都' || t.trackId === '__depot__')) kyotoDepot++;
        if (t.state !== 'waiting_start') stuckMax = Math.max(stuckMax, t.stuckTime || 0);
        const s = `${t.trainNo} ${t.trackId} ${st}`;
        if (s !== last && st) { console.log(`    ${clk(g.currentTime)} ${t.trainNo} ${t.state} ${t.trackId} ${st} (${t.dest}行き)`); last = s; }
    }
    for (const h of g.trains) {
        if (!/はるか/.test(h.trainNo || '') || h.dir !== -1 || h.state === 'finished') continue;
        harukaDests.add(h.dest);
        harukaSeen.set(h, h.trackId);
    }
});
for (const [h] of harukaSeen) if (h.state === 'finished') harukaGone++;
check(run.state === 'done' && run.idx === run.pt.legs.length, `昼の工臨が向日町操へ帰り着いた (区間 ${run.idx}/${run.pt.legs.length}・${run.state})`);
check(mainKyoto === 0, `嵯峨野線の工臨が本線の京都に入らない (${mainKyoto} tick)`);
check(kyotoDepot === 0, `京都で向きを変える区間が京都駅の留置線に入らない (${kyotoDepot} tick)`);
check(stuckMax < 1800, `走っている間に30分以上止まらない (最大 ${Math.round(stuckMax / 60)}分)`);
check(harukaDests.size > 0 && [...harukaDests].every(d => d === '関西空港'), `下りのはるかの行先は関西空港 (${[...harukaDests].join('・') || 'なし'})`);
check(harukaGone > 0, `下りのはるかが新大阪で線路図の外へ出る (${harukaGone}本)`);

console.log(fails.length ? `\nNG ${fails.length}件` : '\nすべて OK');
if (fails.length) process.exitCode = 1;
