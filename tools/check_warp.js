/* ありえない線路の移り方 (ワープ) を見張る。
   使い方: node tools/harness.js --seed=20260922 tools/check_warp.js
   ・同じ駅の中で、上り側⇔下り側の線路へ移る … その番線から渡り線でつながっているときだけ
   ・外側線⇔内側線 (同じ向き) へ移る … 内外の渡り線のある駅 (SWITCHABLE_STATIONS) かそのすぐ外 (のど) だけ
     複々線の端 (西明石・草津) で内側線が終わるところは別
   ・発車の瞬間だけ反対側の番線に現れる (1刻みで行って戻る) … 0
   ・上下の線路へ渡るのは、渡る向きに形の合う渡り線があるのどだけ (2026-12 利用者の指摘 ⑦ 灘)
       着くときに渡る (反対側のホームへ入る) … 着く側ののどに「着いて渡れる」形 (STATION_CROSSOVER_THROAT の "a")
       ホームで向きを変えて出るときに渡る … 着いた側ののどに「来た方へ渡れる」形 ("d")
       渡る場所が駅の正しい側 (着くときは駅の手前・出るときは駅の先) であること
     --tid を付けると、この表が Super-TID の配線 (TID_JUNCTIONS の形と置く場所) と合っているかも見る
   ・人身事故を 摩耶〜三ノ宮 の下り内側線で起こし (8時・2時間)、灘止まりの下りの折り返しを起こして確かめる
     (灘止まりの下りは、着くときに大阪方の片渡りで上り内のホームへ入るしかない) */
