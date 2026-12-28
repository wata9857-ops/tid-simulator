/* 線区の輸送力に合わせた運転本数の調整 (運休・出区見合わせ・途中駅での打ち切り・臨時列車・段階的な本数の回復)。
   利用者の依頼 (2026-12)「運転本数の削減と臨時列車の設定を実際の運行に反映」「見合わせに限らず、列車のトラブル・
   線路容量や駅の処理能力が下がるあらゆる状況を対象に」。

   ■ 何が困っていたか
     輸送障害でも所定の本数を走らせ続けようとするので、支障の手前・折返し駅に列車が溜まり、
     溜まった列車がさらに後ろを止めていた (美章園・寺田町・柏原などの大渋滞)。
     総合指令 (js/38y-command-center.js) の「運転本数」の方針は文章だけで、列車の数は変わらなかった。

   ■ 考え方 (線区全体の指標を見る)
     線区 (本線は指令の台ごとに 京阪神・琵琶湖・姫路以西 の3つ) ごとに 30秒おきに
       n       営業中の旅客列車の数
       stuck   2分以上動けない列車
       between 駅間で止まっている列車
       trouble 故障などで止まっている列車
       susp    見合わせ区間があるか (あれば、両側の折返し駅の番線の数)
     を数え、詰まりの度合い P = (stuck + 1.5 × between) / n を出す。
     線区が受け持てる本数の割合 f を
       平常 1.0 / 列車のトラブル 0.6 / 詰まり 0.9 − (P − 0.12) × 1.8 / 見合わせ 0.2 + 0.08 × 折返し駅の番線 (最大 0.5)
     のいちばん小さいもの (0.25〜1) とする (2026-12-26 利用者の指摘「もう少し厳しめに」)。下げるときはすぐ、上げるときは
     「詰まりが解けて駅間停車が無い」ときだけ 5分ごとに +0.1 (段階的な回復。目安 40 → 60 → 80 → 100%)。
     ふだんの在線本数 (base) は、平常のあいだの在線数のならし (時間帯の需要に合わせて動く)。
   ■ 実際にすること
     1. 運休 (始発駅) … f × base を超える列車は、始発駅で生成しない (GameSystem.addTrain)。
        快速・普通の割合がふだんより片寄っているときは、少ない方の種別を1本までは通す。
     2. 出区見合わせ … 同じ条件で、車両所からの出区を待たせる (Train.tryDepotOut)。
     3. 途中駅での打ち切り (間引き) … 在線が上限を2本以上超え、詰まりが大きい (P ≥ 0.18) とき、
        前の列車との間隔がいちばん詰まっている列車を、近くの折り返せる駅で打ち切って折り返す (反対方向の輸送に回す)。
        車両所のある駅なら入区させる。3分に1本 (P ≥ 0.4 なら2本) まで。
     4. 臨時列車 … 本数を減らした線区が回復に向かうとき、間隔が 15分以上 (ふだんの 2.5倍以上) 開いた所に、
        その間に面した車両所の待機編成で臨時列車 (9000番台の列車番号) を出す。新しい車両は作らない。20分に1本・1日8本まで。
     5. 総合指令 … 線区ごとに「輸送力の低下」の事象を持ち、運転本数の方針 (割合・理由)・運休/打ち切り/出区見合わせ/臨時列車を
        方針の履歴と全体連絡・関係箇所 (車両指令・乗務員指令・営業指令) の連絡に出す。
   ■ 比べる
     globalThis.__CAP_OFF を true にすると、数えるだけで何もしない (tools/check_capacity_compare.js)。 */

const CAP_TICK = 30;
const CAP_UP_STEP = 0.1, CAP_UP_EVERY = 300;      // 回復は5分ごとに +10%
const CAP_THIN_EVERY = 180;
const CAP_RINJI_EVERY = 1200, CAP_RINJI_DAY = 8;
const CAP_PAS_TYPES = ["普通", "快速", "新快速", "区間快速", "丹波路快速", "大和路快速", "関空快速", "紀州路快速", "直通快速", "みやこ路快速"];

