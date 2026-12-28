/* 厳しめの運転整理 (2026-12-26 利用者の指摘)

   ■ 指摘
     ・信号・転てつ器の故障 (線路図の黄色の点滅) や車両故障は「見合わせ」ではないので、折り返しも運休も始まらず、
       列車が次々に入ってきて駅間に並んでいた (環状線の車両故障で駅間に10本など)。
       何も決まっていないうちは、まず長い区間 (または全線) を上下とも見合わせるのがふつう。
     ・見合わせの区間の中でも、最寄りの駅までは運転を再開させる。主要駅までは、行けるときだけ。
     ・その先で大きく遅れているのに、手前の始発駅で次々に折り返して出していた。
   ■ すること
     1. 広域の見合わせ … 線路をふさぐ障害 (見合わせ・設備の故障・8分以上動けない列車) が起きたら、
        その線区の主要駅のあいだ (人身事故などはもう1つ先の主要駅まで。環状線・おおさか東線などは全線) を上下とも見合わせる。
     2. 折り返し運転 … 発生から STRICT.turnAfter 秒たち、まだ長くかかる見込みなら、現場をはさむ「折り返せる駅」のあいだまで
        区間を縮め、外側で折り返し運転を始める。環状線で片方の線路だけの障害なら、反対回りだけ運転を再開する。
     3. 最寄りの駅まで … 見合わせ区間の駅間にいる列車は、安全の確認 (STRICT.confirm 秒) のあと、自動で次の駅まで進む。
        現場 (core) を通る列車・当該列車は動けない。次の駅がふさがっていれば、その駅の列車を1つ先の駅へ進めて空ける。
        主要駅まで線路と番線が空いていれば、駅の列車を1本ずつ主要駅まで進める。
     4. 駅間に止めない … 障害のある線区 (と再開後 40分) では、次の駅に入れることが確かめられるまで駅を発車しない。
     5. 始発駅 … 先で列車が動けない・見合わせで行先まで行けない・前の列車から間隔が空いていないときは出さない。
        15分たっても出せなければ、車両所のある駅では入区させる (運休)。広域の見合わせ中は新しい列車も出さない。
     6. 環状線の両数 … 特急を除き 8両だけ (大和路快速・関空/紀州路快速の 4両・6両は環状線へ入れない)。
   ■ 比べる … globalThis.__NO_STRICT = true で以前の動き (tools/check_strict_control.js --off) */

const STRICT = {
    minHold: 480,          // 当該列車がこれ以上動けない見込みなら見合わせにする [秒]
    confirm: 180,          // 安全の確認が済んで、最寄りの駅まで動かし始めるまで
    coreShrink: 600,       // 現場の範囲を当該の前後1閉塞に縮めるまで
    turnAfter: 900,        // 広域の見合わせから、折り返し運転に切り替えるまで
    turnMinRemain: 600,    // 再開見込みがこれより短ければ、切り替えずに待つ
    hubAfter: 420,         // 駅の列車を主要駅まで進め始めるまで
    tail: 2400,            // 再開のあとも、駅間に止めない決まりを続ける時間
    originDepot: 900,      // 始発駅で出せないまま、入区させるまで
    originMax: 2700
};
/* 線区の主要駅 (折り返しのできる駅)。無い線区は全線を見合わせる */
const STRICT_HUBS = {
    main: ["敦賀", "近江塩津", "米原", "野洲", "草津", "京都", "高槻", "大阪", "西明石", "姫路", "網干", "上郡"],
    kosei: ["山科", "堅田", "近江今津", "近江塩津"], fukuchi: ["尼崎", "宝塚", "新三田"],
    tozai: ["尼崎", "放出", "四条畷", "松井山手", "木津"], hanwa: ["天王寺", "鳳", "日根野", "和歌山"],
    yamatoji: ["JR難波", "天王寺", "久宝寺", "王寺", "奈良", "木津"], nara: ["京都", "宇治", "城陽", "木津"],
    sagano: ["京都", "亀岡", "園部"]
};
const STRICT_SCAN = UNITS_PER_STATION * 14;      // 次の駅を探す範囲 (環状線の福島〜野田のように、駅の番号が飛んでいる所がある)
const STRICT_REV = ["普通", "快速", "新快速", "特急"];

function strictOff() { return !!globalThis.__NO_STRICT; }
function strictBlock(g, t) { return (g.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex] || null; }
function strictAtStation(g, t) { const b = strictBlock(g, t); return !!b && b.x !== -1000 && isRealStationBlock(b); }
function strictCars(vs) { return (vs || []).reduce((n, v) => n + (v.cars || 0), 0); }
function strictGroup(g, tid, idx) {
    if (/^Loop/.test(tid || "")) return "loop";
    return capGroupOf(tid, idx === undefined ? undefined : ccStIdx(g, tid, idx));
}

class StrictControl {
    constructor(game) {
        this.game = game;
        this.plans = [];
        this.tails = {};          // 線区 → 駅間に止めない決まりを続ける時刻
        this.lastDep = {};        // 始発駅ごとの、最後に発車を許した時刻
        this.next = 0;
        this.stats = { wide: 0, turn: 0, oneWay: 0, push: 0, hub: 0, gate: 0, origin: 0, originDepot: 0, veto: 0, cars8: 0 };
    }
    now() { return this.game.currentTime; }

