/* ==================================================================
   工場検査 (吹田総合車両所 本所・網干総合車両所 本所) と、入場回送・出場試運転・所属所回送 (利用者の指摘 2026-12)
   ==================================================================
   ■ 実物 (JR西日本 近畿エリアの電車) の検査
     ・仕業検査 (数日ごと) と 交番検査 (90日ごと) は、それぞれの支所 (明石・宮原・京都 …) で行う。
     ・重い検査は「本所」の工場で行う。
         吹田総合車両所 本所 (旧 吹田工場) … 明石支所の 207系・321系、京都支所の 221系・223系
           出場すると 吹田〜向日町 (操) で本線の試運転をする
           (例: 207系H8・221系NC627/F01 の「吹田総合車両所本所出場試運転」)。
         網干総合車両所 本所 … 網干の 223系・225系、宮原支所の 223系・225系6000番台
           出場すると 山陽本線 (網干〜東加古川・はりま勝原) で試運転をする (例: 223系W22・MA11・MA20)。
     ・検査の周期
         従来の体系 (221系) … 重要部検査 4年以内 (または 60万km)、全般検査 8年以内
         新検査体系 (207系以降の電車。2018年4月から) … 機能保全 90日 (交番検査に相当)、
           距離保全 80万kmごと (台車・主電動機など走ると傷む所)、期間保全 120か月ごと (ゴム・パッキンなど年数で傷む所)
     ・流れ: 所属の支所 → 入場回送 (回9xxxM、昼の閑散時) → 工場で検査 (1〜2週間。運用から外れる)
             → 出場試運転 (試9xxxM) → 所属所回送 → 運用に戻る。
     ・人身事故のあとの車両 (前頭部・床下の詳細点検) や、走りに関わる車両故障の車両は、
       臨時に工場へ入れて直し (臨時入場)、直したら試運転をしてから戻す。

   ■ シミュレーターでの形
     1. 工場 (WORKS_DEFS) を2つ持ち、両方の線路図に枠を描く。押すと入場中の編成の一覧
        (検査の種類・入場の日時・出場の予定・状態・進み具合) を出す。
     2. 編成ごとに前回の検査からの日数・走行距離を起動のときに決め (それらしい値)、
        期限の近い編成から工場へ入れる。工場に居る編成は在庫 (fleet.pools) から外すので、運用には入らない。
        いつも数本 (WORKS_DEFS の target) が入場しているようにする。
     3. 動きはすべて仕業 (Spawner.workRuns。js/38b-night-work.js) で走らせる。線路の上を実際に走るので、
        瞬間移動はしない。入場回送 (所属の留置場 → 工場の駅) は昼の閑散時。検査が済むと、
        試運転 (工場の駅 → 折返し駅 → 工場の駅) と所属所回送 (工場の駅 → 所属の留置場) を1つの仕業で走らせる。
     4. 臨時入場: js/38b-night-work.js の修繕の手配 (重修繕は 吹田・網干 へ回送) に重ね、
        人身事故の車両も工場へ入れる。工場に着いた重修繕の編成はこちらで引き取り、直したら試運転・所属所回送。
     5. 記録の「臨時」の表に 入場・試運転・所属所回送 の種別を出す (js/38i-rinji.js)。
   ★これまでの「吹田出場試運転 (車両指定なし)」「網干出場試運転」(js/38b の WORK_PATTERNS) は、
     実際に検査を終えた編成で走らせるこちらに置き換えた (抽選の確率を 0 にする)。 */

const WORKS_DEFS = {
    "吹田": {
        key: "吹田", name: "吹田総合車両所 本所", short: "吹田工場", station: "吹田", near: "岸辺",
        groups: ["AKASHI", "KYOTO"], target: 3,
        test: { to: "向日町操", window: [10.0, 13.0], turn: 40 },
        // 入場回送を出す留置場 (所属の支所とその近く)
        from: { AKASHI: ["西明石", "尼崎", "宮原操", "高槻", "京都"], KYOTO: ["向日町操", "京都"] },
        home: { AKASHI: "西明石", KYOTO: "向日町操" }
    },
    "網干": {
        key: "網干", name: "網干総合車両所 本所", short: "網干工場", station: "網干",
        groups: ["ABOSHI", "MIYAHARA"], target: 3,
        test: { to: "東加古川", window: [13.5, 14.5], turn: 25 },
        from: { ABOSHI: ["野洲", "米原", "高槻", "宮原操", "西明石", "姫路", "京都"], MIYAHARA: ["宮原操", "野洲"] },
        home: { ABOSHI: "網干", MIYAHARA: "宮原操" }
    }
};
const WORKS_CONFIG = {
    enterWindow: [10.0, 14.0],     // 入場回送の発車 [時] (昼の閑散時)
    planHour: 5.0,                 // その日の入場を決める [時]
    homeGap: [100, 160],           // 試運転から帰って所属所回送を出すまで [分]
    peak: [[7.0, 9.5], [16.5, 19.5]],   // 回送を出さない時間帯 [時]
    afterPeak: 19.75,              // 夕方のラッシュに掛かったら、この時刻に出す
    // 検査の日数 [日]
    days: { "重要部検査": [6, 9], "全般検査": [10, 14], "距離保全": [6, 9], "期間保全": [10, 14] },
    kmPerDay: { old: 420, neu: 500 }
};
/* 検査の周期 [日]。新検査体系は 207系以降の電車 (221系は従来の体系) */
const WORKS_CYCLE = {
    old: { major: ["重要部検査", 1460], full: ["全般検査", 2920] },
    neu: { major: ["距離保全", 1600], full: ["期間保全", 3650] }    // 距離保全は 80万km ÷ 約500km/日
};
const WORKS_STATE_COLOR = {
    "入場待ち": "#90A4AE", "入場回送中": "#42A5F5", "検査中": "#FFB300", "修繕中": "#EF5350",
    "試運転待ち": "#AB47BC", "試運転中": "#EC407A", "出場待ち": "#26A69A", "所属所回送中": "#66BB6A", "出場": "#9E9E9E"
};

