/* 嵯峨野線 (山陰本線 京都〜園部) の確認。
   使い方: node tools/harness.js --seed=20260922 --tid tools/check_sagano.js
   ・線区があり、駅が京都から園部へ順に並ぶ (Super-TID では京都の下・河内磐船の上)
   ・列車が京都〜園部を行き来し、嵯峨野線の中で瞬間移動・立ち往生しない
   ・本線⇔嵯峨野線は京都の梅小路方の渡り線 (31番) だけで、回送・工臨だけが通る
   ・園部の電留線が描け、出区・入区がある
   ・両方の画面 (旅客向け・Super-TID) が描ける */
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
ok('京都の嵯峨野線ホームは 31〜33番 (本線の番線とは別)', [0, 1, 2].map(l => platformLabelOf('京都', 'Sagano_Up', l)).sort().join(',') === '31,32,33');
const kb = up.find(b => b.stationIdx === STATION_MAP['京都']), kd = dn.find(b => b.stationIdx === STATION_MAP['京都']);
const km = tm.blocks['Up_Out'].find(b => b.stationIdx === STATION_MAP['京都']);
ok('京都の嵯峨野線ホームは上下で共有・本線とは別', kb.lanes === kd.lanes && kb.lanes !== km.lanes && kb.lanes.length === 3);
ok('園部より先・京都より先に嵯峨野線の線路は無い', up[STATION_MAP['園部'] * UNITS_PER_STATION - 1].x === -1000 && up[STATION_MAP['京都'] * UNITS_PER_STATION + 1].x === -1000);
ok('折り返せる駅 (嵯峨嵐山・亀岡は京都方から、園部は両方)', canReverseAtDir('嵯峨嵐山', -1) && canReverseAtDir('亀岡', -1) && canReverseAtDir('園部', 1) && !canReverseAt('二条'));
ok('園部の電留線がある', !!DEPOTS['園部'] && !!DEPOT_LAYOUTS['園部'] && DEPOT_LAYOUTS['園部'].tracks.length >= 5);

// ------------------------------------------------------------------ 1日走らせる
const LINK = STATION_MAP['京都'] * UNITS_PER_STATION - 1;
const prev = new Map();
const stat = { runs: 0, reachSonobe: 0, reachKyoto: 0, warp: [], linkUse: [], badLink: [], stuck: [], types: {}, depotOut: 0, depotIn: 0, kourin: 0 };
const seenDest = new Set();
__run(24 * 3600, (gg) => {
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
                const who = t.type === '回送' || t.type === '臨時';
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
ok('本線⇔嵯峨野線は京都の梅小路方の渡り線だけ・回送か工臨だけ', stat.badLink.length === 0, stat.badLink.slice(0, 5).join(' / '));
ok('京都の渡り線を回送・工臨が使った', stat.linkUse.length >= 2, stat.linkUse.length + '回 ' + stat.linkUse.slice(0, 4).join(' / '));
ok('園部の電留線から出区・入区がある', stat.depotOut > 0 && stat.depotIn > 0, '出区 ' + stat.depotOut + ' / 入区 ' + stat.depotIn);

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
