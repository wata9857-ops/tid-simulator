/* 草津線 (柘植〜草津) の運転。

   ■ 線路と駅 (js/03-stations.js の KUSATSU_STATIONS_MAP・Kusatsu_Up / Kusatsu_Down)
     配線略図.net「草津線」(docs/data/kusatsu-haisen.md) と docs/research/kusatsu-line.md による。
     全線単線 (SINGLE_TRACK_UNITS)。Kusatsu_Up (画面右・dir 1) = 上り (柘植方面)、Kusatsu_Down = 下り (草津方面)。
       交換駅 … 手原・石部・三雲・甲南・甲賀 (1番 = 上り・2番 = 下り)
       棒線   … 甲西・寺庄・油日
       貴生川 … 1・3番 (どちらも両方向に発着できる)。草津〜貴生川の区間列車が折り返す
       柘植   … 3番・2番。草津線の列車が折り返し、夜は編成が泊まる (関西本線へは直通しない)
       草津   … 草津線のホーム 1・2番 (「草津 草津線」)。本線の草津 (5・6番・4番) とは別の札
   ■ 運転の形 (2026年3月14日改正の時刻表。docs/research/kusatsu-line.md の 4.3 を書き写した KUSATSU_TT。
     添付の草津駅 草津線 平日 (docs/data/kusatsu-tt.md、2026年10月3日改正) の草津発 34本と一致する)
       ・始発駅の発車時刻を枠 (slot) にする。柘植発・貴生川発の下り、草津発の上り、京都発の柘植行き (直通)。
       ・終点 (草津・貴生川・柘植) に着いた列車は、その駅の次の空いた枠を受け持って折り返す。
         夜 (次の枠が翌朝) は駅のホームで朝まで留置する (柘植2本・貴生川2本・草津1本まで)。
         受け持つ枠が無ければ、草津では草津の留置場の在庫へ入れ (入区)、貴生川・柘植では草津へ回送する。
       ・枠の時刻に受け持つ列車が居なければ、その駅で新しく出す (草津は草津の在庫、京都は京都の在庫から)。
       ・柘植発の京都行き・網干行きは、草津で本線の下り内側線へ入る (LINE_JUNCTIONS)。京都・網干で入区する。
         網干行き (平日朝1本) は京都から快速 (種別は快速。京都まで普通 = 「快速（京都まで普通）」)。
       ・京都始発の柘植行き (夕方〜夜の5本) は京都の上り内側線から出て、草津で草津線へ入る。
       ・貴生川を通る列車は、時刻表の貴生川発の時刻より早く着いたら待つ (行き違いの時刻を合わせる)。
     車両 … 京都支所の 221系・223系 (4両〜)。網干の 223系/225系 8両は 1日1往復だけ
             (草津23:09発 柘植行き → 柘植で夜を越す → 平日 柘植6:37発 網干行き / 土休日 柘植6:49発 草津行き)。 */

/* ------------------------------------------------------------------ 時刻表
   1行 = 1本。「日 始発駅 発時刻 行先 貴生川発 終着時刻」。日 … 平 = 平日のみ / 休 = 土休日のみ / - = 毎日。
   貴生川発 … 貴生川を通る列車の貴生川の発車時刻 (- は貴生川始発・終着)。
   京都始発の柘植行きは始発駅を「京都」として京都発の時刻 (Yahoo京都。平日だけ確認、土休日も同じとした) を書く。
   網干 … 網干の 8両 (網干行き・草津23:09発 柘植行き・土休日の柘植6:49発) */