/* 決まった筋の吹田・網干の出場試運転 (車両指定なし) は、こちらに置き換える */
if (typeof WORK_PATTERNS !== "undefined") {
    WORK_PATTERNS.forEach(pt => { if (pt.id === "suita_out" || pt.id === "aboshi_out") pt.p = 0; });
}

/** その編成の検査の体系 (old = 重要部・全般検査 / neu = 新検査体系) */
function worksSystemOf(v) { return /221系/.test(v.type) ? "old" : "neu"; }
/** その編成を受け持つ工場 */
function worksKeyOf(v) {
    for (const k in WORKS_DEFS) if (WORKS_DEFS[k].groups.indexOf(v.group) >= 0) return k;
    return null;
}
/** 前回の検査の控え (起動のときに、それらしい値で決める) */
function worksInspOf(v) {
    if (v._insp) return v._insp;
    const sys = worksSystemOf(v), C = WORKS_CYCLE[sys];
    const sinceFull = Math.random() * C.full[1];
    const sinceMajor = Math.min(sinceFull, Math.random() * C.major[1]);
    v._insp = { sys: sys, sinceFull: sinceFull, sinceMajor: sinceMajor,
                lastKind: sinceMajor < sinceFull ? C.major[0] : C.full[0],
                sinceKoban: Math.random() * 90 };
    return v._insp;
}
/** 期限にどれだけ近いか (1 で期限) */
function worksDueOf(v) {
    const r = worksInspOf(v), C = WORKS_CYCLE[r.sys];
    return Math.max(r.sinceMajor / C.major[1], r.sinceFull / C.full[1]);
}
/** 次に受ける検査の種類 */
function worksKindFor(v) {
    const r = worksInspOf(v), C = WORKS_CYCLE[r.sys];
    // 期間 (全般) の期限が次の距離 (重要部) の期限より先に来るなら、まとめて期間保全・全般検査
    return (C.full[1] - r.sinceFull) <= (C.major[1] - r.sinceMajor) + 200 ? C.full[0] : C.major[0];
}
/** 時刻 [秒] → 「本日 10:30」「昨日 9:05」「3日後 14:00」 */
function worksWhen(t, now) {
    if (t === null || t === undefined || !isFinite(t)) return "—";
    const d = Math.floor(t / 86400) - Math.floor(now / 86400);
    const day = d === 0 ? "本日" : d === -1 ? "昨日" : d === 1 ? "明日" : d < 0 ? (-d) + "日前" : d + "日後";
    return day + " " + stabledClock((t / 3600) % 24);
}
/** ラッシュに掛かる時刻なら、ずらす */
function worksAvoidPeak(t) {
    const h = (t / 3600) % 24, day0 = t - h * 3600;
    for (const [a, b] of WORKS_CONFIG.peak) {
        if (h >= a && h < b) return a < 12 ? day0 + 9.75 * 3600 : day0 + WORKS_CONFIG.afterPeak * 3600;
    }
    return t;
}
function worksRand(a, b) { return a + Math.random() * (b - a); }
function worksIds(vs) { return (vs || []).map(v => v.fullId || v.id).join("+"); }

/** 出発の線路 (留置場からは構内の出口、駅からは外側線) */
function worksTrackOf(from, dir, dest) {
    if (DEPOTS[from]) return depotTrackId(from, dir, "臨時", dest);
    return null;      // spawnWorkLeg の既定 (Up_Out / Down_Out)
}
function worksLeg(from, to, no, wk) {
    const dir = routeDirection(from, to);
    if (!dir) return null;
    const L = { from: from, dest: to, dir: dir, no: no, wk: wk };
    const tr = worksTrackOf(from, dir, to);
    if (tr) L.track = tr;
    return L;
}

/* ------------------------------------------------------------------ 本体 */
class WorksManager {
    constructor(game) {
        this.game = game;
        this.entries = [];       // 入場中 (と出場したばかり) の編成
        this.inited = false;
        this.next = 0;
        this.planDay = {};       // 工場ごとに入場を決めた日
        this.stats = { enter: 0, enterRun: 0, enterArrive: 0, inspDone: 0, testDep: 0, testDone: 0,
                       homeDep: 0, homeDone: 0, out: 0, incident: 0, cancel: 0 };
        this.log = [];           // 検証用の控え
    }

    /** いま工場に関わっている編成 (出場したものを除く) */
    active(key) { return this.entries.filter(e => e.state !== "出場" && (!key || e.works === key)); }
    /** その編成が工場に関わっているか */
    holds(v) { return this.entries.some(e => e.state !== "出場" && e.vehicles.indexOf(v) >= 0); }

    note(kind, e, text) {
        this.log.push({ t: this.game.currentTime, kind: kind, works: e && e.works, ids: e && worksIds(e.vehicles), text: text });
        if (this.log.length > 400) this.log.shift();
    }
    banner(text) { if (this.game.ui && this.game.ui.updateBanner) this.game.ui.updateBanner(text, "banner-blue"); }

    /** 在庫から外す */
    takeFromPools(v) {
        const pools = this.game.fleet.pools;
        for (const k in pools) {
            const i = pools[k].indexOf(v);
            if (i >= 0) { pools[k].splice(i, 1); return k; }
        }
        return null;
    }