function capOff() { return typeof globalThis !== "undefined" && !!globalThis.__CAP_OFF; }
function capPassType(type) { return !!type && type !== "回送" && type !== "貨物" && type !== "特急" && type !== "臨時"; }
/** 線区のまとまり (本線は指令の台ごと) */
function capGroupOf(tid, stIdx) {
    const k = ccLineKey(tid);
    if (!k || k === "freight" || k === "umeda") return null;
    return k === "main" ? "main:" + ccDeskOf(tid, stIdx) : k;
}
function capGroupName(g) {
    return { "main:keihanshin": "JR京都線・JR神戸線", "main:biwako": "琵琶湖線", "main:sanyo": "JR神戸線 (姫路以西)" }[g] || CC_LINE_NAMES[g] || g;
}
function capDeskOf(g) { return g.indexOf("main:") === 0 ? g.slice(5) : ccDeskOfLine(g); }
function capTrainGroup(game, t) {
    let si;
    try { si = commStationIdx(game, t); } catch (e) { si = undefined; }
    return capGroupOf(t.trackId, si);
}

class CapacityControl {
    constructor(game) {
        this.game = game;
        this.st = {};             // まとまり → 状態
        this.next = 0;
        this.log = [];            // したこと (新しい順に画面へ)
        this.rinjiSeq = 0;
        this.stats = { cancel: 0, depotHold: 0, thin: 0, rinji: 0, levelChange: 0, samples: 0 };
        this.pHist = {};          // 詰まりの度合いの分布 (調整用)
    }
    now() { return this.game.currentTime; }
    S(g) {
        return this.st[g] || (this.st[g] = { g: g, base: 0, n: 0, stuck: 0, between: 0, trouble: 0, susp: false, P: 0, f: 1, fTarget: 1,
                                             lastUp: 0, lastThin: 0, lastRinji: 0, degradedAt: null, lastDegraded: -1e9, mix: {}, baseMix: {},
                                             cancels: 0, holds: 0, thins: 0, rinji: 0, reason: "", level: "平常", lastCancelNote: 0 });
    }

    // ------------------------------------------------------------ 数える
    measure() {
        const g = this.game, now = this.now();
        const cnt = {};
        Object.keys(this.st).forEach(k => { const s = this.st[k]; s._n = 0; s._stuck = 0; s._between = 0; s._trouble = 0; s._mix = {}; s._susp = false; s._lanes = 0; s._head = 0; });
        g.trains.forEach(t => {
            if (!t || !t.trainNo || t.state === "finished" || t.state === "in_depot" || t.overnightStable) return;
            if (!capPassType(t.type) && !t.ccRinji) return;
            const grp = capTrainGroup(g, t);
            if (!grp) return;
            const s = this.S(grp);
            if (s._n === undefined) { s._n = 0; s._stuck = 0; s._between = 0; s._trouble = 0; s._mix = {}; }
            s._n++;
            s._mix[t.type] = (s._mix[t.type] || 0) + 1;
            if (t.minorTrouble || (t.troubleInfo && t.troubleInfo.active)) s._trouble++;
            if (!t.hasDeparted || t._routineHold || t.state === "turning_back" || t.ccHold || t.commHoldLimit) return;
            /* ふだんの信号待ち・始発や折り返しの待ちは数えない。3分以上動けない列車だけ。
               そのうち、前に列車のいない先頭 (詰まりの元) は head として別に数える */
            const st3 = (t.stuckTime || 0) >= 180;
            if (st3) s._stuck++;
            if (st3 && !ccHere(g, t)) s._between++;
            let head = false;
            try { head = typeof trainStalledAbnormally === "function" && !t.isManuallySuspended && trainStalledAbnormally(t, 180); } catch (e) { head = false; }
            if (head) s._head = (s._head || 0) + 1;
        });
        (g.trackMgr.manualSuspensions || []).forEach(r => {
            const grp = capGroupOf(r.trackId, ccStIdx(g, r.trackId, r.start));
            if (!grp) return;
            // 数分で解ける見合わせ (確認のための短い停止) では本数を減らさない
            if (r.owner && g.ops && g.ops.shortTurnRemain(r.owner, null) < 900) return;
            const s = this.S(grp);
            if (s._susp) return;
            s._susp = true;
            const a = ccStToward(g, r.trackId, r.start, -1), b = ccStToward(g, r.trackId, r.end, 1);
            s._lanes = (a ? a.lanes : 0) + (b ? b.lanes : 0);
            s._suspText = [a && a.name, b && b.name].filter(Boolean).join("〜");
        });
        Object.keys(this.st).forEach(k => {
            const s = this.st[k];
            s.n = s._n || 0; s.stuck = s._stuck || 0; s.between = s._between || 0; s.trouble = s._trouble || 0;
            s.head = s._head || 0;
            s.mix = s._mix || {}; s.susp = !!s._susp; s.lanes = s._lanes || 0; s.suspText = s._suspText || "";
            s.P = (s.stuck + 1.5 * s.between) / Math.max(6, s.n);
            // 詰まりが続いているか (原因のある詰まりが 90秒続いたら)
            const bad = s.P > 0.12 && s.stuck >= 3 && (s.head > 0 || s.trouble > 0 || s.susp);
            s.badN = bad ? (s.badN || 0) + 1 : 0;
            const b = Math.min(9, Math.floor(s.P * 20));
            this.pHist[b] = (this.pHist[b] || 0) + 1;
        });
        this.stats.samples++;
    }

