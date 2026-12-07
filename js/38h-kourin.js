/* ==================================================================
   工臨 (ロングレールの輸送) と DD51 の単機回送 (利用者の指摘 2026-12)
   ==================================================================
   js/38b-night-work.js (線路閉鎖の作業) と js/38e-night-work-detail.js (夜の工臨・保守用車) に足したもの。

   ■ 実物 (JR西日本 近畿エリア) の工臨のやり方 (運用記録・撮影記録から)
     ・ロングレールは向日町操 (吹田総合車両所京都支所の構内) の溶接基地 (フラッシュバット溶接) で作り、
       チキ (ロンチキ) に積んで向日町操から出す。卸したあとは空のチキを向日町操へ持ち帰る (返空)。
       例: 京都工臨 / 京都工臨返空 (DD51 + チキ2B)、環状線工臨・近江八幡工臨の返空、長尾工臨返空 (学研都市線)。
     ・機関車は網干総合車両所宮原支所の DD51 (1109・1183・1191・1192・1193)。宮原操が本拠で、
       宮原 ⇔ 向日町操 の単機回送 (送り込み・返却) がよく走る。重いロングレールは重連もある。
     ・向日町操には入換え用の DE10 が常駐し、宮原との間を配給・単機で入れ替わる。
     ・レールは作業の夜より前に昼間の工臨で運び、線路の脇へ卸しておく (取り卸し)。作業の夜に交換し、
       外したレールは後日の工臨で持ち帰る。

   ■ シミュレーターでの形
     1. 作業の計画を2晩先まで持つ (ops.nwFuture)。毎朝 (KOURIN_CONFIG.planHour) 翌晩・翌々晩の作業を決めておき、
        22時に js/38e が「今夜の作業」を決めるときは、決めておいた計画をそのまま使う。
        レールの作業が一晩に少なすぎると工臨が出ないので、一晩に最低 minRailWorks 件はレールの作業にする。
        作業の場所は管内の全線区 (JR京都線・琵琶湖線・北陸線・JR神戸線・山陽本線・赤穂線・湖西線・
        JR宝塚線・学研都市線・北方貨物線) に散らばる。
     2. 昼の工臨 (9時〜15時ごろ 向日町操発): 翌晩・翌々晩にレールの作業がある場所の最寄り駅へ
        ロングレールを運び、構内の側線で取り卸し (40〜70分。線路図からは外す)、返空で向日町操へ戻る。
        学研都市線へは尼崎で機回しして入る (向日町操から向きを変えずには行けない)。
     3. 夜の工臨 (23時ごろ 向日町操発。nightDepart): その夜の作業の現場へ運び、作業のあと返空で帰る
        (js/38e の nwSpawnRailTrain)。一晩に nightMax 本まで。超えた作業は保守基地のレール運搬車で運ぶ。
     4. 単機回送: 朝 (6時台〜) に、その日の工臨に要る DD51 が向日町操に足りなければ宮原操から送り込む。
        夕方 (eveningHour) に、今夜の工臨に要らない DD51 を宮原操へ返す。
        どこかの駅に取り残された DD51 も、単機で向日町操へ戻す。
   ★機関車・チキは js/24-service-rules.js の WORK_LOCO_FLEET / WORK_CAR_FLEET。居る場所 (at) から
     出る列車にしか使わない (瞬間移動しない)。 */

const KOURIN_CONFIG = {
    base: "向日町操",          // 工臨の出る所 (ロングレールの基地)
    home: "宮原操",            // DD51 の本拠 (網干総合車両所宮原支所)
    nightDepart: 23.0,         // 夜の工臨の発車 [時]
    nightStagger: 15,          // 夜の工臨を2本以上出すときの間隔 [分]
    nightMax: 2,               // 一晩に出す夜の工臨の上限
    dayFirst: 9.0,             // 昼の工臨の最初の発車 [時]
    dayGap: 55,                // 昼の工臨どうしの間隔 [分]
    dayMax: 3,                 // 1日に出す昼の工臨の上限
    unloadMin: [40, 70],       // 取り卸しの時間 [分]
    minRailWorks: 2,           // 一晩のレールの作業の最低件数
    planHour: 5.0,             // 翌晩・翌々晩の作業を決め、その日の工臨・単機を組む [時]
    eveningHour: 17.5,         // 余った DD51 を宮原操へ返す [時]
    keepAtBase: 1,             // 向日町操に夜も置いておく DD51
    lightFirst: 6.33,          // 朝の単機回送の最初の発車 [時]
    lightGap: 25               // 単機回送どうしの間隔 [分]
};

