/* 輸送障害の運転整理の追加 (利用者の指摘 2026-12)

   js/26-incidents.js (輸送障害)・js/27-operations.js (手前での折り返し)・js/38f-congestion-control.js
   (詰まりの整理) はそのまま使い、足りなかった次のことをここで足す。

   1. 区間運休
        見合わせ区間の中から出る列車 (まだ始発駅を出ていない列車) は運休にする。
        見合わせ区間に面した留置場からは出区させない (見合わせが解けてから出す)。
        どちらも、公表した再開見込みまで15分以上あるときだけ (すぐ解けるなら待たせる)。
   2. 直通運転の中止 (尼崎・山科)
        JR宝塚線・JR東西線・本線のどれかが尼崎の近くで見合わせになったら、
        ほかの線からその線へ直通する列車を尼崎止まりにして折り返す (「直通運転を取りやめ」)。
        支障の手前にその線の折り返し駅があるときは、その線に入ってから手前で折り返す
        (js/27-operations.js の checkShortTurns) ので、ここでは止めない。
   3. 線区ごとの起きやすさ
        シカ・イノシシとの衝突は山あい・田園の区間 (湖西線・JR宝塚線の宝塚より先・野洲より東など) だけ、
        踏切の支障は踏切のある区間だけで起こす (湖西線は高架、JR東西線は地下で踏切が無い)。
   4. 線区に特有の障害
        湖西線の強風 (比良おろし。風速計が規制値を超えると 近江舞子〜近江今津 などで見合わせ)。
        地震 (緊急地震速報で全列車が一斉に停止し、点検のあと運転再開。全線が止まるのはこれだけ)。
   5. 再開後のダイヤ回復
        長い見合わせ (30分以上) が解けたあと、しばらくのあいだ、大きく遅れて団子になった普通を
        途中の折り返し駅で折り返させて、間隔を整える。

   行先を変えた列車は、支障が解けても元の行先に戻さない (案内した行先を取り消さない)。
   発生の間隔・系統の重み (起きやすさ) は、以前の指定どおり変えない。強風・地震は別枠で、まれに起こす。 */

const DPLUS_MIN_REMAIN = 900;        // 再開見込みまでこれより短いなら、運休・直通中止はしない (待たせる)
const DPLUS_HORIZON = 1800;          // 直通中止の対象にする列車 (尼崎にこの秒数以内に着く列車)
const DPLUS_JUNCTIONS = ["尼崎", "山科"];
const DPLUS_WIND_PER_DAY = 0.08;     // 湖西線の強風規制 (冬に多い。年に30日ほど)
const DPLUS_QUAKE_PER_DAY = 0.004;   // 緊急地震速報で全列車が止まる地震 (年に1〜2回)
const DPLUS_RECOVERY_MAX = 3600;     // 再開後のダイヤ回復を行う最長の時間

// ------------------------------------------------------------------ 3. 線区ごとの起きやすさ
/** 駅インデックス (本線の位置の代用) */
function dplusStIdx(game, trackId, index) {
    const b = (game.trackMgr.blocks[trackId] || [])[index];
    return (b && b.stationIdx !== undefined && b.stationIdx >= 0) ? b.stationIdx : Math.floor(index / UNITS_PER_STATION);
}
/** 踏切のある区間か */
function dplusHasLevelCrossing(game, trackId, index, ctx) {
    if (ctx.line === "kosei" || ctx.line === "hoppo" || ctx.tunnelish) return false;   // 湖西線は高架、東西線は地下
    if (ctx.line !== "main") return true;
    const i = dplusStIdx(game, trackId, index);
    // 本線: 姫路より西・姫路〜西明石・高槻〜京都・京都より東 (大阪の近くは立体交差でほとんど踏切が無い)
    return i <= STATION_MAP["西明石"] || i >= STATION_MAP["高槻"];
}
const DPLUS_PLACE_RULES = {
    doubutsu: (g, tid, idx, c) => c.rural,
    fumikiri: dplusHasLevelCrossing, fumikiri_car: dplusHasLevelCrossing,
    shadankan: dplusHasLevelCrossing, chokuzen: dplusHasLevelCrossing,
    fumikiri_kosho: dplusHasLevelCrossing, fumikiri_hokosha: dplusHasLevelCrossing
};

