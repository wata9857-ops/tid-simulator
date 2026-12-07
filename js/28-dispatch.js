/* 運転指令の実体。

   ■ なぜ1か所にまとめたか
     指令は
       ・旅客向け画面 (index.html) の指令パッド
       ・Super-TID 画面 (tid.html) の指令卓
       ・別のタブから送られてきた指令 (js/29-sim-bus.js)
     の3方向から来る。以前は画面ごとに同じ処理が書かれていたので、
     ここに集めて1つの実装にした。

   ■ 使い方
     どの画面からも game.dispatch({ name: "hold", trainId: ... }) の形で呼ぶ。
     シミュレーションを持っていないタブ (従側) の場合、
     game.dispatch() は指令を本体のタブへ転送する。
     指令の中身は列車番号ではなく列車ID (t.id) で指す。
     IDは本体のタブが配ったものを、従側もそのまま受け取っている。
*/

/**
 * 段階的な運転再開 (js/26-incidents.js の RecoveryControl) で抑止中の列車か。
 * 解除できるのは指令員の操作 (cmd.by のある指令) だけにする。
 * 指令連絡の自動処理・詰まりの見張りのような内部の処理が「抑止解除」「強制発車」を
 * 出しても、順番待ちの列車を勝手に走らせない。
 */
function recoveryHoldBlocks(t, cmd) {
    return !!(t && t.recoveryHold && !(cmd && cmd.by));
}

/**
 * 指令で、その駅 (fromName) から行先 (dest) へ向かう向き。
 * 両方の駅がその列車の線路の上にあれば、線路の上の並びで決める。無ければ線区の大まかな判定 (ops.directionFor)。
 * ★ops.directionFor は「塚口・宝塚 … 行きは下り」「四条畷・木津 … 行きは上り」と本線から見た向きを返すので、
 *   JR宝塚線を尼崎へ向かう上りの列車を塚口止まりにすると「後ろの駅」と判断され、尼崎で折り返して戻っていた
 *   (学研都市線を京橋へ向かう下りの列車を四条畷止まりにしたときも同じ)。
 */
function dispatchDirectionFor(game, t, fromName, dest) {
    const blks = (t && game.trackMgr) ? game.trackMgr.blocks[t.trackId] : null;
    if (blks && fromName && dest && fromName !== dest) {
        const endName = lineEndForBeyond(dest, t && t.trackId) || dest;
        const find = (n) => blks.find(b => isRealStationBlock(b) && blockStationName(b) === n);
        const a = find(fromName), b = find(endName);
        if (a && b && a.index !== b.index) return b.index > a.index ? 1 : -1;
    }
    return game.ops.directionFor(fromName, dest);
}

/**
 * 指令が「後ろの駅」を行先にしたときの折り返し。
 * いまいる駅の配線で折り返せるなら当駅で、無理なら前方で最初に折り返せる駅で折り返す。
 * 折り返せるかは実際の配線 (渡り線・引上線) で決める (canTurnBackOnPlatform / canReverseAt)。
 *   例) 野洲 2番に着いた京都方からの列車 → 京都方の渡り線で上下の本線につながるので、当駅で折り返せる
 * 戻り値 { at, text } (折り返せる駅が無ければ null)
 */
function dispatchTurnbackPlan(game, t, newDest) {
    const blks = game.trackMgr.blocks[t.trackId];
    const b = blks ? blks[t.currBlockIndex] : null;
    const here = (b && isRealStationBlock(b)) ? blockStationName(b) : null;
    const wantDir = dispatchDirectionFor(game, t, here || t.startName, newDest);
    let at = null;
    if (here && wantDir === -t.dir) {
        // 当駅: 反対方向の線路へ、いまの番線から渡れるか
        const opp = sameSideTrackFor(t.trackId, -t.dir, b.stationIdx);
        if (canTurnBackOnPlatform(here, t.trackId, t.lane, opp) || canReverseAtDir(here, t.dir)) at = here;
    }
    if (!at && !here) {
        // 駅間にいるときは、次に着く駅そのもので折り返せるか (例: 守山〜野洲間 → 野洲で折り返し)
        const nxt = trainStationsAhead(game, t, 1)[0];
        if (nxt && canReverseAtDir(nxt, t.dir) && dispatchDirectionFor(game, t, nxt, newDest) === -t.dir) at = nxt;
    }
    if (!at) {
        // 前方で最初に折り返せる駅 (そこから新しい行先へ向きを変えて行けること)
        let name = here || trainStationsAhead(game, t, 1)[0] || t.startName;
        for (let k = 0; k < 12; k++) {
            const nx = nextReversibleAhead(name, t.dir);
            if (!nx) break;
            if (dispatchDirectionFor(game, t, nx, newDest) === -t.dir) { at = nx; break; }
            name = nx;
        }
    }
    if (!at) return null;
    const newDir = -t.dir;
    t.dest = at;
    t.isFinalStop = false;
    t.nextAction = "turnback";
    t.serviceChange = {
        at: at, type: t.type, dest: newDest,
        name: game.spawner.generateTrainNumber(t.type, newDir, at, sameSideTrackFor(t.trackId, newDir), newDest)
    };
    // すでにその駅に停まっているなら、ここで折り返しの手順に入る
    if (at === here && ["stopped", "waiting_start", "holding"].indexOf(t.state) >= 0) {
        t.state = "stopped";
        t.isFinalStop = true;
        t.hasStoppedAtCurrent = true;
        t.timer = Math.max(30, t.timer || 0);
    }
    return { at: at, text: `${at}で折り返し、${t.serviceChange.name} ${newDest}行きとする` };
}

