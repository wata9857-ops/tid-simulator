/* 嵯峨野線 (山陰本線 京都〜園部) の運転。

   ■ 線路と駅 (js/03-stations.js の SAGANO_STATIONS_MAP・Sagano_Up / Sagano_Down)
     配線略図.net「山陰本線（京都～鳥取）」図01〜04 を描き起こした。京都〜園部は全線複線。
       京都     … 頭端式の 31〜33番 (本線の番線とは別のレーン。番線の札は「京都 嵯峨野線」)
                  梅小路方の渡り線で 31番 (30番 はるか の隣) と本線の上り外側線・下り外側線がつながる。
                  ここを通るのは回送・工臨だけ (嵯峨野線と本線を行き来する営業列車は無い)。
       嵯峨嵐山 … 2面4線。京都方に片渡り (京都から来た嵯峨嵐山止まりが折り返す)
       亀岡     … 2面4線。京都方に片渡り (亀岡止まりが折り返す)
       園部     … 2面4線。両側に両渡り。船岡方に電留線 (js/04-depots.js の "園部")
   ■ 運転の形 (京都駅の時刻表 2025〜2026 年の昼間の形)
       普通 … 京都発 嵯峨嵐山・亀岡・園部行き 約4本/時 (昼間は亀岡行きと園部行きが交互、朝夕は嵯峨嵐山行きも)
       快速 … 京都〜園部 約1本/時 (二条・嵯峨嵐山・亀岡と、亀岡から先の各駅に停まる)
       特急 … きのさき・はしだて・まいづる (289系)。京都と園部より先 (線路図の外) を結ぶ。約1本/時
     京都 → 本線 / 本線 → 京都 は京都の 31番で方向を変える。
       回送 … 昼に 向日町操 ⇔ 園部 の編成の入れ替え (京都で方向転換。梅小路方の渡り線を通る)
       工臨 … 向日町操 から京都で方向を変えて嵯峨野線の作業の区間へ (js/38h-kourin.js の作業の候補に足す) */

/* ------------------------------------------------------------------ 京都の梅小路方の渡り線

   京都の西大路方の駅間の、京都にいちばん近いブロック。本線の外側線と嵯峨野線はここで行き来する。 */
function saganoLinkIndex() { return STATION_MAP["京都"] * UNITS_PER_STATION - 1; }

(function () {
    const prev = Train.prototype.checkLogicUpdates;
    Train.prototype.checkLogicUpdates = function () {
        prev.call(this);
        if (this.state === "finished" || this.state === "in_depot") return;
        /* 嵯峨野線の中の列車に、嵯峨野線で着けない行先 (本線の駅) が付いたら直す
           (深夜の行先変更など、本線向けの処理が付けることがある) */
        if (isSaganoTrack(this.trackId) && !this.toMainline && !this.saganoNext && this.type !== "特急") {
            const ok = (this.dir === 1) ? this.dest === "京都"
                                        : (SAGANO_PLACES.indexOf(this.dest) >= 0 || SAGANO_BEYOND.indexOf(this.dest) >= 0);
            if (!ok) this.dest = (this.dir === 1) ? "京都" : "園部";
        }
        if (this.currBlockIndex !== saganoLinkIndex()) return;
        /* 本線 (上り外側線) → 京都 31番 (嵯峨野線) */
        if (this.saganoVia && this.dir === 1 && this.trackId === "Up_Out") {
            if (this.attemptTrackSwitch("Sagano_Up", 20)) {
                this.saganoLinkUsed = (this.saganoLinkUsed || 0) + 1;
                this.saganoVia = false;
            }
        }
        /* 京都 31番 (嵯峨野線) → 本線 (下り外側線) */
        if (this.toMainline && this.dir === -1 && this.trackId === "Sagano_Down") {
            if (this.attemptTrackSwitch("Down_Out", 20)) {
                this.saganoLinkUsed = (this.saganoLinkUsed || 0) + 1;
                this.toMainline = false;
            }
        }
    };

    /* 渡り線を使う列車は、京都の31番 (本線につながる番線) に入れる */
    const prevFind = Train.prototype.findFreeLane;
    Train.prototype.findFreeLane = function (block, toTrack) {
        const st = block && isRealStationBlock(block) ? blockStationName(block) : null;
        if (st === "京都" && isSaganoTrack(toTrack || this.trackId) && (this.saganoLinkUsed || this.toMainline)) {
            const i31 = stationLaneIndexOf("京都", "Sagano_Up", "31");
            if (i31 >= 0 && block.lanes[i31] === null) return i31;
        }
        return prevFind.call(this, block, toTrack);
    };
})();

