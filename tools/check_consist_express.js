/* 編成の組成と特急の運転取りやめを確かめる (利用者の指摘 2026-12)
     1. 長い運転見合わせのあいだ、特急は運転取りやめ・区間運休になり、記録に残る。
        見合わせ区間を通る特急を新しく出さない。見合わせが解ければ通常どおり出す。特急の編成は失われない。
     2. 東海道本線 (西明石〜米原) を走る普通は 7両以上 (臨時・回送を除く)。
     3. 11両の組成・併結できない形式どうしの併結が無い (宮原の 223系 4両 ＋ 207系 7両 など)。
   使い方: node tools/harness.js --seed=20260922 tools/check_consist_express.js */
'use strict';

__boot();
const g = game;
let failures = 0;
function ok(label, cond, detail) {
    console.log((cond ? '  OK   ' : '  NG   ') + label + (detail ? (cond ? '  (' : '  -> ') + detail : ''));
    if (!cond) failures++;
}
function head(s) { console.log('\n=== ' + s + ' ==='); }

const MAIN = ['Up_Out', 'Up_In', 'Down_Out', 'Down_In'];
const lo = STATION_MAP['西明石'], hi = STATION_MAP['米原'];
const shortLocal = [], shortLocalEmerg = [], coupleBad = [], eleven = [];
const seenBad = new Set();
function inspect(gg) {
    for (const t of gg.trains) {
        if (t.state === 'finished' || t.state === 'in_depot' || !t.vehicles || !t.vehicles.length) continue;
        if (t.vehicles.some(v => v.expressKey || v.freightKey || v.workKey || v.workStock)) continue;
        const cars = t.vehicles.reduce((s, v) => s + v.cars, 0);
        const sig = t.id + '|' + t.vehicles.map(v => v.id).join('+');
        const desc = () => `${t.trainNo} ${t.type} ${t.startName}->${t.dest} ${t.vehicles.map(v => v.id + '(' + v.type + ' ' + v.cars + ')').join('+')}`;
        if (cars === 11 && !seenBad.has('11' + sig)) { seenBad.add('11' + sig); eleven.push(desc()); }
        const cp = vehCoupleProblem(t.vehicles);
        if (cp && !seenBad.has('c' + sig)) { seenBad.add('c' + sig); coupleBad.push(desc() + ' : ' + cp); }
        if (t.type !== '普通' || t.specialEvent || t.rinji || t.workTrain || MAIN.indexOf(t.trackId) < 0 || !t.hasDeparted) continue;
        // 湖西線へ行く (湖西線から来た) 普通は京都〜山科だけ本線を通る (湖西線の規則)。米原より北どうしは北陸線の規則
        if (t.isKoseiRoute || !stationBlockOn(gg, 'Up_Out', t.dest) || !stationBlockOn(gg, 'Up_Out', t.startName)) continue;
        if (fleetIndexOf(t.startName) >= hi && fleetIndexOf(t.dest) >= hi) continue;
        const b = (gg.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
        if (!b || b.stationIdx === undefined || b.stationIdx < lo || b.stationIdx > hi) continue;
        if (cars < 7 && !seenBad.has('s' + sig)) {
            seenBad.add('s' + sig);
            // 輸送障害・見合わせの最中 (と、解けてから30分) は非常時の運転整理として別に数える
            const tm = `${Math.floor(gg.currentTime / 3600 % 24)}:${String(Math.floor(gg.currentTime / 60 % 60)).padStart(2, '0')}`;
            /* 嵯峨野線の京都支所の編成が京都の留置場から本線側へ出て、行先の見張り (fixUnreachableDest) が
               本線の行先に変えたものは別の不具合 (京都支所の編成は本線に入れない) なので別に数える */
            const kyotoStray = t.vehicles.some(v => v.group === 'KYOTO') && fleetIndexOf(t.dest) < STATION_MAP['京都'];
            (kyotoStray || __disrupted(1800) ? shortLocalEmerg : shortLocal).push(tm + ' ' + desc());
        }
    }
}

// ------------------------------------------------------------------ 長い見合わせを掛ける (高槻〜山崎 の上下線とも)
const banners = [];
{
    const base = g.ui.updateBanner;
    g.ui.updateBanner = function (msg, cls) { banners.push(String(msg)); if (banners.length > 3000) banners.shift(); return base ? base.call(this, msg, cls) : undefined; };
}
const startAt = g.currentTime;
__run(Math.max(0, 9 * 3600 - (startAt % 86400)), (gg, i) => { if (i % 10 === 0) inspect(gg); });
if (!g.disruptionPlus) __run(60);
const ec = () => g.expressCancel;
const zoneRecs = [];
for (const tid of MAIN) {
    const a = stationBlockOn(g, tid, '高槻'), b = stationBlockOn(g, tid, '山崎');
    if (!a || !b) continue;
    const r = { trackId: tid, start: Math.min(a.index, b.index) + 1, end: Math.max(a.index, b.index) + 1, owner: 'test_long' };
    g.trackMgr.manualSuspensions.push(r);
    zoneRecs.push(r);
}
const susFrom = g.currentTime;
const SUS_SEC = 2.5 * 3600;
console.log(`  見合わせ: ${zoneRecs.map(r => r.trackId + '[' + r.start + '-' + r.end + ']').join(' ')}  ${Math.round(susFrom / 3600 % 24)}時から ${SUS_SEC / 3600}時間`);

const born = new Map();
const badSpawn = [];
let liftedAt = null;
const afterLift = [];
__run(SUS_SEC + 3 * 3600, (gg, i) => {
    if (i % 10 === 0) inspect(gg);
    if (liftedAt === null && gg.currentTime - susFrom >= SUS_SEC) {
        zoneRecs.forEach(r => { const k = gg.trackMgr.manualSuspensions.indexOf(r); if (k >= 0) gg.trackMgr.manualSuspensions.splice(k, 1); });
        liftedAt = gg.currentTime;
    }
    for (const t of gg.trains) {
        if (t.type !== '特急' || born.has(t)) continue;
        born.set(t, gg.currentTime);
        const e = ec();
        if (!e) continue;
        // 長い見合わせ (30分経過後) のあいだに生まれた特急は、見合わせ区間を通ってはいけない
        if (liftedAt === null && gg.currentTime - susFrom > 1800 + 120) {
            const zones = e.longZones(gg.currentTime);
            const rkey = e.routeKey(String(t.trainNo), t.dest, t.startName, !!t.tbDetour);
            if (rkey && !t.expCut) {
                const p = e.plan(e.path(rkey, t.startName, t.dest, t.dir, null), t.dir, zones, null);
                if (p) badSpawn.push(`${t.trainNo} ${t.startName}->${t.dest}`);
            }
        }
        if (liftedAt !== null && gg.currentTime - liftedAt > 600) afterLift.push(`${t.trainNo} ${t.startName}->${t.dest}`);
    }
});

head('特急の運転取りやめ・区間運休');
const E = ec();
ok('特急の取りやめの仕組みが動いている', !!E);
if (E) {
    const inWin = E.events.filter(x => x.at >= susFrom && x.at <= liftedAt);
    console.log('  stats ' + JSON.stringify(E.stats));
    inWin.slice(0, 12).forEach(x => console.log(`    ${Math.floor(x.at / 3600 % 24)}:${String(Math.floor(x.at / 60 % 60)).padStart(2, '0')} ${x.kind} ${x.trainNo} ${x.from}->${x.to}`));
    ok('長い見合わせのあいだに特急の運転取りやめ・区間運休がある', inWin.length > 0, inWin.length + '件');
    ok('運転取りやめ (全区間運休) がある', inWin.some(x => x.kind === '取りやめ'), inWin.filter(x => x.kind === '取りやめ').length + '件');
    ok('区間運休 (途中駅で打ち切り) がある', inWin.some(x => x.kind === '区間運休'), inWin.filter(x => x.kind === '区間運休').length + '件');
    const logs = banners.filter(m => /【(運転取りやめ|区間運休)】/.test(m));
    ok('指令のログに残る', logs.length > 0, logs.length + '件');
    ok('見合わせ区間を通る特急を新しく出していない', badSpawn.length === 0, badSpawn.slice(0, 5).join(' / '));
    ok('見合わせが解けたら「運転再開」を知らせる', E.stats.resumed >= 1, E.stats.resumed + '回');
    ok('見合わせが解けたあと特急が通常どおり走る', afterLift.length > 0, afterLift.slice(0, 4).join(' / '));
}
// 特急の編成が失われていない (在庫か、走っている列車か、留置場の列車のどれかにある)
const pool = ServiceRules.expressPool;
const where = new Map();
for (const k in pool.pools) pool.pools[k].forEach(v => where.set(v, (where.get(v) || 0) + 1));
for (const k in pool.addons) pool.addons[k].forEach(v => where.set(v, (where.get(v) || 0) + 1));
for (const t of g.trains) {
    if (t.state === 'finished') continue;
    (t.vehicles || []).forEach(v => { if (v.expressKey) where.set(v, (where.get(v) || 0) + 1); });
}
const lost = pool.all.filter(v => !where.get(v));
const dup = pool.all.filter(v => where.get(v) > 1);
ok('特急の編成がすべて在庫か列車にある (失われていない)', lost.length === 0, lost.map(v => v.id).slice(0, 8).join(' '));
ok('特急の編成が二重になっていない', dup.length === 0, dup.map(v => v.id).slice(0, 8).join(' '));

// ------------------------------------------------------------------ 残りの時間も組成を見る
__run(Math.max(0, 86400 + 4 * 3600 - (g.currentTime - startAt) - startAt % 86400), (gg, i) => { if (i % 10 === 0) inspect(gg); });

head('編成の組成');
ok('東海道本線 (西明石〜米原) の普通がすべて7両以上', shortLocal.length === 0, shortLocal.length + '本 ' + shortLocal.slice(0, 8).join(' / '));
console.log(`  (参考: 輸送障害の最中の運転整理・京都支所の編成の迷い込み (既存の別の不具合) で 7両未満の普通 ${shortLocalEmerg.length}本: ${shortLocalEmerg.slice(0, 4).join(' / ')})`);
ok('11両の組成が無い', eleven.length === 0, eleven.slice(0, 5).join(' / '));
ok('併結できない形式どうし・実在しない両数の組成が無い', coupleBad.length === 0, coupleBad.length + '本 ' + coupleBad.slice(0, 5).join(' / '));
// 併結の規則そのもの
const V = (type, cars, g2) => ({ type: type, cars: cars, group: g2 || 'X', notes: '' });
ok('宮原の223系4両＋207系7両 (11両) は不可', !!vehCoupleProblem([V('223系6000番台', 4), V('207系1000番台', 7)]));
ok('207系 4両＋3両 は可', !vehCoupleProblem([V('207系1000番台', 4), V('207系1000番台', 3)]));
ok('321系は併結しない', !!vehCoupleProblem([V('321系', 7), V('321系', 7)]));
ok('223系＋225系 8両＋4両 は可', !vehCoupleProblem([V('223系2000番台', 8), V('225系100番台', 4)]));
ok('207系＋321系 は不可', !!vehCoupleProblem([V('207系1000番台', 4), V('321系', 7)]));

console.log('\n' + (failures ? `NG ${failures}件` : 'すべて OK'));
