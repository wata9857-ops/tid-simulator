/* 新線の非常時の運転整理 (SuperTID 非常時運転整理規程 Ver.1.0。2026-12 利用者の指定)

   見合わせの区間 (trackMgr.manualSuspensions) から、どの線区のどこが止まっているかを 15秒ごとに見て、
   走っている列車の行先・種別を直し、これから出す列車 (枠) を取りやめる。区間が開いたら自然に元へ戻る
   (枠は時刻が来たものから順に出るので、一斉には出ない)。

   A 環状線 … 大和路快速・区間快速は JR難波 (天王寺〜JR難波が止まっていれば久宝寺) 止まり、4本に1本取りやめ。
              環状線の普通は2本に1本取りやめ。関空・紀州路快速は天王寺止まり (環状線からの枠は天王寺から出す)、
              環状線からの枠は2本に1本取りやめ。はるか・くろしおは運休
   B 大和路線 … 環状線から大和路線へ入る快速は天王寺止まり・環状線始発の大和路線の枠は取りやめ。おおさか東線の直通快速は運休
              (走っているものは久宝寺止まり)
   C-1 日根野〜関西空港 … 分割・併結をやめて全編成を和歌山へ (紀州路快速)。関西空港発の枠・はるかは取りやめ
   C-2 日根野〜和歌山   … 分割・併結をやめて全編成を関西空港へ (関空快速)。くろしおは取りやめ
   C-3 天王寺〜日根野   … 関空・紀州路快速の枠は取りやめ。はるか・くろしおは運休。環状線への直通は天王寺止まり
   区間の手前での折り返し・抑止は、これまでどおり見合わせの共通の処理 (js/26-incidents.js ほか) が受け持つ */

const NL_EMG_LOOP_DEST = (n) => LOOP_PLACES.indexOf(n) >= 0 && ["天王寺", "新今宮", "今宮"].indexOf(n) < 0;

/** いま止まっている線区・区間 */
function nlEmgCompute(g) {
    const U = UNITS_PER_STATION, hn = 84;
    const tn = lineStationIdx("yamatoji", "天王寺"), jn = lineStationIdx("yamatoji", "JR難波");
    const s = { loop: false, yamatoji: false, yjNamba: false, kanku: false, hanwaMid: false, hanwaSouth: false, higashi: false };
    (g.trackMgr.manualSuspensions || []).forEach(r => {
        const tid = r.trackId || "", a = Math.floor(r.start / U), z = Math.ceil(r.end / U);
        if (/^Loop/.test(tid)) s.loop = true;
        else if (/^Yamatoji_/.test(tid)) {
            s.yamatoji = true;
            if (tn !== undefined && jn !== undefined && z >= Math.min(tn, jn) && a <= Math.max(tn, jn)) s.yjNamba = true;
        }
        else if (/^Kanku_/.test(tid)) s.kanku = true;
        else if (/^Hanwa_/.test(tid)) { if (a < hn) s.hanwaMid = true; if (z > hn) s.hanwaSouth = true; }
        else if (/^Higashi_/.test(tid)) s.higashi = true;
    });
    s.any = s.loop || s.yamatoji || s.kanku || s.hanwaMid || s.hanwaSouth;
    return s;
}
function nlEmg(g) { return (g && g.nlEmgState) || {}; }
function nlEmgNote(g, key, msg) {
    g.nlEmgNoted = g.nlEmgNoted || {};
    if (g.nlEmgNoted[key]) return;
    g.nlEmgNoted[key] = true;
    if (g.ui) g.ui.updateBanner("【新線 運転整理】" + msg, "banner-orange");
}
/** その枠を取りやめるか (阪和線の枠) */
function nlEmgCancelHanwa(g, s) {
    const e = nlEmg(g);
    if (!e.any) return false;
    const haruka = s.kind === "haruka" || s.kind === "harukaUp", kuro = s.kind === "kuro" || s.kind === "kuroUp";
    if (haruka && (e.loop || e.hanwaMid || e.kanku)) return true;
    if (kuro && (e.loop || e.hanwaMid || e.hanwaSouth)) return true;
    if (e.kanku && s.kind === "kankuUp") return true;
    if (e.hanwaMid && (s.kind === "loop" || s.kind === "kankuUp" ||
                       (s.kind === "tn" && (s.kishuDest || s.hanwaKind === "関空快速" || s.hanwaKind === "紀州路快速")))) return true;
    // 環状線の障害: 環状線からの関空・紀州路快速 (天王寺から出す) を2本に1本 (天王寺の満線を防ぐ)
    if (e.loop && s.kind === "loop") { g.nlEmgCnt = (g.nlEmgCnt || 0) + 1; return g.nlEmgCnt % 2 === 0; }
    return false;
}

