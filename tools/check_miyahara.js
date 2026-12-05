/* 宮原 (網干総合車両所宮原支所) の入出区の経路を測る。
   使い方: node tools/harness.js --seed=20260922 tools/check_miyahara.js

   ■ 実際の配線 (北方貨物線・Wikipedia「北方貨物線」「網干総合車両所宮原支所」、鉄道コムの貨物線ルポ)
     宮原は新大阪の西隣。北方貨物線 (吹田貨タ〜宮原操〜塚本信号場〜尼崎) の途中にあり、
       ・神戸・宝塚方 (尼崎) へは 北方貨物線 → 塚本信号場 → 尼崎 で出入りする (大阪を通らない)
       ・大阪へは 塚本のデルタ線 / 大阪〜新大阪間の連絡線 で出入りする
       ・京都方 (新大阪より東) へは 新大阪の西で本線に出入りする
   ■ 何を見るか
     1. 宮原から出た列車が、大阪を通って尼崎・塚本 (神戸・宝塚方) へ行っていないか
     2. 宮原へ入る列車が、尼崎方から大阪を通って入っていないか (大阪始発の回送は除く)
     3. 宮原から京都方へ出る列車・京都方から入る列車が新大阪を通るか
     4. 宮原・尼崎・新大阪の付近で 10分以上動かない列車がいないか
*/
'use strict';
globalThis.__NO_EVENTS = true;
__boot();