// ------------------------------------------------------------------ 4. 湖西線の強風
const DPLUS_WIND_AREAS = [
    { line: "湖西線", tracks: ["Kosei_Up", "Kosei_Down"], from: "近江舞子", to: "近江今津" },
    { line: "湖西線", tracks: ["Kosei_Up", "Kosei_Down"], from: "堅田", to: "近江今津" }
];
const DPLUS_WIND_TYPE = {
    id: "kaze", family: "major", name: "強風 (比良おろし・風速計の規制値超過)", weight: 0,
    area: "wind", needTrain: false, radio: false,
    cat: "外部要因", depts: ["施設指令", "駅"],
    suspend: [3600, 7200], maxBlockSec: 14400,
    slow: { sec: 1200, factor: 1.4 },
    after: null, cause: "強風",
    causeText: "比良山系からの強風 (比良おろし) により、沿線の風速計が運転規制値を超過。" +
               "風速が規制値を下回り一定時間が経つまで運転を見合わせる。特急は琵琶湖線経由に迂回することがある。",
    first: (loc) => `${loc}で風速計が運転規制値を超えました。当該区間は上下線とも運転を見合わせます。`,
    crew: [
        [0.00, "施設指令", "{loc}の風速計が規制値を超過。運転規制を発令します。"],
        [0.00, "指令", "了解。規制区間に列車を進入させない。区間の手前の駅で折り返します。"],
        [0.70, "施設指令", "風速が規制値を下回りました。このまま規制解除の基準時間まで監視します。"]
    ],
    phases: [
        [0.00, "運転規制中", "風速計が規制値を超えています。上下線とも運転を見合わせています。"],
        [0.60, "風速の推移を監視", "風は弱まりつつありますが、規制値を下回った状態が続くまで見合わせます。"],
        [0.90, "規制解除の準備", "風速が規制値を下回っています。まもなく運転を再開します。"]
    ],
    recovery: { prepSec: [180, 300], gapSec: [120, 180], slow: { sec: 1200, factor: 1.4 } }
};
if (typeof INCIDENT_REAL_MINUTES !== "undefined") INCIDENT_REAL_MINUTES.kaze = [60, 120, 240];

class DisruptionPlus {
    constructor(game) {
        this.game = game;
        this.next = 0;
        this.windows = [];        // 5. 再開後のダイヤ回復の期間 { tracks, until, nextAt }
        this.schedule(game.currentTime);
        this.stats = { cancel: 0, depotHold: 0, through: 0, recovery: 0, wind: 0, quake: 0 };
    }

    /** その日の強風・地震を決める */
    schedule(now) {
        const day = Math.floor(now / 86400);
        this.day = day;
        this.windAt = Math.random() < DPLUS_WIND_PER_DAY ? day * 86400 + (6 + Math.random() * 14) * 3600 : Infinity;
        this.quakeAt = Math.random() < DPLUS_QUAKE_PER_DAY ? day * 86400 + (5 + Math.random() * 19) * 3600 : Infinity;
    }

    update(ct) {
        const g = this.game;
        if (Math.floor(ct / 86400) !== this.day) this.schedule(ct);
        if (ct >= this.windAt && g.incidents.active.length < 2) { this.windAt = Infinity; this.triggerWind(); }
        if (ct >= this.quakeAt) { this.quakeAt = Infinity; this.triggerQuake(); }
        if (ct < this.next) return;
        this.next = ct + 60;
        const zones = this.zones();
        this.sectionCancel(zones);
        this.throughStop(zones);
        this.recovery(ct);
    }

