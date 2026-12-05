/* 留置場の構内配線図 (DEPOT_LAYOUTS / DEPOT_GEOM) と、構内の並び (DepotYard) を確かめる。
   使い方: node tools/harness.js --seed=20260922 tools/check_depot_layout.js
           node tools/harness.js --tid --seed=20260922 tools/check_depot_layout.js

   ■ 何を見るか
     1. すべての留置場に構内図があり、線の両数が線の長さ (配線略図の縮尺 39.3pt = 12両) と合う。
        線・建屋が図の枠の中にある
     2. 1日 (4:00 → 翌 13:00) 走らせて10分ごとに
        ・編成が線の外にはみ出していない / 同じ線の編成どうしが重なっていない
        ・線に載せた両数が線の両数を超えない
        ・縦に並んだ編成の順 (出口側から) と、描く位置の順が合っている
        ・留置場の線の両数の合計が、そこに居た両数の最大より多い (収容が足りている)
     3. 出庫 (FleetManager の takeFrom → DepotYard.choose) が、候補のうち手前の編成がいちばん少ないものを選ぶ。
        出口側に出られない編成を出すときは入換として記録される
     4. 2:00 と 12:00 に、すべての留置場の構内図 (showDepotModal) が例外なく描ける
*/
'use strict';
globalThis.__NO_EVENTS = true;
__boot();

