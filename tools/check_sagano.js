/* 嵯峨野線 (山陰本線 京都〜園部) の確認。
   使い方: node tools/harness.js --seed=20260922 --tid tools/check_sagano.js
   ・線区があり、駅が京都から園部へ順に並ぶ (Super-TID では京都の下・河内磐船の上)
   ・列車が京都〜園部を行き来し、嵯峨野線の中で瞬間移動・立ち往生しない
   ・本線⇔嵯峨野線は京都の梅小路方の渡り線 (31番) だけで、回送・工臨だけが通る
   ・園部の電留線が描け、出区・入区がある
   ・両方の画面 (旅客向け・Super-TID) が描ける
   ・京都は頭端式の 30〜33番 (4線とも嵯峨野線の上下から入れる)。はるかは 30番 (本線から渡り線) に着いて折り返す
   ・朝4時と夜中1時に、京都 31〜33番・嵯峨嵐山・亀岡・園部で編成が夜を明かしている
   ・京都発の本数・種別ごとの行先の比率が時刻表 (嵯峨野線時刻表kyouto.pdf) と合う。両数 (快速 4/6/8両・普通はおもに4両)
   ・嵯峨野線に京都支所の 221系・223系 (と特急の専用編成・事業用車) 以外の編成が入らない (回送も)
   ・京都の嵯峨野線ホームの駅泊は 2本まで (30番は使わない)。31〜33番の満線が長く続かない
   ・はるかは京都 30番にしか入らない
   ・嵯峨野線で回送になった (故障の) 列車が消えずに園部の電留線か向日町操へ着く
   ・起動の朝の駅泊が、本線の駅で翌朝の向きの番線を全部ふさがない (加古川で始発の新快速が遅れていた) */
'use strict';
__boot();
const g = game, tm = g.trackMgr;
let fail = 0;
const ok = (label, cond, detail) => { console.log((cond ? '  OK   ' : '  NG   ') + label + (detail ? '  (' + detail + ')' : '')); if (!cond) fail++; };

// ------------------------------------------------------------------ 線区と駅
const ORDER = ['京都', '梅小路京都西', '丹波口', '二条', '円町', '花園', '太秦', '嵯峨嵐山', '保津峡', '馬堀',
               '亀岡', '並河', '千代川', '八木', '吉富', '園部'];
ok('京都の位置が嵯峨野線の分岐 (SAGANO_JUNCTION_IDX)', STATION_MAP['京都'] === SAGANO_JUNCTION_IDX);
const up = tm.blocks['Sagano_Up'], dn = tm.blocks['Sagano_Down'];
ok('Sagano_Up / Sagano_Down の線路がある', !!up && !!dn);
const seq = up.filter(b => b.x !== -1000 && isRealStationBlock(b)).sort((a, b) => b.index - a.index).map(blockStationName);
ok('駅が京都から園部へ順に並ぶ', JSON.stringify(seq) === JSON.stringify(ORDER), seq.join('・'));
ok('京都の嵯峨野線ホームは 30〜33番 (本線の番線とは別)', [0, 1, 2, 3].map(l => platformLabelOf('京都', 'Sagano_Up', l)).sort().join(',') === '30,31,32,33');
ok('京都の 30〜33番はどれも嵯峨野線の上り・下りの両方から入れる (頭端式・のどで全線につながる)',
   ['30', '31', '32', '33'].every(lb => stationLaneIndexOf('京都', 'Sagano_Up', lb) >= 0 &&
       stationLaneIndexOf('京都', 'Sagano_Up', lb) === stationLaneIndexOf('京都', 'Sagano_Down', lb)) &&
   STATION_SHARED_LANES['京都 嵯峨野線'] === 'all' && !stationRouteLanes('京都', 'Sagano_Up', 'arrive') && !stationRouteLanes('京都', 'Sagano_Down', 'depart'));
