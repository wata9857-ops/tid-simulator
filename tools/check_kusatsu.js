/* 草津線 (柘植〜草津) の確認。
   使い方: node tools/harness.js --seed=20260922 tools/check_kusatsu.js   (--holiday で土休日)
   ・番線が配線図どおり (交換駅は上下1線ずつ・棒線は1線・貴生川/柘植/草津は上下で共有の2線)・単線区間
   ・時刻表の枠 (柘植・貴生川・草津・京都の発車) がほぼ全部出る・発車の遅れ
   ・終点 (草津・貴生川・柘植・京都・網干) に着く。京都直通は草津で本線へ・本線から草津線へ入る
   ・単線区間で向かい合う列車が同じ閉塞に入らない・草津線の中で消えない・瞬間移動しない
   ・編成は京都支所の 221系・223系 (網干の 8両は決まった列車だけ)
   ・朝4時・夜1時に柘植・貴生川・草津のホームに編成が泊まっている
   ・本線の草津の上下の本数を大きく減らさない (時刻表の本数との比較は check_west_up/down) */
'use strict';
if (__argv.indexOf('--holiday') >= 0) setDayType('holiday');
__boot();
const g = game, tm = g.trackMgr, U = UNITS_PER_STATION;
let fail = 0;
const ok = (label, cond, detail) => { console.log((cond ? '  OK   ' : '  NG   ') + label + (detail !== undefined ? '  (' + detail + ')' : '')); if (!cond) fail++; };
const head = (s) => console.log('\n=== ' + s + ' ===');
const hm = (sec) => { const m = Math.round(((sec / 60) % 1440 + 1440) % 1440); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };

head('番線と配線');
const LAB = { '手原': '1/2', '石部': '1/2', '甲西': '1', '三雲': '1/2', '貴生川': '1/3', '甲南': '1/2', '寺庄': '1', '甲賀': '1/2', '油日': '1', '柘植': '3/2', '草津': '1/2' };
const bad = [];
for (const n in LAB) {
    const u = tm.blocks.Kusatsu_Up.find(b => b.x !== -1000 && isRealStationBlock(b) && blockStationName(b) === n);
    const d = tm.blocks.Kusatsu_Down.find(b => b.x !== -1000 && isRealStationBlock(b) && blockStationName(b) === n);
    const shared = u.lanes === d.lanes;
    const labs = shared ? u.lanes.map((_, l) => platformLabelOf(n, 'Kusatsu_Up', l)).join('/')
                        : platformLabelOf(n, 'Kusatsu_Up', 0) + '/' + platformLabelOf(n, 'Kusatsu_Down', 0);
    const wantShared = ['甲西', '寺庄', '油日', '貴生川', '柘植', '草津'].indexOf(n) >= 0;
    if (labs !== LAB[n] || shared !== wantShared) bad.push(n + ' ' + labs + (shared ? ' 共有' : ''));
}
ok('駅の番線 (交換駅は 1番上り・2番下り、棒線は1線、貴生川 1・3番・柘植 3・2番・草津 1・2番は上下で共有)', bad.length === 0, bad.join(' ') || '11駅');
{
    let notShared = 0;
    for (let i = 71 * U + 1; i < 81 * U; i++) if (tm.blocks.Kusatsu_Up[i].lanes !== tm.blocks.Kusatsu_Down[i].lanes && !isRealStationBlock(tm.blocks.Kusatsu_Up[i])) notShared++;
    ok('駅間はすべて単線 (上下で閉塞を共有)', notShared === 0, notShared + '');
}
ok('折り返せるのは草津・貴生川・柘植 (中間の交換駅は未確定なので入れない)',
   canReverseAt('貴生川') && canReverseAt('柘植') && !canReverseAt('甲南') && !canReverseAt('三雲') && !canReverseAt('石部'));
const trips = kusatsuTrips();
const want = isWeekday() ? 'weekday' : 'holiday';
const todays = trips.filter(e => e.days === 'all' || e.days === want);
ok('時刻表: 草津発 (京都始発を含む) は平日34本 (添付の草津駅 草津線 平日の表)',
   trips.filter(e => e.dir === 1 && (e.days === 'all' || e.days === 'weekday')).length === 34,
   trips.filter(e => e.dir === 1 && (e.days === 'all' || e.days === 'weekday')).length);

// ------------------------------------------------------------------ 朝4時
__run(120);
const stableSnap = () => ({ 柘植: kusatsuStabledAt(g, '柘植').length, 貴生川: kusatsuStabledAt(g, '貴生川').length, 草津: kusatsuStabledAt(g, '草津').length });
{
    const s = stableSnap();
    ok('朝4時: 柘植・貴生川・草津のホームに夜を明かした編成がいる', s['柘植'] >= 1 && s['貴生川'] >= 1 && s['草津'] >= 1, JSON.stringify(s));
}

