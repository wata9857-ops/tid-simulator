/* 全体連絡と、事象ごとの一連の交信 (js/32c-radio-desk.js) を確かめる。
   使い方: node tools/harness.js --seed=20260922 --tid tools/check_radio_variety.js

   ■ 何を見るか
     1. 08:00 に人身事故、13:00 に動物との衝突、15:00 に急病人、17:00 に踏切支障を起こし、翌 02:00 まで走らせる
     2. 交信の種類 (列車ごとの交信と全体連絡の種類) が 20 以上ある
     3. 全体連絡がある (第1報・続報・運転再開、振替輸送を含む)
     4. 人身事故の当該列車の交信が、何往復もの一連の会話になっている
        (第一報 → 位置の聞き返し → 車掌と車内の様子 → 警察・救急 → 床下点検 → 再開の指示と復唱)
        行は時間をかけて出ていて (最初と最後で 10分以上)、隣の列車への停止の指示もある
     5. 日常のやりとり (急病人・非常通報・戸挟み …) が何種類も、列車ごとに数分かけて出る
     6. 同じ全体連絡を短い間に重ねない (同じ本文が10分以内に2回出ない)
     7. 記録「指令連絡」に全体連絡が並び、両方の画面で例外なく描ける */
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

console.log('\n--- 1. 事象を起こしながら1日走らせる ---');
const incs = [];
const fire = (hour, id) => {
    runTo(hour);
    let inc = null;
    // 起こせる場所 (条件に合う列車) が無いときは、少し走らせて試し直す
    for (let k = 0; k < 6 && !inc; k++) { inc = guard(() => game.incidents.trigger(id)); if (!inc) guard(() => __run(300)); }
    console.log(`  ${hour}:00 ${id} → ${inc ? inc.place + ' ' + inc.type.name + (inc.train ? ' 当該 ' + inc.train.trainNo : '') : '起こせなかった'}`);
    if (inc) incs.push(inc);
    return inc;
};
const jin = fire(8, 'jinshin');
fire(13, 'doubutsu');
fire(15, 'kyubyonin');
fire(17, 'fumikiri_car');
runTo(2);

const rl = game.radioLog;
const desk = rl && rl.desk;
check(!!rl && !!desk, '交信の係ができている');
const allEx = rl ? rl.all(5000) : [];
const bcs = guard(() => radioBroadcasts(game, { n: 1000 })) || [];
const kinds = {};
allEx.forEach(x => { kinds['列車:' + x.kind] = (kinds['列車:' + x.kind] || 0) + 1; });
bcs.forEach(b => { kinds[b.scope + ':' + b.kind] = (kinds[b.scope + ':' + b.kind] || 0) + 1; });
console.log(`  列車の交信 ${allEx.length}件 / 全体連絡・関係箇所 ${bcs.length}件 / 係の集計 ${JSON.stringify(desk ? desk.stats : {})}`);
console.log('  種類: ' + Object.keys(kinds).sort().map(k => k + ' ' + kinds[k]).join(' / '));

console.log('\n--- 2. 種類の数 ---');
check(Object.keys(kinds).length >= 20, '交信の種類が 20 以上', String(Object.keys(kinds).length));

console.log('\n--- 3. 全体連絡 ---');
const all = bcs.filter(b => b.scope === '全体');
check(all.length >= 6, '全体連絡が 6件以上', String(all.length));
check(all.some(b => /第1報/.test(b.kind)) && all.some(b => /続報/.test(b.kind)) && all.some(b => b.kind === '運転再開'), '輸送障害の第1報・続報・運転再開がある');
check(all.some(b => b.kind === '振替輸送'), '振替輸送の全体連絡がある', all.filter(b => b.kind === '振替輸送').map(b => b.title).slice(0, 4).join(' / '));
check(all.every(b => /^(全列車・各駅に連絡します|.+を走行中の列車、各駅に連絡します)/.test(b.lines[0].text)), '全体連絡は「全列車・各駅に連絡します」の形で始まる');
const sampleBc = all.find(b => b.kind === '振替輸送') || all[0];
if (sampleBc) { console.log(`  例 (${recClock(sampleBc.at)} ${sampleBc.title}):`); sampleBc.lines.forEach(l => console.log('    ' + l.who + '「' + l.text + '」')); }

console.log('\n--- 4. 人身事故の一連の交信 ---');
if (jin && jin.train) {
    const th = rl.forTrainId(jin.train.id);
    const ex = th ? th.ex.find(x => x.kind === '輸送障害' && x.dlg) : null;
    check(!!ex, '当該列車に一連の交信が残っている', jin.train.trainNo);
    if (ex) {
        const txt = ex.lines.map(l => l.text).join('\n');
        const span = ex.lines[ex.lines.length - 1].at - ex.lines[0].at;
        console.log(`  ${ex.lines.length}行 / ${Math.round(span / 60)}分にわたる`);
        check(ex.lines.length >= 18, '18行以上の会話になっている', String(ex.lines.length));
        check(span >= 600, '行が時間をかけて出ている (10分以上)', Math.round(span / 60) + '分');
        check(/至急|接触/.test(txt) && /もう一度|ですね/.test(txt), '第一報と、聞き返し・確かめの言葉がある');
        check(/床下|点検/.test(txt) && /復唱よし/.test(txt), '床下点検の結果と、再開の指示・復唱がある');
        check(new Set(ex.lines.map(l => l.who)).size >= 3, '3者以上 (運転士・指令・車掌/駅長) が話している');
        ex.lines.slice(0, 40).forEach(l => console.log(`    ${recClock(l.at, true)} ${l.who}「${l.text}」`));
    }
    const side = allEx.filter(x => x.dlg && ['抑止', '徐行の手配'].indexOf(x.kind) >= 0);
    check(side.length >= 1, '隣の列車・後続列車への指示 (停止・徐行) もある', side.map(x => x.no + ' ' + x.kind).slice(0, 4).join(' / '));
} else check(false, '人身事故を当該列車つきで起こせた');
// ほかの事象の会話も深い
incs.slice(1).forEach(inc => {
    const t = inc.train;
    const th = t ? rl.forTrainId(t.id) : null;
    const ex = th ? th.ex.find(x => x.dlg && x.kind === '輸送障害') : null;
    check(!!ex && ex.lines.length >= 8, `${inc.type.name}: 一連の会話 (8行以上)`, ex ? ex.lines.length + '行' : 'なし');
});

