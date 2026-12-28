/* 接続の上限・予定表・足した臨時列車・ラッシュの数秒・言い回しを確かめる。
   使い方: node tools/harness.js --seed=20260922 tools/check_rinji_plan.js --id=組の名前[,組…] | --mode=plan */
'use strict';
const A = (k, d) => { const a = __argv.find(x => x.indexOf('--' + k + '=') === 0); return a ? a.split('=')[1] : d; };
let ng = 0; const ck = (o, m) => { console.log((o ? '  OK   ' : '  NG   ') + m); if (!o) ng++; };
globalThis.__NO_EVENTS = true;

const ids = A('id', '').split(',').filter(Boolean);
if (ids.length) RV_PATTERNS.forEach(p => { p.p = ids.indexOf(p.id) >= 0 ? 1 : 0; if (p.p) p.when = null; });
if (ids.length) { RV_CONFIG.perKind = { kensoku: 9, josetsu: 9, koshu: 9, haikyu: 9, test: 9, danrin: 9, kunren: 9, sokutei: 9, takyaku: 9 }; RP_CONFIG.dayMax = 99; }
if (ids.length && A('sep', '')) RP_PATTERNS.forEach(p => { p.lines = []; });
__boot();
if (__argv.indexOf('--calm') >= 0) { CONFIG.majorIncidentChance = 0; game.recovery.majorAt = Infinity; game.incidents.nextAt = Infinity; game.nextMinorTroubleTime = Infinity; game.incidents.trigger = () => null; game.incidents.triggerArea = () => null; }   // 輸送障害の無い日で比べる
console.log('  起動時の予定', game.currentTime, game.spawner.wpDay, JSON.stringify(Object.keys((game.spawner.rpPlan||{days:{}}).days)));
if (ids.length) { delete game.spawner.rpPlan; game.spawner.wpDay = undefined; }
const legs = [], cc = [];
const L0 = Spawner.prototype.spawnWorkLeg, R0 = Spawner.prototype.workRunArrive;
Spawner.prototype.spawnWorkLeg = function (r) { const ok = L0.call(this, r); if (ok && r.pt.rvId) legs.push({ id: r.pt.rvId, L: r.pt.legs[r.idx], t: game.currentTime, train: r.train, veh: r.train.vehicles.map(v => v.type + '/' + v.id + '/' + v.cars).join('+') }); return ok; };
Spawner.prototype.workRunArrive = function (t) { const x = legs.find(q => q.train === t && !q.arr); const at = game.currentTime; const r = R0.call(this, t); if (x && r) x.arr = at; return r; };
const D0 = CommandCenter.prototype.connDone;
CommandCenter.prototype.connDone = function (c, B) { cc.push(Object.assign({ w: c.bAt ? game.currentTime - Math.max(c.bLeave, c.bAt + 45) : 0, loop: B && ccNeverWaits(B, null, c.st) }, c)); return D0.apply(this, arguments); };
const ban = []; const b0 = game.ui.updateBanner.bind(game.ui); game.ui.updateBanner = (m, c) => { ban.push(m); return b0(m, c); };
const clk = t => Math.floor(t / 86400) + '日 ' + String(Math.floor(t / 3600) % 24).padStart(2, '0') + ':' + String(Math.floor(t / 60) % 60).padStart(2, '0');
let err = null; try { __run(Number(A('hours', 30)) * 3600); } catch (e) { err = e; console.log(e.stack); }
ck(!err, '例外が出ない');
legs.forEach(x => console.log('   ', clk(x.t), x.id, x.L.no, x.L.from + '→' + x.L.dest, x.arr ? '着 ' + clk(x.arr) : x.train.state, x.veh));
ban.filter(m => /取りやめ|検測が終わ|日を改め/.test(m)).forEach(m => console.log('    ' + m));
if (ids.length) ids.forEach(id => { const s = RV_PATTERNS.find(p => p.id === id), n = s.runs[0].legs.length, m = legs.filter(x => x.id === id && x.arr).length; ck(m >= n, `${id} 全区間を走った (${m}/${n})`); });
const D = game.spawner.rpPlan.days, today = Math.floor(game.currentTime / 86400);
console.log('  予定:', Object.keys(D).map(k => k + '日: ' + D[k].ids.join(',')).join(' / '));
ck(!!D[today + 1] && !!D[today + 2], '明日・明後日の予定がある');
const F = game.ops.nwFuture; let hit = 0;
Object.keys(F).forEach(n => { const busy = new Set(); (D[n] ? D[n].pts : []).forEach(p => { if (p.rpKind && rpIsNight(p)) p.rpLines.forEach(l => busy.add(l)); }); F[n].forEach(w => { if (busy.has(w.site.line)) hit++; if (w.rpWhy) console.log('   工事:', n + '日', w.site.line, w.kind.kind, w.rpWhy); }); });
ck(hit === 0, `夜の試運転・訓練と線路閉鎖が重ならない (${hit}件)`);
console.log('  接続待ち:', cc.map(c => `${c.st} ${c.bNo} ${Math.round(c.w)}秒${c.last ? '(終電)' : ''}`).join(' / ') || 'なし');
const dup = {}; cc.forEach(c => { const k = c.bId + c.bNo + c.st; dup[k] = (dup[k] || 0) + 1; }); console.log('  重複:', JSON.stringify(cc.filter(c => dup[c.bId + c.bNo + c.st] > 1).slice(0, 8).map(c => [c.bNo, c.st, c.bId, clk(c.at), clk(c.doneAt), c.state]))); console.log('  環状線:', JSON.stringify(cc.filter(c => c.loop).slice(0, 8).map(c => [c.bNo, c.st, clk(c.at), c.to])));
ck(Object.values(dup).every(n => n === 1), '同じ駅で2回待たされた列車が無い');
ck(cc.every(c => c.w <= (c.last ? 300 : 90) + 30), '接続待ちが1分半 (終電は5分) を超えない (見回りの間隔30秒まで)');
ck(!cc.some(c => c.loop), '環状線の列車が接続待ちをしていない');
const s = game.spawner.crowdStats || { stops: 0, sec: 0 };
console.log(`  混雑で延びた停車 ${s.stops}回・平均 ${(s.sec / Math.max(1, s.stops)).toFixed(1)}秒`);
ck(rinjiScheduleRows(game).some(r => r.group === '明日'), '「臨時」の表に明日の予定が出る');
console.log(ng ? 'NG ' + ng : 'すべて OK');
