/* 天王寺の発着の動的な整理 (利用者の指摘 2026-12「天王寺の折り返し・停車時分が決め打ちなので、後ろがどれだけ
   詰まっていてもその時間でしか動けない。美章園・寺田町あたりで大渋滞。遅れていればすぐ出し、ある程度の前後は許すべき」)

   ■ これまで
     天王寺に着いた列車は、枠 (時刻表の発車) までホームで待つ (waiting_start の timer)。待ち時間は後ろの混み具合に
     関係なく決め打ちで、
       ・遅れて着いた列車も、決まった折り返し時分を取ってから出る
       ・後続が鶴橋・寺田町・美章園で数珠つなぎでも、ホームの列車は枠の時刻まで動かない
     ため、ホームが空かず後続が入れなかった。

   ■ 動的モデル (毎Tick)
     1. 圧力 Q … 天王寺へ入ろうとして手前 (8ブロック以内) で止まっている・のろのろの列車の数。
        止まっている時間が長いほど重く数える (1本 = 1 + 止まった分/3、1本あたり 3 まで)。
     2. ホームで発車を待つ列車ごとに「発車の予定 (due)」を覚え、次の時刻より早くは出さない:
          ・最小の停車 … ふだん 60秒、遅れている (予定を過ぎた・遅延1分以上) なら 40秒
          ・早発の許し … Q に応じて 0〜4分 (Q 1 → 1分、2 → 2分、3〜4 → 3分、5以上 → 4分)。
            枠の無い列車 (回送・入区・行先を決めるだけの待ち) は Q があれば最小の停車だけで出す。
        ある程度の前後 (先に着いた列車が先に出る・枠より少し早く出る) を許して、ホームを早く空ける。
     3. 遅れている列車は、圧力が無くても最小の停車で出す (遅れを持ち越さない)。
     4. 発着順の入れ替え・優劣なし … Q 3 以上は、枠・種別 (快速・普通・環状線) に関係なく、最小の停車を取った列車から
        出す (先に着いた列車が先に出る。後ろが来ているのに枠の時刻まで居座らない)。
     5. もう無理なとき (Q 5 以上) … 阪和線ホームで発車まで 5分以上ある列車は、枠を手放して鳳派出所へ回送する
        (枠は天王寺の阪和線ホームからの出し直し・次の列車が受け持つ)。
     6. 途中駅の居座り … 環状線・阪和線・大和路線・ゆめ咲線の途中駅で、停車の時間を過ぎても (30秒以上停まって) まだ
        1分以上の待ちが残っている列車は、前 (5ブロック) が空いていれば出す (前との間が空いているのに抑止のように
        ホームに残っていた)。
     7. 駅泊・留置の列車 (朝の枠を待つ)、引上線へ入る列車、抑止・運転整理の列車には手を出さない。
*/
/* 天王寺だけでなく、新線の終点・折り返し駅すべてで同じ整理をする (2026-12 利用者の指摘「王寺の見合わせの復旧後、柏原あたりで大渋滞」) */
const TF_STATIONS = ["天王寺", "王寺", "奈良", "JR難波", "柏原", "久宝寺", "平野", "木津", "和歌山", "日根野", "関西空港", "鳳",
                     "京橋", "西九条", "桜島", "放出", "新大阪"];
/* 見合わせが解けたあと (復旧後) の整理。区間が開くと止まっていた列車が一斉に動き出し、終点・折り返し駅のホームが埋まって
   手前に数珠つなぎができる。解けてから TF_RECOVER_SEC のあいだは、その線区の駅の圧力を TF_RECOVER_BOOST だけ高く見て、
   ホームの列車を早めに (着いた順に) 出し、ホームを空け続ける */
const TF_RECOVER_SEC = 40 * 60;
const TF_RECOVER_BOOST = 3;
function tfLineOf(tid) { const m = /^([A-Za-z]+)_/.exec(tid || ""); return m ? m[1] : ""; }
function tfTrackRecovery(g) {
    const now = g.currentTime;
    const cur = new Set((g.trackMgr.manualSuspensions || []).map(r => tfLineOf(r.trackId)).filter(Boolean));
    g._tfSusp = g._tfSusp || new Set();
    g._tfRecover = g._tfRecover || {};
    g._tfSusp.forEach(line => { if (!cur.has(line)) g._tfRecover[line] = now + TF_RECOVER_SEC; });
    g._tfSusp = cur;
}
function tfRecoverBoost(g, t) {
    const until = g._tfRecover && g._tfRecover[tfLineOf(t.trackId)];
    return until && g.currentTime < until ? TF_RECOVER_BOOST : 0;
}
const TF_LOOKAHEAD = 8;           // 手前を見るブロック数
const TF_SLOW_SEC = 20;           // これ以上止まっている列車を「詰まっている」と数える
const TF_MIN_DWELL = 60;          // ふだんの最小の停車 [秒]
const TF_MIN_DWELL_LATE = 40;     // 遅れているときの最小の停車 [秒]

