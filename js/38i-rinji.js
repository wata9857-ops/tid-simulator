/* ==================================================================
   臨時の予定 (工臨・単機回送・業務回送・保守用車・臨時列車) の一覧 (利用者の指摘 2026-12)
   ==================================================================
   記録の欄 (運転指令・輸送障害 …) に「臨時」を足し、ふだんのダイヤに無い列車の予定を1枚の表で見せる。

   ■ どこから拾うか (作り話の列車は出さない。すでにある計画・仕業から組み立てる)
     1. 仕業 (Spawner.workRuns。js/38b・38e・38h)
          工臨 (昼のロングレール輸送・23時ごろの夜の工臨) と返空、DD51 の単機回送、
          決まった筋の事業用列車 (配給・単機・試運転・回送)、作業の保守用車・確認車。
          仕業は終わると workRuns から消えるので、見たものを rjSeen に控えておき「到着済」「取消」も出す。
     2. まだ仕業になっていない夜の作業 (ops.nightWorks / ops.nwFuture。js/38e・38h)
          今夜・明晩・明後日の夜の工臨 (23時ごろ 向日町操発。列車番号は出す直前に決まる) と、
          線路閉鎖が承認されたら出る保守用車。
     3. 催しの臨時輸送 (game.events。js/36-special-events.js) … 時間帯と「発駅→行先 何分おき」。
     4. 計画を持たない業務回送 (特急車の回送・催しの送り込み・9000番台の回送) … いま居る列車から拾い、
          見えなくなったら「到着済」にする (rjDh)。
   ■ 1行の中身: 種別ラベル / 列車番号 / 発 (駅・時刻) / 着 (駅・時刻。着く前は見込み) / 機関車・編成 / 目的 / 状態
   ■ 並びと区切り: 運用日 (4時で日が替わる) と昼・夜で「本日・今夜・明日・明晩 …」に分け、時刻順。
   ★従側の画面 (2つ目の窓) は計画を持たないので、本体が作った行を記録の写し (OpsRecords.snapshot) に載せて送る。 */

/* 種別ラベル (色は画面の両方で同じ) */
const RINJI_KINDS = {
    kourin:  { label: "工臨",   bg: "#B5561B", fg: "#fff", title: "工事用臨時列車 (ロングレール・バラストの輸送)" },
    empty:   { label: "返空",   bg: "#8D6E63", fg: "#fff", title: "工臨の返空 (空のチキ・ホキで基地へ戻る)" },
    light:   { label: "単機",   bg: "#6A1B9A", fg: "#fff", title: "単機回送 (機関車だけで走る)" },
    haikyu:  { label: "配給",   bg: "#1565C0", fg: "#fff", title: "配給列車 (車両・資材の輸送)" },
    test:    { label: "試運転", bg: "#AD1457", fg: "#fff", title: "試運転・訓練" },
    deadhead:{ label: "回送",   bg: "#455A64", fg: "#fff", title: "業務回送 (お客さまを乗せない)" },
    special: { label: "臨時",   bg: "#FFC400", fg: "#000", title: "臨時列車 (催しの臨時輸送)" },
    mv:      { label: "保守用車", bg: "#2E7D32", fg: "#fff", title: "保守用車 (線路閉鎖の中だけを走る)" },
    confirm: { label: "確認車", bg: "#00838F", fg: "#fff", title: "確認車 (作業のあと線路の状態を確かめる)" },
    /* ★js/38k-rinji-variety.js で足した種類 (2026-12) */
    kensoku: { label: "検測",   bg: "#F9A825", fg: "#000", title: "検測列車 (キヤ141系・DEC741形 の軌道・電気の検測)" },
    josetsu: { label: "除雪",   bg: "#0277BD", fg: "#fff", title: "除雪列車 (キヤ143形)" },
    koshu:   { label: "甲種",   bg: "#4E342E", fg: "#fff", title: "甲種輸送 (新製車を機関車が運ぶ)" },
    danrin:  { label: "団臨",   bg: "#C62828", fg: "#fff", title: "団体臨時列車・臨時列車 (瑞風・銀河など)" }
};
const RINJI_STATUS = {
    "予定":   "rj-st-plan",
    "運転中": "rj-st-run",
    "到着済": "rj-st-done",
    "取消":   "rj-st-cancel"
};
const RINJI_KEEP_SEC = 8 * 3600;           // 終わった予定を表に残す長さ
const RINJI_KEEP_DH_SEC = 2 * 3600;        // 計画を持たない業務回送 (特急車の回送など。本数が多い) を残す長さ
const RINJI_MEMO_SEC = 18 * 3600;          // 控えを持っておく長さ
const RINJI_LOCO = { dd51: "DD51", de10: "DE10", ef65: "EF65" };
const RINJI_CARS = { chiki6: "チキ6000 (定尺レール・まくらぎ)", chiki: "チキ (ロングレール)", chiki2: "チキ 2両", hoki: "ホキ (バラスト)", kei12: "12系客車 3両" };
const RINJI_STOCK = { k681_3: "681系・683系 3両", k681_6: "681系 6両", tozai321: "321系 7両", suita: "吹田出場の電車",
                      kinsha: "227系・273系 (近畿車輛出場)", aboshi: "223系・225系", goto: "瑞風・はまかぜ" };