    // ------------------------------------------------------------ 受け持てる割合を決める
    decide(s) {
        const now = this.now();
        let fT = 1, why = [];
        if (s.trouble && s.stuck >= 2) { fT = Math.min(fT, 0.6); why.push(`故障などで止まった列車 ${s.trouble}本`); }
        if (s.badN >= 3) { fT = Math.min(fT, 0.9 - (s.P - 0.12) * 1.8); why.push(`動けない列車 ${s.stuck}本・駅間停車 ${s.between}本 (在線 ${s.n}本)`); }
        if (s.susp) { fT = Math.min(fT, Math.min(0.5, 0.2 + 0.08 * s.lanes)); why.push(`${s.suspText}間 見合わせ (両側の折返し駅の番線 計${s.lanes}線)`); }
        fT = Math.max(0.25, Math.min(1, fT));
        s.fTarget = fT;
        const prevF = s.f;
        if (fT < s.f - 0.02) {
            // 下げるのはすぐ
            if (s.f >= 0.99) { s.degradedAt = now; s.baseAtDegrade = s.base; s.baseMix = Object.assign({}, s.mixBase || s.mix); }
            s.f = Math.round(fT * 20) / 20;
            s.lastUp = now;
        } else if (fT > s.f + 0.02) {
            // 上げるのは段階的に (詰まりが解けて駅間停車が無いときだけ)
            if (now - s.lastUp >= CAP_UP_EVERY && s.between <= 1 && s.P < 0.12) {
                s.f = Math.min(fT, Math.round((s.f + CAP_UP_STEP) * 20) / 20);
                s.lastUp = now;
            }
        }
        if (s.f < 0.99) s.lastDegraded = now;
        // ふだんの在線本数 (平常のあいだのならし)
        if (s.f >= 0.99 && s.P < 0.1) {
            s.base = s.base ? s.base * 0.95 + s.n * 0.05 : s.n;
            const tot = Object.values(s.mix).reduce((a, b) => a + b, 0) || 1;
            s.mixBase = s.mixBase || {};
            Object.keys(s.mix).forEach(k => { s.mixBase[k] = (s.mixBase[k] || s.mix[k] / tot) * 0.95 + (s.mix[k] / tot) * 0.05; });
        }
        s.reason = why.join("・");
        const level = s.f >= 0.99 ? "平常" : (s.f >= 0.75 ? "軽度の削減" : (s.f >= 0.55 ? "削減" : "大幅な削減"));
        if (level !== s.level || Math.abs(prevF - s.f) >= 0.1) this.announce(s, s.level, level, prevF);
        s.level = level;
    }
    limit(s) { return Math.max(3, Math.ceil(s.f * (s.baseAtDegrade || s.base || s.n))); }