    /** 入れられる編成か */
    eligible(v, key) {
        if (!v || v.repair || v._workSrc || v.workStock || v.isExpress || v.isFreight || v.expressKey || v.freightKey) return false;
        if (WORKS_DEFS[key].groups.indexOf(v.group) < 0) return false;
        return !this.holds(v);
    }
    /** 期限の近い編成を、指定の留置場の在庫から選ぶ (留置場に余裕のあるときだけ) */
    pickCandidate(key, bases) {
        const pools = this.game.fleet.pools;
        let best = null;
        for (const b of bases) {
            const pool = pools[b] || [];
            for (const v of pool) {
                if (!this.eligible(v, key)) continue;
                if (pool.filter(x => x.group === v.group).length <= 3) continue;
                const d = worksDueOf(v);
                if (!best || d > best.d) best = { v: v, at: b, d: d };
            }
        }
        return best;
    }

    newEntry(key, vs, kind, from, extra) {
        const e = Object.assign({ id: "wk" + (this.entries.length + 1) + "_" + Math.floor(this.game.currentTime),
                                  works: key, vehicles: vs, kind: kind, from: from, group: vs[0].group,
                                  state: "入場待ち", planAt: null, enterAt: null, inspStart: null, until: null,
                                  testAt: null, outAt: null, run: null, outRun: null, nos: {} }, extra || {});
        vs.forEach(v => { v._wkEntry = e; });
        // 前回の検査からの年数・走行距離 (一覧に出す)
        const r = worksInspOf(vs[0]);
        const C = WORKS_CYCLE[r.sys];
        const since = kind === C.full[0] ? r.sinceFull : r.sinceMajor;
        if (!e.repair) e.prev = `前回の${kind === C.full[0] ? C.full[0] : "検査"}から 約${(since / 365).toFixed(1)}年・約${Math.round(since * WORKS_CONFIG.kmPerDay[r.sys] / 10000)}万km`;
        this.entries.push(e);
        return e;
    }
    /** 検査を始める */
    startInspection(e, now, startedAt) {
        const span = e.repairUntil ? null : (WORKS_CONFIG.days[e.kind] || [6, 9]);
        e.state = e.repair ? "修繕中" : "検査中";
        e.enterAt = e.enterAt || startedAt || now;
        e.inspStart = startedAt || now;
        e.until = e.repairUntil || (e.inspStart + worksRand(span[0], span[1]) * 86400);
    }

    /* -------------------------------------------------------------- 起動のとき */
    init(ct) {
        this.inited = true;
        const fleet = this.game.fleet;
        (fleet.all || []).forEach(v => worksInspOf(v));
        for (const key in WORKS_DEFS) {
            const W = WORKS_DEFS[key];
            // いま入場している編成 (target - 1 本)。1本は今日・明日に試運転、1本は1日以内に検査が済む
            const n = Math.max(1, W.target - 1);
            const used = new Set();
            for (let i = 0; i < n; i++) {
                const cands = (fleet.all || []).filter(v => this.eligible(v, key) && !used.has(v) &&
                    W.groups.indexOf(v.group) >= 0 && fleetIndexOf(v.at || "") !== null &&
                    (fleet.pools[v.at] || []).filter(x => x.group === v.group).length > 3 &&
                    (fleet.pools[v.at] || []).indexOf(v) >= 0);
                if (!cands.length) break;
                // 2本目以降は所属の違う編成も混ぜる
                const grp = W.groups[i % W.groups.length];
                const pool = cands.filter(v => v.group === grp).length ? cands.filter(v => v.group === grp) : cands;
                pool.sort((a, b) => worksDueOf(b) - worksDueOf(a));
                const v = pool[Math.floor(Math.random() * Math.min(6, pool.length))];
                used.add(v);
                this.takeFromPools(v);
                const kind = worksKindFor(v);
                const e = this.newEntry(key, [v], kind, W.home[v.group] || v.at);
                const span = WORKS_CONFIG.days[kind];
                const total = worksRand(span[0], span[1]) * 86400;
                let left;
                if (i === 0) left = -1;                                   // もう検査は済んでいる (試運転待ち)
                else if (i === 1) left = worksRand(0.25, 0.8) * 86400;    // 今日のうちに済む
                else left = worksRand(1.5, total / 86400) * 86400;
                e.inspStart = ct + left - total;
                e.enterAt = e.inspStart;
                e.until = ct + left;
                e.state = "検査中";
                if (left < 0) this.finishInspection(e, ct, true);
                this.stats.enter++;
                this.note("boot", e, `${W.short}に入場中 (${kind})`);
            }
        }
    }

    /* -------------------------------------------------------------- 入場の計画 */
    planEntry(key, ct, at) {
        const W = WORKS_DEFS[key];
        const bases = [];
        W.groups.forEach(g => (W.from[g] || []).forEach(b => { if (bases.indexOf(b) < 0) bases.push(b); }));
        const c = this.pickCandidate(key, bases.sort(() => Math.random() - 0.5));
        if (!c) return null;
        const v = c.v;
        const kind = worksKindFor(v);
        const sp = this.game.spawner;
        const dir = routeDirection(c.at, W.station);
        if (!dir) return null;
        const no = sp.allocTrainNo("回", 9, [4, 6], "M", dir === -1 ? 1 : 0);
        const L = worksLeg(c.at, W.station, no, "enter");
        if (!L) return null;
        this.takeFromPools(v);
        const e = this.newEntry(key, [v], kind, c.at, { planAt: at });
        L.purpose = `入場回送 … ${W.name}で${kind} (${worksIds([v])}・${v.type})`;
        const run = this.pushRun(e, [L], [at], `${W.short} 入場回送 (${worksIds([v])} ${kind})`);
        e.run = run; e.nos.enter = no;
        this.stats.enter++;
        this.note("plan", e, `${no} ${c.at}→${W.station} ${stabledClock((at / 3600) % 24)} (${kind})`);
        this.banner(`【工場】${worksIds([v])} (${v.type}) は${W.name}で${kind}を受けます。` +
                    `${no} (回送) で ${c.at} ${stabledClock((at / 3600) % 24)}発 → ${W.station} に入場します。`);
        return e;
    }