/** 運用日 (4時で日が替わる) */
function rinjiOpDay(t) { return Math.floor((t - 4 * 3600) / 86400); }
/** 時刻 [秒] → "9:05" */
function rinjiClock(t) { return (t === null || t === undefined || !isFinite(t)) ? "—" : stabledClock((t / 3600) % 24); }
/** 夜の作業の呼び名 (w.base は作業の夜が明けた日の 0時) */
function rinjiNightName(w, now) {
    const d = Math.floor(w.base / 86400) - 1 - rinjiOpDay(now);
    return d === 0 ? "今夜" : d === 1 ? "明晩" : d === 2 ? "明後日の夜" : d < 0 ? "昨夜" : d + "晩あと";
}
/** 区切り (本日・今夜・明日・明晩 …) */
function rinjiGroupOf(t, now) {
    const d = rinjiOpDay(t) - rinjiOpDay(now);
    const h = (t / 3600) % 24;
    const night = h >= 21 || h < 4;
    if (d < 0) return { order: d * 2 + (night ? 1 : 0), name: night ? "昨夜" : "昨日" };
    const names = [["本日", "今夜"], ["明日", "明晩"], ["明後日", "明後日の夜"]];
    const n = names[d] || [d + "日後", d + "日後の夜"];
    return { order: d * 2 + (night ? 1 : 0), name: night ? n[1] : n[0] };
}
/** 区間の走る時間の見込み [秒] */
function rinjiRunSec(a, b) {
    return typeof kourinRunSec === "function" ? kourinRunSec(a, b) : 3600;
}
/** 車両の書き出し */
function rinjiVehText(vs) {
    return (vs || []).map(v => v.fullId || v.id || v.type).filter(Boolean).join("+");
}
/** 仕業の予定の機関車・編成 (まだ車両を取っていないとき) */
function rinjiPlanVeh(pt) {
    if (pt.rv && typeof RV_STOCK_DEFS !== "undefined") {       // js/38k-rinji-variety.js の専用の車両
        const head = pt.loco ? (RINJI_LOCO[pt.loco] || pt.loco) + " + " : "";
        return head + pt.rv.map(k => ((RV_STOCK_DEFS[k] || [])[0] || {}).type || k).join(" + ");
    }
    if (pt.stock === "dan221") return "221系 (京都支所)";
    if (pt.stock === "kiya141") return "キヤ141系 (軌道・信号の検測)";
    if (pt.stock === "mizukaze") return "87系 (TWILIGHT EXPRESS 瑞風)";
    if (pt.loco) return (RINJI_LOCO[pt.loco] || pt.loco) + (pt.cars ? " + " + (RINJI_CARS[pt.cars] || pt.cars) : "");
    if (pt.stock && typeof NW_VEH_LABEL !== "undefined" && NW_VEH_LABEL[pt.stock]) return NW_VEH_LABEL[pt.stock];
    return RINJI_STOCK[pt.stock] || "";
}

