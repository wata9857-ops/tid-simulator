/* 行先・進路が「線路の上でたどり着けるか」を総点検する (利用者の指摘 2026-12)。
   使い方: node tools/harness.js --seed=20260922 tools/check_reachability.js [--static] [--hours=24]

   ■ なぜ要るか
     渡り線の無い所で線路を移らない (ワープしない) ようにしたあと、行先・進路の決め方が追いついていなかった。
       ・甲子園口の2番 (行き止まりの折返線) に居る列車が「回送 西明石行き」(行き止まりの方) になって動けなくなった
       ・神戸へ向かう回送が外側線を走り、神戸で内側線へ移れずに消えた
     どちらも「その場所・その線路からは物理的に行けない行先・番線」を付けたのが原因。

   ■ 何を見るか
     このツールは、ゲームの判定 (canReach など) とは別に、線路のブロックと転てつ器の表
     (SWITCHABLE_STATIONS・STATION_REVERSE_BY_CROSSOVER・STATION_ROUTES・STATION_STUB_LANES・SIDINGS・分岐駅) から
     「前へ進むだけでどの駅のどの線路に着けるか」を自分で探す (幅優先探索)。
     1. 静的 (--static だけでも走る): 全駅 × 線路 × 番線 × 向き で、
          ・その場所で付きうる行先 (getDestination・fallbackTerminal・nearestDepotAhead・nextReversibleAhead) にたどり着けるか
          ・着いた先で必要な動き (折り返し・入区) ができる線路に着けるか
          ・行き止まりの番線で、行き止まりの向きの行先を付けないか
     2. 動的: 1日走らせて
          (i)   15分を超えて同じ位置から動けない列車 (輸送障害・抑止のときは別に数える)
          (ii)  車両所・線区の端・貨物ターミナル以外での消滅
          (iii) いまの位置・向き・線路からたどり着けない行先 (または着いても折り返せない・入区できない行先) が付いた列車 */
'use strict';
const ARGV = (typeof __argv !== 'undefined' && __argv) || [];
const STATIC_ONLY = ARGV.indexOf('--static') >= 0;
const HOURS = (() => { const a = ARGV.find(x => /^--hours=/.test(x)); return a ? Number(a.split('=')[1]) : 24; })();
__boot();
const g = game, tm = g.trackMgr;
const MAIN = /^(Up|Down)_(In|Out)$/;
const U = UNITS_PER_STATION;