    // -------------------------------------------------------------- 1. 広域の見合わせ
    open(inc) {
        const g = this.game, tm = g.trackMgr, tid = inc.trackId, blks = tm.blocks[tid];
        if (!blks || strictOff() || /Hoppo/.test(tid) || isFreightTerminalTrack(tid)) return;
        const area = !!inc.area && inc.type.family === "major";
        const p = { inc: inc, id: inc.id, track: tid, index: inc.index, startedAt: this.now(), stage: "gate", group: strictGroup(g, tid, inc.index), area: area,
                    core: {}, sameOnly: !!(inc.type.block && inc.type.block.tracks === "same") || !inc.type.block };
        this.plans.push(p);
        inc.suspensions.forEach(r => { if (!area) p.core[r.trackId] = [r.start, r.end]; r.strict = p; });
        inc.faults.forEach(f => { p.core[f.trackId] = [f.start, f.end]; });
        const hold = inc.train ? Math.max(inc.timer || 0, 0) : 0;
        if (area) { p.stage = "area"; return; }
        if (!inc.suspensions.length && !inc.faults.length && hold < STRICT.minHold) return;      // 短い停車は「駅間に止めない」だけ
        if (inc.timer < STRICT.minHold) return;
        const severe = !p.sameOnly || inc.type.family === "jinshin";
        const r = this.hubRange(tid, inc.index, severe ? 1 : 0);
        p.stage = "wide";
        this.setRange(p, r, null);
        this.stats.wide++;
        g.ui.updateBanner(`【運転見合わせ】${inc.type.name} (${inc.place}) のため、${this.rangeText(p)}の上下線で運転を見合わせます。` +
                          `駅間の列車は、安全を確認できしだい最寄りの駅まで運転します。`, "banner-red");
    }
    /** 見合わせる線路の組 (環状線は2つの段の上下) */
    tracksOf(tid) {
        if (/^Loop/.test(tid)) return ["LoopE_Up", "LoopE_Down", "LoopW_Up", "LoopW_Down"];
        return parallelTracks(tid);
    }
    /** 主要駅のあいだ (extra … もう何駅ぶん先の主要駅まで)。[lo, hi] は端の駅を含まない。端が無ければ線区の端まで */
    hubRange(tid, index, extra) {
        const blks = this.game.trackMgr.blocks[tid], hubs = STRICT_HUBS[ccLineKey(tid)];
        const out = { lo: 0, hi: blks.length - 1, a: "", b: "" };
        if (!hubs) return out;
        [-1, 1].forEach(d => {
            let left = extra;
            for (let i = index + d; i >= 0 && i < blks.length; i += d) {
                const b = blks[i];
                if (!b || b.x === -1000) break;
                if (!isRealStationBlock(b) || hubs.indexOf(blockStationName(b)) < 0) continue;
                // 現場に近すぎる主要駅 (現場の範囲の中) は端にしない
                if (Math.abs(i - index) < 2 || left-- > 0) { if (d < 0) { out.lo = i + 1; out.a = blockStationName(b); } else { out.hi = i - 1; out.b = blockStationName(b); } continue; }
                if (d < 0) { out.lo = i + 1; out.a = blockStationName(b); } else { out.hi = i - 1; out.b = blockStationName(b); }
                break;
            }
        });
        return out;
    }
    /** 現場をはさむ、折り返せる駅のあいだ */
    turnRange(p) {
        const tid = p.track, blks = this.game.trackMgr.blocks[tid];
        const c = p.core[tid] || [p.index, p.index], out = { lo: 0, hi: blks.length - 1, a: "", b: "" };
        // 画面の番号の小さい側から来る列車 (dir 1) は lo の駅で、大きい側から来る列車 (dir -1) は hi の駅で折り返す
        for (let i = c[0] - 1; i >= 0; i--) {
            const b = blks[i]; if (!b || b.x === -1000) break;
            if (isRealStationBlock(b) && canReverseAtDir(blockStationName(b), 1)) { out.lo = i + 1; out.a = blockStationName(b); break; }
        }
        for (let i = c[1] + 1; i < blks.length; i++) {
            const b = blks[i]; if (!b || b.x === -1000) break;
            if (isRealStationBlock(b) && canReverseAtDir(blockStationName(b), -1)) { out.hi = i - 1; out.b = blockStationName(b); break; }
        }
        return out;
    }
    setRange(p, r, only) {
        const tm = this.game.trackMgr, inc = p.inc;
        p.range = r;
        const tracks = (only || this.tracksOf(p.track)).filter(t => tm.blocks[t]);
        // いまある見合わせの記録は範囲を書き換え、足りない線路は足す (終わるときは輸送障害の側がまとめて外す)
        inc.suspensions.slice().forEach(rec => {
            if (tracks.indexOf(rec.trackId) >= 0) return;
            const k = tm.manualSuspensions.indexOf(rec);
            if (k >= 0) tm.manualSuspensions.splice(k, 1);
            inc.suspensions.splice(inc.suspensions.indexOf(rec), 1);
        });
        tracks.forEach(t => {
            let rec = inc.suspensions.find(x => x.trackId === t);
            const whole = /^Loop/.test(t);
            const lo = whole ? 0 : r.lo, hi = whole ? tm.blocks[t].length - 1 : r.hi;
            if (!rec) { rec = { trackId: t, owner: inc.id }; inc.suspensions.push(rec); }
            rec.start = lo; rec.end = hi; rec.strict = p;
            if (tm.manualSuspensions.indexOf(rec) < 0) tm.manualSuspensions.push(rec);
        });
    }
    rangeText(p) {
        const n = ccLineName(ccLineKey(p.track), p.track, ccStIdx(this.game, p.track, p.index));
        return p.range && p.range.a && p.range.b ? `${n} ${p.range.a}〜${p.range.b}間` : `${n}の全線`;
    }