/* ------------------------------------------------------------------ 枠の取りやめ */
(function () {
    // 阪和線: 枠を受け持たせる前に見る
    const prevNext = Spawner.prototype.hanwaNextSlot;
    Spawner.prototype.hanwaNextSlot = function (kinds, minLead, maxLead, filter) {
        const g = this.game;
        return prevNext.call(this, kinds, minLead, maxLead, (s) => !nlEmgCancelHanwa(g, s) && (!filter || filter(s)));
    };
    const prevStep = Spawner.prototype.hanwaSlotStep;
    Spawner.prototype.hanwaSlotStep = function (ct) {
        const g = this.game;
        if (nlEmg(g).any && ct >= (this.hanwaStepNext || 0)) {
            hanwaAllSlots(this).forEach(s => {
                if (s.done || hanwaHolder(s) || hanwaSlotAt(s) - ct > 1800) return;
                if (nlEmgCancelHanwa(g, s)) { s.done = true; s.cancelled = true; hanwaNote(g, "emgCancel", s, null); }
            });
        }
        return prevStep.call(this, ct);
    };
    // 大和路線
    const prevYj = Spawner.prototype.yjSpawnSlot;
    Spawner.prototype.yjSpawnSlot = function (s, ct) {
        const e = nlEmg(this.game);
        if ((e.loop || e.yamatoji) && /^Loop/.test(s.track || "") && s.kind !== "local") { s.done = true; s.cancelled = true; return false; }
        if (e.loop && s.kind !== "local") {
            if (NL_EMG_LOOP_DEST(s.dest)) s.dest = e.yjNamba ? "久宝寺" : "JR難波";
            this.nlEmgYj = (this.nlEmgYj || 0) + 1;
            if (this.nlEmgYj % 4 === 0) { s.done = true; s.cancelled = true; return false; }
        }
        return prevYj.call(this, s, ct);
    };
    // 環状線の普通: 2本に1本
    const prevLoop = Spawner.prototype.loopSpawnSlot;
    Spawner.prototype.loopSpawnSlot = function (s, ct) {
        if (nlEmg(this.game).loop && !s.nlEmgSeen) {
            s.nlEmgSeen = true;
            this.nlEmgLoop = (this.nlEmgLoop || 0) + 1;
            if (this.nlEmgLoop % 2 === 0) { s.done = true; s.cancelled = true; return false; }
        }
        return prevLoop.call(this, s, ct);
    };
    // おおさか東線の直通快速 (B)
    const prevHg = Spawner.prototype.checkHigashiSpawns;
    Spawner.prototype.checkHigashiSpawns = function (ct) {
        if (nlEmg(this.game).yamatoji) {
            (this.higashiRapidDown || []).forEach(r => { if (!r.done && ct >= r.at) { r.done = true; r.cancelled = true; } });
            const day = Math.floor(ct / 86400);
            (this.higashiSlotsOf ? this.higashiSlotsOf(day) : []).forEach(s => {
                if (s.rapid && !s.done && !higashiSlotHolder(s) && s.at - ct < 1800) { s.done = true; s.cancelled = true; }
            });
        }
        return prevHg.call(this, ct);
    };
})();