    /** 仕業として足す (js/38b-night-work.js の workRuns) */
    pushRun(e, legs, times, name) {
        const sp = this.game.spawner;
        const pt = { id: "works", name: name, stock: "works", legs: legs, wkSet: e.vehicles.slice() };
        const run = { pt: pt, times: times, idx: 0, state: "wait", vehicles: null, at: legs[0].from, train: null, wk: e };
        sp.workRuns = sp.workRuns || [];
        sp.workRuns.push(run);
        return run;
    }

    /* -------------------------------------------------------------- 検査が済んだ → 試運転・所属所回送 */
    finishInspection(e, ct, silent) {
        const W = WORKS_DEFS[e.works];
        e.state = "試運転待ち";
        e.inspDone = ct;
        if (!silent) this.stats.inspDone++;
        // その編成の検査の控えを新しくする
        e.vehicles.forEach(v => {
            const r = worksInspOf(v);
            if (e.kind === WORKS_CYCLE[r.sys].full[0]) { r.sinceFull = 0; r.sinceMajor = 0; }
            else if (e.kind === WORKS_CYCLE[r.sys].major[0]) r.sinceMajor = 0;
            if (!e.repair) r.lastKind = e.kind;
            r.sinceKoban = 0;
        });
        this.scheduleTest(e, ct);
        if (!silent) this.banner(`【工場】${worksIds(e.vehicles)} は${W.name}で${e.repair ? "修繕" : e.kind}を終えました。` +
            `${worksWhen(e.testAt, ct)}発の ${e.nos.test1} で出場試運転をします。`);
    }
    scheduleTest(e, ct) {
        const W = WORKS_DEFS[e.works], T = W.test, sp = this.game.spawner;
        const day = Math.floor(ct / 86400);
        let at = day * 86400 + worksRand(T.window[0], T.window[1]) * 3600;
        if (at < ct + 1200) at += 86400;                      // 今日の枠を過ぎていれば明日
        at = Math.floor(at / 60) * 60;
        const d1 = routeDirection(W.station, T.to), d2 = routeDirection(T.to, W.station);
        const n1 = sp.allocTrainNo("試", 9, [3, 2], "M", d1 === -1 ? 1 : 0);
        const n2 = sp.allocTrainNo("試", 9, [3, 2], "M", d2 === -1 ? 1 : 0);
        const L1 = worksLeg(W.station, T.to, n1, "test");
        const L2 = worksLeg(T.to, W.station, n2, "test");
        const ids = worksIds(e.vehicles);
        const what = e.repair ? "臨時入場の修繕" : e.kind;
        L1.purpose = `出場試運転 … ${W.name}での${what}の確認 (${ids}・${W.station}→${T.to})`;
        L2.purpose = `出場試運転 … ${T.to}で折り返して${W.station}へ (${ids})`;
        const legs = [L1, L2];
        const t2 = at + rinjiRunSec(W.station, T.to) + T.turn * 60;
        const times = [at, t2];
        const home = W.home[e.group];
        e.home = home;
        if (home && home !== W.station) {
            const d3 = routeDirection(W.station, home);
            const n3 = d3 ? sp.allocTrainNo("回", 9, [4, 6], "M", d3 === -1 ? 1 : 0) : null;
            const L3 = n3 ? worksLeg(W.station, home, n3, "home") : null;
            if (L3) {
                L3.purpose = `所属所回送 … ${W.name}を出場し、所属の${home}へ (${ids})`;
                legs.push(L3);
                times.push(worksAvoidPeak(t2 + rinjiRunSec(T.to, W.station) + worksRand(WORKS_CONFIG.homeGap[0], WORKS_CONFIG.homeGap[1]) * 60));
                e.nos.home = n3;
            }
        }
        e.testAt = at;
        e.nos.test1 = n1; e.nos.test2 = n2;
        e.outRun = this.pushRun(e, legs, times, `${W.short} 出場試運転 (${ids} ${what})`);
    }

    /* -------------------------------------------------------------- 仕業の始め・終わり */
    onDepart(run) {
        const e = run.wk, L = run.pt.legs[run.idx];
        if (!e) return;
        if (L.wk === "enter") { e.state = "入場回送中"; this.stats.enterRun++; }
        else if (L.wk === "test") { e.state = "試運転中"; if (run.idx === 0) this.stats.testDep++; }
        else if (L.wk === "home") { e.state = "所属所回送中"; this.stats.homeDep++; }
        this.note("dep", e, `${L.no} ${L.from}→${L.dest}`);
    }
    onArrive(run, L) {
        const e = run.wk;
        if (!e) return;
        const next = run.pt.legs[run.idx + 1];
        if (L.wk === "test" && L.dest === WORKS_DEFS[e.works].station) {
            this.stats.testDone++;
            e.testDoneAt = this.game.currentTime;
            if (next) e.state = "出場待ち";
        }
        this.note("arr", e, `${L.no} →${L.dest}`);
    }
    /** 仕業が編成を返す (最後の区間が着いた・取りやめた)。js/38b の giveBackWorkSet から */
    giveBack(vs, at) {
        const e = vs[0] && vs[0]._wkEntry;
        const now = this.game.currentTime;
        const W = e && WORKS_DEFS[e.works];
        vs.forEach(v => { v._workSrc = null; });
        if (!e || !W) { this.game.fleet.release(at, vs.slice()); return; }
        const run = e.state === "入場回送中" || e.state === "入場待ち" ? e.run : e.outRun;
        const lastLeg = run && run.pt.legs[run.pt.legs.length - 1];
        const finished = run && run.idx >= run.pt.legs.length;
        if (e.state === "入場回送中" || e.state === "入場待ち") {
            if (at === W.station && finished) {
                this.stats.enterArrive++;
                this.startInspection(e, now);
                this.note("enter", e, `${W.short}に入場 (${e.kind})`);
                this.banner(`【工場】${worksIds(vs)} は${W.name}に入場し、${e.kind}に入りました (出場の予定 ${worksWhen(e.until, now)})。`);
            } else {
                this.cancel(e, at, "入場回送を取りやめ");
            }
            return;
        }
        // 出場試運転・所属所回送
        if (finished && lastLeg && at === lastLeg.dest) {
            if (lastLeg.wk === "home") this.stats.homeDone++;
            this.release(e, at);
            return;
        }
        if (at === W.station && run && run.idx === 0) {
            // 試運転を出せなかった。工場で待って明日に出し直す
            e.state = "試運転待ち";
            e.vehicles.forEach(v => { v._workSrc = null; });
            this.scheduleTest(e, now + 3600);
            this.note("retest", e, "試運転を出し直す");
            return;
        }
        // 途中で取りやめた (その場で運用に戻す)
        this.release(e, at);
    }
    release(e, at) {
        e.state = "出場";
        e.outAt = this.game.currentTime;
        e.vehicles.forEach(v => { v._wkEntry = null; });
        this.stats.out++;
        this.game.fleet.release(at, e.vehicles.slice());
        this.note("out", e, `${at}で運用に戻る`);
        this.banner(`【工場】${worksIds(e.vehicles)} は${WORKS_DEFS[e.works].name}を出場し、${at}で運用に戻りました。`);
    }
    cancel(e, at, why) {
        e.state = "出場";
        e.cancelled = true;
        e.vehicles.forEach(v => { v._wkEntry = null; v._workSrc = null; });
        this.stats.cancel++;
        this.game.fleet.release(at, e.vehicles.slice());
        this.note("cancel", e, why);
    }