    // -------------------------------------------------------------- 毎回の見回り
    tick() {
        const now = this.now(), g = this.game;
        if (strictOff()) return;
        this.stopAtStation();
        this.arriveHere();
        if (now < this.next) return;
        this.next = now + 15;
        for (let i = this.plans.length - 1; i >= 0; i--) {
            const p = this.plans[i];
            if (g.incidents.active.indexOf(p.inc) < 0) {
                this.plans.splice(i, 1);
                this.tails[p.group] = Math.max(this.tails[p.group] || 0, now + (p.stage === "gate" ? 600 : STRICT.tail));
                continue;
            }
            if (p.stage === "wide") this.maybeTurn(p);
            if (p.stage !== "gate") this.toStations(p);
        }
        this.checkLoopCars();
        this.higashiThrough();
        this.stuckTurn();
    }
    // -------------------------------------------------------------- 2. 折り返し運転
    maybeTurn(p) {
        const now = this.now(), g = this.game;
        if (now - p.startedAt < STRICT.turnAfter) return;
        if (incidentKnownRemain(p.inc, now) < STRICT.turnMinRemain) return;
        if (/^Loop/.test(p.track)) {
            p.stage = "turn";
            // 環状線は途中で折り返せない。片方の線路だけの障害なら、反対回りを再開する
            if (!p.sameOnly) return;
            const same = /_Up$/.test(p.track) === /LoopE/.test(p.track) ? ["LoopE_Up", "LoopW_Down"] : ["LoopE_Down", "LoopW_Up"];
            this.setRange(p, p.range, same);
            this.stats.oneWay++;
            g.ui.updateBanner(`【運転再開】大阪環状線は ${same[0] === "LoopE_Up" ? "内回り" : "外回り"} のみ運転を再開します。${same[0] === "LoopE_Up" ? "外回り" : "内回り"} は引き続き見合わせます。`, "banner-orange");
            return;
        }
        p.stage = "turn";
        this.setRange(p, this.turnRange(p), null);
        this.stats.turn++;
        g.ui.updateBanner(`【折り返し運転】${p.inc.type.name} (${p.inc.place}) の影響で、${this.rangeText(p)}は引き続き運転を見合わせ、その外側で折り返し運転を行います。`, "banner-orange");
    }

