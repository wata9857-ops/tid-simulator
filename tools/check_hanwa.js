/* 阪和線・関西空港線・羽衣線 (js/38o-hanwa.js) の確認。
   使い方: node tools/harness.js --seed=20260922 tools/check_hanwa.js  [--hours=20]
   ・駅の並び・待避駅/終点の番線・折り返せる駅・はるか/くろしおの直通の行 (新大阪 本線⇔おおさか東線の段)
   ・天王寺発の下り (普通・区間快速・快速・関空快速紀州路快速・はるか・くろしお) が時刻表の本数に近い
   ・日根野発の上り・日根野の分割/併結・関西空港/和歌山の折り返し・羽衣線の往復
   ・はるかが京都 → 新大阪 → 大阪 → 西九条 → 天王寺 → 関西空港 を通しで走る (新大阪で打ち切らない)
   ・阪和線の線路に本線の行先 (尼崎・近江塩津など) の列車が居ない・長く動けない列車が居ない */
'use strict';
__boot();
const g = game, tm = g.trackMgr;
let fail = 0;
const ok = (label, cond, detail) => { console.log((cond ? '  OK   ' : '  NG   ') + label + (detail ? '  (' + detail + ')' : '')); if (!cond) fail++; };
const head = (s) => console.log('\n=== ' + s + ' ===');
const HOURS = Number((__argv.find(a => a.indexOf('--hours=') === 0) || '--hours=20').slice(8));

