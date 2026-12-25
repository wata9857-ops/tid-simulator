/* 大和路線 (js/38p-yamatoji.js) の検査。
     ・番線の表 (平野・久宝寺・柏原・王寺・奈良・JR難波) がブロックのレーン数と合っている
     ・1日走らせて、天王寺の発車 (王寺・奈良方面 / JR難波方面)・奈良の発車の本数が時刻表に近い
     ・大和路快速・区間快速が環状線を回って大和路線へ入る (新今宮・西九条・大阪・京橋を通る)
     ・加茂行きが木津で線路図の外へ出て、木津から戻る
     ・大和路線の上で長く動けない列車が無い
   使い方: node tools/harness.js --seed=20260922 tools/check_yamatoji.js
   (奈良支所の編成がまだ無いときは --borrow を付けると京都支所の編成を借りて走らせる) */
'use strict';

if (__argv.indexOf('--borrow') >= 0) { globalThis.__YJ_BORROW_FROM = '京都'; globalThis.__NOFIX = true; }
__boot();
if (__argv.indexOf('--calm') >= 0) { CONFIG.majorIncidentChance = 0; game.recovery.majorAt = Infinity; game.incidents.nextAt = Infinity; game.nextMinorTroubleTime = Infinity; game.incidents.trigger = () => null; game.incidents.triggerArea = () => null; }   // 輸送障害の無い日で比べる

let failures = 0;
function ok(label, cond, detail) {
    console.log((cond ? '  OK   ' : '  NG   ') + label + (detail ? (cond ? '  (' : '  -> ') + detail : ''));
    if (!cond) failures++;
}
function head(s) { console.log('\n=== ' + s + ' ==='); }
const tm = game.trackMgr, U = UNITS_PER_STATION;

head('番線');
const WANT = { 'JR難波': ['1', '2', '3', '4'], '平野': ['3', '2', '下通', '1'], '久宝寺': ['1', '2', '4', '3'],
               '柏原': ['4', '3', '下通', '2'], '王寺': ['1', '2', '3', '4', '5'], '奈良': ['5', '4', '3', '2', '1'] };
for (const st in WANT) {
    const idx = lineStationIdx('yamatoji', st);
    const bu = tm.blocks.Yamatoji_Up[idx * U], bd = tm.blocks.Yamatoji_Down[idx * U];
    const labs = [];
    for (let l = 0; l < bu.lanes.length; l++) labs.push(platformLabelOf(st, 'Yamatoji_Up', l));
    if (bd.lanes !== bu.lanes) for (let l = 0; l < bd.lanes.length; l++) labs.push(platformLabelOf(st, 'Yamatoji_Down', l));
    const same = WANT[st].slice().sort().join(',') === labs.slice().sort().join(',');
    ok(st + ' の番線', same, labs.join(','));
}
/* 久宝寺: 天王寺方・新加美方から来た列車 (dir 1) は 2番 → 八尾方の引上線 (3番の延長) → 3番 で折り返す (939・953、docs/research/yamatoji.md)。
   八尾方から来た列車 (dir -1) は八尾方ののどの渡り線で折り返す (STATION_REVERSE_SIDE)。
   ★以前は「dir -1 だけ」を見ていたが、八尾方の引上線 (SIDINGS["久宝寺"]、dbd4a9d) を足したあとは dir 1 も折り返せるのが正しい */
const kyuSd = SIDINGS['久宝寺'], kyuIdx = lineStationIdx('yamatoji', '久宝寺');
ok('久宝寺は上下とも折り返せる (天王寺方からは八尾方の引上線)', canReverseAtDir('久宝寺', -1) && canReverseAtDir('久宝寺', 1));
ok('久宝寺の引上線は八尾方にあり、おおさか東線の 2番から入って 3番へ戻る',
   !!kyuSd && kyuSd.pos > kyuIdx * U && kyuSd.from.join() === 'Higashi_Up' && (kyuSd.labels || []).join() === '2' && (kyuSd.returnLabels || []).join() === '3');
ok('柏原は天王寺方から来た上りだけ折り返せる', canReverseAtDir('柏原', 1) && !canReverseAtDir('柏原', -1));
ok('王寺・奈良・JR難波で折り返せる', ['王寺', '奈良', 'JR難波'].every(n => canReverseAt(n)));

head('時刻表の枠');
const slots = game.spawner.yjSlotsOf(Math.floor(game.currentTime / 86400));
const cnt = (f) => slots.filter(f).length;
console.log('  上り JR難波始発 ' + cnt(s => s.origin === 'JR難波') + ' / 天王寺 (環状線) 始発 ' + cnt(s => s.origin === '天王寺' && s.dir === 1) +
            ' / 奈良始発の加茂行き ' + cnt(s => s.origin === '奈良' && s.dir === 1));
console.log('  下り 奈良始発 ' + cnt(s => s.origin === '奈良' && s.dir === -1) + ' / 王寺始発 ' + cnt(s => s.origin === '王寺'));
ok('天王寺 王寺・奈良方面の表 (らくラクやまとを除く) がすべて枠になっている', cnt(s => s.dir === 1 && s.refName === '天王寺') === yjParseTT(YJ_TT_TENNOJI_UP).filter(e => e.kind !== 'raku').length);