console.log('\n--- 5. 日常のやりとり ---');
const minor = allEx.filter(x => x.dlg && x.src === '現場 (列車無線)' && ['輸送障害', '抑止', '徐行の手配', '指示'].indexOf(x.kind) < 0);
const mk = {};
minor.forEach(x => { mk[x.kind] = (mk[x.kind] || 0) + 1; });
console.log('  ' + Object.keys(mk).map(k => k + ' ' + mk[k]).join(' / '));
check(minor.length >= 30, '日常のやりとりが 30件以上', String(minor.length));
check(Object.keys(mk).length >= 7, '日常のやりとりが 7種類以上', String(Object.keys(mk).length));
check(minor.filter(x => x.lines.length >= 4).length >= 10, '何往復もするやりとりがある (4行以上が10件以上)');
const perTrain = {};
minor.forEach(x => { perTrain[x.trainId] = (perTrain[x.trainId] || 0) + 1; });
check(Math.max(0, ...Object.values(perTrain)) <= 3, '1本の列車に日常のやりとりが集中しない (3件以下)', String(Math.max(0, ...Object.values(perTrain))));
const sm = minor.find(x => x.lines.length >= 5);
if (sm) { console.log(`  例 (${sm.no} ${sm.kind}):`); sm.lines.forEach(l => console.log(`    ${recClock(l.at, true)} ${l.who}「${l.text}」`)); }

console.log('\n--- 6. 重ねない ---');
let dup = 0;
const seen = {};
bcs.slice().reverse().forEach(b => { const k = b.lines.map(l => l.text).join('|').replace(/\d+時\d+分/g, ''); if (seen[k] !== undefined && b.at - seen[k] < 600) dup++; seen[k] = b.at; });
check(dup === 0, '同じ全体連絡が10分以内に重ならない', String(dup));
const perDay = all.length;
check(perDay <= 80, '全体連絡が多すぎない (1日 80件以下)', String(perDay));

console.log('\n--- 7. 記録と画面 ---');
const cur = guard(() => recCuratedComms(game, { level: 'important', line: '', type: '' }));
check(!!cur && cur.groups.some(g => g.kind === 'broadcast'), '記録「指令連絡」に全体連絡が並ぶ');
check(!!cur && new Set(cur.groups.map(g => g.key)).size === cur.groups.length, '整理した一覧に同じ件が二度出ない');
const onlyBc = guard(() => recCuratedComms(game, { level: 'all', line: '', type: 'broadcast' }));
check(!!onlyBc && onlyBc.groups.length > 0 && onlyBc.groups.every(g => g.cat === 'broadcast'), '種類「全体連絡」で絞り込める', onlyBc ? String(onlyBc.groups.length) : '');
let html = '';
guard(() => { bcs.forEach(b => { html += radioExchangeHtml(b, { showNo: true }); }); });
check(html.indexOf('rd-ex') >= 0, '全体連絡を交信の形で描ける');
const gB = cur && cur.groups.find(g => g.kind === 'broadcast');
if (gB) check((guard(() => recCommGroupHtml(gB, true, 'data-x')) || '').indexOf('全体連絡') >= 0, '1件を開くと「全体連絡」の印と中身が出る');
let th = '';
guard(() => { tui.logTab = 'comm'; tui._logSig = null; tui.renderLogs(); th = __elements['tid-logs'].innerHTML; });
check(th.indexOf('rec-g') >= 0 || th.indexOf('tid-empty') >= 0, 'Super-TID の記録「指令連絡」が描ける');
let cl = '';
guard(() => { game.ui.setLogView('comm'); cl = __elements['log-list'].innerHTML; });
check(cl.indexOf('rec-g') >= 0 || cl.indexOf('log-empty') >= 0, 'クラシック画面の記録「指令連絡」が描ける');
const longEx = allEx.find(x => x.dlg && x.lines.length >= 10);
if (longEx) check((guard(() => radioExchangeHtml(longEx)) || '').indexOf('rd-lt') >= 0, '時間をかけた会話は、行ごとの時刻も描く');
// いま走っていて交信の残っている列車で、列車の詳細を開く (一日走らせたので当該列車は番号が変わっていることがある)
const live = game.trains.find(t => t.state !== 'finished' && t.trainNo && rl.forTrainId(t.id) && rl.forTrainId(t.id).ex.length);
if (live) {
    guard(() => { duty.open = true; duty.showTrain(live.trainNo); });
    check((__elements['tid-duty-body'].innerHTML || '').indexOf('rd-ex') >= 0, '列車の詳細に交信が出る');
}
const snap = guard(() => rl.snapshot());
check(!!snap && Array.isArray(snap.broadcasts) && snap.broadcasts.length > 0, '従側の画面へ全体連絡も写す');
check(!err, '途中で例外が出ない', err ? String(err) : '');

console.log('\n' + (fails.length ? 'NG ' + fails.length + '件' : 'すべて OK'));