    /** 見合わせ区間と、公表している再開見込みまでの秒数 */
    zones() {
        const g = this.game, ops = g.ops;
        return g.trackMgr.manualSuspensions.map(m => ({
            trackId: m.trackId, start: m.start, end: m.end, owner: m.owner,
            remain: ops ? ops.shortTurnRemain(m.owner, null) : SHORT_TURN_UNKNOWN
        }));
    }
    zoneAt(zones, trackId, idx) {
        return zones.find(z => z.trackId === trackId && idx >= z.start && idx <= z.end) || null;
    }

    // -------------------------------------------------------------- 1. 区間運休
    sectionCancel(zones) {
        const g = this.game;
        if (!zones.length) return;
        for (const t of g.trains.slice()) {
            if (t.hasDeparted || t.state === "finished" || t.state === "in_depot" || t.overnightStable) continue;
            if (["普通", "快速", "新快速"].indexOf(t.type) < 0 || t.specialEvent || t.workTrain) continue;
            const z = this.zoneAt(zones, t.trackId, t.currBlockIndex);
            if (!z || z.remain < DPLUS_MIN_REMAIN) continue;
            const blk = g.trackMgr.blocks[t.trackId][t.currBlockIndex];
            const at = blk && isRealStationBlock(blk) ? blockStationName(blk) : "駅間";
            g.ui.updateBanner(`【区間運休】${at}駅は運転見合わせ区間の中にあるため、${at}始発の ${t.trainNo} (${t.dest}行き) は運休とします。`, "banner-orange");
            if (g.records && g.records.noteDisposition) g.records.noteDisposition(t, at, "運転見合わせ", "区間運休");
            t.remove();
            this.stats.cancel++;
        }
    }

    /** 留置場から出区する駅が見合わせ区間の中 (またはすぐ先が見合わせ) なら出区させない */
    depotBlocked(t, depotName) {
        const g = this.game, cfg = t.depotOutConfig;
        if (!cfg) return false;
        const name = depotKeyOf(depotName);
        const tid = depotTrackId(name, cfg.dir, cfg.type);
        const b = stationBlockOn(g, tid, name);
        if (!b) return false;
        const zones = this.zones();
        const z = this.zoneAt(zones, tid, b.index) || this.zoneAt(zones, tid, b.index + cfg.dir);
        return !!z && z.remain >= DPLUS_MIN_REMAIN && ["回送", "貨物"].indexOf(cfg.type) < 0;
    }