/* ------------------------------------------------------------------ 線路の探索 (ゲームの判定とは独立) */
const blk = (tid, i) => { const b = (tm.blocks[tid] || [])[i]; return b && b.x !== -1000 ? b : null; };
const stOf = (b) => (b && isRealStationBlock(b)) ? blockStationName(b) : null;
const IDX = (n) => STATION_MAP[n];
/** その駅のブロックで、同じ向きのまま移れる線路 (渡り線・分岐) */
function lateral(tid, b, opts) {
    const out = [];
    const st = stOf(b);
    const d = trackDirOf(tid);
    const i = b.index;
    const si = b.stationIdx;
    const freightish = opts && (opts.type === '貨物' || opts.dest === '宮原操');
    if (st) {
        // 内側線⇔外側線 (同じ向き) … 内外の渡り線のある駅だけ
        if (MAIN.test(tid) && SWITCHABLE_STATIONS.indexOf(st) >= 0) {
            const o = tid.indexOf('In') >= 0 ? tid.replace('In', 'Out') : tid.replace('Out', 'In');
            if (blk(o, i)) out.push(o);
        }
        // 尼崎 … JR宝塚線・JR東西線
        if (si === IDX('尼崎')) {
            if (tid === 'Fukuchi_Up') out.push('Up_In', 'Up_Out', 'Tozai_Up');
            if (d === 1 && MAIN.test(tid)) out.push('Tozai_Up');
            if (d === -1 && MAIN.test(tid)) out.push('Fukuchi_Down');
            if (tid === 'Tozai_Down') out.push('Down_In', 'Fukuchi_Down');
        }
        // 山科 … 湖西線
        if (si === IDX('山科')) {
            if (tid === 'Kosei_Down') out.push('Down_In', 'Down_Out');
            if (d === 1 && MAIN.test(tid)) out.push('Kosei_Up');
        }
        // 近江塩津 … 湖西線
        if (si === IDX('近江塩津')) {
            if (tid === 'Kosei_Up') out.push('Up_Out');
            if (d === -1 && MAIN.test(tid)) out.push('Kosei_Down');
        }
        // 相生 … 赤穂線 (番線を共有)
        if (si === AKO_JUNCTION_IDX) {
            if (tid === 'Ako_Up') out.push('Up_Out');
            if (tid === 'Down_Out') out.push('Ako_Down');
        }
    }
    /* 2026-12 の新しい線区どうし (と草津の本線⇔草津線) の直通・向きの変わる乗り移り (js/03-stations.js の
       LINE_JUNCTIONS・LINE_TURNS。ゲームでは js/12-train-move.js の move が行先で選ぶ)。
       行先が分かっているときはその行先で移る直通だけ、分からないとき (静的な点検) はすべてたどる (lineReachable と同じ)。
       乗り移りの先は反対向きの線路だが、探索は線路の向きで進むのでそのまま足せばよい */
    if (si !== undefined && typeof LINE_JUNCTIONS !== 'undefined') {
        const dest = opts && opts.dest ? opts.dest : null;   // move と同じく、列車の行先そのもので選ぶ
        LINE_JUNCTIONS.forEach(j => { if (j.at === si && j.from === tid && (!dest || j.dests.indexOf(dest) >= 0)) out.push(j.to); });
        LINE_TURNS.forEach(u => { if (u.at === si && u.from === tid && (!dest || !u.dests || u.dests.indexOf(dest) >= 0)) out.push(u.to); });
    }
    // 北方貨物線 (塚本〜尼崎の駅間・茨木・新大阪の先)
    if (tid === 'Up_Out' && freightish && (isTsukamotoAmagasakiGap(b) || si === W(37))) out.push('Up_Hoppo');
    if (tid === 'Up_Hoppo' && si >= W(43) && si <= W(44)) out.push('Up_Out');
    if (tid === 'Down_Out' && opts && opts.type === '貨物' && si === W(44)) out.push('Down_Hoppo');
    if (tid === 'Down_Hoppo' && (isTsukamotoAmagasakiGap(b) || si === W(36))) out.push('Down_Out');
    return out.filter(x => tm.blocks[x]);
}
/**
 * いまの位置から、前へ進むだけで着ける駅と線路。
 *   start … { tid, idx, lane, depart }  depart = 発車のときに入る線路 (turnbackTrack)
 *   戻り値 Map<駅名, Set<線路>>  (宮原操は新大阪の京都方の連絡線の分岐を通れば着く)
 */