    /* -------------------------------------------------------------- 臨時入場 (修繕) */
    /** 工場に着いた重修繕の編成を引き取る (js/38b の修繕の置き場から) */
    adoptRepairs(ct) {
        const fleet = this.game.fleet;
        const yard = fleet.repairYard;
        if (!yard || !yard.length) return;
        const groups = {};
        yard.forEach(v => { if (v.repair) (groups[v.repair.key] = groups[v.repair.key] || []).push(v); });
        for (const k in groups) {
            const vs = groups[k], r = vs[0].repair;
            if (r.level !== "major") continue;
            const key = Object.keys(WORKS_DEFS).find(x => WORKS_DEFS[x].station === r.at);
            if (!key || ["arrived", "repair", "wait"].indexOf(r.state) < 0) continue;
            if (!vs.every(v => WORKS_DEFS[key].groups.indexOf(v.group) >= 0)) continue;
            const hr = REPAIR_HOURS.major;
            const until = r.state === "repair" ? r.until : ct + worksRand(hr[0], hr[1]) * 3600;
            vs.forEach(v => { yard.splice(yard.indexOf(v), 1); v.repair = null; });
            const jinshin = /人身/.test(r.cause || "");
            const kind = jinshin ? "臨時入場 (人身事故後の詳細点検)" : "臨時入場 (車両故障の修繕)";
            const e = this.newEntry(key, vs, kind, r.from || null, { repair: true, cause: r.cause, repairUntil: until,
                                                                    enterAt: r.since || ct });
            this.startInspection(e, ct);
            this.stats.incident++;
            this.note("incident", e, `${r.cause} → ${WORKS_DEFS[key].short}に臨時入場`);
            this.banner(`【工場】${worksIds(vs)} は${r.cause}のため${WORKS_DEFS[key].name}に臨時入場しました ` +
                        `(${jinshin ? "前頭部・床下機器の詳細点検" : "故障箇所の修繕"}。出場の予定 ${worksWhen(until, ct)})。`);
        }
    }

    /* -------------------------------------------------------------- 毎分 */
    tick(ct) {
        if (ct < this.next) return;
        this.next = ct + 60;
        if (!this.inited) { this.init(ct); worksInstallTidDraw(); }
        // 増備した編成にも検査の控えを付ける
        const all = this.game.fleet.all || [];
        if (all.length !== this.nAll) { this.nAll = all.length; all.forEach(v => worksInspOf(v)); }
        const day = Math.floor(ct / 86400), h = (ct / 3600) % 24;
        this.adoptRepairs(ct);
        for (const e of this.entries) {
            if ((e.state === "検査中" || e.state === "修繕中") && ct >= e.until) this.finishInspection(e, ct);
            // 入場回送が一度も出ないまま取りやめになった
            if (e.state === "入場待ち" && e.run && e.run.state === "done" && !e.run.vehicles) {
                this.cancel(e, e.from, "入場回送を出せなかった");
            }
        }
        // 出場して1日たったものは一覧から外す
        this.entries = this.entries.filter(e => e.state !== "出場" || ct - e.outAt < 86400);
        // その日の入場を決める (足りない工場に1日1本)
        if (h >= WORKS_CONFIG.planHour) {
            for (const key in WORKS_DEFS) {
                if (this.planDay[key] === day) continue;
                this.planDay[key] = day;
                if (this.active(key).length >= WORKS_DEFS[key].target) continue;
                const win = WORKS_CONFIG.enterWindow;
                let at = day * 86400 + worksRand(win[0], win[1]) * 3600;
                if (at < ct + 1800) at += 86400;
                this.planEntry(key, ct, Math.floor(at / 60) * 60);
            }
        }
    }

