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
            if (/^Hagoromo_/.test(t.trackId || "")) continue;      // 羽衣線は1本の編成の往復。消さずに、その駅で再開を待つ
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

/* ------------------------------------------------------------------ 6. 特急の運転取りやめ・区間運休 (利用者の指摘 2026-12)

   ■ 何が起きていたか
     長い運転見合わせの最中も、特急 (サンダーバード・はるか・こうのとり・はまかぜ・スーパーはくと・きのさき 等) は
     時刻どおり出し続けていて、見合わせ区間の手前に何本も溜まっていた。
   ■ 実物 (JR西日本の運行情報) では
     再開まで長くかかる見込み (おおむね1時間以上) の見合わせや、大きくダイヤが乱れたときは、特急を
       ・全区間で「運転取りやめ」(運休)
       ・見合わせ区間を含む区間だけ「区間運休」(例: サンダーバード 大阪〜京都間 運休・京都〜敦賀間のみ運転、
         はるか 京都〜新大阪間 運休、スーパーはくと 姫路〜京都間 運休)
     とし、運転できる区間の折り返しのできる主な駅で打ち切る。湖西線の強風ではサンダーバードを米原経由に迂回させる
     (js/38l-aseat-detour.js。迂回できるので取りやめにはしない)。
   ■ ここでは
     ・見合わせ区間 (manualSuspensions / 指令の見合わせ) のうち、公表した再開見込みまで EXPC_REMAIN 以上か、
       すでに EXPC_AGE 以上続いていてまだ15分以上かかる見込みのものを「長い見合わせ」とする。
     ・特急の経路 (EXPC_ROUTES) の始発〜行先のあいだに長い見合わせがあれば、
         始発から見合わせの手前までに打ち切れる駅 (EXPC_TERMINALS・その向きで折り返せる駅) が無ければ 運転取りやめ、
         あれば その駅までの区間運転 (先は区間運休) にする。
       生成のとき (GameSystem.addTrain) に決め、走っている列車も毎分見直す (まだ打ち切りの駅を通っていない列車だけ)。
     ・特急自身が EXPC_DELAY 以上遅れたら、次の打ち切れる駅で運転を打ち切る (ダイヤ回復)。
     ・打ち切った編成は、その駅の留置線に入るか、回送で車両所へ戻る (瞬間移動しない。在庫へは列車を終えた駅で返す)。
       始発駅で取りやめになった列車も同じ。
     ・見合わせが解ければ、次の特急から通常どおり走らせる (打ち切りを決めた列車の行先は戻さない)。
     ・指令のログ (【運転取りやめ】【区間運休】) と輸送障害の記録 (運休・区間運休) に残す。 */
const EXPC_REMAIN = 3600;        // 再開見込みまでこれ以上なら、その区間の特急を取りやめる
const EXPC_AGE = 3600;           // 見合わせがこれだけ続いて、まだ DPLUS_MIN_REMAIN 以上かかる見込みなら同じ扱い
const EXPC_UNKNOWN_AGE = 1800;   // 見込みの分からない見合わせ (指令が手で掛けたもの) は30分続いたら
const EXPC_DELAY = 3600;         // 特急がこれ以上遅れたら、次の打ち切れる駅で運転を打ち切る
/* 打ち切りに使う駅 (特急の停車駅で、引上線・折返し設備のある駅) */
const EXPC_TERMINALS = ["大阪", "新大阪", "京都", "米原", "近江今津", "敦賀", "姫路", "尼崎", "宝塚", "新三田", "園部", "上郡"];
/* 特急の経路 (dir 1 の向きの順)。[線区, 駅, 駅]。main は本線の外側線 (列車線) */
const EXPC_ROUTES = {
    thunderbird:    [["main", "大阪", "山科"], ["Kosei", "山科", "近江塩津"], ["main", "近江塩津", "敦賀"]],
    thunderbirdVia: [["main", "大阪", "敦賀"]],               // 湖西線強風の米原経由
    haruka:         [["main", "新大阪", "京都"]],
    hakuto:         [["main", "上郡", "京都"]],
    hamakaze:       [["main", "姫路", "大阪"]],
    kounotori:      [["Fukuchi", "新三田", "尼崎"], ["main", "尼崎", "新大阪"]],
    sanin:          [["Sagano", "園部", "京都"]]
};
function expcTrack(fam, dir) {
    if (fam === "main") return dir === 1 ? "Up_Out" : "Down_Out";
    return fam + (dir === 1 ? "_Up" : "_Down");
}