const _fwdCache = new Map();
/** 新しい線区の直通・乗り移りの行先 (これに入らない行先の列車は、行先の条件のある直通をどれも通らない) */
const JUNCTION_DESTS = new Set();
if (typeof LINE_JUNCTIONS !== 'undefined') LINE_JUNCTIONS.concat(LINE_TURNS).forEach(j => (j.dests || []).forEach(d => JUNCTION_DESTS.add(d)));
function forwardReach(start, opts) {
    const ck = start.tid + '|' + start.idx + '|' + start.lane + '|' + (start.depart || '') + '|' + ((opts && (opts.type === '貨物' || opts.dest === '宮原操')) ? 'F' : '') +
        '|' + (opts && opts.dest ? (JUNCTION_DESTS.has(opts.dest) ? opts.dest : '#') : '');   // 直通は行先で選ぶ (lateral)
    if (_fwdCache.has(ck)) return _fwdCache.get(ck);
    const r = _forwardReach(start, opts);
    if (_fwdCache.size > 20000) _fwdCache.clear();
    _fwdCache.set(ck, r);
    return r;
}
function _forwardReach(start, opts) {
    const res = new Map();
    const add = (n, tid) => { if (!n) return; if (!res.has(n)) res.set(n, new Set()); res.get(n).add(tid); };
    const seen = new Set();
    const q = [];
    const b0 = (tm.blocks[start.tid] || [])[start.idx];
    if (!b0) return res;
    const st0 = stOf(b0);
    // 出発の線路
    let exits;
    if (start.depart && start.depart !== start.tid) exits = [start.depart];
    else {
        exits = [start.tid].concat(lateral(start.tid, b0, opts));
        // 行き止まりの折返線 (甲子園口の2番) は、行き止まりの向きへは出られない
        const stub = st0 && STATION_STUB_LANES[st0];
        if (stub && trackDirOf(start.tid) === stub.deadEnd && isStubLane(st0, start.tid, start.lane)) exits = [];
        // 進路の表 (STATION_ROUTES) で、いまの番線から出られる線路だけ
        if (st0 && start.lane >= 0) exits = exits.filter(x => x === start.tid ? canDepartTo(st0, start.tid, start.lane, x) || !stationRouteLanes(st0, x, 'depart') : canDepartTo(st0, start.tid, start.lane, x));
    }
    if (st0) exits.forEach(x => add(st0, x));
    for (const x of exits) {
        const d = trackDirOf(x);
        if (!d) continue;
        const nb = blk(x, start.idx + d);
        if (nb && !seen.has(x + '|' + nb.index)) { seen.add(x + '|' + nb.index); q.push([x, nb.index]); }
    }
    while (q.length) {
        const [tid, i] = q.shift();
        const b = blk(tid, i);
        if (!b) continue;
        const st = stOf(b) || b.hoppoStationName || null;
        if (st) add(st, tid);
        if (MAIN.test(tid) && i === miyaharaJunctionIndex()) add('宮原操', tid);
        const cands = [tid].concat(lateral(tid, b, opts));
        for (const x of cands) {
            if (x !== tid && st) add(st, x);
            const d = trackDirOf(x);
            if (!d) continue;
            const nb = blk(x, i + d);
            if (!nb) continue;
            const k = x + '|' + nb.index;
            if (seen.has(k)) continue;
            seen.add(k); q.push([x, nb.index]);
        }
    }
    return res;
}
/** その駅・線路・番線で向きを変えられるか (渡り線・引上線・車両基地・単線の1線の駅・上下共有の番線) */
function reversibleAt(st, tid, lane) {
    if (!st) return false;
    if (DEPOTS[st] || (STATION_PLATFORM_RULES[st] || {}).type === 'yard' || st === '向日町操' || st === '宮原操') return true;
    if (STATION_REVERSE_SINGLE_LINE[st]) return true;
    if (canUseDrawUp(st, tid, lane)) return true;
    const sd = SIDINGS[st];
    if (sd && sd.from.indexOf(tid) >= 0 && (!sd.labels || sd.labels.indexOf(platformLabelOf(st, tid, lane)) >= 0)) return true;
    const d = trackDirOf(tid);
    const b = (tm.blocks[tid] || []).find(x => x.x !== -1000 && stOf(x) === st);
    if (!b) return false;
    for (const o of Object.keys(tm.blocks)) {
        if (trackDirOf(o) !== -d) continue;
        const ob = blk(o, b.index);
        if (!ob || stOf(ob) !== st) continue;
        if (oppositeTrackLinked(st, tid, lane, o, b.lanes, ob.lanes)) return true;
    }
    return false;
}
const _revCache = new Map();
function reversibleOnTrack(st, tid) {
    const ck = st + '|' + tid;
    if (!_revCache.has(ck)) _revCache.set(ck, _reversibleOnTrack(st, tid));
    return _revCache.get(ck);
}
function _reversibleOnTrack(st, tid) {
    const b = (tm.blocks[tid] || []).find(x => x.x !== -1000 && stOf(x) === st);
    if (!b) return false;
    for (let l = 0; l < b.lanes.length; l++) {
        if (!canArriveAt(st, tid, l)) continue;
        if (reversibleAt(st, tid, l)) return true;
    }
    return false;
}
/* trackId … 新しい線区の線路の列車は、新しい線区の駅 (奈良・関西空港 …) へ線路図の中で着く (lineEndForBeyond の第2引数) */
const lineEndName = (dest, trackId) => (typeof lineEndForBeyond === 'function' && lineEndForBeyond(dest, trackId)) || dest;
const isDepotName = (n) => !!DEPOTS[n] || n === '宮原操' || n === '向日町操';