const fails = [];
function check(ok, msg, detail) { console.log((ok ? '  OK   ' : '  NG   ') + msg + (detail ? '  … ' + detail : '')); if (!ok) fails.push(msg); }
const hhmm = (s) => { const h = Math.floor(s / 3600) % 24, m = Math.floor((s % 3600) / 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };
const PT = 39.3 / 12;

// ---------------------------------------------------------------- 1. 図
console.log('--- 1. 構内図');
{
    const missing = Object.keys(DEPOTS).filter(d => !DEPOT_LAYOUTS[d] || !DEPOT_LAYOUTS[d].tracks || !DEPOT_LAYOUTS[d].tracks.length);
    check(missing.length === 0, 'すべての留置場に線のある構内図がある', missing.join(','));
    let badLen = [], outside = [];
    for (const d in DEPOT_LAYOUTS) {
        const L = DEPOT_LAYOUTS[d], G = L.geom;
        const synth = /模式図/.test(G.src);
        L.tracks.forEach(t => {
            const len = Math.hypot(t.x2 - t.x1, t.y2 - t.y1);
            const ok = synth ? Math.abs(len - t.cars * PT - 1) < 0.2
                             : (t.cars * PT <= len + 0.05 && (t.cars + 2) * PT > len - 1) || (t.kind === 'loco' && t.cars <= 2);
            if (!ok) badLen.push(d + ' ' + t.label + ' ' + len.toFixed(1) + 'pt/' + t.cars + '両');
            [[t.x1, t.y1], [t.x2, t.y2]].forEach(p => {
                if (p[0] < -0.1 || p[0] > G.w + 0.1 || p[1] < -0.1 || p[1] > G.h + 0.1) outside.push(d + ' ' + t.label);
            });
        });
        const caps = L.tracks.reduce((s, t) => s + t.cars, 0);
        const longest = Math.max.apply(null, L.tracks.map(t => t.cars));
        console.log('   ' + d.padEnd(6, '　') + ' ' + String(L.tracks.length).padStart(3) + '線  ' + String(caps).padStart(4) + '両  最長 ' +
                    longest + '両  線群: ' + L.groups.map(g => g.name + '(' + g.tracks.length + ')').join(' '));
    }
    check(badLen.length === 0, '線の両数が線の長さ (39.3pt = 12両) と合う', badLen.slice(0, 5).join(' / '));
    check(outside.length === 0, '線が図の枠の中にある', outside.slice(0, 5).join(' / '));
    const long = Object.keys(DEPOT_LAYOUTS).filter(d => DEPOT_LAYOUTS[d].tracks.some(t => t.cars >= 15));
    check(long.indexOf('向日町操') >= 0 && long.indexOf('宮原操') >= 0, '向日町操・宮原操に15両以上置ける長い線がある', long.join(','));
    const locoT = ['向日町操', '宮原操'].filter(d => DEPOT_LAYOUTS[d].tracks.some(t => t.use === 'loco'));
    const expT = ['向日町操', '宮原操'].filter(d => DEPOT_LAYOUTS[d].tracks.some(t => t.use === 'express'));
    check(locoT.length === 2 && expT.length === 2, '向日町操・宮原操に機待線と特急用の線がある');
}

// ---------------------------------------------------------------- 3. 出庫の選び方を見張る
let chooseCalls = 0, chooseBad = 0, chooseSample = '';
const origChoose = DepotYard.choose.bind(DepotYard);
DepotYard.choose = function (name, cands) {
    const v = origChoose(name, cands);
    const s = DepotYard.st[name];
    if (s && cands.length > 1) {
        chooseCalls++;
        const n = (x) => { const k = x.fullId || x.id; return s.where[k] ? DepotYard.blockersOf(name, s, k).length : 0; };
        const min = Math.min.apply(null, cands.map(n));
        if (n(v) !== min) { chooseBad++; if (!chooseSample) chooseSample = name + ' ' + (v.fullId || v.id) + ' 手前' + n(v) + ' (最少 ' + min + ')'; }
    }
    return v;
};

// ---------------------------------------------------------------- 2. 並び
const maxCars = {}, maxAt = {};
let overlap = 0, outOfTrack = 0, overCap = 0, badOrder = 0, samples = [], modalErr = 0, modalTried = 0, checks = 0;
let overflowMax = {}, locoOn = 0, locoAll = 0, expOn = 0, expAll = 0;

function inspect(g) {
    for (const d in DEPOT_LAYOUTS) {
        const L = DEPOT_LAYOUTS[d];
        const placed = assignDepotSlots(L, collectDepotItems(d));
        let total = 0;
        placed.tracks.forEach(t => {
            total += t.used;
            if (t.used > t.cars + 1e-6) { overCap++; if (samples.length < 6) samples.push('満線超え ' + d + ' ' + t.label); }
            const ps = t.pos.slice().sort((a, b) => a.from - b.from);
            ps.forEach((p, i) => {
                if (p.from < -1e-6 || p.to > t.cars + 1e-6) { outOfTrack++; if (samples.length < 6) samples.push('はみ出し ' + d + ' ' + t.label + ' ' + p.item.key); }
                if (i > 0 && p.from < ps[i - 1].to - 1e-6) { overlap++; if (samples.length < 6) samples.push('重なり ' + d + ' ' + t.label); }
            });
            // 出口側からの順 (items) と位置の順が合うか
            for (let i = 1; i < t.pos.length; i++) {
                const a = t.pos[i - 1], b = t.pos[i];
                const ok = (t.open === 'R') ? a.from > b.from : a.from < b.from;
                if (!ok) { badOrder++; if (samples.length < 6) samples.push('順序 ' + d + ' ' + t.label); }
            }
            t.items.forEach(it => {
                if (it.extra === 'loco' && L.tracks.some(x => x.use === 'loco')) { locoAll++; if (t.use === 'loco' || t.kind === 'loco') locoOn++; }
                if (it.extra === 'express') { expAll++; if (t.use === 'express') expOn++; }
            });
        });
        placed.overflow.forEach(it => { total += it.cars; });
        if (!maxCars[d] || total > maxCars[d]) { maxCars[d] = total; maxAt[d] = hhmm(g.currentTime); }
        overflowMax[d] = Math.max(overflowMax[d] || 0, placed.overflow.length);
    }
    checks++;
}

function modals(g, tag) {
    for (const d in DEPOTS) {
        try { showDepotModal(d); modalTried++; }
        catch (e) { modalErr++; console.log('  構内図の例外 ' + tag + ' ' + d + ' ' + e.message); }
    }
}

let did2 = false, did12 = false;
function probe(g) {
    const now = g.currentTime;
    if (Math.round(now) % 600 !== 0) return;
    try { inspect(g); } catch (e) { modalErr++; console.log('  例外 ' + e.stack); }
    const h = (now / 3600) % 24;
    if (!did12 && h >= 12 && h < 12.2) { did12 = true; modals(g, '12:00'); }
    if (!did2 && now > 24 * 3600 && h >= 2 && h < 2.2) { did2 = true; modals(g, '2:00'); }
}

console.log('--- 2. 1日走らせる (起動 ' + hhmm(game.currentTime) + ')');
inspect(game);
__run(33 * 3600, probe);

console.log('   見た回数 ' + checks);
for (const d in DEPOT_LAYOUTS) {
    const cap = DEPOT_LAYOUTS[d].tracks.reduce((s, t) => s + t.cars, 0);
    const s = DepotYard.st[d];
    console.log('   ' + d.padEnd(6, '　') + ' 収容 ' + String(cap).padStart(4) + '両  最大の在線 ' + String(maxCars[d] || 0).padStart(4) + '両 (' + (maxAt[d] || '-') + ')' +
                '  図に載らない ' + (overflowMax[d] || 0) + '本  入換 ' + (s ? s.shunts + '回 ' + Math.round(s.shuntSec / 60) + '分' : '-'));
}
/* 駅の留置線 (尼崎・京都・近江今津) は配線略図どおりだと線が少なく、シミュレーターが詰め込む編成が入りきらない。
   入りきらない編成は「その他 / 構内留置」として一覧に出すので、ここでは車両所だけを見る */
const STATION_YARDS = ['尼崎', '京都', '近江今津', '草津', '祝園'];
const short = Object.keys(DEPOT_LAYOUTS).filter(d => STATION_YARDS.indexOf(d) < 0 &&
    (maxCars[d] || 0) > DEPOT_LAYOUTS[d].tracks.reduce((s, t) => s + t.cars, 0));
const shortSt = Object.keys(DEPOT_LAYOUTS).filter(d => STATION_YARDS.indexOf(d) >= 0 &&
    (maxCars[d] || 0) > DEPOT_LAYOUTS[d].tracks.reduce((s, t) => s + t.cars, 0));
check(short.length === 0, '車両所の線の両数の合計が、居た両数の最大以上', short.join(','));
if (shortSt.length) console.log('   (参考) 駅の留置線で入りきらない時間があった所: ' + shortSt.join(','));
check(outOfTrack === 0, '編成が線の外にはみ出さない', String(outOfTrack));
check(overlap === 0, '同じ線の編成どうしが重ならない', String(overlap));
check(overCap === 0, '線に載せた両数が線の両数を超えない', String(overCap));
check(badOrder === 0, '縦に並んだ編成の順と描く位置が合う', String(badOrder));
if (samples.length) console.log('   例: ' + samples.join(' / '));
console.log('   機関車 ' + locoOn + '/' + locoAll + ' が機待線、特急編成 ' + expOn + '/' + expAll + ' が特急用の線 (10分ごとの延べ)');
check(locoAll === 0 || locoOn / locoAll >= 0.8, '機待線のある所では、機関車は機待線に置く (8割以上)');
check(expAll === 0 || expOn / expAll >= 0.6, '特急編成は特急用の線に置く (6割以上)');

console.log('--- 3. 出庫の順番');
const S = DepotYard.stats;
console.log('   出庫 ' + S.takes + '回 (出口側から ' + S.front + ' / 入換して ' + S.shunts + '、動かした編成 ' + S.shuntMoves + '本・' + Math.round(S.shuntSec / 60) + '分)');
console.log('   候補が2本以上の選択 ' + chooseCalls + '回');
check(S.takes > 50, '出庫を数えられている', String(S.takes));
check(S.takes === S.front + S.shunts, '出庫は「出口側から」か「入換を記録」のどちらか');
check(S.log.every(e => e.moved.length > 0 && e.sec > 0), '入換の記録に動かした編成と時間がある');
check(chooseBad === 0, '出庫は手前の編成がいちばん少ない候補を選ぶ', chooseSample);
check(S.front >= S.shunts, '出庫の多くは出口側の編成 (入換なし)', S.front + ' / ' + S.shunts);

console.log('--- 4. 構内図');
check(did2 && did12, '2:00 と 12:00 に構内図を開いた', modalTried + '回');
check(modalErr === 0, '構内図・並びの計算で例外が出ない', String(modalErr));

console.log(fails.length ? '\nNG ' + fails.length + '件' : '\nすべて合格');