class ExpressCancel {
    constructor(game) {
        this.game = game;
        this.firstSeen = new Map();     // 見合わせ区間 → 最初に見た時刻
        this.vetoed = new Set();        // 生成のときに取りやめを知らせた列車 (同じ列車を何度も知らせない)
        this.events = [];               // 検証用 { at, trainNo, kind, from, to, owner }
        this.stats = { cancel: 0, cut: 0, delayCut: 0, veto: 0, resumed: 0 };
        this.active = false;            // 取りやめ・区間運休を行っている見合わせがあるか
        this.next = 0;
    }

    /** 長い見合わせの区間 [{ trackId, start, end, owner, remain }] */
    longZones(ct) {
        const g = this.game, tm = g.trackMgr, ops = g.ops;
        const out = [], keys = new Set();
        const see = (key) => { keys.add(key); if (!this.firstSeen.has(key)) this.firstSeen.set(key, ct); return ct - this.firstSeen.get(key); };
        for (const m of tm.manualSuspensions || []) {
            const age = see(`m#${m.trackId}#${m.start}#${m.end}#${m.owner || ""}`);
            const remain = ops ? ops.shortTurnRemain(m.owner, null) : SHORT_TURN_UNKNOWN;
            const long = (remain >= SHORT_TURN_UNKNOWN) ? age >= EXPC_UNKNOWN_AGE
                : (remain >= EXPC_REMAIN || (age >= EXPC_AGE && remain >= DPLUS_MIN_REMAIN));
            if (long) out.push({ trackId: m.trackId, start: m.start, end: m.end, owner: m.owner || null, remain: remain });
        }
        for (const tid in tm.suspendedSections || {}) {
            for (const s of tm.suspendedSections[tid] || []) {
                const age = see(`s#${tid}#${s.start}#${s.end}`);
                if (age >= EXPC_UNKNOWN_AGE) out.push({ trackId: tid, start: s.start, end: s.end, owner: null, remain: SHORT_TURN_UNKNOWN });
            }
        }
        for (const k of Array.from(this.firstSeen.keys())) if (!keys.has(k)) this.firstSeen.delete(k);
        return out;
    }

    /** 特急の経路キー (サンダーバードは迂回中なら米原経由) */
    routeKey(name, dest, start, via) {
        const key = (typeof expressKeyFor === "function") ? expressKeyFor(name, dest, start) : null;
        if (key === "thunderbird" && via) return "thunderbirdVia";
        return EXPC_ROUTES[key] ? key : null;
    }

    /**
     * 経路を始発 (または今の位置) から行先まで、通る順の区間 [{ tid, from, to }] にする。
     *   at … { trackId, index } (走っている列車の位置) か null (始発駅の名前で切る)
     */
    path(rkey, startName, dest, dir, at) {
        const g = this.game;
        const legs = [];
        for (const l of EXPC_ROUTES[rkey]) {
            const tid = expcTrack(l[0], dir);
            const a = stationBlockOn(g, tid, l[1]), b = stationBlockOn(g, tid, l[2]);
            if (!a || !b) return null;
            legs.push(dir === 1 ? { tid, from: Math.min(a.index, b.index), to: Math.max(a.index, b.index) }
                                : { tid, from: Math.max(a.index, b.index), to: Math.min(a.index, b.index) });
        }
        if (dir === -1) legs.reverse();
        const inLeg = (l, i) => (i - l.from) * dir >= 0 && (l.to - i) * dir >= 0;
        // 始めの位置で切る
        let si = -1;
        if (at) {
            const own = String(at.trackId).replace("_In", "_Out");
            si = legs.findIndex(l => l.tid === own && inLeg(l, at.index));
            if (si >= 0) { legs[si].from = at.index; legs[si].tid = at.trackId; }
        }
        if (si < 0 && startName) {
            si = legs.findIndex(l => { const b = stationBlockOn(g, l.tid, startName); return b && inLeg(l, b.index); });
            if (si >= 0) legs[si].from = stationBlockOn(g, legs[si].tid, startName).index;
        }
        if (si < 0) si = 0;
        const out = legs.slice(si);
        // 行先で切る (線路図の外の行先ならそのまま端まで)
        for (let k = out.length - 1; k >= 0; k--) {
            const b = dest ? stationBlockOn(g, out[k].tid, dest) : null;
            if (b && inLeg(out[k], b.index)) { out[k].to = b.index; out.length = k + 1; break; }
        }
        return out;
    }