/* ------------------------------------------------------------------ 走っている列車の整理 */
function nlEmgFixTrain(g, t, e) {
    if (t.state === "finished" || t.state === "in_depot") return;
    const tid = t.trackId || "", U = UNITS_PER_STATION, B = g.trackMgr.blocks;
    const here = Math.round(t.currBlockIndex / U);
    const reach = (dest) => lineReachable(B, tid, here, dest);
    // A: 大和路線の快速系 (環状線へ向かう) → JR難波 / 久宝寺
    if (e.loop && t.yjKind && t.yjKind !== "local" && /^Yamatoji_/.test(tid) && NL_EMG_LOOP_DEST(t.dest)) {
        const d = !e.yjNamba && reach("JR難波") ? "JR難波" : "久宝寺";
        if (reach(d)) { t.dest = d; t.yjLoopRun = false; t.yjFinalDest = null; nlEmgNote(g, "yjA", "環状線の見合わせのため、大和路快速・区間快速は JR難波 (または久宝寺) 発着とします。"); }
    }
    // A・C-3: 阪和線から環状線への直通 → 天王寺止まり
    if ((e.loop || e.hanwaMid) && tid === "Hanwa_Down" && (t.hanwaLoopUp || NL_EMG_LOOP_DEST(t.dest))) {
        t.hanwaLoopUp = false; t.dest = "天王寺";
        nlEmgNote(g, "hwA", "環状線への直通を中止し、関空快速・紀州路快速は天王寺止まりとします。");
    }
    // B: 環状線から大和路線へ入る快速系 → 天王寺止まり、直通快速 (おおさか東線) → 久宝寺止まり
    if (e.yamatoji && t.yjKind && t.yjKind !== "local" && /^Loop/.test(tid) && !NL_EMG_LOOP_DEST(t.dest) && t.dest !== "天王寺" && reach("天王寺")) {
        t.dest = "天王寺"; t.yjFinalDest = null;
        nlEmgNote(g, "yjB", "大和路線の見合わせのため、環状線から大和路線への直通を中止します。");
    }
    if (e.yamatoji && t.higashiRapid && /^Higashi_/.test(tid) && t.dir === 1 && t.dest !== "久宝寺" && reach("久宝寺")) {
        t.dest = "久宝寺";
        nlEmgNote(g, "hgB", "大和路線の見合わせのため、おおさか東線の直通快速は運転を取りやめます (久宝寺止まり)。");
    }
    // C-1 / C-2: 日根野の分割・併結をやめて、全編成を片方へ
    if ((e.kanku || e.hanwaSouth) && !(e.kanku && e.hanwaSouth) && /^(Hanwa|Kanku)_/.test(tid)) {
        const toKix = e.hanwaSouth;
        const rapid = t.hanwaKind === "関空快速" || t.hanwaKind === "紀州路快速";
        if (t.hanwaSplit) t.hanwaSplit = null;
        if (t.hanwaJoin) { const s = t.hanwaJoin; if (t.hanwaRole && s[t.hanwaRole] === t) s[t.hanwaRole] = null; t.hanwaJoin = null; t.hanwaRole = null; }
        if (rapid && tid === "Hanwa_Up" && here < 84) {
            const d = toKix ? "関西空港" : "和歌山";
            if (t.dest !== d && reach(d)) { t.dest = d; t.hanwaKind = toKix ? "関空快速" : "紀州路快速"; }
        }
        nlEmgNote(g, toKix ? "c2" : "c1", toKix ? "日根野〜和歌山の見合わせのため、関空・紀州路快速は分割せず全編成を関西空港行きとします。"
                                              : "日根野〜関西空港の見合わせのため、関空・紀州路快速は分割せず全編成を和歌山行きとします。");
    }
}
(function () {
    const prev = Spawner.prototype.update;
    Spawner.prototype.update = function (currentTime) {
        const g = this.game;
        if (currentTime >= (g.nlEmgNext || 0)) {
            g.nlEmgNext = currentTime + 15;
            const was = g.nlEmgState;
            g.nlEmgState = nlEmgCompute(g);
            if (was && was.any && !g.nlEmgState.any) {
                g.nlEmgNoted = {};
                if (g.ui) g.ui.updateBanner("【新線 運転整理】見合わせが解除されました。枠の時刻の来た列車から順に通常の運転へ戻します。", "banner-blue");
            }
            if (g.nlEmgState.any) {
                try { g.trains.forEach(t => nlEmgFixTrain(g, t, g.nlEmgState)); }
                catch (err) { console.error("新線の運転整理: " + err + " " + (err.stack || "")); }
            }
        }
        return prev.call(this, currentTime);
    };
})();

/* ------------------------------------------------------------------ 森ノ宮支所の出入り (2026-12 利用者の指摘)
   森ノ宮支所は京橋〜大阪城公園の大阪城公園の隣にあり、京橋の分岐からだけ出入りする。支所に入る列車は外回りの京橋行き普通
   (環状線では回送をほとんど走らせない)。京橋に着いたら、そのまま支所へ入る */
function nlMoriRename(t, here) {
    const g = t.game, sp = g.spawner;
    sp.activeTrainNos.delete(t.trainNo);
    t.type = "普通"; t.dest = "京橋";
    t.trainNo = sp.generateTrainNumber("普通", t.dir, here || "", t.trackId, "京橋");
    t.dutyName = t.trainNo;
    sp.activeTrainNos.add(t.trainNo);
    t.moriDepot = true; t.nextAction = "turnback"; t.yjKaiso = false; t.hanwaLoopUp = false; t.isFinalStop = false;
    if (here) {
        t.startName = here; t.state = "waiting_start"; t.timer = 90;
        t.hasDeparted = false; t.hasStoppedAtCurrent = false; t.stuckTime = 0;
    }
}
(function () {
    const prev = Train.prototype.executeTurnBack;
    Train.prototype.executeTurnBack = function () {
        if (this.moriDepot && /^Loop/.test(this.trackId || "")) {
            const b = (this.game.trackMgr.blocks[this.trackId] || [])[this.currBlockIndex];
            if (b && isRealStationBlock(b) && blockStationName(b) === "京橋" && DEPOTS["森ノ宮"]) {
                this.moriDepot = false;
                this.enterDepot("森ノ宮");
                return;
            }
        }
        return prev.call(this);
    };
    // 支所へ入る京橋行き (日根野・奈良支所の編成) を、環状線の編成の規則で縮めない
    const prevFix = OperationsManager.prototype.fixIllegalStock;
    OperationsManager.prototype.fixIllegalStock = function (t) {
        if (t && t.moriDepot) return false;
        return prevFix.apply(this, arguments);
    };
})();

