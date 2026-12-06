/* 発車標の確認 (利用者の指摘 2026-12)。
   使い方: node tools/harness.js --seed=20260922 --tid tools/check_board.js
   ・大阪・京都・尼崎は線区・方面ごとに別の面になる (京都 … 琵琶湖線/湖西線/JR京都線/嵯峨野線、
     尼崎 … JR京都線/JR神戸線/JR宝塚線/JR東西線、大阪 … JR京都線/JR神戸線/JR宝塚線)
   ・列車が1本も無い夜中 (2:30) でも、空の発車標が出る
   ・停車駅の案内 (流れる行) は出さない
   ・css/dep-board.css に画面の幅の決まり (@media / @container) があり、360px の画面からはみ出す決め打ちの幅が無い
   ・両方の画面 (旅客向けのモーダル・Super-TID の駅情報) で例外が出ない */
'use strict';
let fail = 0;
const ok = (label, cond, detail) => { console.log((cond ? '  OK   ' : '  NG   ') + label + (detail ? '  (' + detail + ')' : '')); if (!cond) fail++; };
const tryRun = (label, fn) => { try { return fn(); } catch (e) { ok(label, false, e && e.stack ? e.stack.split('\n').slice(0, 3).join(' / ') : String(e)); return null; } };

// ------------------------------------------------------------------ CSS (静的)
const css = __readText('css/dep-board.css').replace(/\/\*[\s\S]*?\*\//g, '');
ok('CSS に @media の決まりがある', /@media\s*\(max-width/.test(css));
ok('CSS に @container の決まりがある (面の幅で列を組み替える)', /@container\s+dbd\s*\(max-width/.test(css));
ok('CSS の文字の大きさに clamp() を使う', /clamp\(/.test(css));
const wide = [];
for (const m of css.matchAll(/(?:^|[;{\s])((?:min-)?width|grid-template-columns|flex-basis)\s*:\s*([^;}]+)/g)) {
    const prop = m[1], val = m[2];
    if (prop === 'grid-template-columns') {
        // 列の幅は em と fr で決める (px を足し合わせると狭い画面ではみ出す)
        const px = [...val.matchAll(/(\d+(?:\.\d+)?)px/g)].map(x => Number(x[1])).filter(v => !/minmax\(min\(/.test(val));
        if (px.reduce((a, b) => a + b, 0) > 0 && !/min\(100%/.test(val)) wide.push(prop + ': ' + val.trim());
    } else {
        const px = [...val.matchAll(/(\d+(?:\.\d+)?)px/g)].map(x => Number(x[1]));
        if (px.some(v => v > 320) && !/min\(|calc\(100vw/.test(val)) wide.push(prop + ': ' + val.trim());
    }
}
ok('360px の画面からはみ出す決め打ちの幅が無い', wide.length === 0, wide.join(' / '));
ok('CSS に停車駅の案内の決まりが残っていない', !/is-static/.test(css));

// ------------------------------------------------------------------ 主要駅の行先の「○○方面」
{
    const via = [['main|1', '大阪', '野洲', '京都'], ['main|1', '大阪', '米原', '京都'], ['main|1', '大阪', '敦賀', '米原'],
                 ['main|-1', '大阪', '網干', '姫路'], ['main|-1', '大阪', '西明石', ''], ['main|1', '京都', '米原', ''],
                 ['fukuchi|-1', '大阪', '篠山口', '宝塚']];
    const bad = via.filter(v => depBoardViaOf(v[0], v[1], v[2]) !== v[3]).map(v => v[1] + '→' + v[2] + ': ' + depBoardViaOf(v[0], v[1], v[2]));
    ok('行先の方面 (京都方面野洲・米原方面敦賀・姫路方面網干 など)', bad.length === 0, bad.join(' / '));
}

// ------------------------------------------------------------------ 夜中 (2:30)・列車が無いとき
__boot();
const g = game;
const keyLines = (panels) => panels.map(p => p.line + (p.fam === 'main' ? '(' + p.label[0] + ')' : '')).join(' / ');
const savedTime = g.currentTime;
g.currentTime = 2.5 * 3600;
const savedTrains = g.trains;
g.trains = g.trains.filter(t => t.state === 'in_depot');
g._etaSnap = null;
tryRun('2:30 の発車標で例外が出ない', () => {
    const P = departureBoardData(g, '大阪', 4);
    ok('2:30 でも大阪の発車標が出る (面の数)', P.length >= 3, P.length + '面: ' + keyLines(P));
    ok('2:30 は列車が無い', P.every(p => p.rows.length === 0));
    const html = P.map(p => depBoardPanelHtml(p, '大阪駅')).join('');
    ok('空の発車標に枠と空の行がある', (html.match(/class="dep-board is-(?:lcd|led)"/g) || []).length === P.length && (html.match(/dbd-row is-blank/g) || []).length >= P.length * 4,
       (html.match(/dbd-row is-blank/g) || []).length + '行');
    ok('空の発車標に「本日の運転は終了しました」', html.indexOf('本日の運転は終了しました') >= 0);
    g.ui.showDepartureBoard('京都');
    const box = __elements['dep-board-panels'];
    ok('旅客向けのモーダルに空の発車標が出る (京都)', box && /dep-board/.test(box.innerHTML) && /本日の運転は終了しました/.test(box.innerHTML));
});
g.trains = savedTrains;
g.currentTime = savedTime;
g._etaSnap = null;

// ------------------------------------------------------------------ 走らせてから
__run(Math.max(1800, 8.5 * 3600 - g.currentTime));   // 朝 (8時台) まで
g._etaSnap = null;
const want = {
    '京都': ['琵琶湖線', '湖西線', 'JR京都線', '嵯峨野線'],
    '尼崎': ['JR京都線', 'JR神戸線', 'JR宝塚線', 'JR東西線'],
    '大阪': ['JR京都線', 'JR神戸線', 'JR宝塚線']
};
// 宝塚線の列車の行先 (宝塚線の駅と、その先の福知山線・山陰線)
const FUKUCHI_DEST_OK = {};
Object.keys(FUKUCHI_STATIONS_MAP).forEach(k => { FUKUCHI_DEST_OK[FUKUCHI_STATIONS_MAP[k]] = 1; });
['篠山口', '福知山', '城崎温泉', '豊岡', '谷川', '柏原', '香住', '浜坂', '鳥取'].forEach(n => { FUKUCHI_DEST_OK[n] = 1; });
const clock = (s) => Math.floor(s / 3600) % 24 + ':' + String(Math.floor(s % 3600 / 60)).padStart(2, '0');
console.log('  時刻 ' + clock(g.currentTime));
for (const st in want) {
    tryRun(st + ' の発車標で例外が出ない', () => {
        const P = departureBoardData(g, st, 4);
        const lines = new Set(P.map(p => p.line));
        const miss = want[st].filter(l => !lines.has(l));
        ok(st + ' は線区ごとに別の面 (' + want[st].join('・') + ')', miss.length === 0, keyLines(P) + (miss.length ? ' 足りない: ' + miss.join('・') : ''));
        const keys = P.map(p => p.key);
        ok(st + ' の面が重ならない', new Set(keys).size === keys.length, keys.join(','));
        ok(st + ' に列車の出ている面がある', P.some(p => p.rows.length > 0), P.map(p => p.key + ':' + p.rows.length).join(' '));
        // 面に出る列車が、その線を走る列車か (宝塚線の面は新三田・宝塚方面の行先、東西線の面は東西線・学研都市線の行先)
        const fk = P.find(p => p.key === 'fukuchi|-1');
        if (fk) {
            const bad = fk.rows.filter(r => !(r.dest in FUKUCHI_DEST_OK)).map(r => r.dest);
            ok(st + ' の JR宝塚線の面は宝塚線の列車', bad.length === 0, fk.rows.map(r => r.typeLabel + ' ' + r.dest).join('・') || '列車なし');
        }
        const html = P.map(p => depBoardPanelHtml(p, st + '駅')).join('');
        ok(st + ' は主要駅の液晶の発車標', P.every(p => p.kind === 'lcd') && /is-lcd/.test(html));
        ok(st + ' の発車標に停車駅の案内が無い', !/停車駅/.test(html) && !/dbd-msg/.test(html));
    });
}
tryRun('旅客向けのモーダル (尼崎) で例外が出ない', () => {
    g.ui.showDepartureBoard('尼崎');
    const h = __elements['dep-board-panels'].innerHTML;
    ok('モーダルに尼崎の4面以上', (h.match(/class="dep-board is-(?:lcd|led)"/g) || []).length >= 4);
    ok('モーダルに停車駅の案内が無い', !/停車駅/.test(h) && !/停車駅/.test(__elements['dep-board-info'].innerHTML));
});
// Super-TID の駅情報
if (typeof TidUI !== 'undefined') {
    tryRun('Super-TID の駅情報 (京都) で例外が出ない', () => {
        const tu = new TidUI(g);
        tu.stationName = '京都';
        tu.renderStation();
        const h = tu.el('tid-station').innerHTML;
        ok('Super-TID の駅情報に京都の4面', (h.match(/class="dep-board is-(?:lcd|led) is-compact"/g) || []).length >= 4);
        ok('Super-TID の駅情報に停車駅の案内が無い', !/dbd-msg/.test(h));
    });
} else console.log('  (Super-TID の画面は無し。--tid を付けると確かめる)');
// 主要駅でない駅は LED の電光掲示板
tryRun('LED の電光掲示板 (山崎) で例外が出ない', () => {
    const P = departureBoardData(g, '山崎', 4);
    const html = P.map(p => depBoardPanelHtml(p, '山崎駅')).join('');
    ok('山崎は LED の電光掲示板 (列車名／乗車位置・遅れの欄)', P.length > 0 && P.every(p => p.kind === 'led') && /列車名／乗車位置/.test(html) && /dbd-pos/.test(html));
});
// ------------------------------------------------------------------ 列の幅 (CSS の計算): 360px と PC で、どの列も切れない
{
    const colsOf = (kind) => {
        const m = new RegExp('\\.is-' + kind + ' \\.dbd-cols, \\.is-' + kind + ' \\.dbd-row \\{\\s*grid-template-columns:([^;]+);').exec(css);
        return m ? [...m[1].matchAll(/calc\(var\(--dbd-big\) \* ([\d.]+)\)/g)].map(x => Number(x[1])) : [];
    };
    const big = (w) => Math.min(48, Math.max(12, w * 0.042));
    const names = { lcd: ['type', 'delay', 'time', 'dest', 'cars', 'plat'], led: ['type', 'pos', 'time', 'dest', 'delay', 'plat'] };
    ['lcd', 'led'].forEach(kind => {
        const cols = colsOf(kind);
        ok(kind + ': 列は6つ (のりばが右端)', cols.length === 6, cols.join(' '));
        const narrow = names[kind].filter((n, i) => !(cols[i] >= DEP_BOARD_CAP[kind][n])).map(n => n);
        ok(kind + ': 列の幅が中身の幅 (DEP_BOARD_CAP) 以上', narrow.length === 0, narrow.join(','));
        // 遅れ約99分は詰めずに入る・遅れ約120分も詰めれば入る (0.85倍まで)。字の幅は少し広めの見積もり
        const d99 = depBoardUnitHtml('遅れ約99分', DEP_BOARD_DELAY_UNIT).w, d120 = depBoardUnitHtml('遅れ約120分', DEP_BOARD_DELAY_UNIT).w;
        ok(kind + ': 「遅れ約99分」が見切れない', d99 <= DEP_BOARD_CAP[kind].delay && d99 <= cols[names[kind].indexOf('delay')], d99.toFixed(2) + ' / ' + DEP_BOARD_CAP[kind].delay);
        ok(kind + ': 「遅れ約120分」が見切れない (横に詰めて 0.85倍以上)', DEP_BOARD_CAP[kind].delay / d120 >= 0.85, d120.toFixed(2) + ' / ' + DEP_BOARD_CAP[kind].delay);
        const need = cols.reduce((a, b) => a + b, 0) + 5 * 0.15;
        // 面の中身の幅: 360px の画面 → 約 320px、PC (1100px) → 約 1060px
        [[320, '360px'], [1060, 'PC']].forEach(([w, lb]) => ok(kind + ': ' + lb + ' で全部の列が入る', need * big(w) <= w, (need * big(w)).toFixed(0) + 'px / ' + w + 'px'));
    });
}

// ------------------------------------------------------------------ 主要駅の行先の「○○方面」の抜け (主要駅すべて × 時間帯)
const checkVia = (label) => {
    const miss = [], badKosei = [], noShow = [];
    let n = 0, withVia = 0;
    for (const st of DEP_BOARD_MAJOR) {
        if (STATION_MAP[st] === undefined && !Object.keys(DEP_BOARD_BRANCH).some(f => depBoardBranchPos(f, st) !== undefined)) continue;
        const P = departureBoardData(g, st, 4);
        const snap = g._etaSnap;
        P.forEach(p => p.rows.forEach(r => {
            n++;
            const plan = snap.plans.get(r.train);
            const k = plan ? plan.stops.findIndex(e => e.name === st) : -1;
            const names = plan && k >= 0 ? plan.stops.slice(k + 1).map(e => e.name) : [];
            const di = names.indexOf(r.dest);
            const route = di >= 0 ? names.slice(0, di) : names;
            const hub = route.some(x => x !== r.dest && DEP_BOARD_HUB_SET.indexOf(x) >= 0 && !(r.train.isKoseiRoute && x === '米原'));
            if (r.via) withVia++;
            if (r.train.type === '普通' && r.via) miss.push(st + ' 普通に方面 ' + r.dest);   // 普通は方面を付けない
            if (hub && !r.via && r.train.type !== '普通' && !r.branchLine) miss.push(st + ' ' + r.typeLabel + ' ' + r.dest);
            if (r.train.isKoseiRoute && r.via === '米原') badKosei.push(st + ' ' + r.dest);
            // 方面を出すのは行先が2字以下のときだけ (3字以上は行先だけ)
            const h = depBoardRowHtml(r, 'lcd', p);
            const shown = /class="dbd-hou( dbd-via)?">(方面|経由|東西線経由)/.test(h);   // 湖西線経由は「湖西経由」・東西線経由
            if (r.via && [...r.dest].length <= 2 && !shown) noShow.push(st + ' ' + r.dest);
            if ([...r.dest].length >= 3 && shown && !r.tozai) noShow.push(st + ' ' + r.dest + ' (3字以上なのに方面)');
        }));
    }
    ok(label + ' 方面の駅を通る列車には「○○方面」が付く (' + n + '本中 ' + withVia + '本に方面)', miss.length === 0, miss.slice(0, 8).join(' / '));
    ok(label + ' 湖西線経由の列車に「米原方面」が付かない', badKosei.length === 0, badKosei.join(' / '));
    ok(label + ' 方面が行先の欄に出る', noShow.length === 0, noShow.join(' / '));
};
/* ------------------------------------------------------------------ 発車標に出る列車の道筋 (全部の駅 × 時間帯。利用者の指摘 2026-12)
   ・行は、その駅に停まって発車する列車だけ (見込みの道筋にその駅があり、通過・終着でない)
   ・道筋は分岐線から本線へ、本線とつながる駅 (尼崎・山科・近江塩津・京都・相生) でだけ移る
     (以前は木津の先で本線の同じ番号の駅へ移り、学研都市線の列車が米原の発車標に出ていた)
   ・その駅のブロックの線路が、その駅を通る線 (ブロックの駅名がその駅)
   ・東西線経由奈良 / 東西線経由西明石 (尼崎より西の JR神戸線の駅では西明石だけ) / 学研都市線・福知山線の列車に方面が付かない /
     新三田行きは宝塚方面がとても小さく付く */
const JCT_OK = ['尼崎', '山科', '近江塩津', '京都', '相生'];
const allStations = () => {
    const s = new Set(Object.keys(STATION_MAP));
    Object.keys(DEP_BOARD_BRANCH).forEach(f => { const m = depBoardBranchMap(f); if (m) Object.keys(m).forEach(k => s.add(m[k])); });
    return [...s];
};
const checkRoutes = (label) => {
    const bad = [], jump = [], line = [], nara = [], nishi = [], hou = [], sanda = [];
    const cnt = { rows: 0, nara: 0, nishiVia: 0, nishiPlain: 0, sanda: 0, branch: 0 };
    const B = g.trackMgr.blocks;
    g._etaSnap = null;
    for (const st of allStations()) {
        const P = departureBoardData(g, st, 4);
        const snap = g._etaSnap;
        P.forEach(p => p.rows.forEach(r => {
            cnt.rows++;
            const plan = snap.plans.get(r.train);
            const k = plan ? plan.stops.findIndex(e => e.name === st && e.stops && !e.term) : -1;
            if (k < 0) { bad.push(st + ' ' + r.typeLabel + ' ' + r.dest); return; }
            const e = plan.stops[k];
            const blk = B[e.trackId] && B[e.trackId][e.idx];
            if (!blk || blockStationName(blk) !== st) line.push(st + ' ' + r.dest + ' ' + e.trackId);
            for (let j = 1; j <= k; j++) {
                const a = plan.stops[j - 1], b = plan.stops[j];
                if (depBoardFamily(a.trackId) !== 'main' && depBoardFamily(b.trackId) === 'main' && JCT_OK.indexOf(a.name) < 0) {
                    jump.push(st + ' ' + r.dest + ' (' + a.name + '→' + b.name + ')'); break;
                }
            }
            const h = depBoardRowHtml(r, p.kind, p);
            const viaHtml = /class="dbd-hou dbd-via">東西線経由<\/small>/.test(h);
            if (r.dest === '奈良') { cnt.nara++; if (!viaHtml) nara.push(st + ' ' + p.kind); }
            if (r.dest === '西明石') {
                const west = depBoardBranchPos('tozai', st) === undefined && STATION_MAP[st] < STATION_MAP['尼崎'];
                const viaTozai = plan.stops.slice(0, k + 1).some(x => depBoardFamily(x.trackId) === 'tozai');
                if (viaTozai && !west) { cnt.nishiVia++; if (!viaHtml) nishi.push(st + ' 東西線経由が無い'); }
                if (west) { cnt.nishiPlain++; if (viaHtml) nishi.push(st + ' 尼崎より西なのに東西線経由'); }
            }
            if (r.branchLine) {
                cnt.branch++;
                if (r.via || /class="dbd-hou">方面/.test(h)) hou.push(st + ' ' + r.typeLabel + ' ' + r.dest);
            }
            if (r.dest === '新三田' && plan.stops.slice(k + 1).some(x => x.name === '宝塚')) {
                cnt.sanda++;
                if (!/class="dbd-hou dbd-tiny">宝塚方面<\/small>新三田/.test(h)) sanda.push(st + ' ' + p.kind);
            }
        }));
    }
    ok(label + ' 発車標の列車はその駅に停まって発車する (' + cnt.rows + '行)', bad.length === 0, bad.slice(0, 8).join(' / '));
    ok(label + ' 道筋は本線とつながる駅でだけ分岐線から本線へ移る', jump.length === 0, jump.slice(0, 8).join(' / '));
    ok(label + ' その駅のブロックの線路がその駅を通る', line.length === 0, line.slice(0, 8).join(' / '));
    ok(label + ' 奈良行きは「東西線経由奈良」(' + cnt.nara + '行)', nara.length === 0, nara.slice(0, 8).join(' / '));
    ok(label + ' 東西線経由の西明石行き (' + cnt.nishiVia + '行) / 尼崎より西は「西明石」だけ (' + cnt.nishiPlain + '行)', nishi.length === 0, nishi.slice(0, 8).join(' / '));
    ok(label + ' 学研都市線・福知山線の列車に方面が付かない (' + cnt.branch + '行)', hou.length === 0, hou.slice(0, 8).join(' / '));
    ok(label + ' 新三田行きは「宝塚方面」が小さく付く (' + cnt.sanda + '行)', sanda.length === 0, sanda.slice(0, 8).join(' / '));
    return cnt;
};
const routeCnt = [];
// 東西線経由・宝塚方面の字 (作った行で。走らせた時間に該当の列車が無くても確かめる)
{
    const fake = (dest, o) => Object.assign({ train: { type: '普通', dest: dest }, typeLabel: '普通', colorKey: '普通', dest: dest, cars: 7,
                                              platform: 1, delayMin: 0, notes: [], label: '先発', sched: 0, via: '' }, o);
    const hs = ['lcd', 'led'].map(kind => depBoardRowHtml(fake('奈良', { tozai: true }), kind, null));
    ok('「東西線経由奈良」(東西線経由は小さく詰めて。両方の発車標)', hs.every(h => /<small class="dbd-hou dbd-via">東西線経由<\/small>奈良/.test(h)));
    const h2 = depBoardRowHtml(fake('西明石', { tozai: true }), 'led', null);
    ok('「東西線経由西明石」は均等割り付けにしない', /東西線経由<\/small>西明石/.test(h2) && !/dbd-jt/.test(h2));
    const h3 = depBoardRowHtml(fake('新三田', { tinyHub: '宝塚', branchLine: true }), 'lcd', null);
    ok('「宝塚方面新三田」(宝塚方面はとても小さく)', /<small class="dbd-hou dbd-tiny">宝塚方面<\/small>新三田/.test(h3) && DEP_BOARD_TINY < 0.6 && /\.dbd-tiny\s*\{\s*font-size:\s*0\.42em/.test(css));
    const sx = (h) => Number((/--sx:([\d.]+)/.exec(h.split('dbd-dest')[1]) || [])[1]);
    ok('東西線経由の行先の幅は詰めて収まる (横の縮みが 0.6倍以上)', ['lcd', 'led'].every((kind, i) => sx(hs[i]) >= 0.6), hs.map(sx).join(' / '));
    ok('CSS に「東西線経由」を詰める字間がある', /\.dbd-via\s*\{\s*letter-spacing:\s*-/.test(css));
}
routeCnt.push(checkRoutes(clock(g.currentTime)));
checkVia(clock(g.currentTime));
{
    const P = departureBoardData(g, '大阪', 4).concat(departureBoardData(g, '山崎', 4));
    const rows = P.filter(p => p.rows.length).map(p => depBoardRowHtml(p.rows[0], p.kind, p));
    ok('遅れの欄は遅れが無くても出る (両方の発車標)', rows.length >= 2 && rows.every(h => /dbd-notes/.test(h)));
}
__run(4.5 * 3600); g._etaSnap = null; checkVia(clock(g.currentTime)); routeCnt.push(checkRoutes(clock(g.currentTime)));
__run(5 * 3600); g._etaSnap = null; checkVia(clock(g.currentTime)); routeCnt.push(checkRoutes(clock(g.currentTime)));
{
    const sum = (f) => routeCnt.reduce((a, c) => a + c[f], 0);
    // 奈良行きは運用 (奈良支所) からしか出ないので、走らせた中に無いこともある (下の作った列車で確かめる)
    ok('走らせた中に東西線経由の西明石行き・新三田行きが出る (確かめた行がある)', sum('nishiVia') > 0 && sum('sanda') > 0,
       '奈良 ' + sum('nara') + ' / 東西線経由西明石 ' + sum('nishiVia') + ' / 新三田 ' + sum('sanda'));
}
// 学研都市線を木津へ向かう列車の道筋 (作った列車): 木津で終わり、本線の駅 (米原のあたり) へ移らない
{
    const b0 = stationBlockOn(g, 'Tozai_Up', '松井山手');
    const mk = (dest) => trainRouteAhead(g, { dir: 1, trackId: 'Tozai_Up', currBlockIndex: b0 ? b0.index : 0, dest: dest, type: '快速' }, 40).map(r => r.name);
    const isMain = (n) => depBoardBranchPos('tozai', n) === undefined;
    const rn = mk('奈良'), rx = mk('名古屋');
    ok('奈良行きの道筋は木津で終わる (学研都市線の列車が米原の発車標に出ない)', !!b0 && rn[rn.length - 1] === '木津' && !rn.some(isMain), rn.join('→'));
    ok('線路図の外の行先でも、木津の先で本線へ移らない', !!b0 && !rx.some(isMain), rx.join('→'));
}

// 全部の駅で例外が出ない
tryRun('全部の駅の発車標で例外が出ない', () => {
    let n = 0, empty = [];
    for (const st of Object.keys(STATION_MAP)) {
        const P = departureBoardData(g, st, 3);
        P.forEach(p => depBoardPanelHtml(p, st, { compact: true }));
        if (!P.length && !(STATIONS[STATION_MAP[st]] && STATIONS[STATION_MAP[st]].isSeparateLine)) empty.push(st);
        n++;
    }
    ok('全部の駅 (' + n + '駅) で面がある', empty.length === 0, empty.join('・'));
});

console.log(fail ? '\n不合格 ' + fail + '件' : '\nすべて合格');