/* ------------------------------------------------------------------ 京都の嵯峨野線ホームでの折り返し

   京都の嵯峨野線ホーム (31〜33番) から、京都駅の南側の留置線 (DEPOTS["京都"]) へは入れない。
   折り返しの処理のあいだだけ京都の留置線を隠し、運用を終える列車は園部の電留線へ回送する。
   本線とのあいだを行き来する回送は、ここで方向を変えて次の区間に入る (saganoNext)。 */
(function () {
    const prev = Train.prototype.executeTurnBack;
    Train.prototype.executeTurnBack = function () {
        const blks = this.game.trackMgr.blocks[this.trackId];
        const blk = blks ? blks[this.currBlockIndex] : null;
        const stName = blk ? blockStationName(blk) : "";
        /* 快速は京都〜園部 1本/時。折り返しで走り続けると実際の倍になるので、半分は普通で折り返す */
        if (isSaganoTrack(this.trackId) && this.type === "快速" && !this.saganoNext && Math.random() < 0.5) this.type = "普通";
        if (!isSaganoTrack(this.trackId) || stName !== "京都") return prev.call(this);
        // 京都で終わる特急は線路図の外 (福知山方) へ戻る扱い (編成は在庫へ)
        if (this.type === "特急") { this.remove(); return; }
        const nx = this.saganoNext;
        if (nx) {
            if (!this.game.ops.moveToOppositeTrack(this, "京都", -this.dir)) { this.timer = 30; return; }
            this.saganoNext = null;
            this.game.spawner.activeTrainNos.delete(this.trainNo);
            this.type = nx.type;
            this.dest = nx.dest;
            this.trainNo = this.game.spawner.generateTrainNumber(nx.type, this.dir, "京都", this.trackId, nx.dest);
            this.dutyName = this.trainNo;
            this.startName = "京都";
            this.nextAction = nx.nextAction || "depot";
            if (nx.toMainline) this.toMainline = true;
            this.state = "waiting_start"; this.timer = 300;
            this.hasDeparted = false; this.hasStoppedAtCurrent = false; this.isFinalStop = false; this.stuckTime = 0;
            this.game.ui.updateBanner(`【嵯峨野線】京都 31番で方向を変え、${this.trainNo} (${this.type} ${this.dest}行き) として発車します。`, "banner-blue");
            return;
        }
        const save = DEPOTS["京都"];
        delete DEPOTS["京都"];
        try { return prev.call(this); }
        finally { DEPOTS["京都"] = save; }
    };
})();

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
        const hh = (this.game.currentTime / 3600) % 24;
        let opts;
        if (dir === 1) opts = [{ d: "京都", w: 100 }];
        else if (type === "快速" || type === "特急") opts = [{ d: "園部", w: 100 }];
        else if (startName === "京都") {
            opts = (hh < 9.5 || hh >= 16.5)
                ? [{ d: "嵯峨嵐山", w: 25 }, { d: "亀岡", w: 35 }, { d: "園部", w: 40 }]
                : [{ d: "嵯峨嵐山", w: 10 }, { d: "亀岡", w: 45 }, { d: "園部", w: 45 }];
        } else if (startName === "嵯峨嵐山") opts = [{ d: "亀岡", w: 45 }, { d: "園部", w: 55 }];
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

/* ------------------------------------------------------------------ 列車の生成

   京都発の下り (嵯峨野線の31〜33番から) と、園部の電留線からの上り。
   折り返しで走り続ける列車があるので、在線本数の目安 (js/10-timetable.js の TT_ACTIVE_BUDGET.sagano) で抑える。 */