const KUSATSU_TT_DOWN = [
    "- 貴生川 5:26 草津 - 5:50",      "平 柘植 5:42 草津 6:01 6:25",     "休 柘植 5:42 草津 6:01 6:26",
    "休 柘植 6:18 草津 6:36 7:00",    "平 柘植 6:18 草津 6:36 7:01",     "平 柘植 6:37 網干 6:58 7:28",
    "休 柘植 6:49 草津 7:14 7:43",    "休 貴生川 6:58 草津 - 7:23",      "平 貴生川 7:17 草津 - 7:43",
    "休 柘植 7:13 京都 7:31 7:56",    "平 柘植 7:14 京都 7:32 7:57",     "平 柘植 7:42 京都 8:02 8:26",
    "休 柘植 7:42 京都 8:03 8:27",    "休 貴生川 7:48 草津 - 8:14",      "平 貴生川 7:49 草津 - 8:15",
    "- 貴生川 8:20 草津 - 8:47",      "平 柘植 8:32 草津 8:52 9:16",     "休 柘植 8:32 草津 8:52 9:19",
    "平 貴生川 9:13 草津 - 9:36",     "休 貴生川 9:14 草津 - 9:38",      "- 柘植 9:20 草津 9:40 10:08",
    "- 貴生川 10:00 草津 - 10:23",    "- 柘植 10:01 草津 10:22 10:47",   "- 貴生川 10:54 草津 - 11:17",
    "- 柘植 11:01 草津 11:22 11:47",  "休 貴生川 11:54 草津 - 12:17",    "- 柘植 12:01 草津 12:22 12:47",
    "休 貴生川 12:54 草津 - 13:17",   "- 柘植 13:01 草津 13:22 13:47",   "休 貴生川 13:54 草津 - 14:17",
    "- 柘植 14:01 草津 14:22 14:47",  "- 貴生川 14:54 草津 - 15:17",     "- 柘植 15:01 草津 15:21 15:44",
    "- 貴生川 15:54 草津 - 16:17",    "- 柘植 16:09 草津 16:34 17:03",   "- 柘植 16:47 京都 17:06 17:31",
    "- 柘植 17:13 京都 17:32 17:59",  "- 柘植 17:48 草津 18:07 18:30",   "- 柘植 18:12 草津 18:35 18:58",
    "- 柘植 18:47 草津 19:12 19:36",  "- 柘植 19:11 草津 19:38 20:04",   "平 柘植 19:35 草津 19:59 20:25",
    "休 柘植 19:35 京都 19:59 20:26", "平 柘植 19:58 京都 20:18 20:42",  "休 柘植 19:58 草津 20:18 20:42",
    "- 柘植 20:20 草津 20:45 21:12",  "- 柘植 21:05 草津 21:26 21:56",   "- 柘植 21:57 草津 22:18 22:48",
    "- 柘植 23:01 草津 23:19 23:44"
];
const KUSATSU_TT_UP = [
    "- 草津 5:29 柘植 5:54 6:12",     "- 草津 6:16 柘植 6:49 7:07",      "休 草津 7:02 貴生川 - 7:26",
    "平 草津 7:02 貴生川 - 7:29",     "休 草津 7:33 柘植 8:06 8:24",     "平 草津 7:33 柘植 8:06 8:25",
    "休 草津 8:03 柘植 8:33 8:50",    "平 草津 8:04 柘植 8:33 8:50",     "- 草津 8:38 貴生川 - 9:04",
    "平 草津 8:56 柘植 9:28 9:48",    "休 草津 8:59 柘植 9:28 9:48",     "- 草津 9:26 貴生川 - 9:52",
    "- 草津 9:47 柘植 10:13 10:30",   "- 草津 10:26 貴生川 - 10:49",     "- 草津 10:57 柘植 11:21 11:38",
    "休 草津 11:26 貴生川 - 11:49",   "休 草津 11:57 柘植 12:21 12:38",  "平 草津 11:58 柘植 12:21 12:38",
    "休 草津 12:26 貴生川 - 12:49",   "休 草津 12:57 柘植 13:21 13:38",  "平 草津 12:58 柘植 13:21 13:38",
    "休 草津 13:26 貴生川 - 13:49",   "休 草津 13:57 柘植 14:21 14:38",  "平 草津 13:58 柘植 14:21 14:38",
    "- 草津 14:26 貴生川 - 14:49",    "- 草津 14:57 柘植 15:21 15:38",   "- 草津 15:25 貴生川 - 15:48",
    "- 草津 15:55 柘植 16:22 16:39",  "- 草津 16:24 柘植 16:47 17:05",   "- 京都 16:23 柘植 17:19 17:40",
    "- 京都 16:50 柘植 17:44 18:04",  "- 草津 17:40 柘植 18:08 18:28",   "- 京都 17:33 柘植 18:35 19:03",
    "- 京都 18:03 柘植 19:04 19:27",  "- 草津 19:00 柘植 19:30 19:51",   "- 草津 19:25 柘植 19:53 20:14",
    "- 草津 19:44 柘植 20:16 20:36",  "- 京都 19:33 柘植 20:39 20:56",   "- 草津 20:31 柘植 20:57 21:21",
    "- 草津 21:01 柘植 21:29 21:46",  "- 草津 21:37 柘植 21:59 22:17",   "- 草津 22:14 貴生川 - 22:36",
    "網干 草津 23:09 柘植 23:32 23:49", "- 草津 23:34 貴生川 - 23:57"
];
/* 京都始発の柘植行きの草津発の時刻 (時刻表の草津の欄。検査で使う) */
const KUSATSU_KYOTO_AT_KUSATSU = { "16:23": "16:53", "16:50": "17:20", "17:33": "18:10", "18:03": "18:33", "19:33": "20:05" };
/* 網干の 8両が受け持つ列車 (始発駅 発時刻) */
const KUSATSU_ABOSHI_RUNS = ["草津 23:09", "柘植 6:37", "柘植 6:49"];
/* 夜に駅のホームで泊まれる本数。★2026-12: 柘植は北側の留置線3本 (配線略図 951。SIDINGS["柘植"]) を本物の線路にした。
   ホームで留置を始めた編成は空いていれば留置線へ入るので、柘植はホーム2線 + 留置線3本まで夜を明かせる */