head('1日 (4:00〜24:30)');
const dep = { up: {}, namba: {}, naraDn: {} };   // [時] → { kind: n }
const loopSeen = {};       // 列車番号 → 通った駅
const kamoOut = [], kamoBack = [];
const lastPos = new Map();
let stuck = [];
const start = game.currentTime;
const seenStop = new Map();
function addDep(tbl, t, kind) { const h = Math.floor((game.currentTime / 3600) % 24); tbl[h] = tbl[h] || {}; tbl[h][kind] = (tbl[h][kind] || 0) + 1; }
const END = Math.floor(start / 86400) * 86400 + 24.5 * 3600;
while (game.currentTime < END) {
    game.update();
    for (const t of game.trains) {
        if (t.state === 'finished') continue;
        if (!(t.yjKind || t.yjKaiso)) continue;
        const n = yjBlockName(game, t);
        const key = t.id;
        const prevN = seenStop.get(key);
        if (n !== prevN) {
            seenStop.set(key, n);
            // ある駅を出た (前のブロックが駅で、いまは駅でない)
            if (prevN && !n && t.yjKind) {
                const k = t.yjKind === 'local' ? 'local' : (t.yjKind === 'rapid' ? 'rapid' : 'loop');
                if (prevN === '天王寺' && isYamatojiTrack(t.trackId) && t.dir === 1) addDep(dep.up, t, k);
                if (prevN === '天王寺' && isYamatojiTrack(t.trackId) && t.dir === -1 && t.dest === 'JR難波') addDep(dep.namba, t, k);
                if (prevN === '奈良' && t.dir === -1) addDep(dep.naraDn, t, k);
            }
            if (n && (t.yjKind === 'yamatoji' || t.yjKind === 'section')) {
                (loopSeen[t.trainNo] = loopSeen[t.trainNo] || []).push(n);
            }
            if (n === '木津' && t.yjFromKamo === true && !t.__kb) { t.__kb = true; kamoBack.push(t.trainNo); }
        }
        if (t.dest === '加茂' && n === '木津' && !t.__ko) { t.__ko = true; kamoOut.push(t.trainNo); }
        if ((t.state === 'holding' || t.state === 'running') && t.stuckTime > 1200 && !t.__st) {
            t.__st = true; stuck.push(t.trainNo + '@' + (n || t.trackId + ':' + t.currBlockIndex) + ' ' + t.state);
        }
    }
}
const TT = { up: yjParseTT(YJ_TT_TENNOJI_UP).filter(e => e.kind !== 'raku'), namba: yjParseTT(YJ_TT_TENNOJI_NAMBA),
             naraDn: yjParseTT(YJ_TT_NARA_DOWN).filter(e => e.kind !== 'raku' && e.kind !== 'direct') };
function tally(list) { const o = {}; list.forEach(e => { const h = Math.floor(e.t / 3600) % 24; const k = e.kind === 'local' ? 'local' : e.kind === 'rapid' ? 'rapid' : 'loop'; o[h] = o[h] || {}; o[h][k] = (o[h][k] || 0) + 1; }); return o; }
const label = { up: '天王寺 王寺・奈良方面', namba: '天王寺 JR難波方面', naraDn: '奈良 王寺・天王寺・大阪方面' };
for (const k of ['up', 'namba', 'naraDn']) {
    const want = tally(TT[k]);
    console.log('  ' + label[k] + ' (時: 時刻表 普/快/環 → 実際)');
    let off = 0, totW = 0, totG = 0;
    for (let h = 5; h <= 24; h++) {
        const hh = h % 24;
        const w = want[hh] || {}, gt = dep[k][hh] || {};
        const f = (o) => (o.local || 0) + '/' + (o.rapid || 0) + '/' + (o.loop || 0);
        const sw = (w.local || 0) + (w.rapid || 0) + (w.loop || 0), sg = (gt.local || 0) + (gt.rapid || 0) + (gt.loop || 0);
        totW += sw; totG += sg;
        if (Math.abs(sw - sg) > 1) off++;
        if (sw || sg) console.log('    ' + String(hh).padStart(2) + '時  ' + f(w) + ' → ' + f(gt));
    }
    ok(label[k] + ': 1日の本数が時刻表の9割以上', totG >= totW * 0.9 && totG <= totW * 1.1, totW + ' → ' + totG);
    ok(label[k] + ': 毎時の本数が時刻表から ±1 を外れる時間が3つまで', off <= 3, off + '時間');
}
const loopOk = Object.keys(loopSeen).filter(no => { const v = loopSeen[no]; return v.indexOf('西九条') >= 0 && v.indexOf('京橋') >= 0; });
ok('大和路快速・区間快速が環状線 (西九条・京橋) を回る', loopOk.length >= 20, loopOk.length + '本 例: ' + (loopOk[0] ? loopOk[0] + ' ' + loopSeen[loopOk[0]].join('→') : ''));
ok('加茂行きが木津で線路図の外へ出る', kamoOut.length >= 15, kamoOut.length + '本');
ok('加茂から木津へ戻る', kamoBack.length >= 10, kamoBack.length + '本');
ok('大和路線の列車で20分以上動けないものが無い', stuck.length === 0, stuck.length + '件 ' + stuck.slice(0, 8).join(' / '));
const missed = slots.filter(s => s.missed);
ok('出せなかった枠が5%未満', missed.length < slots.length * 0.05, missed.length + ' / ' + slots.length + ' ' +
   missed.slice(0, 6).map(s => s.origin + ' ' + stabledClock((s.at / 3600) % 24) + ' ' + s.kind + ' ' + s.dest).join(' / '));
console.log('  統計 ' + JSON.stringify(game.spawner.yjStats || {}));

console.log('\n' + (failures ? '>>> ' + failures + ' 件 不合格' : '>>> すべて合格'));