    // -------------------------------------------------------------- 2. 直通運転の中止
    throughStop(zones) {
        const g = this.game;
        const h = (g.currentTime / 3600) % 24;
        for (const z of zones) {
            if (z.remain < DPLUS_MIN_REMAIN) continue;
            const group = parallelTracks(z.trackId);
            for (const jn of DPLUS_JUNCTIONS) {
                const jz = stationBlockOn(g, z.trackId, jn);
                if (!jz) continue;
                for (const t of g.trains) {
                    if (group.indexOf(t.trackId) >= 0 || t.state === "finished" || t.state === "in_depot" || t.overnightStable) continue;
                    if (["普通", "快速", "新快速"].indexOf(t.type) < 0 || t.specialEvent || t.serviceChange) continue;
                    if ((t.shortTurnAt && t.dest === t.shortTurnAt) || t.dest === jn || t.state === "turning_back") continue;
                    // 行先がその線にあり、乗換駅から行先までのあいだに見合わせ区間がある
                    const dz = stationBlockOn(g, z.trackId, t.dest);
                    if (!dz) continue;
                    const lo = Math.min(jz.index, dz.index), hi = Math.max(jz.index, dz.index);
                    if (z.end < lo || z.start > hi) continue;
                    // 支障の手前にその線の折り返し駅があるなら、その線に入ってから手前で折り返す
                    if (this.turnbackBefore(z, jz)) continue;
                    // まだ乗換駅を通っていない列車だけ
                    const ja = stationBlockOn(g, t.trackId, jn);
                    if (!ja || (ja.index - t.currBlockIndex) * t.dir <= 0) continue;
                    if (shortTurnEta(t, ja.index) > Math.min(DPLUS_HORIZON, z.remain)) continue;
                    if (!canReverseAtDir(jn, t.dir) || !t.passengerStopsAt(jn)) continue;
                    if (!ttInService(ttLineOf(t), h)) continue;
                    if (!g.fleet.canServe(t.vehicles, jn, t.type, t.trackId, jn, t.dutyName)) continue;
                    const oldDest = t.dest;
                    t.shortTurnPrev = { dest: t.dest, nextAction: t.nextAction, isFinalStop: t.isFinalStop };
                    t.dest = jn;
                    t.nextAction = "turnback";
                    t.isFinalStop = false;
                    t.shortTurnAt = jn;
                    t.shortTurnKey = null;           // 支障が解けても元の行先に戻さない
                    this.stats.through++;
                    g.ui.updateBanner(`【直通運転中止】${trackLabelOf(z.trackId)}の運転見合わせ (再開見込み 約${Math.ceil(z.remain / 60)}分後) のため、` +
                                      `${t.trainNo} (${oldDest}行き) は ${jn}止まりとし、${jn}で折り返します。`, "banner-orange");
                    if (g.records && g.records.noteDisposition) g.records.noteDisposition(t, jn, "直通運転中止", `${jn}で折り返し`);
                }
            }
        }
    }
    /** 乗換駅と見合わせ区間のあいだに、その線で折り返せる駅があるか */
    turnbackBefore(z, jz) {
        const g = this.game, blks = g.trackMgr.blocks[z.trackId];
        const dir = jz.index < z.start ? 1 : -1;
        const edge = dir === 1 ? z.start : z.end;
        for (let i = jz.index + dir; (edge - i) * dir > 0; i += dir) {
            const b = blks[i];
            if (b && b.x !== -1000 && isRealStationBlock(b) && canReverseAtDir(blockStationName(b), dir)) return true;
        }
        return false;
    }

    // -------------------------------------------------------------- 4. 強風・地震
    triggerWind() {
        const area = DPLUS_WIND_AREAS[Math.floor(Math.random() * DPLUS_WIND_AREAS.length)];
        const inc = this.game.incidents.triggerArea(DPLUS_WIND_TYPE, area);
        if (inc) this.stats.wind++;
        return inc;
    }
    triggerQuake() {
        const g = this.game;
        const sec = incidentTriSec([10, 15, 30]);
        g.setRadioZone(null, 0, sec);         // 全線の一斉停止
        this.stats.quake++;
        g.ui.updateBanner(`🚨【地震】緊急地震速報を受信しました。全列車停止。各線区で線路・設備の点検を行います。` +
                          ` (再開見込:約${Math.round(incidentAnnounceSec(sec) / 60)}分)`, "banner-red");
        return sec;
    }

