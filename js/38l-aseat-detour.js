/* 強風によるサンダーバードの琵琶湖線迂回 と 新快速の「Aシート」(2026-12)

   ■ 1. 湖西線の強風とサンダーバードの迂回
     湖西線は比良おろしで風速計が規制値を超えやすく、そのあいだ (または強風が見込まれるとき)
     JR西日本は特急サンダーバードを琵琶湖線の米原経由 (京都〜草津〜米原〜近江塩津〜敦賀) に変える。
     2024年の北陸新幹線 敦賀延伸のあともサンダーバード (大阪〜敦賀) で続いていて、
     「各駅到着に約30分の遅れ」と案内される (福井新聞 2025-05-09・10-31・11-03・12-26 など)。
       湖西線経由 京都〜近江塩津 約74km / 米原経由 京都〜米原〜近江塩津 約99km
     ・湖西線に強風の障害 (js/38g-disruption-plus.js の kaze、js/33-incident-scenarios.js の kyofu) が
       出ているあいだ、分岐 (山科・近江塩津) の手前にいるサンダーバードは湖西線へ入れず、外側線のまま米原を通る。
       米原は北陸線が北へそのまま続くので向きは変えない。乗務員の打ち合わせで米原に運転停車する。
     ・線路図の距離は実物より縮めてあるので、延びた距離のぶんの遅れ (25分) を迂回を決めたときに足す。
     ・列車情報・列車一覧などの種別に「迂回 米原経由」を出し、指令のログと連絡の記録に残す。
     ・障害が終わったら、まだ分岐の手前にいる列車から湖西線経由に戻す。
     ・湖西線へ入る新快速・普通は、これまでどおり見合わせ区間の手前で抑止・折り返し (触らない)。

   ■ 2. 新快速の Aシート
     有料座席「Aシート」を組み込んだ網干の4両編成を、決まった新快速 (1日12本。平日・土休日とも) にだけ使う。
       223系1000番台 V3・V4 (2019年 改造。下関方のクハ222がAシート車)
       225系100番台 U10・U11 (2023年 近畿車輛で新製の旧K1・K2編成。4両目がサハ225-700番台のAシート車)
     12両 (8両＋4両) の米原方の4両に入り、Aシート車は9号車。
     ・設定の時刻 (ASEAT_SLOTS) の前後30分に始発・折り返しで走り出す新快速 (向きが合い、京都〜大阪ぶん以上走るもの) を
       Aシート付きにする。そのとき始発駅にAシート編成がいれば、8両＋Aシート編成の4両で組む。
     ・Aシート編成は、設定の時刻でないとき新しく出区させない (ほかの新快速・快速・普通には入れない)。
       走っている途中で設定でない新快速に続けて入るときは、Aシート車を締め切って走る (表示は出さない)。
     ・Aシート付きの新快速は種別を「A新快速」と出す (時刻表の書き方)。
*/
'use strict';

// ------------------------------------------------------------------ 1. 迂回
const TB_DETOUR_EXTRA_DELAY = 25 * 60;   // 延びた距離ぶんの遅れ [秒]
const TB_DETOUR_STOP = "米原";           // 運転停車 (乗務員の打ち合わせ)

/** 湖西線に強風の運転規制が出ているか */
function koseiWindActive(g) {
    if (!g || !g.incidents || !g.incidents.active) return false;
    return g.incidents.active.some(inc => {
        const ty = inc.type || {};
        if (ty.cause !== "強風" && ty.id !== "kaze" && ty.id !== "kyofu") return false;
        const tracks = (inc.area && inc.area.tracks) || [inc.trackId];
        return tracks.some(tid => String(tid).indexOf("Kosei") === 0);
    });
}

function isThunderbird(t) {
    return !!t && t.type === "特急" &&
        (String(t.trainNo || "").indexOf("サンダーバード") >= 0 || String(t.name || "").indexOf("サンダーバード") >= 0);
}

/** まだ湖西線の分岐の手前にいるか (dir 1 は山科まで・dir -1 は近江塩津まで) */
function tbBeforeJunction(t, strict) {
    if (String(t.trackId).indexOf("Kosei") === 0) return false;
    const g = t.game;
    const blks = g && g.trackMgr && g.trackMgr.blocks[t.trackId];
    const b = blks && t.currBlockIndex >= 0 ? blks[t.currBlockIndex] : null;
    if (!b) return true;                       // まだ線路に出ていない (生成中・出区前)
    const j = t.dir === 1 ? STATION_MAP["山科"] : STATION_MAP["近江塩津"];
    const d = (j - b.stationIdx) * t.dir;
    return strict ? d > 0 : d >= 0;
}