/* 作業の候補に、赤穂線・北陸線を足す (管内の全線区に散らばるように) */
NIGHT_WORK_SITES.push(
    { line: "赤穂線", from: "西相生", to: "坂越", tracks: ["Ako_Down"] },
    { line: "北陸線", from: "長浜",   to: "虎姫", tracks: ["Up_Out", "Down_Out"] }
);

/* 湖西線へ入る列車として扱える行先 (js/11-train-core.js の isKoseiRoute と同じ) */
const KOURIN_KOSEI_DESTS = ["敦賀", "近江塩津", "近江今津", "永原", "マキノ", "近江中庄", "新旭", "安曇川", "近江高島",
                            "北小松", "近江舞子", "堅田", "おごと温泉", "比叡山坂本", "大津京"];
const KOURIN_RAIL_KINDS = ["レール交換 (ロングレール)", "レール交換 (定尺レール)",
                           "ロングレールの再設定 (緊張器による応力調整)", "レール溶接 (テルミット溶接)"];

/** その駅を、本線から分岐線へ入る列車の行先にできるか */
function kourinDestOk(name) {
    switch (routeLineOf(name)) {
        case "fukuchi": return FUKUCHI_THROUGH_DESTS.indexOf(name) >= 0;
        case "tozai":   return TOZAI_THROUGH_DESTS.indexOf(name) >= 0;
        case "ako":     return AKO_THROUGH_DESTS.indexOf(name) >= 0;
        case "kosei":   return KOURIN_KOSEI_DESTS.indexOf(name) >= 0;
        default:        return routePosOf(name) !== null;
    }
}
/** 行先にできない駅なら、同じ線区で dir の向きに先の、行先にできる駅 */
function kourinDestOf(name, dir) {
    if (kourinDestOk(name)) return name;
    const line = routeLineOf(name);
    const list = { fukuchi: FUKUCHI_THROUGH_DESTS, tozai: TOZAI_THROUGH_DESTS, ako: AKO_THROUGH_DESTS, kosei: KOURIN_KOSEI_DESTS }[line];
    const p = routePosOf(name);
    if (!list || p === null) return null;
    let best = null, bd = Infinity;
    for (const x of list) {
        const q = routePosOf(x);
        if (q === null || routeLineOf(x) !== line) continue;
        const d = (q - p) * dir;
        if (d > 0 && d < bd) { bd = d; best = x; }
    }
    return best;
}
/** 発車する線路 */
function kourinTrackOf(from, dir, to) {
    const up = dir === 1;
    if (from === "向日町操") return depotTrackId("向日町操", dir, "臨時");
    if (from === "宮原操") return up ? "Up_Hoppo" : "Down_Out";            // 向日町操へは北方貨物線を通る
    if (from === "吹田貨") return up ? "Up_Hoppo" : "Down_Hoppo";
    // 尼崎で機回しして JR東西線・学研都市線へ入る
    if (from === "尼崎" && to && routeLineOf(to) === "tozai" && up) return "Tozai_Up";
    if (from === "尼崎" && to && routeLineOf(to) === "fukuchi" && !up) return "Fukuchi_Down";
    switch (routeLineOf(from)) {
        case "kosei":   return up ? "Kosei_Up" : "Kosei_Down";
        case "fukuchi": return up ? "Fukuchi_Up" : "Fukuchi_Down";
        case "tozai":   return up ? "Tozai_Up" : "Tozai_Down";
        case "ako":     return up ? "Ako_Up" : "Ako_Down";
        default: {
            // 新しい線区は、その線区の線路
            const L = BRANCH_LINE_BY_KEY[routeLineOf(from)];
            if (L && L.isNew) return lineTrackId(L.key, up ? 1 : -1);
            return up ? "Up_Out" : "Down_Out";
        }
    }
}
/** from から to への区間 (向きを変えずに行けなければ尼崎で機回し)。行けなければ null */
function kourinLegs(from, to) {
    if (!from || !to || from === to) return null;
    const leg = (a, b, d) => ({ from: a, dest: b, dir: d, track: kourinTrackOf(a, d, b) });
    const d = routeDirection(from, to);
    if (d) return [leg(from, to, d)];
    const via = "尼崎";
    if (from === via || to === via) return null;
    const d1 = routeDirection(from, via), d2 = routeDirection(via, to);
    if (d1 && d2) return [leg(from, via, d1), leg(via, to, d2)];
    return null;
}
/** 走る時間の見込み [秒] */
function kourinRunSec(a, b) {
    const pa = routePosOf(a), pb = routePosOf(b);
    if (pa === null || pb === null) return 3600;
    return Math.max(900, Math.abs(pa - pb) * UNITS_PER_STATION * (BLOCK_RUN_SEC["臨時"] || 44) * 1.3);
}
/** レールを運ぶ作業か (まくらぎの交換は PCまくらぎを運ぶ。2026-12) */
function kourinNeedsRail(w) {
    const d = NW_KIND_DETAIL[w.kind.kind] || {};
    return !!d.rail || w.kind.kind === "分岐器の更新工事" || w.kind.kind === "まくらぎの交換";
}
/** 昼の工臨の貨車と積み荷 (2026-12)。
   ロングレール … チキ5500形 (ロンチキ)。定尺レール・分岐器のレール・PCまくらぎ … チキ6000形 */