const KUSATSU_STABLE_MAX = { "柘植": 2, "貴生川": 2, "草津": 1 };
(function () {
    const idx = lineStationIdx("kusatsu", "柘植");
    if (idx === undefined || SIDINGS["柘植"]) return;
    SIDINGS["柘植"] = { id: "Tsuge", name: "留置線 (北側)", pos: idx * UNITS_PER_STATION + 1, side: "L",
                       from: ["Kusatsu_Up", "Kusatsu_Down"], labels: ["3", "2"], lanes: 3, stable: true,
                       rows: ["Kusatsu_Up", "Kusatsu_Down"], ref: "スクリーンショット (951)" };
    TRACKS.push({ id: "Sid_Tsuge", label: "柘植 留置線", dir: 0, type: "siding", siding: "柘植" });
    const prevLayout = TrackManager.prototype.initLayout;
    TrackManager.prototype.initLayout = function () {
        prevLayout.call(this);
        if (this.trackY["Kusatsu_Down"] !== undefined) this.trackY["Sid_Tsuge"] = this.trackY["Kusatsu_Down"];
    };
})();
const KUSATSU_TERMINALS = ["草津", "貴生川", "柘植"];

const _kusMin = (s) => { if (!s || s === "-") return null; const [h, m] = s.split(":").map(Number); return h * 60 + m; };
/** 時刻表を [{ dir, days, from, dep (分), dest, ki (貴生川発の分), arr (分), aboshi, kyoto, no }] にする */
function kusatsuTrips() {
    if (kusatsuTrips.cache) return kusatsuTrips.cache;
    const parse = (line, dir) => {
        const [d, from, dep, dest, ki, arr] = line.split(/\s+/);
        const e = { dir: dir, days: d === "平" ? "weekday" : d === "休" ? "holiday" : "all", from: from, dep: _kusMin(dep),
                    depStr: dep, dest: dest, ki: _kusMin(ki), arr: _kusMin(arr), kyoto: from === "京都" };
        e.aboshi = d === "網干" || KUSATSU_ABOSHI_RUNS.indexOf(from + " " + dep) >= 0;
        if (d === "網干") e.days = "all";
        return e;
    };
    const down = KUSATSU_TT_DOWN.map(l => parse(l, -1));
    const up = KUSATSU_TT_UP.map(l => parse(l, 1));
    /* 列車番号: 下り (柘植→草津) は奇数、上り は偶数 (53xxM。2025年の運用表の 5320M・5321M から始まる連番。
       平日と土休日で同じ時刻の列車は同じ番号)。実物の番号と一致するかは確かめていない */
    const number = (list, base) => {
        const key = (e) => e.from + " " + e.depStr + " " + e.dest;
        const order = [];
        list.slice().sort((a, b) => (a.kyoto ? a.dep + 30 : a.dep) - (b.kyoto ? b.dep + 30 : b.dep))
            .forEach(e => { if (order.indexOf(key(e)) < 0) order.push(key(e)); });
        list.forEach(e => { e.no = (base + 2 * order.indexOf(key(e))) + "M"; });
    };
    number(down, 5321);
    number(up, 5320);
    return (kusatsuTrips.cache = down.concat(up));
}
const KUSATSU_ABOSHI_NOS = new Set();
kusatsuTrips().forEach(e => { if (e.aboshi) KUSATSU_ABOSHI_NOS.add(e.no); });

