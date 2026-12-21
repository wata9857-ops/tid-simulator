/* 嵯峨野線 (山陰本線 京都〜園部) の運転。

   ■ 線路と駅 (js/03-stations.js の SAGANO_STATIONS_MAP・Sagano_Up / Sagano_Down)
     配線略図.net「山陰本線（京都～鳥取）」図01〜04 を描き起こした。京都〜園部は全線複線。
       京都     … 頭端式の 3面4線 30〜33番 (本線の番線とは別のレーン。番線の札は「京都 嵯峨野線」)。
                  4線とも梅小路京都西方ののどで嵯峨野線の上り・下りの両方につながる。
                  30番 (関空特急はるか) と 31番は、梅小路方の渡り線で本線の上り外側線・下り外側線にもつながる。
                  ここを通るのは はるか・回送・工臨だけ (嵯峨野線と本線を行き来する営業列車は無い)。
       嵯峨嵐山 … 2面4線。京都方に片渡り (京都から来た嵯峨嵐山止まりが折り返す)
       亀岡     … 2面4線。京都方に片渡り (亀岡止まりが折り返す)
       園部     … 2面4線。両側に両渡り。船岡方に電留線 (js/04-depots.js の "園部")
   ■ 運転の形 (京都駅 嵯峨野線 平日の時刻表 2026年10月3日改正。嵯峨野線時刻表kyouto.pdf を書き起こした
     SAGANO_KYOTO_TT)
       京都発の下りは時刻表の時刻・種別・行先のとおりに出す (枠 = slot)。
       京都に着いた上りは、次の空いた枠を受け持って折り返す (受け持つ枠が無ければ園部へ回送、深夜は駅泊)。
       枠の時刻に受け持つ列車が居なければ、京都で新しく出す (特急は向日町操からの送り込み回送)。
       普通 … 嵯峨嵐山・亀岡・園部行き。快速 (E快速を含む) … 園部・福知山行き
       特急 … きのさき・はしだて・まいづる (福知山の 289系)。園部より先は線路図の外
     京都 → 本線 / 本線 → 京都 は京都の 30・31番で方向を変える。
       はるか … 上りは上り外側線から渡り線で 30番に着き、折り返して下りのはるかになる
       回送 … 昼に 向日町操 ⇔ 園部 の編成の入れ替え。特急の送り込み・返却 (向日町操 ⇔ 京都)
       工臨 … 向日町操 から京都で方向を変えて嵯峨野線の作業の区間へ (js/38h-kourin.js の作業の候補に足す) */

/* ------------------------------------------------------------------ 京都駅 嵯峨野線の時刻表 (平日)

   書式: 分 + 種別 + 行先。種別 … 無印 普通 / E E快速 (うれしート) / 快 快速 / 特き きのさき / 特は はしだて
   行先 … 園 園部 / 亀 亀岡 / 嵯 嵯峨嵐山 / 福 福知山 / 城 城崎温泉 / 天 天橋立 / 豊 豊岡 / 宮 宮津
   (併結の まいづる (東舞鶴行き) は前の列車名だけで持つ) */
const SAGANO_KYOTO_TT = {
    5:  "31園",
    6:  "4園 23亀 37園 55亀",
    7:  "8園 18亀 32特き城 34園 44園 55園",
    8:  "3園 16園 27亀 38特は天 40園 53園",
    9:  "9亀 27園 42嵯 57亀",
    10: "8E園 11嵯 25特は天 27園 42亀 57亀",
    11: "8快園 11亀 25特き城 27嵯 42亀 57亀",
    12: "8E園 11亀 25特は豊 27嵯 42亀 57亀",
    13: "8E園 11亀 25特き城 27嵯 42亀 57亀",
    14: "8E園 11亀 25特は天 27嵯 42亀 57亀",
    15: "8快園 11嵯 25特き城 27園 48亀",
    16: "8快園 11亀 25特き福 27園 39園 58亀",
    17: "9E園 15園 28特き福 32亀 39快福 44園 58亀",
    18: "9E園 15園 28特き豊 32亀 39快福 45園 58亀",
    19: "9E園 13園 28特き福 32亀 39E園 45園",
    20: "2亀 9E園 22園 36特は宮 42園",
    21: "0園 15園 40園",
    22: "3園 25園 45園",
    23: "5園 25園 46園"
};
const SAGANO_TT_DEST = { "園": "園部", "亀": "亀岡", "嵯": "嵯峨嵐山", "福": "福知山", "城": "城崎温泉",
                         "天": "天橋立", "豊": "豊岡", "宮": "宮津" };
/** 時刻表を [{ h, m, type, dest, exp (きのさき/はしだて), ureshi }] にする (時刻順) */
function saganoTimetable() {
    if (saganoTimetable.cache) return saganoTimetable.cache;
    const out = [];
    Object.keys(SAGANO_KYOTO_TT).map(Number).sort((a, b) => a - b).forEach(h => {
        SAGANO_KYOTO_TT[h].split(/\s+/).forEach(tok => {
            const m = /^(\d+)(E|快|特き|特は)?(.)$/.exec(tok);
            if (!m) return;
            const k = m[2] || "";
            out.push({ h: h, m: Number(m[1]), dest: SAGANO_TT_DEST[m[3]],
                       type: k === "" ? "普通" : (k === "E" || k === "快") ? "快速" : "特急",
                       exp: k === "特き" ? "きのさき" : k === "特は" ? "はしだて" : null,
                       ureshi: k === "E" });
        });
    });
    return (saganoTimetable.cache = out);
}

/* ------------------------------------------------------------------ 京都の梅小路方の渡り線

   京都の西大路方の駅間の、京都にいちばん近いブロック。本線の外側線と嵯峨野線はここで行き来する。
   渡り線につながるのは京都の 30番・31番だけ。 */
function saganoLinkIndex() { return STATION_MAP["京都"] * UNITS_PER_STATION - 1; }
/** 京都の嵯峨野線ホームのブロック (上り・下りでレーンを共有する) */
function saganoKyotoBlock(g, trackId) {
    return stationBlockOn(g, trackId || "Sagano_Up", "京都");
}
/** 京都の嵯峨野線ホームで、番線の札 → レーン番号 */
function saganoKyotoLane(label) { return stationLaneIndexOf("京都", "Sagano_Up", label); }
/** 本線と行き来する列車が使う番線 (30番・31番) */
const SAGANO_LINK_LABELS = ["30", "31"];
/** はるかか (はるかは京都 30番にしか入れない) */
function saganoIsHaruka(t) { return !!t && (/はるか/.test(t.trainNo || "") || !!(t.saganoNext && t.saganoNext.haruka)); }
/** はるかが 30番へ向かっている (本線の上り外側線を京都へ来る) か。来るなら 30番はほかの列車に使わせない */
function saganoHarukaComing(g) {
    return g.trains.some(o => o.state !== "finished" && saganoIsHaruka(o) && o.saganoVia);
}
/** その列車が使える、本線につながる番線 (はるかは 30番だけ。ほかは 31番、はるかが来ないときだけ 30番も) */
function saganoLinkLabelsFor(t) {
    if (saganoIsHaruka(t)) return ["30"];
    return saganoHarukaComing(t.game) ? ["31"] : ["31", "30"];
}
const SAGANO_COMMUTER_GROUPS = ["AKASHI", "ABOSHI", "MIYAHARA", "KYOTO", "MORINOMIYA", "HINENO", "NARA"];
/** 嵯峨野線に入れる編成か (京都支所の 221系・223系、特急の専用編成、工臨の機関車・貨車だけ。
    明石支所の 207系・321系などは回送でも入れない) */