    /* -------------------------------------------------------------- 表示用の行 */
    rows(key) {
        const now = this.game.currentTime;
        const out = [];
        const R = (e) => {
            const v = e.vehicles[0] || {};
            const span = (e.until && e.inspStart) ? e.until - e.inspStart : 0;
            const prog = (e.state === "検査中" || e.state === "修繕中") && span > 0
                ? Math.max(0, Math.min(99, Math.floor((now - e.inspStart) / span * 100))) : (e.inspDone ? 100 : 0);
            let next = "";
            if (e.state === "入場待ち") next = `${e.nos.enter || ""} ${e.from}発 ${worksWhen(e.planAt, now)}`;
            else if (e.state === "入場回送中") next = `${e.nos.enter || ""} で${WORKS_DEFS[e.works].station}へ`;
            else if (e.state === "試運転待ち" || e.state === "試運転中") next = `${e.nos.test1 || ""}/${e.nos.test2 || ""} ${WORKS_DEFS[e.works].station}〜${WORKS_DEFS[e.works].test.to} ${worksWhen(e.testAt, now)}`;
            else if (e.state === "出場待ち" || e.state === "所属所回送中") next = e.nos.home ? `${e.nos.home} で${e.home}へ` : "";
            else if (e.state === "出場") next = e.cancelled ? "取りやめ" : `出場 ${worksWhen(e.outAt, now)}`;
            return { works: e.works, ids: worksIds(e.vehicles), type: v.type || "", cars: e.vehicles.reduce((s, x) => s + (x.cars || 0), 0),
                     group: e.group, code: v.code || "", kind: e.kind, state: e.state, enterAt: e.enterAt, until: e.until,
                     prog: prog, next: next, repair: !!e.repair, cause: e.cause || "",
                     last: e.prev || "" };
        };
        this.entries.filter(e => !key || e.works === key).forEach(e => out.push(R(e)));
        // 修繕のために工場へ向かっている編成 (js/38b の修繕の回送)
        const fleet = this.game.fleet;
        const moving = {};
        this.game.trains.forEach(t => {
            if (t.state === "finished") return;
            (t.vehicles || []).forEach(v => {
                const r = v.repair;
                if (!r || r.level !== "major" || r.state !== "transfer") return;
                const k2 = Object.keys(WORKS_DEFS).find(x => WORKS_DEFS[x].station === r.to);
                if (!k2 || (key && k2 !== key) || moving[r.key]) return;
                moving[r.key] = true;
                out.push({ works: k2, ids: worksIds(t.vehicles), type: v.type, cars: t.vehicles.reduce((s, x) => s + (x.cars || 0), 0),
                           group: v.group, code: v.code || "", kind: /人身/.test(r.cause) ? "臨時入場 (人身事故後の詳細点検)" : "臨時入場 (車両故障の修繕)",
                           state: "入場回送中", enterAt: null, until: null, prog: 0, next: `${t.trainNo} で${r.to}へ`, repair: true, cause: r.cause, last: "" });
            });
        });
        (fleet.repairYard || []).forEach(v => {
            const r = v.repair;
            if (!r || r.level !== "major" || r.state !== "wait" || moving[r.key]) return;
            const k2 = REPAIR_MAJOR_SHOP[v.group];
            if (!k2 || !WORKS_DEFS[k2] || (key && k2 !== key)) return;
            moving[r.key] = true;
            out.push({ works: k2, ids: worksIds([v]), type: v.type, cars: v.cars, group: v.group, code: v.code || "",
                       kind: /人身/.test(r.cause) ? "臨時入場 (人身事故後の詳細点検)" : "臨時入場 (車両故障の修繕)",
                       state: "入場待ち", enterAt: null, until: null, prog: 0, next: `${r.at}で回送の手配待ち`, repair: true, cause: r.cause, last: "" });
        });
        const order = ["修繕中", "検査中", "試運転中", "試運転待ち", "出場待ち", "所属所回送中", "入場回送中", "入場待ち", "出場"];
        out.sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state));
        return out;
    }
}

/** 工場の一覧の行 (従側の画面は本体の写しを使う) */
function worksRowsOf(g, key) {
    if (g.bus && !g.bus.isHost) {
        const all = (g.records && g.records.worksSnap) || [];
        return key ? all.filter(r => r.works === key) : all;
    }
    return g.works ? g.works.rows(key) : [];
}

/* ------------------------------------------------------------------ 既存の仕組みに重ねる */
(function () {
    // 毎分の見回り (修繕の手配の直前に、工場に着いた重修繕の編成を引き取る)
    const baseRepairs = OperationsManager.prototype.checkRepairs;
    OperationsManager.prototype.checkRepairs = function (ct) {
        const g = this.game;
        if (!globalThis.__NO_WORKS && g.fleet && g.spawner) {
            if (!g.works) g.works = new WorksManager(g);
            g.works.tick(ct);
        }
        return baseRepairs.call(this, ct);
    };
    // 人身事故の車両は工場で詳細点検 (重修繕にして 吹田・網干 へ送る)
    const baseMark = OperationsManager.prototype.markForRepair;
    OperationsManager.prototype.markForRepair = function (t, type) {
        const vs = (t && t.vehicles) ? t.vehicles.slice() : [];
        const out = baseMark.call(this, t, type);
        const jinshin = type && (type.family === "jinshin" || /人身/.test((type.name || "") + (type.cause || "")));
        vs.forEach(v => {
            if (!v.repair) return;
            v.repair.from = t.startName || null;
            if (jinshin) { v.repair.level = "major"; v.repair.runnable = true; v.repair.cause = type.name; }
        });
        if (jinshin && vs.some(v => v.repair)) {
            const k = REPAIR_MAJOR_SHOP[vs[0].group];
            this.game.ui.updateBanner(`【工場】${worksIds(vs)} は人身事故のため、${WORKS_DEFS[k] ? WORKS_DEFS[k].name : k}へ臨時入場させて` +
                                      `前頭部・床下機器を詳しく点検します。`, "banner-blue");
        }
        return out;
    };
    // 仕業の編成: 工場の編成はその編成を使う
    const baseTake = Spawner.prototype.takeWorkSet;
    Spawner.prototype.takeWorkSet = function (pt, L) {
        if (pt.stock === "works") {
            const vs = (pt.wkSet || []).slice();
            vs.forEach(v => { v._workSrc = "works"; });
            return vs.length ? vs : null;
        }
        return baseTake.call(this, pt, L);
    };
    const baseGive = Spawner.prototype.giveBackWorkSet;
    Spawner.prototype.giveBackWorkSet = function (vs, at) {
        const mine = (vs || []).filter(v => v._workSrc === "works");
        const rest = (vs || []).filter(v => v._workSrc !== "works");
        if (rest.length) baseGive.call(this, rest, at);
        if (mine.length && this.game.works) this.game.works.giveBack(mine, at);
    };
    const baseLeg = Spawner.prototype.spawnWorkLeg;
    Spawner.prototype.spawnWorkLeg = function (run) {
        const ok = baseLeg.call(this, run);
        if (ok && run.wk && this.game.works) {
            if (run.train) run.train.worksRun = run.pt.legs[run.idx].wk;
            this.game.works.onDepart(run);
        }
        return ok;
    };
    const baseArrive = Spawner.prototype.workRunArrive;
    Spawner.prototype.workRunArrive = function (t) {
        const run = t.workRun;
        const L = run && run.train === t ? run.pt.legs[run.idx] : null;
        const out = baseArrive.call(this, t);
        if (L && run.wk && this.game.works) this.game.works.onArrive(run, L);
        return out;
    };
})();