    // -------------------------------------------------------------- 3. 最寄りの駅まで
    /** その閉塞が現場の範囲か */
    inCore(p, tid, idx) {
        if (!p) return false;
        const c = p.core[tid];
        if (!c) return false;
        if (this.now() - p.startedAt >= STRICT.coreShrink && p.inc.faults.length) return false;      // 手信号で通す (faultPass)
        if (this.now() - p.startedAt >= STRICT.coreShrink) return Math.abs(idx - p.index) <= 1;
        return idx >= c[0] && idx <= c[1];
    }
    /** 見合わせの記録 m の中で、列車 t を閉塞 idx へ進めてよいか */
    special(m, tid, idx, t) {
        if (strictOff()) return false;
        const p = m.strict || null;
        if (!p && m.owner) return false;                          // 線路内の人・救済などの見合わせは動かさない
        if (p && (this.now() - p.startedAt < STRICT.confirm || p.inc.train === t)) return false;
        if (t.minorTrouble) return false;
        const g = this.game, blks = g.trackMgr.blocks[tid], cur = t.currBlockIndex, d = t.dir;
        /* 環状線の両端 (福島) などの向きの変わる乗り移りは、線路と向きを替えてから尋ねてくる。
           駅間からすぐ隣の駅の番線へ入るところなので、現場でなければ通す */
        if (blks && tid !== t.trackId && Math.abs(idx - cur) === 1 && blks[idx] && isRealStationBlock(blks[idx]) && !strictAtStation(g, t)) return !this.inCore(p, tid, idx);
        if (!blks || (idx - cur) * d <= 0) return false;
        let goal = -1;
        const go = t.strictGo;
        if (go && go.trackId === tid) goal = go.idx;
        else if (!strictAtStation(g, t)) {
            for (let k = 1; k <= STRICT_SCAN; k++) {
                const b = blks[cur + d * k];
                if (!b || b.x === -1000) break;
                if (isRealStationBlock(b)) { goal = b.index; break; }
            }
        }
        if (goal < 0 || (goal - idx) * d < 0) return false;
        for (let i = cur + d; (goal - i) * d >= 0; i += d) if (this.inCore(p, tid, i)) return false;
        return true;
    }
    /** 設備の故障の区間も、確認が済めば駅間の列車だけは手信号で最寄りの駅まで進める */
    faultPass(t) {
        const g = this.game, p = this.plans.find(x => x.inc.faults.length && x.core[t.trackId]);
        if (!p || this.now() - p.startedAt < STRICT.coreShrink || strictAtStation(g, t)) return false;
        const S = this.nextStation(t.trackId, t.currBlockIndex, t.dir);
        return !!S && this.special({ strict: p, owner: p.id }, t.trackId, t.currBlockIndex + t.dir, t);
    }
    /** 停まっている駅が行先になった列車は、着いたことにする (そのまま発車して、行先を通り過ぎて走らせない) */
    arriveHere() {
        const g = this.game;
        for (const t of g.trains) {
            if (STRICT_REV.indexOf(t.type) < 0 || !t.dest || t.isFinalStop || !t.hasDeparted || t.turnbackTrack || t.overnightStable) continue;
            if (["stopped", "holding", "running"].indexOf(t.state) < 0) continue;
            const b = strictBlock(g, t);
            if (!b || !isRealStationBlock(b) || blockStationName(b) !== t.dest || t.startName === t.dest) continue;
            t.state = "stopped"; t.isFinalStop = true; t.hasStoppedAtCurrent = true;
            t.timer = Math.max(60, t.state === "stopped" ? (t.timer || 0) : 0);
            if (!t.nextAction) t.nextAction = "turnback";
        }
    }
    /** 打ち切った駅で10分たっても向きを変えられない列車は、先の折り返せる駅まで延ばすか、番線を空ける */
    stuckTurn() {
        const g = this.game, now = this.now();
        g.trains.forEach(t => {
            if (t.state !== "turning_back" || !(t.capThinned || t.shortTurnAt) || t.dest === "大阪") { t.strictTurnAt = null; return; }
            if (!t.strictTurnAt) { t.strictTurnAt = now; return; }
            if (now - t.strictTurnAt < 600) return;
            const b = strictBlock(g, t), st = b && isRealStationBlock(b) ? blockStationName(b) : "";
            t.strictTurnAt = null; t.capThinned = null; t.shortTurnAt = null;
            if (!st || higashiOnLine(t)) return;
            if (!g.ops.extendToReversibleAhead(t, st)) t.resolveStall(st, "折り返す番線が10分空かない");
        });
    }
    /** おおさか東線が見合わせのとき、大和路線から直通する列車は久宝寺止まり */
    higashiThrough() {
        const g = this.game, p = this.plans.find(x => x.group === "higashi" && x.stage !== "gate");
        if (!p || incidentKnownRemain(p.inc, this.now()) < 600 || !higashiSuspendedTo(g, "Higashi_Down", "久宝寺", "放出")) return;
        const at = lineStationIdx("yamatoji", "久宝寺") * UNITS_PER_STATION;
        g.trains.forEach(t => {
            if (t.trackId !== "Yamatoji_Down" || !(t.higashiRapid || t.higashiFeed) || t.dest === "久宝寺" || t.currBlockIndex <= at) return;
            t.dest = "久宝寺"; t.nextAction = "turnback";
            g.ui.updateBanner(`【直通運転中止】おおさか東線の運転見合わせのため、${t.trainNo} は久宝寺止まりとします。`, "banner-orange");
        });
    }
    /** 段階的な運転再開の抑止は、駅に着いてから掛ける */
    stopAtStation() {
        const g = this.game;
        for (const t of g.trains) {
            if (t.strictGo) {
                const go = t.strictGo;
                if (t.state === "finished" || t.trackId !== go.trackId || (go.idx - t.currBlockIndex) * t.dir <= 0 || this.now() > go.until) t.strictGo = null;
            }
            if (!t.strictHoldAt) continue;
            if (!t.recoveryHold) { t.strictHoldAt = false; continue; }
            if (strictAtStation(g, t)) { t.strictHoldAt = false; t.isManuallySuspended = true; t.manualSuspendTimer = 0; }
        }
    }
    /** 駅 S に、いま入れる番線の数 (すでに向かっている列車のぶんを引く) */
    room(tid, S, dir, except) {
        const g = this.game, st = blockStationName(S), blks = g.trackMgr.blocks[tid];
        const own = (typeof stationRouteLanes === "function" && stationRouteLanes(st, tid, "arrive")) || null;
        let n = S.lanes.filter((l, i) => l === null && (!own || own.indexOf(i) >= 0)).length;
        for (let k = 1; k <= STRICT_SCAN; k++) {
            const b = blks[S.index - dir * k];
            if (!b || b.x === -1000 || isRealStationBlock(b)) break;
            n -= b.lanes.filter(l => l && l !== except && l.dir === dir).length;
        }
        // 自分も同じ駅への許しを持っているときは、互いに譲り合って止まらないようにする
        if (!(except && except.strictGo && except.strictGo.idx === S.index)) n -= g.trains.filter(o => o !== except && o.strictGo && o.strictGo.trackId === tid && o.strictGo.idx === S.index && strictAtStation(g, o)).length;
        return n;
    }
    nextStation(tid, from, dir) {
        const blks = this.game.trackMgr.blocks[tid];
        for (let k = 1; blks && k <= STRICT_SCAN; k++) {
            const b = blks[from + dir * k];
            if (!b || b.x === -1000) return null;
            if (isRealStationBlock(b)) return b;
        }
        return null;
    }
    freeToGo(t) {
        return t && t.state !== "finished" && t.state !== "in_depot" && t.state !== "turning_back" && !t.minorTrouble && !t.commIncident && !t.overnightStable &&
               !t.isFinalStop && !t.turnbackTrack && !t.strictGo && t.hasDeparted && ["貨物", "留置"].indexOf(t.type) < 0;
    }
    authorize(t, S, why) {
        t.strictGo = { trackId: t.trackId, idx: S.index, until: this.now() + 900 };
        if (t.recoveryHold && t.isManuallySuspended) { t.isManuallySuspended = false; t.strictHoldAt = true; }
        if (t.state === "holding") t.timer = Math.min(t.timer || 0, 15);
        this.stats[why]++;
    }
    /** その駅の列車を1つ先の駅へ進めて、番線を空ける (先の駅もふさがっていれば、さらに先から) */
    push(p, tid, S, dir, depth) {
        if (depth > 8) return false;
        const N = this.nextStation(tid, S.index, dir);
        if (!N) return false;
        for (let i = S.index + dir; (N.index - i) * dir >= 0; i += dir) if (this.inCore(p, tid, i)) return false;
        const t = S.lanes.find(l => l && l.dir === dir && l.trackId === tid && this.freeToGo(l) && l.dest !== blockStationName(S));
        if (!t) return false;
        if (this.room(tid, N, dir, null) <= 0) return this.push(p, tid, N, dir, depth + 1);
        this.authorize(t, N, "push");
        return true;
    }
    toStations(p) {
        const g = this.game, now = this.now(), age = now - p.startedAt;
        if (age < STRICT.confirm) return;
        const mine = g.trackMgr.manualSuspensions.filter(m => m.strict === p);
        const inZone = (t) => mine.some(m => m.trackId === t.trackId && t.currBlockIndex >= m.start && t.currBlockIndex <= m.end);
        const L = g.trains.filter(t => t.state !== "finished" && t.state !== "in_depot" && inZone(t));
        // 駅間の列車が次の駅に入れないとき、その駅を空ける
        L.forEach(t => {
            if (strictAtStation(g, t) || t === p.inc.train) return;
            if (t.recoveryHold && t.isManuallySuspended) { t.isManuallySuspended = false; t.strictHoldAt = true; }
            const S = this.nextStation(t.trackId, t.currBlockIndex, t.dir);
            if (S && t.findFreeLane(S) === -1) this.push(p, t.trackId, S, t.dir, 0);
        });
        // 見合わせの区間のすぐ外 (区間の端の駅の手前) の駅間で待っている列車も、その駅を空けて入れる
        g.trains.forEach(t => {
            if (t.state === "finished" || t.state === "in_depot" || t === p.inc.train || (t.stuckTime || 0) < 60 || inZone(t)) return;
            if (strictAtStation(g, t) || strictGroup(g, t.trackId, t.currBlockIndex) !== p.group) return;
            const S = this.nextStation(t.trackId, t.currBlockIndex, t.dir);
            if (S && t.findFreeLane(S) === -1) this.push(p, t.trackId, S, t.dir, 0);
        });
        // 主要駅まで (1分に1回、線路ごとに1本)
        if (age < STRICT.hubAfter || now < (p.hubNext || 0)) return;
        p.hubNext = now + 60;
        const used = {};
        L.filter(t => strictAtStation(g, t) && this.freeToGo(t)).sort((a, b) => (b.currBlockIndex - a.currBlockIndex) * a.dir).forEach(t => {
            const key = t.trackId;
            if (used[key]) return;
            const here = blockStationName(strictBlock(g, t));
            if (here === t.dest || this.isMajor(here, t.dir)) return;
            let from = t.currBlockIndex;
            for (let n = 0; n < 6; n++) {
                const S = this.nextStation(t.trackId, from, t.dir);
                if (!S) return;
                for (let i = from + t.dir; (S.index - i) * t.dir >= 0; i += t.dir) if (this.inCore(p, t.trackId, i)) return;
                if (this.room(t.trackId, S, t.dir, t) <= 0) return;
                const nm = blockStationName(S);
                if (this.isMajor(nm, t.dir) || nm === t.dest) {
                    this.authorize(t, S, "hub"); used[key] = true;
                    return;
                }
                from = S.index;
            }
        });
    }
    isMajor(n, dir) { return canReverseAtDir(n, dir) || Object.keys(STRICT_HUBS).some(k => STRICT_HUBS[k].indexOf(n) >= 0); }