function kourinCarsOf(w) {
    const d = NW_KIND_DETAIL[w.kind.kind] || {};
    if (w.kind.kind === "まくらぎの交換") return { cars: "chiki6", load: "PCまくらぎ", what: "PCまくらぎ輸送" };
    if (w.kind.kind === "分岐器の更新工事") return { cars: "chiki6", load: "分岐器用のレール", what: "分岐器のレール輸送" };
    if (d.rail === "short") return { cars: "chiki6", load: "定尺レール", what: "定尺レール輸送" };
    return { cars: "chiki", load: "ロングレール", what: "ロングレール輸送" };
}
/** 昼の工臨でレールを卸す駅 (作業の区間の端の駅で、向日町操から行って帰れる所) */
function kourinUnloadOf(site) {
    const base = KOURIN_CONFIG.base;
    const ok = (c) => c && c !== base && kourinDestOk(c) && kourinLegs(base, c) && kourinLegs(c, base);
    for (const c of [site.from, site.to]) if (ok(c)) return c;
    for (const c of [site.from, site.to]) for (const dir of [1, -1]) {
        const x = kourinDestOf(c, dir);
        if (ok(x)) return x;
    }
    return null;
}
/** 夜の呼び名 (その日から見て) */
function kourinNightLabel(nightDay, today) {
    return nightDay === today + 1 ? "今夜" : nightDay === today + 2 ? "明晩" : `${nightDay - today}晩あと`;
}

