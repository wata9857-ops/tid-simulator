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
     (灘止まりの下りは、着くときに大阪方の片渡りで上り内のホームへ入るしかない)
   ・同じ駅の同じ位置のまま番線 (番線名) が変わる … 0 (渡り線を通らない番線の移り。2026-12 利用者の指摘 芦屋 2番→1番)
   ・甲子園口止まりにした下りを 2番 (折返線) に入れ、向きを変えて上り内へ出ることを確かめる。
     2番に居る列車の行先は甲子園口より東 (尼崎・大阪方) だけ。行き止まりの方を向いたまま5分以上・2番に30分以上 は不合格
   ・人身事故を 芦屋〜甲南山手 の下り内側線で起こし (12時・2時間)、芦屋止まりにした下りが 2番・1番 のまま折り返すことを確かめる */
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
/* ---- 甲子園口の折返線・芦屋の折り返し */
const KIDX = STATION_MAP['甲子園口'];
const kosLog = { forced: 0, inStub: 0, turned: 0, leftUp: 0 };
const kosSeen = new Map();     // 列車 → { stubSince, deadSince, turned }
const ashLog = { inc: null, forced: 0, turned: 0 };
const ashSeen = new Set();
/* 駅の手前 1〜2駅を走る下りの普通を、その駅止まりにする */
function forceTerminate(g, st, tid) {
    const U = UNITS_PER_STATION, at = STATION_MAP[st] * U;
    const t = g.trains.find(x => x.trackId === tid && x.dir === -1 && x.type === '普通' && x.state === 'running' &&
        !x.serviceChange && x.dest !== st && (x.currBlockIndex - at) > 2 && (x.currBlockIndex - at) <= 2 * U);
    if (!t) return null;
    t.dest = st; t.nextAction = 'turnback'; t.isFinalStop = false;
    if (t.updateKoseiRoute) t.updateKoseiRoute();
    return t;
}
function forceAshiyaIncident(g) {
    const U = UNITS_PER_STATION;
    const idx = Math.round((STATION_MAP['芦屋'] + STATION_MAP['甲南山手']) / 2 * U);
    const orig = g.incidents.pickLocation;
    g.incidents.pickLocation = () => ({ train: null, trackId: 'Down_In', index: idx });
    const inc = g.incidents.trigger('jinshin');
    g.incidents.pickLocation = orig;
    if (inc) { inc.timer = Math.max(inc.timer, 120 * 60); inc.totalSec = Math.max(inc.totalSec, inc.timer); }
    ashLog.inc = inc;
}
let forcedAsh = false, nextKos = 9 * 3600, nextAsh = 12 * 3600 + 300;
__run(24 * 3600, (g) => {
    const hod = (g.currentTime / 3600) % 24, sod = g.currentTime % 86400;
    if (!forced && hod >= 8) { forced = true; forceNadaIncident(g); }
    if (!forcedAsh && hod >= 12) { forcedAsh = true; forceAshiyaIncident(g); }
    // 9〜16時に30分ごと、甲子園口止まりの下りを作る
    if (sod >= nextKos && sod < 16 * 3600) { nextKos = sod + 1800; const t = forceTerminate(g, '甲子園口', 'Down_In'); if (t) { kosLog.forced++; kosSeen.set(t, { forced: true }); } }
    // 障害のあいだ (12〜14時) に20分ごと、芦屋止まりの下りを作る
    if (sod >= nextAsh && sod < 14 * 3600) { nextAsh = sod + 1200; const t = forceTerminate(g, '芦屋', 'Down_In'); if (t) { ashLog.forced++; ashSeen.add(t); } }
    for (const t of g.trains) {
        // 事故のあとに灘止まりになった下り (大阪方から来る列車。灘の下りはホームのままでは大阪方へ渡れない)
        if (forced && t.dest === '灘' && t.dir === -1 && t.state !== 'finished' && !seenNada.has(t)) { seenNada.add(t); nadaLog.dest++; }
        adopt(t);
        if (t.state === 'finished' || t.state === 'in_depot') { prev.delete(t); continue; }
        const blks = g.trackMgr.blocks[t.trackId] || [];
        const b = blks[t.currBlockIndex];
        const st = b && isRealStationBlock(b) ? blockStationName(b) : null;
        const p = prev.get(t);
        const lbl = st && b ? platformLabelOf(st, t.trackId, b.lanes.indexOf(t)) : null;
        prev.set(t, { st, tid: t.trackId, idx: t.currBlockIndex, lanes: b && b.lanes, lbl });
        // 同じ駅の同じ位置のまま番線が変わる (渡り線を通らない番線の移り)
        if (p && st && p.st === st && p.idx === t.currBlockIndex && p.lbl && lbl && p.lbl !== lbl &&
            (STATION_PLATFORM_RULES[st] || {}).type !== 'yard' && !FREIGHT_TERMINALS[st] && !/^(Sid|Frt)_/.test(p.tid + t.trackId)) {
            const k = '駅の中で番線が飛んだ ' + st + ' ' + p.tid + ':' + p.lbl + '→' + t.trackId + ':' + lbl + ' ' + t.type + ' | ' + (t._tidStack || '');
            bad[k] = (bad[k] || 0) + 1;
        }
        // 甲子園口の折返線
        if (st === '甲子園口' && b && isStubLane('甲子園口', t.trackId, b.lanes.indexOf(t))) {
            let s = kosSeen.get(t); if (!s) { s = {}; kosSeen.set(t, s); }
            if (!s.stubSince) { s.stubSince = g.currentTime; if (s.forced) kosLog.inStub++; }
            if (t.dir === 1 || t.turnbackTrack === 'Up_In') { if (!s.turned) { s.turned = true; if (s.forced) kosLog.turned++; } }
            const deadEnd = t.dir === -1 && !t.turnbackTrack;
            if (deadEnd && t.dest !== '甲子園口') { s.deadSince = s.deadSince || g.currentTime; } else s.deadSince = 0;
            if (s.deadSince && g.currentTime - s.deadSince >= 300) { bad['甲子園口の2番で行き止まりの方の行先のまま5分 ' + t.type + ' ' + t.dest + '行き'] = 1; }
            if (g.currentTime - s.stubSince >= 1800) bad['甲子園口の2番に30分以上 ' + t.type + ' ' + t.trainNo + ' ' + t.dest + '行き dir=' + t.dir] = 1;
            const di = STATION_MAP[t.dest];
            if (t.dest !== '甲子園口' && (t.dir === 1 || t.turnbackTrack) && di !== undefined && di < KIDX) bad['甲子園口の2番の列車に西の行先 ' + t.dest] = 1;
        } else {
            const s = kosSeen.get(t);
            if (s && s.stubSince && !s.left) { s.left = true; if (s.forced && t.trackId === 'Up_In' && t.dir === 1) kosLog.leftUp++; }
        }
        if (ashSeen.has(t) && st === '芦屋' && t.dest !== '芦屋' && t.dir === 1) { ashSeen.delete(t); ashLog.turned++; }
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
console.log('  甲子園口止まりにした下り ' + kosLog.forced + '本 / 2番に入った ' + kosLog.inStub + ' / 2番で向きを変えた ' + kosLog.turned + ' / 上り内へ出た ' + kosLog.leftUp);
console.log('  人身事故 (12時・' + (ashLog.inc ? ashLog.inc.place : '起こせず') + '): 芦屋止まりにした下り ' + ashLog.forced + '本 / 芦屋で折り返した ' + ashLog.turned + '本');
if (!kosLog.inStub) bad['甲子園口の2番に入った列車が無い'] = 1;
else if (kosLog.leftUp < kosLog.inStub - 1) bad['甲子園口の2番から上り内へ出ない列車がある (' + kosLog.leftUp + '/' + kosLog.inStub + ')'] = 1;
if (!ashLog.turned) bad['芦屋で折り返した列車が無い'] = 1;
if (!nadaLog.inc) bad['人身事故を起こせなかった'] = 1;
else if (!nadaLog.dest) bad['人身事故で灘止まりが起きなかった'] = 1;
const total = keys.reduce((s, x) => s + x[1], 0);
console.log(total ? '\n不合格 ' + total + '件' : '\nすべて合格');
