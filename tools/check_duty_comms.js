/* 編成検索の強化と、列車ごとの「指令との交信」、整理した指令連絡を確かめる。
   使い方: node tools/harness.js --seed=20260922 --tid tools/check_duty_comms.js

   ■ 何を見るか
     1. 08:00 まで走らせ、輸送障害を1件起こし、指令の操作 (抑止・解除・行先変更・回送への変更) を出す
     2. 12:00 まで走らせる
     3. 操作した列車ごとに、列車無線の交信 (呼び出し・どうぞ・復唱・了解) が残っている。
        回送への変更は「○○駅止まりとし、その後回送扱いとします」の形になっている
     4. 編成検索: 状態・留置の場所・これからの予定・指令との交信が出る。列車番号・現在駅・状態で引ける
     5. 列車の詳細: 運転整理・指令の措置と、指令との交信が出る
     6. 記録の「指令連絡」: 整理した件数が記録の件数より少なく、同じ用件が重なっていない
     7. 両方の画面 (Super-TID / クラシック) の記録が例外なく描ける */
'use strict';
__boot();

const fails = [];
function check(ok, msg, detail) { console.log((ok ? '  OK   ' : '  NG   ') + msg + (detail ? '  (' + detail + ')' : '')); if (!ok) fails.push(msg); }
let err = null;
const guard = (f) => { try { return f(); } catch (e) { err = err || e; console.log(e && e.stack); return null; } };

const tui = new TidUI(game);
game.tidUI = tui;
const duty = new TidDuty(game);
game.tidDuty = duty;

function runTo(hour) {
    const now = game.currentTime;
    let target = Math.floor(now / 86400) * 86400 + hour * 3600;
    if (target <= now) target += 86400;
    guard(() => __run(target - now));
}

console.log('\n--- 1. 08:00 まで走らせて、障害と指令の操作 ---');
runTo(8);
const inc = guard(() => game.incidents.trigger('jinshin')) || guard(() => game.incidents.trigger());
check(!!inc, '輸送障害を起こせた', inc ? inc.place + ' ' + inc.type.name : '');
const incTrain = inc && inc.train ? inc.train : null;

const pax = game.trains.filter(t => t.state !== 'finished' && t.state !== 'in_depot' && t.trainNo &&
    ['普通', '快速', '新快速'].indexOf(t.type) >= 0 && t !== incTrain && !t.isManuallySuspended);
const used = new Set();
const pick = (f) => { const t = pax.find(x => !used.has(x.id) && f(x)); if (t) used.add(t.id); return t; };
const done = [];   // { t, name, r }

// 抑止 (この先の駅で) → 解除
const tHold = pick(x => dispatchHoldStations(game, x).length >= 2);
if (tHold) {
    const at = dispatchHoldStations(game, tHold)[1];
    const r = game.dispatch({ name: 'hold', trainId: tHold.id, at: at });
    done.push({ t: tHold, name: 'hold', r: r });
    __run(120);
    const r2 = game.dispatch({ name: 'release', trainId: tHold.id });
    done.push({ t: tHold, name: 'release', r: r2 });
}
// 行先変更 (この先の駅で打ち切り)
let tDest = null, destTo = null;
for (const x of pax) {
    if (used.has(x.id)) continue;
    const ahead = trainStationsAhead(game, x, 6).filter(s => s !== x.dest);
    for (const s of ahead.slice(1)) {
        if (dispatchTerminateProblem(game, x, s)) continue;
        const r = game.dispatch({ name: 'change', trainId: x.id, dest: s, type: 'no_change' });
        if (r && r.ok) { tDest = x; destTo = s; done.push({ t: x, name: 'change', r: r }); break; }
    }
    if (tDest) { used.add(tDest.id); break; }
}
// 回送への変更 (○○駅止まりとし、その後回送扱い)
let tDh = null;
for (const x of pax) {
    if (used.has(x.id)) continue;
    if (!x.canChangeTypeTo || !x.canChangeTypeTo('回送')) continue;
    const ahead = trainStationsAhead(game, x, 6).filter(s => s !== x.dest);
    for (const s of ahead.slice(1)) {
        if (dispatchTerminateProblem(game, x, s)) continue;
        const r = game.dispatch({ name: 'change', trainId: x.id, dest: s, type: '回送' });
        if (r && r.ok) { tDh = x; done.push({ t: x, name: 'deadhead', r: r }); break; }
    }
    if (tDh) { used.add(tDh.id); break; }
}
// 編成は 12:00 までに列車から外れることがあるので、操作した時点で控えておく
const fidOf = (t) => t && t.vehicles && t.vehicles[0] ? (t.vehicles[0].fullId || t.vehicles[0].id) : null;
const fidAtCmd = fidOf(tDh) || fidOf(tDest) || fidOf(tHold);
done.forEach(d => console.log(`  指令: ${d.name} ${d.t.trainNo} → ${d.r && d.r.ok ? 'OK' : 'NG'} ${d.r ? d.r.msg : ''}`));
check(done.filter(d => d.r && d.r.ok).length >= 3, '指令の操作を3つ以上通せた', String(done.filter(d => d.r && d.r.ok).length));