function tbLog(g, msg, cls) {
    if (g.ui && g.ui.updateBanner) g.ui.updateBanner(msg, cls || "banner-blue");
}

function tbApplyDetour(t) {
    const g = t.game;
    t.isKoseiRoute = false;
    if (t.tbDetour) return;
    t.tbDetour = { at: g.currentTime, via: TB_DETOUR_STOP };
    t.delayTime = (t.delayTime || 0) + TB_DETOUR_EXTRA_DELAY;
    if (g.ui && g.ui.addStaffLogToHistory) {
        g.ui.addStaffLogToHistory(`【迂回】${t.trainNo} (${t.startName}→${t.dest}) は湖西線強風のため琵琶湖線 米原経由で運転。` +
            `${TB_DETOUR_STOP}で運転停車 (乗務員打ち合わせ)。約30分の遅れ見込み。`, "運転", "指令");
    }
    if (g.records && g.records.noteDisposition) g.records.noteDisposition(t, TB_DETOUR_STOP, "湖西線強風", "米原経由に迂回");
    const st = g.tbDetourState || (g.tbDetourState = { on: false, count: 0 });
    st.count++;
}

(function () {
    // 経路を決め直すたびに、強風なら琵琶湖線経由にする (生成・折り返し・出区)
    const baseRoute = Train.prototype.updateKoseiRoute;
    Train.prototype.updateKoseiRoute = function () {
        baseRoute.call(this);
        if (this.isKoseiRoute && isThunderbird(this) && koseiWindActive(this.game) && tbBeforeJunction(this, false)) {
            tbApplyDetour(this);
        }
    };
    // 米原の運転停車
    const baseStop = Train.prototype.shouldStop;
    Train.prototype.shouldStop = function (st) {
        if (this.tbDetour && st && st.name === TB_DETOUR_STOP && this.type === "特急") return true;
        return baseStop.call(this, st);
    };
})();

/** 毎分ではなく10秒ごと: 強風の始まり・終わりで、分岐の手前のサンダーバードの経路を切り替える */
function tbDetourUpdate(g) {
    const st = g.tbDetourState || (g.tbDetourState = { on: false, count: 0 });
    const on = koseiWindActive(g);
    if (on && !st.on) {
        tbLog(g, "【運転経路変更】湖西線の強風による運転規制のため、特急サンダーバードは琵琶湖線 (米原) 経由で運転します。各駅到着に約30分の遅れが見込まれます。");
    } else if (!on && st.on) {
        tbLog(g, "【運転経路変更】湖西線の運転規制が解除されました。特急サンダーバードは順次、湖西線経由に戻します。");
    }
    st.on = on;
    for (const t of g.trains) {
        if (!isThunderbird(t) || t.state === "finished") continue;
        if (on) {
            // 湖西線経由の予定で、まだ分岐の手前にいる列車
            if (t.isKoseiRoute && tbBeforeJunction(t, false)) tbApplyDetour(t);
        } else if (t.tbDetour && tbBeforeJunction(t, true)) {
            // 規制が解けた。まだ分岐を越えていなければ湖西線経由に戻す (足した遅れはそのまま)
            t.tbDetour = null;
            t.updateKoseiRoute();
            if (g.ui && g.ui.addStaffLogToHistory) {
                g.ui.addStaffLogToHistory(`【迂回取りやめ】${t.trainNo} は湖西線経由に戻します。`, "運転", "指令");
            }
        }
    }
}

// ------------------------------------------------------------------ 2. Aシート
/* 設定の時刻 (始発駅を出る時刻・秒)。dir 1 = 姫路→野洲 (この線路図の上り)、dir -1 = 野洲→姫路。
   ★ 印は 2025年3月改正の実際の列車 (A新快速403・425・513・525・514・520号・野洲18:28発)。
   ほかは日中の設定 (ほぼ2〜3時間おき) に合わせて置いたもの。 */
