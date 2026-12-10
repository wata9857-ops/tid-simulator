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
const TF_STATIONS = ["天王寺"];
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
        let q = null;
        for (const t of g.trains) {
            if (!t || t.state !== "waiting_start" || !(t.timer > 0)) { if (t && t._tfSt && t.state !== "waiting_start") t._tfSt = null; continue; }
            if (tfStationOf(g, t) !== st) { t._tfSt = null; continue; }
            if (tfSkip(t)) continue;
            // 着いて (待ち始めて) からの時間と、発車の予定を覚える。予定が後ろへずれた (枠を取り直した) ら覚え直す
            if (t._tfSt !== st || now + t.timer > (t._tfDue || 0) + 5) {
                if (t._tfSt !== st) { t._tfArr = now; t._tfNoted = false; }
                t._tfSt = st; t._tfDue = now + t.timer;
            }
            if (q === null) q = tfPressure(g, st);
            const late = (t.delayTime || 0) >= 60;
            const minDwell = (late && t._tfDue - t._tfArr <= 180) ? TF_MIN_DWELL_LATE : TF_MIN_DWELL;
            const slot = tfHasSlot(t);
            // 遅れている列車は詰まりが無くても1分は早く出してよい (枠に追いつく)。枠を取り直して先の発車になった列車は遅れとみなさない
            const behind = late && t._tfDue - t._tfArr <= 180;
            let early = slot ? Math.max(tfEarlySec(q), behind ? 60 : 0) : (q > 0 ? Infinity : 0);
            if (q >= 3) early = Infinity;                               // 優劣なし: 最小の停車を取ったら出す
            // もう無理: 阪和線ホームで発車まで5分以上ある列車は鳳へ回送
            if (q >= 5 && t.timer > 300 && /^Hanwa_/.test(t.trackId) && !t._tfOut && typeof hanwaToDepot === "function" &&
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
        try { tfUpdate(this.game); tfReleaseIdle(this.game); } catch (e) { /* 整理に失敗しても運転は続ける */ }
    };
})();