head('線区・番線');
{
    const up = tm.blocks['Hanwa_Up'];
    const seq = up.filter(b => b.x !== -1000 && isRealStationBlock(b)).sort((a, b) => a.index - b.index).map(blockStationName);
    ok('阪和線の駅が天王寺から和歌山へ 35駅', seq.length === 35 && seq[0] === '天王寺' && seq[34] === '和歌山', seq.length + '駅');
    const lab = (st, tid) => { const b = stationBlockOn(g, tid, st); return b ? b.lanes.map((x, l) => platformLabelOf(st, tid, l)).join(',') : '-'; };
    ok('和泉府中: 下り 2(本線)・1、上り 3(本線)・4', lab('和泉府中', 'Hanwa_Up') === '2,1' && lab('和泉府中', 'Hanwa_Down') === '3,4',
       lab('和泉府中', 'Hanwa_Up') + ' / ' + lab('和泉府中', 'Hanwa_Down'));
    /* 配線図どおりか (略図 943〜947・Wikipedia 各駅ののりば。js/38o-hanwa.js の HANWA_PLATFORMS)
       下り = Hanwa_Up の番線 (本線が先)、上り = Hanwa_Down、P = ホームのある番線、X = 上下の渡り線の数 (STATION_REVERSE_BY_CROSSOVER) */
    const TWO_DN1 = ['美章園', '南田辺', '長居', '我孫子町', '浅香', '三国ケ丘', '百舌鳥', '津久野', '富木', '北信太', '信太山',
                     '久米田', '下松', '和泉橋本', '東佐野', '新家', '和泉鳥取'];
    const TWO_UP1 = ['堺市', '山中渓', '六十谷', '紀伊中ノ島'];
    const SPEC = {};
    TWO_DN1.forEach(n => { SPEC[n] = { dn: '1', up: '2', P: '1,2', X: 0 }; });
    TWO_UP1.forEach(n => { SPEC[n] = { dn: '2', up: '1', P: '2,1', X: 0 }; });
    Object.assign(SPEC, {
        '鶴ケ丘': { dn: '3,4', up: '2,1', P: '3,4,2,1', X: 0 },
        '杉本町': { dn: '3,4', up: '1,2', P: '4,2', X: 1 },
        '上野芝': { dn: '下通,1', up: '上通,2', P: '1,2', X: 0 },
        '和泉府中': { dn: '2,1', up: '3,4', P: '2,1,3,4', X: 1 }, '東岸和田': { dn: '2,1', up: '3,4', P: '2,1,3,4', X: 1 },
        '東貝塚': { dn: '2,1', up: '3,4', P: '2,1,3,4', X: 1 }, '熊取': { dn: '2,1', up: '3,4', P: '2,1,3,4', X: 2 },
        '長滝': { dn: '3,4', up: '2,1', P: '3,4,2,1', X: 0 }, '和泉砂川': { dn: '3,4', up: '2,1', P: '3,4,2,1', X: 2 },
        '紀伊': { dn: '2,1', up: '3,4', P: '2,1,3,4', X: 1 }
    });
    const bad = [];
    for (const n in SPEC) {
        const s = SPEC[n];
        const d = lab(n, 'Hanwa_Up'), u = lab(n, 'Hanwa_Down');
        const P = [];
        ['Hanwa_Up', 'Hanwa_Down'].forEach(tid => { const b = stationBlockOn(g, tid, n); if (b) b.lanes.forEach((x, l) => { if (isPlatformLane(n, tid, l)) P.push(platformLabelOf(n, tid, l)); }); });
        const X = (STATION_REVERSE_BY_CROSSOVER[n] || []).length;
        if (d !== s.dn || u !== s.up || P.join(',') !== s.P || X !== s.X) bad.push(n + ' 下り' + d + ' 上り' + u + ' ホーム' + P.join(',') + ' 渡り' + X);
    }
    ok('途中駅の番線・ホーム・渡り線が配線図どおり (' + Object.keys(SPEC).length + '駅)', bad.length === 0, bad.join(' / '));
    // 待避駅: 普通は待避線 (外側)、快速・特急は本線 (内側) から
    const useBad = ['鶴ケ丘', '和泉府中', '東岸和田', '東貝塚', '熊取', '長滝', '和泉砂川', '紀伊', '杉本町', '上野芝'].filter(n => {
        const U = STATION_PLATFORM_USE[n];
        if (!U) return true;
        const mainDn = SPEC[n].dn.split(',')[0], sideDn = SPEC[n].dn.split(',')[1];
        return U['普通'].normal[0] !== sideDn || U['快速'].normal[0] !== mainDn || U['特急'].normal[0] !== mainDn;
    });
    ok('待避駅で 普通は待避線・快速と特急は本線 (STATION_PLATFORM_USE)', useBad.length === 0, useBad.join(','));
    // 1つの駅 (天王寺・鳳・日根野) と終点
    const ml = (st) => (MERGED_TABLES[st] || { labels: [] }).labels.join(',');
    const tnHead = ['1', '2・3', '4・5', '6・7', '8・9'];
    ok('天王寺の阪和線ホームは頭端の5線 (1 / 2・3 / 4・5 / 6・7 / 8・9)', tnHead.every(l => MERGED_TABLES['天王寺'].labels.indexOf(l) >= 0) &&
       MERGED_TABLES['天王寺'].labels.filter(l => MERGED_TABLES['天王寺'].owner[l] === 'hanwa').length === 5, ml('天王寺'));
    const ord = (st) => { const m = MERGED_STATIONS[st].lines.hanwa; return m.up.concat(m.down.slice().reverse()).join(','); };
    ok('鳳: 東から 1・2 (下り本線)・3・4 (上り本線)、5 羽衣線。上りは 4・3 に入れる', ml('鳳') === '1,2,4,3,5' && ord('鳳') === '1,2,3,4' &&
       STATION_ROUTES['鳳'].arrive.Hanwa_Down.join(',') === '4,3' && STATION_ROUTES['鳳'].arrive.Hanwa_Up.join(',') === '2,1,3' &&
       (STATION_REVERSE_BY_CROSSOVER['鳳'] || []).length === 2, ml('鳳') + ' / ' + ord('鳳'));
    ok('日根野: 東から 1・2 (下り本線)・3・4 (上り本線)。関西空港へは 1〜3、関西空港からは 3・4', ord('日根野') === '1,2,3,4' &&
       STATION_ROUTES['日根野'].arrive.Kanku_Down.join(',') === '3,4' && STATION_ROUTES['日根野'].depart.Kanku_Up.join(',') === '1,2,3' &&
       (STATION_REVERSE_BY_CROSSOVER['日根野'] || []).length === 2, ord('日根野'));
    ok('和歌山: 阪和線の 1・2・3・4・5番 (5線3ホーム)。りんくうタウン JR 2・3番 (関西空港方に片渡り)・東羽衣 1線',
       lab('和歌山', 'Hanwa_Up').split(',').sort().join(',') === '1,2,3,4,5' && lab('りんくうタウン', 'Kanku_Up') === '2' && lab('りんくうタウン', 'Kanku_Down') === '3' &&
       (STATION_REVERSE_BY_CROSSOVER['りんくうタウン'] || []).length === 1 && lab('東羽衣', 'Hagoromo_Up') === 'のりば');
    if (typeof TID_JUNCTIONS !== 'undefined') {
        const tidX = (n) => (TID_JUNCTIONS[n] && TID_JUNCTIONS[n].crossovers || []).length;
        const tb = Object.keys(SPEC).concat(['鳳', '日根野']).filter(n => tidX(n) < Math.min(1, (STATION_REVERSE_BY_CROSSOVER[n] || []).length) ||
                                                                       (tidX(n) > 0 && !(STATION_REVERSE_BY_CROSSOVER[n] || []).length));
        ok('Super-TID の渡り線 (TID_JUNCTIONS) と方転の表が合う', tb.length === 0, tb.join(','));
    }
    ok('杉本町: 本線 (1・3番) にホームが無い', !isPlatformLane('杉本町', 'Hanwa_Up', 0) && isPlatformLane('杉本町', 'Hanwa_Up', 1) &&
       platformLabelOf('杉本町', 'Hanwa_Up', 0) === '3');
    ok('上野芝: 中央の通過線にホームが無い', platformLabelOf('上野芝', 'Hanwa_Up', 0) === '下通' && !isPlatformLane('上野芝', 'Hanwa_Down', 0));
    ok('長滝・和泉砂川・鶴ケ丘は 1・2番が上り', lab('和泉砂川', 'Hanwa_Down') === '2,1' && lab('長滝', 'Hanwa_Down') === '2,1' && lab('鶴ケ丘', 'Hanwa_Down') === '2,1');
    const wb = stationBlockOn(g, 'Hanwa_Up', '和歌山'), wd = stationBlockOn(g, 'Hanwa_Down', '和歌山');
    ok('和歌山は 1〜5番を上下で共有 (頭端の扱い)', wb && wd && wb.lanes === wd.lanes && wb.lanes.length === 5);
    const kb = stationBlockOn(g, 'Kanku_Up', '関西空港'), kd = stationBlockOn(g, 'Kanku_Down', '関西空港');
    ok('関西空港は 3・4番を上下で共有', kb && kd && kb.lanes === kd.lanes && lab('関西空港', 'Kanku_Up') === '3,4');
    ok('折り返せる駅 (和泉府中・東岸和田・東貝塚・熊取・和泉砂川・紀伊・和歌山・関西空港・東羽衣)',
       ['和泉府中', '東岸和田', '東貝塚', '熊取', '和泉砂川', '紀伊', '和歌山', '関西空港', '東羽衣'].every(canReverseAt) && !canReverseAt('堺市'));
    ok('新大阪で本線 (下り外) ⇔ 梅田貨物線 (はるか・くろしお)', lineJunctionTrack('Down_Out', 48, '関西空港') === 'UmedaN_Down' &&
       lineJunctionTrack('UmedaN_Up', 48, '京都') === 'Up_Out' && lineJunctionTrack('Down_Out', 48, '白浜') === 'UmedaN_Down');
    const tn = stationBlockOn(g, 'Hanwa_Up', '天王寺');
    const tnLabels = tn ? tn.lanes.map((x, l) => platformLabelOf('天王寺', 'Hanwa_Up', l)) : [];
    ok('天王寺は1つの駅の表 (阪和線の 1・2・3・4・5・6・7・8・9 と直通の 15・18 がある)', ['1', '2・3', '4・5', '6・7', '8・9', '15', '18'].every(l => tnLabels.indexOf(l) >= 0), tnLabels.join(','));
    ok('「関西空港: 新大阪」の打ち切りが無い・白浜/新宮は和歌山で打ち切り',
       !BEYOND_LINE_END['関西空港'] && BEYOND_LINE_END['白浜'] === '和歌山' && BEYOND_LINE_END['新宮'] === '和歌山');
    ok('はるかの道がつながる (京都 → 関西空港・関西空港 → 京都。梅田貨物線経由)',
       lineReachable(tm.blocks, 'Down_Out', STATION_MAP['京都'], '関西空港') && lineReachable(tm.blocks, 'Kanku_Down', 86, '京都'));
}