const kb = up.find(b => b.stationIdx === STATION_MAP['京都']), kd = dn.find(b => b.stationIdx === STATION_MAP['京都']);
const km = tm.blocks['Up_Out'].find(b => b.stationIdx === STATION_MAP['京都']);
ok('京都の嵯峨野線ホームは上下で共有・本線とは別', kb.lanes === kd.lanes && kb.lanes !== km.lanes && kb.lanes.length === 4);
ok('園部より先・京都より先に嵯峨野線の線路は無い', up[STATION_MAP['園部'] * UNITS_PER_STATION - 1].x === -1000 && up[STATION_MAP['京都'] * UNITS_PER_STATION + 1].x === -1000);
ok('折り返せる駅 (嵯峨嵐山・亀岡は京都方から、園部は両方)', canReverseAtDir('嵯峨嵐山', -1) && canReverseAtDir('亀岡', -1) && canReverseAtDir('園部', 1) && !canReverseAt('二条'));
ok('園部の電留線がある', !!DEPOTS['園部'] && !!DEPOT_LAYOUTS['園部'] && DEPOT_LAYOUTS['園部'].tracks.length >= 5);

// ------------------------------------------------------------------ 朝4時の駅泊
const STABLE_ST = ['嵯峨嵐山', '亀岡', '園部'];
function stableSnap() {
    const kyoto = g.trains.filter(t => t.state !== 'finished' && t.saganoStable && isSaganoTrack(t.trackId)).map(t => platformLabelOf('京都', t.trackId, t.lane));
    const st = {};
    STABLE_ST.forEach(n => { st[n] = g.trains.filter(t => t.state !== 'finished' && t.overnightStable && t.overnightStable.st === n).length; });
    return { kyoto: kyoto.sort(), st: st };
}
__run(120);
{
    const sn = stableSnap();
    ok('朝4時: 京都 31〜33番に夜を明かした編成が居る', sn.kyoto.length >= 2 && sn.kyoto.every(l => ['31', '32', '33'].indexOf(l) >= 0), sn.kyoto.join(','));
    ok('朝4時: 嵯峨嵐山・亀岡・園部のホームに夜を明かした編成が居る', STABLE_ST.every(n => sn.st[n] >= 1), JSON.stringify(sn.st));
    ok('朝4時: 京都の嵯峨野線ホームの駅泊は2本まで・30番を使わない', sn.kyoto.length <= 2 && sn.kyoto.indexOf('30') < 0, sn.kyoto.join(','));
    // 本線の駅泊の駅: 翌朝の向きの線路でホームのある番線が1本以上空いている (始発の新快速の通り道)
    const blocked = [];
    for (const st in STATION_STABLING) {
        const cfg = STATION_STABLING[st];
        if (cfg.line !== 'main') continue;
        const idx = STATION_MAP[st];
        const inner = idx >= STATION_MAP['西明石'] && idx <= STATION_MAP['草津'];
        const tid = (cfg.dir === 1 ? 'Up_' : 'Down_') + (inner ? 'In' : 'Out');
        const b = stationBlockOn(g, tid, st);
        if (!b) continue;
        const freePlat = b.lanes.filter((x, l) => !x && laneHasPlatform(st, tid, l)).length;
        if (freePlat < 1) blocked.push(st);
    }
    const kb0 = stationBlockOn(g, 'Up_Out', '加古川');
    const skLane = pickRouteLane(kb0, '加古川', 'Up_Out', 'arrive', '新快速', 4.5, false);
    ok('朝4時: 本線の駅泊が翌朝の向きの番線を全部ふさがない・加古川の上りに新快速の入れる番線が空いている',
       blocked.length === 0 && skLane >= 0, (blocked.join('・') || 'ふさいだ駅なし') + ' / 加古川 上り ' + kb0.lanes.map(x => x ? '留置' : '-').join(','));
}