    // -------------------------------------------------------------- 4. 駅間に止めない
    planOf(group) { return this.plans.find(p => p.group === group && p.stage !== "gate") || this.plans.find(p => p.group === group) || null; }
    active(group) {
        if (!group) return false;
        if (this.plans.some(p => p.group === group) || (this.tails[group] || 0) > this.now()) return true;
        const cc = this.game.capCtl, s = cc && cc.st[group];
        return !!s && s.f < 0.8;            // 軽い遅れだけの線区では、ふだんの続行運転のまま
    }
    /** 次の駅に入れると確かめられないので、この駅を発車できない */
    gate(t) {
        const g = this.game, b = strictBlock(g, t);
        if (!b || !isRealStationBlock(b) || t.forceStart || t.workPermit || isFreightTerminalTrack(t.trackId)) return null;
        let tid = t.turnbackTrack || t.trackId;
        const j = lineJunctionTrack(tid, b.stationIdx, t.dest);
        if (j && trackDirOf(j) === t.dir) tid = j;
        const grp = strictGroup(g, tid, t.currBlockIndex);
        const d = trackDirOf(tid) || t.dir;      // 折り返しの途中は t.dir がまだ前の向きのことがある (後ろの駅を見て互いに待ち合わないように)
        const S = this.nextStation(tid, t.currBlockIndex, d);
        /* 折り返しの列車が発車できずに番線をふさいでいる (次にその番線へ入る列車が駅の手前で止まる) ときは、その列車を先に出す */
        const turnWait = (o) => o && o !== t && o.turnbackTrack && o.turnbackTrack !== o.trackId && o.state === "running" && !o.isManuallySuspended && (o.stuckTime || 0) >= 120 && blockStationName(strictBlock(g, o) || {}) === blockStationName(b);
        if (t.turnbackTrack && t.turnbackTrack !== t.trackId && (t.stuckTime || 0) >= 120) return null;
        if (g.trains.some(o => turnWait(o) && o.turnbackTrack === tid && Math.abs(o.currBlockIndex - t.currBlockIndex) <= 1)) return "折り返しの列車を先に出す";
        // 線区の境目では、次の駅の線区が乱れているときも見る
        if (!this.active(grp) && !(S && this.active(strictGroup(g, tid, S.index)))) return null;
        if (S) {
            if (this.room(tid, S, d, t) <= 0 && !(blockStationName(S) === t.dest && t.terminalCrossArrival(S))) return "次の駅に入る番線が空くまで駅で待つ";
        }
        if (!t.hasDeparted) return this.originHold(t, tid, grp);
        return null;
    }