/** 列車番号の頭の字から、決まった筋の事業用列車の種別 */
function rinjiKindOfNo(no) {
    const c = String(no || "").charAt(0);
    return c === "配" ? "haikyu" : c === "単" ? "light" : c === "試" ? "test" : c === "工" ? "kourin" : "deadhead";
}
/** 仕業の1区間の種別 */
function rinjiKindOfLeg(run, L) {
    if (run.pt && run.pt.rjKind) return run.pt.rjKind;          // js/38k-rinji-variety.js の組
    if (run.nwRole === "mv") return "mv";
    if (run.nwRole === "confirm") return "confirm";
    if (run.kr) return run.kr.kind === "light" ? "light" : (L.empty ? "empty" : "kourin");
    if (run.nwRole === "rail") return L.empty ? "empty" : "kourin";
    return rinjiKindOfNo(L.no);
}
/** 仕業の1区間の目的 */
function rinjiPurposeOfLeg(run, L, i, now) {
    const kr = run.kr, w = (kr && kr.work) || run.nw || null;
    const site = w ? `${w.site.line} ${w.site.from}〜${w.site.to}` : "";
    if (kr && kr.kind === "light") return `DD51 の単機回送 (${kr.why || "機関車の移動"})`;
    if (kr && kr.kind === "day") {
        const rail0 = (kr.load && kr.load !== "ロングレール") ? kr.load : (w.detail && w.detail.rail) ? w.detail.rail.type : "レール";
        const what = kr.what || "ロングレール輸送";
        const rail = w.kind.kind.indexOf(rail0) >= 0 ? "" : "・" + rail0;
        return L.empty ? `返空 … 空のチキで${L.dest}へ戻る (${L.from}で取り卸し済み)`
            : L.unload ? `${what} … ${L.dest}で取り卸し (${rinjiNightName(w, now)}の ${site} ${w.kind.kind}用${rail})`
            : `${what} … ${L.dest}で機回し (${rinjiNightName(w, now)}の ${site}用)`;
    }
    if ((kr && kr.kind === "night") || run.nwRole === "rail") {
        return L.empty ? `返空 … 作業のあと ${L.dest}へ戻る (${site})`
            : `${site} ${w.kind.kind} の現場へ (${(w.railTrain && w.railTrain.waitAt) ? w.railTrain.waitAt + "で線路閉鎖の承認待ち" : "線路閉鎖の中で卸す"})`;
    }
    if (run.nwRole === "mv" || run.nwRole === "confirm") return `${run.pt.name} … 線路閉鎖 ${site}`;
    return String(run.pt.name || "").replace(/^[①-⑳]\s*/, "");
}

/* ------------------------------------------------------------------ 見たものを控える */
/** 仕業を控える (終わって workRuns から消えても表に残すため) */
function rinjiNote(sp, run) {
    if (!run || run.rjNoted) return;
    run.rjNoted = true;
    run.rjDep = run.rjDep || [];
    run.rjArr = run.rjArr || [];
    (sp.rjSeen = sp.rjSeen || []).push(run);
}
(function () {
    const baseCheck = Spawner.prototype.checkWorkPatterns;
    Spawner.prototype.checkWorkPatterns = function (ct) {
        (this.workRuns || []).forEach(r => rinjiNote(this, r));
        const out = baseCheck.call(this, ct);
        (this.workRuns || []).forEach(r => rinjiNote(this, r));
        if (ct >= (this.rjNext || 0)) {
            this.rjNext = ct + 60;
            rinjiWatchDeadheads(this.game, ct);
            this.rjSeen = (this.rjSeen || []).filter(r => {
                const last = Math.max.apply(null, (r.times || [0]).concat(r.rjArr || []).filter(x => typeof x === "number"));
                return r.state !== "done" || last > ct - RINJI_MEMO_SEC;
            });
        }
        return out;
    };
    const baseLeg = Spawner.prototype.spawnWorkLeg;
    Spawner.prototype.spawnWorkLeg = function (run) {
        rinjiNote(this, run);
        const ok = baseLeg.call(this, run);
        if (ok) run.rjDep[run.idx] = this.game.currentTime;
        return ok;
    };
    const baseArrive = Spawner.prototype.workRunArrive;
    Spawner.prototype.workRunArrive = function (t) {
        const run = t.workRun;
        if (run && run.train === t) { rinjiNote(this, run); run.rjArr[run.idx] = this.game.currentTime; }
        return baseArrive.call(this, t);
    };
})();

