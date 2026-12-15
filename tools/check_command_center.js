/* 総合指令 (js/38y-command-center.js) を確かめる。
   使い方: node tools/harness.js --seed=20260922 --tid tools/check_command_center.js */
'use strict';
__boot();
const fails = [];
function check(ok, msg, detail) { console.log((ok ? '  OK   ' : '  NG   ') + msg + (detail ? '  (' + detail + ')' : '')); if (!ok) fails.push(msg); }
let err = null;
const guard = (f) => { try { return f(); } catch (e) { err = err || e; console.log(e && e.stack); return null; } };
function runTo(hour) {
    const now = game.currentTime;
    let target = Math.floor(now / 86400) * 86400 + hour * 3600;
    if (target <= now) target += 86400;
    guard(() => __run(target - now));
}
const fire = (hour, id) => { runTo(hour); let inc = null; for (let k = 0; k < 6 && !inc; k++) { inc = guard(() => game.incidents.trigger(id)); if (!inc) guard(() => __run(300)); } return inc; };
const a = fire(8, 'jinshin'); console.log('  人身事故:', a && a.place);
const b = fire(12.5, 'jinshin'); console.log('  人身事故2:', b && b.place);
const c = fire(17, 'syaryo'); console.log('  車両故障:', c && c.place);
const d = fire(22.8, 'jinshin'); console.log('  夜の人身事故:', d && d.place);
runTo(2);
const C = game.center;
check(!err, '例外なしで走る', err && String(err));
const by = {}; C.feed.forEach(f => { by[f.ch] = (by[f.ch] || 0) + 1; });
console.log('  系統ごとの件数:', JSON.stringify(by), ' まとめた数:', C.stats.merged);
['emg', 'alert', 'notice', 'indiv', 'liaison', 'routine'].forEach(k => check((by[k] || 0) > 0, '系統 ' + k + ' に通信がある', by[k]));
check(C.events.length >= 4, '事象が作られる', C.events.length);
const ev = C.events.find(e => e.kind === 'incident');
check(ev && ev.policyLog.length >= 5, '方針の履歴がある', ev && ev.policyLog.length);
check(C.events.some(e => e.est.history.length >= 2), '見込みが段階的に更新される', C.events.map(e => e.est.history.length).join(','));
check(C.events.some(e => e.related.length > 0), '周辺列車を抽出する');
check(C.events.filter(e => e.kind === 'incident').every(e => e.phase === '終結' || e.phase === 'ダイヤ回復'), '事象が再開・回復まで進む', C.events.map(e => e.phase).join(','));
console.log('  stats:', JSON.stringify(C.stats));
check(C.stats.decisions > 0, '判断待ちが出る', C.stats.decisions);
const stuck = game.trains.filter(t => t.ccHold && game.currentTime - t.ccHold.at > 3 * 3600);
check(stuck.length === 0, '取り残された抑止が無い', stuck.length);
const s = guard(() => JSON.stringify(C.snapshot()));
check(s && s.length < 3e6, '従側へ写せる', s && s.length);
check(C.forecast().length >= 0 && Array.isArray(C.tasks()), '予測・未解決事項が作れる');
console.log(fails.length ? '\n不合格 ' + fails.length + '件' : '\n合格');