    // -------------------------------------------------------------- 5. 始発駅
    originHold(t, tid, grp) {
        const g = this.game, now = this.now();
        if (STRICT_REV.indexOf(t.type) < 0 || t.specialEvent || t.ccRinji) return null;
        const blks = g.trackMgr.blocks[tid], st = blockStationName(strictBlock(g, t)), d = trackDirOf(tid) || t.dir;
        let stuck = 0, turn = false, why = null;
        for (let k = 1; k <= UNITS_PER_STATION * 12; k++) {
            const b = blks[t.currBlockIndex + d * k];
            if (!b || b.x === -1000) break;
            if (g.trackMgr.isSuspended(tid, b.index)) { if (!turn) why = "すぐ先が運転見合わせで、手前に折り返せる駅が無い"; break; }
            if (k <= UNITS_PER_STATION * 7) b.lanes.forEach(l => { if (l && l !== t && l.dir === d && (l.stuckTime || 0) >= 180 && !l.isFinalStop && l.hasDeparted) stuck++; });
            if (isRealStationBlock(b)) {
                const n = blockStationName(b);
                if (n === t.dest) break;
                if (canReverseAtDir(n, d)) turn = true;
            }
        }
        if (!why && stuck >= 2) why = `先で ${stuck}本が動けない`;
        const s = g.capCtl && g.capCtl.st[grp], f = s ? s.f : 1, key = st + "|" + tid;
        // 自分の駅の番線が残り1本以下なら、間隔のためだけには待たせない (後ろの列車が駅に入れなくなる)
        // (この線路から入れる番線だけを数える。天王寺などは、ほかの線区の番線が空いていても使えない)
        const use = stationRouteLanes(st, t.trackId, "arrive") || stationRouteLanes(st, tid, "depart");
        const own = strictBlock(g, t).lanes.filter((l, i) => l === null && (!use || use.indexOf(i) >= 0)).length;
        if (!why && f < 0.8 && own >= 2) {
            const head = Math.min(1500, 420 / Math.max(0.3, f));
            const last = this.lastDep[key];
            if (last && last.id !== t.id && now - last.at < head) why = `運転本数を約${Math.round(f * 100)}%にしているため、前の列車から${Math.round(head / 60)}分あける`;
        }
        if (!why || now - (t.strictOriginAt || now) >= STRICT.originMax) { this.lastDep[key] = { id: t.id, at: now }; t.strictOriginAt = null; return null; }
        if (!t.strictOriginAt) { t.strictOriginAt = now; this.stats.origin++; }
        return why;
    }
    /** 始発駅で出せないまま時間がたった列車を入区させる (運休) */
    originDepot(t) {
        const g = this.game, now = this.now();
        if (/^Hagoromo_/.test(t.trackId || "")) return false;      // 羽衣線の1本だけの編成は入区させない
        if (!t.strictOriginAt || now - t.strictOriginAt < STRICT.originDepot || t.hasDeparted || t.isManuallySuspended) return false;
        const b = strictBlock(g, t), st = b && isRealStationBlock(b) ? blockStationName(b) : "", dep = DEPOTS[st];
        if (!dep || (dep.trains || []).length >= (dep.capacity || 0) || t.type === "特急") return false;
        if (st === "放出" && /^Higashi/.test(t.trackId)) { if (!higashiHanatenDepotRoom(g)) return false; t.higashiHanatenDepot = true; }
        const s = t.higashiSlot || t.loopSlot || t.yjSlot || t.hanwaSlot;
        if (s) { s.done = true; s.cancelled = true; }
        t.higashiSlot = null; t.loopSlot = null; t.yjSlot = null; t.hanwaSlot = null;
        t.strictOriginAt = null;
        this.stats.originDepot++;
        g.ui.updateBanner(`【運休】${t.trainNo} (${st}発 ${t.dest}行き) は、ダイヤ乱れのため運休とし、${st}で入区します。`, "banner-orange");
        t.enterDepot(st);
        return true;
    }
    /** 新しい列車を出さない理由 (無ければ null) */
    /** 駅へ向かっている列車が入る番線を、車両所などから出る列車で先にふさがない */
    spoken(tid, st) {
        const g = this.game, S = !strictOff() && tid ? stationBlockOn(g, tid, st) : null;
        if (!S || !this.active(strictGroup(g, tid, S.index))) return false;
        return g.trains.some(o => {
            if (o.state === "finished" || o.state === "in_depot" || !(o.currBlockIndex >= 0) || strictAtStation(g, o)) return false;
            const T = this.nextStation(o.trackId, o.currBlockIndex, o.dir);
            return !!T && T.lanes === S.lanes && this.room(o.trackId, T, o.dir, null) <= 0;
        });
    }
    veto(type, tid, st) {
        if (strictOff() || STRICT_REV.indexOf(type) < 0 || !tid) return null;
        const b = stationBlockOn(this.game, tid, st);
        const grp = strictGroup(this.game, tid, b ? b.index : undefined);
        const p = this.plans.find(x => x.group === grp && (x.stage === "wide" || x.stage === "area" || x.stage === "turn"));
        if (!p || !b) return null;
        const d = trackDirOf(tid) || 1;
        const hit = this.game.trackMgr.isSuspended(tid, b.index) || this.game.trackMgr.isSuspended(tid, b.index + d);
        if (hit || (p.stage === "wide" && isBranchTrack(tid))) { this.stats.veto++; return "運転見合わせ中"; }
        return null;
    }