head('1日走らせる (' + HOURS + '時間)');
const isHanwa = (t) => /^(Hanwa|Kanku|Hagoromo)_/.test(t.trackId || '');
const prev = new Map();
const dep = { tn: {}, hn: {}, haruka: [], harukaUp: [], kanku: 0, wakayama: 0 };
const badDest = new Set(), stuck = new Set();
const harukaSeen = new Map();   // はるかの号 → 通った駅
let hagoromoTrips = 0, kyobashiDeps = 0;
const cat = (t) => t.type === '特急' ? (/はるか/.test(t.trainNo) ? 'はるか' : 'くろしお')
    : (t.hanwaKind === '関空快速・紀州路快速' || (t.hanwaKind === '関空快速' && t.vehicles && t.vehicles.length > 1)) ? '関空紀州路'
    : t.hanwaKind === '区間快速' ? '区快' : (t.type === '快速' ? (t.hanwaKind || '快速') : t.type);
const add = (o, h, c) => { (o[h] = o[h] || {})[c] = (o[h][c] || 0) + 1; };
const T0 = Date.now();
__run(HOURS * 3600, () => {
    const h = Math.floor((g.currentTime / 3600) % 24);
    for (const t of g.trains) {
        if (t.state === 'finished') continue;
        const b = (tm.blocks[t.trackId] || [])[t.currBlockIndex];
        const here = b && isRealStationBlock(b) ? blockStationName(b) : '';
        const p = prev.get(t);
        if (p && p.idx !== t.currBlockIndex) {
            if (p.here === '天王寺' && /^Hanwa_Up/.test(p.tid) && t.dir === 1) add(dep.tn, h, cat(t));
            if (p.here === '日根野' && p.tid === 'Hanwa_Down' && t.dir === -1 && t.type !== '特急' && t.type !== '回送') {
                add(dep.hn, h, cat(t));
                if (t.dest === '京橋' && h >= 5) kyobashiDeps++;
            }
            if (p.here === '東羽衣' && t.trackId === 'Hagoromo_Down') hagoromoTrips++;
        }
        if (here && /はるか/.test(t.trainNo || '') && t.type === '特急') {
            const s = harukaSeen.get(t.trainNo) || [];
            if (s[s.length - 1] !== here) s.push(here);
            harukaSeen.set(t.trainNo, s);
        }
        if (isHanwa(t) && ['回送', '留置', '臨時', '貨物'].indexOf(t.type) < 0 && t.dest &&
            HANWA_LOCAL_PLACES.indexOf(t.dest) < 0 && LOOP_PLACES.indexOf(t.dest) < 0 && KINOKUNI_BEYOND.indexOf(t.dest) < 0 &&
            HARUKA_MAIN_DESTS.indexOf(t.dest) < 0) badDest.add(t.trainNo + '>' + t.dest);
        if (isHanwa(t) && t.stuckTime > 1800 && !t.hanwaStable) stuck.add(t.trainNo + '@' + (here || t.currBlockIndex) + '/' + t.state);
        prev.set(t, { idx: t.currBlockIndex, here: here, tid: t.trackId });
    }
});
console.log('  (実時間 ' + Math.round((Date.now() - T0) / 1000) + '秒)');

