/* 2026-12 に足した線区の車両所 (森ノ宮・日根野・奈良支所 (平城山)) と編成を確かめる。
     ・奈良支所 (平城山) は学研都市線の 207系・321系 (AKASHI) も受け持ち、木津との間を大和路線で回送する
     ・編成表 (docs/data/fleet-new.md) の本数が在庫にそろっている
     ・新線の編成はその車両所の留置場にだけ置かれ、本線の留置場には居ない (逆も)
     ・各車両所から、線区の列車に決まった形式の編成が取れる
     ・本線・既存の分岐線の列車の条件に、新線の車両所が入らない / 新線の列車の条件に本線の車両所が入らない
     ・はるか・くろしおの特急形
     ・しばらく走らせて、本線の線路に新線の編成が、新線の線路に本線の編成が乗っていない
   使い方: node tools/harness.js tools/check_fleet_new.js
*/
'use strict';

__boot();

let failures = 0;
function ok(label, cond, detail) {
    console.log((cond ? '  OK   ' : '  NG   ') + label + (detail ? (cond ? '  (' : '  -> ') + detail : ''));
    if (!cond) failures++;
}
function head(s) { console.log('\n=== ' + s + ' ==='); }

const NEW_G = ['MORINOMIYA', 'HINENO', 'NARA'];
const HOME = { MORINOMIYA: '森ノ宮', HINENO: '日根野', NARA: '平城山' };
const ALSO = { '平城山': ['AKASHI'] };   // その留置場にほかに居てよい車両所 (奈良支所の学研都市線の編成)
const fleet = game.fleet;

head('編成の本数 (docs/data/fleet-new.md)');
const want = { MORINOMIYA: [22, 176], HINENO: [81, 346], NARA: [82, 420] };
for (const g of NEW_G) {
    const vs = EXCEL_VEHICLES.filter(v => v.g === g);
    const cars = vs.reduce((s, v) => s + v.c, 0);
    ok(`${g} ${vs.length}本 ${cars}両`, vs.length === want[g][0] && cars === want[g][1], `期待 ${want[g][0]}本 ${want[g][1]}両`);
}
const ids = {};
EXCEL_VEHICLES.forEach(v => { const k = v.g + ':' + v.i; ids[k] = (ids[k] || 0) + 1; });
const dup = Object.keys(ids).filter(k => ids[k] > 1);
ok('同じ車両所に同じ編成番号が無い', dup.length === 0, dup.join(','));

head('留置場への配置');
for (const g of NEW_G) {
    const home = HOME[g];
    ok(`${home} が DEPOTS・FLEET_BASES・構内図にある`, !!DEPOTS[home] && FLEET_BASES.some(b => b.name === home) && DepotYard.has(home));
    const inHome = (fleet.pools[home] || []).filter(v => v.group === g).length;
    const all = fleet.all.filter(v => v.group === g).length;
    ok(`${g} の編成がすべて ${home} に居る`, inHome === all, `${inHome}/${all}`);
    const others = (fleet.pools[home] || []).filter(v => v.group !== g && (ALSO[home] || []).indexOf(v.group) < 0).map(v => v.fullId);
    ok(`${home} にほかの車両所の編成が居ない`, others.length === 0, others.slice(0, 5).join(','));
}
const stray = [];
for (const k in fleet.pools) {
    if (Object.values(HOME).indexOf(k) >= 0) continue;
    fleet.pools[k].forEach(v => { if (NEW_G.indexOf(v.group) >= 0) stray.push(k + ':' + v.fullId); });
}
ok('本線・既存線区の留置場に新線の編成が居ない', stray.length === 0, stray.slice(0, 5).join(','));
ok('草津に京都支所の編成 (草津線) が居る', (fleet.pools['草津'] || []).some(v => v.group === 'KYOTO'),
   (fleet.pools['草津'] || []).filter(v => v.group === 'KYOTO').length + '本');

head('各車両所から列車の編成を取る (assign / noBorrow)');
function take(st, type, tid, dest, label, check, opts) {
    const vs = fleet.assign(st, type, tid, dest, '', opts || { noBorrow: true });
    const desc = vs ? vs.map(v => v.fullId + ':' + v.type + ':' + v.cars).join('+') : '割当なし';
    ok(label, !!vs && check(vs), desc);
    if (vs) fleet.release(st, vs.slice());
}
const cars = (vs) => vs.reduce((s, v) => s + v.cars, 0);
take('森ノ宮', '普通', 'LoopE_Up', '天王寺', '森ノ宮 → 環状線の普通に 323系 8両',
     vs => vs.every(v => v.group === 'MORINOMIYA' && /323系/.test(v.type)) && cars(vs) === 8);