    // -------------------------------------------------------------- 5. 再開後のダイヤ回復
    onIncidentFinished(inc) {
        const g = this.game;
        const dur = g.currentTime - inc.startedAt;
        if (!inc.suspensions || !inc.suspensions.length || dur < 1800) return;
        this.windows.push({ tracks: parallelTracks(inc.trackId), until: g.currentTime + Math.min(DPLUS_RECOVERY_MAX, dur), nextAt: 0 });
    }
    recovery(ct) {
        const g = this.game;
        this.windows = this.windows.filter(w => w.until > ct);
        const h = (ct / 3600) % 24;
        for (const w of this.windows) {
            if (ct < w.nextAt) continue;
            for (const t of g.trains) {
                if (w.tracks.indexOf(t.trackId) < 0 || t.type !== "普通" || t.state !== "running" || !t.hasDeparted) continue;
                if ((t.delayTime || 0) < 1200 || (t.shortTurnAt && t.dest === t.shortTurnAt) || t.specialEvent || t.serviceChange) continue;
                // すぐ後ろ (1駅以内) に同じ向きの列車が続いている (団子)
                const behind = g.trains.some(x => x !== t && x.trackId === t.trackId && x.dir === t.dir && x.state !== "finished" &&
                    (t.currBlockIndex - x.currBlockIndex) * t.dir > 0 && (t.currBlockIndex - x.currBlockIndex) * t.dir <= UNITS_PER_STATION);
                if (!behind) continue;
                const blks = g.trackMgr.blocks[t.trackId];
                const db = stationBlockOn(g, t.trackId, t.dest);
                if (!db || (db.index - t.currBlockIndex) * t.dir < UNITS_PER_STATION * 4) continue;
                // 1〜4駅先の折り返し駅 (行先より2駅以上手前)
                let pick = null;
                for (let k = UNITS_PER_STATION; k <= UNITS_PER_STATION * 4; k++) {
                    const b = blks[t.currBlockIndex + t.dir * k];
                    if (!b || (db.index - b.index) * t.dir < UNITS_PER_STATION * 2) break;
                    if (b.x === -1000 || !isRealStationBlock(b)) continue;
                    const nm = blockStationName(b);
                    if (canReverseAtDir(nm, t.dir) && t.passengerStopsAt(nm)) { pick = nm; break; }
                }
                if (!pick || !ttInService(ttLineOf(t), h)) continue;
                if (!g.fleet.canServe(t.vehicles, pick, t.type, t.trackId, pick, t.dutyName)) continue;
                const oldDest = t.dest;
                t.shortTurnPrev = { dest: t.dest, nextAction: t.nextAction, isFinalStop: t.isFinalStop };
                t.dest = pick;
                t.nextAction = "turnback";
                t.isFinalStop = false;
                t.shortTurnAt = pick;
                t.shortTurnKey = null;
                this.stats.recovery++;
                w.nextAt = ct + 300;             // 間引きは5分に1本まで (やりすぎない)
                g.ui.updateBanner(`【運転整理】ダイヤ回復のため、${t.trainNo} (${oldDest}行き・約${Math.round(t.delayTime / 60)}分遅れ) は ${pick}駅止まりとし、${pick}で折り返します。`, "banner-blue");
                if (g.records && g.records.noteDisposition) g.records.noteDisposition(t, pick, "ダイヤ回復", `${pick}で折り返し`);
                break;
            }
        }
    }
}

(function () {
    // 毎分の見張り (OperationsManager の update のあとに回す)
    const baseUpd = OperationsManager.prototype.update;
    OperationsManager.prototype.update = function (ct) {
        baseUpd.call(this, ct);
        const g = this.game;
        if (!g.disruptionPlus) g.disruptionPlus = new DisruptionPlus(g);
        g.disruptionPlus.update(ct);
    };
    // 3. 線区ごとの起きやすさ: 場所が合わなければ選び直す (合う場所が無ければ今回は起こさない)
    const basePick = IncidentSystem.prototype.pickLocation;
    IncidentSystem.prototype.pickLocation = function (type) {
        const rule = DPLUS_PLACE_RULES[(type.base || type).id];
        if (!rule) return basePick.call(this, type);
        for (let i = 0; i < 12; i++) {
            const loc = basePick.call(this, type);
            if (!loc) return null;
            if (rule(this.game, loc.trackId, loc.index, incidentScenarioCtx(this.game, loc.trackId, loc.index))) return loc;
        }
        return null;
    };
    // 5. 長い見合わせが解けたら、ダイヤ回復の期間に入る
    const baseFinish = IncidentSystem.prototype.finish;
    IncidentSystem.prototype.finish = function (inc, reason, silent) {
        const r = baseFinish.call(this, inc, reason, silent);
        const dp = this.game.disruptionPlus;
        if (dp && !silent) dp.onIncidentFinished(inc);
        return r;
    };
    // 1. 見合わせ区間に面した留置場からは出区させない
    const baseOut = Train.prototype.tryDepotOut;
    Train.prototype.tryDepotOut = function (depotName, force, prepSec) {
        const dp = this.game.disruptionPlus;
        if (!force && dp && dp.depotBlocked(this, depotName)) { dp.stats.depotHold++; return; }
        return baseOut.call(this, depotName, force, prepSec);
    };
})();