    /**
     * 経路が長い見合わせにかかるか。かかるなら、その手前でいちばん先の打ち切れる駅 (無ければ null) を返す。
     *   戻り値 null (かからない) / { zone, stop, atStart }
     *   t … 走っている列車 (打ち切りの駅に停まるかを見る)。生成前なら null
     */
    plan(path, dir, zones, t) {
        if (!path || !path.length || !zones.length) return null;
        const g = this.game;
        let stop = null, atStart = false, hit = null;
        for (let li = 0; li < path.length && !hit; li++) {
            const l = path[li];
            const lo = Math.min(l.from, l.to), hi = Math.max(l.from, l.to);
            // この区間でいちばん手前にかかる見合わせ
            let edge = null;
            for (const z of zones) {
                if (z.trackId !== l.tid || z.end < lo || z.start > hi) continue;
                const e = dir === 1 ? Math.max(z.start, l.from) : Math.min(z.end, l.from);
                if (edge === null || (e - edge) * dir < 0) { edge = e; hit = z; }
            }
            const blks = g.trackMgr.blocks[l.tid] || [];
            const end = edge === null ? l.to : edge - dir;
            for (let i = l.from; (end - i) * dir >= 0; i += dir) {
                const b = blks[i];
                if (!b || b.x === -1000 || !isRealStationBlock(b)) continue;
                const nm = blockStationName(b);
                if (EXPC_TERMINALS.indexOf(nm) < 0 || !canReverseAtDir(nm, dir)) continue;
                if (t && li === 0 && i === l.from && t.hasDeparted) continue;      // いま居る駅 (もう出た) は使わない
                if (t && t.passengerStopsAt && !t.passengerStopsAt(nm)) continue;
                stop = nm;
            }
            if (edge !== null && li === 0 && edge === l.from) atStart = true;
        }
        if (!hit) return null;
        return { zone: hit, stop: atStart ? null : stop, atStart: atStart };
    }

    /** 見合わせの理由と再開見込みの文 */
    whyText(z) {
        const g = this.game;
        const inc = z.owner && g.incidents ? (g.incidents.active || []).find(i => i.id === z.owner) : null;
        const what = inc ? `${inc.place}での${inc.type.name}` : `${trackLabelOf(z.trackId)}の運転見合わせ`;
        const rem = z.remain >= SHORT_TURN_UNKNOWN ? "再開見込み未定" : `再開見込み 約${Math.ceil(z.remain / 60)}分後`;
        return `${what} (${rem})`;
    }

    /** 指令のログ・輸送障害の記録に残す */
    note(kind, t, trainNo, from, to, z, msg) {
        const g = this.game;
        g.ui.updateBanner(msg, "banner-orange");
        this.events.push({ at: g.currentTime, trainNo: trainNo, kind: kind, from: from, to: to, owner: z ? z.owner : null });
        if (this.events.length > 400) this.events.shift();
        const r = g.records;
        if (!r) return;
        if (r.noteDisposition && t) r.noteDisposition(t, from, z ? "運転見合わせ" : "ダイヤの乱れ",
            kind === "取りやめ" ? "運転取りやめ" : `${from}〜${to}間 区間運休`);
        const rec = z && z.owner && r.incidents ? r.incidents.find(x => x.id === z.owner) : null;
        if (rec) {
            const body = msg.replace(/^.*?【[^】]+】\s*/, "");
            rec.actions.push({ at: r.now ? r.now() : g.currentTime, by: "運転整理", text: body });
            if (kind === "取りやめ") rec.cancelled.push(body); else rec.shortTurned.push(body);
        }
    }