/* 記録の「臨時」の表 (js/38i-rinji.js) に 入場・試運転・所属所回送 を出す */
if (typeof RINJI_KINDS !== "undefined") {
    RINJI_KINDS.nyujo   = { label: "入場",       bg: "#0D47A1", fg: "#fff", title: "入場回送 (工場で検査を受けるため所属の車両所から工場へ)" };
    RINJI_KINDS.shozoku = { label: "所属所回送", bg: "#00695C", fg: "#fff", title: "所属所回送 (工場を出場して所属の車両所へ戻る)" };
    RINJI_STOCK.works = "工場へ入出場する編成";
    const baseKind = rinjiKindOfLeg, basePurpose = rinjiPurposeOfLeg;
    rinjiKindOfLeg = function (run, L) {
        if (run && run.wk && L) return L.wk === "enter" ? "nyujo" : L.wk === "home" ? "shozoku" : "test";
        return baseKind(run, L);
    };
    rinjiPurposeOfLeg = function (run, L, i, now) {
        if (run && run.wk && L && L.purpose) return L.purpose;
        return basePurpose(run, L, i, now);
    };
}
/* 従側の画面へ、工場の一覧を記録の写しに載せて送る */
(function () {
    if (typeof OpsRecords !== "function") return;
    const baseSnap = OpsRecords.prototype.snapshot;
    OpsRecords.prototype.snapshot = function () {
        const s = baseSnap.call(this);
        try { s.works = this.game.works ? this.game.works.rows() : []; } catch (e) { s.works = []; }
        return s;
    };
    const baseLoad = OpsRecords.prototype.load;
    OpsRecords.prototype.load = function (snap) {
        baseLoad.call(this, snap);
        if (snap && snap.works) this.worksSnap = snap.works;
    };
})();

/* ------------------------------------------------------------------ 一覧 (枠を押したとき) */
function showWorksModal(key) {
    const W = WORKS_DEFS[key];
    const title = document.getElementById("depot-modal-title");
    const content = document.getElementById("depot-modal-content");
    if (!W || !title || !content) return;
    const g = (typeof game !== "undefined") ? game : null;
    const rows = g ? worksRowsOf(g, key) : [];
    const now = g ? g.currentTime : 0;
    const esc = escapeLogHtml;
    title.innerHTML = `${esc(W.name)} <span class="depot-sub">工場検査・入出場の状況</span>`;
    const groupsTxt = W.groups.map(x => ({ AKASHI: "明石支所 207系・321系", KYOTO: "京都支所 221系・223系",
        ABOSHI: "網干 223系・225系", MIYAHARA: "宮原支所 223系・225系6000番台" }[x] || x)).join(" / ");
    let html = `<p class="dt-none" style="text-align:left">受け持ち: ${esc(groupsTxt)}。出場試運転は ${esc(W.station)}〜${esc(W.test.to)}。` +
        ` 重要部検査 4年・全般検査 8年 (221系)、距離保全 80万km・期間保全 120か月 (207系以降の新検査体系)。</p>`;
    if (!rows.length) html += '<p class="dt-none">いま入場している編成はありません。</p>';
    else {
        html += '<table class="depot-table"><thead><tr><th>編成</th><th>形式・両数</th><th>検査</th><th>入場</th><th>出場の予定</th><th>状態</th><th>次の動き</th><th>前回</th></tr></thead><tbody>';
        rows.forEach(r => {
            const col = WORKS_STATE_COLOR[r.state] || "#999";
            const prog = (r.state === "検査中" || r.state === "修繕中") ? ` ${r.prog}%` : "";
            html += `<tr><td class="dt-no">${esc(r.ids)}</td><td>${esc(r.type)} ${r.cars}両</td>` +
                `<td>${esc(r.kind)}${r.cause ? "<br><small>" + esc(r.cause) + "</small>" : ""}</td>` +
                `<td>${esc(worksWhen(r.enterAt, now))}</td><td>${esc(worksWhen(r.until, now))}</td>` +
                `<td><span class="dt-badge" style="background:${col}">${esc(r.state)}${prog}</span></td>` +
                `<td class="dt-state">${esc(r.next || "")}</td><td class="dt-state"><small>${esc(r.last || "")}</small></td></tr>`;
        });
        html += "</tbody></table>";
    }
    content.innerHTML = html;
    const m = document.getElementById("depot-modal");
    if (m) m.style.display = "flex";
}
/* 留置場の枠と同じ当たり判定を使う (名前が "工場:" で始まるものは工場の一覧) */
if (typeof showDepotModal === "function") {
    const baseShowDepot = showDepotModal;
    showDepotModal = function (name) {
        if (typeof name === "string" && name.indexOf("工場:") === 0) return showWorksModal(name.slice(3));
        return baseShowDepot(name);
    };
}