/* 線路図の外にある行先 (そこへ向かう列車は線路図の端で消える)。
   旅客列車の行先の候補に足す。貨物列車は貨物駅の行先を別に持つ。 */
const DISPATCH_OFF_DIAGRAM_DESTS = ["篠山口", "福知山", "豊岡", "城崎温泉", "奈良", "鳥取", "岡山"];
const DISPATCH_FREIGHT_DESTS = ["吹田タ", "大阪タ", "百済タ", "安治川タ", "東京タ", "名古屋タ", "富山タ",
                                "福岡タ", "広島タ", "岡山タ", "高松タ"];

/**
 * 指令の行先変更に出す候補。
 * 決め打ちの表ではなく、線路の定義 (渡り線・引上線・車両基地・線区の端) から作る
 * (js/03-stations.js の terminableStations)。甲子園口 (折返線の2番)・吹田 (大阪方の両渡り) も入る。
 * 並びは線区ごと・線路図の順。
 */
function dispatchDestinationCandidates() {
    const list = terminableStations();
    ["宮原操", "向日町操"].forEach(n => { if (list.indexOf(n) < 0) list.push(n); });
    const lineOrder = { main: 0, ako: 1, fukuchi: 2, tozai: 3, kosei: 4, sagano: 5 };
    list.sort((a, b) => {
        const la = lineOrder[routeLineOf(a)] || 0, lb = lineOrder[routeLineOf(b)] || 0;
        if (la !== lb) return la - lb;
        return (routePosOf(a) || 0) - (routePosOf(b) || 0);
    });
    return list.concat(DISPATCH_OFF_DIAGRAM_DESTS.filter(n => list.indexOf(n) < 0));
}

/* ------------------------------------------------------------------ 指令パッドの候補 (両方の画面で共通)

   ★以前は画面ごとに駅・行先の一覧を決め打ちで持っていて、
     ・運転見合わせの開始駅・終了駅が本線の駅だけで、湖西線・JR宝塚線・JR東西線・学研都市線・赤穂線の区間を選べなかった
     ・旅客向け画面の抑止指定駅も本線の駅だけだった
     ・出区の行先に、あとから足した留置場 (近江今津・敦賀・祝園・新三田 など) が無かった
   線路の定義から作るようにした。 */

/** その線路を通る駅 (線路図の順)。運転見合わせの区間の駅の候補 */
function dispatchTrackStations(game, trackId) {
    const blks = game && game.trackMgr ? game.trackMgr.blocks[trackId] : null;
    const out = [];
    (blks || []).forEach(b => {
        if (!isRealStationBlock(b)) return;
        const n = blockStationName(b);
        if (n && out.indexOf(n) < 0) out.push(n);
    });
    return out;
}

/** その列車を「指定駅で抑止」できる駅 (これから着く駅。いま停まっている駅は含めない) */
function dispatchHoldStations(game, t) {
    if (!t || t.state === "in_depot" || t.state === "finished") return dispatchAllStations();
    const list = trainStationsAhead(game, t, 80);
    const blks = game.trackMgr.blocks[t.trackId];
    const cb = blks ? blks[t.currBlockIndex] : null;
    if (cb && isRealStationBlock(cb) && blockStationName(cb) === list[0]) list.shift();
    return list;
}

/** すべての駅 (本線 ＋ 分岐線)。列車を選んでいないときの抑止指定駅の候補 */
function dispatchAllStations() {
    const out = STATIONS.map(s => s.name);
    [KOSEI_STATIONS_MAP, FUKUCHI_STATIONS_MAP, TOZAI_STATIONS_MAP, AKO_STATIONS_MAP].forEach(m => {
        Object.values(m).forEach(n => { if (out.indexOf(n) < 0) out.push(n); });
    });
    return out;
}