    // -------------------------------------------------------------- 生成のとき
    /** その特急 (または特急の送り込み回送) を出さないなら true。区間運休なら config の行先を書き換える */
    vetoSpawn(config) {
        const g = this.game;
        let sc = null;
        if (config.type === "回送" && config.serviceChange && config.serviceChange.type === "特急") sc = config.serviceChange;
        else if (config.type !== "特急") return false;
        const zones = this.longZones(g.currentTime);
        if (!zones.length) return false;
        const name = sc ? sc.name : config.name;
        const start = sc ? sc.at : config.startName;
        const dest = sc ? sc.dest : config.dest;
        const dir = sc ? (sc.dir || (g.ops ? g.ops.directionFor(start, dest) : 0) || config.dir) : config.dir;
        const via = typeof koseiWindActive === "function" && koseiWindActive(g);
        const rkey = this.routeKey(name, dest, start, via);
        if (!rkey) return false;
        const p = this.plan(this.path(rkey, start, dest, dir, null), dir, zones, null);
        if (!p) return false;
        if (!p.stop || p.stop === start) {
            if (!this.vetoed.has(name)) {
                this.vetoed.add(name);
                this.stats.veto++; this.stats.cancel++; this.active = true;
                this.note("取りやめ", null, name, start, dest, p.zone,
                    `【運転取りやめ】${this.whyText(p.zone)} のため、特急 ${name} (${start}発 ${dest}行き) は全区間で運転を取りやめます。`);
            }
            return true;
        }
        if (sc) return false;              // 送り込みは出す。特急になったところで区間運休にする (下の update)
        const oldDest = config.dest;
        config.dest = p.stop;
        config.nextAction = "depot";
        config.serviceChange = null;
        config.saganoVia = false; config.saganoNext = null;
        config.expCutSpawn = true;
        this.stats.cut++; this.active = true;
        this.note("区間運休", null, name, start, p.stop, p.zone,
            `【区間運休】${this.whyText(p.zone)} のため、特急 ${name} (${start}発 ${oldDest}行き) は ${start}〜${p.stop}間の運転とし、` +
            `${p.stop}〜${oldDest}間は運休とします。`);
        return false;
    }

    // -------------------------------------------------------------- 走っている特急 (毎分)
    update(ct) {
        if (ct < this.next) return;
        this.next = ct + 60;
        const g = this.game;
        const zones = this.longZones(ct);
        if (!zones.length && this.active) {
            this.active = false;
            this.stats.resumed++;
            g.ui.updateBanner("【運転再開】運転見合わせが解除されました。運転を取りやめていた特急列車は、次の列車から順次通常どおり運転します。", "banner-blue");
        }
        const via = typeof koseiWindActive === "function" && koseiWindActive(g);
        for (const t of g.trains.slice()) {
            if (t.type !== "特急" || t.state === "finished" || t.state === "in_depot" || t.overnightStable) continue;
            if (t.expCut || t.state === "turning_back" || t.serviceChange) continue;
            const name = (t.dutyName && expressKeyFromName(t.dutyName)) ? t.dutyName : String(t.trainNo || "");
            const rkey = this.routeKey(name, t.dest, t.startName, !!t.tbDetour || (via && !t.isKoseiRoute));
            if (!rkey) continue;
            const blks = g.trackMgr.blocks[t.trackId] || [];
            const here = blks[t.currBlockIndex];
            const hereName = here && isRealStationBlock(here) ? blockStationName(here) : null;
            if (zones.length) {
                const at = t.hasDeparted ? { trackId: t.trackId, index: t.currBlockIndex } : null;
                const p = this.plan(this.path(rkey, t.hasDeparted ? null : (hereName || t.startName), t.dest, t.dir, at), t.dir, zones, t);
                if (p) {
                    if (!t.hasDeparted && (!p.stop || p.stop === hereName)) { this.cancelAtOrigin(t, hereName || t.startName, p.zone); continue; }
                    if (p.stop && p.stop !== t.dest) { this.cutAt(t, p.stop, p.zone); continue; }
                }
            }
            // 大きく遅れた特急は、次の打ち切れる駅で打ち切る (迂回中のサンダーバードは除く)
            if (t.hasDeparted && (t.delayTime || 0) >= EXPC_DELAY && !t.tbDetour) {
                const st = this.nextStop(t);
                if (st && st !== t.dest) {
                    this.stats.delayCut++;
                    this.cutAt(t, st, null);
                }
            }
        }
    }

