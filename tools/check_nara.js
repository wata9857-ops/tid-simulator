/* 奈良線 (京都〜木津) とみやこ路快速 (京都〜奈良) の確認。js/38q-nara.js
   使い方: node tools/harness.js --seed=20260922 tools/check_nara.js
   ・駅が木津[76]〜京都[94] に並び、京都 (奈良線) は 8〜10番の頭端式 (本線の京都とはつながない)
   ・木津は大和路線と 2〜4番を共有、学研都市線の木津 (1番) はそのまま
   ・宇治 2面4線・城陽の引上線・単線区間 (城陽〜山城多賀・玉水〜木津)
   ・1日走らせて: 京都発・奈良発が時刻表の枠どおりに出る (時間ごとの本数・種別・行先)、遅れ、
     単線区間で向かい合わない、停車駅 (みやこ路快速・区間快速)、奈良まで直通する、城陽・宇治で折り返す、
     長く動けない列車が居ない
   奈良支所の編成 (編成の担当) がまだ無いときは、京都支所の 221系を借りて走らせる (__NARA_BORROW_STOCK) */
'use strict';
globalThis.__NARA_BORROW_STOCK = true;
__boot();
const g = game, tm = g.trackMgr, U = UNITS_PER_STATION;
let fail = 0;
const ok = (label, cond, detail) => { console.log((cond ? '  OK   ' : '  NG   ') + label + (detail ? '  (' + detail + ')' : '')); if (!cond) fail++; };
const head = (s) => console.log('\n=== ' + s + ' ===');

head('線路と番線');
const ORDER = ['木津', '上狛', '棚倉', '玉水', '山城多賀', '山城青谷', '長池', '城陽', '新田', 'JR小倉', '宇治', '黄檗', '木幡',
               '六地蔵', '桃山', 'JR藤森', '稲荷', '東福寺', '京都'];
const up = tm.blocks['Nara_Up'], dn = tm.blocks['Nara_Down'];
const seq = up.filter(b => b.x !== -1000 && isRealStationBlock(b)).sort((a, b) => a.index - b.index).map(blockStationName);
ok('駅が木津から京都へ順に並ぶ', JSON.stringify(seq) === JSON.stringify(ORDER), seq.join('・'));
const kb = up[94 * U], kd = dn[94 * U];
ok('京都 (奈良線) は 8・9・10番を上下で共有', kb.lanes === kd.lanes && kb.lanes.length === 3 &&
   [0, 1, 2].map(l => platformLabelOf('京都', 'Nara_Up', l)).join(',') === '8,9,10');
ok('京都 (奈良線) は本線の京都とレーンを共有しない', kb.lanes !== tm.blocks['Up_Out'][64 * U].lanes &&
   !LINE_JUNCTIONS.some(j => j.at === 94));
ok('京都 (奈良線) より先に線路は無い', !up[94 * U + 1] || up[94 * U + 1].x === -1000);
const kz = ['Nara_Up', 'Nara_Down', 'Yamatoji_Up', 'Yamatoji_Down', 'Tozai_Up', 'Tozai_Down'].map(id => (tm.blocks[id] || []).find(b => b.x !== -1000 && blockStationName(b) === '木津')).filter(Boolean);
ok('木津は学研都市線・大和路線・奈良線の1つの駅 (同じレーンを共有)', kz.length >= 5 && kz.every(b => b.lanes === kz[0].lanes),
   kz.length + '線路 / ' + kz[0].lanes.map((x, l) => platformLabelOf('木津', 'Nara_Up', l)).join(','));
ok('木津: 奈良線の京都行きは 2番、奈良行きは 3・4番に入る', JSON.stringify(STATION_ROUTES['木津'].arrive['Nara_Up']) === '["2"]' &&
   STATION_ROUTES['木津'].arrive['Nara_Down'].indexOf('3') >= 0);
ok('宇治は2面4線 (上り 1・2番 / 下り 3・4番)', up[86 * U].lanes.length === 2 && dn[86 * U].lanes.length === 2 &&
   [0, 1].map(l => platformLabelOf('宇治', 'Nara_Up', l)).sort().join(',') === '1,2' &&
   [0, 1].map(l => platformLabelOf('宇治', 'Nara_Down', l)).sort().join(',') === '3,4');