/** 計画を持たない業務回送か (特急車の回送・催しの送り込み・9000番台の回送) */
function rinjiIsAdhocDeadhead(t) {
    if (!t || t.type !== "回送" || !t.trainNo || t.workRun || t.state === "in_depot") return false;
    if (t.eventTrain && t.eventTrainNo) return true;
    if ((t.vehicles || []).some(v => v.isExpress || v.expressKey)) return true;
    return /^回?9\d{3}/.test(t.trainNo);
}
/** 業務回送を見張る (見えなくなったら到着済) */
function rinjiWatchDeadheads(g, ct) {
    const sp = g.spawner;
    const box = sp.rjDh = sp.rjDh || {};
    const live = {};
    for (const t of g.trains) {
        if (!rinjiIsAdhocDeadhead(t)) continue;
        const k = t.id + "|" + t.trainNo;
        live[k] = true;
        const r = box[k] || (box[k] = { no: t.trainNo, first: ct, dep: null, arr: null });
        r.from = t.startName || r.from; r.to = t.dest || r.to;
        r.veh = rinjiVehText(t.vehicles) || r.veh;
        r.why = t.eventTrain && t.eventTrainNo
            ? `臨時 ${t.eventTrainNo} (${eventSpecialName(t)}) ${t.trainNo === t.eventTrainNo ? "" : "の送り込み・引き上げ"}`
            : (t.vehicles || []).some(v => v.isExpress || v.expressKey) ? `特急車の回送 (${(t.vehicles[0] || {}).type || ""})` : "業務回送";
        if (t.state === "waiting_start" && !t.hasDeparted) r.status = "予定";
        else { r.status = "運転中"; if (r.dep === null) r.dep = ct; }
    }
    for (const k in box) {
        const r = box[k];
        if (!live[k] && r.status !== "到着済") { r.status = r.dep === null ? "取消" : "到着済"; r.arr = ct; }
        if (r.arr !== null && r.arr < ct - RINJI_MEMO_SEC) delete box[k];
    }
}

/* ------------------------------------------------------------------ 行を組み立てる */
/**
 * 臨時の予定の行 (時刻順。そのまま JSON にできる)。
 *   { kind, no, from, dep, to, arr, arrEst, veh, purpose, status, t, group, gorder }
 */