// ------------------------------------------------------------------ 1日走らせる
const LINK = STATION_MAP['京都'] * UNITS_PER_STATION - 1;
const prev = new Map();
const stat = { runs: 0, reachSonobe: 0, reachKyoto: 0, warp: [], linkUse: [], badLink: [], stuck: [], types: {}, depotOut: 0, depotIn: 0, kourin: 0 };
const seenDest = new Set();
const KIDX = kd.index;
const deps = [];                // 京都 (嵯峨野線) を出た下り { h, type, dest, cars, name }
const haruka = { arr30: 0, arrOther: 0, dep: 0, depLanes: {} };
const kyLane = new Map();       // 京都の嵯峨野線ホームに居た列車 → 番線
let night = null;
const badStock = new Set();     // 嵯峨野線に入った京都支所以外の編成
let fullSince = null, fullMax = 0, fullMaxAt = '';
const brk = [];                 // 故障で回送にした列車 { t, from, end }
const kyStableMax = { n: 0, l30: false };
const ups = [];                 // 京都 (嵯峨野線) に着いた上り { h, type, from }
const day0 = Math.floor(g.currentTime / 86400);
__run(24 * 3600, (gg) => {
    const hh = (gg.currentTime / 3600) % 24;
    // 京都の 31〜33番の満線がどれだけ続くか (輸送障害のあいだは数えない)
    {
        const full = ['31', '32', '33'].every(lb => kb.lanes[stationLaneIndexOf('京都', 'Sagano_Up', lb)]);
        if (full && !__disrupted()) { if (fullSince === null) fullSince = gg.currentTime; if (gg.currentTime - fullSince > fullMax) { fullMax = gg.currentTime - fullSince; fullMaxAt = hh.toFixed(2); } }
        else fullSince = null;
        const st = kb.lanes.filter(x => x && x.saganoStable);
        kyStableMax.n = Math.max(kyStableMax.n, st.length);
        if (st.some(x => platformLabelOf('京都', 'Sagano_Up', kb.lanes.indexOf(x)) === '30')) kyStableMax.l30 = true;
    }
    // 12時と13時に、嵯峨野線の駅間を走る普通を1本ずつ故障で回送にする (上り・下り)
    for (const [at, dir] of [[12.0, 1], [13.0, -1]]) {
        if (brk.some(x => x.at === at) || hh < at || hh > at + 1) continue;
        const c = gg.trains.find(t => t.state === 'running' && t.type === '普通' && t.dir === dir && isSaganoTrack(t.trackId) &&
                                    !isRealStationBlock(gg.trackMgr.blocks[t.trackId][t.currBlockIndex]) &&
                                    t.currBlockIndex < kb.index - 6 && t.currBlockIndex > STATION_MAP['園部'] * UNITS_PER_STATION + 6);
        if (c && gg.ops.convertToRecoveryDeadhead(c, '車両故障')) brk.push({ at: at, t: c, no: c.trainNo, dir: dir, dest: c.dest, end: null });
    }
    for (const x of brk) {
        if (x.end) continue;
        const t = x.t;
        if (t.state === 'in_depot') x.end = '入区 ' + t.startName;
        else if (t.state === 'finished' && (!t.vehicles || !t.vehicles.length) && ['園部', '向日町操'].indexOf(t.startName) >= 0) x.end = '入区 ' + t.startName;   // 入区して編成を在庫へ返した
        else if (t.state === 'finished') {
            const b = (gg.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
            x.end = '消えた ' + (b ? (blockStationName(b) || t.trackId + ' idx' + t.currBlockIndex) : t.trackId) + ' 行先' + t.dest;
        }
    }
    if (!night && Math.floor(gg.currentTime / 86400) > day0 && hh >= 1.0) night = stableSnap();
    for (const t of gg.trains) {
        if (t.state !== 'finished' && t.state !== 'in_depot' && isSaganoTrack(t.trackId) && !saganoStockOk(t.vehicles))
            badStock.add(t.trainNo + ' ' + t.type + ' ' + (t.vehicles || []).map(v => v.type + ' ' + v.fullId).join('+'));
        if (t.state !== 'finished' && isSaganoTrack(t.trackId)) {
            const at = t.currBlockIndex === KIDX;
            const was = kyLane.get(t);
            if (at && was === undefined) {
                const lb = platformLabelOf('京都', t.trackId, t.lane);
                kyLane.set(t, lb);
                if (/はるか/.test(t.trainNo) && t.dir === 1) (lb === '30' ? haruka.arr30++ : haruka.arrOther++);
                else if (t.dir === 1 && t.trackId === 'Sagano_Up' && ['普通', '快速', '特急'].indexOf(t.type) >= 0)
                    ups.push({ h: Math.floor(hh), type: t.type, from: t.startName });
            } else if (!at && was !== undefined) {
                kyLane.delete(t);
                if (t.dir === -1 && t.trackId === 'Sagano_Down') {
                    if (/はるか/.test(t.trainNo)) { haruka.dep++; haruka.depLanes[was] = (haruka.depLanes[was] || 0) + 1; }
                    else if (['普通', '快速', '特急'].indexOf(t.type) >= 0)
                        deps.push({ h: t.saganoLastSlot ? Math.floor((t.saganoLastSlot.at / 3600) % 24) : Math.floor(hh),
                                    late: t.saganoLastSlot ? (gg.currentTime - t.saganoLastSlot.at) / 60 : null, type: t.type, slotType: t.saganoLastSlot ? t.saganoLastSlot.type : null, dest: t.dest, cars: (t.vehicles || []).reduce((a, v) => a + v.cars, 0), name: t.trainNo,
                                    veh: (t.vehicles || []).map(v => v.type).join('+'), from: t.startName + (t.saganoSlot ? ' 枠あり' : '') });
                    t.saganoLastSlot = null;
                }
            }
        } else if (kyLane.has(t) && t.state === 'finished') kyLane.delete(t);
        else if (kyLane.has(t) && !isSaganoTrack(t.trackId)) {
            // 京都の 30番・31番から渡り線で本線へ出た (はるか)
            const was = kyLane.get(t); kyLane.delete(t);
            if (/はるか/.test(t.trainNo)) { haruka.dep++; haruka.depLanes[was] = (haruka.depLanes[was] || 0) + 1; }
        }
    }
    for (const t of gg.trains) {
        if (t.state === 'finished') { prev.delete(t); continue; }
        const p = prev.get(t);
        const sag = isSaganoTrack(t.trackId);
        if (t.state === 'in_depot') {
            if (p && p.sag && !p.depot) stat.depotIn++;
            prev.set(t, { tid: t.trackId, idx: t.currBlockIndex, sag: sag, depot: true });
            continue;
        }
        if (p && p.depot && sag && t.startName === '園部') stat.depotOut++;
        if (sag) {
            const key = t.trainNo + '|' + t.type;
            if (!seenDest.has(key)) { seenDest.add(key); stat.runs++; stat.types[t.type] = (stat.types[t.type] || 0) + 1; }
            const b = tm.blocks[t.trackId][t.currBlockIndex];
            const st = b && isRealStationBlock(b) ? blockStationName(b) : null;
            if (st === '園部') stat.reachSonobe++;
            if (st === '京都') stat.reachKyoto++;
            // 輸送障害・見合わせのあいだ (とその後30分) は数えない (tools/harness.js の __disrupted)
            if (t.stuckTime > 1800 && !__disrupted() && stat.stuck.length < 5) stat.stuck.push(t.trainNo + ' ' + (st || 'idx' + t.currBlockIndex) + ' ' + t.state);
        }
        if (p && !p.depot) {
            const ps = p.sag;
            if (ps !== sag) {
                // 本線⇔嵯峨野線: 京都の梅小路方の渡り線 (そのブロック) でだけ・回送か工臨だけ
                const where = (p.idx === LINK || t.currBlockIndex === LINK) && Math.abs(t.currBlockIndex - p.idx) <= 1;
                const who = t.type === '回送' || t.type === '臨時' || /はるか/.test(t.trainNo);
                (where && who ? stat.linkUse : stat.badLink).push(t.trainNo + ' ' + t.type + ' ' + p.tid + '→' + t.trackId + ' idx' + p.idx + '→' + t.currBlockIndex);
                if (t.workTrain) stat.kourin++;
            } else if (sag && p.tid !== undefined && Math.abs(t.currBlockIndex - p.idx) > 1) {
                stat.warp.push(t.trainNo + ' ' + p.idx + '→' + t.currBlockIndex);
            }
        }
        prev.set(t, { tid: t.trackId, idx: t.currBlockIndex, sag: sag, depot: false });
    }
});
console.log('  嵯峨野線を走った列車: ' + stat.runs + ' ' + JSON.stringify(stat.types));
ok('普通・快速・特急が走る', (stat.types['普通'] || 0) > 20 && (stat.types['快速'] || 0) > 3 && (stat.types['特急'] || 0) > 3);
ok('園部・京都 (嵯峨野線ホーム) に列車が着く', stat.reachSonobe > 0 && stat.reachKyoto > 0, '園部 ' + stat.reachSonobe + ' / 京都 ' + stat.reachKyoto);
ok('嵯峨野線の中で瞬間移動しない', stat.warp.length === 0, stat.warp.slice(0, 5).join(' / '));
ok('30分以上動けない列車がいない', stat.stuck.length === 0, stat.stuck.join(' / '));
ok('本線⇔嵯峨野線は京都の梅小路方の渡り線だけ・はるか・回送・工臨だけ', stat.badLink.length === 0, stat.badLink.slice(0, 5).join(' / '));
ok('京都の渡り線を回送・工臨が使った', stat.linkUse.length >= 2, stat.linkUse.length + '回 ' + stat.linkUse.slice(0, 4).join(' / '));
ok('園部の電留線から出区・入区がある', stat.depotOut > 0 && stat.depotIn > 0, '出区 ' + stat.depotOut + ' / 入区 ' + stat.depotIn);


// ------------------------------------------------------------------ はるか (京都 30番)
console.log('  はるか: 30番に着 ' + haruka.arr30 + ' / ほかの番線に着 ' + haruka.arrOther + ' / 発 ' + haruka.dep + ' ' + JSON.stringify(haruka.depLanes));
ok('はるかが京都 30番 (嵯峨野線側) に着いて折り返す', haruka.arr30 >= 3 && haruka.dep >= 3);
ok('はるかは京都 30番にしか入らない・30番から出る', haruka.arrOther === 0 && Object.keys(haruka.depLanes).every(l => l === '30'));

// ------------------------------------------------------------------ 嵯峨野線に入る編成・京都の満線・故障の回送
ok('嵯峨野線に京都支所の 221系・223系 (と特急・事業用車) 以外の編成が入らない', badStock.size === 0, [...badStock].slice(0, 4).join(' / '));
ok('京都の嵯峨野線ホームの駅泊は 2本まで・30番を使わない', kyStableMax.n <= 2 && !kyStableMax.l30, '最大 ' + kyStableMax.n + '本');
ok('京都の 31〜33番の満線が30分以上続かない', fullMax < 1800, '最長 ' + Math.round(fullMax / 60) + '分 (' + fullMaxAt + '時)');
console.log('  故障で回送: ' + brk.map(x => x.no + (x.dir === 1 ? '(上り)' : '(下り)') + ' → ' + (x.end || '走行中')).join(' / '));
ok('嵯峨野線で故障で回送になった列車が消えずに園部の電留線か向日町操へ着く', brk.length >= 2 &&
   brk.every(x => x.end && (/入区 (園部|向日町操)/.test(x.end) || /消えた 向日町操/.test(x.end))));

// ------------------------------------------------------------------ 夜中1時の駅泊
if (night) {
    ok('夜中1時: 京都 31〜33番で編成が夜を明かしている', night.kyoto.length >= 1 && night.kyoto.every(l => ['31', '32', '33'].indexOf(l) >= 0), night.kyoto.join(','));
    ok('夜中1時: 嵯峨嵐山・亀岡・園部のどこかで駅泊がある', STABLE_ST.some(n => night.st[n] >= 1), JSON.stringify(night.st));
} else ok('夜中1時の様子を取れた', false);

// ------------------------------------------------------------------ 時刻表との比較
/* 時間帯は枠 (時刻表) の時刻で数える (遅れて出た列車も、その枠の列車として数える)。
   京都駅 嵯峨野線 平日 (嵯峨野線時刻表kyouto.pdf) から数えた本数: 普通 69 (園部33・亀岡29・嵯峨嵐山7)、
   快速 14 (園部12・福知山2)、特急 13 */
const PDF = { '普通': { '園部': 33, '亀岡': 29, '嵯峨嵐山': 7 }, '快速': { '園部': 12, '福知山': 2 }, '特急': 13 };
const tt = saganoTimetable();
const cnt = (arr, ty, d) => arr.filter(e => e.type === ty && (d === undefined || e.dest === d)).length;
ok('書き起こした時刻表 (SAGANO_KYOTO_TT) の本数が PDF と合う',
   Object.keys(PDF['普通']).every(d => cnt(tt, '普通', d) === PDF['普通'][d]) && Object.keys(PDF['快速']).every(d => cnt(tt, '快速', d) === PDF['快速'][d]) &&
   cnt(tt, '特急') === PDF['特急'], ['普通', '快速', '特急'].map(ty => ty + cnt(tt, ty)).join(' '));
const BANDS = [['朝', 5, 10], ['昼', 10, 17], ['夕', 17, 21], ['夜', 21, 24]];
let worstShare = 0, worstCnt = 0;
const lines = [];
for (const ty of ['普通', '快速', '特急']) {
    for (const [bn, a, b] of BANDS) {
        const want = tt.filter(e => e.type === ty && e.h >= a && e.h < b);
        const got = deps.filter(e => e.type === ty && e.h >= a && e.h < b);
        if (!want.length && !got.length) continue;
        worstCnt = Math.max(worstCnt, Math.abs(got.length - want.length) / Math.max(want.length, 1));
        const dests = new Set(want.map(e => e.dest).concat(got.map(e => e.dest)));
        const parts = [];
        for (const d of dests) {
            const ws = want.filter(e => e.dest === d).length / Math.max(want.length, 1);
            const gs = got.filter(e => e.dest === d).length / Math.max(got.length, 1);
            if (want.length >= 3) worstShare = Math.max(worstShare, Math.abs(ws - gs));
            parts.push(d + ' ' + Math.round(ws * 100) + '%→' + Math.round(gs * 100) + '%');
        }
        lines.push(ty + ' ' + bn + ' 時刻表' + want.length + '本→' + got.length + '本 (' + parts.join(' ') + ')');
    }
}
lines.forEach(l => console.log('  ' + l));
{
    const late = deps.filter(e => e.late !== null).map(e => e.late).sort((a, b) => a - b);
    console.log('  京都発の遅れ (枠の時刻から): 中央 ' + (late[Math.floor(late.length / 2)] || 0).toFixed(1) + '分 / 9割 ' + (late[Math.floor(late.length * 0.9)] || 0).toFixed(1) + '分 / 枠の無い発車 ' + deps.filter(e => e.late === null).length + '本');
}
/* 毎時の表: 京都発 (枠の時刻の時間帯) 時刻表/実際 の 普通・快速・特急、京都着の上り (着いた時間帯) */
{
    const day0Slots = (g.spawner.saganoSlotDays || {})[day0] || [];
    console.log('  時  京都発 普通 / 快速 / 特急 (時刻表→実際)   取り消し枠   京都着の上り 普通/快速/特急');
    let hourBad = 0;
    for (let h = 5; h < 24; h++) {
        const c3 = ty => tt.filter(e => e.h === h && e.type === ty).length + '→' + deps.filter(e => e.h === h && e.type === ty).length;
        for (const ty of ['普通', '快速', '特急'])
            if (Math.abs(tt.filter(e => e.h === h && e.type === ty).length - deps.filter(e => e.h === h && e.type === ty).length) > 1) hourBad++;
        const miss = day0Slots.filter(s => s.missed && Math.floor((s.at / 3600) % 24) === h).map(s => s.type[0]).join('');
        const u = ty => ups.filter(e => e.h === h && e.type === ty).length;
        console.log('  ' + String(h).padStart(2) + '  ' + c3('普通') + ' / ' + c3('快速') + ' / ' + c3('特急') + '   ' + (miss || '-') + '   ' + u('普通') + '/' + u('快速') + '/' + u('特急'));
    }
    console.log('  枠の無い発車: ' + deps.filter(e => e.late === null).map(e => e.h + '時 ' + e.name + ' ' + e.type + ' ' + e.dest + ' ' + e.from).join(' / '));
    const mism = deps.filter(e => e.slotType && e.slotType !== e.type);
    ok('枠の種別のまま京都を出る (快速の枠を普通で出さない)', mism.length === 0, mism.slice(0, 4).map(e => e.name + ' 枠' + e.slotType + '→' + e.type).join(' / '));
    ok('種別ごと毎時の京都発が時刻表と ±1本以内', hourBad === 0, '外れ ' + hourBad + '件');
    const late = deps.filter(e => e.late !== null).map(e => e.late).sort((a, b) => a - b);
    ok('京都発の遅れの中央値が3分未満', (late[Math.floor(late.length / 2)] || 0) < 3);
    const upN = ups.filter(e => e.h >= 6 && e.h < 23).length, dnN = deps.filter(e => e.h >= 6 && e.h < 23).length;
    ok('上り (京都着) が下り (京都発) と同じくらい走る (6〜23時で8割以上)', upN >= dnN * 0.8, '上り ' + upN + ' / 下り ' + dnN);
}
ok('京都発の本数が種別・時間帯ごとに時刻表と合う (差が2割以内)', worstCnt <= 0.2, '最大の差 ' + Math.round(worstCnt * 100) + '%');
ok('京都発の行先の比率が種別・時間帯ごとに時刻表と合う (差が15ポイント以内)', worstShare <= 0.15, '最大の差 ' + Math.round(worstShare * 100) + 'ポイント');
{
    const hours = {};
    deps.forEach(e => { hours[e.h] = (hours[e.h] || 0) + 1; });
    const bad = Object.keys(SAGANO_KYOTO_TT).filter(h => Math.abs((hours[h] || 0) - tt.filter(e => e.h === Number(h)).length) > 1);
    ok('毎時の本数が時刻表と合う (差が1本を超える時間が2つまで)', bad.length <= 2, '外れた時間 ' + bad.map(h => h + '時 ' + (hours[h] || 0) + '/' + tt.filter(e => e.h === Number(h)).length).join(' '));
}

// ------------------------------------------------------------------ 両数・特急の車両
{
    const dist = (ty, pred) => { const m = {}; deps.filter(e => e.type === ty && (!pred || pred(e))).forEach(e => { m[e.cars] = (m[e.cars] || 0) + 1; }); return m; };
    const rush = e => (e.h >= 7 && e.h < 9) || (e.h >= 17 && e.h < 19);
    const rap = dist('快速'), loc = dist('普通'), locRush = dist('普通', rush), exp = dist('特急');
    console.log('  両数 快速 ' + JSON.stringify(rap) + ' / 普通 ' + JSON.stringify(loc) + ' (ラッシュ ' + JSON.stringify(locRush) + ') / 特急 ' + JSON.stringify(exp));
    const n = o => Object.values(o).reduce((a, b) => a + b, 0);
    ok('快速は 4・6・8両 (ほかの両数が無い・2種類以上)', Object.keys(rap).every(c => ['4', '6', '8'].indexOf(c) >= 0) && Object.keys(rap).length >= 2);
    ok('普通はおもに4両 (6割以上)・4/6/8両だけ', (loc[4] || 0) >= n(loc) * 0.6 && Object.keys(loc).every(c => ['4', '6', '8'].indexOf(c) >= 0));
    const expVeh = deps.filter(e => e.type === '特急');
    ok('特急は 289系 4両 (3両の増結で7両)', expVeh.length > 0 && expVeh.every(e => /^289系/.test(e.veh) && (e.cars === 4 || e.cars === 7)),
       [...new Set(expVeh.map(e => e.veh + ' ' + e.cars + '両'))].join(' / '));
}

// ------------------------------------------------------------------ 描画
let err = null;
try { if (g.renderer && g.renderer.draw) g.renderer.draw(); } catch (e) { err = e; }
ok('旅客向けの線路図が描ける', !err, err && err.message);
if (typeof TidRenderer !== 'undefined') {
    let e2 = null, R = null;
    try {
        R = new TidRenderer(g);
        R.applyArea('all'); R.draw();
        R.applyArea('sagano'); R.draw();
    } catch (e) { e2 = e; }
    ok('Super-TID の線路図が描ける (全線・嵯峨野線)', !e2, e2 && (e2.message + ' ' + String(e2.stack).split('\n').slice(1, 3).join(' ')));
    if (R) {
        R.applyArea('all');
        const y = R.trackY;
        ok('Super-TID で嵯峨野線は本線の下・東西線の上', y['Up_Out'] < y['Sagano_Down'] && y['Sagano_Up'] < y['Tozai_Down'],
           'Up_Out ' + Math.round(y['Up_Out']) + ' / 嵯峨野 ' + Math.round(y['Sagano_Down']) + '〜' + Math.round(y['Sagano_Up']) + ' / 東西 ' + Math.round(y['Tozai_Down']));
        ok('Super-TID で嵯峨野線は京都から右へ伸びる', tidStationX(STATION_MAP['園部']) > tidStationX(STATION_MAP['京都']));
    }
} else console.log('  (Super-TID は --tid を付けたときだけ確かめる)');
console.log(fail ? '\n不合格 ' + fail + '件' : '\nすべて合格');