ok('城陽に木津方の引上線', !!SIDINGS['城陽'] && !!tm.blocks['Sid_Joyo'] && tm.blocks['Sid_Joyo'][SIDINGS['城陽'].pos].x !== -1000);
ok('折り返せる駅 (京都・城陽は両方、宇治は京都から来た列車だけ、六地蔵は不可)',
   canReverseAt('京都') && canReverseAtDir('城陽', -1) && canReverseAtDir('宇治', -1) && !canReverseAtDir('宇治', 1) && !canReverseAt('六地蔵'));
const units = SINGLE_TRACK_UNITS.filter(u => u.up === 'Nara_Up');
ok('単線区間 6つ (城陽〜長池〜山城青谷〜山城多賀・玉水〜棚倉〜上狛〜木津)', units.length === 6, units.map(u => u.lo + '〜' + u.hi).join(' '));
ok('城陽〜新田・山城多賀〜玉水は複線', !singleUnitAt('Nara_Up', 84 * U - 1) && !singleUnitAt('Nara_Up', 80 * U - 1) && !!singleUnitAt('Nara_Up', 82 * U + 1));

// ------------------------------------------------------------------ 1日走らせる
head('1日の運転');
const sp = g.spawner;
const day0 = Math.floor(g.currentTime / 86400);
const stops = {};               // 種類 → 駅 → 停まった回数
const passes = {};              // 種類 → 駅 → 通過した回数
const prevAt = new Map();       // 列車 → { name, stopped }
const facing = [];              // 単線区間で向かい合った
const stuck = new Map();
const kyotoLanes = {};
const reachNara = new Set(), reachKyoto = new Set();
let sidingUse = 0;
const note = (map, k, n) => { (map[k] = map[k] || {}); map[k][n] = (map[k][n] || 0) + 1; };
__run(24 * 3600, (gg) => {
    for (const t of gg.trains) {
        if (t.state === 'finished' || !t.naraTrain) continue;
        const b = tm.blocks[t.trackId] && tm.blocks[t.trackId][t.currBlockIndex];
        if (t.trackId === 'Sid_Joyo') { if (!t.__sid) { t.__sid = true; sidingUse++; } }
        else t.__sid = false;
        const n = b && isRealStationBlock(b) ? blockStationName(b) : null;
        const p = prevAt.get(t);
        if (p && p.name && p.name !== n && t.type !== '回送' && t.type !== '留置' && p.no === t.trainNo) {
            const k = t.type === '普通' ? '普通' : (t.naraKind || '快速');
            note(p.stopped ? stops : passes, k, p.name);
        }
        if (n) {
            const st = (p && p.name === n && p.no === t.trainNo) ? p : { name: n, stopped: false, no: t.trainNo };
            if (t.state !== 'running') st.stopped = true;
            prevAt.set(t, st);
            if (n === '奈良' && t.trackId === 'Yamatoji_Down') reachNara.add(t.trainNo);
            if (n === '京都' && t.trackId === 'Nara_Up') reachKyoto.add(t.trainNo);
            if (n === '京都' && isNaraTrack(t.trackId)) { const lb = platformLabelOf('京都', t.trackId, t.lane); kyotoLanes[lb] = (kyotoLanes[lb] || 0) + 1; }
        } else prevAt.set(t, { name: null });
        // 動けない時間 (走っていて止まっている)
        if (t.stuckTime > 0) stuck.set(t, Math.max(stuck.get(t) || 0, t.stuckTime));
    }
    // 単線区間に向かい合った列車が居ないか
    for (const u of units) {
        const r = singleUnitBlockRange(u);
        const dirs = new Set();
        for (let i = r[0]; i <= r[1]; i++) for (const o of tm.blocks[u.up][i].lanes) if (o) dirs.add(o.dir);
        if (dirs.size > 1 && facing.length < 5) facing.push(u.id + ' ' + tidLikeClock(gg.currentTime));
    }
});
const S = sp.naraStats || {};
console.log('  統計 ' + JSON.stringify(S));
const H = (s) => Math.floor(((s.at / 3600) % 24));
for (const from of ['京都', '奈良']) {
    const list = sp.naraSlotsOf(from, day0);
    const gone = list.filter(s => s.departedAt);
    const late = gone.map(s => (s.departedAt - s.at) / 60).sort((a, b) => a - b);
    const med = late.length ? late[Math.floor(late.length / 2)] : 99;
    console.log('  ' + from + '発 時刻表 ' + list.length + '本 / 出た ' + gone.length + '本 / 取り消し ' + list.filter(s => s.missed).length +
                '本 / 遅れ 中央値 ' + med.toFixed(1) + '分 最大 ' + (late.length ? late[late.length - 1].toFixed(1) : '-') + '分');
    const byH = {};
    list.forEach(s => { const h = H(s); byH[h] = byH[h] || [0, 0]; byH[h][0]++; if (s.departedAt) byH[h][1]++; });
    console.log('    時: ' + Object.keys(byH).map(h => h + '時 ' + byH[h][1] + '/' + byH[h][0]).join('  '));
    ok(from + '発の9割以上が時刻表の枠どおりに出る', gone.length >= list.length * 0.9, gone.length + '/' + list.length);
    ok(from + '発の遅れの中央値が3分以内', med <= 3, med.toFixed(1) + '分');
    const miss = list.filter(s => !s.departedAt).map(s => tidLikeClock(s.at) + s.kind + s.dest);
    if (miss.length) console.log('    出なかった枠: ' + miss.slice(0, 20).join(' '));
}
head('停車駅');
const st = (k, n) => (stops[k] && stops[k][n]) || 0, ps = (k, n) => (passes[k] && passes[k][n]) || 0;
console.log('  停車 ' + JSON.stringify(stops));
console.log('  通過 ' + JSON.stringify(passes));
ok('みやこ路快速は 桃山・JR藤森・木幡・黄檗・長池・平城山 を通過し、稲荷・JR小倉・新田・城陽・玉水・木津に停まる',
   ['桃山', 'JR藤森', '木幡', '黄檗', '長池', '平城山'].every(n => st('みやこ路快速', n) === 0 && ps('みやこ路快速', n) > 0) &&
   ['稲荷', 'JR小倉', '新田', '城陽', '玉水', '木津', '宇治'].every(n => st('みやこ路快速', n) > 0));