    /** 走っている特急の前方の、いちばん近い打ち切れる駅 (行先より手前。無ければ null) */
    nextStop(t) {
        const g = this.game, blks = g.trackMgr.blocks[t.trackId] || [];
        /* ★新しい線区 (梅田貨物線・環状線・阪和線など) の線路の上では打ち切らない。駅の名前を本線の駅で読み、うめきた (大阪) で
             はるかを打ち切って、折り返せずに居座らせ終電を詰まらせていた (2026-12) */
        { const L = typeof branchLineOfTrack === "function" ? branchLineOfTrack(t.trackId) : null; if (L && L.isNew) return null; }
        for (let i = t.currBlockIndex + t.dir; i >= 0 && i < blks.length; i += t.dir) {
            const b = blks[i];
            if (!b || b.x === -1000) break;
            if (!isRealStationBlock(b)) continue;
            const nm = blockStationName(b);
            if (nm === t.dest) return null;
            if (g.trackMgr.isSuspended(t.trackId, i)) return null;
            if (EXPC_TERMINALS.indexOf(nm) >= 0 && canReverseAtDir(nm, t.dir) && t.passengerStopsAt(nm)) return nm;
        }
        return null;
    }

    /** 区間運休: その駅で運転を打ち切る (着いたら留置線へ入るか、回送で車両所へ) */
    cutAt(t, st, z) {
        const g = this.game;
        { const L = typeof branchLineOfTrack === "function" ? branchLineOfTrack(t.trackId) : null; if (L && L.isNew) return; }   // 新しい線区の上では打ち切らない (上の nextStop)
        const oldDest = t.dest;
        t.shortTurnPrev = { dest: t.dest, nextAction: t.nextAction, isFinalStop: t.isFinalStop };
        t.dest = st;
        t.nextAction = "depot";
        t.isFinalStop = false;
        t.shortTurnAt = st;
        t.shortTurnKey = null;            // 見合わせが解けても元の行先に戻さない
        t.saganoNext = null;
        t.expCut = { at: g.currentTime, stop: st, from: oldDest };
        if (z) { this.stats.cut++; this.active = true; }
        const why = z ? this.whyText(z) : `大幅な遅れ (約${Math.round((t.delayTime || 0) / 60)}分) によるダイヤの乱れ`;
        this.note("区間運休", t, t.trainNo, st, oldDest, z,
            `【区間運休】${why} のため、特急 ${t.trainNo} (${oldDest}行き) は ${st}止まりとし、${st}〜${oldDest}間は運休とします。`);
    }

    /** 始発駅で運転取りやめ: 編成はその駅の留置線へ入れるか、回送で車両所へ戻す */
    cancelAtOrigin(t, st, z) {
        const g = this.game;
        const name = t.trainNo, dest = t.dest;
        this.stats.cancel++;
        this.active = true;
        t.expCut = { at: g.currentTime, stop: st, from: dest, cancelled: true };
        this.note("取りやめ", t, name, st, dest, z,
            `【運転取りやめ】${this.whyText(z)} のため、特急 ${name} (${st}発 ${dest}行き) は全区間で運転を取りやめます。`);
        const blks = g.trackMgr.blocks[t.trackId] || [];
        const b = blks[t.currBlockIndex];
        const at = b && isRealStationBlock(b) ? blockStationName(b) : null;
        t.nextAction = "depot";
        if (!at || t.state === "running") { t.dest = st; return; }   // 駅に着いてから入区の処理になる
        t.retiredByBudget = true;
        if (DEPOTS[at] && depotHasRoom(at)) { t.enterDepot(at); return; }
        if (!t.tryConvertDeadhead(at)) t.remove();
    }
}

(function () {
    // 生成のときに取りやめ・区間運休を決める (特急・特急の送り込み回送はすべて GameSystem.addTrain を通る)
    const baseAdd = GameSystem.prototype.addTrain;
    GameSystem.prototype.addTrain = function (config) {
        if (config && (config.type === "特急" || (config.serviceChange && config.serviceChange.type === "特急"))) {
            const ec = this.expressCancel || (this.expressCancel = new ExpressCancel(this));
            if (ec.vetoSpawn(config)) return false;
        }
        return baseAdd.call(this, config);
    };
    // 毎分の見直し (DisruptionPlus のあとに回す)
    const baseUpd = DisruptionPlus.prototype.update;
    DisruptionPlus.prototype.update = function (ct) {
        baseUpd.call(this, ct);
        const g = this.game;
        if (!g.expressCancel) g.expressCancel = new ExpressCancel(g);
        g.expressCancel.update(ct);
    };
})();