console.log('\n--- 2. 12:00 まで走らせる ---');
runTo(12);
const rl = game.radioLog;
check(!!rl, '列車無線の記録がある');
const allEx = rl ? rl.all(2000) : [];
const nTrains = rl ? Object.keys(rl.byTrain).filter(k => rl.byTrain[k].ex.length).length : 0;
console.log(`  交信 ${allEx.length}件 / 列車 ${nTrains}本 / 重ねなかった ${rl ? rl.stats.skipped : 0}件`);
const kinds = {};
allEx.forEach(x => { kinds[x.kind] = (kinds[x.kind] || 0) + 1; });
console.log('  種類: ' + Object.keys(kinds).map(k => k + ' ' + kinds[k]).join(' / '));

console.log('\n--- 3. 操作した列車の交信 ---');
const text = (th) => th ? th.ex.map(x => x.lines.map(l => l.who + '「' + l.text + '」').join('\n')).join('\n') : '';
done.filter(d => d.r && d.r.ok).forEach(d => {
    const th = rl && rl.forTrainId(d.t.id);
    const s = text(th);
    check(!!th && th.ex.length > 0, `${d.name} ${d.t.trainNo}: 列車に交信が残っている`, th ? th.ex.length + '件' : 'なし');
    check(/大阪総合指令所から .+運転士、応答願います。どうぞ。/.test(s) && /了解しました/.test(s) && /復唱よし|指令了解/.test(s),
          `${d.name} ${d.t.trainNo}: 呼び出し・復唱・締めの形になっている`);
});
if (tDh) {
    const s = text(rl && rl.forTrainId(tDh.id));
    check(/駅止まりとし、その後回送扱いとします/.test(s), `回送への変更 ${tDh.trainNo}: 「○○駅止まりとし、その後回送扱いとします」`);
    const m = s.split('\n').find(l => /回送扱い/.test(l));
    if (m) console.log('    例: ' + m);
}
if (tDest) {
    const s = text(rl && rl.forTrainId(tDest.id));
    check(new RegExp(destTo).test(s) && /駅、こちら大阪総合指令所/.test(s), `行先変更 ${tDest.trainNo}: 行先 ${destTo} と、駅への連絡がある`);
}
if (incTrain) {
    const th = rl && rl.forTrainId(incTrain.id);
    check(!!th && th.ex.some(x => x.kind === '輸送障害'), `障害の当該列車 ${incTrain.trainNo} に乗務員との交信が残っている`);
}
check(allEx.some(x => x.src === '自動 (運転整理)') || allEx.some(x => x.kind === '防護無線' || x.kind === '見合わせ'),
      '自動の運転整理・防護無線/見合わせで止められた列車の交信もできる');
// 1件の例を出す
const sample = allEx.find(x => x.src === '指令');
if (sample) { console.log('  例 (' + sample.no + ' ' + sample.title + '):'); sample.lines.forEach(l => console.log('    ' + l.who + '「' + l.text + '」')); }

console.log('\n--- 4. 編成検索 ---');
const target = (tDh || tDest || tHold);
const fid = fidAtCmd;
check(!!fid, '操作した列車の編成がわかる', fid || '');
let body = '';
if (fid) {
    guard(() => { duty.open = true; duty.openFleet(fid); });
    body = __elements['tid-duty-body'].innerHTML;
    check(body.indexOf('状態') >= 0 && body.indexOf('行路') >= 0, '編成の画面に状態と行路が出る');
    check(body.indexOf('指令との交信') >= 0 && body.indexOf('rd-ex') >= 0, '編成の画面に指令との交信が出る');
}
const byNo = target ? guard(() => dutySearch(game, (target.trainNo || ''), 'train', '', 20)) || [] : [];
check(byNo.length > 0, '列車番号で編成を引ける', target ? target.trainNo + ' → ' + byNo.map(x => x.fullId).join(',') : '');
const anyRun = game.trains.find(t => t.state !== 'finished' && t.state !== 'in_depot' && t.vehicles && t.vehicles.length && commStationName(game, t));
const bySt = anyRun ? guard(() => dutySearch(game, commStationName(game, anyRun), 'station', '', 50)) || [] : [];
check(bySt.length > 0, '現在駅で編成を引ける', anyRun ? commStationName(game, anyRun) + ' → ' + bySt.length + '本' : '');
const counts = {};
['run', 'deadhead', 'depot', 'works'].forEach(s => { counts[s] = (guard(() => dutySearch(game, '', 'fleet', s, 2000)) || []).length; });
console.log('  状態ごと: ' + Object.keys(counts).map(k => DUTY_STATE_NAMES[k] + ' ' + counts[k]).join(' / '));
check(counts.run > 0 && counts.depot > 0, '状態 (運用中・留置中) で絞り込める');
guard(() => { const s = document.getElementById('tid-duty-state'); s.value = 'depot'; duty.showList(); });
const listHtml = __elements['tid-duty-body'].innerHTML;
check(listHtml.indexOf('検索の結果') >= 0 && listHtml.indexOf('data-duty-fleet') >= 0, '検索の結果の一覧が描ける');
guard(() => { document.getElementById('tid-duty-state').value = ''; });