/**
 * その列車の行先が、いまの位置から物理的に行けて、着いた先で必要な動きができるか。
 * 問題が無ければ null、あれば理由の文字列。
 */
function judge(t) {
    if (!t.dest || t.type === '貨物' || t.workTrain) return null;
    if (isSidingTrack(t.trackId) || isFreightTerminalTrack(t.trackId)) return null;
    const b = (tm.blocks[t.trackId] || [])[t.currBlockIndex];
    if (!b || b.x === -1000) return null;
    const here = stOf(b);
    const dest = lineEndName(t.dest, t.trackId);
    const opts = { type: t.type, dest: t.dest };
    // 当駅止まり (着いている)
    if (here && here === dest) return null;
    if (STATION_MAP[dest] === undefined && !isDepotName(dest) && !FREIGHT_TERMINALS[dest]) return null;   // 線路図の外
    const r = forwardReach({ tid: t.trackId, idx: t.currBlockIndex, lane: t.lane, depart: t.turnbackTrack || null }, opts);
    if (!r.has(dest)) {
        const stub = here && STATION_STUB_LANES[here] && isStubLane(here, t.trackId, t.lane) && t.dir === STATION_STUB_LANES[here].deadEnd && !t.turnbackTrack;
        return stub ? '行き止まりの番線から行き止まりの向き' : '前方に行先が無い';
    }
    // 着いた先で必要な動き
    const arrive = [...r.get(dest)];
    const sc = t.serviceChange && t.serviceChange.at === dest ? t.serviceChange : null;
    if (sc) {
        const wd = g.ops.directionFor(dest, sc.dest);
        if (wd && wd !== t.dir && !arrive.some(x => reversibleOnTrack(dest, x))) return '送り込み先で折り返せる線路に着けない (' + arrive.join('/') + ')';
        return null;
    }
    if (t.type === '回送' && t.nextAction === 'depot' && !isDepotName(t.dest) && !FREIGHT_TERMINALS[t.dest] && !lineEndForBeyond(t.dest, t.trackId)) {
        // 車両所でない駅への回送は、着いたら折り返すか、入区先へ延長しないと消える
        if (!arrive.some(x => reversibleOnTrack(dest, x))) return '回送の行先が車両所でなく、折り返せる線路にも着けない (' + arrive.join('/') + ')';
    }
    if (['普通', '快速', '新快速'].indexOf(t.type) >= 0 && t.nextAction === 'turnback' && !DEPOTS[dest]) {
        if (!arrive.some(x => reversibleOnTrack(dest, x))) return '終着駅で折り返せる線路に着けない (' + arrive.join('/') + ')';
    }
    return null;
}