ok('区間快速は 宇治より京都方の 桃山などを通過、宇治から先 (長池・平城山) は停まる',
   ['桃山', 'JR藤森', '木幡', '黄檗'].every(n => st('区間快速', n) === 0) && ['長池', '棚倉', '平城山'].every(n => st('区間快速', n) > 0));
ok('普通は各駅に停まる (通過が無い)', !passes['普通'] || Object.keys(passes['普通']).filter(n => !/通過/.test(n)).length === 0,
   JSON.stringify(passes['普通'] || {}));

head('直通・折り返し・番線');
ok('京都発の列車が木津から大和路線を通って奈良に着く', reachNara.size >= 40, reachNara.size + '本');
ok('奈良発の列車が京都に着く', reachKyoto.size >= 60, reachKyoto.size + '本');
ok('城陽で折り返す列車が引上線を使う', sidingUse >= 15 && (S.shortTurn || {})['城陽'] >= 15, '引上線 ' + sidingUse + ' / 折り返し ' + JSON.stringify(S.shortTurn));
ok('宇治で折り返す列車がある', ((S.shortTurn || {})['宇治'] || 0) >= 3, JSON.stringify(S.shortTurn));
ok('京都 (奈良線) の番線は 8〜10番だけ', Object.keys(kyotoLanes).every(l => ['8', '9', '10'].indexOf(l) >= 0), JSON.stringify(kyotoLanes));
ok('単線区間で向かい合わない', facing.length === 0, facing.join(' / '));
const long = [...stuck.entries()].filter(([t, s]) => s > 1200).map(([t, s]) => t.trainNo + ' ' + Math.round(s / 60) + '分');
ok('奈良線の列車が 20分以上動けないことが無い', long.length === 0, long.slice(0, 8).join(' / '));

console.log('\n' + (fail ? '>>> ' + fail + ' 件 不合格' : '>>> すべて合格'));
