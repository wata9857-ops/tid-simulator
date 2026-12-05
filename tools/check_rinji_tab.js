/* 記録の「臨時」(工臨・単機・業務回送・保守用車・臨時列車の予定。js/38i-rinji.js) を確かめる。
   使い方: node tools/harness.js --seed=20260922 --tid tools/check_rinji_tab.js

   ■ 何を見るか
     1. 両方の画面 (index.html の記録のタブ / tid.html の指令卓の記録) に「臨時」の選択がある
     2. 10:00 (昼の工臨・単機回送のころ) と 23:30 (夜の工臨のころ) に走らせて、表に行が出る
        (種別ラベル・列車番号・発・着・目的・状態)。工臨のラベルが出る
     3. 今夜・明晩の工臨 (計画) が載る (作業の計画を2晩先まで持っている)
     4. Super-TID の列車一覧に、工臨・単機などのラベルが付く
     5. 途中で例外が出ない */
'use strict';
__boot();

const fails = [];
function check(ok, msg) { console.log((ok ? '  OK   ' : '  NG   ') + msg); if (!ok) fails.push(msg); }
const clk = (t) => { const h = Math.floor((t / 3600) % 24), m = Math.floor((t % 3600) / 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };

/* HTML の中身を読む (検証の足場は vm の中なので、外の node の fs を借りる) */
const hostProcess = __argv.constructor.constructor('return process')();
const fs = hostProcess.mainModule.require('fs');
const path = hostProcess.mainModule.require('path');
const ROOT = path.resolve(path.dirname(hostProcess.mainModule.filename), '..');
const tidHtml = fs.readFileSync(path.join(ROOT, 'tid.html'), 'utf8');
const idxHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

console.log('\n--- 1. 画面に「臨時」の選択がある ---');
check(/id="tid-log-rinji"[^>]*>臨時</.test(tidHtml), 'tid.html の記録のタブに「臨時」(tid-log-rinji) がある');
check(/js\/38i-rinji\.js/.test(tidHtml) && /js\/38i-rinji\.js/.test(idxHtml), '両方の画面が js/38i-rinji.js を読み込む');
game.ui.setLogView('cmd');
const tabsHtml = __elements['log-tabs'].innerHTML;
check(/setLogView\('rinji'\)/.test(tabsHtml) && tabsHtml.indexOf('臨時') >= 0, 'クラシック画面の記録のタブに「臨時」がある');

const tui = new TidUI(game);
game.tidUI = tui;

/** time (時) まで走らせる */
let err = null;
function runTo(hour, nextDay) {
    const now = game.currentTime;
    let target = Math.floor(now / 86400) * 86400 + hour * 3600;
    if (target <= now) target += 86400;
    if (nextDay) target += 86400;
    try { __run(target - now); } catch (e) { err = err || e; console.log(e && e.stack); }
}
function showBoth(label) {
    let rows = [];
    try { rows = rinjiScheduleRows(game); } catch (e) { err = err || e; console.log(e && e.stack); }
    console.log(`\n--- ${label} (${clk(game.currentTime)}) 臨時の予定 ${rows.length}行 ---`);
    rows.forEach(r => console.log(`  [${r.group}] ${RINJI_KINDS[r.kind].label.padEnd(4)} ${String(r.no).padEnd(8)} ${r.from} ${rinjiClock(r.dep)} → ${r.to} ${rinjiClock(r.arr)}${r.arrEst ? 'ごろ' : ''} | ${r.veh} | ${r.purpose} | ${r.status}`));
    // クラシック画面
    let classic = '';
    try {
        game.ui.setLogView('rinji');
        classic = __elements['log-list'].innerHTML;
    } catch (e) { err = err || e; console.log(e && e.stack); }
    // Super-TID
    let tid = '';
    try {
        tui.logTab = 'rinji'; tui._logSig = null;
        tui.renderLogs();
        tid = __elements['tid-logs'].innerHTML;
    } catch (e) { err = err || e; console.log(e && e.stack); }
    return { rows, classic, tid };
}
const chipCount = (html) => (html.match(/class="rj-chip"/g) || []).length;

console.log('\n--- 2. 10:00 ---');
runTo(10);
const a = showBoth('10:00');
check(a.rows.length > 0, `10:00 に臨時の予定が出る (${a.rows.length}行)`);
check(a.rows.every(r => RINJI_KINDS[r.kind] && r.from && r.to && r.purpose && RINJI_STATUS[r.status]),
      'どの行にも種別ラベル・発・着・目的・状態がある');
check(a.rows.some(r => r.kind === 'kourin'), '工臨の行がある');
check(/<table class="rj-table">/.test(a.classic) && chipCount(a.classic) >= a.rows.length, `クラシック画面に表とラベルが出る (ラベル ${chipCount(a.classic)})`);
check(/<table class="rj-table">/.test(a.tid) && chipCount(a.tid) >= a.rows.length, `Super-TID に表とラベルが出る (ラベル ${chipCount(a.tid)})`);
check(/<th[^>]*>列車番号<\/th>/.test(a.tid) && /<th[^>]*>目的<\/th>/.test(a.tid) && /rj-group/.test(a.tid), '見出し (列車番号・目的) と区切り (本日・今夜 …) がある');
check(a.rows.some(r => r.group === '今夜' && r.kind === 'kourin') || a.rows.some(r => /明晩|明後日/.test(r.group)),
      '今夜以降の工臨・作業の計画が載る');

console.log('\n--- 3. 23:30 ---');
runTo(23.5);
const b = showBoth('23:30');
check(b.rows.length > 0, `23:30 に臨時の予定が出る (${b.rows.length}行)`);
check(b.rows.some(r => (r.kind === 'kourin' || r.kind === 'empty') && r.group === '今夜'), '今夜の工臨 (または返空) の行がある');
check(b.rows.some(r => r.status === '運転中' || r.status === '到着済'), '運転中・到着済の行がある');
check(chipCount(b.tid) >= b.rows.length && chipCount(b.classic) >= b.rows.length, '23:30 も両方の画面にラベル付きで出る');

console.log('\n--- 4. 列車一覧のラベル ---');
let opt = '';
try { tui.renderTrainSelect(); opt = __elements['tid-train'].innerHTML; } catch (e) { err = err || e; console.log(e && e.stack); }
const work = game.trains.filter(t => t.state !== 'finished' && rinjiKindOfTrain(t));
console.log('  ラベルの付く列車: ' + work.map(t => `[${rinjiLabelOfTrain(t)}]${t.trainNo}`).join(' '));
check(work.length === 0 || /\[(工臨|返空|単機|回送|配給|試運転|臨時|保守用車|確認車|検測|除雪|甲種|団臨)\]/.test(opt), 'Super-TID の列車一覧に種別ラベルが付く');

console.log('\n--- 5. 翌日 10:00 (到着済・取消が残り、例外が出ない) ---');
runTo(10);
const c = showBoth('翌日 10:00');
check(c.rows.length > 0, `翌日も臨時の予定が出る (${c.rows.length}行)`);

check(!err, '走らせている間・描いている間に例外が出ない');
console.log(fails.length ? `\nNG ${fails.length}件` : '\nすべて OK');