    // -------------------------------------------------------------- 6. 環状線は8両だけ
    checkLoopCars() {
        const g = this.game, B = g.trackMgr.blocks;
        for (const t of g.trains) {
            if (t.state === "finished" || t.state === "in_depot" || t.type === "特急" || STRICT_REV.indexOf(t.type) < 0) continue;
            if (!/^(Yamatoji|Hanwa)_Down$/.test(t.trackId) || !(NL_EMG_LOOP_DEST(t.dest) || t.yjLoopRun || t.hanwaLoopUp)) continue;
            if (strictCars(t.vehicles) === 8) continue;
            const here = Math.round(t.currBlockIndex / UNITS_PER_STATION);
            if (/^Hanwa/.test(t.trackId) && here > lineStationIdx("hanwa", "鳳")) continue;      // 日根野で併結して8両になる
            const d = /^Yamatoji/.test(t.trackId) && lineReachable(B, t.trackId, here, "JR難波") ? "JR難波" : "天王寺";
            const old = t.dest;
            t.dest = d; t.yjLoopRun = false; t.yjFinalDest = null; t.hanwaLoopUp = false; t.nextAction = "turnback";
            this.stats.cars8++;
            g.ui.updateBanner(`【運転整理】${t.trainNo} (${old}行き・${strictCars(t.vehicles)}両) は、大阪環状線に入れるのが8両だけのため ${d}行きに変更します。`, "banner-orange");
        }
    }
}
function strictOf(g) { return g.strictCtl || (g.strictCtl = new StrictControl(g)); }