/* ------------------------------------------------------------------ 計画 (planNightWorks に重ねる) */
(function () {
    const prevPlan = OperationsManager.prototype.planNightWorks;
    OperationsManager.prototype.planNightWorks = function (ct) {
        const day = Math.floor(ct / 86400);
        // 前もって決めておいた夜なら、それを使う (昼の工臨がその計画にレールを運んでいる)
        if (this.nwFuture && this.nwFuture[day]) {
            const out = this.nwFuture[day];
            delete this.nwFuture[day];
            return out;
        }
        const out = prevPlan.call(this, ct);
        if (globalThis.__NO_KOURIN) return out;
        const g = this.game;
        // レールの作業を一晩に minRailWorks 件まで足す (まだ作業の無い線区を先に)
        const base = out.length ? out[0].base : ct - ((ct / 3600) % 24) * 3600;
        const usedPlace = new Set(out.map(w => w.site.line + w.site.from + w.site.to));
        const usedKind = new Set(out.map(w => w.kind.kind));
        const railLines = new Set(out.filter(kourinNeedsRail).map(w => w.site.line));
        let nRail = out.filter(kourinNeedsRail).length;
        // 今夜の工臨 (23時ごろ発) が1本も無い夜は、足す作業の1件目を工臨の行ける場所にする
        let needNight = !out.some(w => w.railTrain);
        const sites = NIGHT_WORK_SITES.slice().sort(() => Math.random() - 0.5)
            .sort((p, q) => (railLines.has(p.line) ? 1 : 0) - (railLines.has(q.line) ? 1 : 0));
        for (const s of sites) {
            if ((nRail >= KOURIN_CONFIG.minRailWorks && !needNight) || out.length >= 9) break;
            if (usedPlace.has(s.line + s.from + s.to) || railLines.has(s.line)) continue;
            if (!kourinUnloadOf(s)) continue;
            const branch = !nwIsMainSite(s);
            const kind = NIGHT_WORK_KINDS.find(k => KOURIN_RAIL_KINDS.indexOf(k.kind) >= 0 && !usedKind.has(k.kind) &&
                (!k.on || (k.on === "branch") === branch));
            if (!kind) break;
            const freight = nwFreightSite(s);
            const from = freight ? base + (1.0 + Math.random() * 1.67) * 3600 : base + (0.75 + Math.random() * 0.6) * 3600;
            const dur = freight
                ? Math.max(NW_FREIGHT_DUR[0], Math.min(NW_FREIGHT_DUR[1], (kind.dur[0] + Math.random() * (kind.dur[1] - kind.dur[0])) * 0.5))
                : kind.dur[0] + Math.random() * (kind.dur[1] - kind.dur[0]);
            const w = { site: s, kind: kind, state: "plan", from: from, dur: dur * 3600, freight: freight, detour: nwDetourOk(s),
                        base: base, giveUp: base + (freight ? 3.17 : 2.5) * 3600 };
            nwPrepareWork(g, w);
            if (needNight && !w.railTrain) continue;
            needNight = false;
            out.push(w);
            usedPlace.add(s.line + s.from + s.to); usedKind.add(kind.kind); railLines.add(s.line);
            nRail++;
        }
        // 夜の工臨は一晩に nightMax 本まで。23時ごろから間をあけて出す
        let i = 0;
        for (const w of out) {
            if (!w.railTrain) continue;
            if (i >= KOURIN_CONFIG.nightMax) { nwDropRailTrain(w); continue; }
            const rt = w.railTrain;
            rt.depart = w.base - (24 - KOURIN_CONFIG.nightDepart) * 3600 + i * KOURIN_CONFIG.nightStagger * 60;
            // 遠い現場 (作業の始まりに間に合わない) は早めに出す (最大1時間)
            if (rt.depart + rt.runSec > w.from) rt.depart = Math.max(rt.depart - 3600, w.from - rt.runSec);
            if (w.detail) w.detail.railTrainText = nwRailTrainText(rt);
            i++;
        }
        return out;
    };
})();