take('森ノ宮', '普通', 'LoopE_Down', 'ユニバーサルシティ', '森ノ宮 → ゆめ咲線直通に 323系',
     vs => vs.every(v => v.group === 'MORINOMIYA'));
take('日根野', '快速', 'Hanwa_Down', '天王寺', '日根野 → 阪和線の快速に 225系/223系 8両以上',
     vs => vs.every(v => v.group === 'HINENO') && cars(vs) >= 8);
take('日根野', '普通', 'Kanku_Up', '関西空港', '日根野 → 関西空港線の普通に 日根野の 225系/223系',
     vs => vs.every(v => v.group === 'HINENO' && /22[35]系/.test(v.type)));
take('日根野', '普通', 'Hagoromo_Up', '東羽衣', '日根野 → 羽衣線に 日根野の編成',
     vs => vs.every(v => v.group === 'HINENO'));
take('平城山', '快速', 'Yamatoji_Down', 'JR難波', '平城山 (奈良支所) → 大和路線の快速に 221系 6両以上',
     vs => vs.every(v => v.group === 'NARA' && /221系/.test(v.type)) && cars(vs) >= 6);
take('平城山', '普通', 'Nara_Up', '京都', '平城山 (奈良支所) → 奈良線の普通に 奈良の 221系/205系',
     vs => vs.every(v => v.group === 'NARA'));
take('平城山', '快速', 'Higashi_Down', '新大阪', '平城山 (奈良支所) → おおさか東線の快速に 奈良の 221系',
     vs => vs.every(v => v.group === 'NARA' && /221系/.test(v.type)));
take('平城山', '快速', 'Tozai_Down', '新三田', '平城山 (奈良支所) → 学研都市線の快速 (木津から) に 207系/321系 7両',
     vs => vs.every(v => v.group === 'AKASHI') && cars(vs) === 7);
ok('奈良支所 (平城山) に学研都市線の編成 (AKASHI) が居る', (fleet.pools['平城山'] || []).some(v => v.group === 'AKASHI'),
   (fleet.pools['平城山'] || []).filter(v => v.group === 'AKASHI').length + '本');
ok('旧 "木津"・"奈良" の留置場が無い', !DEPOTS['木津'] && !DEPOTS['奈良'] && !fleet.pools['木津'] && !fleet.pools['奈良']);
take('草津', '普通', 'Kusatsu_Up', '柘植', '草津 → 草津線の普通に 京都支所の 221系/223系',
     vs => vs.every(v => v.group === 'KYOTO'));
take('天王寺', '快速', 'LoopE_Down', '関西空港', '天王寺 (環状線の線路) の関空快速は日根野から借りる (noBorrow なし)',
     vs => vs.every(v => v.group === 'HINENO'), {});
take('京橋', '快速', 'LoopE_Down', '奈良', '京橋 (環状線の線路) の大和路快速は奈良から借りる (noBorrow なし)',
     vs => vs.every(v => v.group === 'NARA'), {});
const nb = fleet.assign('天王寺', '普通', 'Hanwa_Up', '和歌山', '', { noBorrow: true });
ok('留置場の無い駅 (天王寺) で noBorrow なら取れない (送り込み回送が要る)', !nb, nb ? nb.map(v => v.fullId).join('+') : '');
if (nb) fleet.release('天王寺', nb.slice());