// ------------------------------------------------------------------ 時刻表との比較
const want = { tn: {}, hn: {} };
hanwaParseTT(HANWA_TENNOJI_TT).forEach(e => {
    const K = HANWA_TT_KIND[e.code]; if (!K) return;
    const c = K.exp || (e.dests.length > 1 ? '関空紀州路' : K.kind === '区間快速' ? '区快' : K.type === '快速' ? K.kind : '普通');
    add(want.tn, e.h % 24, c);
});
hanwaParseTT(HANWA_HINENO_UP_TT).forEach(e => {
    const K = HANWA_TT_KIND[e.code]; if (!K || K.exp) return;
    const c = K.join ? (K.kind === '直通快速' ? '直通快速' : '関空紀州路') : K.kind === '区間快速' ? '区快' : K.type === '快速' ? K.kind : '普通';
    add(want.hn, e.h % 24, c);
});
const sum = (o, c) => Object.keys(o).reduce((a, h) => a + ((o[h] || {})[c] || 0), 0);
const lastH = Math.min(23, 4 + HOURS - 1);
function table(name, w, got, cats) {
    console.log('\n  ' + name + ' (時刻表→実際)');
    console.log('  時  ' + cats.map(c => c.padEnd(8)).join(''));
    for (let h = 5; h <= lastH; h++) {
        console.log('  ' + String(h).padStart(2) + '  ' + cats.map(c => (((w[h] || {})[c] || 0) + '→' + ((got[h] || {})[c] || 0)).padEnd(9)).join(''));
    }
}
const TN_CATS = ['普通', '区快', '快速', '関空紀州路', 'はるか', 'くろしお'];
table('天王寺発の下り', want.tn, dep.tn, TN_CATS.concat(['関空快速']));
table('日根野発の上り', want.hn, dep.hn, ['普通', '区快', '快速', '関空紀州路', '直通快速']);
const tot = (o) => { let n = 0; for (let h = 5; h <= lastH; h++) for (const c in (o[h] || {})) n += o[h][c]; return n; };
const wTn = (() => { const o = {}; for (let h = 5; h <= lastH; h++) o[h] = want.tn[h]; return o; })();
const wHn = (() => { const o = {}; for (let h = 5; h <= lastH; h++) o[h] = want.hn[h]; return o; })();
ok('天王寺発の下りの本数が時刻表の8割以上', tot(dep.tn) >= 0.8 * tot(wTn), tot(wTn) + ' → ' + tot(dep.tn));
ok('日根野発の上りの本数が時刻表の8割以上', tot(dep.hn) >= 0.8 * tot(wHn), tot(wHn) + ' → ' + tot(dep.hn));
const L = g.hanwaLog || [];
const cnt = (ev) => L.filter(e => e.ev === ev).length;
// 日根野の分割・併結 (時刻表の本数と比べる。走らせた時間のぶん)
const inRun = (e) => (e.h % 24) >= 5 && (e.h % 24) <= lastH;
const wantJoin = hanwaParseTT(HANWA_HINENO_UP_TT).filter(e => inRun(e) && HANWA_TT_KIND[e.code] && HANWA_TT_KIND[e.code].join).length;
const wantSplit = hanwaParseTT(HANWA_TENNOJI_TT).filter(e => inRun(e) && e.dests.length > 1 && HANWA_TT_KIND[e.code]).length;
const wantKyobashi = hanwaParseTT(HANWA_HINENO_UP_TT).filter(e => inRun(e) && e.dests[0] === '京橋').length;
ok('日根野で分割している (下りの関空快速・紀州路快速。時刻表の8割以上)', (g.hanwaSplits || 0) >= 0.8 * wantSplit,
   '分割 ' + (g.hanwaSplits || 0) + ' / 時刻表 ' + wantSplit);
