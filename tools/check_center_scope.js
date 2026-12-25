/* 総合指令卓の方面指令ごとの表示と、輸送力の低下を元の事象の影響として扱うことを確かめる。
   使い方: node tools/harness.js --seed=20260922 --tid tools/check_center_scope.js */
'use strict';
window.addEventListener = window.addEventListener || (() => {}); __boot();
let bad = 0;
const ok = (l, c, d) => { console.log((c ? '  OK   ' : '  NG   ') + l + (d !== undefined ? '  (' + d + ')' : '')); if (!c) bad++; };
CONFIG.majorIncidentChance = 0; game.recovery.majorAt = Infinity; game.incidents.nextAt = Infinity; game.nextMinorTroubleTime = Infinity;
while (game.currentTime % 86400 < 6.7 * 3600) __run(60);
const c = game.trains.find(t => /^Hanwa_/.test(t.trackId) && t.state === 'running' && t.type !== '特急' && t.hasDeparted);
const base = game.incidents.pickLocation;
game.incidents.pickLocation = () => ({ train: c, trackId: c.trackId, index: c.currBlockIndex });
const inc = game.incidents.trigger('jinshin');
game.incidents.pickLocation = base;
__run(25 * 60);
const C = game.center, v = C.view(), ui = new TidCenter(game);
const evs = v.events.filter(e => e.phase !== '終結');
console.log('  事象: ' + evs.map(e => `${e.kind}/${e.desk}/${e.name}/影響[${e.effects.map(x => x.name + Math.round(x.f * 100)).join(',')}]`).join(' | '));
const ev = evs.find(e => e.kind === 'incident');
ok('人身事故の事象がある', !!ev);
ok('阪和線の本数の削減が、人身事故の影響になっている', !!ev && ev.effects.some(x => x.g === 'hanwa'));
ok('同じ指令の台に、輸送力の低下だけの事象が残っていない', !evs.some(e => e.kind === 'capacity' && ev && ev.desks.indexOf(e.deskKey) >= 0 && e.deskKey === ev.deskKey));
const none = v.feed.filter(f => !f.desks.length).length;
ok('通信の7割以上に受け持ちの指令が付く', none / v.feed.length < 0.3, `${v.feed.length}件中 ${none}件が無し`);
ui.scope = 'auto'; const a = ui.scoped(v);
ok('自動: 関係する指令だけに絞る', a.feed.length > 0 && a.feed.length < v.feed.length, `${ui.scopeDesks(v).join(',')} / 通信 ${v.feed.length} → ${a.feed.length}件`);
ui.scope = 'south'; const s = ui.scoped(v);
ok('阪和線指令だけに絞る', s.feed.length > 0 && s.feed.every(f => f.desks.indexOf('south') >= 0 || f.ev === ev.id) && s.feed.length <= a.feed.length, s.feed.length + '件');
ui.scope = 'sanyo'; ok('関係の無い指令では人身事故を出さない', !ui.scoped(v).events.some(e => e.id === ev.id));
ui.scope = 'all'; ok('すべて: 絞らない', ui.scoped(v) === v);
for (const sc of ['auto', 'all', 'south', 'sanyo']) { ui.scope = sc; const w = ui.scoped(v); let e = null;
    try { ['nowHtml', 'commHtml', 'evHtml', 'capHtml', 'taskHtml', 'fcHtml', 'logHtml'].forEach(f => { const h = ui[f](w, {}); if (/undefined|\[object/.test(h)) throw new Error(f + ' に undefined: ' + /.{40}(undefined|\[object).{20}/.exec(h)); }); ui.deskBar(v); } catch (x) { e = x; }
    ok('画面を作れる: ' + sc, !e, e ? e.message : undefined); }
console.log(bad ? `>>> ${bad} 件 不合格` : '>>> すべて合格');