head('運用の条件 (profileFor) が車両所をまたがない');
const OLD = [
    ['姫路', '新快速', 'Up_Out', '京都'], ['大阪', '快速', 'Up_In', '京都'], ['西明石', '普通', 'Up_In', '京都'],
    ['京橋', '普通', 'Tozai_Up', '奈良'], ['京橋', '普通', 'Tozai_Up', '木津'], ['放出', '普通', 'Tozai_Down', '尼崎'],
    ['新三田', '快速', 'Fukuchi_Up', '大阪'], ['京都', '普通', 'Sagano_Down', '園部'], ['京都', '普通', 'Kosei_Up', '近江今津'],
    ['向日町操', '回送', 'Down_Out', '大阪'], ['米原', '普通', 'Down_Out', '敦賀'], ['草津', '普通', 'Down_In', '京都']
];
for (const [s, t, tid, d] of OLD) {
    const p = fleet.profileFor(s, t, tid, d, '');
    ok(`${s} ${t} ${tid} → ${d} (${p.ruleId}) に新線の車両所が入らない`, !p.groups.some(g => NEW_G.indexOf(g) >= 0), p.groups.join(','));
}
const NEWP = [
    ['大阪', '普通', 'LoopE_Up', '天王寺', ['MORINOMIYA']], ['天王寺', '快速', 'Hanwa_Up', '和歌山', ['HINENO']],
    ['天王寺', '快速', 'Yamatoji_Up', '奈良', ['NARA']], ['新大阪', '普通', 'Higashi_Down', '久宝寺', ['NARA']],
    ['京都', '普通', 'Nara_Down', '奈良', ['NARA']], ['日根野', '回送', 'Hanwa_Down', '天王寺', ['HINENO', 'WORK']],
    ['草津', '普通', 'Kusatsu_Up', '貴生川', ['KYOTO']], ['大阪', '快速', 'LoopE_Up', '関西空港', ['HINENO']]
];
for (const [s, t, tid, d, g] of NEWP) {
    const p = fleet.profileFor(s, t, tid, d, '');
    ok(`${s} ${t} ${tid} → ${d} は ${g.join('/')} (${p.ruleId})`, p.ruleId === 'new-line' && p.groups.join() === g.join(), p.groups.join(','));
}

head('特急形 (はるか・くろしお)');
const kr = ServiceRules.takeExpress('kuroshio', 'くろしお1号', '天王寺');
ok('くろしおに 287系/289系/283系 が充当される', !!kr && kr.every(v => /^28[379]系$/.test(v.type) && v.group === 'HINENO'),
   kr ? kr.map(v => v.fullId + ':' + v.type).join('+') : '割当なし');
if (kr) kr.forEach(v => ServiceRules.giveBack(v, '天王寺'));
ok('くろしおの在庫 13本 + 増結 9本', ServiceRules.expressPool.pools.kuroshio.length === 13 && ServiceRules.expressPool.addons.kuroshio.length === 9);
ok('はるかの増結 (271系 6本・281系 3両 3本)', ServiceRules.expressPool.addons.haruka.length === 9 &&
   ServiceRules.expressPool.addons.haruka.filter(v => v.type === '271系').length === 6);
ok('日根野の構内に特急形が居る', depotExtraStock('日根野').some(v => v.expressKey === 'kuroshio'),
   depotExtraStock('日根野').length + '本');

head('しばらく走らせて、線路と編成の車両所が合っているか');
const bad = [];
const HOURS = 3;
__run(HOURS * 3600, (g) => {
    for (const t of g.trains) {
        if (!t.vehicles || !t.vehicles.length || t.state === 'in_depot') continue;
        const onNew = !!newLineKeyOfTrack(t.trackId);
        for (const v of t.vehicles) {
            if (!v || v.expressKey || v.freightKey || v.workKey || v.workStock || v.group === 'WORK') continue;
            const isNew = NEW_G.indexOf(v.group) >= 0;
            if (!onNew && isNew) bad.push(`${t.trainNo || t.id} ${t.trackId} に ${v.fullId}`);
            // 学研都市線の編成が奈良支所 (平城山) と木津のあいだを大和路線で回送するのはよい
            const kizuRun = v.group === 'AKASHI' && /^Yamatoji_/.test(t.trackId) && t.type === '回送';
            if (onNew && !isNew && !kizuRun && !(v.group === 'KYOTO' && /^Kusatsu_/.test(t.trackId))) bad.push(`${t.trainNo || t.id} ${t.trackId} に ${v.fullId}`);
        }
    }
});
const uniq = Array.from(new Set(bad));
ok(`${HOURS}時間のあいだ、本線の線路に新線の編成・新線の線路に本線の編成が乗らない`, uniq.length === 0, uniq.slice(0, 6).join(' / '));