/* ------------------------------------------------------------------ DD51 の居場所 */
function kourinLocosAt(at) {
    const p = ServiceRules.workPool;
    return p ? p.locos.filter(v => v.workKey === "dd51" && v.at === at) : [];
}
/** 走っている (または途中で待っている) 工臨・単機のうち、最後に向日町操へ着くもの */
function kourinIncoming(g, to) {
    return ((g.spawner && g.spawner.workRuns) || []).filter(r => r.kr && r.state !== "done" && r.pt.loco === "dd51" &&
        r.pt.legs[r.pt.legs.length - 1].dest === to && (r.idx > 0 || r.state === "running")).length;
}
/** 仕業として工臨・単機を足す */
function kourinPushRun(g, pt, legs, times, kr) {
    const run = { pt: Object.assign({ legs: legs }, pt), times: times, idx: 0, state: "wait", vehicles: null,
                  at: legs[0].from, train: null, kr: kr };
    g.spawner.workRuns = g.spawner.workRuns || [];
    g.spawner.workRuns.push(run);
    return run;
}
/** 単機回送を1本組む */
function kourinLightRun(g, from, to, at, why) {
    const legs = kourinLegs(from, to);
    if (!legs) return null;
    const sp = g.spawner;
    legs.forEach(L => { L.no = sp.allocTrainNo("単", 9, [7], "", L.dir === -1 ? 1 : 0); });
    const times = legs.map((L, i) => at + i * 1200);
    const run = kourinPushRun(g, { id: "kourin_light", name: `単機回送 DD51 ${from}→${to} (${why})`, loco: "dd51" }, legs, times,
                              { kind: "light", why: why });
    (g.ops.krStats = g.ops.krStats || { day: 0, light: 0 }).light++;
    return run;
}

/** 昼の工臨を1本組む (向日町操 → 卸す駅 → 返空で向日町操) */
function kourinDayRun(g, w, at, today) {
    const base = KOURIN_CONFIG.base;
    const st = kourinUnloadOf(w.site);
    if (!st) return null;
    const go = kourinLegs(base, st), back = kourinLegs(st, base);
    if (!go || !back) return null;
    const sp = g.spawner;
    go[go.length - 1].unload = true;
    back.forEach(L => { L.empty = true; });
    const legs = go.concat(back);
    legs.forEach(L => { L.no = sp.allocTrainNo("工", 9, [7, 8], "", L.dir === -1 ? 1 : 0); });
    // 時刻の見込み (着いたときに、取り卸し・機回しの時間で決め直す。workRunArrive)
    const times = [];
    let t = at;
    legs.forEach((L, i) => {
        times.push(t);
        t += kourinRunSec(L.from, L.dest) + (L.unload ? KOURIN_CONFIG.unloadMin[1] * 60 : 600);
    });
    const night = kourinNightLabel(Math.floor(w.base / 86400), today);
    const co = kourinCarsOf(w);
    const rail = (co.cars === "chiki" && w.detail && w.detail.rail) ? w.detail.rail.type : co.load;
    const run = kourinPushRun(g, { id: "kourin_day", name: `工臨 (${night}の${w.site.line} ${w.site.from}〜${w.site.to} ${w.kind.kind}用 ${rail})`,
                                   loco: "dd51", cars: co.cars }, legs, times, { kind: "day", work: w, unloadAt: st, what: co.what, load: co.load });
    w.delivery = { run: run, at: st, no: legs[0].no, back: back[back.length - 1].no, depart: at, done: false };
    if (w.detail) w.detail.preDeliveryText = `${legs[0].no} ${base}発 ${stabledClock((at / 3600) % 24)} → ${st}で取り卸し → ` +
        `返空 ${back[back.length - 1].no} で${base}へ (作業の${Math.floor(w.base / 86400) - today === 1 ? "前日" : "前々日"}の昼)`;
    g.ops.krStats = g.ops.krStats || { day: 0, light: 0 };
    g.ops.krStats.day++;
    return run;
}