/* ★京橋で置けなかった列車の編成が「京橋」(学研都市線の 207系・321系の在庫) に返され、二度と使われずに消えていた
     (2026-12 利用者の指摘「323系が20本いるはずが10本しか見えない」。種 20260922 で 6時に 11本が京橋の在庫に入っていた)。
     森ノ宮支所の編成 (323系・森ノ宮で休む日根野/奈良支所の編成) は森ノ宮支所の在庫へ返す */
(function () {
    const once = () => {
        const g = (typeof nlOpsGame === "function") ? nlOpsGame() : null;
        if (!g || !g.fleet || g.fleet.__moriRelease) return;
        g.fleet.__moriRelease = true;
        const prev = g.fleet.release.bind(g.fleet);
        g.fleet.release = function (name, vs) {
            if (name === "京橋" && DEPOTS["森ノ宮"] && (vs || []).length &&
                vs.every(v => v.group === "MORINOMIYA" || v.group === "HINENO" || v.group === "NARA")) return prev("森ノ宮", vs);
            return prev(name, vs);
        };
    };
    const prevUp = Spawner.prototype.update;
    Spawner.prototype.update = function (ct) {
        once();
        if (!this.nlMoriStocked) { this.nlMoriStocked = true; try { nlMoriStock(this.game); } catch (e) { console.error("森ノ宮の在庫: " + e); } }
        return prevUp.call(this, ct);
    };
})();

/* ★森ノ宮支所は京橋〜大阪城公園の間 (大阪城公園の隣。京橋の分岐から入る) に描く (利用者の指摘 2026-12) */
(function () {
    const dep = DEPOTS["森ノ宮"];
    const a = lineStationIdx("loop_e", "京橋"), b = lineStationIdx("loop_e", "大阪城公園"), m = lineStationIdx("loop_e", "森ノ宮");
    if (dep && a !== undefined && b !== undefined && m !== undefined) dep.drawOffset = { x: (a + b) / 2 - m, y: dep.drawOffset ? dep.drawOffset.y : 0 };
})();

/* ★森ノ宮支所に夜を明かす奈良支所・日根野支所の編成 (朝の環状線発の大和路快速・関空紀州路快速のぶん)。
     大和路快速は 221系だけ・8両 (8両の編成か 4両+4両)、関空紀州路快速は 223系/225系の 4両+4両 (利用者の指摘 2026-12:
     森ノ宮に 205系や 4両1本だけが居た)。それ以外の奈良・日根野の編成は本拠へ戻す */
const NL_MORI_SETS = { NARA: 2, HINENO: 2 };
function nlMoriStock(g) {
    const P = g.fleet.pools || {}, mori = P["森ノ宮"];
    if (!mori) return;
    const home = { NARA: DEPOTS["平城山"] ? "平城山" : "奈良", HINENO: "日根野" };
    // いったん全部本拠へ
    for (const v of mori.slice()) {
        if (!home[v.group] || !P[home[v.group]]) continue;
        mori.splice(mori.indexOf(v), 1); v.at = home[v.group]; P[home[v.group]].push(v);
    }
    const take = (grp, ok) => {
        const src = P[home[grp]];
        if (!src) return;
        for (let n = 0; n < NL_MORI_SETS[grp]; n++) {
            let pick = src.filter(v => ok(v) && v.cars === 8).slice(0, 1);
            if (!pick.length) { const f = src.filter(v => ok(v) && v.cars === 4); if (f.length >= 2) pick = f.slice(0, 2); }
            if (!pick.length) return;
            pick.forEach(v => { src.splice(src.indexOf(v), 1); v.at = "森ノ宮"; mori.push(v); });
        }
    };
    take("NARA", v => v.group === "NARA" && VEH.is221(v));
    take("HINENO", v => v.group === "HINENO" && (VEH.is223(v) || VEH.is225(v)));
}

/** 京橋 (環状線) のその線路のホームに空きがあるか (森ノ宮支所から京橋始発で出す前に見る) */
function nlKyobashiFree(g, trackId) {
    const i = lineStationIdx("loop_e", "京橋");
    const b = i === undefined ? null : (g.trackMgr.blocks[trackId] || []).find(x => x.stationIdx === i && x.x !== -1000);
    if (!b) return false;
    /* その向きのホーム (内回り 3番・外回り 4番) が空いているか。ほかの向きのホームが空いていても出さない
       (以前は 4番だけ空いていても出し、京橋始発の内回りが 4番に現れた。2026-12 利用者の指摘) */
    const own = stationRouteLanes("京橋", trackId, "arrive") || [];
    return own.length ? own.some(l => b.lanes[l] === null) : b.lanes.some(l => l === null);
}