    // ------------------------------------------------------------ 総合指令へ
    /** その線区の本数を減らす元になった事象 (同じ線区 → 直通する線区 → 同じ指令の台 の順)。終わって1時間までは影響とみなす */
    causeEvent(s) {
        const c = this.game.center, now = this.now();
        if (!c) return null;
        const line = s.g.replace(/^main:.*/, "main"), desk = capDeskOf(s.g);
        const live = c.events.filter(e => e.kind === "incident" && (e.phase !== "終結" || now - (e.closedAt || 0) < 3600))
                             .sort((a, b) => b.startedAt - a.startedAt);
        return live.find(e => capGroupOf(e.trackId, e.stIdx) === s.g) ||
               live.find(e => (e.partners || []).some(p => p.a === line || p.b === line) && (line !== "main" || e.desk === desk || e.lineKey !== "main")) ||
               live.find(e => e.desk === desk) || null;
    }
    /** 輸送力の低下は、元の事象の「影響」として扱う (利用者の指摘 2026-12-26: 個別の事象になっているのがおかしい)。
        元の事象が無いときだけ、列車の集中として1件にする */
    capEvent(s, create) {
        const c = this.game.center;
        if (!c) return null;
        let ev = c.events.find(e => e.kind === "capacity" && e.group === s.g && e.phase !== "終結");
        const cause = this.causeEvent(s);
        if (cause) {
            if (ev) { c.evLog(ev, `${cause.name} (${cause.place}) の影響として扱う`, "capacity"); c.events.splice(c.events.indexOf(ev), 1); }
            if (create || (cause.effects && cause.effects[s.g])) {
                (cause.effects || (cause.effects = {}))[s.g] = { name: capGroupName(s.g), desk: capDeskOf(s.g), f: s.f, reason: s.reason, at: this.now() };
            }
            return cause;
        }
        if (!ev && create) {
            ev = { id: "E" + (++c.eseq), kind: "capacity", group: s.g, name: "列車の集中・遅れ", scenario: "", family: "capacity", famLabel: "線区の輸送力の低下",
                   place: capGroupName(s.g), posText: capGroupName(s.g), lineKey: s.g.replace(/^main:.*/, "main"), lineName: capGroupName(s.g),
                   desk: capDeskOf(s.g), startedAt: this.now(), phase: "運転本数の削減",
                   phaseLog: [{ at: this.now(), phase: "運転本数の削減" }], est: { known: false, text: "詰まりの解消しだい", history: [] },
                   policy: {}, policyLog: [], timeline: [], related: [], f: {}, deptAt: {}, partners: [], stations: [], held: [], interact: [] };
            c.events.push(ev);
            c.stats.events++;
        }
        return ev;
    }
    note(s, kind, text, trainNos) {
        const now = this.now();
        this.log.unshift({ at: now, g: s.g, kind: kind, text: text });
        if (this.log.length > 300) this.log.pop();
        const c = this.game.center;
        if (!c) return;
        const ev = this.capEvent(s, false) || c.events.find(e => e.kind === "incident" && e.phase !== "終結" && capGroupOf(e.trackId, e.stIdx) === s.g);
        if (ev) c.evLog(ev, `${kind}: ${text}`, "capacity");
        c.push({ ch: kind === "臨時列車" ? "notice" : "liaison", kind: kind, title: `${kind} (${capGroupName(s.g)})`, text: text, level: "info",
                 src: "総合指令 (運転整理)", line: capGroupName(s.g), trainNos: trainNos || [], ev: ev ? ev.id : null,
                 key: "cap:" + kind + ":" + s.g, merge: kind === "臨時列車" ? 0 : 1800 });
    }
    announce(s, from, to, prevF) {
        if (capOff()) return;
        const c = this.game.center, d = c && c.desk();
        this.stats.levelChange++;
        const pct = Math.round(s.f * 100), lim = this.limit(s);
        const ev = this.capEvent(s, to !== "平常");
        const up = s.f > prevF;
        const text = to === "平常" ? "所定の本数に戻す" : `運転本数を平常の約${pct}% (在線 ${lim}本まで) とする。始発駅の運休・出区見合わせ・途中駅での打ち切りで調整`;
        const reason = to === "平常" ? "詰まりが解け、駅間停車が無くなった" : (up ? `段階的な回復 (${s.reason || "詰まりの解消"})` : (s.reason || "線区の輸送力の低下"));
        if (ev && c && ev.kind === "incident") {
            if (to === "平常" && ev.effects) delete ev.effects[s.g];
            c.evLog(ev, `影響 ${capGroupName(s.g)}: ${text} (${reason})`, "capacity");
        } else if (ev && c) {
            c.setPolicy(ev, "frequency", to === "平常" ? "完了" : "実施", text, reason, "指令", { quiet: true, executed: true });
            if (to === "平常") { c.setPhase(ev, "終結"); ev.closedAt = this.now(); }
            else c.setPhase(ev, up ? "段階的な回復" : "運転本数の削減");
        }
        // 事故の事象があれば、その方針にも書く
        if (c) c.events.filter(e => e.kind === "incident" && e.phase !== "終結" && capGroupOf(e.trackId, e.stIdx) === s.g)
                    .forEach(e => c.setPolicy(e, "frequency", to === "平常" ? "完了" : "実施", text, reason, "指令", { quiet: true, executed: true }));
        if (!d) return;
        c._own++;
        let rec = null;
        try {
            rec = d.bc({ kind: "運転通告", title: `運転本数 ${capGroupName(s.g)} ${to === "平常" ? "平常に復帰" : "平常の約" + pct + "%"}`, level: to === "平常" ? "info" : "important",
                         scope: "全体", line: capGroupName(s.g),
                         lines: d.allCall(`${capGroupName(s.g)}の運転本数について連絡します。${reason}のため、${text}。` +
                                          (to === "平常" ? "" : "運休・打ち切りとなる列車は個別に連絡します。駅は運休列車の案内と、後続列車・振替輸送の案内をお願いします。"),
                                          { area: capGroupName(s.g) }) });
        } finally { c._own--; }
        if (rec) c.push({ ch: "notice", kind: "運転通告", title: `運転本数: ${capGroupName(s.g)} ${to === "平常" ? "平常に復帰" : "約" + pct + "%"}`, text: reason,
                          level: to === "平常" ? "info" : "important", src: "総合指令", line: capGroupName(s.g), ev: ev ? ev.id : null, rec: rec });
        if (to !== "平常" && from === "平常") {
            c.ask(ev, { to: "rolling", topic: `${capGroupName(s.g)} 運転本数削減に伴う車両運用`,
                q: `指令から車両指令へ。${capGroupName(s.g)}は${reason}のため、運転本数を約${pct}%に減らします。出区を見合わせる編成と、途中で打ち切る編成の入区先を調整してください。`,
                a: () => `車両指令です。了解しました。出区を見合わせた編成は留置のまま待機させ、回復の段階に合わせて出区させます。予備車: ${c.spareText()}。`, delay: 60 });
            c.ask(ev, { to: "crew", topic: `${capGroupName(s.g)} 運休に伴う乗務員運用`,
                q: `指令から乗務員指令へ。${capGroupName(s.g)}で運休・打ち切りが出ます。乗務員の乗継ぎと交代を組み直してください。`,
                a: "乗務員指令です。運休になった列車の乗務員は便乗で次の行路の駅へ向かわせます。打ち切り駅で折り返す列車は、そのまま同じ乗務員で運転します。", delay: 90 });
        }
    }