/* ------------------------------------------------------------------ 毎分: 計画・単機回送 */
OperationsManager.prototype.checkKourin = function (ct) {
    if (globalThis.__NO_KOURIN) return;
    if (ct < (this.krNext || 0)) return;
    this.krNext = ct + 60;
    const g = this.game, C = KOURIN_CONFIG;
    const day = Math.floor(ct / 86400);
    const h = (ct / 3600) % 24;
    const dayAt = (hr) => day * 86400 + hr * 3600;
    this.nwFuture = this.nwFuture || {};
    // 翌晩・翌々晩の作業を決めておく (今夜の分がもう「今夜の作業」になっていれば決めない)
    for (const n of [day + 1, day + 2]) {
        if (this.nwFuture[n] || this.nwDay === n) continue;
        this.nwFuture[n] = this.planNightWorks(n * 86400 + 0.55 * 3600);
    }
    const worksOf = (n) => this.nwFuture[n] || (this.nwDay === n ? this.nightWorks || [] : []);

    // 途中の駅で待っている工臨は、時刻を過ぎても取りやめない (機関車を駅に取り残さない)
    for (const r of (g.spawner.workRuns || [])) {
        if (r.kr && r.state === "wait" && r.idx > 0 && ct < r.times[r.idx] + 4 * 3600) r.readyAt = Math.max(r.readyAt || 0, ct - 600);
    }

    // 朝: その日の昼の工臨と、要る DD51 の送り込み
    if (h >= C.planHour && h < 12 && this.krDay !== day) {
        this.krDay = day;
        const tonight = worksOf(day + 1), next = worksOf(day + 2);
        const nightRuns = tonight.filter(w => w.railTrain).length;
        const cands = tonight.concat(next).filter(w => kourinNeedsRail(w) && !w.delivery && w.state === "plan" && kourinUnloadOf(w.site));
        // 線区が重ならないように選ぶ (翌晩の分が先)
        const picked = [], lines = new Set();
        for (const pass of [0, 1]) for (const w of cands) {
            if (picked.length >= C.dayMax || picked.indexOf(w) >= 0) continue;
            if (pass === 0 && lines.has(w.site.line)) continue;
            picked.push(w); lines.add(w.site.line);
        }
        const made = [];
        picked.forEach((w, i) => {
            const at = dayAt(C.dayFirst) + i * C.dayGap * 60 + Math.floor(Math.random() * 10) * 60;
            if (kourinDayRun(g, w, at, day)) made.push(w);
        });
        // 向日町操に要る DD51 (昼の工臨は同時に走るので本数ぶん。夜の工臨は昼の工臨が帰ってから使う)
        const need = Math.max(made.length, nightRuns);
        const have = kourinLocosAt(C.base).length + kourinIncoming(g, C.base);
        const short = Math.min(need - have, kourinLocosAt(C.home).length);
        for (let i = 0; i < short; i++) kourinLightRun(g, C.home, C.base, dayAt(C.lightFirst) + i * C.lightGap * 60, "工臨の送り込み");
        this.krStray(ct);
        if (made.length || short > 0) {
            g.ui.updateBanner(`【工臨】本日の工臨 ${made.length}本: ` +
                made.map(w => `${w.delivery.no} ${C.base}→${w.delivery.at} (${kourinNightLabel(Math.floor(w.base / 86400), day)}の${w.site.line} ${w.site.from}〜${w.site.to}の${w.kind.kind}用)`).join("・") +
                (short > 0 ? `。DD51 ${short}両を宮原操から単機回送で送り込みます。` : "。") +
                (nightRuns ? ` 今夜は ${C.base}発 ${stabledClock(C.nightDepart)}ごろの工臨 ${nightRuns}本。` : ""), "banner-blue");
        }
    }
    // 夕方: 今夜の工臨に要らない DD51 を宮原操へ返す
    if (h >= C.eveningHour && h < 21 && this.krEve !== day) {
        this.krEve = day;
        const nightRuns = worksOf(day + 1).filter(w => w.railTrain).length;
        const keep = Math.max(C.keepAtBase, nightRuns);
        const surplus = kourinLocosAt(C.base).length - keep;
        for (let i = 0; i < surplus; i++) kourinLightRun(g, C.base, C.home, ct + 600 + i * 1800, "宮原支所へ返却");
        if (surplus > 0) g.ui.updateBanner(`【工臨】DD51 ${surplus}両を ${C.base}から宮原操へ単機回送で返します (今夜の工臨 ${nightRuns}本)。`, "banner-blue");
        this.krStray(ct);
    }
};
/** 向日町操・宮原操でない駅に残った DD51 を、単機で向日町操へ戻す */
OperationsManager.prototype.krStray = function (ct) {
    const p = ServiceRules.workPool;
    if (!p) return;
    const C = KOURIN_CONFIG, seen = {};
    p.cars.forEach(c => { if (c.at === C.base) c._krBack = false; });     // 向日町操へ戻った貨車は回収の印を外す
    p.locos.filter(v => v.workKey === "dd51" && v.at !== C.base && v.at !== C.home).forEach(v => {
        seen[v.at] = (seen[v.at] || 0) + 1;
        const at = ct + 600 + (seen[v.at] - 1) * 1200;
        /* 同じ所にチキ・ホキ (中止した工臨の貨車) が置いてあれば、いっしょに返空で向日町操へ戻す (2026-12) */
        const car = p.cars.find(c => c.at === v.at && !c._krBack);
        if (car && kourinBackRun(this.game, v.at, C.base, at, car.workKey)) { car._krBack = true; return; }
        kourinLightRun(this.game, v.at, C.base, at, "取り残された機関車の回収");
    });
};
/** 駅に置いた工臨の編成 (DD51 + 貨車) を返空で戻す */
function kourinBackRun(g, from, to, at, cars) {
    const legs = kourinLegs(from, to);
    if (!legs) return null;
    const sp = g.spawner;
    legs.forEach(L => { L.no = sp.allocTrainNo("工", 9, [7, 8], "", L.dir === -1 ? 1 : 0); L.empty = true; });
    const times = legs.map((L, i) => at + i * 1200);
    return kourinPushRun(g, { id: "kourin_back", name: `工臨返空 DD51 ${from}→${to} (留置していた編成の回収)`, loco: "dd51", cars: cars },
                         legs, times, { kind: "back", why: "留置していた編成の回収" });
}