/** 出区の行先の候補 (線路図の中の折り返せる駅 ＋ 留置場 ＋ 吹田貨)。出せるかは depotOutRoute で絞る */
function dispatchDepotDestCandidates() {
    const out = dispatchDestinationCandidates().filter(n => DISPATCH_OFF_DIAGRAM_DESTS.indexOf(n) < 0);
    Object.keys(DEPOTS).concat(["吹田貨"]).forEach(n => { if (out.indexOf(n) < 0) out.push(n); });
    return out;
}

/** 運転見合わせで選べる線路 [id, 表示名] */
const DISPATCH_SUSPEND_TRACKS = [
    ["Down_Out", "下り外側線"], ["Down_In", "下り内側線"], ["Up_In", "上り内側線"], ["Up_Out", "上り外側線"],
    ["Down_Hoppo", "北方貨物線 下り"], ["Up_Hoppo", "北方貨物線 上り"],
    ["Kosei_Down", "湖西線 下り"], ["Kosei_Up", "湖西線 上り"],
    ["Fukuchi_Down", "JR宝塚線 下り"], ["Fukuchi_Up", "JR宝塚線 上り"],
    ["Tozai_Down", "JR東西線・学研都市線 下り"], ["Tozai_Up", "JR東西線・学研都市線 上り"],
    ["Ako_Down", "赤穂線 下り"], ["Ako_Up", "赤穂線 上り"],
    ["Sagano_Down", "嵯峨野線 下り"], ["Sagano_Up", "嵯峨野線 上り"]
].concat(...BRANCH_LINES.filter(L => L.isNew).map(L =>
    [[L.prefix + "_Down", L.name + " " + L.downName], [L.prefix + "_Up", L.name + " " + L.upName]]));

/**
 * その列車をその駅止まりにできるか (指令の行先変更の前に確かめる)。
 * 前方の駅を終点にするときは、その向きに着いて折り返せる・入区できることが条件。
 *   例) 吹田は大阪方からの上り列車だけ折り返せる。京都方から来た下り列車は吹田止まりにできない。
 * 戻り値 null = できる / 文字列 = できない理由
 */
function dispatchTerminateProblem(game, t, dest) {
    if (!t || !dest) return null;
    if (["貨物", "回送"].indexOf(t.type) >= 0) return null;
    if (DISPATCH_OFF_DIAGRAM_DESTS.indexOf(dest) >= 0) return null;
    if (STATION_MAP[dest] === undefined) return null;
    const refSt = trainStationsAhead(game, t, 1)[0] || t.startName;
    const d = dispatchDirectionFor(game, t, refSt, dest);
    // 後ろの駅は、折り返したあとの向きで着くことになる
    const arriveDir = (d === -t.dir) ? -t.dir : t.dir;
    /* 両側が単線の交換駅 (大住・JR三山木) では折り返さない。
       ★折り返す列車が交換用の番線を塞ぎ、両隣の交換駅と向かい合って動けなくなった
         (大住で折り返した列車と松井山手の上り列車が互いに番線の空きを待ち、学研都市線が止まった)。
       京田辺はふだんから折り返しに使う駅なので除く。 */
    if (!DEPOTS[dest] && dest !== "京田辺" && typeof SINGLE_TRACK_UNITS !== "undefined" &&
        SINGLE_TRACK_UNITS.some(u => u.lo === dest) && SINGLE_TRACK_UNITS.some(u => u.hi === dest)) {
        return `${dest}駅は単線の交換駅で、折り返す列車が行き違いの番線を塞ぐため、折り返せません。`;
    }
    if (canReverseAtDir(dest, arriveDir) || DEPOTS[dest]) return null;
    if (canReverseAt(dest)) {
        return `${dest}駅は${arriveDir === 1 ? "上り" : "下り"}列車が着いても折り返せない配線です` +
               `（渡り線は${arriveDir === 1 ? "下り" : "上り"}列車の側ののどにあります）。`;
    }
    return `${dest}駅には上下をつなぐ渡り線・引上線・車両基地が無く、折り返せません。`;
}

/**
 * 行先を変えた駅に、いまの線路からはホームのある番線へ入れないとき、入れる番線を自動で手配する。
 *   例) 下り外を走る新快速を甲子園口止まりにした … 甲子園口の下り外 (下外) にはホームが無いので、
 *       尼崎で下り内へ移って 2番 (折返線) に入る着発番線変更を予約する。
 *   ★以前は、ホームの無い線に着いたところで行先が前方の駅 (灘) へ勝手に延ばされ、指令の行先変更が効かなかった。
 * 戻り値 手配の説明 / null
 */