    // ------------------------------------------------------------ 1. 運休 (始発駅) / 2. 出区見合わせ
    /** その列車を出してよいか。出さないなら理由の文字列 */
    veto(type, tid, startName, isDepot, trainNo) {
        if (capOff() || !capPassType(type) || !tid) return null;
        const grp = capGroupOf(tid, STATION_MAP[startName]);
        const s = grp && this.st[grp];
        if (!s || s.f >= 0.99) return null;
        const lim = this.limit(s);
        if (s.n < lim) return null;
        // 種別のつり合い: ふだんより少ない種別は1本までは通す
        const tot = Object.values(s.mix).reduce((a, b) => a + b, 0) || 1;
        const share = (s.mix[type] || 0) / tot, bshare = (s.baseMix && s.baseMix[type]) || 0;
        if (bshare - share > 0.12 && s.n < lim + 1) return null;
        const now = this.now();
        if (isDepot) {
            if (this._heldOnce && this._heldOnce[trainNo]) return "出区見合わせ中";
            (this._heldOnce || (this._heldOnce = {}))[trainNo || ("x" + now)] = now;
            s.holds++; this.stats.depotHold++;
        }
        else { s.cancels++; this.stats.cancel++; }
        if (now - s.lastCancelNote >= 120) {
            s.lastCancelNote = now;
            this.note(s, isDepot ? "出区見合わせ" : "運休", `${trainNo || type} (${startName}発) — 在線 ${s.n}本が上限 ${lim}本 (平常の約${Math.round(s.f * 100)}%) に達している。${s.reason}`, trainNo ? [trainNo] : []);
        }
        return `在線 ${s.n}本 / 上限 ${lim}本`;
    }