// ------------------------------------------------------------------ 1日走らせる
head('1日走らせる (4時 〜 翌2時)');
const prev = new Map();
const lost = [], warp = [], stockBad = new Set(), clash = [];
const arrivals = {};        // 終点 → 回数
const arrDiff = [];         // 終点に着いた時刻 − 時刻表の着時刻 (秒)
const reachedKyoto = new Set(), enteredFromMain = new Set();
const KUS = STATION_MAP['草津'];
const units = SINGLE_TRACK_UNITS.filter(u => u.up === 'Kusatsu_Up').map(u => singleUnitBlockRange(u));
const t0 = g.currentTime;
let nightSnap = null;
const mainKusatsu = { up: 0, down: 0 };
while (g.currentTime < t0 + 22 * 3600) {
    g.update();
    const now = g.currentTime;
    if (!nightSnap && (now / 3600) % 24 >= 1.0 && (now / 3600) % 24 < 1.1 && now > t0 + 3600 * 10) nightSnap = stableSnap();
    const cur = new Map();
    for (const t of g.trains) {
        if (t.state === 'finished' || t.state === 'in_depot') continue;
        const k = isKusatsuTrack(t.trackId);
        const p = prev.get(t);
        if (k) {
            if (t.vehicles && t.vehicles.length && !t.vehicles.every(v => v.group === 'WORK' || (VEH.isKyoto(v) && (VEH.is221(v) || VEH.is223(v))) ||
                (v.group === 'ABOSHI' && (KUSATSU_ABOSHI_NOS.has(t.trainNo) || KUSATSU_ABOSHI_NOS.has(t.dutyName) || t.dest === '網干' || t.type === '回送'))))
                stockBad.add((t.trainNo || '留置') + ' ' + t.vehicles.map(v => v.fullId).join('+'));
            if (p && p.track === t.trackId && Math.abs(p.idx - t.currBlockIndex) > 1) warp.push(t.trainNo + ' ' + p.idx + '→' + t.currBlockIndex);
            if (p && p.track === 'Up_In' || p && p.track === 'Up_Out') enteredFromMain.add(t.trainNo);
            const b = tm.blocks[t.trackId][t.currBlockIndex];
            if (b && isRealStationBlock(b) && KUSATSU_TERMINALS.indexOf(blockStationName(b)) >= 0 && t.dest === blockStationName(b) &&
                (!p || p.idx !== t.currBlockIndex || p.track !== t.trackId)) {
                const n = blockStationName(b); arrivals[n] = (arrivals[n] || 0) + 1;
                if (t.kusTrip && t.kusTrip.dest === n && !t.kusTrip.arrSeen) { t.kusTrip.arrSeen = true; arrDiff.push(now - t.kusTrip.arr); }
            }
        }
        if (p && isKusatsuTrack(p.track) && t.trackId === 'Down_In') reachedKyoto.add(t.trainNo + '>草津');
        if (!k && t.trainNo && /^53\d\dM$/.test(t.trainNo) && t.dir === -1) {
            const b = tm.blocks[t.trackId] && tm.blocks[t.trackId][t.currBlockIndex];
            if (b && isRealStationBlock(b) && blockStationName(b) === '京都') reachedKyoto.add(t.trainNo);
        }
        cur.set(t, { track: t.trackId, idx: t.currBlockIndex, no: t.trainNo });
    }
    // 単線区間: 向かい合う2本が同じ閉塞 (駅間) にいない
    for (const r of units) for (let i = r[0]; i <= r[1]; i++) {
        const b = tm.blocks.Kusatsu_Up[i];
        if (isRealStationBlock(b)) continue;
        const occ = b.lanes.filter(Boolean);
        if (occ.length > 1 || (occ.length === 1 && tm.blocks.Kusatsu_Down[i].lanes !== b.lanes && tm.blocks.Kusatsu_Down[i].lanes.some(Boolean))) clash.push(hm(now) + ' @' + i);
    }
    for (const [t, p] of prev) {
        if (!cur.has(t) && isKusatsuTrack(p.track)) {
            const b = tm.blocks[p.track][p.idx];
            const n = b && isRealStationBlock(b) ? blockStationName(b) : '駅間';
            if (KUSATSU_TERMINALS.indexOf(n) < 0) lost.push((p.no || '留置') + ' ' + n + ' ' + hm(now));
        }
    }
    prev.clear(); cur.forEach((v, k) => prev.set(k, v));
}

