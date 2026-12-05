/* 宮原 (網干総合車両所宮原支所) の入出区の列車が、どこに現れ・どこで消えるかを測る。
   使い方: node tools/harness.js --seed=20260922 tools/check_miyahara_spawn.js

   ■ 利用者の指摘 (2026-12)
     「宮原からの回送が、まだ大阪駅・新大阪駅の中にいきなり現れる。
       尼崎方への回送は北方貨物線を渡って、塚本〜尼崎の間の分岐で本線に出入りするはず」
   ■ 実際の配線
     ・宮原操は北方貨物線 (吹田貨タ〜宮原操〜塚本信号場〜尼崎) の途中。
       神戸・宝塚・東西線方へは 北方貨物線 → 塚本信号場 → 塚本〜尼崎の間で本線 (列車線) に合流する
     ・大阪・京都方へは 宮原〜新大阪の連絡線で、新大阪の京都方 (北の端) から本線に出入りする
   ■ 何を見るか
     1. 宮原に関わる列車 (宮原操発・宮原操行き) が最初に線路の上に現れた場所。
        大阪・新大阪の駅の中に現れたら不合格 (夜のあいだホームに留置していた編成は除く)
     2. 神戸・宝塚方への出区は北方貨物線 (宮原操) に現れ、塚本〜尼崎の駅間で本線に出る
     3. 尼崎方から宮原へ入る列車は、塚本〜尼崎の駅間で北方貨物線に入る
     4. 宮原へ入る列車が消える場所 (宮原操の構内・新大阪の京都方の連絡線) が大阪・新大阪の駅の中でない
*/
'use strict';
globalThis.__NO_EVENTS = true;
__boot();