const SAGANO_EXPRESS = [
    { name: "きのさき", dest: "福知山", n0: 1 },
    { name: "はしだて", dest: "天橋立", n0: 1 },
    { name: "まいづる", dest: "東舞鶴", n0: 1 }
];
Spawner.prototype.checkSaganoSpawns = function (ct) {
    const H = 3600, h = (ct / H) % 24;
    const day = Math.floor(ct / 86400);
    if (this.saganoDay !== day) {
        this.saganoDay = day;
        const base = day * 86400;
        this.nextSaganoDown = base + 5.0 * H + Math.random() * 300;
        this.nextSaganoUp = base + 4.9 * H + Math.random() * 300;
        this.nextSaganoRapid = base + 7.0 * H + Math.random() * 600;
        this.nextSaganoExpDown = base + 7.5 * H;
        this.nextSaganoExpUp = base + 7.2 * H;
        this.saganoExpK = 0; this.saganoExpNo = { "きのさき": 1, "はしだて": 1, "まいづる": 1 };
        this.saganoDeadheads = [
            { at: base + 10.25 * H, done: false, kind: "in" },    // 向日町操 → 京都 (渡り線) → 園部
            { at: base + 14.75 * H, done: false, kind: "out" }    // 園部 → 京都 (渡り線) → 向日町操
        ];
    }
    if (!ttInService("sagano", h)) return;
    const g = this.game;
    const budget = (ty) => !ttOverBudget(g, "sagano", ty);
    const rush = (h >= 6.5 && h < 9.0) || (h >= 17.0 && h < 19.5);
    const head = (trackId, st) => {
        const blks = g.trackMgr.blocks[trackId];
        const b = blks && blks.find(x => x.x !== -1000 && isRealStationBlock(x) && blockStationName(x) === st);
        return b && b.lanes.some(l => l === null);
    };
    // 普通 京都発 (下り)
    if (ct >= this.nextSaganoDown) {
        if (budget("普通") && head("Sagano_Down", "京都")) {
            const dest = this.getDestination("普通", -1, "京都", "Sagano_Down");
            g.addTrain({ type: "普通", dir: -1, trackId: "Sagano_Down", dest: dest, startName: "京都", nextAction: "turnback" });
            this.nextSaganoDown = ct + (rush ? 600 : 900);
        } else this.nextSaganoDown = ct + 180;
    }
    // 普通 園部発 (上り。園部の電留線から出区)
    if (ct >= this.nextSaganoUp) {
        if (budget("普通") && h < 21.5) {
            g.addTrain({ type: "普通", dir: 1, trackId: "Sagano_Up", dest: "京都", startName: "園部", nextAction: "turnback" });
            this.nextSaganoUp = ct + (rush ? 1200 : 1800);
        } else this.nextSaganoUp = ct + 300;
    }
    // 快速 京都〜園部 (1本/時)
    if (ct >= this.nextSaganoRapid) {
        if (budget("快速") && h < 21.0 && head("Sagano_Down", "京都")) {
            g.addTrain({ type: "快速", dir: -1, trackId: "Sagano_Down", dest: "園部", startName: "京都", nextAction: "turnback" });
            this.nextSaganoRapid = ct + 3600;
        } else this.nextSaganoRapid = ct + 300;
    }
    // 特急 きのさき・はしだて・まいづる
    const exp = () => SAGANO_EXPRESS[(this.saganoExpK++) % SAGANO_EXPRESS.length];
    if (ct >= this.nextSaganoExpDown && h < 21.5) {
        const e = exp();
        if (head("Sagano_Down", "京都")) {
            const no = this.saganoExpNo[e.name]; this.saganoExpNo[e.name] += 2;
            g.addTrain({ type: "特急", dir: -1, trackId: "Sagano_Down", dest: e.dest, startName: "京都",
                         name: `${e.name}${no}号`, nextAction: "remove" });
        }
        this.nextSaganoExpDown = ct + 3600;
    }
    if (ct >= this.nextSaganoExpUp && h < 21.0) {
        const e = exp();
        if (head("Sagano_Up", "園部")) {
            const no = this.saganoExpNo[e.name] + 1; this.saganoExpNo[e.name] += 2;
            g.addTrain({ type: "特急", dir: 1, trackId: "Sagano_Up", dest: "京都", startName: "園部",
                         name: `${e.name}${no}号`, nextAction: "remove" });
        }
        this.nextSaganoExpUp = ct + 3600;
    }
    // 回送 (京都の梅小路方の渡り線を通る編成の入れ替え)
    for (const d of this.saganoDeadheads) {
        if (d.done || ct < d.at) continue;
        if (ct > d.at + 3600) { d.done = true; continue; }
        if (d.kind === "in") {
            const ok = g.addTrain({ type: "回送", dir: 1, trackId: "Up_Out", dest: "京都", startName: "向日町操", nextAction: "sagano_turn",
                                    name: this.generateTrainNumber("回送", 1, "向日町操", "Up_Out", "京都"),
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
(function () {
    const prev = Spawner.prototype.update;
    Spawner.prototype.update = function (currentTime) {
        const r = prev.call(this, currentTime);
        try { this.checkSaganoSpawns(currentTime); } catch (e) { console.error("嵯峨野線の生成: " + e); }
        return r;
    };
})();

/* 生成のときに渡した嵯峨野線の印 (saganoVia / saganoNext) を列車に移す。
   留置場で出区を待つ列車は、出区してから効くように出区の設定にも持たせる。 */
(function () {
    const prev = GameSystem.prototype.addTrain;
    GameSystem.prototype.addTrain = function (config) {
        const r = prev.call(this, config);
        if (config && config.name && (config.saganoVia || config.saganoNext)) {
            /* 留置場の予備車をそのまま使うこともあるので、列車番号で探す (新しく作った列車とは限らない) */
            for (const t of this.trains) {
                if (!t || t.state === "finished") continue;
                if (t.trainNo !== config.name && !(t.depotOutConfig && t.depotOutConfig.trainNo === config.name)) continue;
                if (config.saganoVia) t.saganoVia = true;
                if (config.saganoNext) t.saganoNext = config.saganoNext;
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
        if (L && L.saganoVia) t.saganoVia = true;
        if (L && L.toMainline) t.toMainline = true;
    };
})();