const ASEAT_SLOTS = [
    { dir: -1, t: 6 * 3600,          from: "野洲", to: "姫路" },   // ★403号
    { dir: -1, t: 8 * 3600 + 27 * 60,  from: "野洲", to: "姫路" },   // ★425号
    { dir: -1, t: 11 * 3600 + 28 * 60, from: "野洲", to: "姫路" },
    { dir: -1, t: 17 * 3600 + 57 * 60, from: "野洲", to: "姫路" },   // ★513号
    { dir: -1, t: 18 * 3600 + 28 * 60, from: "野洲", to: "網干" },   // ★
    { dir: -1, t: 19 * 3600 + 28 * 60, from: "野洲", to: "姫路" },   // ★525号
    { dir: 1,  t: 8 * 3600 + 40 * 60,  from: "姫路", to: "野洲" },
    { dir: 1,  t: 10 * 3600 + 40 * 60, from: "姫路", to: "野洲" },
    { dir: 1,  t: 13 * 3600 + 10 * 60, from: "姫路", to: "野洲" },
    { dir: 1,  t: 16 * 3600 + 10 * 60, from: "姫路", to: "野洲" },
    { dir: 1,  t: 18 * 3600 + 10 * 60, from: "姫路", to: "野洲" },   // ★514号
    { dir: 1,  t: 18 * 3600 + 42 * 60, from: "網干", to: "米原" }    // ★520号
];
const ASEAT_WINDOW = 30 * 60;           // 設定の時刻の前後 [秒] (Aシート編成を出区させる)
const ASEAT_CLAIM_WINDOW = 60 * 60;     // 走っているAシート編成の列車を設定に当てる幅 [秒]
const ASEAT_CAR_NO = 9;                 // Aシート車の号車

const ASEAT_WEST_END = ["網干", "上郡", "播州赤穂", "相生"];
/** その区間 (始発→行先) が、向きが合っていて京都〜大阪ぶん以上の長さがあるか
    (宮原操・高槻から出る新快速もあるので、京都・大阪をまたぐことまでは求めない) */
function aseatRouteOk(dir, startName, dest) {
    const idx = (n) => ASEAT_WEST_END.indexOf(n) >= 0 ? -1 : STATION_MAP[n];
    const s = idx(startName), d = idx(dest);
    if (s === undefined || d === undefined) return false;
    return (d - s) * dir >= Math.abs(STATION_MAP["京都"] - STATION_MAP["大阪"]);
}

function aseatState(g) {
    const day = Math.floor(g.currentTime / 86400);
    if (!g.aSeat || g.aSeat.day !== day) {
        const total = g.aSeat ? g.aSeat.total : 0;
        g.aSeat = { day: day, used: {}, runs: [], total: total };
    }
    return g.aSeat;
}

/** いま使える (まだ割り当てていない) 設定の番号。無ければ -1 */
function aseatSlotFor(g, dir, startName, dest, win) {
    if (!aseatRouteOk(dir, startName, dest)) return -1;
    const s = aseatState(g);
    const tod = g.currentTime % 86400;
    let best = -1, bestD = Infinity;
    ASEAT_SLOTS.forEach((sl, i) => {
        if (sl.dir !== dir || s.used[i]) return;
        const d = Math.abs(tod - sl.t);
        if (d <= (win || ASEAT_WINDOW) && d < bestD) { best = i; bestD = d; }
    });
    return best;
}

function hasAseatUnit(vehicles) { return !!(vehicles && vehicles.some(v => v && v.aSeat)); }

/** Aシート付きで走っている (設定の新快速の) 列車か */
function isAseatRun(t) {
    return !!(t && t.aSeatRun && t.type === "新快速" && hasAseatUnit(t.vehicles));
}