    // ------------------------------------------------------------ 3. 途中駅での打ち切り (間引き)
    thin(s) {
        const g = this.game, now = this.now();
        const lim = this.limit(s);
        if (s.n <= lim + 1 || s.P < 0.18 || now - s.lastThin < CAP_THIN_EVERY) return;
        s.lastThin = now;
        const howMany = s.P >= 0.4 ? 2 : 1;
        const cands = [];
        g.trains.forEach(t => {
            if (!t.trainNo || !capPassType(t.type) || t.state === "finished" || t.state === "in_depot" || !t.hasDeparted) return;
            if (t.ccHold || t.recoveryHold || t.commIncident || t.shortTurnAt || t.isManuallySuspended || t.minorTrouble || t.capThinned) return;
            if (/^Hagoromo_/.test(t.trackId || "")) return;        // 羽衣線は1本の編成の往復。間引くと列車が無くなる
            if (capTrainGroup(g, t) !== s.g) return;
            const blks = g.trackMgr.blocks[t.trackId];
            if (!blks) return;
            // 前の列車までの間隔 (ブロック)
            let gap = 99;
            for (let k = 1; k < UNITS_PER_STATION * 6; k++) {
                const b = blks[t.currBlockIndex + t.dir * k];
                if (!b) break;
                if (b.lanes && b.lanes.some(l => l && l !== t && l.dir === t.dir)) { gap = k; break; }
            }
            if (gap > UNITS_PER_STATION * 3) return;
            // 近くで折り返せる駅 (いまの駅か、前方2駅まで)。行先より手前であること
            const ahead = (typeof trainStationsAhead === "function") ? trainStationsAhead(g, t, 4) : [];
            const here = ccHere(g, t);
            const opts = (here ? [here] : []).concat(ahead.filter(n => n !== here).slice(0, 2));
            // ★渡り線の向きまで見る (着いた向きで折り返せる駅だけ。東貝塚で上りを折り返していた。利用者の指摘 2026-12)
            const at = opts.find(n => n && n !== t.dest && (DEPOTS[n] || (canReverseAtDir(n, t.dir) && !mustCrossOnArrival(n, t.dir))));
            if (!at) return;
            // そこで折り返す・そこ止まりの列車がもう居れば、重ねて打ち切らない (折り返しの番線に入れず、駅の手前に並んで本線をふさぐ)
            if (cands.some(c => c.at === at) || g.trains.some(o => o !== t && o.state !== "finished" && o.state !== "in_depot" && capTrainGroup(g, o) === s.g &&
                (o.dest === at && Math.abs(o.currBlockIndex - t.currBlockIndex) <= UNITS_PER_STATION * 8 || o.startName === at && !o.hasDeparted ||
                 o.turnbackTrack && ccHere(g, o) === at))) return;
            cands.push({ t: t, gap: gap, at: at, depot: !!DEPOTS[at] });
        });
        cands.sort((a, b) => a.gap - b.gap);
        cands.slice(0, howMany).forEach(x => {
            const t = x.t, oldDest = t.dest;
            const r = g.applyCommand({ name: "change", trainId: t.id, dest: x.at, type: "no_change", action: x.depot ? "in_depot_leave" : "turnback" });
            if (!r || !r.ok) return;
            t.capThinned = now;
            s.thins++; this.stats.thin++;
            this.note(s, "運転打ち切り (間引き)", `${t.trainNo} (${oldDest}行き) を ${x.at} で打ち切り、${x.depot ? "入区" : "折り返して反対方向の輸送に充てる"}。前の列車との間隔が詰まり (${x.gap}閉塞)、在線 ${s.n}本が上限 ${lim}本を超えている`, [t.trainNo]);
        });
    }

