/* ありえない線路の移り方 (ワープ) を見張る。
   使い方: node tools/harness.js --seed=20260922 tools/check_warp.js
   ・同じ駅の中で、上り側⇔下り側の線路へ移る … その番線から渡り線でつながっているときだけ
   ・外側線⇔内側線 (同じ向き) へ移る … 内外の渡り線のある駅 (SWITCHABLE_STATIONS) かそのすぐ外 (のど) だけ
     複々線の端 (西明石・草津) で内側線が終わるところは別
   ・発車の瞬間だけ反対側の番線に現れる (1刻みで行って戻る) … 0 */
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
__run(24 * 3600, (g) => {
    for (const t of g.trains) {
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
console.log('  渡り線のある所での移動: 上下 ' + sideOk + ' / 内外 ' + crossOk);
const total = keys.reduce((s, x) => s + x[1], 0);
console.log(total ? '\n不合格 ' + total + '件' : '\nすべて合格');