(function () {
    // 編成に印を付ける (データの as:1)
    const aseatIds = EXCEL_VEHICLES.filter(v => v.as).map(v => v.g + ":" + v.i);
    const baseInit = FleetManager.prototype.init;
    FleetManager.prototype.init = function () {
        baseInit.call(this);
        this.all.forEach(v => { if (aseatIds.indexOf(v.group + ":" + v.id) >= 0) v.aSeat = true; });
        /* 起動時の置き場所は、Aシートの運用が始まる野洲・網干にそろえる (起動時の配置はもともと乱数)。
           ★乱数のままだと西明石・高槻・宮原操など新快速がほとんど始発しない所に置かれ、1日に1本も出なかった */
        let k = 0;
        this.all.filter(v => v.aSeat).forEach(v => {
            const to = (k++ % 2 === 0) ? "野洲" : "網干";
            if (!this.pools[to] || v.at === to) return;
            const from = this.pools[v.at];
            const i = from ? from.indexOf(v) : -1;
            if (i < 0) return;
            from.splice(i, 1);
            v.at = to;
            this.pools[to].push(v);
        });
    };

    /* 運用の条件に「Aシート編成をどこに入れてよいか」を足す。
       ・割り当て (assign) の最中: 設定の新快速なら 4両はAシート編成・8両はふつうの編成。それ以外はAシート編成を使わない
       ・走っている列車の確認 (canServe・折り返し): 新快速と回送ならそのまま続けてよい。ほかの種別には入れない */
    const baseProfile = ServiceRules.profileFor;
    ServiceRules.profileFor = function (startName, type, trackId, dest, trainNo) {
        const p = baseProfile.call(this, startName, type, trackId, dest, trainNo);
        if (!p || !p.pred || p.express || p.freight) return p;
        const pred = p.pred, ctx = ServiceRules._aseatCtx;
        if (ctx) {
            if (ctx.want && type === "新快速") p.pred = (v) => pred(v) && (v.cars === 4 ? !!v.aSeat : !v.aSeat);
            else p.pred = (v) => pred(v) && !v.aSeat;
        } else if (["新快速", "回送", "臨時"].indexOf(type) < 0) {
            p.pred = (v) => pred(v) && !v.aSeat;
        }
        return p;
    };

    const baseAssign = FleetManager.prototype.assign;
    FleetManager.prototype.assign = function (startName, type, trackId, dest, trainNo, opts) {
        if (ServiceRules._aseatCtx) return baseAssign.call(this, startName, type, trackId, dest, trainNo, opts);
        let want = false;
        if (type === "新快速" && this.game) {
            const dir = /^Up|_Up$/.test(String(trackId)) ? 1 : -1;
            if (aseatSlotFor(this.game, dir, startName, dest) >= 0) {
                // 始発駅 (同じ場所の留置場) にAシート編成がいるときだけ (いなければ増備編成で埋めてしまう)
                const home = fleetHomeOf(startName);
                want = this.samePlaceBases(home).some(loc =>
                    (this.pools[loc] || []).some(v => v.aSeat && v.cars === 4 && !(v.repair && v.repair.state !== "transfer")));
            }
        }
        try {
            ServiceRules._aseatCtx = { want: want };
            let got = baseAssign.call(this, startName, type, trackId, dest, trainNo, opts);
            if (!got && want) {
                ServiceRules._aseatCtx = { want: false };
                got = baseAssign.call(this, startName, type, trackId, dest, trainNo, opts);
            }
            return got;
        } finally {
            ServiceRules._aseatCtx = null;
        }
    };
})();

/** 10秒ごと: 走り出した新快速 (始発・折り返し) をAシート付きにするかを決める */
function aseatUpdate(g) {
    const s = aseatState(g);
    for (const t of g.trains) {
        if (t.type !== "新快速" || !hasAseatUnit(t.vehicles)) { if (t.aSeatRun) t.aSeatRun = null; continue; }
        if (t.state === "finished" || t.state === "in_depot") continue;
        const key = (t.trainNo || "") + "|" + t.dest + "|" + t.dir;
        if (t._aseatKey === key) continue;
        t._aseatKey = key;
        t.aSeatRun = null;
        if (t.isKoseiRoute) continue;
        const i = aseatSlotFor(g, t.dir, t.startName, t.dest, ASEAT_CLAIM_WINDOW);
        if (i < 0) continue;                    // 設定でない列車: Aシート車は締め切り
        s.used[i] = true;
        s.total++;
        const unit = t.vehicles.find(v => v.aSeat);
        t.aSeatRun = { slot: i, unit: unit ? unit.id : "" };
        s.runs.push({ at: g.currentTime, trainNo: t.trainNo, dir: t.dir, from: t.startName, dest: t.dest, unit: t.aSeatRun.unit });
        if (g.ui && g.ui.addStaffLogToHistory) {
            g.ui.addStaffLogToHistory(`【Aシート】${t.trainNo} 新快速 ${t.dest}行き は Aシート (${ASEAT_CAR_NO}号車・${t.aSeatRun.unit}編成) を営業します。`, "運転", "駅");
        }
    }
}

// ------------------------------------------------------------------ 表示
(function () {
    /* 種別の表示 (js/36-special-events.js) にかぶせる。
       列車情報・列車一覧・行路表・編成検索は trainServiceLabel、発車標・駅の表は trainTypeLabel を使っている。 */
    const baseService = trainServiceLabel;
    trainServiceLabel = function (t) {
        let s = baseService(t);
        if (isAseatRun(t)) s = "A" + s + ` (Aシート ${ASEAT_CAR_NO}号車)`;
        if (t && t.tbDetour) s += " [迂回 米原経由]";
        return s;
    };
    const baseType = trainTypeLabel;
    trainTypeLabel = function (t) {
        const s = baseType(t);
        return isAseatRun(t) && s.indexOf("A") !== 0 ? "A" + s : s;
    };

    // 10秒ごとの見張り (OperationsManager の update のあとに回す)
    const baseUpd = OperationsManager.prototype.update;
    OperationsManager.prototype.update = function (ct) {
        baseUpd.call(this, ct);
        const g = this.game;
        if (ct < (g._aseatDetourNext || 0)) return;
        g._aseatDetourNext = ct + 10;
        tbDetourUpdate(g);
        aseatUpdate(g);
    };
})();