const fails = [];
function ok(c, msg, extra) { console.log((c ? '  OK   ' : '  NG   ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails.push(msg); }

/* ------------------------------------------------------------------ 1. 静的 */
/* 新しい線区 (2026-12) の線路の列車に付けうる行先。新しい線区の線路でなければ null (点検を絞らない)。
   getDestination・fallbackTerminal・nearestDepotAhead は、新しい線区の線路でも本線の行先 (京都・高槻・宮原操 …) を返す
   (線区の担当が足すまで、新しい線区の列車の行先の決め方が無い)。その組み合わせは本線の列車には起きないので点検しない。
   付けうる行先 = その線区の駅
                + 直通・乗り移り (LINE_JUNCTIONS・LINE_TURNS) でつながった新しい線区の駅のうち、本線・既存の線区に同じ名前の駅が無いもの
                  (阪和線の列車の「京都」は本線の京都で、奈良線の京都ではない)
                + その線区から出る直通の行先 (大和路線→奈良線の京都、草津線→本線の京都方 など)。
   はるか・くろしお の本線の行先 (HARUKA_MAIN_DESTS。新大阪より先) は Phase 2 なのでまだ入れない */
const _newLineDests = new Map();
let _oldNames = null;
function newLineDestsOf(tid) {
    const L0 = branchLineOfTrack(tid);
    if (!L0 || !L0.isNew) return null;
    if (_newLineDests.has(L0.key)) return _newLineDests.get(L0.key);
    const isNewTrack = (x) => { const L = branchLineOfTrack(x); return !!(L && L.isNew); };
    if (!_oldNames) {
        _oldNames = new Set();
        for (const x in tm.blocks) if (!isNewTrack(x)) tm.blocks[x].forEach(b => { if (stOf(b)) _oldNames.add(stOf(b)); });
    }
    const links = LINE_JUNCTIONS.concat(LINE_TURNS).filter(j => isNewTrack(j.from) && isNewTrack(j.to));
    const comp = new Set([L0.key]);
    for (let grew = true; grew;) {
        grew = false;
        links.forEach(j => {
            const a = branchLineOfTrack(j.from).key, b = branchLineOfTrack(j.to).key;
            if (comp.has(a) !== comp.has(b)) { comp.add(a); comp.add(b); grew = true; }
        });
    }
    const out = new Set();
    comp.forEach(k => { const L = BRANCH_LINE_BY_KEY[k]; for (const i in L.stations) if (k === L0.key || !_oldNames.has(L.stations[i])) out.add(L.stations[i]); });
    LINE_JUNCTIONS.forEach(j => { if (branchLineOfTrack(j.from) === L0) j.dests.forEach(d => out.add(d)); });
    _newLineDests.set(L0.key, out);
    return out;
}
function staticCheck() {
    console.log('■ 静的な点検 (全駅 × 線路 × 番線 × 向き)');
    const bad = {};
    const note = (k) => { bad[k] = (bad[k] || 0) + 1; };
    const tids = Object.keys(tm.blocks).filter(x => !/^Sid_|^Frt_|Hoppo/.test(x));
    let cells = 0;
    for (const tid of tids) {
        const blks = tm.blocks[tid];
        for (const b of blks) {
            const st = stOf(b);
            if (!st) continue;
            for (let lane = 0; lane < b.lanes.length; lane++) {
                if (!canArriveAt(st, tid, lane)) continue;
                const lb = platformLabelOf(st, tid, lane) || String(lane);
                for (const type of ['普通', '回送']) {
                    cells++;
                    const fake = { type: type, dir: trackDirOf(tid), trackId: tid, currBlockIndex: b.index, lane: lane, vehicles: [], turnbackTrack: null, nextAction: type === '回送' ? 'depot' : 'turnback' };
                    const r = forwardReach({ tid: tid, idx: b.index, lane: lane }, { type: type });
                    // 前方の行先の候補
                    const cand = new Set();
                    if (type === '普通') {
                        for (let k = 0; k < 12; k++) { try { const d = g.spawner.getDestination('普通', fake.dir, st, tid); if (d && d !== st) cand.add(d); } catch (e) {} }
                        try { cand.add(g.spawner.fallbackTerminal(fake.dir, st, tid)); } catch (e) {}
                    } else {
                        const nd = g.ops.nearestDepotAhead(fake, st);
                        if (nd && nd.ahead) cand.add(nd.name);
                    }
                    cand.delete(st);
                    // 新しい線区の線路では、その線区の列車に付けうる行先だけ (newLineDestsOf)
                    const allow = newLineDestsOf(tid);
                    if (allow) for (const d of [...cand]) if (!allow.has(d)) cand.delete(d);
                    for (const d of cand) {
                        const dn = lineEndName(d, tid);
                        if (STATION_MAP[dn] === undefined && !isDepotName(dn)) continue;
                        if (!r.has(dn)) { note(st + ' ' + tid + ' ' + lb + '番 ' + type + ' → ' + d + ' に前方から行けない'); continue; }
                        if (type === '普通' && !DEPOTS[dn] && ![...r.get(dn)].some(x => reversibleOnTrack(dn, x)) && !lineEndForBeyond(d, tid))
                            note(st + ' ' + tid + ' ' + lb + '番 普通 → ' + d + ' に着いても折り返せない線路にしか着けない');
                    }
                    // 行き止まりの番線
                    const stub = STATION_STUB_LANES[st];
                    if (stub && isStubLane(st, tid, lane) && trackDirOf(tid) === stub.deadEnd && r.size > 1)
                        note(st + ' ' + tid + ' ' + lb + '番 行き止まりの向きへ進める (探索の誤り)');
                }
            }
        }
    }
    const ks = Object.entries(bad).sort((a, b) => b[1] - a[1]);
    ks.slice(0, 60).forEach(([k, v]) => console.log('    ' + k + (v > 1 ? ' ×' + v : '')));
    console.log('  点検した組み合わせ ' + cells + ' / 問題 ' + ks.length + '種類');
    return ks.length;
}
/* 静的な点検は getDestination・nearestDepotAhead を何度も呼び、乱数とゲームの状態 (行先の振り分けの数え方など) を動かす。
   点検する組み合わせの数 (線区を足すと増える) で後の1日の動きがずれ、--seed をそろえても動的な結果を前と比べられなかった
   (2026-12 新線を有効にしたとき、新線の列車が1本も走らないのに動的の不合格が増減した)。
   そこで 1日走らせるときは動的を先に、静的を後に回し、静的は自分の乱数で引く (結果が走らせ方によらない) */
function runStatic() {
    const rnd = Math.random;
    let a = 20261208;
    Math.random = () => { a = (a * 1103515245 + 12345) >>> 0; return a / 4294967296; };
    try { return staticCheck(); } finally { Math.random = rnd; }
}

/* ------------------------------------------------------------------ 2. 動的 */
if (STATIC_ONLY) {
    const staticBad = runStatic();
    console.log(staticBad ? '\n不合格 (静的) ' + staticBad + '種類' : '\nすべて合格');
} else {
    console.log('■ 1日走らせる (' + HOURS + '時間)');
    const removed = {}, stuck = {}, unreach = {};
    let removedOk = 0;
    const origRemove = Train.prototype.remove;
    Train.prototype.remove = function () {
        const b = (tm.blocks[this.trackId] || [])[this.currBlockIndex];
        const st = b ? (stOf(b) || b.hoppoStationName) : null;
        const stack = new Error().stack.split('\n').slice(2, 5).map(s => s.trim().replace(/^at /, '').replace(/\(.*[\/\\]js[\/\\]/, '(').replace(/\(evalmachine[^)]*\)/, '')).join(' < ');
        let legit = this.state === 'in_depot' || !!this.workRun || !b || b.x === -1000 ||
            this.type === '貨物' || (st && isDepotName(depotKeyOf(st))) || isFreightTerminalTrack(this.trackId) ||
            /enterMiyaharaLink/.test(stack) || (this.lineEndAhead && this.lineEndAhead()) ||
            (b && !isRealStationBlock(b) && (this.currBlockIndex + this.dir < 0 || !(tm.blocks[this.trackId] || [])[this.currBlockIndex + this.dir]));
        if (legit) removedOk++;
        else {
            const k = (st || '駅間') + ' ' + this.trackId + ' ' + (st ? (platformLabelOf(st, this.trackId, this.lane) || this.lane) + '番' : '') + ' ' + this.type + ' ' + (this.dest || '') + '行 | ' + stack;
            removed[k] = (removed[k] || 0) + 1;
        }
        return origRemove.apply(this, arguments);
    };
    const pos = new Map();
    const lastJudge = new Map();
    __run(HOURS * 3600, (gg) => {
        const now = gg.currentTime;
        const dis = __disrupted(900);
        for (const t of gg.trains) {
            if (t.state === 'finished' || t.state === 'in_depot' || t.overnightStable) { pos.delete(t); continue; }
            // (iii) 行先が物理的に行けるか (変わったときだけ判定)
            const key = t.dest + '|' + t.dir + '|' + t.trackId + '|' + t.currBlockIndex + '|' + t.lane + '|' + (t.turnbackTrack || '') + '|' + t.type + '|' + t.nextAction + '|' + (t.serviceChange ? t.serviceChange.at : '');
            if (lastJudge.get(t) !== key) {
                lastJudge.set(t, key);
                const why = (t.state === 'turning_back' || t.isFinalStop) ? null : judge(t);
                if (why) {
                    const b = (tm.blocks[t.trackId] || [])[t.currBlockIndex];
                    const st = stOf(b) || '駅間(' + (g.ops.currentStationName(t) || '') + ')';
                    const k = st + ' ' + t.trackId + (stOf(b) ? ' ' + (platformLabelOf(st, t.trackId, t.lane) || t.lane) + '番' : '') + ' dir' + t.dir + ' ' + t.type + ' → ' + t.dest + ' : ' + why;
                    if (!unreach[k]) unreach[k] = { n: 0, ids: new Set(), first: now };
                    if (!unreach[k].ids.has(t.id)) { unreach[k].ids.add(t.id); unreach[k].n++; }
                }
            }
            // (i) 動けない
            const pk = t.trackId + '|' + t.currBlockIndex + '|' + t.lane + '|' + t.dir;
            const p = pos.get(t);
            if (!p || p.k !== pk) { pos.set(t, { k: pk, since: now, logged: false }); continue; }
            const exempt = t.workStopHold || t.terminalWork || (t.state === 'waiting_start' && !t.hasDeparted && t.timer > 0) || t.type === '貨物';
            if (!exempt && !p.logged && now - p.since > 900) {
                p.logged = true;
                const b = (tm.blocks[t.trackId] || [])[t.currBlockIndex];
                const st = stOf(b) || '駅間(' + (g.ops.currentStationName(t) || '') + ')';
                const k = (dis ? '[障害・抑止中] ' : '') + st + ' ' + t.trackId + (stOf(b) ? ' ' + (platformLabelOf(st, t.trackId, t.lane) || t.lane) + '番' : '') + ' dir' + t.dir + ' ' + t.type + '→' + t.dest + ' ' + t.state + (t.isManuallySuspended ? ' 抑止' : '') + (t.turnbackTrack ? ' tb=' + t.turnbackTrack : '');
                stuck[k] = (stuck[k] || 0) + 1;
            }
        }
    });
    const show = (title, obj, fmt) => {
        const ks = Object.entries(obj).sort((a, b) => (fmt ? fmt(b[1]) : b[1]) - (fmt ? fmt(a[1]) : a[1]));
        console.log('  ' + title + ': ' + ks.reduce((s, x) => s + (fmt ? fmt(x[1]) : x[1]), 0) + '件 (' + ks.length + '種類)');
        ks.slice(0, 30).forEach(([k, v]) => console.log('    ' + (fmt ? fmt(v) : v) + ' ' + k));
        return ks.reduce((s, x) => s + (fmt ? fmt(x[1]) : x[1]), 0);
    };
    const nU = show('(iii) たどり着けない行先・着いても動けない行先', unreach, (v) => v.n);
    const nR = show('(ii) 車両所・線区の端以外での消滅', removed);
    console.log('      (車両所・線区の端・貨物などでの正当な消滅 ' + removedOk + '件)');
    const calm = {}, dist = {};
    for (const k in stuck) (k.indexOf('[障害') === 0 ? dist : calm)[k] = stuck[k];
    const nS = show('(i) 15分を超えて動けない (平常時)', calm);
    show('    同 (輸送障害・抑止のとき。参考)', dist);
    const staticBad = runStatic();
    console.log('\n集計: 静的 ' + staticBad + '種類 / 行けない行先 ' + nU + ' / 消滅 ' + nR + ' / 15分超の停止 ' + nS);
    ok(staticBad === 0, '静的: すべての駅・線路・番線で、付きうる行先にたどり着ける', staticBad);
    ok(nU === 0, '動的: たどり着けない行先を付けない', nU);
    ok(nR === 0, '動的: 車両所・線区の端以外で消滅しない', nR);
    ok(nS === 0, '動的: 平常時に15分を超えて動けない列車が無い', nS);
    console.log(fails.length ? '\n不合格 ' + fails.length + '件' : '\nすべて合格');
}