    // ------------------------------------------------------------ 4. 臨時列車 (待機編成で間隔の開いた所を埋める)
    rinji(s) {
        const g = this.game, now = this.now();
        if (now - s.lastDegraded > 5400) return;                  // 本数を減らしていた線区だけ (平常のダイヤには足さない)
        if (s.f < 0.55 || s.susp || s.P >= 0.12) return;          // 回復に向かっていて、詰まりの無いとき
        if (now - s.lastRinji < CAP_RINJI_EVERY) return;
        const day = Math.floor(now / 86400);
        if ((this.rinjiDay || -1) !== day) { this.rinjiDay = day; this.rinjiN = 0; }
        if (this.rinjiN >= CAP_RINJI_DAY) return;
        const h = (now / 3600) % 24;
        if (h < 5.5 || h >= 23.5) return;
        // 線区の線路ごとに、同じ向きの列車の並びと、いちばん開いた間隔
        const byTrack = {};
        g.trains.forEach(t => {
            if (!t.trainNo || t.state === "finished" || t.state === "in_depot" || !(capPassType(t.type) || t.ccRinji)) return;
            if (capTrainGroup(g, t) !== s.g) return;
            (byTrack[t.trackId + "|" + t.dir] || (byTrack[t.trackId + "|" + t.dir] = [])).push(t);
        });
        let best = null;
        Object.keys(byTrack).forEach(k => {
            const L = byTrack[k].sort((a, b) => (a.currBlockIndex - b.currBlockIndex) * a.dir);   // 後ろから前へ
            if (L.length < 2) return;
            const per = Math.max(1, (g.trackMgr.blocks[L[0].trackId] || []).length / Math.max(2, L.length));
            for (let i = 0; i + 1 < L.length; i++) {
                const back = L[i], front = L[i + 1];
                const gap = Math.abs(front.currBlockIndex - back.currBlockIndex);
                if (gap < Math.max(UNITS_PER_STATION * 8, per * 2.5)) continue;
                if (!best || gap > best.gap) best = { back: back, front: front, gap: gap, tid: back.trackId, dir: back.dir };
            }
        });
        if (!best) return;
        // その間に面した車両所 (待機編成のあるもの)
        const blks = g.trackMgr.blocks[best.tid] || [];
        const lo = Math.min(best.back.currBlockIndex, best.front.currBlockIndex), hi = Math.max(best.back.currBlockIndex, best.front.currBlockIndex);
        let pick = null;
        Object.keys(DEPOTS).forEach(dn => {
            if (pick) return;
            const pool = g.fleet && g.fleet.poolAt ? g.fleet.poolAt(dn) : [];
            if (!pool || !pool.length) return;
            const b = blks.find(x => x && x.x !== -1000 && isRealStationBlock(x) && blockStationName(x) === dn);
            if (!b) return;
            const idx = blks.indexOf(b);
            // 後ろの列車から十分前 (間隔の後ろ3分の1より前)、前の列車から十分後ろ
            const fromBack = (idx - best.back.currBlockIndex) * best.dir, toFront = (best.front.currBlockIndex - idx) * best.dir;
            if (idx < lo || idx > hi || fromBack < best.gap * 0.3 || toFront < UNITS_PER_STATION * 3) return;
            const dest = best.front.dest;
            let route;
            try { route = depotOutRoute(g, dn, dest, "普通"); } catch (e) { route = { ok: false }; }
            if (!route.ok || route.dir !== best.dir) return;
            const veh = pool.find(v => v.type !== "貨物" && !v.isExpress);
            if (!veh) return;
            pick = { depot: dn, veh: veh, dest: dest };
        });
        if (!pick) return;
        const r = g.applyCommand({ name: "depotOut", depot: pick.depot, trainId: "pool:" + pick.veh.fullId, dest: pick.dest, type: "普通", delayMin: 0 });
        if (!r || !r.ok) return;
        const t = g.trains.slice().reverse().find(x => x.vehicles && x.vehicles[0] === pick.veh);
        if (t) {
            const old = t.trainNo;
            const sfx = (old.match(/[A-Z]+$/) || ["M"])[0];
            const no = "9" + String(100 + (++this.rinjiSeq) * 7 % 900).padStart(3, "0") + sfx;
            if (g.spawner && g.spawner.activeTrainNos) { g.spawner.activeTrainNos.delete(old); g.spawner.activeTrainNos.add(no); }
            t.trainNo = no; t.dutyName = no; t.ccRinji = true;
            if (t.depotOutConfig) t.depotOutConfig.trainNo = no;
        }
        s.lastRinji = now; s.rinji++; this.rinjiN++; this.stats.rinji++;
        const gapMin = Math.round(best.gap * 60 / 60);
        this.note(s, "臨時列車", `臨時 ${t ? t.trainNo : ""} 普通 ${pick.depot}発 ${pick.dest}行き (${pick.veh.fullId} ${pick.veh.type} ${pick.veh.cars}両、${pick.depot}の待機編成)。` +
                  `${best.back.trainNo} と ${best.front.trainNo} の間が約${gapMin}分開いているため。各駅に停車、終着後は折り返して所定の運用に戻す`, t ? [t.trainNo] : []);
    }