function tfStationOf(g, t) {
    const b = (g.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
    return b && isRealStationBlock(b) ? blockStationName(b) : "";
}
/** 天王寺へ入ろうとして手前で止まっている列車の重み */
function tfPressure(g, st) {
    let q = 0;
    for (const t of g.trains) {
        if (!t || t.state === "finished" || t.state === "in_depot" || t.currBlockIndex < 0) continue;
        if ((t.stuckTime || 0) < TF_SLOW_SEC) continue;
        const blk = g.trackMgr.blocks[t.trackId];
        if (!blk) continue;
        const here = blk[t.currBlockIndex];
        if (here && isRealStationBlock(here) && blockStationName(here) === st) continue;   // もうホームに居る
        for (let k = 1; k <= TF_LOOKAHEAD; k++) {
            const b = blk[t.currBlockIndex + (t.dir || 1) * k];
            if (!b) break;
            if (b.x === -1000) continue;
            if (isRealStationBlock(b)) {
                if (blockStationName(b) === st) q += Math.min(3, 1 + (t.stuckTime || 0) / 180);
                break;                                              // 途中の駅 (寺田町など) で止まっている列車は、その先を見る
            }
        }
        // 寺田町 (環状線の折り返しの端) で天王寺への乗り移りを待つ列車
        if (here && isRealStationBlock(here) && blockStationName(here) === "寺田町" && st === "天王寺" &&
            /^LoopE/.test(t.trackId) && t.state === "holding") q += Math.min(3, 1 + (t.stuckTime || 0) / 180);
    }
    return q;
}
function tfEarlySec(q) { return q >= 5 ? 240 : q >= 3 ? 180 : q >= 2 ? 120 : q >= 1 ? 60 : 0; }
/** 手を出さない列車 */
function tfSkip(t) {
    return t.type === "留置" || t.type === "貨物" || t.hanwaStable || t.loopStable || t.overnightStable || t.turnbackAt ||
        t.isManuallySuspended || t.recoveryHold || t.jamHold || t.workRun || t.workTrain || t.kourin || t.minorTrouble;
}
/** 枠 (時刻表の発車) を持っている列車か */
function tfHasSlot(t) { return !!(t.loopSlot || t.hanwaSlot || t.hanwaJoin || t.yjSlot || t.trainNo); }

function tfUpdate(g) {
    if (typeof globalThis !== "undefined" && globalThis.__TF_OFF) return;
    const now = g.currentTime;
    for (const st of TF_STATIONS) {
        let qBase = null;
        for (const t of g.trains) {
            if (!t || t.state !== "waiting_start" || !(t.timer > 0)) { if (t && t._tfSt && t.state !== "waiting_start") t._tfSt = null; continue; }
            if (tfStationOf(g, t) !== st) { t._tfSt = null; continue; }
            if (tfSkip(t)) continue;
            // 着いて (待ち始めて) からの時間と、発車の予定を覚える。予定が後ろへずれた (枠を取り直した) ら覚え直す
            if (t._tfSt !== st || now + t.timer > (t._tfDue || 0) + 5) {
                if (t._tfSt !== st) { t._tfArr = now; t._tfNoted = false; }
                t._tfSt = st; t._tfDue = now + t.timer;
            }
            if (qBase === null) qBase = tfPressure(g, st);
            const q = qBase + tfRecoverBoost(g, t);
            const late = (t.delayTime || 0) >= 60;
            const minDwell = (late && t._tfDue - t._tfArr <= 180) ? TF_MIN_DWELL_LATE : TF_MIN_DWELL;
            const slot = tfHasSlot(t);
            // 遅れている列車は詰まりが無くても1分は早く出してよい (枠に追いつく)。枠を取り直して先の発車になった列車は遅れとみなさない
            const behind = late && t._tfDue - t._tfArr <= 180;
            let early = slot ? Math.max(tfEarlySec(q), behind ? 60 : 0) : (q > 0 ? Infinity : 0);
            if (q >= 3) early = Infinity;                               // 優劣なし: 最小の停車を取ったら出す
            // もう無理: 阪和線ホームで発車まで5分以上ある列車は鳳へ回送
            if (st === "天王寺" && q >= 5 && t.timer > 300 && /^Hanwa_/.test(t.trackId) && !t._tfOut && typeof hanwaToDepot === "function" &&
                now - t._tfArr >= TF_MIN_DWELL) {
                t._tfOut = true;
                if (hanwaToDepot(t, st, "鳳")) {
                    t.timer = TF_MIN_DWELL; t._tfSt = null;
                    g.tfStats = g.tfStats || { early: 0, late: 0 };
                    g.tfStats.deadhead = (g.tfStats.deadhead || 0) + 1;
                    continue;
                }
            }
            if (!early) continue;
            const target = Math.max(t._tfArr + minDwell, t._tfDue - early);
            const want = Math.max(0, target - now);
            if (want < t.timer) {
                t.timer = Math.max(CONFIG.TICK_SEC, want);
                if (!t._tfNoted && t._tfDue - target >= 60) {
                    t._tfNoted = true;
                    g.tfStats = g.tfStats || { early: 0, late: 0 };
                    g.tfStats[late ? "late" : "early"]++;
                }
            }
        }
    }
}

/** 途中駅の居座りを解く (前が空いているのに、停車の時間を過ぎてもホームに残っている列車) */
const TF_LINES_RE = /^(Loop|Hanwa|Yamatoji|Kanku|Sakurajima)/;
function tfReleaseIdle(g) {
    if (typeof globalThis !== "undefined" && globalThis.__TF_OFF) return;
    const now = g.currentTime;
    if (g.isEmergency) return;
    for (const t of g.trains) {
        if (!t || (t.state !== "stopped" && t.state !== "holding") || !(t.timer > 60) || !TF_LINES_RE.test(t.trackId || "")) { if (t) t._tfIdleAt = 0; continue; }
        if (tfSkip(t) || t.isFinalStop || !t.hasDeparted || t.holdReason) continue;
        const st = tfStationOf(g, t);
        if (!st || TF_STATIONS.indexOf(st) >= 0 || (typeof canReverseAt === "function" && canReverseAt(st) && st === t.dest)) continue;
        if (!t._tfIdleAt) { t._tfIdleAt = now; continue; }
        if (now - t._tfIdleAt < 30) continue;
        const blk = g.trackMgr.blocks[t.trackId];
        let clear = true;
        for (let k = 1; k <= 5 && clear; k++) {
            const b = blk[t.currBlockIndex + (t.dir || 1) * k];
            if (!b) { clear = false; break; }
            if (b.lanes.some(x => x && x !== t)) clear = false;
        }
        if (!clear) continue;
        t.timer = CONFIG.TICK_SEC;
        g.tfStats = g.tfStats || { early: 0, late: 0 };
        g.tfStats.released = (g.tfStats.released || 0) + 1;
    }
}

(function () {
    const baseUpd = OperationsManager.prototype.update;
    OperationsManager.prototype.update = function (ct) {
        baseUpd.call(this, ct);
        try { tfTrackRecovery(this.game); tfUpdate(this.game); tfReleaseIdle(this.game); } catch (e) { /* 整理に失敗しても運転は続ける */ }
    };
})();

/* ------------------------------------------------------------------ 大和路線の普通の待避 (2026-12 利用者の指摘「大和路線の普通の待避駅で大渋滞」)
   阪和線の普通の待避の決まり (js/38o-hanwa.js の hanwaLocalYieldTo) を大和路線にも使う。本線用の待避・続行間隔の判定は通さない。
   (1) すぐ後ろが快速 (大和路快速・区間快速・快速) で、次の待避駅までに追いつかれる見込みのときだけ待つ。追いつかれなければすぐ出る
   (2) すぐ後ろが普通 … その普通が快速を待っていれば、その快速で (1) を見る。向かって来ているだけならすぐ出る
   (3) この駅で2本以上に抜かれたら、快速が1つ手前の閉塞か同じ駅に居るときだけ待つ
   待ちの上限は 12分 (遅れを広げない)。見るのは閉塞の空き・信号の故障・見合わせだけ */
const YJ_OVERTAKE_STATIONS = ["天王寺", "平野", "久宝寺", "柏原", "王寺", "奈良"];
const YJ_LOCAL_WAIT_MAX = 12 * 60;
function yjIsLocal(t) { return !!t && t.type === "普通" && isYamatojiTrack(t.trackId); }
function yjIdxOf(name) { return lineStationIdx("yamatoji", name); }
function yjHereOf(t) {
    const b = t && (t.game.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
    return b && isRealStationBlock(b) ? blockStationName(b) : "";
}
function yjNextOvertakeIdx(t) {
    const U = UNITS_PER_STATION, here = Math.floor(t.currBlockIndex / U);
    let best = -1;
    YJ_OVERTAKE_STATIONS.forEach(n => {
        const i = yjIdxOf(n);
        if (i === undefined || (i - here) * t.dir <= 0) return;
        if (best < 0 || (i - best) * t.dir < 0) best = i;
    });
    return best < 0 ? -1 : best * U;
}
function yjEtaTo(o, idx) {
    const U = UNITS_PER_STATION, run = BLOCK_RUN_SEC[o.type] || BLOCK_RUN_SEC["普通"];
    const n = (idx - o.currBlockIndex) * o.dir;
    if (n <= 0) return 0;
    let sec = n * run + ((o.state === "stopped" || o.state === "holding" || o.state === "waiting_start") ? Math.max(0, o.timer) : 0);
    for (let i = o.currBlockIndex + o.dir; (idx - i) * o.dir > 0; i += o.dir) {
        if (i % U) continue;
        const b = (o.game.trackMgr.blocks[o.trackId] || [])[i];
        if (b && isRealStationBlock(b) && yjShouldStop(o, blockStationName(b))) sec += 40;
    }
    return sec;
}
function yjIsHigher(o, t) { return o.type !== "普通" && o.type !== "貨物" && o.type !== "回送" && o.getPriority() > t.getPriority(); }
function yjLocalYieldTo(t) {
    const nxt = yjNextOvertakeIdx(t);
    if (nxt < 0) return null;
    const blks = t.game.trackMgr.blocks[t.trackId];
    if ((t._yjPassed || 0) >= 2) {
        for (const k of [0, 1]) {
            const b = blks[t.currBlockIndex - t.dir * k];
            const e = b && b.lanes.find(o => o && o !== t && o.dir === t.dir && o.state !== "finished" && yjIsHigher(o, t) &&
                                             !(k === 0 && o.hasDeparted && o.state === "running"));
            if (e) return e;
        }
        return null;
    }
    const f = hanwaFollower(t);
    if (!f) return null;
    let e = f.train;
    if (!yjIsHigher(e, t)) {
        if (!(e.type === "普通" && e._yjYield && e._yjWaitFor && e._yjWaitFor.state !== "finished")) return null;
        e = e._yjWaitFor;
        if (e.trackId !== t.trackId || (e.currBlockIndex - t.currBlockIndex) * t.dir > 0) return null;
    }
    // 優等が動けずにいる (2分以上) なら待たない (待つと詰まりが後ろへ伸びる)
    if ((e.stuckTime || 0) >= 120) return null;
    return yjEtaTo(e, nxt) <= yjEtaTo(t, nxt) + (BLOCK_RUN_SEC[e.type] || 40) ? e : null;
}
function yjCountPassed(t, here) {
    if (t._yjAt !== here) { t._yjAt = here; t._yjPassed = 0; t._yjWait = 0; t._yjSeen = []; }
    const my = t.currBlockIndex;
    (t._yjSeen || []).forEach(o => { if (o.trackId === t.trackId && (o.currBlockIndex - my) * t.dir > 0) t._yjPassed++; });
    const blks = t.game.trackMgr.blocks[t.trackId], seen = [];
    for (let k = 0; k <= UNITS_PER_STATION * 3; k++) {
        const b = blks[my - t.dir * k];
        if (!b) break;
        b.lanes.forEach(o => { if (o && o !== t && o.dir === t.dir && yjIsHigher(o, t)) seen.push(o); });
    }
    t._yjSeen = seen;
}
/* 本来の判定 (続行間隔・信号・番線) はそのまま通し、ふだんの待避 (_routineHold) で止めるときだけ上の決まりで見直す。
   ★本来の判定を丸ごと置き換えると、続行間隔を見なくなって駅間で詰まった (1日の延べの停止 2040 → 4341分) */
(function () {
    const prev = Train.prototype.checkHold;
    Train.prototype.checkHold = function (isStarting) {
        const held = prev.call(this, isStarting);
        if (!held || !this._routineHold || (typeof globalThis !== "undefined" && globalThis.__TF_OFF)) return held;
        if (!yjIsLocal(this) || !this.hasDeparted || this.workStops || this.turnbackTrack || this.trackReservation) return held;
        const here = yjHereOf(this);
        if (!here || here === this.dest || YJ_OVERTAKE_STATIONS.indexOf(here) < 0) return held;
        const blks = this.game.trackMgr.blocks[this.trackId], nextBlk = blks && blks[this.currBlockIndex + this.dir];
        if (!nextBlk || nextBlk.x === -1000 || this.findFreeLane(nextBlk) < 0) return held;
        // 次の2閉塞も空いているときだけ (前の列車に詰め寄らない)
        const n2 = blks[this.currBlockIndex + this.dir * 2];
        if (n2 && n2.lanes.some(x => x && x !== this)) return held;
        yjCountPassed(this, here);
        this._yjWait = (this._yjWait || 0) + CONFIG.TICK_SEC;
        const e = this._yjWait < YJ_LOCAL_WAIT_MAX ? yjLocalYieldTo(this) : null;
        this._yjYield = !!e; this._yjWaitFor = e;
        return e ? held : false;
    };
})();