function saganoStockOk(vehicles) {
    /* 事業用車 (工臨の機関車・チキ・検測車・配給・保守用車。group "WORK" など) は入ってよい。
       ふさぐのは京都支所以外の営業用の電車 (明石の 207系・321系、網干・宮原の 223系・225系など) */
    return !!vehicles && vehicles.length > 0 && vehicles.every(v => v && (v.expressKey || v.isLoco || v.isWorkCar || v.freightKey ||
        SAGANO_COMMUTER_GROUPS.indexOf(v.group) < 0 || (VEH.isKyoto(v) && (VEH.is221(v) || VEH.is223(v)))));
}
/** いま京都の嵯峨野線ホームに居る列車か */
function saganoAtKyoto(t) {
    if (!t || !isSaganoTrack(t.trackId)) return false;
    const b = (t.game.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
    return !!b && isRealStationBlock(b) && blockStationName(b) === "京都";
}
/* 嵯峨野線で回送になった列車 (故障・運転整理) の行き先。
   嵯峨野線の車両所は園部の電留線だけなので、以前は京都方へ向いている列車が園部へ戻れず (方向を変えられない駅)、
   その場で消えていた (利用者の指摘 2026-12)。
     ・園部方へ向いている (下り) … 園部の電留線
     ・京都方へ向いている (上り) … 京都まで走り、30・31番で方向を変えて本線の渡り線から向日町操へ
   (修繕の要る編成も同じ。向日町操に着けば修繕の手配 (js/38b-night-work.js・js/38j-works.js) が引き取る) */
(function () {
    const prev = OperationsManager.prototype.nearestDepotAhead;
    OperationsManager.prototype.nearestDepotAhead = function (train, hereName) {
        if (!train || !isSaganoTrack(train.trackId)) return prev.call(this, train, hereName);
        const hereIdx = fleetIndexOf(hereName);
        if (hereIdx === null) return prev.call(this, train, hereName);
        /* 園部に着いたが電留線に入れない (昼は半分までしか入れない) … 折り返して京都から向日町操へ */
        if ((train.dir === 1 && hereName !== "京都") || hereName === "園部") {
            const idx = fleetIndexOf("京都");
            return { name: "京都", idx: idx, dist: (idx - hereIdx), ahead: true };
        }
        const idx = fleetIndexOf("園部");
        return { name: "園部", idx: idx, dist: (idx - hereIdx) * train.dir, ahead: (idx - hereIdx) * train.dir > 0 };
    };
})();

/* 嵯峨野線で回送を車両所へ向けるとき (js/15-train-depot.js の tryConvertDeadhead) に消さない。
   園部の電留線は昼は半分までしか入れない扱いだが、回送で着いた編成は空きがあれば入れる。
   それでも行き先が決まらないときは、京都へ向けて回送し、京都から向日町操へ入れる */
(function () {
    const prev = Train.prototype.tryConvertDeadhead;
    Train.prototype.tryConvertDeadhead = function (stName) {
        if (!isSaganoTrack(this.trackId) || this.type === "特急") return prev.call(this, stName);
        if (stName === "園部" && depotHasRoom("園部")) { this.enterDepot("園部"); return true; }
        const r = prev.call(this, stName);
        if (r || stName === "京都") return r;
        if (this.dir === -1 && !this.game.ops.moveToOppositeTrack(this, stName, 1)) { this.timer = 30; return true; }
        if (this.dir !== 1) return false;
        this.game.spawner.activeTrainNos.delete(this.trainNo);
        this.type = "回送"; this.dest = "京都"; this.nextAction = "depot";
        this.trainNo = this.game.ops.deadheadNo("M", 1);
        this.dutyName = this.trainNo;
        this.game.spawner.activeTrainNos.add(this.trainNo);
        this.startName = stName; this.isFinalStop = false; this.hasStoppedAtCurrent = false; this.hasDeparted = false;
        this.state = "waiting_start"; this.timer = 60; this.stuckTime = 0;
        this.game.ui.updateBanner(`【運転整理】${stName}の電留線に入れないため、${this.trainNo} (回送) は京都へ向かい、向日町操へ入区します。`, "banner-orange");
        return true;
    };
})();

/** 嵯峨野線の特急 (きのさき・はしだて・まいづる) の名前の列車か */
function saganoExpressName(no) { return /きのさき|はしだて|まいづる/.test(no || ""); }
/* ★利用者の指示 (2026-12): 何かの不具合で嵯峨野線の特急が本線 (京都線) に出てきてしまったときのセーフティーネット。
   西大路で向日町操行きの回送にする (受け持っていた枠は手放し、嵯峨野線の側で出し直せるようにする)。
   西大路から向日町操へは下り (dir -1) で行くので、下りの列車だけ。上りは京都で方向を変えて下りで来たときに掛かる */
function saganoExpressSafetyNet(t) {
    if (isSaganoTrack(t.trackId) || t.dir !== -1 || t.type === "回送" || !saganoExpressName(t.trainNo)) return;
    const b = (t.game.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
    if (!b || !isRealStationBlock(b) || blockStationName(b) !== "西大路") return;
    const g = t.game, sp = g.spawner, old = t.trainNo;
    if (t.saganoSlot) { if (t.saganoSlot.train === t) t.saganoSlot.train = null; t.saganoSlot = null; }
    sp.activeTrainNos.delete(t.trainNo);
    t.dutyName = old;                 // 特急の編成のまま回送する
    t.type = "回送"; t.dest = "向日町操"; t.nextAction = "depot";
    t.saganoVia = false; t.saganoNext = null; t.toMainline = false; t.serviceChange = null;
    t.trainNo = sp.generateTrainNumber("回送", -1, "西大路", t.trackId, "向日町操");
    sp.activeTrainNos.add(t.trainNo);
    g.ui.updateBanner(`【運転整理】嵯峨野線の特急 ${old} が本線に出たため、西大路で ${t.trainNo} (回送) として向日町操へ入区させます。`, "banner-orange");
}

/** 京都の嵯峨野線ホームの中で、空いている番線 (labels の順) へ移す (構内の入換)。移せたら true */
function saganoShiftLane(t, labels) {
    const b = (t.game.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
    if (!b) return false;
    const now = platformLabelOf("京都", t.trackId, b.lanes.indexOf(t));
    if (labels.indexOf(now) >= 0) return true;
    for (const lb of labels) {
        const l = saganoKyotoLane(lb);
        if (l >= 0 && b.lanes[l] === null) {
            freeOwnLane(b.lanes, t);
            b.lanes[l] = t; t.lane = l;
            return true;
        }
    }
    return false;
}

(function () {
    const prev = Train.prototype.checkLogicUpdates;
    Train.prototype.checkLogicUpdates = function () {
        prev.call(this);
        if (this.state === "finished" || this.state === "in_depot") return;
        /* 嵯峨野線の中の列車に、嵯峨野線で着けない行先 (本線の駅) が付いたら直す
           (深夜の行先変更など、本線向けの処理が付けることがある) */
        if (isSaganoTrack(this.trackId) && !this.toMainline && !this.saganoNext && !this.saganoStable && this.type !== "特急") {
            const ok = (this.dir === 1) ? this.dest === "京都"
                                        : (SAGANO_PLACES.indexOf(this.dest) >= 0 || SAGANO_BEYOND.indexOf(this.dest) >= 0);
            if (!ok) this.dest = (this.dir === 1) ? "京都" : "園部";
        }
        saganoExpressSafetyNet(this);
        if (this.currBlockIndex !== saganoLinkIndex()) return;
        /* 本線 (上り外側線) → 京都 30番・31番 (嵯峨野線) */
        if (this.saganoVia && this.dir === 1 && this.trackId === "Up_Out") {
            if (this.attemptTrackSwitch("Sagano_Up", 20)) {
                this.saganoLinkUsed = (this.saganoLinkUsed || 0) + 1;
                this.saganoVia = false;
            }
        }
        /* 京都 30番・31番 (嵯峨野線) → 本線 (下り外側線) */
        if (this.toMainline && this.dir === -1 && this.trackId === "Sagano_Down") {
            if (this.attemptTrackSwitch("Down_Out", 20)) {
                this.saganoLinkUsed = (this.saganoLinkUsed || 0) + 1;
                this.toMainline = false;
            }
        }
    };

    /* 渡り線を使う列車は、京都の 30番・31番 (本線につながる番線) に入れる。はるかは 30番から */
    const prevFind = Train.prototype.findFreeLane;
    Train.prototype.findFreeLane = function (block, toTrack) {
        const st = block && isRealStationBlock(block) ? blockStationName(block) : null;
        if (st === "京都" && isSaganoTrack(toTrack || this.trackId) && (this.saganoVia || this.saganoLinkUsed || this.toMainline)) {
            for (const lb of saganoLinkLabelsFor(this)) {
                const l = saganoKyotoLane(lb);
                if (l >= 0 && block.lanes[l] === null) return l;
            }
            /* ★利用者の指摘 (2026-12): 嵯峨野線の側から京都へ来る向日町操行きの回送などは、30番がはるかのために空けてあり
               31番に特急が居ると、京都の手前でいつまでも止まり、後ろの嵯峨野線の列車がみな詰まっていた
               (嵯峨野線がほぼ見合わせになり、在線が減って普通が本線の 6・7番線から出るなどのおかしな動きになっていた)。
               渡り線の番線に入らないと困るのは本線 (上り外側線) から渡ってくる列車だけ。嵯峨野線の上の列車は
               空いている 32・33番に入り、折り返しのときに 30・31番へ移る (saganoShiftLane) */
            if (isSaganoTrack(this.trackId) && !saganoIsHaruka(this)) {
                for (const lb of ["32", "33"]) {
                    const l = saganoKyotoLane(lb);
                    if (l >= 0 && block.lanes[l] === null) return l;
                }
            }
            return -1;
        }
        const l = prevFind.call(this, block, toTrack);
        /* はるかが来るときは 30番を空けておく。ほかの番線が空いていればそちらへ入れる
           (以前は -1 を返していた。工臨・単機 (種別「臨時」) は既定の選び方で外側の 30番しか候補に挙がらず、
           31〜33番が空いていても京都の手前で何時間も止まっていた。利用者の指摘 2026-12) */
        if (l >= 0 && st === "京都" && isSaganoTrack(this.trackId) && platformLabelOf("京都", this.trackId, l) === "30" &&
            saganoHarukaComing(this.game)) {
            for (const lb of ["31", "32", "33"]) {
                const k = saganoKyotoLane(lb);
                if (k >= 0 && block.lanes[k] === null) return k;
            }
            return -1;
        }
        /* 深夜に 31〜33番が駅泊で埋まっているときは、はるかの終わった 30番に入れる (着いたら園部へ回送) */
        if (l < 0 && st === "京都" && isSaganoTrack(this.trackId) && this.dir === 1) {
            const h = (this.game.currentTime / 3600) % 24;
            const l30 = saganoKyotoLane("30");
            if ((h >= 23.0 || h < 5.0) && l30 >= 0 && block.lanes[l30] === null && !saganoHarukaComing(this.game)) return l30;
        }
        return l;
    };

    /* 京都の嵯峨野線ホームで出す列車の番線の希望 (生成のときだけ。GameSystem.addTrain の下で付ける) */
    const prevPick = pickRouteLane;
    pickRouteLane = function (block, stName, trackId, mode, type, hour, outer) {
        const want = globalThis.__saganoLaneWant;
        if (want && stName === "京都" && isSaganoTrack(trackId)) {
            for (const lb of want) {
                const l = saganoKyotoLane(lb);
                if (l >= 0 && block.lanes[l] === null) return l;
            }
            return -1;
        }
        return prevPick(block, stName, trackId, mode, type, hour, outer);
    };

    /* 本線へ戻る列車 (はるか・回送) は、嵯峨野線の上で本線の行先を持っていてよい。
       本線から 30番へ向かう列車は京都へ着ける (行先の見張り js/27-operations.js の fixUnreachableDest に直させない) */
    const prevReach = OperationsManager.prototype.canReach;
    OperationsManager.prototype.canReach = function (train) {
        if (train && ((train.toMainline && train.trackId === "Sagano_Down") || train.saganoStable ||
                      (train.saganoVia && train.trackId === "Up_Out"))) return true;
        return prevReach.call(this, train);
    };
})();

/* 京都の嵯峨野線ホームの番線の使い分け (STATION_PLATFORM_USE。platKey で「京都 嵯峨野線」を引く)。
   30番は はるか (渡り線から入る列車は findFreeLane で 30・31番に入れる)。
   普通・快速は 32・33番を先に使い、満線のときだけ 31番 (深夜に 31〜33番が駅泊で埋まったときは 30番)。特急は 33・32番から (本線へ返す回送は 31・30番へ移る) */
STATION_PLATFORM_USE[SAGANO_KYOTO_KEY] = {
    "普通": { normal: ["32", "33", "31"] },
    "快速": { normal: ["32", "33", "31"] },
    "特急": { normal: ["33", "32", "31"] },
    "回送": { normal: ["31", "32", "33"] },
    // 工臨・単機・検測などの事業用列車 (本線との行き来は 31番から。30番ははるかに空けておく)
    "臨時": { normal: ["31", "32", "33", "30"] }
};

/* ------------------------------------------------------------------ 京都の発車の枠 (時刻表)

   1日ぶんの枠を日ごとに作る。枠 = { at (秒), type, dest, exp, name, train (受け持つ列車), done } */
Spawner.prototype.saganoSlotsOf = function (day) {
    this.saganoSlotDays = this.saganoSlotDays || {};
    if (this.saganoSlotDays[day]) return this.saganoSlotDays[day];
    for (const k in this.saganoSlotDays) if (Number(k) < day - 1) delete this.saganoSlotDays[k];   // 古い日の枠は捨てる
    const no = { "きのさき": 1, "はしだて": 1 };
    const list = saganoTimetable().map(e => {
        const s = { at: day * 86400 + e.h * 3600 + e.m * 60, type: e.type, dest: e.dest, exp: e.exp,
                    ureshi: e.ureshi, train: null, done: false, nextTry: 0 };
        if (e.exp) { s.name = `${e.exp}${no[e.exp]}号`; no[e.exp] += 2; }
        else s.want8 = saganoWant8(e.type, e.h + e.m / 60);
        return s;
    });
    return (this.saganoSlotDays[day] = list);
};
/** 枠を受け持っている列車 (受け持ちが外れていれば null) */
function saganoSlotHolder(s) {
    const t = s.train;
    return (t && t.state !== "finished" && t.saganoSlot === s) ? t : null;
}
/** 京都に着いた列車が受け持てる、次の空いた枠 (exp … 特急の枠か)。lead は今から何秒後以降か */
Spawner.prototype.saganoNextSlot = function (exp, minLead, maxLead) {
    const now = this.game.currentTime;
    const day = Math.floor(now / 86400);
    for (const d of [day, day + 1]) {
        for (const s of this.saganoSlotsOf(d)) {
            if (s.done || saganoSlotHolder(s) || (!!s.exp) !== exp || s.at - now < minLead) continue;
            if (maxLead !== undefined && s.at - now > maxLead) return null;
            return s;
        }
    }
    return null;
};
/** 京都の嵯峨野線ホームに居る列車に、枠の列車番号・種別・行先を付けて発車を待たせる */
function saganoTakeSlot(t, s) {
    const g = t.game, sp = g.spawner;
    sp.activeTrainNos.delete(t.trainNo);
    const oldDuty = t.dutyName;
    t.type = s.type;
    t.dest = s.dest;
    t.trainNo = s.exp ? s.name : sp.generateTrainNumber(s.type, -1, "京都", "Sagano_Down", s.dest);
    t.dutyName = t.trainNo;
    sp.activeTrainNos.add(t.trainNo);
    t.ureshi = !!s.ureshi;
    t.startName = "京都";
    t.nextAction = s.exp ? "remove" : "turnback";
    t.saganoSlot = s; s.train = t; t.saganoLastSlot = s;
    t.saganoLinkUsed = 0; t.toMainline = false;   // 嵯峨野線の列車に戻る (次に京都へ来るとき 30・31番に縛らない)
    t.saganoStable = false;
    t.serviceChange = null;
    t.state = "waiting_start";
    t.timer = Math.max(60, s.at - g.currentTime);
    t.hasDeparted = false; t.hasStoppedAtCurrent = false; t.isFinalStop = false; t.stuckTime = 0; t.delayTime = 0;
    // 種別が変わっても同じ規則 (嵯峨野線の普通・快速 / 特急の専用編成) なので編成はそのまま。合わなければ差し替える
    if (!g.fleet.canServe(t.vehicles, "京都", t.type, "Sagano_Down", t.dest, t.dutyName)) {
        const v = g.fleet.reassign("京都", t.type, "Sagano_Down", t.dest, t.dutyName || oldDuty, t.vehicles);
        if (v && v.length) t.vehicles = v;
    }
    saganoAdjustCars(t, s);
}
/** 京都の嵯峨野線ホームで向きを変える (着いた番線のまま、梅小路京都西方へ向く) */
function saganoTurnAtKyoto(t) {
    return t.dir === -1 || t.game.ops.moveToOppositeTrack(t, "京都", -1);
}
/** 京都に駅泊している列車 (31〜33番) */
function saganoKyotoStabled(g) {
    return g.trains.filter(o => o.state !== "finished" && o.saganoStable && saganoAtKyoto(o));
}

/* ------------------------------------------------------------------ 京都の嵯峨野線ホームでの折り返し

   ・はるか・本線との回送 (saganoNext) … ここで方向を変えて次の区間に入る
   ・特急 … 次の下りの特急の枠 (90分以内) を受け持つ。無ければ渡り線を通って向日町操へ回送
   ・普通・快速 … 次の空いた枠 (75分以内) を受け持つ。深夜 (枠が翌朝) は 31〜33番で駅泊。
                 どちらも無ければ (枠より列車が多い) 園部の電留線へ回送する
   京都の嵯峨野線ホームから京都駅の南側の留置線 (DEPOTS["京都"]) へは入れないので、
   折り返しの処理のあいだは京都の留置線を隠す。 */
(function () {
    const prev = Train.prototype.executeTurnBack;
    Train.prototype.executeTurnBack = function () {
        const g = this.game;
        const blks = g.trackMgr.blocks[this.trackId];
        const blk = blks ? blks[this.currBlockIndex] : null;
        const stName = blk ? blockStationName(blk) : "";
        /* 本線の京都に着いてしまった (渡り線の番線が空かなかった) はるか・回送は、本線の扱いのまま終える */
        if (!isSaganoTrack(this.trackId) && stName === "京都" && (this.saganoVia || this.saganoNext)) {
            this.saganoVia = false; this.saganoNext = null;
        }
        /* 快速は園部で折り返して上りの快速になる (上りも 1本/時ほど。以前は半分を普通にしていて、上りの快速がほとんど走らなかった) */
        if (!isSaganoTrack(this.trackId) || stName !== "京都") return prev.call(this);
        const now = g.currentTime, h = (now / 3600) % 24;
        const sp = g.spawner;

        const nx = this.saganoNext;
        if (nx) {
            if (nx.toMainline || nx.haruka) {
                if (!saganoShiftLane(this, saganoLinkLabelsFor(this))) { this.timer = 30; return; }
            }
            /* 嵯峨野線に入れない編成 (207系・321系など) の回送は、嵯峨野線へ入れずに本線へ返す */
            if (!nx.toMainline && !nx.haruka && !nx.slot && !saganoStockOk(this.vehicles)) {
                if (!saganoShiftLane(this, saganoLinkLabelsFor(this))) { this.timer = 30; return; }
                nx.type = "回送"; nx.dest = "向日町操"; nx.nextAction = "depot"; nx.toMainline = true;
            }
            if (!saganoTurnAtKyoto(this)) { this.timer = 30; return; }
            this.saganoNext = null;
            if (nx.slot && !saganoSlotHolder(nx.slot) && !nx.slot.done) {
                saganoTakeSlot(this, nx.slot);
                g.ui.updateBanner(`【嵯峨野線】送り込みの回送が京都 ${stabledPlatformLabel(this)}で方向を変え、${this.trainNo} (${this.dest}行き) になります。`, "banner-blue");
                return;
            }
            sp.activeTrainNos.delete(this.trainNo);
            const oldName = this.trainNo;
            if (nx.haruka) {
                this.type = "特急"; this.dest = "関西空港";   // 新大阪から線路図の外へ (BEYOND_LINE_END)
                this.trainNo = `はるか${sp.tokkyuNext("はるか", "down")}号`;
                this.nextAction = "depot"; this.toMainline = true;
                sp.harukaTurnAt = now;
            } else if (nx.slot) {
                // 受け持つはずの枠がもう埋まっている送り込み回送は、向日町操へ戻る
                if (!saganoShiftLane(this, saganoLinkLabelsFor(this))) { this.saganoNext = nx; this.timer = 30; return; }
                this.type = "回送"; this.dest = "向日町操"; this.nextAction = "depot"; this.toMainline = true;
                this.trainNo = sp.generateTrainNumber("回送", -1, "京都", this.trackId, "向日町操");
            } else {
                this.type = nx.type;
                this.dest = nx.dest;
                this.trainNo = sp.generateTrainNumber(nx.type, -1, "京都", this.trackId, nx.dest);
                this.nextAction = nx.nextAction || "depot";
                if (nx.toMainline) this.toMainline = true;
            }
            this.dutyName = (this.type === "回送" && expressKeyFromName(this.dutyName)) ? this.dutyName : this.trainNo;
            sp.activeTrainNos.add(this.trainNo);
            this.startName = "京都";
            this.state = "waiting_start"; this.timer = nx.haruka ? 600 + Math.random() * 600 : 300;
            this.hasDeparted = false; this.hasStoppedAtCurrent = false; this.isFinalStop = false; this.stuckTime = 0;
            g.ui.updateBanner(`【嵯峨野線】${oldName} は京都 ${stabledPlatformLabel(this)}で方向を変え、${this.trainNo} (${this.type} ${this.dest}行き) として発車します。`, "banner-blue");
            return;
        }

        /* 運用を終えて車両所へ入る列車 (故障で回送になった列車・修繕の入場など) は、
           30・31番から渡り線を通って向日町操 (吹田総合車両所京都支所) へ回送する */
        if (this.nextAction === "depot" && this.type !== "特急" && !saganoIsHaruka(this) && !this.saganoNoRoute) {
            if (!saganoShiftLane(this, saganoLinkLabelsFor(this))) {
                this.saganoDepotWait = (this.saganoDepotWait || 0) + 1;
                if (this.saganoDepotWait < 20) { this.timer = 30; return; }
                this.saganoNoRoute = true;          // 30・31番が空かない … 園部の電留線へ (下の処理)
            } else {
                if (!saganoTurnAtKyoto(this)) { this.timer = 30; return; }
                sp.activeTrainNos.delete(this.trainNo);
                const old = this.trainNo;
                this.type = "回送"; this.dest = "向日町操"; this.nextAction = "depot"; this.toMainline = true;
                this.trainNo = sp.generateTrainNumber("回送", -1, "京都", this.trackId, "向日町操");
                this.dutyName = this.trainNo;
                sp.activeTrainNos.add(this.trainNo);
                this.startName = "京都"; this.saganoDepotWait = 0;
                this.state = "waiting_start"; this.timer = 300;
                this.hasDeparted = false; this.hasStoppedAtCurrent = false; this.isFinalStop = false; this.stuckTime = 0;
                this.saganoToDepot = "向日町操";
                g.ui.updateBanner(`【嵯峨野線】${old} は京都 ${stabledPlatformLabel(this)}で方向を変え、${this.trainNo} として向日町操へ入区します。`, "banner-blue");
                return;
            }
        }

        if (this.type === "特急") {
            const s = sp.saganoNextSlot(true, 480, 5400);
            if (s) {
                if (!saganoTurnAtKyoto(this)) { this.timer = 30; return; }
                saganoTakeSlot(this, s);
                return;
            }
            // 折り返す下りが無い … 30番・31番へ移って、渡り線から向日町操へ回送 (夜を明かす)
            if (!saganoShiftLane(this, saganoLinkLabelsFor(this))) { this.timer = 60; return; }
            if (!saganoTurnAtKyoto(this)) { this.timer = 30; return; }
            sp.activeTrainNos.delete(this.trainNo);
            const old = this.trainNo;
            this.dutyName = old;            // 特急の運用名を残す (特急の編成のまま回送する)
            this.type = "回送"; this.dest = "向日町操"; this.nextAction = "depot"; this.toMainline = true;
            this.trainNo = sp.generateTrainNumber("回送", -1, "京都", this.trackId, "向日町操");
            sp.activeTrainNos.add(this.trainNo);
            this.startName = "京都";
            this.state = "waiting_start"; this.timer = 600;
            this.hasDeparted = false; this.hasStoppedAtCurrent = false; this.isFinalStop = false; this.stuckTime = 0;
            g.ui.updateBanner(`【嵯峨野線】${old} は京都で運用を終え、${this.trainNo} として向日町操へ回送します。`, "banner-blue");
            return;
        }

        const local = this.vehicles && this.vehicles.length &&
                      g.fleet.canServe(this.vehicles, "京都", "普通", "Sagano_Down", "園部", null);
        if (local && this.nextAction !== "depot") {
            const s = sp.saganoNextSlot(false, 240);
            const lead = s ? s.at - now : Infinity;
            if (s && lead <= 40 * 60) {
                if (!saganoTurnAtKyoto(this)) { this.timer = 30; return; }
                saganoTakeSlot(this, s);
                return;
            }
            /* 深夜 (次の枠が翌朝) … 31〜33番で朝まで駅泊し、その枠の始発になる */
            const night = (h >= 22.5 || h < 4.5);
            const lb = platformLabelOf("京都", this.trackId, blk.lanes.indexOf(this));
            if (s && night && saganoKyotoStabled(g).length < SAGANO_KYOTO_STABLE_MAX && SAGANO_KYOTO_STABLE_LANES.indexOf(lb) >= 0) {
                if (!saganoTurnAtKyoto(this)) { this.timer = 30; return; }
                saganoStableAtKyoto(this, s, false);
                return;
            }
            /* 受け持つ枠が無い (枠より列車が多い・深夜で駅泊が埋まっている) … 園部の電留線へ回送 */
            if (!saganoTurnAtKyoto(this)) { this.timer = 30; return; }
            sp.activeTrainNos.delete(this.trainNo);
            const old = this.trainNo;
            this.type = "回送"; this.dest = "園部"; this.nextAction = "depot";
            this.trainNo = sp.generateTrainNumber("回送", -1, "京都", this.trackId, "園部");
            this.dutyName = this.trainNo;
            sp.activeTrainNos.add(this.trainNo);
            this.startName = "京都";
            this.state = "waiting_start"; this.timer = 300;
            this.hasDeparted = false; this.hasStoppedAtCurrent = false; this.isFinalStop = false; this.stuckTime = 0;
            this.saganoToDepot = "園部";
            g.ui.updateBanner(`【嵯峨野線】${old} は京都で運用を終え、${this.trainNo} として園部の電留線へ回送します。`, "banner-blue");
            return;
        }
        const save = DEPOTS["京都"];
        delete DEPOTS["京都"];
        try { return prev.call(this); }
        finally { DEPOTS["京都"] = save; }
    };
})();

/* 京都の嵯峨野線ホームの駅泊は 2本まで、33番・32番だけ (31番・30番は朝の発着に空けておく。
   以前は 31〜33番の3本で、朝まで番線が埋まって列車が出入りできなくなった) */
const SAGANO_KYOTO_STABLE_MAX = 2;
const SAGANO_KYOTO_STABLE_LANES = ["33", "32"];
/** 京都の 32・33番で朝まで駅泊させる (枠 s の 15分前に列車番号を付ける) */
function saganoStableAtKyoto(t, s, initial) {
    const g = t.game;
    const oldNo = t.trainNo;
    g.spawner.activeTrainNos.delete(t.trainNo);
    t.type = "留置"; t.trainNo = ""; t.dutyName = "";
    t.dest = s.dest; t.startName = "京都";
    t.saganoStable = true; t.saganoSlot = s; s.train = t;
    t.serviceChange = null; t.nextAction = "turnback";
    t.state = "waiting_start"; t.timer = Math.max(60, s.at - g.currentTime);
    t.hasDeparted = false; t.hasStoppedAtCurrent = false; t.isFinalStop = false; t.stuckTime = 0; t.delayTime = 0;
    g.ops.stats.stabled = (g.ops.stats.stabled || 0) + 1;
    if (!initial) g.ui.updateBanner(`【夜間留置】${oldNo} は京都 (嵯峨野線) で運用を終え、編成 ${t.vehicles.map(v => v.fullId).join("+")} は` +
                                    `${stabledPlatformLabel(t)}で朝まで留置します (翌朝 ${stabledClock((s.at / 3600) % 24)} 発に充当)。`, "banner-blue");
}

/* 京都の嵯峨野線ホームから京都駅の留置線へは入れない。入区の代わりに折り返しの処理へ回し、
   (留置線を隠したうえで) 園部の電留線へ回送する */
(function () {
    const prev = Train.prototype.enterDepot;
    Train.prototype.enterDepot = function (stName) {
        if (isSaganoTrack(this.trackId) && stName === "京都") {
            this.nextAction = "depot";
            this.state = "turning_back";
            return;
        }
        return prev.call(this, stName);
    };
})();

/* ------------------------------------------------------------------ 行先 */
function saganoContext(startName, trackId) {
    return isSaganoTrack(trackId) || SAGANO_PLACES.indexOf(startName) >= 0;
}
/** 嵯峨野線の中で dir の向きに startName より先にある駅か (京都は上りの終点) */
function saganoAhead(startName, dest, dir) {
    if (dest === "京都") return dir === 1 && startName !== "京都";
    if (SAGANO_BEYOND.indexOf(dest) >= 0) return dir === -1;
    const a = STATION_MAP[startName], b = STATION_MAP[dest];
    if (a === undefined || b === undefined || SAGANO_PLACES.indexOf(dest) < 0) return false;
    return (b - a) * dir > 0;
}
(function () {
    const prevDest = Spawner.prototype.getDestination;
    Spawner.prototype.getDestination = function (type, dir, startName, trackId) {
        if (!saganoContext(startName, trackId)) return prevDest.call(this, type, dir, startName, trackId);
        let opts;
        // 京都発の下りは時刻表の枠で行先を決める。ここは枠を通らないとき (運転整理など) の受け皿 (時刻表の比率)
        if (dir === 1) opts = [{ d: "京都", w: 100 }];
        else if (type === "快速" || type === "特急") opts = [{ d: "園部", w: 100 }];
        else if (startName === "京都") opts = [{ d: "嵯峨嵐山", w: 10 }, { d: "亀岡", w: 42 }, { d: "園部", w: 48 }];
        else if (startName === "嵯峨嵐山") opts = [{ d: "亀岡", w: 45 }, { d: "園部", w: 55 }];
        else opts = [{ d: "園部", w: 100 }];
        return this.sanitizeDestination(this.weightedRandom(opts), dir, startName, type, trackId);
    };
    const prevSan = Spawner.prototype.sanitizeDestination;
    Spawner.prototype.sanitizeDestination = function (dest, dir, startName, type, trackId) {
        if (!saganoContext(startName, trackId) && SAGANO_PLACES.indexOf(dest) < 0)
            return prevSan.call(this, dest, dir, startName, type, trackId);
        if (!dest) return dest;
        if (saganoContext(startName, trackId) || startName === "京都") {
            if (saganoAhead(startName, dest, dir)) return dest;
            return this.fallbackTerminal(dir, startName, trackId);
        }
        // 本線の列車に嵯峨野線の行先は付けない (京都で方向転換が要る)
        return this.fallbackTerminal(dir, startName, trackId);
    };
    const prevFb = Spawner.prototype.fallbackTerminal;
    Spawner.prototype.fallbackTerminal = function (dir, startName, trackId) {
        if (!saganoContext(startName, trackId)) return prevFb.call(this, dir, startName, trackId);
        if (dir === 1) return "京都";
        const here = STATION_MAP[startName];
        const c = ["嵯峨嵐山", "亀岡", "園部"].filter(n => here === undefined || STATION_MAP[n] < here);
        return c.length ? c[0] : "園部";
    };
})();

/* ------------------------------------------------------------------ 両数

   快速は 4両・6両・8両、普通はふだん 4両 (朝夕のラッシュは 6両・8両もある)。
   嵯峨野線の規則 (js/24-service-rules.js の "sagano") は 4両以上なので、京都で枠を受け持つときに
   増結・解結して寄せる (京都の 31〜33番での増解結。足す 4両は京都支所の在庫から)。
     ・快速 … 8両にする割合 ラッシュ 6割・それ以外 4割 (6両の編成はそのまま)
     ・普通 … ラッシュは 2割で 8両。それ以外は 4両 (8両で着いたら 4両を切り離す) */
function saganoWant8(type, h) {
    const rush = (h >= 6.5 && h < 9.0) || (h >= 17.0 && h < 19.5);
    return Math.random() < (type === "快速" ? (rush ? 0.6 : 0.4) : (rush ? 0.2 : 0));
}
function saganoAdjustCars(t, s) {
    if (s.exp || !t.vehicles || !t.vehicles.length) return;
    const g = t.game, fl = g.fleet;
    const cars = t.vehicles.reduce((a, v) => a + v.cars, 0);
    try {
        if (cars === 4 && s.want8) {
            const prof = fl.profileFor("京都", s.type, "Sagano_Down", s.dest, t.trainNo);
            const add = fl.findOne(fleetHomeOf("京都"), prof, 4, t.vehicles, true, false);
            if (add) t.vehicles.push(add[0]);
        } else if (cars === 8 && !s.want8 && t.vehicles.length === 2) {
            fl.release("京都", [t.vehicles.pop()]);
        } else if (cars === 6 && s.type === "普通" && !s.want8 && !((s.at / 3600) % 24 >= 6.5 && (s.at / 3600) % 24 < 9.0) &&
                   !((s.at / 3600) % 24 >= 17.0 && (s.at / 3600) % 24 < 19.5)) {
            // ラッシュ以外の普通は 4両。6両で着いたら京都で 4両の編成に差し替える
            const prof = fl.profileFor("京都", s.type, "Sagano_Down", s.dest, t.trainNo);
            const four = fl.findOne(fleetHomeOf("京都"), prof, 4, t.vehicles, true, false, true);
            if (four) { fl.release("京都", t.vehicles.splice(0, t.vehicles.length)); t.vehicles.push(four[0]); }
        }
    } catch (e) { /* 増解結できなければそのまま */ }
}

/* ------------------------------------------------------------------ 列車の生成

   ・京都発の下り … 時刻表の枠 (SAGANO_KYOTO_TT)。京都に着いた上りが受け持たなかった枠は、
     5分前に京都の 31〜33番で新しく出す。特急の枠は 40分前に向日町操から送り込み回送を出す
     (受け持つ上りの特急が近くに居ないとき)。
   ・上りの特急 … 下りの特急の枠の 70分前に園部より先 (線路図の外) から入る (京都で折り返して枠を受け持つ)。
     夜は京都で終わる上りがあり、向日町操へ回送して夜を明かす。
   ・普通 園部発 (上り) … 朝だけ園部の電留線から出区 (昼以降は折り返しの列車で足りる)。 */
const SAGANO_EXPRESS_NIGHT = [{ name: "きのさき", h: 21.3 }, { name: "はしだて", h: 22.2 }];
Spawner.prototype.checkSaganoSpawns = function (ct) {
    const H = 3600, h = (ct / H) % 24;
    const day = Math.floor(ct / 86400);
    const g = this.game;
    if (this.saganoDay !== day) {
        this.saganoDay = day;
        const base = day * 86400;
        this.nextSaganoUp = base + 4.85 * H + Math.random() * 300;
        this.saganoUpNo = { "きのさき": 2, "はしだて": 2 };
        this.saganoExpUps = this.saganoSlotsOf(day).filter(s => s.exp).slice(1)
            .map(s => ({ at: s.at - 70 * 60, name: s.exp, slot: s, done: false }))
            .concat(SAGANO_EXPRESS_NIGHT.map(e => ({ at: base + e.h * H, name: e.name, slot: null, done: false })));
        this.saganoDeadheads = [
            { at: base + 10.25 * H, done: false, kind: "in" },    // 向日町操 → 京都 (渡り線) → 園部
            { at: base + 14.75 * H, done: false, kind: "out" }    // 園部 → 京都 (渡り線) → 向日町操
        ];
    }
    // 起動の朝: 京都の 31〜33番に夜を明かした編成を置く (けさの始発の枠に充てる)
    if (!this.saganoDay1) { this.saganoDay1 = true; this.saganoPlaceInitial(ct); }
    this.saganoSlotStep(ct);
    this.saganoRelieve(ct);

    if (!ttInService("sagano", h)) return;
    const head = (trackId, st) => {
        const b = stationBlockOn(g, trackId, st);
        return b && b.lanes.some(l => l === null);
    };
    // 普通 園部発 (上り。園部の電留線から出区)。朝だけ
    if (ct >= this.nextSaganoUp) {
        if (h < 8.0 && !ttOverBudget(g, "sagano", "普通")) {
            g.addTrain({ type: "普通", dir: 1, trackId: "Sagano_Up", dest: "京都", startName: "園部", nextAction: "turnback" });
            this.nextSaganoUp = ct + ((h >= 6.5) ? 1200 : 1500);
        } else this.nextSaganoUp = ct + 600;
    }
    // 上りの特急 (園部より先から入る)
    for (const u of this.saganoExpUps) {
        if (u.done || ct < u.at) continue;
        if (ct > u.at + 1800) { u.done = true; continue; }
        if (!head("Sagano_Up", "園部")) continue;
        const name = `${u.name}${this.saganoUpNo[u.name]}号`;
        this.saganoUpNo[u.name] += 2;
        g.addTrain({ type: "特急", dir: 1, trackId: "Sagano_Up", dest: "京都", startName: "園部", name: name, nextAction: "turnback" });
        if (u.slot) u.slot.feeder = name;
        u.done = true;
    }
    // 回送 (京都の梅小路方の渡り線を通る編成の入れ替え)
    for (const d of this.saganoDeadheads) {
        if (d.done || ct < d.at) continue;
        if (ct > d.at + 3600) { d.done = true; continue; }
        if (d.kind === "in") {
            /* 嵯峨野線へ入る回送なので、京都支所の 221系・223系を先に選んでおく
               (向日町操の予備車には明石支所の 207系・321系も居る。それを使うと嵯峨野線に入ってしまう) */
            const no = this.generateTrainNumber("回送", 1, "向日町操", "Up_Out", "京都");
            const vs = g.fleet.assign("向日町操", "普通", "Sagano_Down", "園部", no, { noBorrow: true });
            if (!vs || !vs.length || !saganoStockOk(vs)) { if (vs && vs.length) g.fleet.release("向日町操", vs); d.at = ct + 600; continue; }
            const ok = g.addTrain({ type: "回送", dir: 1, trackId: "Up_Out", dest: "京都", startName: "向日町操", nextAction: "sagano_turn",
                                    name: no, vehicles: vs,
                                    saganoVia: true, saganoNext: { type: "回送", dest: "園部", nextAction: "depot" } });
            if (ok !== false) d.done = true;
        } else {
            const ok = g.addTrain({ type: "回送", dir: 1, trackId: "Sagano_Up", dest: "京都", startName: "園部", nextAction: "sagano_turn",
                                    name: this.generateTrainNumber("回送", 1, "園部", "Sagano_Up", "京都"),
                                    saganoNext: { type: "回送", dest: "向日町操", nextAction: "depot", toMainline: true } });
            if (ok !== false) d.done = true;
        }
    }
};

/** 枠の見張り: 受け持つ列車の発車・駅泊の列車への列車番号の付与・受け持ちの無い枠の生成 */
Spawner.prototype.saganoSlotStep = function (ct) {
    const g = this.game;
    const kb = saganoKyotoBlock(g, "Sagano_Down");
    if (!kb) return;
    const day = Math.floor(ct / 86400);
    for (const d of [day - 1, day]) {
        const list = (this.saganoSlotDays && this.saganoSlotDays[d]) ? this.saganoSlotDays[d] : (d === day ? this.saganoSlotsOf(d) : null);
        if (!list) continue;
        for (const s of list) {
            if (s.done) continue;
            const t = saganoSlotHolder(s);
            if (t) {
                // 京都を出た (嵯峨野線の下りで京都より先へ進んだ)
                if (t.trackId === "Sagano_Down" && t.currBlockIndex !== kb.index && t.hasDeparted) {
                    s.done = true; s.departedAt = ct; t.saganoSlot = null;
                    continue;
                }
                if (t.saganoStable && ct >= s.at - 900) saganoTakeSlot(t, s);
                continue;
            }
            if (ct > s.at + 1800) { s.done = true; s.missed = true; continue; }
            if (ct < s.nextTry) continue;
            if (s.exp) {
                /* 特急の枠 … 40分前に、受け持つ上りの特急 (feeder) が近くに居なければ向日町操から送り込む */
                if (!s.deadhead && ct >= s.at - 2400 && ct < s.at - 600) {
                    const feeder = s.feeder && g.trains.find(o => o.state !== "finished" && o.trainNo === s.feeder && isSaganoTrack(o.trackId));
                    const waiting = g.trains.some(o => o.state !== "finished" && o.type === "特急" && !o.saganoSlot &&
                                                       !/はるか/.test(o.trainNo) && saganoAtKyoto(o) && o.dir === 1);
                    if (!feeder && !waiting) {
                        s.nextTry = ct + 120;
                        const no = this.generateTrainNumber("回送", 1, "向日町操", "Up_Out", "京都");
                        const ok = g.addTrain({ type: "回送", dir: 1, trackId: "Up_Out", dest: "京都", startName: "向日町操",
                                                nextAction: "sagano_turn", name: no, dutyName: s.name,
                                                saganoVia: true, saganoNext: { slot: s } });
                        if (ok !== false) s.deadhead = no;
                    }
                }
                if (ct >= s.at - 300) this.saganoSpawnSlot(s, ct);
            } else if (ct >= s.at - 300) {
                this.saganoSpawnSlot(s, ct);
            }
        }
    }
};

/** 京都の嵯峨野線ホームが満線で、上りが手前で待っているとき、発車まで間のある列車 (駅泊を含む) を園部へ回送して番線を空ける */
Spawner.prototype.saganoRelieve = function (ct) {
    const g = this.game;
    if (ct < (this.saganoRelieveNext || 0)) return;
    this.saganoRelieveNext = ct + 60;
    const kb = saganoKyotoBlock(g, "Sagano_Up");
    if (!kb) return;
    const free = ["31", "32", "33"].some(lb => { const l = saganoKyotoLane(lb); return l >= 0 && kb.lanes[l] === null; });
    if (free) { this.saganoFullSince = null; return; }
    const blks = g.trackMgr.blocks["Sagano_Up"];
    let waiting = false;
    for (let k = 1; k <= 3; k++) {
        const b = blks[kb.index - k];
        if (b && b.lanes.some(o => o && o.dir === 1 && (o.state !== "running" || o.stuckTime > 60))) waiting = true;
    }
    if (!waiting) { this.saganoFullSince = null; return; }
    if (this.saganoFullSince === null || this.saganoFullSince === undefined) this.saganoFullSince = ct;
    if (ct - this.saganoFullSince < 240) return;
    // 発車まで いちばん間のある普通・快速・駅泊 (6分以上先) を選ぶ
    let best = null, bestLead = 360;
    for (const o of kb.lanes) {
        if (!o || o.dir !== -1 || o.state !== "waiting_start" || saganoIsHaruka(o) || o.type === "特急" || o.toMainline) continue;
        const s = o.saganoSlot;
        // 快速・特急の枠を受け持つ列車は回送にしない (枠が普通に化けて快速が減っていた。2026-12)
        if (s && (s.type === "快速" || s.type === "特急" || o.type === "快速")) continue;
        const lead = s ? s.at - ct : o.timer;
        if (lead > bestLead) { bestLead = lead; best = o; }
    }
    if (!best) return;
    const s = best.saganoSlot;
    if (s) { s.train = null; best.saganoSlot = null; }
    g.spawner.activeTrainNos.delete(best.trainNo);
    const old = best.trainNo || "留置の編成";
    best.saganoStable = false;
    best.type = "回送"; best.dest = "園部"; best.nextAction = "depot";
    best.trainNo = this.generateTrainNumber("回送", -1, "京都", best.trackId, "園部");
    best.dutyName = best.trainNo;
    g.spawner.activeTrainNos.add(best.trainNo);
    best.timer = 30; best.hasDeparted = false;
    this.saganoFullSince = null;
    this.saganoRelieved = (this.saganoRelieved || 0) + 1;
    g.ui.updateBanner(`【嵯峨野線】京都の嵯峨野線ホームが満線のため、${old} を ${best.trainNo} として園部へ回送し番線を空けます。`, "banner-orange");
};

/* 枠を受け持って京都の嵯峨野線ホームから出る列車は、枠の時刻になったら前が空いていれば出す。
   発車の間隔の調整 (団子を作らない・始発駅から続けて出さない・同じ駅の優等列車に譲る) は、
   時刻表の枠どおりに出る列車には要らない。以前は 30分先に出る特急・はるかが同じホームで待っているだけで
   普通・快速が譲って 7分 (強制発車の閾値) 以上待ち、(発車してからホームのブロックを出るまでも同じ判定を通る)京都発の遅れの中央値が 9〜14分になっていた (利用者の指摘 2026-12) */
(function () {
    const prev = Train.prototype.checkHold;
    Train.prototype.checkHold = function (isStarting) {
        if (isStarting && this.saganoSlot && this.trackId === "Sagano_Down" && saganoAtKyoto(this))
            return prev.call(this, false);
        return prev.call(this, isStarting);
    };
})();

/** 受け持つ列車の居ない枠の列車を、京都の嵯峨野線ホームで出す */
Spawner.prototype.saganoSpawnSlot = function (s, ct) {
    const g = this.game;
    s.nextTry = ct + 60;
    const name = s.exp ? s.name : this.generateTrainNumber(s.type, -1, "京都", "Sagano_Down", s.dest);
    let vs = g.fleet.assign("京都", s.type, "Sagano_Down", s.dest, name, { noBorrow: true });
    if (!vs || !vs.length) vs = g.fleet.assign("京都", s.type, "Sagano_Down", s.dest, name, null);
    if (!vs || !vs.length) return false;
    const ok = g.addTrain({ type: s.type, dir: -1, trackId: "Sagano_Down", dest: s.dest, startName: "京都", name: name,
                            nextAction: s.exp ? "remove" : "turnback", vehicles: vs,
                            saganoLane: s.exp ? ["33", "32", "31"] : ["32", "33", "31"] });
    if (ok === false) return false;
    const t = g.trains.find(o => o.state !== "finished" && o.trainNo === name && saganoAtKyoto(o));
    if (!t) return false;
    saganoTakeSlot(t, s);
    return true;
};

/** 起動の朝 (1日目の 4時): 京都の 31〜33番に夜を明かした編成を置き、けさの最初の枠に充てる */
Spawner.prototype.saganoPlaceInitial = function (ct) {
    const g = this.game;
    const h = (ct / 3600) % 24;
    if (h < 3.5 || h >= 4.5 || globalThis.__NO_STATION_STABLING || globalThis.__NO_DAY1_STABLING) return;
    const kb = saganoKyotoBlock(g, "Sagano_Down");
    if (!kb) return;
    const slots = this.saganoSlotsOf(Math.floor(ct / 86400)).filter(s => !s.exp && !s.done && !saganoSlotHolder(s));
    let k = 0;
    for (const lb of SAGANO_KYOTO_STABLE_LANES.slice(0, SAGANO_KYOTO_STABLE_MAX)) {
        const s = slots[k];
        const lane = saganoKyotoLane(lb);
        if (!s || lane < 0 || kb.lanes[lane]) continue;
        const vs = g.fleet.assign("京都", "普通", "Sagano_Down", s.dest, "", null);
        if (!vs || !vs.length) break;
        const t = new Train({ type: "回送", dir: -1, trackId: "__day1__", startName: "京都", dest: s.dest, name: "留置" }, g);
        t.vehicles = vs;
        t.trackId = "Sagano_Down"; t.currBlockIndex = kb.index; t.lane = lane; kb.lanes[lane] = t;
        g.spawner.activeTrainNos.delete(t.trainNo);
        g.trains.push(t);
        saganoStableAtKyoto(t, s, true);
        k++;
    }
    g.ops.stats.stabledDay1 = (g.ops.stats.stabledDay1 || 0) + k;
};

(function () {
    const prev = Spawner.prototype.update;
    Spawner.prototype.update = function (currentTime) {
        const r = prev.call(this, currentTime);
        try { this.checkSaganoSpawns(currentTime); } catch (e) { console.error("嵯峨野線の生成: " + e + " " + (e.stack || "")); }
        return r;
    };
})();

/* 生成のときに渡した嵯峨野線の印 (saganoVia / saganoNext / toMainline) を列車に移す。
   留置場で出区を待つ列車は、出区してから効くように出区の設定にも持たせる。
   京都の嵯峨野線ホームで出す列車の番線 (saganoLane・本線へ出るはるかは 30・31番) は、生成のあいだだけ希望を付ける。 */
(function () {
    const prev = GameSystem.prototype.addTrain;
    GameSystem.prototype.addTrain = function (config) {
        const want = config && config.startName === "京都" && isSaganoTrack(config.trackId)
            ? (config.toMainline ? (/はるか/.test(config.name || "") ? ["30"] : ["31"]) : (config.saganoLane || null)) : null;
        const saved = globalThis.__saganoLaneWant;
        globalThis.__saganoLaneWant = want;
        let r;
        try { r = prev.call(this, config); }
        finally { globalThis.__saganoLaneWant = saved; }
        if (config && config.name && (config.saganoVia || config.saganoNext || config.toMainline)) {
            /* 留置場の予備車をそのまま使うこともあるので、列車番号で探す (新しく作った列車とは限らない) */
            for (const t of this.trains) {
                if (!t || t.state === "finished") continue;
                if (t.trainNo !== config.name && !(t.depotOutConfig && t.depotOutConfig.trainNo === config.name)) continue;
                if (config.saganoVia) t.saganoVia = true;
                if (config.saganoNext) t.saganoNext = config.saganoNext;
                if (config.toMainline) t.toMainline = true;
            }
        }
        return r;
    };
})();

/* ------------------------------------------------------------------ 工臨 (京都で方向転換して嵯峨野線へ) */
NIGHT_WORK_SITES.push({ line: "嵯峨野線", from: "嵯峨嵐山", to: "亀岡", tracks: ["Sagano_Down", "Sagano_Up"] });
(function () {
    const prevLegs = kourinLegs;
    kourinLegs = function (from, to) {
        const sa = routeLineOf(from) === "sagano", sb = routeLineOf(to) === "sagano";
        if ((!sa && !sb) || (sa && sb)) return prevLegs(from, to);
        if (!from || !to || from === to) return null;
        const via = "京都";
        if (sb) {
            // 本線 → 京都 (上り外側線から梅小路方の渡り線で 31番へ) → 嵯峨野線
            if (from === via) return [{ from: via, dest: to, dir: -1, track: "Sagano_Down" }];
            const d1 = routeDirection(from, via);
            if (d1 !== 1) return null;
            return [{ from: from, dest: via, dir: 1, track: kourinTrackOf(from, 1, via), saganoVia: true },
                    { from: via, dest: to, dir: -1, track: "Sagano_Down" }];
        }
        // 嵯峨野線 → 京都 31番 → (梅小路方の渡り線で下り外側線へ) → 本線
        if (to === via) return [{ from: from, dest: via, dir: 1, track: "Sagano_Up" }];
        const d2 = routeDirection(via, to);
        if (d2 !== -1) return null;
        return [{ from: from, dest: via, dir: 1, track: "Sagano_Up" },
                { from: via, dest: to, dir: -1, track: "Sagano_Down", toMainline: true }];
    };
    const prevArm = Spawner.prototype.armWorkTrain;
    Spawner.prototype.armWorkTrain = function (t, run) {
        prevArm.call(this, t, run);
        const L = run && run.pt && run.pt.legs[run.idx];
        t.saganoVia = !!(L && L.saganoVia);
        t.toMainline = !!(L && L.toMainline);
        t.saganoLinkUsed = 0;
    };
    /* 京都の嵯峨野線ホームに着いた工臨・単機で、京都から次の区間を出るものは、京都の留置線に入って機回しをする
       (機関車の付け替え。利用者の指摘 2026-12)。編成は仕業が持ったまま京都の構内に置き (構内図に出る。
       js/04-depots.js の depotExtraStock)、次の区間の時刻に嵯峨野線ホームから出る (addTrain の下で京都の留置線には入れない)。
       中止になったときも編成は京都の留置線に残る (js/38i-rinji.js の rinjiCancelRun) */
    const prevArrive = Spawner.prototype.workRunArrive;
    Spawner.prototype.workRunArrive = function (t) {
        const run = t && t.workRun;
        const L = run && run.train === t ? run.pt.legs[run.idx] : null;
        const next = L ? run.pt.legs[run.idx + 1] : null;
        const kyoto = !!next && next.from === "京都" && saganoAtKyoto(t);
        const r = prevArrive.call(this, t);
        if (kyoto && run.state === "wait") {
            this.game.ui.updateBanner(`【工臨】${L.no} は京都 (嵯峨野線) に着き、京都の留置線に入って機回しをします` +
                ` (${next.no} ${stabledClock((run.times[run.idx] / 3600) % 24)}発 ${next.dest}行き)。`, "banner-blue");
        }
        return r;
    };
})();

/* 京都の嵯峨野線ホームから出す工臨・単機 (仕業の区間の始まり) は、京都駅の留置線 (本線側) に入れない */
(function () {
    const prev = GameSystem.prototype.addTrain;
    GameSystem.prototype.addTrain = function (config) {
        if (!(config && config.startName === "京都" && isSaganoTrack(config.trackId) && (config.workTrain || config.type === "臨時")))
            return prev.call(this, config);
        const save = DEPOTS["京都"];
        delete DEPOTS["京都"];
        try { return prev.call(this, config); }
        finally { DEPOTS["京都"] = save; }
    };
})();