/* ------------------------------------------------------------------ 線路図に描く */
const WORKS_ROWS_MAX = 5;
/** 枠の中の1行の文字 */
function worksRowText(r) {
    const kind = r.repair ? "臨時入場" : r.kind;
    const prog = (r.state === "検査中" || r.state === "修繕中") ? ` ${r.prog}%` : "";
    return `${r.code}${r.ids} ${kind} ${r.state}${prog}`;
}
/** 枠を描く (2つの画面で共通。x は枠の中心、y は枠の上端) */
function worksDrawBox(ctx, key, x, y, pal) {
    const W = WORKS_DEFS[key];
    const g = (typeof game !== "undefined") ? game : null;
    const rows = g ? worksRowsOf(g, key).filter(r => r.state !== "出場") : [];
    const w = 236, head = 30, rh = 15;
    const shown = rows.slice(0, WORKS_ROWS_MAX);
    const h = head + Math.max(1, shown.length) * rh + (rows.length > shown.length ? rh : 0) + 6;
    ctx.fillStyle = pal.bg; ctx.fillRect(x - w / 2, y, w, h);
    ctx.strokeStyle = pal.border; ctx.lineWidth = 1.5; ctx.strokeRect(x - w / 2 + 0.5, y + 0.5, w - 1, h - 1);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = pal.title; ctx.font = "bold 11px 'Meiryo UI', sans-serif";
    ctx.fillText("【工場】" + W.name, x, y + 10);
    ctx.fillStyle = pal.sub; ctx.font = "10px 'Meiryo UI', sans-serif";
    ctx.fillText(`入場 ${rows.length}編成 (タップで詳細)`, x, y + 23);
    ctx.textAlign = "left"; ctx.font = "10px 'Meiryo UI', sans-serif";
    if (!shown.length) { ctx.fillStyle = pal.sub; ctx.fillText("入場中の編成なし", x - w / 2 + 8, y + head + rh / 2); }
    shown.forEach((r, i) => {
        const ry = y + head + i * rh;
        ctx.fillStyle = WORKS_STATE_COLOR[r.state] || "#999";
        ctx.fillRect(x - w / 2 + 5, ry + 3, 6, rh - 5);
        ctx.fillStyle = pal.text;
        ctx.fillText(worksRowText(r), x - w / 2 + 15, ry + rh / 2 + 1);
    });
    if (rows.length > shown.length) { ctx.fillStyle = pal.sub; ctx.fillText(`ほか ${rows.length - shown.length}編成`, x - w / 2 + 15, y + head + shown.length * rh + rh / 2); }
    return { x: x - w / 2, y: y, w: w, h: h };
}

/* 旅客向けの線路図 (js/17-renderer.js)。上り外側線の上の空いた帯に描く */
function worksClassicPos(key) {
    const W = WORKS_DEFS[key];
    const i0 = STATION_MAP[W.station];
    if (i0 === undefined) return null;
    const i1 = W.near && STATION_MAP[W.near] !== undefined ? STATION_MAP[W.near] : i0 + 1;
    const x = 100 + ((i0 + i1) / 2 * UNITS_PER_STATION) * BLOCK_WIDTH;
    return { x: x, y: 8 };
}
if (typeof Renderer === "function") {
    const baseHit = Renderer.prototype.buildHitboxes;
    Renderer.prototype.buildHitboxes = function () {
        baseHit.call(this);
        for (const key in WORKS_DEFS) {
            const p = worksClassicPos(key);
            if (p) this.depotHitboxes.push({ name: "工場:" + key, x: p.x - 118, y: p.y, w: 236, h: 130 });
        }
    };
    const baseDraw = Renderer.prototype.drawDepots;
    Renderer.prototype.drawDepots = function (ctx, viewMin, viewMax) {
        baseDraw.call(this, ctx, viewMin, viewMax);
        for (const key in WORKS_DEFS) {
            const p = worksClassicPos(key);
            if (!p || p.x < viewMin - 200 || p.x > viewMax + 200) continue;
            worksDrawBox(ctx, key, p.x, p.y, { bg: "rgba(20,30,60,0.88)", border: "#FFB300", title: "#FFE082", sub: "#88ccff", text: "#ffffff" });
        }
    };
}
/* Super-TID (js/41-tid-render.js)。上り外側線の下 (留置場の札のさらに下) に描く */
/* js/41-tid-render.js はこのファイルより後に読み込むので、最初の見回り (tick) のときに重ねる */
function worksInstallTidDraw() {
    if (typeof TidRenderer !== "function" || TidRenderer.prototype._worksDraw) return;
    TidRenderer.prototype._worksDraw = true;
    const baseDraw = TidRenderer.prototype.drawDepots;
    TidRenderer.prototype.drawDepots = function (ctx, xMin, xMax) {
        baseDraw.call(this, ctx, xMin, xMax);
        const yRef = this.trackY["Up_Out"];
        if (yRef === undefined) return;
        for (const key in WORKS_DEFS) {
            const W = WORKS_DEFS[key];
            const i0 = STATION_MAP[W.station];
            if (i0 === undefined) continue;
            const x0 = tidStationX(i0);
            const x = W.near && STATION_MAP[W.near] !== undefined ? (x0 + tidStationX(STATION_MAP[W.near])) / 2
                : x0 - tidW(0.5 * BLOCK_WIDTH * UNITS_PER_STATION);
            if (x < xMin - 300 || x > xMax + 300) continue;
            const box = worksDrawBox(ctx, key, Math.max(122, x), yRef + 52,
                { bg: "#2B3550", border: "#FFB300", title: "#FFE082", sub: "#BFD0F0", text: "#FFFFFF" });
            this.hitDepots.push({ name: "工場:" + key, x: box.x, y: box.y, w: box.w, h: box.h });
        }
    };
}
