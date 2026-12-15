/* 運転本数の調整 (js/38z-capacity-control.js) あり・なしを、同じ種・同じ事象で比べる。
   使い方 (2つを別々に走らせて、出力を見比べる):
     node tools/harness.js --seed=20260922 tools/check_capacity_compare.js           (新しい運転整理)
     node tools/harness.js --seed=20260922 tools/check_capacity_compare.js --cap-off (従来の運転整理)
   事象: 07:40 人身事故 (見合わせ)・10:30 車両故障 (列車のトラブル)・14:00 人身事故。17:00 まで走らせる。 */
'use strict';
const CAP_OFF_ARG = __argv.indexOf("--cap-off") >= 0;
if (CAP_OFF_ARG) globalThis.__CAP_OFF = true;
__boot();
const H = (h) => Math.floor(game.currentTime / 86400) * 86400 + h * 3600;
const m = { samples: 0, stuck: 0, between: 0, maxGap: 0, gapSum: 0, waitW: 0, waitN: 0, late: 0 };
const incs = [];
const pass = (t) => t && t.trainNo && t.state !== 'finished' && t.state !== 'in_depot' && !['回送', '貨物', '特急'].includes(t.type);
function sample() {
    m.samples++;
    const tr = game.trains.filter(pass);
    tr.forEach(t => {
        if (!t.hasDeparted) return;
        if ((t.stuckTime || 0) >= 120) m.stuck++;
        let here = null; try { here = commStationName(game, t); } catch (e) { here = null; }
        if ((t.state === 'stopped' || t.state === 'holding' || t.stuckTime >= 60) && !here) m.between++;
        if ((t.delayTime || 0) >= 300) m.late++;
    });
    // 事象の線区の間隔 (同じ線路・同じ向きの列車どうしの閉塞数 × 約1分)
    incs.forEach(inc => {
        (typeof parallelTracks === 'function' ? parallelTracks(inc.trackId) : [inc.trackId]).forEach(tid => {
            [1, -1].forEach(d => {
                const L = tr.filter(t => t.trackId === tid && t.dir === d).map(t => t.currBlockIndex).sort((a, b) => a - b);
                if (L.length < 2) return;
                let s2 = 0, s1 = 0;
                for (let i = 1; i < L.length; i++) { const g = L[i] - L[i - 1]; s1 += g; s2 += g * g; if (g > m.maxGap) m.maxGap = g; }
                if (s1 > 0) { m.waitW += s2 / (2 * s1); m.waitN++; }
            });
        });
    });
}
function runTo(h) { while (game.currentTime < H(h)) { __run(60); sample(); } }
/* 起きる場所を固定する (両方の走らせ方で同じ線路・同じ駅付近の列車に起こす) */
function pin(track, stName) {
    const blks = game.trackMgr.blocks[track] || [];
    const sb = blks.find(b => b && b.x !== -1000 && isRealStationBlock(b) && blockStationName(b) === stName);
    const c = game.trains.filter(t => pass(t) && t.trackId === track && t.state === 'running' && t.hasDeparted)
        .sort((a, b) => Math.abs(a.currBlockIndex - sb.index) - Math.abs(b.currBlockIndex - sb.index))[0];
    return c ? { trackId: track, index: c.currBlockIndex, train: c } : null;
}
let preCap = null;
const fire = (h, id, track, st) => { runTo(h); if (!preCap) preCap = game.capCtl ? Object.assign({}, game.capCtl.stats) : {}; let inc = null;
    const base = game.incidents.pickLocation;
    game.incidents.pickLocation = function (type) { return pin(track, st) || base.call(this, type); }; for (let k = 0; k < 6 && !inc; k++) { inc = game.incidents.trigger(id); if (!inc) { __run(300); sample(); } } game.incidents.pickLocation = base; if (inc) incs.push(inc); return inc; };
const t0 = Date.now();
fire(7.67, 'jinshin', 'Up_Out', '高槻'); fire(10.5, 'syaryo', 'Fukuchi_Up', '川西池田'); fire(14, 'jinshin', 'Hanwa_Up', '鳳');
// 復旧までの時間: 障害が終わってから、その線区の5分以上遅れの列車が2本以下になるまで
const rec = {};
function trackRecovery() {
    incs.forEach(inc => {
        if (game.incidents.active.indexOf(inc) >= 0) return;
        const r = rec[inc.id] || (rec[inc.id] = { end: game.currentTime, done: null });
        if (r.done) return;
        const k = ccLineKey(inc.trackId);
        const late = game.trains.filter(t => pass(t) && ccLineKey(t.trackId) === k && (t.delayTime || 0) >= 300).length;
        if (late <= 2) r.done = game.currentTime;
    });
}
while (game.currentTime < H(17)) { __run(60); sample(); trackRecovery(); }
const recov = incs.map(i => rec[i.id] ? (rec[i.id].done ? Math.round((rec[i.id].done - rec[i.id].end) / 60) : '未回復') : '継続中');
const cc = game.capCtl;
console.log(JSON.stringify({
    mode: CAP_OFF_ARG ? '従来' : '新',
    places: incs.map(i => i.place),
    '動けない列車 (延べ分)': m.stuck, '駅間停車 (延べ分)': m.between, '5分以上遅れ (延べ分)': m.late,
    '最大の列車間隔 (閉塞≒分)': m.maxGap, '推定の平均待ち時間 (分)': Math.round(m.waitW / Math.max(1, m.waitN) * 10) / 10,
    'ダイヤ回復 (分)': recov, firstAt: incs.map(i => i.startedAt), '平常時 (最初の事象まで) の実施': preCap, cap: cc ? cc.stats : null, pHist: cc ? cc.pHist : null, center: game.center ? { connWait: game.center.stats.connWait, evac: game.center.stats.evac, sick: game.center.stats.sick } : null,
    sec: Math.round((Date.now() - t0) / 1000)
}, null, 1));