const fails = [];
function check(ok, msg) { console.log((ok ? '  OK   ' : '  NG   ') + msg); if (!ok) fails.push(msg); }
const hhmm = (s) => { const h = Math.floor(s / 3600) % 24, m = Math.floor((s % 3600) / 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };

const IDX = (n) => STATION_MAP[n];
const legsOut = [], legsIn = [];
const openOut = new Map();    // train -> {path, since, no}
const openIn = new Map();
const prevState = new Map();
const lastPos = new Map();    // train -> {key, since}
const stuck = [];
const tidsSeen = new Set();

function stationAt(t, g) {
    const blks = g.trackMgr.blocks[t.trackId];
    const b = blks && blks[t.currBlockIndex];
    if (!b || !(b.isStation || b.hoppoStationName)) return '';
    // 北方貨物線の上のブロックは、宮原操・吹田貨のほかは駅ではない (大阪・塚本の位置でも大阪駅には入っていない)
    if (/Hoppo/.test(t.trackId) && !b.hoppoStationName) return '(北方)';
    return blockStationName(b);
}
function push(leg, name, tid) {
    if (name && leg.path[leg.path.length - 1] !== name) leg.path.push(name);
    if (tid && /Hoppo/.test(tid)) leg.hoppo = true;
}

function probe(g) {
    const now = g.currentTime;
    for (const t of g.trains) {
        const ps = prevState.get(t);
        prevState.set(t, t.state);
        if (t.state === 'finished') {
            if (openOut.has(t)) { legsOut.push(openOut.get(t)); openOut.delete(t); }
            if (openIn.has(t)) {
                const l = openIn.get(t);
                // 新大阪の京都方の連絡線の分岐 (js/04-depots.js の isMiyaharaJunction) から宮原へ入った
                const fb = g.trackMgr.blocks[t.trackId] && g.trackMgr.blocks[t.trackId][t.currBlockIndex];
                if (isMiyaharaJunction(t.trackId, fb)) l.path.push('宮原操');
                // 入区すると列車としては消える (編成は留置場の在庫へ。js/15-train-depot.js)
                const last = l.path[l.path.length - 1];
                if (t.startName === '宮原操' || last === '宮原操' || last === '新大阪') { l.done = true; l.end = hhmm(now); }
                else l.lost = true;
                legsIn.push(l); openIn.delete(t);
            }
            continue;
        }
        const here = t.state === 'in_depot' ? '' : stationAt(t, g);
        // 出区: in_depot から出た宮原の列車
        if (ps === 'in_depot' && t.state !== 'in_depot' && t.startName === '宮原操' && (t.type === '回送' || t.type === '臨時')) {
            openOut.set(t, { no: t.trainNo, type: t.type, dest: t.dest, dir: t.dir, at: hhmm(now), since: now, path: ['宮原操'], hoppo: false });
        }
        if (openOut.has(t)) {
            const l = openOut.get(t);
            push(l, here, t.trackId);
            // 宮原から 50分、または本線の行き先側へ十分進んだら区切る
            const i = here ? IDX(here) : undefined;
            if (now - l.since > 3000 || t.state === 'in_depot' || t.type !== l.type || t.dest !== l.dest ||
                (i !== undefined && (i <= IDX('甲子園口') || i >= IDX('吹田'))) || /Fukuchi/.test(t.trackId)) {
                if (/Fukuchi/.test(t.trackId)) push(l, '(宝塚線)');
                legsOut.push(l); openOut.delete(t);
            }
        }
        // 入区: 行先が宮原操になった列車
        if (t.dest === '宮原操' && t.state !== 'in_depot' && t.type !== '貨物' && !openIn.has(t)) {
            openIn.set(t, { no: t.trainNo, type: t.type, dir: t.dir, at: hhmm(now), since: now, path: here ? [here] : [], hoppo: false, from: here });
        }
        if (openIn.has(t)) {
            const l = openIn.get(t);
            push(l, here, t.trackId);
            if (t.state === 'in_depot' || t.dest !== '宮原操') {
                l.done = t.state === 'in_depot'; l.end = hhmm(now);
                legsIn.push(l); openIn.delete(t);
            }
        }
        // 動かない列車 (宮原・尼崎・新大阪の付近)
        if (t.state === 'in_depot' || t.overnightStable || !(openOut.has(t) || openIn.has(t))) { lastPos.delete(t); continue; }
        const blks = g.trackMgr.blocks[t.trackId];
        const b = blks && blks[t.currBlockIndex];
        const si = b ? b.stationIdx : undefined;
        if (si === undefined || si < IDX('尼崎') || si > IDX('吹田')) { lastPos.delete(t); continue; }
        const key = t.trackId + ':' + t.currBlockIndex;
        const lp = lastPos.get(t);
        if (!lp || lp.key !== key || __disrupted(600)) { lastPos.set(t, { key, since: now }); continue; }
        // 深夜 (1〜4時半) の駅での留置待ちは除く
        const h = (now / 3600) % 24;
        if (h >= 1 && h < 4.5) { lp.since = now; continue; }
        if (now - lp.since > 600 && !lp.reported) {
            lp.reported = true;
            stuck.push(hhmm(now) + ' ' + t.trainNo + ' ' + t.type + ' ' + t.dest + '行き ' + key + ' (' + (b ? blockStationName(b) || '駅間' : '?') + ') ' + t.state);
        }
    }
}

// 4:00 → 翌 2:00
__run(22 * 3600, probe);
openOut.forEach(l => legsOut.push(l));

const WEST = ['塚本', '尼崎', '立花', '甲子園口', '(宝塚線)'];
const passesOsakaToWest = (l) => {
    const io = l.path.indexOf('大阪');
    if (io < 0) return false;
    return l.path.slice(io + 1).some(n => WEST.indexOf(n) >= 0);
};
console.log('=== 宮原から出た列車 (' + legsOut.length + '本) ===');
legsOut.forEach(l => console.log('   ' + l.at + ' ' + (l.no || '') + ' ' + l.type + ' ' + l.dest + '行き ' + (l.hoppo ? '[北方]' : '      ') + ' ' + l.path.join('→')));
const outWest = legsOut.filter(l => l.path.some(n => WEST.indexOf(n) >= 0));
const outWestBad = outWest.filter(passesOsakaToWest);
const outEast = legsOut.filter(l => l.path.some(n => IDX(n) !== undefined && IDX(n) > IDX('新大阪') && n !== '宮原操' && n !== '吹田貨'));
const outEastBad = outEast.filter(l => l.path.indexOf('大阪') >= 0 || l.hoppo);

console.log('=== 宮原へ入った列車 (' + legsIn.length + '本) ===');
legsIn.forEach(l => console.log('   ' + l.at + '〜' + (l.end || '') + ' ' + (l.no || '') + ' ' + l.type + ' ' + (l.hoppo ? '[北方]' : '      ') + ' ' + l.path.join('→') + (l.done ? '' : (l.lost ? ' (消滅)' : ' (未着)'))));
// 尼崎方から来て大阪を通った入区 (大阪で折り返して宮原へ引き上げる回送は除く)
const inWest = legsIn.filter(l => l.path.some(n => WEST.indexOf(n) >= 0));
const inWestBad = inWest.filter(l => l.from !== '大阪' && l.path.indexOf('大阪') >= 0);
const inEast = legsIn.filter(l => l.path.some(n => IDX(n) !== undefined && IDX(n) > IDX('新大阪') && n !== '宮原操' && n !== '吹田貨'));
const inEastBad = inEast.filter(l => l.done && l.path.indexOf('新大阪') < 0 && l.path.indexOf('宮原操') < 0);

console.log('=== 宮原の入出区の列車で、宮原・尼崎・新大阪の付近に10分以上動かなかったもの ===');
stuck.forEach(s => console.log('   ' + s));

console.log('\n=== 判定 ===');
check(outWest.length >= 3, '宮原から神戸・宝塚方へ出る列車がある (' + outWest.length + '本)');
check(outWestBad.length === 0, '宮原から神戸・宝塚方へは大阪を通らない (北方貨物線経由) (違反 ' + outWestBad.length + '本' +
      (outWestBad[0] ? ' 例: ' + outWestBad[0].no + ' ' + outWestBad[0].path.join('→') : '') + ')');
check(outWest.filter(l => l.hoppo).length === outWest.length, '神戸・宝塚方への出区は北方貨物線を走る (' + outWest.filter(l => l.hoppo).length + '/' + outWest.length + ')');
check(outEast.length >= 3, '宮原から京都方へ出る列車がある (' + outEast.length + '本)');
check(outEastBad.length === 0, '宮原から京都方へは新大阪から直接出る (大阪・北方を通らない) (違反 ' + outEastBad.length + '本)');
check(inWestBad.length === 0, '尼崎方から宮原へは大阪を通らない (違反 ' + inWestBad.length + '本' +
      (inWestBad[0] ? ' 例: ' + inWestBad[0].no + ' ' + inWestBad[0].path.join('→') : '') + ')');
check(inEastBad.length === 0, '京都方から宮原へは新大阪を通って入る (違反 ' + inEastBad.length + '本)');
check(legsIn.filter(l => l.done).length >= 5, '宮原へ入区した列車がある (' + legsIn.filter(l => l.done).length + '本)');
check(stuck.length === 0, '宮原・尼崎・新大阪の付近で10分以上動かない列車が無い (' + stuck.length + '本)');
console.log(fails.length ? ('\n不合格 ' + fails.length + '件') : '\nすべて合格');