function dispatchAutoPlatform(game, t, dest) {
    if (!t || !dest || typeof t.passengerStopsAt !== "function" || !t.passengerStopsAt(dest)) return null;
    const r0 = t.trackChangeReservation;
    if (r0 && r0.status === "pending" && r0.stationName === dest) return null;
    const sb = stationBlockOn(game, t.trackId, dest);
    if (!sb) return null;
    for (let l = 0; l < sb.lanes.length; l++) {
        if (laneHasPlatform(dest, t.trackId, l) && routeArriveAllows(dest, t.trackId, t.trackId, l)) return null;
    }
    const c = trackChangeCandidates(game, t, dest).filter(o => !o.disabled);
    if (!c.length) return null;
    // 折り返す駅なので、行き止まりの折返線があればそちらを先に
    c.sort((a, b) => {
        const pa = a.value.split(","), pb = b.value.split(",");
        return (isStubLane(dest, pb[0], +pb[1]) ? 1 : 0) - (isStubLane(dest, pa[0], +pa[1]) ? 1 : 0);
    });
    const p = c[0].value.split(",");
    const r = DISPATCH.trackChange(game, { trainId: t.id, station: dest, trackId: p[0], lane: +p[1] });
    return r && r.ok ? r.msg.replace(/。$/, "") : null;
}