function rinjiScheduleRows(g) {
    if (g.bus && !g.bus.isHost) return (g.records && g.records.rinjiSnap) || [];
    const now = g.currentTime;
    // 同じ時刻に何度も呼ばれる (ログの描き直し・タブの件数) ので、その時刻のぶんは使い回す
    if (g._rjCache && g._rjCache.at === now) return g._rjCache.rows;
    const rows = rinjiBuildRows(g, now);
    g._rjCache = { at: now, rows: rows };
    return rows;
}
function rinjiBuildRows(g, now) {
    const rows = [];
    const push = (r) => {
        r.t = (r.dep !== null && r.dep !== undefined) ? r.dep : now;
        const gr = rinjiGroupOf(r.t, now);
        r.group = gr.name; r.gorder = gr.order;
        rows.push(r);
    };
    const sp = g.spawner || {};
    // 1. 仕業
    const seen = (sp.rjSeen || []).slice();
    (sp.workRuns || []).forEach(r => { if (seen.indexOf(r) < 0) seen.push(r); });
    for (const run of seen) {
        const legs = run.pt.legs || [];
        legs.forEach((L, i) => {
            let status;
            if (i < run.idx) status = "到着済";
            else if (i === run.idx) {
                // 折り返しの番線で発車を待っているあいだは、まだ予定
                const waiting = run.train && run.train.state === "waiting_start" && !run.train.hasDeparted;
                status = run.state === "running" ? (waiting ? "予定" : "運転中") : run.state === "done" ? "取消" : "予定";
            }
            else status = run.state === "done" ? "取消" : "予定";
            const dep = (run.rjDep && run.rjDep[i]) || run.times[i];
            const arrReal = run.rjArr && run.rjArr[i];
            const vs = (run.train && i === run.idx && run.train.vehicles && run.train.vehicles.length) ? run.train.vehicles : run.vehicles;
            push({ kind: rinjiKindOfLeg(run, L), no: L.no, from: L.from, dep: dep, to: L.dest,
                   arr: arrReal || (dep + rinjiRunSec(L.from, L.dest)), arrEst: !arrReal,
                   veh: (status === "運転中" || status === "予定") && vs && vs.length ? rinjiVehText(vs) : rinjiPlanVeh(run.pt),
                   purpose: rinjiPurposeOfLeg(run, L, i, now), status: status });
        });
    }
    // 2. まだ仕業になっていない夜の作業 (工臨と保守用車)
    const ops = g.ops || {};
    const works = (ops.nightWorks || []).slice();
    Object.keys(ops.nwFuture || {}).forEach(k => (ops.nwFuture[k] || []).forEach(w => works.push(w)));
    for (const w of works) {
        if (!w || !w.site || !w.kind) continue;
        const site = `${w.site.line} ${w.site.from}〜${w.site.to}`;
        const night = rinjiNightName(w, now);
        if (night === "昨夜" && w.state !== "plan") continue;
        const rt = w.railTrain;
        if (rt && !w.railSpawned) {
            const rail0 = (w.detail && w.detail.rail) ? w.detail.rail.type : (rt.cars === "hoki" ? "バラスト" : "レール");
            const rail = w.kind.kind.indexOf(rail0) >= 0 ? "" : ` (${rail0})`;
            const pre = w.delivery ? ` ・事前輸送 ${w.delivery.no}${w.delivery.done ? " (取り卸し済)" : " (取り卸し前)"}` : "";
            push({ kind: "kourin", no: "(未定)", from: rt.base, dep: rt.depart, to: rt.waitAt,
                   arr: rt.depart + (rt.runSec || rinjiRunSec(rt.base, rt.waitAt)), arrEst: true,
                   veh: rinjiPlanVeh({ loco: rt.loco, cars: rt.cars }),
                   purpose: `${night}の ${site} ${w.kind.kind}${rail} … 作業後 ${rt.dest}で折り返し返空で${rt.base}へ${pre}`,
                   status: w.state === "cancel" ? "取消" : "予定" });
        }
        const veh = (w.detail && w.detail.vehicles) || [];
        if (veh.length && (w.state === "plan" || w.state === "cancel") && !(w.runs || []).some(r => r.nwRole === "mv")) {
            push({ kind: "mv", no: "保—", from: w.site.from, dep: w.from, to: w.site.to,
                   arr: w.from + (w.dur || 0), arrEst: true, veh: veh.join("・"),
                   purpose: `${night}の ${site} ${w.kind.kind} (線路閉鎖が承認されたら出る)`,
                   status: w.state === "cancel" ? "取消" : "予定" });
        }
    }
    // 3. 催しの臨時輸送
    const ev = g.events;
    if (ev) {
        const list = ev.active.map(e => ({ e: e, live: true })).concat((ev.history || []).slice(-6).map(e => ({ e: e, live: false })));
        for (const { e, live } of list) {
            if (e.outTo < now - RINJI_KEEP_SEC) continue;
            e.def.extras.forEach(x => {
                const from = x.when === "in" ? e.inFrom : e.showTo;
                const to = x.when === "in" ? e.showFrom : e.outTo;
                const status = !live ? "到着済" : now >= to ? "到着済" : now >= from ? "運転中" : "予定";
                push({ kind: "special", no: "97○○M", from: x.from, dep: from, to: x.to, arr: to,
                       arrEst: false, veh: `臨時${x.type} ${Math.round(x.every / 60)}分おき`,
                       purpose: `${e.def.name} (${e.def.at}) ${x.when === "in" ? "開演前" : "終演後"}の臨時輸送 (${x.dir === -1 ? "下り・奇数" : "上り・偶数"}) … 開演 ${tidLikeClock(e.showFrom)}` +
                                ` / これまで臨時 ${e.stats.extras}本・増結 ${e.stats.boosted}本`,
                       status: status, range: true });
            });
        }
    }
    // 4. 計画を持たない業務回送
    const box = sp.rjDh || {};
    for (const k in box) {
        const r = box[k];
        push({ kind: "deadhead", no: r.no, from: r.from, dep: r.dep !== null ? r.dep : r.first, to: r.to,
               arr: r.arr !== null ? r.arr : null, arrEst: r.arr === null, veh: r.veh || "", purpose: r.why || "業務回送", status: r.status, adhoc: true });
    }
    const out = rows.filter(r => r.status === "予定" || r.status === "運転中" ||
        (r.arr || r.t) > now - (r.adhoc ? RINJI_KEEP_DH_SEC : RINJI_KEEP_SEC));
    out.sort((a, b) => a.gorder - b.gorder || a.t - b.t || String(a.no).localeCompare(String(b.no)));
    return out;
}

/** 種別ラベルのチップ */
function rinjiChipHtml(kind) {
    const k = RINJI_KINDS[kind] || RINJI_KINDS.deadhead;
    return `<span class="rj-chip" style="background:${k.bg};color:${k.fg}" title="${escapeLogHtml(k.title)}">${escapeLogHtml(k.label)}</span>`;
}