head('時刻表の枠');
const sp = g.spawner;
const day = Math.floor(t0 / 86400);
const slots = sp.kusatsuSlotsOf(day);
const by = {};
slots.forEach(s => {
    const k = s.from + (s.dir === 1 ? '→' : '→') + (s.kyoto ? '柘植' : '');
    const o = by[s.from] = by[s.from] || { n: 0, ok: 0, missed: [], delays: [] };
    o.n++;
    if (s.departedAt) { o.ok++; o.delays.push(s.delay); } else o.missed.push(s.depStr + s.dest);
});
let allN = 0, allOk = 0; const delays = [];
for (const k in by) {
    const o = by[k];
    allN += o.n; allOk += o.ok; delays.push(...o.delays);
    o.delays.sort((a, b) => a - b);
    console.log('  ' + k + '発: ' + o.ok + '/' + o.n + ' 本  遅れ中央値 ' + Math.round((o.delays[Math.floor(o.delays.length / 2)] || 0) / 60) + '分' +
                (o.missed.length ? '  出なかった枠 ' + o.missed.join(' ') : ''));
}
delays.sort((a, b) => a - b);
const med = delays[Math.floor(delays.length / 2)] || 0;
const p90 = delays[Math.floor(delays.length * 0.9)] || 0;
ok('時刻表の枠の 95% 以上が出る', allOk >= allN * 0.95, allOk + ' / ' + allN);
ok('始発駅の発車の遅れ 中央値 3分以内・9割が15分以内', med <= 180 && p90 <= 900, '中央値 ' + Math.round(med / 60) + '分 / 9割 ' + Math.round(p90 / 60) + '分');
const st = g.kusatsuStats || {};
console.log('  折り返し ' + (st.turned || 0) + ' / 駅泊 ' + (st.stabled || 0) + ' / 草津で入区 ' + (st.toDepot || 0) + ' / 草津へ回送 ' + (st.deadhead || 0) +
            ' / 新しく出した ' + (st.spawned || 0) + ' (うち離れた在庫から ' + (st.borrowed || 0) + ': ' + (st.borrowedAt || []).join(' ') + ')');
if (st.why) console.log('  出せなかった理由 (最後) ' + JSON.stringify(st.why));
ok('離れた在庫から出した列車 (編成の瞬間移動) は 1日8本以下', (st.borrowed || 0) <= 8, (st.borrowed || 0) + '本');

head('走り');
console.log('  終点に着いた回数 ' + JSON.stringify(arrivals));
arrDiff.sort((a, b) => a - b);
{
    const q = (f) => Math.round((arrDiff[Math.floor(arrDiff.length * f)] || 0) / 60);
    ok('終点の着時刻と時刻表の差 (中央値) が ±10分以内', arrDiff.length > 0 && Math.abs(q(0.5)) <= 10,
       arrDiff.length + '本  1割 ' + q(0.1) + '分 / 中央値 ' + q(0.5) + '分 / 9割 ' + q(0.9) + '分 (負は早着)');
}
ok('草津・貴生川・柘植に着く', (arrivals['草津'] || 0) >= 25 && (arrivals['貴生川'] || 0) >= 5 && (arrivals['柘植'] || 0) >= 20, JSON.stringify(arrivals));
const kyotoDown = todays.filter(e => e.dir === -1 && (e.dest === '京都' || e.dest === '網干')).length;
const reached = [...reachedKyoto].filter(x => !/>草津$/.test(x)).length;
ok('柘植発の京都・網干行きが草津から本線へ入って京都に着く', reached >= kyotoDown - 1, reached + ' / ' + kyotoDown + '本');
const fromMain = todays.filter(e => e.kyoto).length;
ok('京都始発の柘植行きが本線から草津線へ入る', enteredFromMain.size >= fromMain - 1, enteredFromMain.size + ' / ' + fromMain + '本');
ok('単線区間で2本が同じ閉塞に入らない', clash.length === 0, clash.slice(0, 5).join(' ') || '0');
ok('草津線の途中で列車が消えない', lost.length === 0, lost.slice(0, 6).join(' / ') || '0');
ok('草津線の中で瞬間移動しない', warp.length === 0, warp.slice(0, 5).join(' / ') || '0');
ok('編成は京都支所の 221系・223系 (網干の 8両は決まった列車・回送だけ)', stockBad.size === 0, [...stockBad].slice(0, 4).join(' / ') || '0');
ok('夜1時: 柘植・貴生川・草津のホームに編成が泊まっている', !!nightSnap && nightSnap['柘植'] >= 1 && nightSnap['貴生川'] >= 1 && nightSnap['草津'] >= 1, JSON.stringify(nightSnap));

console.log('\n' + (fail ? '>>> ' + fail + ' 件 不合格' : '>>> すべて合格'));