function isKusatsuTrack(trackId) { return /^Kusatsu_/.test(trackId || ""); }
/** いま草津線の線路の、その駅のホームに居るか */
function kusatsuAt(t, name) {
    if (!t || !isKusatsuTrack(t.trackId)) return false;
    const b = (t.game.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
    return !!b && isRealStationBlock(b) && blockStationName(b) === name;
}
function kusatsuIsAboshi(t) { return !!(t && t.vehicles && t.vehicles.some(v => v && v.group === "ABOSHI")); }

/* 営業の時間 (最終は草津23:34発の貴生川行き) */
TT_SERVICE_END.kusatsu = 24.0;

/* ------------------------------------------------------------------ 編成の規則
   草津線を走る普通は京都支所の 221系・223系 (4両以上)。網干の 8両の列車 (KUSATSU_ABOSHI_NOS・網干行き) は網干の 223系/225系 8両。
   回送は京都支所・網干。js/24-service-rules.js の表の新線の規則 (new-line) の前に足す */
(function () {
    const isKus = (c) => (c.trackId || "").indexOf("Kusatsu") === 0 ||
        KUSATSU_PLACES.indexOf(c.startName) >= 0 || KUSATSU_PLACES.indexOf(c.dest) >= 0;
    const aboshiOf = (c) => KUSATSU_ABOSHI_NOS.has(c.trainNo) || c.dest === "網干";
    const rules = [
        { id: "kusatsu", label: "草津線の普通 (京都支所の221系/223系。網干の8両の運用は網干の223系/225系)",
          when: (c) => isKus(c) && (c.type === "普通" || c.type === "快速"),
          profile: (c) => aboshiOf(c)
              ? { groups: ["ABOSHI"], pred: (v) => VEH.isAboshi(v) && !VEH.is6000(v) && (VEH.is223(v) || VEH.is225(v)),
                  minCars: 8, label: "草津線 (網干の8両)" }
              : { groups: ["KYOTO"], pred: (v) => VEH.isKyoto(v) && (VEH.is221(v) || VEH.is223(v)),
                  /* 京都直通 (東海道本線を走る) は本線の普通と同じく 6両以上 (4両＋4両など)。草津線の中だけは 4両から */
                  minCars: (c.dest === "京都" || c.startName === "京都") ? 6 : 4, label: "草津線" } },
        { id: "kusatsu-deadhead", label: "草津線の回送・臨時 (京都支所・網干)",
          when: (c) => isKus(c) && (c.type === "回送" || c.type === "臨時"),
          profile: () => ({ groups: ["KYOTO", "ABOSHI", "WORK"],
                            pred: (v) => v.group === "WORK" || v.group === "ABOSHI" || (VEH.isKyoto(v) && (VEH.is221(v) || VEH.is223(v))),
                            minCars: 1, label: "草津線の回送" }) }
    ];
    /* 新線の規則 (new-line。草津線は京都支所 4両以上) より前に置く (網干の 8両の運用と、京都直通の列車が本線を走るあいだも見るため) */
    let at = SERVICE_RULES.findIndex(r => r.id === "new-line");
    if (at < 0) at = SERVICE_RULES.findIndex(r => r.id === "tozai");
    SERVICE_RULES.splice(at < 0 ? 0 : at, 0, ...rules);
})();

/* ------------------------------------------------------------------ 枠 (1日ぶん)
   枠 = { at (秒), dir, from, dest, no, ki (貴生川発の秒), arr, aboshi, kyoto, train (受け持つ列車), done } */
Spawner.prototype.kusatsuSlotsOf = function (day) {
    this.kusSlotDays = this.kusSlotDays || {};
    if (this.kusSlotDays[day]) return this.kusSlotDays[day];
    for (const k in this.kusSlotDays) if (Number(k) < day - 1) delete this.kusSlotDays[k];
    const want = isWeekday() ? "weekday" : "holiday";
    const base = day * 86400;
    const list = kusatsuTrips().filter(e => e.days === "all" || e.days === want).map(e => ({
        at: base + e.dep * 60, dir: e.dir, from: e.from, dest: e.dest, no: e.no,
        ki: e.ki !== null && e.from !== "貴生川" && e.dest !== "貴生川" ? base + e.ki * 60 : null,
        arr: base + e.arr * 60, aboshi: e.aboshi, kyoto: e.kyoto, depStr: e.depStr,
        train: null, done: false, nextTry: 0
    })).sort((a, b) => a.at - b.at);
    return (this.kusSlotDays[day] = list);
};
function kusatsuSlotHolder(s) {
    const t = s && s.train;
    return (t && t.state !== "finished" && t.kusSlot === s) ? t : null;
}
/** その駅から dir へ出る、次の空いた枠 (minLead 秒後以降、maxLead 秒後まで) */
Spawner.prototype.kusatsuNextSlot = function (stName, dir, aboshi, minLead, maxLead) {
    const now = this.game.currentTime;
    const day = Math.floor(now / 86400);
    for (const d of [day, day + 1]) {
        for (const s of this.kusatsuSlotsOf(d)) {
            if (s.from !== stName || s.dir !== dir || s.done || kusatsuSlotHolder(s) || s.aboshi !== aboshi) continue;
            if (s.at - now < minLead) continue;
            if (maxLead !== undefined && s.at - now > maxLead) return null;
            return s;
        }
    }
    return null;
};
function kusatsuTrackOf(s) {
    if (s.kyoto) return "Up_In";
    return s.dir === 1 ? "Kusatsu_Up" : "Kusatsu_Down";
}
function kusatsuTypeOf(s) { return s.dest === "網干" ? "快速" : "普通"; }
/** 枠の列車番号・種別・行先を付けて発車を待たせる */
function kusatsuTakeSlot(t, s) {
    const g = t.game, sp = g.spawner;
    sp.activeTrainNos.delete(t.trainNo);
    t.type = kusatsuTypeOf(s);
    t.dest = s.dest;
    t.trainNo = s.no;
    t.dutyName = s.no;
    sp.activeTrainNos.add(t.trainNo);
    t.startName = s.from;
    // 京都・網干へ行く列車はそこで入区する。草津線の中の列車は終点で折り返す (この先の処理が次の枠を決める)
    t.nextAction = (s.dest === "京都" || s.dest === "網干") ? "depot" : "turnback";
    t.kusSlot = s; s.train = t;
    t.kusKi = s.ki;
    t.kusStable = false;
    t.overnightStable = null;
    t.serviceChange = null;
    t.state = "waiting_start";
    t.timer = Math.max(60, s.at - g.currentTime);
    t.hasDeparted = false; t.hasStoppedAtCurrent = false; t.isFinalStop = false; t.stuckTime = 0; t.delayTime = 0;
    if (!g.fleet.canServe(t.vehicles, s.from, t.type, kusatsuTrackOf(s), t.dest, t.dutyName)) {
        const v = g.fleet.tryReassign(s.from, t.type, kusatsuTrackOf(s), t.dest, t.dutyName, t.vehicles);
        if (v && v.length) t.vehicles = v;
    }
    kusatsuAdjustCars(t, s);
}
/** 両数を寄せる。京都直通は 4両で着いた編成に 4両を足して 8両にする (足す編成は草津の在庫から。無ければ近い留置場から)。
    草津線の中だけの列車は、昼 (9〜16時) に 8両で受け持つときは 4両を切り離して草津の在庫へ返す */
function kusatsuAdjustCars(t, s) {
    if (!t.vehicles || !t.vehicles.length || s.aboshi) return;
    const g = t.game, fl = g.fleet;
    const cars = t.vehicles.reduce((a, v) => a + v.cars, 0);
    const st = g.kusatsuStats = g.kusatsuStats || {};
    try {
        const through = s.dest === "京都" || s.kyoto;
        if (through && cars < 6) {
            const prof = fl.profileFor(s.from, t.type, kusatsuTrackOf(s), t.dest, t.trainNo);
            const add = fl.findOne("草津", prof, 4, t.vehicles, true, false);
            if (add) { t.vehicles.push(add[0]); st.coupled = (st.coupled || 0) + 1; }
        } else if (!through && cars === 8 && t.vehicles.length === 2) {
            const h = (s.at / 3600) % 24;
            if (h >= 9.0 && h < 16.0) { fl.release("草津", [t.vehicles.pop()]); st.uncoupled = (st.uncoupled || 0) + 1; }
        }
    } catch (e) { /* 増解結できなければそのまま */ }
}
/** 夜、駅のホームで朝まで留置する (枠 s の 15分前に列車番号を付ける) */
function kusatsuStable(t, s, stName, initial) {
    const g = t.game;
    const oldNo = t.trainNo;
    g.spawner.activeTrainNos.delete(t.trainNo);
    t.type = "留置"; t.trainNo = ""; t.dutyName = s.no;
    t.dest = s.dest; t.startName = stName;
    t.kusStable = true; t.kusSlot = s; s.train = t; t.kusKi = null;
    t.serviceChange = null; t.nextAction = "turnback";
    t.state = "waiting_start"; t.timer = Math.max(60, s.at - g.currentTime);
    t.hasDeparted = false; t.hasStoppedAtCurrent = false; t.isFinalStop = false; t.stuckTime = 0; t.delayTime = 0;
    if (SIDINGS[stName] && SIDINGS[stName].stable && !isSidingTrack(t.trackId)) t.turnbackAt = stName;   // 柘植: 北側の留置線へ
    g.ops.stats.stabled = (g.ops.stats.stabled || 0) + 1;
    if (!initial) g.ui.updateBanner(`【夜間留置】${oldNo} は ${stName}駅 (草津線) で運用を終え、編成 ${t.vehicles.map(v => v.fullId).join("+")} は` +
                                    `${stabledPlatformLabel(t)}で朝まで留置します (翌朝 ${stabledClock((s.at / 3600) % 24)} 発 ${s.no} に充当)。`, "banner-blue");
}
function kusatsuStabledAt(g, stName) {
    return g.trains.filter(o => o.state !== "finished" && o.kusStable && kusatsuAt(o, stName));
}
/** 回送にして草津へ向ける (貴生川・柘植で受け持つ枠が無い編成) */
function kusatsuDeadheadToKusatsu(t, stName) {
    const g = t.game, sp = g.spawner;
    sp.activeTrainNos.delete(t.trainNo);
    const old = t.trainNo;
    t.type = "回送"; t.dest = "草津"; t.nextAction = "turnback";
    t.trainNo = sp.generateTrainNumber("回送", -1, stName, "Kusatsu_Down", "草津");
    t.dutyName = t.trainNo;
    sp.activeTrainNos.add(t.trainNo);
    t.startName = stName; t.kusSlot = null; t.kusKi = null; t.kusStable = false;
    t.state = "waiting_start"; t.timer = 300;
    t.hasDeparted = false; t.hasStoppedAtCurrent = false; t.isFinalStop = false; t.stuckTime = 0;
    g.kusatsuStats = g.kusatsuStats || {};
    g.kusatsuStats.deadhead = (g.kusatsuStats.deadhead || 0) + 1;
    g.ui.updateBanner(`【草津線】${old || "留置の編成"} は ${stName}で受け持つ列車が無いため、${t.trainNo} として草津へ回送します。`, "banner-blue");
}

/* ------------------------------------------------------------------ 終点での折り返し */
(function () {
    const prev = Train.prototype.executeTurnBack;
    Train.prototype.executeTurnBack = function () {
        const g = this.game;
        const blks = g.trackMgr.blocks[this.trackId];
        const blk = blks ? blks[this.currBlockIndex] : null;
        const stName = blk ? blockStationName(blk) : "";
        if (!isKusatsuTrack(this.trackId) || KUSATSU_TERMINALS.indexOf(stName) < 0 ||
            ["普通", "快速", "回送"].indexOf(this.type) < 0 || this.workRun || this.specialEvent || this.eventTrain)
            return prev.call(this);
        const sp = g.spawner, now = g.currentTime, h = (now / 3600) % 24;
        const newDir = -this.dir;
        const aboshi = kusatsuIsAboshi(this);
        const st = g.kusatsuStats = g.kusatsuStats || {};
        const turn = () => this.dir === newDir || g.ops.moveToOppositeTrack(this, stName, newDir);
        this.kusSlot = null; this.kusKi = null;
        if (this.nextAction !== "depot" || stName !== "草津") {
            /* 次の枠 (3分後〜100分後。草津は 40分後まで)。草津線の中の列車の終点は、向きを変えて反対方向へ出る。
               ★草津線のホームは草津・柘植・貴生川とも2線しかないので、草津で長く待たせると後から着く列車が入れなくなる。
                 草津で 40分より先の枠しか無い編成は草津の在庫へ入れ、その枠は在庫から出す */
            const s = sp.kusatsuNextSlot(stName, newDir, aboshi, 180, stName === "草津" ? 2400 : 6000);
            if (s && this.nextAction !== "depot") {
                if (!turn()) { this.timer = 30; return; }
                kusatsuTakeSlot(this, s);
                st.turned = (st.turned || 0) + 1;
                return;
            }
            // 夜 … 翌朝の枠まで駅のホームで留置
            const night = (h >= 21.0 || h < 4.5);
            if (night && kusatsuStabledAt(g, stName).length < (KUSATSU_STABLE_MAX[stName] || 0)) {
                const m = sp.kusatsuNextSlot(stName, newDir, aboshi, 180);
                if (m && m.at - now < 10 * 3600) {
                    if (!turn()) { this.timer = 30; return; }
                    kusatsuStable(this, m, stName, false);
                    st.stabled = (st.stabled || 0) + 1;
                    return;
                }
            }
        }
        // 受け持つ枠が無い
        if (stName === "草津") {
            st.toDepot = (st.toDepot || 0) + 1;
            this.enterDepot("草津");             // 草津の留置場の在庫へ (次の草津発の枠に使う)
            return;
        }
        if (!turn()) { this.timer = 30; return; }
        kusatsuDeadheadToKusatsu(this, stName);
    };
})();

/* 草津線の列車が草津・貴生川・柘植で入区しようとしたとき (故障の回送など) は、上の折り返しの処理に回す
   (草津線に車両所は無い。草津は草津の留置場の在庫へ入れる) */
(function () {
    const prev = Train.prototype.tryConvertDeadhead;
    Train.prototype.tryConvertDeadhead = function (stName) {
        if (!isKusatsuTrack(this.trackId)) return prev.call(this, stName);
        if (stName === "草津") { this.enterDepot("草津"); return true; }
        if (KUSATSU_TERMINALS.indexOf(stName) >= 0) {
            if (this.dir === 1 && !this.game.ops.moveToOppositeTrack(this, stName, -1)) { this.timer = 30; return true; }
            kusatsuDeadheadToKusatsu(this, stName);
            return true;
        }
        return prev.call(this, stName);
    };
})();

/* ------------------------------------------------------------------ 行先・たどり着けるか */
(function () {
    /* 草津線の下り (草津方面) の列車は、草津から本線へ入る (京都・網干行き)。行先の見張りに直させない */
    const prevReach = OperationsManager.prototype.canReach;
    OperationsManager.prototype.canReach = function (train) {
        if (train && (train.kusStable || (train.trackId === "Kusatsu_Down" && lineJunctionTrack("Kusatsu_Down", STATION_MAP["草津"], train.dest))))
            return true;
        return prevReach.call(this, train);
    };
    const ctx = (startName, trackId) => isKusatsuTrack(trackId) || KUSATSU_PLACES.indexOf(startName) >= 0;
    const prevDest = Spawner.prototype.getDestination;
    Spawner.prototype.getDestination = function (type, dir, startName, trackId) {
        if (!ctx(startName, trackId)) return prevDest.call(this, type, dir, startName, trackId);
        if (dir === -1) return "草津";
        const here = STATION_MAP[startName];
        return (here !== undefined && here < STATION_MAP["貴生川"] && Math.random() < 0.3) ? "貴生川" : "柘植";
    };
    const prevSan = Spawner.prototype.sanitizeDestination;
    Spawner.prototype.sanitizeDestination = function (dest, dir, startName, type, trackId) {
        if (!ctx(startName, trackId)) return prevSan.call(this, dest, dir, startName, type, trackId);
        const a = STATION_MAP[startName], b = STATION_MAP[dest];
        if (dir === -1 && lineJunctionTrack("Kusatsu_Down", STATION_MAP["草津"], dest)) return dest;
        if (a !== undefined && b !== undefined && (KUSATSU_PLACES.indexOf(dest) >= 0 || dest === "草津") && (b - a) * dir > 0) return dest;
        return dir === -1 ? "草津" : "柘植";
    };
    const prevFb = Spawner.prototype.fallbackTerminal;
    Spawner.prototype.fallbackTerminal = function (dir, startName, trackId) {
        if (!ctx(startName, trackId)) return prevFb.call(this, dir, startName, trackId);
        if (dir === -1) return "草津";
        const here = STATION_MAP[startName];
        return (here !== undefined && here < STATION_MAP["貴生川"]) ? "貴生川" : "柘植";
    };
})();

/** 駅にいる列車の前方が単線区間で、その先の交換駅 (区間の端の駅) に、自分の線路から入れる空いた番線が無いか */
function kusatsuBlockedAhead(t) {
    const blks = t.game.trackMgr.blocks[t.trackId];
    const cb = blks && blks[t.currBlockIndex];
    if (!cb || !isRealStationBlock(cb)) return false;
    const u = singleUnitAt(t.trackId, t.currBlockIndex + t.dir);
    if (!u) return false;
    const r = singleUnitBlockRange(u);
    const endIdx = t.dir === 1 ? r[1] + 1 : r[0] - 1;
    const eb = blks[endIdx];
    if (!eb || eb.x === -1000 || !isRealStationBlock(eb)) return false;
    return !eb.lanes.some(l => l === null);
}

/* ------------------------------------------------------------------ 貴生川の時刻調整
   貴生川を通る列車は、時刻表の貴生川発の時刻より早く着いたら待つ (行き違いの相手を待つ時刻表どおりの停車) */
(function () {
    const prev = Train.prototype.checkHold;
    Train.prototype.checkHold = function (isStarting) {
        if (this.kusKi && !this.forceStart && this.game.currentTime < this.kusKi && kusatsuAt(this, "貴生川") &&
            this.startName !== "貴生川") {
            this._routineHold = true;
            return true;
        }
        /* ★単線区間の先の交換駅に空いた番線が無ければ、区間に入らずに今の駅で待つ (行き違いの詰まりを作らない)。
             以前は、貴生川の2線が 留置の編成 と 時刻調整で待つ上り でふさがっているところへ下りが甲南から入り、
             上りは区間に入れず下りは駅に入れず、朝のあいだ動けなくなった */
        if (!this.forceStart && isKusatsuTrack(this.trackId) && kusatsuBlockedAhead(this)) {
            this._routineHold = true;
            return true;
        }
        /* 枠どおりに始発駅を出る列車は、発車の間隔の調整 (始発駅から続けて出さない など) を通さない */
        if (isStarting && this.kusSlot && isKusatsuTrack(this.trackId) && kusatsuAt(this, this.kusSlot.from))
            return prev.call(this, false);
        return prev.call(this, isStarting);
    };
})();

/* ------------------------------------------------------------------ 枠の見張り・列車の生成 */
Spawner.prototype.kusatsuStep = function (ct) {
    const g = this.game;
    const day = Math.floor(ct / 86400);
    if (!this.kusDay1) { this.kusDay1 = true; this.kusatsuPlaceInitial(ct); }
    for (const d of [day - 1, day]) {
        const list = (this.kusSlotDays && this.kusSlotDays[d]) ? this.kusSlotDays[d] : (d === day ? this.kusatsuSlotsOf(d) : null);
        if (!list) continue;
        for (const s of list) {
            if (s.done) continue;
            const t = kusatsuSlotHolder(s);
            if (t) {
                if (t.kusStable) { if (ct >= s.at - 900) kusatsuTakeSlot(t, s); continue; }
                // 始発駅を出た
                const ob = stationBlockOn(g, kusatsuTrackOf(s), s.from);
                if (t.hasDeparted && (!ob || t.trackId !== ob.trackId || t.currBlockIndex !== ob.index)) {
                    s.done = true; s.departedAt = ct; s.delay = ct - s.at;
                    if (t.kusSlot === s) t.kusSlot = null;
                    t.kusTrip = s;                   // 検査用 (どの枠の列車か)
                }
                continue;
            }
            if (ct > s.at + 1800) { s.done = true; s.missed = true; continue; }
            if (ct < s.nextTry || ct < s.at - 300) continue;
            this.kusatsuSpawnSlot(s, ct);
        }
    }
};
/** 受け持つ列車の居ない枠の列車を、始発駅で新しく出す */
Spawner.prototype.kusatsuSpawnSlot = function (s, ct) {
    const g = this.game;
    s.nextTry = ct + 60;
    const type = kusatsuTypeOf(s);
    const tid = kusatsuTrackOf(s);
    /* 始発駅のホームが空いていなければ出さない (空くまで待つ)。以前は満線のまま生成して、置けなかった列車が消え、
       同じ枠を毎分出し直していた (土休日の草津17:40) */
    const ob = stationBlockOn(g, tid, s.from);
    const st = g.kusatsuStats = g.kusatsuStats || {};
    const why = (r) => { (st.why = st.why || {})[s.from + " " + s.depStr] = r + " " + Math.round((ct - s.at) / 60) + "分"; return false; };
    if (!ob || !ob.lanes.some(l => l === null))
        return why("ホーム満線 [" + (ob ? ob.lanes.map(o => o ? (o.trainNo || "留置") + ":" + o.state + ":" + (o.dest || "") : "-").join(",") : "") + "]");
    let vs = g.fleet.assign(s.from, type, tid, s.dest, s.no, { noBorrow: true });
    let borrowed = false;
    if (!vs || !vs.length) { vs = g.fleet.assign(s.from, type, tid, s.dest, s.no, null); borrowed = true; }
    if (!vs || !vs.length) return why("編成なし");
    /* 始発駅の留置場 (草津・京都) の出区待ちにはしない (ホームから枠の時刻に出す)。生成のあいだだけ留置場を隠す */
    const saveDepot = DEPOTS[s.from];
    delete DEPOTS[s.from];
    let ok;
    try {
        ok = g.addTrain({ type: type, dir: s.dir, trackId: tid, dest: s.dest, startName: s.from, name: s.no,
                          nextAction: "turnback", vehicles: vs });
    } finally { if (saveDepot) DEPOTS[s.from] = saveDepot; }
    const t = ok === false ? null : g.trains.find(o => o.state !== "finished" && o.trainNo === s.no && o.vehicles === vs);
    if (!t || t.trackId !== tid || t.currBlockIndex !== ob.index) {
        // 始発駅のホームに置けなかった (出区待ちになった・別の所に置かれた) … 片づけて次の機会に
        const info = ok === false ? "addTrain" : (t ? t.trackId + ":" + t.state + ":" + t.currBlockIndex + "/" + ob.index + ":" + t.lane : "見つからない");
        if (t) { const b = (g.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex]; if (b) freeOwnLane(b.lanes, t); depotRemove(t); t.state = "finished"; g.spawner.activeTrainNos.delete(t.trainNo); }
        g.fleet.release(s.from, vs);
        s.nextTry = ct + 120;
        return why("置けない " + info + " [" + ob.lanes.map(o => o ? (o.trainNo || "留置") + ":" + o.state : "-").join(",") + "]");
    }
    kusatsuTakeSlot(t, s);
    st.spawned = (st.spawned || 0) + 1;
    if (borrowed) { st.borrowed = (st.borrowed || 0) + 1; (st.borrowedAt = st.borrowedAt || []).push(s.from + " " + s.depStr); }
    return true;
};
/** 起動の朝 (4時): 柘植・貴生川・草津のホームに夜を明かした編成を置き、けさの最初の枠に充てる */
Spawner.prototype.kusatsuPlaceInitial = function (ct) {
    const g = this.game;
    const h = (ct / 3600) % 24;
    if (h < 3.5 || h >= 4.5 || globalThis.__NO_STATION_STABLING || globalThis.__NO_DAY1_STABLING) return;
    const day = Math.floor(ct / 86400);
    const plan = [{ st: "柘植", dir: -1, aboshi: true }, { st: "柘植", dir: -1, aboshi: false },
                  { st: "貴生川", dir: -1, aboshi: false }, { st: "貴生川", dir: -1, aboshi: false },
                  { st: "草津", dir: 1, aboshi: false }];
    let n = 0;
    for (const p of plan) {
        const s = this.kusatsuSlotsOf(day).find(x => x.from === p.st && x.dir === p.dir && x.aboshi === p.aboshi && !x.done && !kusatsuSlotHolder(x));
        if (!s) continue;
        const tid = p.dir === 1 ? "Kusatsu_Up" : "Kusatsu_Down";
        const blk = stationBlockOn(g, tid, p.st);
        const lane = blk ? blk.lanes.indexOf(null) : -1;
        if (lane < 0) continue;
        const vs = g.fleet.assign(p.st, kusatsuTypeOf(s), tid, s.dest, s.no, null);
        if (!vs || !vs.length) continue;
        const t = new Train({ type: "回送", dir: p.dir, trackId: "__day1__", startName: p.st, dest: s.dest, name: "留置" }, g);
        t.vehicles = vs;
        t.trackId = tid; t.currBlockIndex = blk.index; t.lane = lane; blk.lanes[lane] = t;
        g.spawner.activeTrainNos.delete(t.trainNo);
        g.trains.push(t);
        kusatsuStable(t, s, p.st, true);
        n++;
    }
    g.kusatsuStats = g.kusatsuStats || {};
    g.kusatsuStats.day1 = n;
};
(function () {
    const prev = Spawner.prototype.update;
    Spawner.prototype.update = function (currentTime) {
        const r = prev.call(this, currentTime);
        try { this.kusatsuStep(currentTime); } catch (e) { console.error("草津線の生成: " + e + " " + (e.stack || "")); }
        return r;
    };
})();