/* ------------------------------------------------------------------ 仕業の列車に重ねる */
(function () {
    const baseLeg = Spawner.prototype.spawnWorkLeg;
    Spawner.prototype.spawnWorkLeg = function (run) {
        const ok = baseLeg.call(this, run);
        if (ok && run.kr && run.train) {
            const L = run.pt.legs[run.idx];
            run.train.kourin = run.kr.kind;
            run.train.kourinEmpty = !!L.empty;
            if (L.empty && run.kr.kind !== "light") {
                this.game.ui.updateBanner(`【工臨】${L.no} は返空 (空のチキ) で ${L.from}→${L.dest} を走ります。`, "banner-blue");
            }
        }
        return ok;
    };
    const baseArrive = Spawner.prototype.workRunArrive;
    Spawner.prototype.workRunArrive = function (t) {
        const run = t.workRun;
        if (run && run.kr && run.train === t) {
            const now = this.game.currentTime;
            const L = run.pt.legs[run.idx], next = run.pt.legs[run.idx + 1];
            if (L.unload && run.kr.work) {
                const w = run.kr.work;
                if (w.delivery) w.delivery.done = now;
                const C = KOURIN_CONFIG;
                this.game.ui.updateBanner(`【工臨】${L.no} は${L.dest}に着き、${w.site.line} ${w.site.from}〜${w.site.to}の${w.kind.kind}に使う` +
                    `${run.kr.load && run.kr.load !== "ロングレール" ? run.kr.load : (w.detail && w.detail.rail) ? w.detail.rail.type : "レール"}を構内の側線で取り卸します (約${C.unloadMin[0]}〜${C.unloadMin[1]}分)。`, "banner-blue");
            }
            if (next) {
                const U = KOURIN_CONFIG.unloadMin;
                const t1 = now + (L.unload ? (U[0] + Math.random() * (U[1] - U[0])) * 60 : 600);   // 取り卸し / 機回し
                run.times[run.idx + 1] = run.kr.kind === "night" ? Math.max(run.times[run.idx + 1], t1) : t1;
            }
        }
        return baseArrive.call(this, t);
    };
})();

/* checkNightWorks に重ねる (毎分、工臨の計画と単機回送を見る) */
(function () {
    const baseCheck = OperationsManager.prototype.checkNightWorks;
    OperationsManager.prototype.checkNightWorks = function (ct) {
        baseCheck.call(this, ct);
        if (globalThis.__NO_NIGHT_WORK) return;
        this.checkKourin(ct);
    };
})();