'use strict';
__boot();
const MAIN = /^(Up|Down)_(In|Out)$/;
const side = (tid) => /^Up_|_Up$/.test(tid) ? 'U' : (/^Down_|_Down$/.test(tid) ? 'D' : '?');
const proto = Train.prototype;
Object.defineProperty(proto, 'trackId', {
    configurable: true,
    get() { return this._tid; },
    set(v) { if (this._tid && this._tid !== v) this._tidStack = new Error().stack.split('\n').slice(2, 5).map(s => s.trim().replace(/\(.*[\/]js[\/]/, '(')).join(' < '); this._tid = v; }
});
const adopt = (t) => { if (Object.prototype.hasOwnProperty.call(t, 'trackId')) { const v = t.trackId; delete t.trackId; t._tid = v; } };
game.trains.forEach(adopt);
const prev = new Map(); const bad = {}; let crossOk = 0, sideOk = 0;
const qEnd = (i) => i === STATION_MAP['西明石'] || i === STATION_MAP['草津'];
function nearSwitchable(blks, idx) {
    for (let k = -3; k <= 3; k++) {
        const b = blks[idx + k];
        if (b && isRealStationBlock(b)) {
            const n = blockStationName(b);
            if (SWITCHABLE_STATIONS.indexOf(n) >= 0 || qEnd(b.stationIdx) || STATION_REVERSE_BY_CROSSOVER[n]) return n;
        }
    }
    return null;
}
/* ---- のどの渡り線の表と Super-TID の配線の照合 (--tid のときだけ) */
if (typeof TID_JUNCTIONS !== 'undefined') {
    let n = 0;
    for (const st in STATION_CROSSOVER_THROAT) {
        const def = TID_JUNCTIONS[st];
        const cap = { up: '', down: '' };
        ((def && def.crossovers) || []).forEach(c => {
            const d0 = trackDirOf(c[0]), d1 = trackDirOf(c[1]);
            if (!d0 || !d1 || d0 === d1) return;
            // 画面では下りの線路が上 (TID_ROWS)。"l" は左上→右下・"r" は右上→左下
            const want = c[3] ? c[3] : (c[2] === 'x' ? 'B' : 'L');
            (want === 'B' ? ['L', 'R'] : [want]).forEach(sd => {
                const k = sd === 'L' ? 'down' : 'up';
                if (c[2] === 'x' || c[2] === 'l') if (cap[k].indexOf('a') < 0) cap[k] = 'a' + cap[k];
                if (c[2] === 'x' || c[2] === 'r') if (cap[k].indexOf('d') < 0) cap[k] += 'd';
            });
        });
        const tb = STATION_CROSSOVER_THROAT[st];
        ['up', 'down'].forEach(k => {
            if (tb[k] !== cap[k]) { n++; const key = 'のどの渡り線の表が配線と違う ' + st + ' ' + k + ' 表=' + tb[k] + ' 配線=' + cap[k]; bad[key] = 1; }
        });
    }
    console.log('  のどの渡り線の表と Super-TID の配線: ' + (n ? n + '件の食い違い' : '一致'));
}

/* ---- 渡った場所の駅 (駅の中か、すぐ外ののど) */
function stationNear(blks, idx) {
    for (let k = 0; k <= UNITS_PER_STATION; k++) {
        for (const s of [1, -1]) {
            const b = blks[idx + s * k];
            if (b && b.x !== -1000 && isRealStationBlock(b)) return { name: blockStationName(b), idx: idx + s * k };
        }
    }
    return null;
}
let throatOk = 0;
/* ---- 人身事故で灘止まりを起こす */
const nadaLog = { dest: 0, crossArr: 0, turned: 0, inc: null };
globalThis.__CROSS_LOG = [];
const seenNada = new Set();
function forceNadaIncident(g) {
    const U = UNITS_PER_STATION;
    const idx = Math.round((STATION_MAP['摩耶'] + STATION_MAP['三ノ宮']) / 2 * U);
    const blks = g.trackMgr.blocks['Down_In'];
    let at = idx;
    while (blks[at] && blks[at].x === -1000 && at > idx - U) at--;
    const cand = g.trains.find(t => t.trackId === 'Down_In' && Math.abs(t.currBlockIndex - at) <= 2 && t.state === 'running') || null;
    const orig = g.incidents.pickLocation;
    g.incidents.pickLocation = () => ({ train: cand, trackId: 'Down_In', index: cand ? cand.currBlockIndex : at });
    const inc = g.incidents.trigger('jinshin');
    g.incidents.pickLocation = orig;
    if (inc) { inc.timer = Math.max(inc.timer, 120 * 60); inc.totalSec = Math.max(inc.totalSec, inc.timer); }
    nadaLog.inc = inc;
}
let forced = false;
__run(24 * 3600, (g) => {
    if (!forced && ((g.currentTime / 3600) % 24) >= 8) { forced = true; forceNadaIncident(g); }
    for (const t of g.trains) {
        // 事故のあとに灘止まりになった下り (大阪方から来る列車。灘の下りはホームのままでは大阪方へ渡れない)
        if (forced && t.dest === '灘' && t.dir === -1 && t.state !== 'finished' && !seenNada.has(t)) { seenNada.add(t); nadaLog.dest++; }
        adopt(t);
        if (t.state === 'finished' || t.state === 'in_depot') { prev.delete(t); continue; }
        const blks = g.trackMgr.blocks[t.trackId] || [];
        const b = blks[t.currBlockIndex];
        const st = b && isRealStationBlock(b) ? blockStationName(b) : null;
        const p = prev.get(t);
        prev.set(t, { st, tid: t.trackId, idx: t.currBlockIndex, lanes: b && b.lanes });
        if (!p || p.tid === t.trackId || !MAIN.test(p.tid) || !MAIN.test(t.trackId)) continue;
        if (side(p.tid) !== side(t.trackId)) {
            // 上下の移動: 駅の中で、反対側の番線へ
            if (p.st && st && p.st === st && p.lanes !== (b && b.lanes) && (STATION_PLATFORM_RULES[st] || {}).type !== 'yard' && !FREIGHT_TERMINALS[st]) {
                const k = '上下の番線へ瞬間移動 ' + st + ' ' + p.tid + '→' + t.trackId + ' | ' + (t._tidStack || '');
                bad[k] = (bad[k] || 0) + 1;
            } else sideOk++;
            // のどの渡り線の向き: 渡る前の線路の向きに進んでいれば「着いて渡る」、逆なら「向きを変えて出る」
            const near = (p.st ? { name: p.st, idx: p.idx } : null) || stationNear(blks, t.currBlockIndex);
            if (near && STATION_CROSSOVER_THROAT[near.name] && (STATION_PLATFORM_RULES[near.name] || {}).type !== 'yard') {
                const kind = t.dir === trackDirOf(p.tid) ? 'arrive' : 'depart';
                const okForm = crossoverThroatAllows(near.name, p.tid, kind);
                const stIdx = (stationNear(blks, t.currBlockIndex) || near).idx;
                const rel = (t.currBlockIndex - stIdx) * t.dir;
                const okSide = kind === 'arrive' ? rel <= 0 : rel >= 0;
                if (!okForm || !okSide) {
                    const k = 'のどの渡り線が無い向きへ渡った ' + near.name + ' ' + (kind === 'arrive' ? '着' : '発') + ' ' + p.tid + '→' + t.trackId +
                        (okForm ? ' (駅の反対側で渡った)' : '') + ' ' + t.type + ' | ' + (t._tidStack || '');
                    bad[k] = (bad[k] || 0) + 1;
                } else throatOk++;
                if (near.name === '灘' && t.dest !== '灘') nadaLog.turned++;
            }
        } else {
            // 内外の移動 (同じ向き)
            const near = nearSwitchable(blks, t.currBlockIndex);
            if (!near) {
                const k = '内外のワープ ' + (st || ('駅間 ' + (p.st || '') + ' idx' + t.currBlockIndex)) + ' ' + p.tid + '→' + t.trackId + ' ' + t.type + ' | ' + (t._tidStack || '');
                bad[k] = (bad[k] || 0) + 1;
            } else crossOk++;
        }
    }
});
const keys = Object.entries(bad).sort((a, b) => b[1] - a[1]);
keys.slice(0, 40).forEach(([k, v]) => console.log('  NG ' + v + ' ' + k));
console.log('  渡り線のある所での移動: 上下 ' + sideOk + ' / 内外 ' + crossOk + ' / のどの向きを確かめた上下の渡り ' + throatOk);
nadaLog.crossArr = globalThis.__CROSS_LOG.filter(x => x.st === '灘' && seenNada.has(x.t)).length;
console.log('  人身事故 (8時・' + (nadaLog.inc ? nadaLog.inc.place : '起こせず') + '): 灘止まりになった下り ' + nadaLog.dest + '本 / 灘で反対側のホームへ着いた ' + nadaLog.crossArr + '本 / 灘で上下を渡った ' + nadaLog.turned + '回');
if (!nadaLog.inc) bad['人身事故を起こせなかった'] = 1;
else if (!nadaLog.dest) bad['人身事故で灘止まりが起きなかった'] = 1;
const total = keys.reduce((s, x) => s + x[1], 0);
console.log(total ? '\n不合格 ' + total + '件' : '\nすべて合格');