const DISPATCH = {

    /* ---------------- 段階的な運転再開 (js/26-incidents.js の RecoveryControl) */
    /**
     * 抑止中の列車を解除する。
     *   count  … 線路ごとに先頭から何本 (1 / 3 / "all")
     *   stream … 線路を1つに絞る (省略で全線路)
     */
    recoveryRelease(game, cmd) {
        const p = game.recovery && game.recovery.plans.find(x => x.id === cmd.plan);
        if (!p) return { ok: false, msg: "その運転再開の手配は終わっています。" };
        const count = (cmd.count === "all") ? Infinity : Math.max(1, Number(cmd.count) || 1);
        const n = (count === Infinity && !cmd.stream)
            ? game.recovery.releaseAll(p, cmd.by || "指令")
            : game.recovery.releaseNext(p, count, cmd.stream || null, cmd.by || "指令");
        return n ? { ok: true, msg: `${p.from}〜${p.to} の抑止を ${n}本 解除しました。` }
                 : { ok: false, msg: "解除できる列車がありません。" };
    },
    /** 残りの解除を別の指令員に任せる (以後は自動で順次解除) */
    recoveryHandover(game, cmd) {
        const p = game.recovery && game.recovery.plans.find(x => x.id === cmd.plan);
        if (!p) return { ok: false, msg: "その運転再開の手配は終わっています。" };
        if (p.mode === "auto") return { ok: false, msg: `すでに ${p.by} が順次解除しています。` };
        game.recovery.handover(p, "指令の指示");
        return { ok: true, msg: `${p.from}〜${p.to} の残り ${p.held.length}本 の解除を応援の指令員に任せました。` };
    },
    /** 画面の指令員が段階的な運転再開の解除を受け持つか (Super-TID を開くと true) */
    recoveryManual(game, cmd) {
        if (game.recovery) game.recovery.manual = !!cmd.value;
        return { ok: true, msg: "" };
    },
    /** 大規模な障害を起こす (訓練) */
    majorIncident(game, cmd) {
        if (!game.recovery) return { ok: false, msg: "使えません。" };
        const inc = game.recovery.triggerMajor(cmd.kind === "snow" ? "snow" : "rain");
        return inc ? { ok: true, msg: `${inc.place}で${inc.type.name}を発生させました (訓練)。` }
                   : { ok: false, msg: "発生させる区間が見つかりませんでした。" };
    },

    /** 多客の催しの臨時輸送を開く / 閉じる (js/36-special-events.js) */
    specialEvent(game, cmd) {
        if (!game.events) return { ok: false, msg: "使えません。" };
        if (cmd.close) {
            return game.events.close(cmd.id) ? { ok: true, msg: "臨時輸送を終了しました。" }
                                             : { ok: false, msg: "その催しは開かれていません。" };
        }
        const ev = game.events.open(cmd.id, undefined, "指令");
        if (!ev) return { ok: false, msg: "その催しはすでに開かれているか、見つかりません。" };
        return { ok: true, msg: `${ev.def.name} (${ev.def.at}) の臨時輸送を始めました。開演 ${tidLikeClock(ev.showFrom)}。` };
    },

    /** 即時抑止 / 指定駅で抑止 */
    hold(game, cmd) {
        const t = game.getTrain(cmd.trainId);
        if (!t) return { ok: false, msg: "対象の列車が見つかりません。" };
        if (cmd.at) {
            /* その列車がこれから通らない駅 (通過済み・別の線区) を指定しても抑止は掛からないので断る */
            if (t.state !== "in_depot" && dispatchHoldStations(game, t).indexOf(cmd.at) < 0) {
                return { ok: false, msg: `${t.trainNo} はこの先 ${cmd.at} を通りません。` };
            }
            t.plannedStop = cmd.at;
            game.ui.updateBanner(`【指令】${t.trainNo} に ${cmd.at}駅での抑止を手配しました。`, "banner-orange");
            return { ok: true, msg: `${t.trainNo} を ${cmd.at} で抑止します。` };
        }
        t.isManuallySuspended = true;
        t.manualSuspendTimer = 0;
        t.hasNotifiedSuspendLong = false;
        t.plannedStop = null;
        game.ui.updateBanner(`【指令】${t.trainNo} を即時抑止しました。`, "banner-orange");
        return { ok: true, msg: `${t.trainNo} を即時抑止しました。` };
    },

    /** 抑止解除 */
    release(game, cmd) {
        const t = game.getTrain(cmd.trainId);
        if (!t) return { ok: false, msg: "対象の列車が見つかりません。" };
        if (recoveryHoldBlocks(t, cmd)) return { ok: false, msg: `${t.trainNo} は運転再開の順番待ちで抑止中です。` };
        t.isManuallySuspended = false;
        t.manualSuspendTimer = 0;
        t.hasNotifiedSuspendLong = false;
        t.plannedStop = null;
        if (t.state === "holding") { t.state = "running"; t.timer = 15; }
        game.ui.updateBanner(`【指令】${t.trainNo} の抑止を解除しました。`, "banner-orange");
        return { ok: true, msg: `${t.trainNo} の抑止を解除しました。` };
    },

    /**
     * 強制発車。
     * 抑止を解いたうえで、続行間隔の自動判定を1回だけ飛ばす指令扱いの操作。
     * 自動の運転整理そのものは変えない。進路が開通していなければ発車しない。
     * 留置場で待機中の車両に対しては強制出区になる。
     */
    force(game, cmd) {
        const t = game.getTrain(cmd.trainId);
        if (!t) return { ok: false, msg: "対象の列車が見つかりません。" };
        if (recoveryHoldBlocks(t, cmd)) return { ok: false, msg: `${t.trainNo} は運転再開の順番待ちで抑止中です。` };

        if (t.state === "in_depot") {
            if (!t.depotOutConfig) {
                return { ok: false, msg: "この編成には出区する運用が設定されていません。" };
            }
            t.forceDepotOut = true;
            t.timer = 0;
            t.tryDepotOut(t.startName, true);
            game.ui.updateBanner(
                `【指令介入】${t.trainNo || "予備車"} に ${t.startName}留置場からの強制出区を指示しました。`,
                "banner-orange");
            return { ok: true, msg: "強制出区を指示しました。" };
        }

        const wasHeld = t.isManuallySuspended || t.plannedStop;
        t.isManuallySuspended = false;
        t.manualSuspendTimer = 0;
        t.hasNotifiedSuspendLong = false;
        t.plannedStop = null;
        t.forceStart = true;
        t.timer = 0;                       // 次のTickで発車判定に入る
        if (t.state === "holding") t.state = "running";
        if (t.nextAction === "wait_instruction") t.nextAction = "turnback";

        const blks = game.trackMgr.blocks[t.trackId];
        const blk = blks ? blks[t.currBlockIndex] : null;
        const where = blk ? (blockStationName(blk) || "駅間") : "駅間";
        game.ui.updateBanner(
            `【指令介入】${where}${wasHeld ? "で抑止中" : "停車中"}の ${t.trainNo} に強制発車を指示しました。`,
            "banner-orange");
        return { ok: true, msg: `${t.trainNo} に強制発車を指示しました。` };
    },

    /** 行先・種別・終着後の処置の変更 */
    change(game, cmd) {
        const t = game.getTrain(cmd.trainId);
        if (!t) return { ok: false, msg: "対象の列車が見つかりません。" };
        const changed = [];

        if (cmd.type && cmd.type !== "no_change") {
            // その編成でその種別に変えられるかを確かめる (規則違反を作らない)
            if (!t.canChangeTypeTo(cmd.type)) {
                return { ok: false, msg: `いまの編成では ${cmd.type} に変更できません。` };
            }
            game.spawner.activeTrainNos.delete(t.trainNo);
            t.type = cmd.type;
            if (cmd.type === "回送" || cmd.type === "臨時") {
                t.trainNo = cmd.type.charAt(0) + String(t.trainNo).replace(/\D/g, "");
            }
            t.dutyName = t.trainNo;
            game.spawner.activeTrainNos.add(t.trainNo);
            changed.push("種別を" + cmd.type + "に変更");
        }
        if (cmd.dest) {
            const why = dispatchTerminateProblem(game, t, cmd.dest);
            if (why) return { ok: false, msg: `${t.trainNo} を ${cmd.dest} 止まりにできません。${why}` };
            const oldDest = t.dest, oldFinal = t.isFinalStop;
            t.dest = cmd.dest;
            t.isFinalStop = false;
            t.updateKoseiRoute();
            /* ★いまの向きのままでは行けない行先 (後ろの駅) を指定されたときは、
                 実際の配線で折り返せる駅で折り返させる (serviceChange)。
                 以前はそのまま行先だけを書き換えていたため、行先の見張り
                 (js/27-operations.js の fixUnreachableDest) が「行けない」と判断して、
                 すぐに前方 (野洲なら米原方) の行先へ戻していた。 */
            // 駅間にいるときは、次に着く駅から見て行けるかを判断する (canReach は駅間では判断しない)
            const refSt = trainStationsAhead(game, t, 1)[0];
            const refDir = refSt ? dispatchDirectionFor(game, t, refSt, cmd.dest) : 0;
            if (game.ops && (!game.ops.canReach(t) || (refDir !== 0 && refDir === -t.dir && refSt !== cmd.dest))) {
                const tb = dispatchTurnbackPlan(game, t, cmd.dest);
                if (!tb) {
                    t.dest = oldDest; t.isFinalStop = oldFinal; t.updateKoseiRoute();
                    return { ok: false, msg: `${t.trainNo} は、いまの位置から折り返せる駅がないため ${cmd.dest} へは行けません。` };
                }
                changed.push(tb.text);
            } else {
                changed.push("行先を" + cmd.dest + "に変更");
                const auto = dispatchAutoPlatform(game, t, cmd.dest);
                if (auto) changed.push(auto);
            }
        }
        if (cmd.action) { t.nextAction = cmd.action; changed.push("終着後の処置を変更"); }

        // 運行継続の判断待ちだった場合は、この指令で運転を再開させる
        if (t.isJudging) {
            t.isJudging = false;
            t.minorTrouble = false;
            t.troubleInfo = { active: false, cause: "", status: "" };
            t.state = "running"; t.timer = 15;
            changed.push("運転再開を指示");
        }
        if (!changed.length) return { ok: false, msg: "変更する内容がありません。" };
        game.ui.updateBanner(`【指令】${t.trainNo} — ${changed.join(" / ")}。`, "banner-orange");
        return { ok: true, msg: changed.join(" / ") };
    },

    /**
     * 着発番線変更 (転線) の予約。
     * 入れるかどうかを先に確かめる (js/13-train-hold.js の trackChangeCheck)。
     * trackId が "cancel" なら予約を取り消す。
     */
    trackChange(game, cmd) {
        const t = game.getTrain(cmd.trainId);
        if (!t) return { ok: false, msg: "対象の列車が見つかりません。" };
        if (cmd.trackId === "cancel") {
            const r = t.trackChangeReservation;
            if (!r || r.status !== "pending") return { ok: false, msg: "取り消す予約がありません。" };
            r.status = "cancelled";
            game.ui.updateBanner(
                `【指令】${t.trainNo} の${r.stationName}駅 ${r.label || ""}への着発番線変更を取り消しました。`,
                "banner-orange");
            return { ok: true, msg: "番線変更の予約を取り消しました。" };
        }
        const lane = parseInt(cmd.lane, 10);
        const ck = trackChangeCheck(game, t, cmd.station, cmd.trackId, isNaN(lane) ? -1 : lane);
        if (!ck.ok) return { ok: false, msg: ck.msg };
        t.trackChangeReservation = {
            stationName: cmd.station, targetTrackId: cmd.trackId,
            targetLane: lane, label: ck.label, status: "pending",
            setAt: game.currentTime, setDir: t.dir, waitSince: null,
            // 手前の駅で外側線⇔内側線を移るとき (js/13-train-hold.js の trackChangeArrival)
            arriveTrack: ck.via ? ck.arriveTrack : null, viaStation: ck.via || null
        };
        game.ui.updateBanner(
            `【指令】${t.trainNo} の${cmd.station}駅の着発番線を ${ck.label}（${trackLabelOf(cmd.trackId)}）に変更します${ck.viaText || ""}。`,
            "banner-orange");
        // すでにその駅に居るなら、その場で転線する
        t.applyTrackReservation();
        const r = t.trackChangeReservation;
        const done = r.status === "done";
        return { ok: true, msg: done ? `${cmd.station}駅 ${ck.label}へ転線しました。`
                                     : `${cmd.station}駅 ${ck.label}への着発番線変更を予約しました${ck.viaText || ""}。` };
    },

    /**
     * 留置場からの出区。
     *
     * ★向きは線区のつながりから決める (js/06-fleet.js の routeDirection)。
     *   以前は駅インデックスを比べるだけだったので、
     *     ・放出の電留線 → 本線の京都 … 放出 46 < 京都 55 で「上り」になり、
     *       放出から四条畷方の行き止まりへ走り出していた
     *     ・放出の電留線 → 放出       … 差が無いのに「上り」扱い
     *   となっていた。放出の電留線は放出駅の四条畷方 (徳庵との間) にあり、
     *   本線へ向かう列車は必ず放出駅を尼崎方 (下り) へ抜ける。
     *   方向転換しないと行けない行先・同じ駅は、ここで断る。
     */
    depotOut(game, cmd) {
        const dep = DEPOTS[cmd.depot];
        if (!dep) return { ok: false, msg: "留置場が見つかりません。" };
        if (!cmd.dest) return { ok: false, msg: "行先を選んでください。" };
        const check = depotOutRoute(game, cmd.depot, cmd.dest, cmd.type);
        if (!check.ok) return { ok: false, msg: check.msg };
        // 待機編成 (在庫) を選んだときは、ここで出区を待つ列車にする (js/04-depots.js)
        const t = (typeof cmd.trainId === "string" && cmd.trainId.indexOf("pool:") === 0)
            ? depotTrainFromPool(game, cmd.depot, cmd.trainId.slice(5))
            : game.getTrain(cmd.trainId);
        if (!t || t.state !== "in_depot") return { ok: false, msg: "該当の車両が見つかりません。" };
        const dir = check.dir;

        t.type = cmd.type;
        t.dest = cmd.dest;
        t.dir = dir;
        if (t.trainNo) game.spawner.activeTrainNos.delete(t.trainNo);
        t.trainNo = game.spawner.generateTrainNumber(cmd.type, dir, cmd.depot,
            depotTrackId(cmd.depot, dir, cmd.type), cmd.dest);
        t.dutyName = t.trainNo;
        /* 終着後の処置。指定が無ければ、回送は入区、営業列車は折り返し。
           ★以前は前の運用の値が残っていて、回送なのに折り返しを試みることがあった。 */
        t.nextAction = cmd.action || (cmd.type === "回送" ? "depot" : "turnback");
        t.isFinalStop = false;
        t.depotOutConfig = { type: cmd.type, dest: cmd.dest, trainNo: t.trainNo,
                             dir: dir, dutyName: t.trainNo };
        t.timer = (cmd.delayMin | 0) * 60;
        t.forceDepotOut = true;
        if (t.timer === 0) {
            t.tryDepotOut(cmd.depot, true);
        } else {
            game.ui.updateBanner(
                `【出区予約】${t.trainNo} は ${cmd.delayMin}分後に ${cmd.depot}留置場から出区します。`,
                "banner-orange");
        }
        return { ok: true, msg: `${t.trainNo} の出区を手配しました (${dir === 1 ? "上り" : "下り"}方向)。` };
    },

    /** 運転見合わせの設定 */
    suspend(game, cmd) {
        const blks = game.trackMgr.blocks[cmd.trackId];
        if (!blks) return { ok: false, msg: "その線路はありません。" };
        if (!cmd.from || !cmd.to) return { ok: false, msg: "区間の両端の駅を選んでください。" };
        /* 駅はその線路の駅のブロックを名前で探す (分岐線・北方貨物線の駅も同じ扱い) */
        const byName = (n) => blks.find(b => isRealStationBlock(b) && blockStationName(b) === n) ||
                              blks.find(b => STATION_MAP[n] !== undefined && b.stationIdx === STATION_MAP[n] && b.x !== -1000);
        const sB = byName(cmd.from), eB = byName(cmd.to);
        if (!sB || !eB) return { ok: false, msg: "その線路にはこの区間がありません。" };
        // 両端の駅そのものは含めない (駅への進入と折り返しができるようにする)
        const lo = Math.min(sB.index, eB.index) + 1, hi = Math.max(sB.index, eB.index) - 1;
        if (lo > hi) return { ok: false, msg: "区間が短すぎます。" };
        game.trackMgr.manualSuspensions.push({ trackId: cmd.trackId, start: lo, end: hi });
        game.ui.updateBanner(`【指令】${cmd.from}〜${cmd.to} 間の運転を見合わせます。`, "banner-red");
        return { ok: true, msg: `${cmd.from}〜${cmd.to} を見合わせに設定しました。` };
    },

    /** 運転見合わせの全解除 */
    clearSuspend(game) {
        game.trackMgr.manualSuspensions = [];
        game.signals.clearFaults();
        game.trains.forEach(t => { if (t.state === "holding") { t.state = "running"; t.timer = 15; } });
        game.ui.updateBanner("【指令】運転見合わせを全て解除しました。", "banner-orange");
        return { ok: true, msg: "見合わせを全解除しました。" };
    },

    /** 防護無線の発報 */
    radio(game) {
        const inc = game.incidents.trigger("jinshin");
        if (!inc) {
            game.setRadioZone(null);   // 場所が決まらないので全線
            game.ui.updateBanner(
                "🚨【防護無線】指令により防護無線を発報しました。付近の列車は直ちに停車してください。",
                "banner-red");
        }
        return { ok: true, msg: "防護無線を発報しました。" };
    },

    /** 防護無線・見合わせの全解除 */
    clearRadio(game) {
        game.clearEmergency();
        return { ok: true, msg: "防護無線を解除しました。" };
    },

    /**
     * シミュレーション時間の進み方の倍率。
     * 変えるのは「1Tick進めるのに待つ実時間」だけで、
     * 1Tickの中身 (CONFIG.TICK_SEC) には触らない。
     * 2画面で開いているときは、本体のタブで時間が進むので
     * ここを通して共有する。
     */
    timeScale(game, cmd) {
        const v = setTimeScale(cmd.value);
        game.ui.updateBanner(
            `【設定】シミュレーション時間の進み方を ${v.toFixed(2)}倍にしました。`, "banner-blue");
        return { ok: true, msg: `時間の倍率を ${v.toFixed(2)}倍にしました。`, value: v };
    },

    /** 曜日の種別 (平日 / 土休日)。快速の走行線路の規則が変わる。 */
    dayType(game, cmd) {
        const v = setDayType(cmd.value);
        game.ui.updateBanner(
            `【設定】ダイヤを${v === "holiday" ? "土曜・日曜・祝日" : "平日"}に切り替えました。`,
            "banner-blue");
        return { ok: true, msg: "ダイヤの曜日を切り替えました。", value: v };
    }
};