console.log('\n--- 5. 列車の詳細 ---');
if (target) {
    guard(() => duty.showTrain(target.trainNo));
    const tb = __elements['tid-duty-body'].innerHTML;
    check(tb.indexOf('運転整理・指令の措置') >= 0 && tb.indexOf('指令との交信') >= 0, '列車の詳細に運転整理と交信の欄がある');
    check(tb.indexOf('rd-ex') >= 0, '列車の詳細に交信が出る');
    guard(() => duty.jumpToTrain(target.id));
}

console.log('\n--- 6. 記録の「指令連絡」の整理 ---');
const cur = guard(() => recCuratedComms(game, { level: 'important', line: '', type: '' }));
const curAll = guard(() => recCuratedComms(game, { level: 'all', line: '', type: '' }));
if (cur) {
    const nComm = cur.groups.filter(g => g.kind !== 'radio').length;
    console.log(`  記録 ${cur.raw}件 → 整理 ${nComm}件 (ほかに指令の列車無線 ${cur.shown - nComm}件) / すべて表示 ${curAll ? curAll.shown : '-'}件`);
    check(cur.raw === 0 || nComm < cur.raw, '整理した件数が記録の件数より少ない', nComm + ' < ' + cur.raw);
    const keys = cur.groups.map(g => g.key);
    check(new Set(keys).size === keys.length, '整理した一覧に同じ件が二度出ない');
    let dup = 0;
    const seen = {};
    cur.groups.filter(g => g.kind === 'train' || g.kind === 'single').forEach(g => {
        const k = g.title + '|' + g.trainNos.join(',');
        if (seen[k] !== undefined && Math.abs(seen[k] - g.last) <= REC_MERGE_SEC && Math.abs(seen[k] - g.at) <= REC_MERGE_SEC) dup++;
        seen[k] = g.at;
    });
    check(dup === 0, '同じ列車・同じ用件が15分以内に重ねて出ない', String(dup));
    check(cur.groups.every(g => g.level !== 'minor' || g.kind === 'radio' || g.kind === 'broadcast'), '既定 (要判断以上) では細かい連絡を出さない (全体連絡は除く)');
}

console.log('\n--- 7. 両方の画面の記録 ---');
let th = '';
guard(() => { tui.logTab = 'comm'; tui._logSig = null; tui.renderLogs(); th = __elements['tid-logs'].innerHTML; });
check(th.indexOf('rec-filter') >= 0 && (th.indexOf('rec-g') >= 0 || th.indexOf('tid-empty') >= 0), 'Super-TID の記録「指令連絡」が描ける (絞り込みの欄つき)');
const g0 = cur && cur.groups[0];
if (g0) {
    guard(() => { tui._openGroup = {}; tui._openGroup[g0.key] = true; tui._logSig = null; tui.renderLogs(); });
    check(__elements['tid-logs'].innerHTML.indexOf('rec-g-body') >= 0, '1件を開くと中身 (交信) が出る');
}
guard(() => { tui._commFilter = { level: 'all', line: cur && cur.lines[0] || '', type: '' }; tui._logSig = null; tui.renderLogs(); });
let cl = '';
guard(() => { game.ui.setLogView('comm'); cl = __elements['log-list'].innerHTML; });
check(cl.indexOf('rec-g') >= 0 || cl.indexOf('log-empty') >= 0, 'クラシック画面の記録「指令連絡」が描ける');
check(!err, '途中で例外が出ない', err ? String(err) : '');

console.log('\n' + (fails.length ? 'NG ' + fails.length + '件' : 'すべて OK'));