ok('日根野で併結している (上り。時刻表の併結の9割以上・片方だけの発車は5本以下)',
   (g.hanwaJoins || 0) >= 0.9 * wantJoin && (g.hanwaJoinAlone || 0) <= 5,
   '併結 ' + (g.hanwaJoins || 0) + ' / 時刻表 ' + wantJoin + ' / 片方だけで発車 ' + (g.hanwaJoinAlone || 0));
ok('日根野発の京橋行き (上りの関空快速・紀州路快速・直通快速) が時刻表の本数どおり (±15%)',
   Math.abs(kyobashiDeps - wantKyobashi) <= Math.max(2, 0.15 * wantKyobashi), '時刻表 ' + wantKyobashi + ' → 実際 ' + kyobashiDeps);
const through = [...harukaSeen.entries()].filter(([n, s]) => s.indexOf('天王寺') >= 0 && (s.indexOf('京都') >= 0 || s.indexOf('新大阪') >= 0) &&
                                                         s.indexOf('関西空港') >= 0);
ok('はるかが京都・新大阪と関西空港のあいだを通しで走る', through.length >= 10, through.length + '本 例: ' + (through[0] ? through[0][0] + ' ' + through[0][1].join('→') : ''));
const missed = L.filter(e => e.ev === 'missed');
const mk = {}; missed.forEach(e => { mk[e.kind] = (mk[e.kind] || 0) + 1; });
ok('受け持つ列車が無く取り消した枠が少ない (1割未満)', missed.length < 0.1 * L.filter(e => e.ev === 'dep').length + 5, JSON.stringify(mk));
ok('羽衣線が往復している', hagoromoTrips >= 30, hagoromoTrips + ' 往復');
ok('阪和線の線路に本線の行先の列車が居ない', badDest.size === 0, [...badDest].slice(0, 8).join(' '));
ok('阪和線で30分以上動けない列車が居ない', stuck.size === 0, stuck.size + ' ' + [...stuck].slice(0, 8).join(' '));
console.log('  所要時間の見込み (秒): ' + JSON.stringify(HANWA_LEAD));

console.log('\n' + (fail ? '>>> ' + fail + ' 件 不合格' : '>>> すべて合格'));