    // ------------------------------------------------------------ 毎Tick
    tick() {
        const now = this.now();
        if (now < this.next) return;
        this.next = now + CAP_TICK;
        this.measure();
        Object.keys(this.st).forEach(k => {
            const s = this.st[k];
            try {
                this.decide(s);
                if (capOff()) return;
                if (s.f < 0.99) this.capEvent(s, true);            // あとから元の事象が分かったら、そちらの影響にまとめる
                this.thin(s);
                this.rinji(s);
            } catch (e) { console.error("運転本数の調整に失敗しました", k, e); }
        });
    }
    view() {
        return Object.keys(this.st).map(k => {
            const s = this.st[k];
            return { g: k, name: capGroupName(k), f: s.f, fTarget: s.fTarget, n: s.n, base: Math.round(s.base), limit: s.f < 0.99 ? this.limit(s) : null,
                     stuck: s.stuck, between: s.between, trouble: s.trouble, susp: s.susp, P: Math.round(s.P * 100) / 100, level: s.level,
                     reason: s.reason, cancels: s.cancels, holds: s.holds, thins: s.thins, rinji: s.rinji };
        }).sort((a, b) => a.f - b.f);
    }
}

/** その線区が運転本数を減らしていて、在線が上限に達しているか (折り返しで新しく営業列車にしない判断に使う。数えるだけで記録しない) */
function capOverLimit(game, tid, stName) {
    const cc = game && game.capCtl;
    if (!cc || capOff()) return false;
    const grp = capGroupOf(tid, STATION_MAP[stName]);
    const s = grp && cc.st[grp];
    return !!s && s.f < 0.99 && s.n >= cc.limit(s);
}
function capOf(game) { if (!game) return null; if (!game.capCtl) game.capCtl = new CapacityControl(game); return game.capCtl; }

/* ================================================================== 既存の仕組みに重ねる */
(function () {
    // 1. 始発駅での運休
    const baseAdd = GameSystem.prototype.addTrain;
    GameSystem.prototype.addTrain = function (config) {
        if (config && !config.vehicles && this.capCtl && capPassType(config.type)) {
            try { if (this.capCtl.veto(config.type, config.trackId, config.startName, false, config.name)) return false; } catch (e) { console.error(e); }
        }
        return baseAdd.call(this, config);
    };
    // 2. 出区見合わせ (指令の強制出区・臨時列車は見ない)
    const baseOut = Train.prototype.tryDepotOut;
    Train.prototype.tryDepotOut = function (depotName, force, prepSec) {
        const c = this.depotOutConfig;
        if (!force && !this.forceDepotOut && c && this.game.capCtl && capPassType(c.type)) {
            try {
                const tid = depotTrackId(depotName, c.dir, c.type);
                if (this.game.capCtl.veto(c.type, tid, depotName, true, c.trainNo)) return;
            } catch (e) { console.error(e); }
        }
        return baseOut.call(this, depotName, force, prepSec);
    };
    // 毎Tick (本体の画面だけ)。総合指令の後に回す
    const baseDuty = DutyLog.prototype.update;
    DutyLog.prototype.update = function () {
        const r = baseDuty.call(this);
        const g = this.game;
        if (!(g.bus && !g.bus.isHost)) { try { capOf(g).tick(); } catch (e) { console.error("運転本数の調整に失敗しました", e); } }
        return r;
    };
    // 総合指令の事象の進行: 輸送力の低下の事象はここで進めるので、総合指令の側では何もしない
    const baseStep = CommandCenter.prototype.stepEvent;
    CommandCenter.prototype.stepEvent = function (ev) { if (ev.kind === "capacity") return; return baseStep.call(this, ev); };
    // 画面へ (従側へも写す)
    const baseSnap = CommandCenter.prototype.snapshot;
    CommandCenter.prototype.snapshot = function () {
        const s = baseSnap.call(this);
        const cc = this.game.capCtl;
        s.capacity = cc ? { lines: cc.view(), log: cc.log.slice(0, 80), stats: Object.assign({}, cc.stats) } : null;
        return s;
    };
})();
