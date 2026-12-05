/* 工臨・臨時の列車の種類 (js/38k-rinji-variety.js・js/38b-night-work.js・js/38h-kourin.js) を確かめる。
   使い方: node tools/harness.js --seed=20260922 tools/check_variety.js [--days=3] [--month=12] [--scale=1]

   ■ 何を見るか
     1. 3日ぶんで走った臨時の組 (仕業の種類) が何種類あるか (検測・除雪・甲種・配給・試運転・団臨・工臨 …)
     2. 記録の「臨時」の種別ラベルが何種類出たか
     3. 昼の工臨の積み荷が1種類だけではない (ロングレール・定尺レール・PCまくらぎ・分岐器のレール)
     4. 発車した区間はすべて終点に着く (途中で動けなくなったまま・消えたままにならない)
     5. 走っている事業用の列車が長く動けないままになっていない
     6. 途中で例外が出ない */
'use strict';
globalThis.__NO_EVENTS = true;
const arg = (k, d) => { const a = __argv.find(x => x.indexOf('--' + k + '=') === 0); return a ? Number(a.split('=')[1]) : d; };
RV_CONFIG.month = arg('month', 12);
RV_CONFIG.scale = arg('scale', 1);       // 抽選の確率を何倍にするか (追加の組の道筋をまとめて試すとき)
__boot();

const DAYS = arg('days', 3);
const fails = [];
function check(ok, msg) { console.log((ok ? '  OK   ' : '  NG   ') + msg); if (!ok) fails.push(msg); }
const clk = (t) => { const d = Math.floor((t - 4 * 3600) / 86400) + 1, h = Math.floor((t / 3600) % 24), m = Math.floor((t % 3600) / 60);
                     return d + '日目 ' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };

const pid = (run) => run.kr ? 'kourin_' + run.kr.kind + (run.kr.what ? ':' + run.kr.what : '') :
                     run.nwRole ? 'nw_' + run.nwRole : (run.pt.rvId || run.pt.id);
const legs = [];          // 発車した区間
const byRun = new Map();
const baseLeg = Spawner.prototype.spawnWorkLeg;
Spawner.prototype.spawnWorkLeg = function (run) {
    const ok = baseLeg.call(this, run);
    if (ok && run.train && !(run.nwRole === 'mv' || run.nwRole === 'confirm')) {
        const L = run.pt.legs[run.idx];
        const x = { id: pid(run), name: run.pt.name, no: L.no, from: L.from, dest: L.dest, t: game.currentTime, arr: null,
                    veh: (run.train.vehicles || []).map(v => v.type).join('+'), kind: rinjiKindOfLeg(run, L), train: run.train };
        legs.push(x);
        byRun.set(run.train, x);
    }
    return ok;
};
const baseArrive = Spawner.prototype.workRunArrive;
Spawner.prototype.workRunArrive = function (t) {
    const x = byRun.get(t);
    if (x && t.workRun && t.workRun.train === t && x.arr === null) x.arr = game.currentTime;
    return baseArrive.call(this, t);
};
const kindsSeen = new Set();
const cancels = [];
const baseBanner = game.ui.updateBanner.bind(game.ui);
game.ui.updateBanner = function (msg, cls) {
    if (/【事業用列車】.*取りやめ/.test(msg)) cancels.push(clk(game.currentTime) + ' ' + msg);
    return baseBanner(msg, cls);
};
let stuckMax = 0, stuckWho = '';
let err = null;
try {
    __run(DAYS * 86400, (g, i) => {
        if (i % 20) return;
        for (const t of g.trains) {
            if (t.state === 'finished' || !t.workRun || t.nwRole || t.workStops) continue;   // 途中の長い停車 (訓練) は除く
            if ((t.stuckTime || 0) > stuckMax) { stuckMax = t.stuckTime; stuckWho = t.trainNo + ' ' + (t.workRun.pt.name || '') + ' @' + clk(g.currentTime); }
        }
        if (i % 240 === 0) rinjiScheduleRows(g).forEach(r => kindsSeen.add(r.kind));
    });
} catch (e) { err = e; console.log(e && e.stack); }
check(!err, '走らせている間に例外が出ない');

console.log('\n--- 発車した臨時の区間 ---');
legs.forEach(x => console.log(`  ${clk(x.t)} [${RINJI_KINDS[x.kind] ? RINJI_KINDS[x.kind].label : x.kind}] ${x.no} ${x.from}→${x.dest} ` +
    `${x.arr ? '着 ' + clk(x.arr).slice(-5) : (x.train.state === 'finished' ? '(着かずに消えた)' : '(走行中)')} | ${x.veh} | ${x.name}`));

console.log('--- 取りやめた仕業 ---');
cancels.forEach(m => console.log('  ' + m));
const rvCancel = cancels.filter(m => RV_PATTERNS.some(p => m.indexOf(p.name) >= 0) && /居ないため/.test(m) === false);
check(rvCancel.length === 0, `追加の組が「発車できない」で取りやめにならない (${rvCancel.length}件)`);
const ids = new Set(legs.map(x => x.id));
const rvIds = [...ids].filter(id => RV_PATTERNS.some(p => p.id === id));
console.log('\n  組の種類: ' + [...ids].join(' / '));
check(ids.size >= 10, `${DAYS}日で走った臨時の組 (仕業の種類) が10種類以上 (${ids.size}種類。うち追加の組 ${rvIds.length})`);
check(rvIds.length >= 5, `追加した組 (検測・除雪・甲種・配給・試運転・団臨) が5種類以上走った (${rvIds.join('・')})`);
const legKinds = new Set(legs.map(x => x.kind));
check(legKinds.size >= 6, `走った区間の種別が6種類以上 (${[...legKinds].map(k => RINJI_KINDS[k] ? RINJI_KINDS[k].label : k).join('・')})`);
check(kindsSeen.size >= 6, `記録の「臨時」に出た種別ラベルが6種類以上 (${[...kindsSeen].map(k => RINJI_KINDS[k].label).join('・')})`);
const cargo = new Set(legs.filter(x => /^kourin_day:/.test(x.id)).map(x => x.id.split(':')[1]));
check(cargo.size >= 2, `昼の工臨の積み荷が2種類以上 (${[...cargo].join('・')})`);
// 4. 着いたか (終わりの 4時間以内に出たものは除く)
const endT = game.currentTime;
const lost = legs.filter(x => x.arr === null && x.train.state === 'finished');
const late = legs.filter(x => x.arr === null && x.train.state !== 'finished' && endT - x.t > 4 * 3600);
check(lost.length === 0, `発車した区間が終点に着かずに消えていない (${lost.map(x => x.no + ' ' + x.from + '→' + x.dest).join('・') || 'なし'})`);
check(late.length === 0, `発車して4時間たっても着かない区間が無い (${late.map(x => x.no + ' ' + x.from + '→' + x.dest).join('・') || 'なし'})`);
const done = legs.filter(x => x.arr !== null).length;
console.log(`  着いた区間 ${done} / 発車した区間 ${legs.length}`);
check(stuckMax < 1800, `事業用の列車が30分以上動けないままにならない (最大 ${Math.round(stuckMax / 60)}分 ${stuckWho})`);

console.log(fails.length ? `\nNG ${fails.length}件` : '\nすべて OK');
if (fails.length && typeof process !== 'undefined') process.exitCode = 1;