/**
 * 留置場からその行先へ出区できるかを確かめ、出る向きを返す。
 *   { ok: true, dir } / { ok: false, msg }
 * 指令パッドの行先一覧の絞り込みにも使う (js/42-tid-ui.js)。
 */
function depotOutRoute(game, depotName, dest, type) {
    if (!DEPOTS[depotName]) return { ok: false, msg: "留置場が見つかりません。" };
    const dir = routeDirection(depotName, dest);
    if (!dir) return { ok: false, msg: routeDirectionReason(depotName, dest) };
    /* 出たとたんに線区の端になる向き (放出の電留線から四条畷方など) は組めない。
       線路図の外へは出られないので、行き止まりに列車が残ってしまう。 */
    const tid = depotTrackId(depotName, dir, type || "回送");
    const blks = game && game.trackMgr ? game.trackMgr.blocks[tid] : null;
    if (blks) {
        const st = blks.find(b => b.x !== -1000 && (b.isStation || b.hoppoStationName) &&
                                  blockStationName(b) === depotName);
        const ahead = st ? blks[st.index + dir] : null;
        if (st && (!ahead || ahead.x === -1000)) {
            return { ok: false, msg: `${depotName}の留置場から${dest}方へは、線路図の範囲の外になるため出区できません。` };
        }
    }
    return { ok: true, dir: dir };
}

/**
 * 指令を実行する。
 * シミュレーションを持っていないタブ (従側) なら、本体のタブへ転送する。
 */
GameSystem.prototype.dispatch = function (cmd) {
    // 画面の指令員が出した指令 (記録で、別の指令員の代行処理と区別する)
    if (cmd && !cmd.by) cmd.by = "指令";
    if (this.bus && !this.bus.isHost) {
        this.bus.send(cmd);
        return { ok: true, msg: "指令を送信しました。", forwarded: true };
    }
    return this.applyCommand(cmd);
};

/** 指令をこのタブで実行する (本体のタブ、または転送されてきた指令) */
GameSystem.prototype.applyCommand = function (cmd) {
    const fn = DISPATCH[cmd && cmd.name];
    if (!fn) return { ok: false, msg: "不明な指令です。" };
    try {
        const r = fn(this, cmd) || { ok: true, msg: "" };
        // 輸送障害の対応中なら、指令の措置として記録に残す (js/32-records.js)
        if (this.records) this.records.dispatcherCommand(cmd, r);
        return r;
    } catch (e) {
        console.error("指令の実行に失敗しました", cmd, e);
        return { ok: false, msg: "指令の実行に失敗しました。" };
    }
};