/* ================================================================== 既存の仕組みに重ねる */
(function () {
    // 1. 輸送障害が起きたら、広域の見合わせを始める
    ["trigger", "triggerArea"].forEach(n => {
        const base = IncidentSystem.prototype[n];
        IncidentSystem.prototype[n] = function () {
            const inc = base.apply(this, arguments);
            if (inc && !strictOff() && !strictOf(this.game).plans.some(p => p.inc === inc)) {
                try { strictOf(this.game).open(inc); } catch (e) { console.error("広域の見合わせに失敗しました", e); }
            }
            return inc;
        };
    });
    // 3. 見合わせ区間でも最寄りの駅までは進める
    const baseSus = TrackManager.prototype.isSuspended;
    TrackManager.prototype.isSuspended = function (tid, idx, train) {
        const r = baseSus.call(this, tid, idx, train);
        if (!r || !train || !train.game || !train.game.strictCtl) return r;
        const sc = train.game.strictCtl;
        let hit = false;
        for (const m of this.manualSuspensions) {
            if (m.trackId !== tid || idx < m.start || idx > m.end) continue;
            hit = true;
            if (!sc.special(m, tid, idx, train)) return true;
        }
        if (!hit) return r;
        const keep = this.manualSuspensions;                  // ほかの理由 (線路閉鎖など) で止めるかだけを見る
        this.manualSuspensions = [];
        try { return baseSus.call(this, tid, idx, train); } finally { this.manualSuspensions = keep; }
    };
    const baseHoldTrain = RecoveryControl.prototype.holdTrain;
    RecoveryControl.prototype.holdTrain = function (t, planId) {
        const r = baseHoldTrain.call(this, t, planId);
        if (r && !strictOff() && !t.minorTrouble && !strictAtStation(this.game, t)) { t.isManuallySuspended = false; t.strictHoldAt = true; }
        return r;
    };
    // 4・5. 発車してよいか
    const baseHold = Train.prototype.checkHold;
    Train.prototype.checkHold = function (isStarting) {
        const sc0 = this.game.strictCtl;
        let r;
        if (sc0 && !strictOff() && this.game.signals.faults.length && sc0.faultPass(this)) {
            const keep = this.game.signals.faults;
            this.game.signals.faults = [];
            try { r = baseHold.apply(this, arguments); } finally { this.game.signals.faults = keep; }
        } else r = baseHold.apply(this, arguments);
        if (r || strictOff() || !this.game.strictCtl) return r;
        const why = this.game.strictCtl.gate(this);
        if (!why) return r;
        this._routineHold = true;
        this._holdWhy = why;
        this.game.strictCtl.stats.gate++;
        // 始発駅で待つ列車を、既定の「20分で回送に変えて出す」に渡さない
        if (!this.hasDeparted && this.stuckTime > 1080) this.stuckTime = 1080;
        return true;
    };
    const baseUpd = Train.prototype.update;
    Train.prototype.update = function () {
        if (this.strictOriginAt && !strictOff() && this.game.strictCtl && this.game.strictCtl.originDepot(this)) return;
        return baseUpd.apply(this, arguments);
    };
    // 5. 新しい列車・出区
    const baseAdd = GameSystem.prototype.addTrain;
    GameSystem.prototype.addTrain = function (c) {
        if (c && this.strictCtl) {
            if (this.strictCtl.veto(c.type, c.trackId, c.startName) || this.strictCtl.spoken(c.trackId, c.startName)) return false;
            // 6. 環状線には 8両だけ
            if (!strictOff() && c.vehicles && /^Loop/.test(c.trackId || "") && c.type !== "特急" && STRICT_REV.indexOf(c.type) >= 0 && strictCars(c.vehicles) !== 8) return false;
        }
        return baseAdd.apply(this, arguments);
    };
    const baseOut = Train.prototype.tryDepotOut;
    Train.prototype.tryDepotOut = function (depotName, force) {
        const c = this.depotOutConfig, sc = this.game.strictCtl;
        if (!force && !this.forceDepotOut && c && sc && sc.plans.length) {
            let tid = null;
            try { tid = depotTrackId(depotName, c.dir, c.type); } catch (e) { tid = null; }
            if (sc.veto(c.type, tid, depotName) || sc.spoken(tid, depotName)) return;
        }
        return baseOut.apply(this, arguments);
    };
    // 6. 大和路線の枠の編成を選ぶ条件: 環状線へ行く列車は 4両+4両か 8両固定。線内だけの列車は 6両を先に使い、8両ぶんを残す
    const baseProf = ServiceRules.profileFor;
    ServiceRules.profileFor = function (startName, type, trackId, dest) {
        const p = baseProf.apply(this, arguments);
        if (!p || strictOff() || p.newLine === "higashi" || ["普通", "快速"].indexOf(type) < 0 || (p.groups || []).indexOf("NARA") < 0) return p;
        const loop = /^Loop/.test(trackId || "") || NL_EMG_LOOP_DEST(dest);
        if (loop) return Object.assign({}, p, { pred: (v) => VEH.is221(v) && (v.cars === 8 || v.cars === 4), minCars: 8, formations: [[4, 4], [8]] });   // 8両固定は おおさか東線の直通快速に残す
        if (/^Yamatoji/.test(trackId || "")) return Object.assign({}, p, { formations: [[6], [4]] });
        return p;
    };
    // 6. 大和路線の枠の編成 (環状線を走るものは 8両だけ)
    const baseVs = Spawner.prototype.yjVehicles;
    if (baseVs) Spawner.prototype.yjVehicles = function (origin, type, track, dest) {
        const vs = baseVs.apply(this, arguments);
        if (!vs || strictOff() || type === "特急" || strictCars(vs) === 8 || !(/^Loop/.test(track || "") || NL_EMG_LOOP_DEST(dest))) return vs;
        try { this.game.fleet.release(DEPOTS[origin] ? origin : yjDepot(), vs); } catch (e) { console.error(e); }
        return null;
    };
    /* 折り返して発車を待つ列車は、これから入る線路 (turnbackTrack) で行先に着けるかを見る。
       いまの線路 (反対向き) だけで見ると「行けない」と誤って、JR難波行きを後ろの王寺行きに書き換え、進めなくなっていた (柏原) */
    const baseReach = OperationsManager.prototype.canReach;
    OperationsManager.prototype.canReach = function (t) {
        const r = baseReach.apply(this, arguments), to = t.turnbackTrack;
        if (r || !to || to === t.trackId || trackDirOf(to) !== t.dir || trackDirOf(t.trackId) === t.dir) return r;
        const b = this.game.trackMgr.blocks[to];
        if (!b || !b[t.currBlockIndex] || b[t.currBlockIndex].x === -1000) return r;
        const keep = t.trackId;
        t.trackId = to;
        try { return baseReach.apply(this, arguments); } finally { t.trackId = keep; }
    };
    const baseOps = OperationsManager.prototype.update;
    OperationsManager.prototype.update = function (ct) {
        const r = baseOps.apply(this, arguments);
        try { strictOf(this.game).tick(); } catch (e) { console.error("厳しめの運転整理に失敗しました", e); }
        return r;
    };
})();