const fails = [];
function check(ok, msg) { console.log((ok ? '  OK   ' : '  NG   ') + msg); if (!ok) fails.push(msg); }
const hhmm = (s) => { const h = Math.floor(s / 3600) % 24, m = Math.floor((s % 3600) / 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };

const tm = game.trackMgr;
const stX = (name) => { const b = tm.blocks['Down_Out'].find(x => x.isStation && STATIONS[x.stationIdx].name === name); return b ? b.x : NaN; };
const X_AMA = stX('尼崎'), X_TSU = stX('塚本'), X_SHIN = stX('新大阪');

/** ブロックの場所を言葉にする */
function where(tid, b) {
    if (!b) return '?';
    if (/Hoppo/.test(tid)) return b.hoppoStationName ? b.hoppoStationName + '(北方)' : '(北方 駅間)';
    if (b.isStation || b.hoppoStationName) return blockStationName(b) || '?';
    // 駅間: 両隣の本線の駅
    const bs = tm.blocks[tid];
    let a = '', c = '';
    for (let i = b.index; i >= 0; i--) if (bs[i].isStation) { a = blockStationName(bs[i]); break; }
    for (let i = b.index; i < bs.length; i++) if (bs[i].isStation) { c = blockStationName(bs[i]); break; }
    return a + '〜' + c;
}
const inOsakaStation = (tid, b) => !!b && !/Hoppo|Kosei|Fukuchi|Tozai|Ako/.test(tid) && (b.isStation || b.hoppoStationName) &&
    ['大阪', '新大阪'].indexOf(blockStationName(b)) >= 0;
const betweenTsuAma = (b) => !!b && !b.isStation && b.x > X_AMA && b.x < X_TSU;

const firstSeen = new Map();   // train -> 記録
const prevTid = new Map();
const prevBlk = new Map();
const appear = [], merges = [], diverges = [], vanish = [];

function related(t) {
    return t.startName === '宮原操' || t.dest === '宮原操';
}

function probe(g) {
    const now = g.currentTime;
    for (const t of g.trains) {
        if (t.state === 'finished') {
            if (prevBlk.has(t)) {
                const p = Object.assign({}, prevBlk.get(t));
                // 消えたときの位置 (同じ Tick のうちに進んでから消えることがあるので、列車の持つ位置を使う)
                const fb = tm.blocks[t.trackId] && tm.blocks[t.trackId][t.currBlockIndex];
                if (fb && fb.x !== -1000) { p.tid = t.trackId; p.b = fb; }
                if (p.destMiya) vanish.push({ at: hhmm(now), no: p.no, type: p.type, tid: p.tid, b: p.b, w: where(p.tid, p.b), bad: inOsakaStation(p.tid, p.b) });
                prevBlk.delete(t);
            }
            continue;
        }
        if (t.state === 'in_depot') { prevTid.delete(t); continue; }
        const bs = tm.blocks[t.trackId];
        const b = bs && bs[t.currBlockIndex];
        if (!b || b.x === -1000) continue;
        if (!firstSeen.has(t)) {
            const rec = { at: hhmm(now), no: t.trainNo, type: t.type, dest: t.dest, start: t.startName, tid: t.trackId, b,
                          w: where(t.trackId, b), stable: !!t.overnightStable || t.type === '留置', rel: related(t), dir: t.dir,
                          west: t.startName === '宮原操' && t.dir === -1 && miyaharaViaHoppo(t.dest, t.type) };
            firstSeen.set(t, rec);
            if (rec.rel) appear.push(rec);
        }
        const pt = prevTid.get(t);
        if (pt && pt !== t.trackId) {
            const pb = prevBlk.get(t);
            if (/Hoppo/.test(pt) && !/Hoppo/.test(t.trackId) && related(t))
                merges.push({ at: hhmm(now), no: t.trainNo, dest: t.dest, w: where(t.trackId, b), ok: betweenTsuAma(b) || (b.x > X_SHIN) });
            if (!/Hoppo/.test(pt) && /Hoppo/.test(t.trackId) && t.dest === '宮原操')
                diverges.push({ at: hhmm(now), no: t.trainNo, w: pb ? where(pt, pb.b) : '?', ok: !!pb && (betweenTsuAma(pb.b) || pb.b.x > X_SHIN) });
        }
        prevTid.set(t, t.trackId);
        prevBlk.set(t, { tid: t.trackId, b, no: t.trainNo, type: t.type, destMiya: t.dest === '宮原操' });
    }
}

// 4:00 → 翌 2:00
__run(22 * 3600, probe);

// 新大阪始発の上りの営業列車は、連絡線から新大阪のホームに据え付けて客扱いを始める (js/04-depots.js の miyaharaMainStartBlock)
const isSuetsuke = (r) => r.start === '宮原操' && r.dir === 1 && PASSENGER_TYPES.indexOf(r.type) >= 0 && r.w === '新大阪';
const badAppear = appear.filter(r => inOsakaStation(r.tid, r.b) && !r.stable && !isSuetsuke(r));
const badAppearDh = badAppear.filter(r => r.type === '回送' || r.type === '臨時');
const west = appear.filter(r => r.west);
const westBad = west.filter(r => !/Hoppo/.test(r.tid));
const mergeBad = merges.filter(m => !m.ok);
const divBad = diverges.filter(d => !d.ok);
const vanishBad = vanish.filter(v => v.bad);

const tally = {};
appear.forEach(r => { const k = r.w + (r.stable ? ' [留置]' : '') + ' ' + r.type; tally[k] = (tally[k] || 0) + 1; });
console.log('=== 宮原に関わる列車が最初に現れた場所 (' + appear.length + '本) ===');
Object.keys(tally).sort((a, b) => tally[b] - tally[a]).forEach(k => console.log('   ' + String(tally[k]).padStart(4) + '  ' + k));
console.log('=== 大阪・新大阪の駅の中に現れた列車 (' + badAppear.length + '本、うち回送・臨時 ' + badAppearDh.length + '本) ===');
badAppear.slice().sort((a, b) => (a.w === '大阪' ? 0 : 1) - (b.w === '大阪' ? 0 : 1)).slice(0, 15).forEach(r => console.log('   ' + r.at + ' ' + r.no + ' ' + r.type + ' ' + r.start + '→' + r.dest + ' ' + r.tid + ' ' + r.w));
console.log('=== 北方貨物線から本線へ出た場所 (' + merges.length + '本) ===');
const mt = {}; merges.forEach(m => { mt[m.w] = (mt[m.w] || 0) + 1; });
Object.keys(mt).forEach(k => console.log('   ' + String(mt[k]).padStart(4) + '  ' + k));
console.log('=== 本線から北方貨物線へ入った場所 (宮原操行き ' + diverges.length + '本) ===');
const dt = {}; diverges.forEach(m => { dt[m.w] = (dt[m.w] || 0) + 1; });
Object.keys(dt).forEach(k => console.log('   ' + String(dt[k]).padStart(4) + '  ' + k));
console.log('=== 宮原操行きが消えた場所 (' + vanish.length + '本) ===');
const vt = {}; vanish.forEach(m => { const k = m.tid + ' ' + m.w; vt[k] = (vt[k] || 0) + 1; });
Object.keys(vt).forEach(k => console.log('   ' + String(vt[k]).padStart(4) + '  ' + k));

console.log('\n=== 判定 ===');
check(appear.length >= 10, '宮原に関わる列車がある (' + appear.length + '本)');
check(badAppearDh.length === 0, '宮原の回送・臨時が大阪・新大阪の駅の中に現れない (違反 ' + badAppearDh.length + '本' +
      (badAppearDh[0] ? ' 例: ' + badAppearDh[0].no + ' ' + badAppearDh[0].w : '') + ')');
check(badAppear.length === 0, '宮原の列車が大阪・新大阪の駅の中に現れない (留置・新大阪始発の上りの据え付け ' + appear.filter(isSuetsuke).length + '本を除く) (違反 ' + badAppear.length + '本)');
check(west.length >= 3 && westBad.length === 0, '神戸・宝塚方への出区は北方貨物線に現れる (' + (west.length - westBad.length) + '/' + west.length + ')');
check(merges.length >= 3 && mergeBad.length === 0, '北方貨物線から本線へは塚本〜尼崎の駅間で出る (違反 ' + mergeBad.length + '/' + merges.length +
      (mergeBad[0] ? ' 例: ' + mergeBad[0].no + ' ' + mergeBad[0].w : '') + ')');
check(divBad.length === 0, '尼崎方から宮原へは塚本〜尼崎の駅間で北方貨物線に入る (違反 ' + divBad.length + '/' + diverges.length +
      (divBad[0] ? ' 例: ' + divBad[0].no + ' ' + divBad[0].w : '') + ')');
check(vanishBad.length === 0, '宮原操行きが大阪・新大阪の駅の中で消えない (違反 ' + vanishBad.length + '/' + vanish.length + ')');
console.log(fails.length ? ('\n不合格 ' + fails.length + '件') : '\nすべて合格');