/** 列車の種別ラベル (一覧の印に使う。ふつうの列車は null) */
function rinjiKindOfTrain(t) {
    if (!t) return null;
    if (t.workRun) return rinjiKindOfLeg(t.workRun, t.workRun.pt.legs[t.workRun.idx] || {});
    if (t.workTrain === "単機") return "light";
    if (t.workTrain === "工臨") return t.kourinEmpty ? "empty" : "kourin";
    if (t.nwRole === "mv") return "mv";
    if (t.nwRole === "confirm") return "confirm";
    if (typeof isEventSpecialTrain === "function" && isEventSpecialTrain(t)) return "special";
    if (rinjiIsAdhocDeadhead(t)) return "deadhead";
    if (t.type === "臨時" && t.trainNo) return rinjiKindOfNo(t.trainNo);
    return null;
}
function rinjiLabelOfTrain(t) {
    const k = rinjiKindOfTrain(t);
    return k ? RINJI_KINDS[k].label : "";
}

/**
 * 表の HTML (クラシック画面・Super-TID で同じもの)。
 * 区切りごとに見出し行を入れ、1行に ラベル / 列車番号 / 発 / 着 / 機関車・編成 / 目的 / 状態 を並べる。
 */
function rinjiTableHtml(rows, now) {
    const esc = escapeLogHtml;
    const count = {};
    rows.forEach(r => { count[r.kind] = (count[r.kind] || 0) + 1; });
    const legend = Object.keys(RINJI_KINDS).filter(k => count[k])
        .map(k => rinjiChipHtml(k) + `<span class="rj-legend-n">${count[k]}</span>`).join(" ");
    const head = `<div class="rj-head"><b>臨時の予定</b> <small>工臨・単機・検測・除雪・甲種・配給・試運転・団臨・業務回送・保守用車・臨時列車 (現在 ${esc(rinjiClock(now))})</small>` +
                 `<span class="rj-legend">${legend}</span></div>`;
    if (!rows.length) return head + '<p class="rj-empty">いま予定されている臨時の列車はありません。</p>';
    let html = head + '<table class="rj-table"><thead><tr><th class="rj-c-kind">種別</th><th class="rj-c-no">列車番号</th>' +
        '<th class="rj-c-st">発</th><th class="rj-c-st">着</th><th class="rj-c-veh">機関車・編成</th>' +
        '<th class="rj-c-why">目的</th><th class="rj-c-state">状態</th></tr></thead><tbody>';
    let grp = null;
    for (const r of rows) {
        if (r.group !== grp) {
            grp = r.group;
            const n = rows.filter(x => x.group === grp).length;
            html += `<tr class="rj-group"><td colspan="7">${esc(grp)} <small>${n}本</small></td></tr>`;
        }
        const arr = r.arr === null || r.arr === undefined || !isFinite(r.arr) ? "—" : (r.range ? "〜" : "") + rinjiClock(r.arr) + (r.arrEst ? "ごろ" : "");
        html += `<tr class="rj-row rj-row-${esc(RINJI_STATUS[r.status] || "")}">` +
            `<td>${rinjiChipHtml(r.kind)}</td>` +
            `<td class="rj-no">${esc(r.no || "—")}</td>` +
            `<td><span class="rj-stn">${esc(r.from || "—")}</span> <span class="rj-time">${esc(rinjiClock(r.dep))}${r.range ? "〜" : ""}</span></td>` +
            `<td><span class="rj-stn">${esc(r.to || "—")}</span> <span class="rj-time">${esc(arr)}</span></td>` +
            `<td class="rj-veh">${esc(r.veh || "—")}</td>` +
            `<td class="rj-why">${esc(r.purpose || "")}</td>` +
            `<td><span class="rj-st ${RINJI_STATUS[r.status] || ""}">${esc(r.status)}</span></td></tr>`;
    }
    return html + "</tbody></table>";
}

/* 従側の画面へ、本体の行を記録の写しに載せて送る */
(function () {
    if (typeof OpsRecords !== "function") return;
    const baseSnap = OpsRecords.prototype.snapshot;
    OpsRecords.prototype.snapshot = function () {
        const s = baseSnap.call(this);
        try { s.rinji = rinjiScheduleRows(this.game); } catch (e) { s.rinji = []; }
        return s;
    };
    const baseLoad = OpsRecords.prototype.load;
    OpsRecords.prototype.load = function (snap) {
        baseLoad.call(this, snap);
        if (snap && snap.rinji) this.rinjiSnap = snap.rinji;
    };
})();