head('奈良支所 (平城山) と学研都市線の出入区 (木津)');
{
    // 出区: 平城山 → 大和路線 → 木津 で学研都市線の列車に変わる
    const ops = game.ops;
    const out0 = ops.stats.depotOut;
    game.currentTime = Math.floor(game.currentTime / 86400) * 86400 + 5.5 * 3600;
    const okOut = ops.dispatchFromDepot('平城山', { dir: -1, via: '木津', as: '快速', dest: '新三田', track: 'Tozai_Down', line: 'tozai' });
    const dh = game.trains.find(t => t.serviceChange && t.serviceChange.at === '木津' && t.startName === '平城山');
    ok('奈良支所から木津への送り込みの回送が出る', !!dh, dh ? dh.trainNo + ' ' + dh.trackId + ' → ' + dh.dest : '出ない');
    let became = null, kizuEnd = null, inDepot = null, tracks = [];
    if (dh) {
        if (dh.state === 'in_depot') dh.timer = 1;
        for (let k = 0; k < 7200 / CONFIG.TICK_SEC && !became; k++) {
            game.update();
            if (tracks[tracks.length - 1] !== dh.trackId) tracks.push(dh.trackId);
            if (dh.type === '快速' && /^Tozai_/.test(dh.trackId)) became = dh;
            if (game.trains.indexOf(dh) < 0) break;
        }
    }
    const blk = dh && game.trackMgr.blocks[dh.trackId] && game.trackMgr.blocks[dh.trackId][dh.currBlockIndex];
    ok('木津で学研都市線の快速 (Tozai_Down) に変わる', !!became, tracks.join('→') + (dh ? ' ' + dh.state + ' ' + dh.type + ' @' + (blk ? blockStationName(blk) + '/' + blk.index : '?') : ''));
    // 木津始発の学研都市線の列車は、奈良支所 (平城山) からの送り込み回送で出す (瞬間移動しない)
    {
        const before = new Set(game.trains);
        game.addTrain({ type: '普通', dir: -1, trackId: 'Tozai_Down', startName: '木津', dest: '京橋', name: null });
        const nt = game.trains.filter(t => !before.has(t));
        const sendIn = nt.find(t => t.startName === '平城山' && t.serviceChange && t.serviceChange.at === '木津');
        ok('木津始発の学研都市線の列車は平城山からの送り込み回送になる', !!sendIn,
           nt.map(t => `${t.trainNo} ${t.type} ${t.startName}→${t.dest} ${t.trackId}`).join(' / ') || '列車なし');
        let became2 = false, tr2 = [];
        if (sendIn) {
            if (sendIn.state === 'in_depot') sendIn.timer = 1;
            for (let k = 0; k < 7200 / CONFIG.TICK_SEC && !became2; k++) {
                game.update();
                if (tr2[tr2.length - 1] !== sendIn.trackId) tr2.push(sendIn.trackId);
                if (sendIn.type === '普通' && /^Tozai_Down/.test(sendIn.trackId) && sendIn.dest === '京橋') became2 = true;
                if (game.trains.indexOf(sendIn) < 0) break;
            }
            ok('送り込みの回送が木津で学研都市線の普通 京橋行きに変わる', became2,
               tr2.join('→') + ' ' + sendIn.type + ' ' + sendIn.dest + ' ' + (sendIn.vehicles || []).map(v => v.fullId).join('+'));
        }
    }
    // 入区: 木津止まりの学研都市線の列車は平城山へ回送する
    game.currentTime = Math.floor(game.currentTime / 86400) * 86400 + 23.6 * 3600;
    const vs = fleet.assign('祝園', '普通', 'Tozai_Up', '木津', 'x', {});
    const vsKeep = vs ? vs.slice() : [];
    let t = null;
    for (const st of ['西木津', '祝園', '下狛', 'JR三山木']) {
        if (!vs) break;
        t = new Train({ type: '普通', dir: 1, trackId: 'Tozai_Up', startName: st, dest: '木津', name: '検証入区', vehicles: vs, nextAction: 'depot' }, game);
        if (t.state !== 'finished' && t.currBlockIndex >= 0) break;
    }
    if (t && t.state !== 'finished') {
        game.trains.push(t);
        t.retiredByBudget = true;      // 折り返さずに運用を終える列車として (終電のあとと同じ)
        const tr = [];
        for (let k = 0; k < 7200 / CONFIG.TICK_SEC; k++) {
            game.update();
            if (tr[tr.length - 1] !== t.trackId + ':' + t.dest) tr.push(t.trackId + ':' + t.dest);
            if (t.dest === '木津' && t.retiredByBudget === false) t.retiredByBudget = true;
            if (t.dest === '平城山' && /^Yamatoji_/.test(t.trackId)) kizuEnd = true;
            if (t.state === 'in_depot' || game.trains.indexOf(t) < 0) { inDepot = t.state === 'in_depot' || (fleet.pools['平城山'] || []).some(v => vsKeep.indexOf(v) >= 0); break; }
        }
        ok('木津止まりの学研都市線の列車が平城山へ回送される', !!kizuEnd, tr.join(' → '));
        ok('平城山 (奈良支所) に入る', !!inDepot, t.state);
    } else ok('木津止まりの試しの列車を置けた', false, t ? t.state : '編成なし');
}

console.log('\n' + (failures === 0 ? '>>> すべて合格' : '>>> ' + failures + ' 件 不合格'));
