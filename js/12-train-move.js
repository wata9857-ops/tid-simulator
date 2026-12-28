/* このファイルは index.html から分割されたものです。
   Train: 進行(ブロック移動)と停車判定 */

/**
 * 線区の端 (前方が線路の無いプレースホルダ) に着いたときの終点扱い。
 *
 * ★以前は move() の中に書いてあり、しかも
 *     if (this.state !== "stopped") { … }
 *   という条件が付いていた。状態が "holding" のあいだ move() は
 *   呼ばれないので、いちど抑止に入った列車は二度と終点扱いにならず、
 *   放出・新三田のような線区の端に溜まり続けていた。
 *   そこが詰まると線区いっぱいに列車が連なり、尼崎で着発線を共有している
 *   本線の下りまで止まっていた (乱数の種による詰まりの崩壊の主因)。
 *
 * 戻り値: 終点扱いにしたら true
 */
Train.prototype.endOfLineStop = function () {
    if (this.isFinalStop) return false;      // すでに終点扱い
    const blks = this.game.trackMgr.blocks[this.trackId];
    const here = blks ? blks[this.currBlockIndex] : null;
    let endName = blockStationName(here);
    /* ★駅でない所 (駅と駅のあいだ) で線区の端に当たったときは、
       直前に通った駅を終点として扱う。行先が空のままだと、
       その後の入区・回収の処理が留置場を決められない。 */
    if (!endName || !isRealStationBlock(here)) {
        endName = "";
        for (let k = 1; blks && k <= UNITS_PER_STATION * 2; k++) {
            const b = blks[this.currBlockIndex - this.dir * k];
            if (b && b.x !== -1000 && isRealStationBlock(b)) { endName = blockStationName(b); break; }
        }
    }
    this.turnbackTrack = null;
    this.state = "stopped";
    this.hasStoppedAtCurrent = true;
    this.isFinalStop = true;
    this.timer = 30;
    this.stuckTime = 0;
    this.dest = endName || this.dest;
    if (!this.nextAction || this.nextAction === "turnback") this.nextAction = "depot";
    return true;
};
/**
 * 線路図の外にある行先について、その手前で運転を打ち切る線区の端の駅。
 * 線路図の中の駅なら null。
 */
const BEYOND_LINE_END = {
    // 山陽本線 上郡より西 (岡山方面)・智頭急行 (特急スーパーはくと)
    "三石": "上郡", "岡山": "上郡", "岡山タ": "上郡", "広島タ": "上郡", "福岡タ": "上郡",
    "高松タ": "上郡", "鳥取": "上郡", "倉吉": "上郡",
    // 赤穂線 播州赤穂より先
    "日生": "播州赤穂", "長船": "播州赤穂",
    // 学研都市線 木津より先
    "奈良": "木津", "加茂": "木津",
    // JR宝塚線 新三田より先
    "篠山口": "新三田", "福知山": "新三田", "豊岡": "新三田", "城崎温泉": "新三田"
    /* ★関空特急はるか … 以前は「新大阪で打ち切り」(線路図の外) にしていた。2026-12 から新大阪 → 梅田貨物線 (うめきた) →
         西九条 → 環状線 → 天王寺 → 阪和線 を線路図の中で走る (js/03-stations.js の LINE_JUNCTIONS・LINE_TURNS) */
};
/**
 * 線区の端の駅から、線路の続きの無い向きへ発車して別の線路へ出られるか (2026-12)。
 *   ・直通 (LINE_JUNCTIONS) で別の線区へ出る (新大阪始発のおおさか東線の大阪 (うめきた) 行き → 梅田貨物線)
 *   ・駅の違う乗り移り (LINE_TURNS の toAt。環状線の寺田町 ⇔ 天王寺 の半円)
 * 出られれば { track, idx, block, turn } を返す。線区の端の判定 (lineEndAhead・checkHold) がここを見て、終点扱いにしない。
 */
Train.prototype.departBridge = function () {
    const tm = this.game.trackMgr;
    const blks = tm.blocks[this.trackId];
    const cb = blks ? blks[this.currBlockIndex] : null;
    if (!cb || cb.stationIdx === undefined || this.turnbackTrack) return null;
    const nextIdx = this.currBlockIndex + this.dir;
    const jt = lineJunctionTrack(this.trackId, cb.stationIdx, this.dest);
    if (jt && trackDirOf(jt) === this.dir && tm.blocks[jt]) {
        const b = tm.blocks[jt][nextIdx];
        if (b && b.x !== -1000) return { track: jt, idx: nextIdx, block: b, turn: null };
    }
    if (blockStationName(cb) !== this.dest) {
        const u = lineDepartTurnAt(this.trackId, cb.stationIdx);
        const b = u && tm.blocks[u.to] ? tm.blocks[u.to][u.toAt * UNITS_PER_STATION] : null;
        if (b && b.x !== -1000) return { track: u.to, idx: u.toAt * UNITS_PER_STATION, block: b, turn: u };
    }
    return null;
};
function lineEndForBeyond(dest, trackId) {
    /* ★新しい線区 (2026-12) の線路を走る列車は、行先が新しい線区の駅 (奈良・関西空港など) なら線路図の中で着ける。
         表の打ち切りは、学研都市線・本線から線路図の外として向かう列車のためのもの */
    const L = trackId && branchLineOfTrack(trackId);
    const dl = BRANCH_LINE_BY_KEY[stationBranchLine(dest)];
    if (L && L.isNew && dl && dl.isNew) return null;
    return BEYOND_LINE_END[dest] || null;
}

/**
 * 終着列車の「反対側の着発線への到着」。
 *
 * 到着する側ののどに上下をつなぐ渡り線がある駅 (js/03-stations.js の
 * STATION_ARRIVAL_CROSSOVER) では、その駅で折り返す列車は反対方向の
 * 着発線にも入れる。そうすれば折り返したあと渡り線を通らずに発車できる。
 *
 * 反対側に2本以上空きがあるとき (反対方向の列車のぶんを1本残せるとき)、
 * または自分の側が満線のときに使う。使えないときは null。
 *   戻り値 { trackId, block, lane }
 */
Train.prototype.terminalCrossArrival = function (nextBlock) {
    if (globalThis.__NO_CROSS) return null;
    if (!nextBlock || !isRealStationBlock(nextBlock)) return null;
    if (this.serviceChange || this.trackChangeReservation) return null;
    const st = blockStationName(nextBlock);
    if (!st || st !== this.dest) return null;
    /* ★ホームのままでは来た方へ渡れない駅 (灘の下りなど。js/03-stations.js の mustCrossOnArrival) では、
         着くときに反対側のホームへ入るしかない。回送でも、反対側に1本しか空きが無くても入れる */
    const must = trackDirOf(this.trackId) === this.dir && mustCrossOnArrival(st, this.dir);
    if (["普通", "快速", "新快速"].indexOf(this.type) < 0 && !(must && this.type === "回送")) return null;
    if (this.nextAction && ["turnback", "depot"].indexOf(this.nextAction) < 0) return null;
    if (!canCrossArriveAt(st, this.dir)) return null;
    // 留置場に入る列車は反対側へ入れる意味が無い
    const dep = DEPOTS[st];
    if (dep && !dep.turnbackFirst && dep.trains.length < dep.capacity) return null;
    const oppId = this.oppositeTrackId(st);
    if (!oppId || oppId === this.trackId) return null;
    const ob = this.game.trackMgr.blocks[oppId];
    const oppB = ob ? ob[nextBlock.index] : null;
    if (!oppB || oppB.x === -1000 || blockStationName(oppB) !== st) return null;
    const oppFree = oppB.lanes.filter(l => l === null).length;
    if (oppFree === 0) return null;
    const ownFree = nextBlock.lanes.filter(l => l === null).length;
    if (oppFree < 2 && ownFree > 0 && !must) return null;
    // 反対側の着発線のうち、折り返して出ていける番線 (外側から) を選ぶ
    let lane = -1;
    for (let l = oppB.lanes.length - 1; l >= 0; l--) {
        // ホームのある線だけ (終着駅で客扱いをするので)
        // ★のどの渡り線がつながる番線だけ (宝塚は 2番だけ。js/03-stations.js の throatLaneOk)
        if (oppB.lanes[l] === null && canDepartTo(st, oppId, l, oppId) && laneHasPlatform(st, oppId, l) &&
            throatLaneOk(st, oppId, l)) { lane = l; break; }
    }
    if (lane < 0) return null;
    return { trackId: oppId, block: oppB, lane: lane };
};

/**
 * 進行方向と同じ向きの、同じ側の線路ID (上り外 ⇔ 下り外 など)。
 * 内側線の無い所では外側線にする。
 */
function sameSideTrackFor(trackId, dir, stIdx) {
    let tid;
    if (isBranchTrack(trackId)) {
        tid = lineTrackId(trackId, dir);
    } else if (trackId.indexOf("Hoppo") >= 0) {
        tid = (dir === 1) ? "Up_Hoppo" : "Down_Hoppo";
    } else {
        tid = (dir === 1 ? "Up_" : "Down_") + (trackId.indexOf("In") >= 0 ? "In" : "Out");
        if (tid.indexOf("In") >= 0 && !innerTrackExists(stIdx)) tid = tid.replace("In", "Out");
    }
    return tid;
}

/**
 * ★線路の向きと列車の向きの食い違いを直す (逆走させないための見張り)。
 *
 * 終着列車は反対側の着発線へ入ることがあり (terminalCrossArrival)、
 * 折り返しは「その場で向きだけ変え、発車のときに渡る」形にしている。
 * そのあとで運転整理 (回送への変更・内側線から外側線への転線など) が
 * 線路を付け替えると、たとえば「上り外側線にいる下り列車」ができ、
 * そのまま走り出すと上り線を逆走して上り列車と向かい合ってしまう
 * (実測: 西明石で反対側に着いた普通が回送に変わり、大久保まで上り線を逆走した)。
 *
 * 駅にいるあいだに食い違いを見つけたら、発車のときに入る線路
 * (turnbackTrack) を正しい側にしておく。駅の渡り線を通って正しい線路へ出る。
 */
Train.prototype.fixDirectionTrack = function () {
    // 向きの合わない「発車のときに入る線路」は古い印なので捨てる
    if (this.turnbackTrack && trackDirOf(this.turnbackTrack) &&
        trackDirOf(this.turnbackTrack) !== this.dir) this.turnbackTrack = null;
    const td = trackDirOf(this.trackId);
    if (!td || td === this.dir) return;
    if (this.turnbackTrack && trackDirOf(this.turnbackTrack) === this.dir) return;
    /* 終着駅で折り返しを待っているあいだは直さない
       (反対側の着発線に着いた列車は、折り返すと向きが線路と合う) */
    if (this.isFinalStop || this.state === "turning_back") return;
    const blks = this.game.trackMgr.blocks[this.trackId];
    const b = blks ? blks[this.currBlockIndex] : null;
    if (!b || !isRealStationBlock(b)) return;
    const want = sameSideTrackFor(this.trackId, this.dir, b.stationIdx);
    const wb = this.game.trackMgr.blocks[want];
    if (!wb || !wb[this.currBlockIndex] || wb[this.currBlockIndex].x === -1000) return;
    this.turnbackTrack = want;
};

/**
 * 番線を共有する分岐駅 (相生) で、これから進む線路の名前に付け替える。
 * レーンの配列そのものを共有している (js/05-track-manager.js) ので、
 * 付け替えても在線の位置は変わらない。
 *   相生 … 赤穂線から来た上り列車は本線 (上り外) へ、
 *           赤穂線へ向かう下り列車は赤穂線 (赤穂線下り) へ。
 */
Train.prototype.relabelAtSharedJunction = function () {
    const blks = this.game.trackMgr.blocks[this.trackId];
    const cb = blks ? blks[this.currBlockIndex] : null;
    if (!cb || cb.stationIdx !== AKO_JUNCTION_IDX || !isRealStationBlock(cb)) return;
    let want = null;
    const toAko = AKO_THROUGH_DESTS.indexOf(this.dest) >= 0;
    if (this.dir === 1 && this.trackId === "Ako_Up") want = "Up_Out";
    else if (this.dir === -1 && this.trackId === "Down_Out" && toAko) want = "Ako_Down";
    else if (this.dir === -1 && this.trackId === "Ako_Down" && !toAko) want = "Down_Out";
    if (!want) return;
    const tb = this.game.trackMgr.blocks[want];
    const nb = tb ? tb[this.currBlockIndex] : null;
    if (!nb || nb.lanes !== cb.lanes) return;          // 共有していない (念のため)
    if (this.turnbackTrack === this.trackId) this.turnbackTrack = null;
    this.trackId = want;
    if (this.turnbackTrack === want) this.turnbackTrack = null;
};

Train.prototype.move = function () {
        const blks = this.game.trackMgr.blocks[this.trackId];
        let nextIdx = this.currBlockIndex + this.dir;      // 駅の違う乗り移り (寺田町 ⇔ 天王寺) では下で付け替える
        /* ★引上線で向きを変える列車は、引上線へ入って戻るまで発車しない (渡り線が無いので、そのまま出るとワープになる) */
        if (this.sidingTurnPending && !isSidingTrack(this.trackId)) { this.state = "holding"; this.timer = 15; return; }
        if (nextIdx < 0 || nextIdx >= blks.length) { this.remove(); return; }

        /* ★折り返した直後は、到着した番線 (反対方向の線路) に留まっている。
           前方は「発車で入る線路」で見る。自分の線路で見ると、
           複々線・分岐線の端では線路の無い区間を指してしまう。 */
        const aheadBlks = (this.turnbackTrack && this.game.trackMgr.blocks[this.turnbackTrack])
            ? this.game.trackMgr.blocks[this.turnbackTrack] : blks;
        /* 行き止まりの折返線 (甲子園口の2番) から、行き止まりの方へは進めない。
           (折り返して反対の線路へ出る列車は turnbackTrack を持っている) */
        {
            const cb0 = blks[this.currBlockIndex];
            const stn0 = cb0 && isRealStationBlock(cb0) ? blockStationName(cb0) : null;
            const stub0 = stn0 && STATION_STUB_LANES[stn0];
            if (stub0 && this.dir === stub0.deadEnd && !this.turnbackTrack && isStubLane(stn0, this.trackId, this.lane)) {
                this.state = "holding"; this.timer = 15;
                this.stubBlocked = (this.stubBlocked || 0) + 1;
                // 長く止まるなら、その場で折り返して反対の線路へ出す (取り残さない)
                if (this.stubBlocked >= 8 && this.game.ops.moveToOppositeTrack(this, stn0, -this.dir)) {
                    this.stubBlocked = 0;
                    if (["回送", "貨物"].indexOf(this.type) < 0) this.dest = this.game.spawner.fallbackTerminal(this.dir, stn0, this.trackId);
                    else if (this.type === "回送") {
                        /* ★回送も、向きを変えたあとの前方の車両所へ向ける (以前は行き止まりの方の行先のまま残った) */
                        const nd = this.game.ops.nearestDepotAhead(this, stn0);
                        this.dest = (nd && nd.ahead) ? nd.name : this.game.spawner.fallbackTerminal(this.dir, stn0, this.trackId);
                        this.nextAction = "depot";
                    }
                }
                return;
            }
        }

        let nextBlock = aheadBlks[nextIdx];
        if (!nextBlock) { this.remove(); return; }

        /* ★線路の無い区間 (x === -1000 のプレースホルダ) へは進ませない。
           湖西線・JR宝塚線・JR東西線・北方貨物線は本線とインデックスを
           共有していて、線区の外はプレースホルダになっている。
           以前はここを素通りできてしまい、線路の無い場所を走り続ける
           列車が生まれていた。線区の端に着いたら、そこで運転を打ち切る。 */
        let arcTurn = null;
        if (nextBlock.x === -1000) {
            /* ★線区の端の駅から、直通 (LINE_JUNCTIONS) で別の線区へ出る列車 (新大阪始発のおおさか東線の大阪行き →
                 梅田貨物線 など) は、出ていく線路の次のブロックへ進む */
            const cb0 = blks[this.currBlockIndex];
            const jt0 = (cb0 && cb0.stationIdx !== undefined && !this.turnbackTrack)
                ? lineJunctionTrack(this.trackId, cb0.stationIdx, this.dest) : null;
            const jb0 = (jt0 && trackDirOf(jt0) === this.dir && this.game.trackMgr.blocks[jt0])
                ? this.game.trackMgr.blocks[jt0][nextIdx] : null;
            /* ★駅の違う乗り移り (LINE_TURNS の toAt。環状線の寺田町[60] ⇔ 天王寺[59])。線区の端の駅を発車して、
                 半円の上を runSec 秒走り、向きを変えてもう半分の段の toAt の駅に入る */
            const arc0 = (!jb0 && cb0 && cb0.stationIdx !== undefined && !this.turnbackTrack && blockStationName(cb0) !== this.dest)
                ? lineDepartTurnAt(this.trackId, cb0.stationIdx) : null;
            const ab0 = arc0 && this.game.trackMgr.blocks[arc0.to] ? this.game.trackMgr.blocks[arc0.to][arc0.toAt * UNITS_PER_STATION] : null;
            if (ab0 && ab0.x !== -1000) {
                const key0 = this.trackId + "@" + this.currBlockIndex;
                if (this._arcRun !== key0) {          // 半円の上を走る時間 (この駅の閉塞を出るまで後続は手前で待つ)
                    this._arcRun = key0;
                    this.state = "holding"; this.timer = arc0.runSec || 90;
                    return;
                }
                nextIdx = arc0.toAt * UNITS_PER_STATION;
                nextBlock = ab0;
                arcTurn = arc0;
            } else if (!jb0 || jb0.x === -1000) {
                this.endOfLineStop();
                return;
            } else nextBlock = jb0;
        }
        let targetTrackId = this.trackId;
        const currentBlock = blks[this.currBlockIndex]; // ★追加

// 尼崎駅への直接進入判定（目標路線の決定）
        if (nextBlock && nextBlock.stationIdx === STATION_MAP["尼崎"]) {
            if (this.dir === 1 && this.trackId === "Fukuchi_Up") {
                // 特急 (こうのとり) は列車線 (外側線) へ
                targetTrackId = TOZAI_THROUGH_DESTS.includes(this.dest) ?
"Tozai_Up" : (this.type === "特急" ? "Up_Out" : "Up_In");
            } else if (this.dir === 1 && !this.trackId.includes("Tozai") && TOZAI_THROUGH_DESTS.includes(this.dest)) {
                targetTrackId = "Tozai_Up";
            } else if (this.dir === -1 && !this.trackId.includes("Fukuchi") && FUKUCHI_THROUGH_DESTS.includes(this.dest)) {
                targetTrackId = "Fukuchi_Down";
            } else if (this.dir === -1 && this.trackId === "Tozai_Down") {
                targetTrackId = FUKUCHI_THROUGH_DESTS.includes(this.dest) ?
"Fukuchi_Down" : "Down_In";
            }
        }

        /* ★尼崎を「発車するとき」の分岐。
           上の判定は尼崎へ「進入するとき」だけを見ていたため、
           尼崎で折り返したり、尼崎始発になったりした列車が
           分岐線へ入れず、本線を走り続けてしまっていた。 */
        if (currentBlock && currentBlock.stationIdx === STATION_MAP["尼崎"]) {
            if (this.dir === 1 && this.trackId.indexOf("Tozai") !== 0 &&
                TOZAI_THROUGH_DESTS.includes(this.dest)) {
                targetTrackId = "Tozai_Up";
            } else if (this.dir === -1 && this.trackId.indexOf("Fukuchi") !== 0 &&
                FUKUCHI_THROUGH_DESTS.includes(this.dest)) {
                targetTrackId = "Fukuchi_Down";
            }
        }

        /* ★新しい線区どうしの直通 (天王寺の環状線⇔大和路線・阪和線、久宝寺、木津、草津など)。
             駅へ入るとき・駅を発車するときに、行先で線路を選ぶ (js/03-stations.js の LINE_JUNCTIONS)。
             尼崎と同じ形だが、表で持つので駅ごとに書き足さない。 */
        if (nextBlock.stationIdx !== undefined) {
            const jt = lineJunctionTrack(this.trackId, nextBlock.stationIdx, this.dest);
            if (jt && trackDirOf(jt) === this.dir) targetTrackId = jt;
        }
        if (currentBlock && currentBlock.stationIdx !== undefined && targetTrackId === this.trackId) {
            const jt = lineJunctionTrack(this.trackId, currentBlock.stationIdx, this.dest);
            if (jt && trackDirOf(jt) === this.dir) targetTrackId = jt;
        }

        /* ------------------------------------------------ 複々線の端での内外の振り分け

           西明石・草津は複々線 (内側線＋外側線) と複線の境目なので、
           ここで内側線・外側線のどちらに入るかが決まる。
           どちら側を走るかは js/24-service-rules.js の
           serviceTrackSide() が1か所で決める。

           ★以前はここに「快速は 7:24〜8:36 の上りだけ外側線」
             「新快速は朝ラッシュ以外は内側線」という独自の条件が
             書かれていて、いまのJR西日本の規則と食い違っていた。
               新快速 … 該当区間を通して外側線
               快速   … 平日朝の 高槻→大阪 だけ外側線、ほかは内側線 */
        const fourTrackEdge = (idx) => idx === STATION_MAP["西明石"] || idx === STATION_MAP["草津"];

        if (nextBlock && fourTrackEdge(nextBlock.stationIdx) &&
            innerTrackExists(nextBlock.stationIdx) && this.trackId.includes("Out")) {
            // 複々線へ入る向き (西明石は上り / 草津は下り) のときだけ内側線を選ぶ
            const entering = (nextBlock.stationIdx === STATION_MAP["西明石"]) ? (this.dir === 1) : (this.dir === -1);
            if (entering && this.wantTrackAt(nextBlock.stationIdx).includes("In")) {
                const inTrackId = this.trackId.replace("Out", "In");
                const tBlks = this.game.trackMgr.blocks[inTrackId];
                if (tBlks) {
                    const targetNextBlk = tBlks.find(b => b.stationIdx === nextBlock.stationIdx);
                    if (targetNextBlk && this.findFreeLane(targetNextBlk) !== -1) {
                        targetTrackId = inTrackId;
                    }
                }
            }
        }

        if (currentBlock && fourTrackEdge(currentBlock.stationIdx)) {
            const here = currentBlock.stationIdx;
            const entering = (here === STATION_MAP["西明石"]) ? (this.dir === 1) : (this.dir === -1);
            if (entering && this.trackId.includes("Out") && this.wantTrackAt(here).includes("In")) {
                targetTrackId = this.trackId.replace("Out", "In");
            } else if (!entering && this.trackId.includes("In") &&
                       blockStationName(currentBlock) !== this.dest) {
                // 複々線から複線へ出るので、必ず外側線 (内側線はそこで終わる)
                targetTrackId = this.trackId.replace("In", "Out");
            }
        }

        /* ★折り返す列車は、到着のときから折り返し用の着発線に入れる。
           こうしないと、折り返すたびに番線が変わってしまう。
           詳しくは js/11-train-core.js の「折り返しと番線」を参照。 */
        /* ★折り返した列車は、発車のときに反対方向の線路へ移る。
           到着した番線のまま向きだけ変えてあるので (executeTurnBack)、
           最初の1ブロックを進むときに駅の渡り線を通って本来の線路に入る。
           これで「到着番線 → 折り返し → 同じ番線から発車」になる。 */
        if (this.turnbackTrack && this.turnbackTrack !== this.trackId) {
            targetTrackId = this.turnbackTrack;
        }

        /* ★貨物ターミナル (js/34-freight-terminals.js)。行先がそのターミナルの貨物列車と、
           乗務員交代・待避で停まる貨物列車は、本線から着発線へ横に入る。 */
        {
            // 吹田タへ入る列車は、手前で貨物線 (北方貨物線) に入れておく
            const hTid = this.suitaCorridorTrack(nextIdx, targetTrackId);
            if (hTid) targetTrackId = hTid;
            const fTid = this.freightTerminalEntryTrack(nextIdx, targetTrackId);
            if (fTid) targetTrackId = fTid;
        }

        /* ★向きの変わる乗り移り (大阪環状線の両端の大阪・天王寺、大阪の地下ホームなど。
             js/03-stations.js の LINE_TURNS)。その駅に着くときに、同じ駅の反対向きの線路
             (環状線のもう半分) に入れ、向きを変える。着いたあとは新しい線路の前方を見るので、
             線区の端として止まらない。その駅止まりの列車は乗り移らない (ふつうに着いて折り返す)。
             入れなかったとき (満線・見合わせなど) は向きを戻して手前で待つ (undoTurn)。 */
        let turned = false;
        const undoTurn = () => { if (turned) { this.dir = -this.dir; turned = false; } };
        if (arcTurn) {
            /* 駅の違う乗り移り (寺田町 ⇔ 天王寺)。着いた駅でさらに向きの変わる乗り移り (天王寺で外回り → 大和路線・阪和線) が
               あれば、その線路に入る (向きは元に戻る) */
            targetTrackId = arcTurn.to;
            this.dir = -this.dir; turned = true;
            const t2 = lineTurnAt(arcTurn.to, arcTurn.toAt, this.dest);
            const b2 = t2 && t2.dests && this.game.trackMgr.blocks[t2.to] ? this.game.trackMgr.blocks[t2.to][nextIdx] : null;
            if (b2 && b2.x !== -1000 && blockStationName(nextBlock) !== this.dest) {
                targetTrackId = t2.to;
                this.dir = -this.dir; turned = false;
            }
        } else
        if (nextBlock.stationIdx !== undefined && !this.turnbackTrack && targetTrackId === this.trackId &&
            blockStationName(nextBlock) !== this.dest) {   // 直通 (LINE_JUNCTIONS) で別の線区へ入る列車は乗り移らない
            const turn = lineTurnAt(this.trackId, nextBlock.stationIdx, this.dest);
            const tb = turn && this.game.trackMgr.blocks[turn.to];
            if (tb && tb[nextIdx] && tb[nextIdx].x !== -1000) {
                targetTrackId = turn.to;
                this.dir = -this.dir;
                turned = true;
            }
        }

        /* ★最後の関門: 進む線路の向きが列車の向きと食い違っていたら、
           同じ側の正しい向きの線路へ直す (逆走させない)。 */
        if (trackDirOf(targetTrackId) && trackDirOf(targetTrackId) !== this.dir) {
            if (this.turnbackTrack === targetTrackId) this.turnbackTrack = null;
            const fixed = sameSideTrackFor(targetTrackId, this.dir, nextBlock.stationIdx);
            const fb = this.game.trackMgr.blocks[fixed];
            if (fb && fb[nextIdx] && fb[nextIdx].x !== -1000) targetTrackId = fixed;
            else { undoTurn(); this.state = "holding"; this.timer = 15; return; }
        }

        /* ★運転見合わせ・段階開通の区間へは、強制発車でも入らない
           (確認列車の許可を持つ列車だけ通す)。 */
        if (this.game.trackMgr.isSuspended(targetTrackId, nextIdx, this)) {
            undoTurn();
            this.state = "holding";
            this.timer = 15;
            return;
        }

        /* ★単線区間 (一閉塞一列車)。対向列車がいる区間へは入らない。
           強制発車 (指令扱い) でもここは破らない。破ると単線の上で
           向かい合った2本がどちらも動けなくなる。 */
        if (this.singleTrackBlocked(nextIdx, targetTrackId)) {
            undoTurn();
            this.state = "holding";
            this.timer = 15;
            return;
        }

        let targetLane = -1;
        let actualNextBlock = nextBlock;
        /* ★指令の着発番線変更 (js/13-train-hold.js の reservedEntry)。
           予約の駅へ進入するときは、指定の線路・レーンに入れる。
           ふさがっていれば手前で待つ。待ちの上限を過ぎたら予約は取りやめになり、
           ふだんの番線の選び方に戻る。 */
        const resv = this.reservedEntry(nextIdx);
        if (resv && !resv.free) {
            undoTurn();
            this.state = "holding";
            this.timer = 15;
            return;
        }
        if (resv) {
            undoTurn();   // 指令の着発番線変更が先
            targetTrackId = resv.trackId;
            targetLane = resv.lane;
            actualNextBlock = resv.block;
        } else
        // 転線が発生する場合のブロックと空きレーンの取得
        if (targetTrackId !== this.trackId) {
            let tBlks = this.game.trackMgr.blocks[targetTrackId];
            if (tBlks) {
                // ★修正: 尼崎固定のハードコーディングを廃止し、実際の進入先駅ブロックまたは同一座標で転線先を動的に決定
                let targetNextBlk = tBlks.find(b => (nextBlock.stationIdx !== undefined && b.stationIdx === nextBlock.stationIdx) || Math.abs(b.x - nextBlock.x) < 20);
                if (targetNextBlk) {
                    // 入ってくる線路と出ていく線路の両方につながる番線を選ぶ
                    targetLane = this.findFreeLane(targetNextBlk, targetTrackId);
                    actualNextBlock = targetNextBlk;
                }
            }
        } else {
            /* ★終着列車は、到着する側ののどに上下をつなぐ渡り線がある駅なら
               反対側 (折り返して発車する側) の着発線にも入れる (近江今津など)。 */
            const cross = this.terminalCrossArrival(nextBlock);
            if (cross) {
                if (globalThis.__CROSS_LOG) globalThis.__CROSS_LOG.push({ t: this, at: this.game.currentTime, st: blockStationName(nextBlock), from: this.trackId, to: cross.trackId });
                targetTrackId = cross.trackId;
                targetLane = cross.lane;
                actualNextBlock = cross.block;
            } else {
                // 通常移動の場合
                targetLane = this.findFreeLane(nextBlock);
                actualNextBlock = nextBlock;
                /* 自分の線路の番線が埋まっているときは、渡り線でつながる同じ向きの線路
                   (外側線 ⇔ 内側線) の空いている番線に入れる (siblingPlatformEntry)。 */
                if (targetLane === -1) {
                    const sib = this.siblingPlatformEntry(nextBlock);
                    if (sib) { targetTrackId = sib.trackId; targetLane = sib.lane; actualNextBlock = sib.block; }
                }
                /* ★それでも入れないとき、遅れている列車は上下をつなぐ渡り線で反対側の番線へ入れる (crossoverReliefEntry)。
                     発車のときに渡り線で自分の線路へ戻る (turnbackTrack) */
                if (targetLane === -1) {
                    const rel = this.crossoverReliefEntry(nextBlock);
                    if (rel) {
                        targetTrackId = rel.trackId; targetLane = rel.lane; actualNextBlock = rel.block;
                        this.reliefReturnTrack = this.trackId;
                    }
                }
            }
        }

        // 移動の確定（ブロックとレーンが確実に確保できた場合のみ実行）
        if (targetLane !== -1) {
            {
                // 駅を発車した記録 (始発の続行間隔 js/16-train-adjust.js の originHeadwayHold)
                const cb0 = blks[this.currBlockIndex];
                if (cb0 && isRealStationBlock(cb0) && blockStationName(actualNextBlock) !== blockStationName(cb0) &&
                    typeof noteStationDeparture === "function") {
                    noteStationDeparture(this.game, blockStationName(cb0), this.dir, this);
                }
            }
            /* ★別の駅に入ったら「この駅で停車済み」の印を消す (利用者の指摘 2026-12: 宝殿で停まった上りの快速が、
                 その先の駅をすべて通過した)。印は発車 (stopped/waiting_start → running) のときにしか消えておらず、
                 停車のあと信号待ち (holding) から直接走り出すと印が残り、以後の駅で停まらなかった。 */
            {
                const fromB = blks[this.currBlockIndex];
                const fromSt = fromB && isRealStationBlock(fromB) ? blockStationName(fromB) : "";
                if (isRealStationBlock(actualNextBlock) && blockStationName(actualNextBlock) !== fromSt) this.hasStoppedAtCurrent = false;
            }
            freeOwnLane(blks[this.currBlockIndex].lanes, this);
            // 折り返し後の転線が済んだので、印を消す
            if (this.turnbackTrack && targetTrackId === this.turnbackTrack) this.turnbackTrack = null;
            this.trackId = targetTrackId;
            this.currBlockIndex = actualNextBlock.index;
            this.lane = targetLane;
            actualNextBlock.lanes[this.lane] = this;
            nextBlock = actualNextBlock; // 以降の処理（停車判定など）を新しいブロックで行うために上書き
            // 渡り線で反対側の番線へ入ったときは、発車のときに渡り線で自分の線路へ戻る (crossoverReliefEntry)
            if (this.reliefReturnTrack) {
                if (this.trackId !== this.reliefReturnTrack) {
                    this.turnbackTrack = this.reliefReturnTrack;
                    this.game.reliefStats = this.game.reliefStats || {};
                    const rn = blockStationName(actualNextBlock);
                    this.game.reliefStats[rn] = (this.game.reliefStats[rn] || 0) + 1;
                }
                this.reliefReturnTrack = null;
            }
            if (resv) this.completeReservation("進入しました");
        } else {
            // 満線の場合や転線先が見つからない場合は移動せずに手前で待機
            undoTurn();
            this.state = "holding";
            this.timer = 15;
            return;
        }

        /* ★宮原操行きは、新大阪の京都方の連絡線の分岐 (js/04-depots.js の isMiyaharaJunction) まで走って
             宮原へ入る。上りは新大阪を通り抜けてから、京都方からの下りは新大阪の手前で入る。
             以前は新大阪の駅の中で着いたことにして消していた (利用者の指摘 2026-12)。 */
        if (this.dest === "宮原操" && isMiyaharaJunction(this.trackId, nextBlock)) {
            this.enterMiyaharaLink();
            return;
        }

        if (nextBlock.isStation || nextBlock.hoppoStationName) {
            let st = (nextBlock.hoppoStationName) ? {name: nextBlock.hoppoStationName, stopTime:60} : STATIONS[nextBlock.stationIdx];
            if (!st) st = {name: "Unknown", stopTime: 60, type: 0};

            /* ★宮原操は北方貨物線の上にしか駅ブロックが無い。本線を走る宮原操行きは、
               以前は新大阪の位置で到着扱いにしていたが、いまは新大阪の京都方の連絡線の分岐
               (上の isMiyaharaJunction) まで走って入る。新大阪では止まらずに通り抜ける。
               分岐を過ぎてから (分岐の上で) 宮原操行きになった下りの列車 (保険) だけは、いままでどおり新大阪で着いたことにする。 */
            if (this.dest === "宮原操" && st.name === "新大阪" && this.dir === -1 &&
                this.trackId.indexOf("Hoppo") < 0) {
                st = { name: "宮原操", stopTime: 60, type: 0 };
            }
            // 吹田貨物ターミナルも同じく、本線側では吹田の位置で到着扱いにする
            if (this.dest === "吹田貨" && st.name === "吹田" &&
                this.trackId.indexOf("Hoppo") < 0) {
                st = { name: "吹田貨", stopTime: 60, type: 0 };
            }
            
            // ★混雑状況に応じた行先変更(間引き・延長)判定
            this.checkCongestionAndAdjust(st.name);

            if (this.plannedStop && st.name === this.plannedStop) {
                this.isManuallySuspended = true;
                this.manualSuspendTimer = 0;
                this.hasNotifiedSuspendLong = false;
                this.plannedStop = null;
                this.state = "stopped"; this.timer = 15; return;
            }
            
            if (this.serviceChange && this.serviceChange.at === st.name) {
                this.state = "stopped";
                this.timer = st.stopTime || 60;
                this.nextAction = "turnback"; this.hasStoppedAtCurrent = true; return;
            }

            if (this.trainNo.includes("はまかぜ") && this.dir === -1 && st.name === "姫路") { 
                this.state="stopped";
                this.timer=60; this.nextAction="depot"; 
                this.isFinalStop = true; 
                return;
            }
            // ★こうのとりは尼崎止まりではない (福知山線へ入り、新三田で線路図の外へ出る。下の lineEndForBeyond)
            /* 線路図の外へ向かう列車の終点処理。
               姫路より西・学研都市線を線路図に入れたので、線区の端は
                 山陽本線 … 上郡 (その先 三石・岡山方面、智頭急行)
                 赤穂線   … 播州赤穂 (その先 日生・長船・岡山方面)
                 学研都市線 … 木津 (その先 関西本線・奈良線)
               になった。そこから先へ行く列車は端の駅で運転を打ち切る。 */
            // 嵯峨野線の園部より先 (福知山・天橋立・東舞鶴など) は園部で線路図の外へ出る
            const beyondEnd = (isSaganoTrack(this.trackId) && SAGANO_BEYOND.indexOf(this.dest) >= 0)
                ? "園部" : lineEndForBeyond(this.dest, this.trackId);
            if (beyondEnd && st.name === beyondEnd && this.dest !== st.name) {
                this.state = "stopped";
                this.hasStoppedAtCurrent = true;
                this.isFinalStop = true;
                // 貨物・特急は線区の外へ抜けていく (編成・機関車は在庫へ戻す)
                if (["貨物", "特急"].indexOf(this.type) >= 0) { this.timer = 30; this.nextAction = "remove"; }
                else { this.timer = 60; this.nextAction = "depot"; }
                return;
            }
            
            // マップ外の駅へ向かう列車の終点処理（新三田以北・京橋以東・塚口止まり）
            if (st.name === "新三田" && ["篠山口", "福知山", "豊岡", "城崎温泉"].includes(this.dest) && this.dir === -1) {
                this.state = "stopped";
                this.timer = 60; this.nextAction = "depot"; this.isFinalStop = true; this.hasStoppedAtCurrent = true; return;
            }
            // 学研都市線の放出以東 (松井山手・四条畷など) へ向かう列車は、
            // 描画範囲の東端である放出まで走らせてから運転を打ち切る。
            // ★以前は京橋で打ち切っていたが、実際には京橋から放出まで走るため
            //   放出まで延ばした (JR東西線の放出延伸)。
            // (学研都市線の線路図の外への列車は、上の lineEndForBeyond で木津止まりにする)
            if (st.name === "塚口" && this.dest === "塚口") {
                this.state = "stopped";
                this.timer = 60; this.nextAction = "depot"; this.isFinalStop = true; this.hasStoppedAtCurrent = true; return;
            }

            /* ★貨物ターミナルの着発線に着いた (js/34-freight-terminals.js)。
               行先の列車は荷役・機回しをして次の貨物列車になり (freightTerminalWork)、
               通過する列車は乗務員交代・待避のあと先へ進む。 */
            if (nextBlock.freightTerminal && isFreightTerminalTrack(this.trackId)) {
                this.arriveFreightTerminal(nextBlock.freightTerminal);
                return;
            }
            if (this.type === "貨物" && freightTerminalStation(this.dest) === st.name) {
                this.state = "stopped";
                this.hasStoppedAtCurrent = true;
                this.isFinalStop = true;
                this.timer = 60;
                this.nextAction = "freight_turn";
                return;
            }
            /* 大阪タ行きは (百済タ・安治川口タ行きは線路図の中を走る。js/38u-ajikawa.js)
               吹田貨物ターミナル (吹田タ) の着発線で機関車の付け替えと乗務員の交代をしてから
               線路図の外へ出ていく (上の arriveFreightTerminal)。
               ★以前は旅客駅の吹田・北方貨物線の吹田貨で消していた。
                 着発線にたどり着けなかった列車 (線路図の端など) のための保険だけ残す。 */
            if (this.type === "貨物" && st.name === "吹田貨" && FREIGHT_EXIT_VIA_SUITA.includes(this.dest) &&
                this.dir === -1) {
                this.state = "stopped";
                this.hasStoppedAtCurrent = true;
                this.isFinalStop = true;
                this.timer = (st.name === "吹田貨") ? 900 : 60;
                this.nextAction = "remove";
                return;
            }
            // 湖西線上り貨物の敦賀での消滅
            if (this.type === "貨物" && st.name === "敦賀" && this.dest === "富山タ") {
                this.state = "stopped";
                this.hasStoppedAtCurrent = true;
                this.isFinalStop = true;
                this.timer = 15;
                this.nextAction = "remove";
                return;
            }
            // 貨物上り列車の米原での消滅
            if (this.type === "貨物" && st.name === "米原" && ["東京タ", "名古屋タ"].includes(this.dest) && this.dir === 1) {
                this.state = "stopped";
                this.hasStoppedAtCurrent = true;
                this.isFinalStop = true;
                this.timer = 15;
                this.nextAction = "remove";
                return;
            }

            if (st.name === this.dest) {
                if (this.type === "貨物" || this.type === "回送") {
                    if (!this.nextAction || this.nextAction === "turnback") this.nextAction = "remove";
                }
                
                // ★修正: 駅進入直後に消滅・ワープせず、一旦ホームに停車させる
                this.state = "stopped";
                this.hasStoppedAtCurrent = true;
                this.isFinalStop = true;
                this.timer = (this.type === "貨物" || this.type === "回送") ? 15 : 60; // 営業列車は客扱いの時間として60秒停車
            } else if (!this.hasStoppedAtCurrent && this.shouldStop(st)) {
                this.state = "stopped";
                this.hasStoppedAtCurrent = true;
                if (["貨物","臨時"].includes(this.type)) {
                    this.timer = (st.name==="吹田貨")?780:(["姫路","神戸","京都","ひめじ別所","鷹取","西大路"].includes(st.name)?420:300);
                } else {
                    this.timer = st.stopTime;
                    // 催しの旅客で乗り降りが増える駅は、停車時分を延ばす (js/36-special-events.js)
                    if (this.game.events) this.timer += this.game.events.dwellExtra(st.name, this);
                    // 新快速の時間調整 (大阪の時刻より早く走っているとき。js/08-spawner-mainline.js の skHoldAt)
                    if (this.skTarget) this.timer += this.game.spawner.skHoldAt(this, st.name);
                    if (this.skOrigin && st.name === "大阪") this.game.spawner.skLearn(this);
                    // 朝夕の混雑時、尼崎の周りで遅れている列車は停車時分を詰める (js/37-amagasaki-prc.js)
                    if (typeof amaDwellAdjust === "function") this.timer = amaDwellAdjust(this, st.name, this.timer);
                }

                // 快速列車の場合、降格チェックを実行
                if (this.type === "快速") {
                    this.checkRapidDowngrade(st.name);
                }
                
                // 普通列車の場合、間引き(行先変更)チェックを実行
                if (this.type === "普通") {
                    this.checkLocalThinning(st.name);
                }
            } else {
                this.state = "running";
                this.timer = this.calcTravelTime();
            }
        } else {
            this.state = "running";
            this.timer = this.calcTravelTime();
        }
};

Train.prototype.shouldStop = function (st) {
        if (!st || !st.name) return false;

        // ★追加: 湖西線の駅間調整用ダミーブロック（駅が存在しない区間）は無条件で通過とする
        /* ★分岐線の駅の無い目盛り (「環状線通過」「大和路線通過」など、js/03-stations.js の BRANCH_LINES の pass) も同じ。
             以前は「湖西線通過」だけを見ていて、大阪環状線の普通が 大阪〜天満・天満〜桜ノ宮・桜ノ宮〜京橋・福島〜野田 (4つ)・
             桃谷〜寺田町 の駅の無い所で 30秒ずつ止まっていた (一周で8回・約5分。2026-12 利用者の指摘) */
        if (st.name.indexOf("通過") >= 0) return false;

        // 貨物ターミナルの着発線 (入るのは、そこに用のある貨物列車だけ)
        if (FREIGHT_TERMINALS[st.name]) return this.type === "貨物";
        let realSt = (STATION_MAP[st.name] !== undefined) ? STATIONS[STATION_MAP[st.name]] : st;
        let isFreight = realSt.isFreightTerm === true;
        if (this.serviceChange && this.serviceChange.at === st.name) return true;
        
        if (st.name === "吹田貨" && !["貨物", "臨時"].includes(this.type)) return false;
        if (st.name === "宮原操") return false;

        // ★湖西線の特例（サンダーバード等は通過、新快速・快速は一部停車）
        const koseiRapidsStop = ["大津京", "比叡山坂本", "おごと温泉", "堅田", "近江舞子", "北小松", "近江高島", "安曇川", "新旭", "近江今津", "近江中庄", "マキノ", "永原"];
        const koseiSpecialRapidsStop = ["大津京", "比叡山坂本", "堅田", "近江舞子", "北小松", "近江高島", "安曇川", "新旭", "近江今津", "近江中庄", "マキノ", "永原"];
        if (this.trackId.includes("Kosei")) {
            if (["貨物", "回送", "臨時"].includes(this.type)) return false;
            
            // ★追加: 特急サンダーバードの停車ロジック
            if (this.type === "特急") {
                if (this.trainNo && this.trainNo.includes("サンダーバード")) return false; // サンダーバードは湖西線内全通過
                let timeH = (this.game.currentTime / 3600) % 24;
                let isRush = (timeH >= 6.0 && timeH < 9.5) || (timeH >= 17.0 && timeH < 21.0);
                if (isRush && ["堅田", "近江今津"].includes(st.name)) return true;
                return false;
            }

            if (this.type === "普通") return true;
            if (this.type === "快速" && koseiRapidsStop.includes(st.name)) return true;
            if (this.type === "新快速" && koseiSpecialRapidsStop.includes(st.name)) return true;
            return false;
        }

        /* 嵯峨野線。普通は各駅、快速 (京都〜園部) は 二条・嵯峨嵐山・亀岡と、亀岡から先の各駅に停まる。
           特急 (きのさき・はしだて・まいづる) は 二条・亀岡・園部 (一部は嵯峨嵐山・八木も)。 */
        if (this.trackId.indexOf("Sagano") === 0) {
            if (["貨物", "回送", "臨時"].includes(this.type)) return false;
            if (this.type === "特急") return ["二条", "嵯峨嵐山", "亀岡", "園部"].includes(st.name);
            if (this.type === "快速") {
                const si = STATION_MAP[st.name];
                if (si !== undefined && si <= STATION_MAP["亀岡"]) return true;
                return ["二条", "嵯峨嵐山", "亀岡"].includes(st.name);
            }
            return true;
        }

        // 赤穂線 (相生〜播州赤穂) は新快速も含めて各駅に停まる
        if (this.trackId.indexOf("Ako") === 0) {
            if (["貨物", "回送", "臨時", "特急"].includes(this.type)) return false;
            return true;
        }

        if (this.trackId.includes("Fukuchi") || this.trackId.includes("Tozai")) {
            if (["貨物", "回送", "臨時"].includes(this.type)) return false;
            // 福知山線の特急の停車駅 (こうのとりは尼崎にも停まる。尼崎では福知山線の線路として判定されるため)
            if (this.type === "特急") return ["宝塚", "三田"].includes(st.name) ||
                (st.name === "尼崎" && !!this.trainNo && this.trainNo.indexOf("こうのとり") >= 0);
            /* 学研都市線の快速は、京橋〜四条畷で 放出・住道 だけに停まり、
               四条畷から先 (木津方) は各駅に停まる。JR東西線の中は各駅に停まる。 */
            if (this.type === "快速" && this.trackId.includes("Tozai")) {
                const si = STATION_MAP[st.name];
                if (si !== undefined && si > STATION_MAP["京橋"] && si < STATION_MAP["四条畷"]) {
                    /* 区間快速 (js/38d-train-numbers.js) は鴫野・徳庵だけを通過する */
                    if (typeof trainIsSectionRapid === "function" && trainIsSectionRapid(this)) return st.name !== "鴫野" && st.name !== "徳庵";
                    return ["放出", "住道"].includes(st.name);
                }
                return true;
            }
            if (this.type === "快速" && this.trackId.includes("Fukuchi")) {
                const fukuchiRapidStops = ["尼崎", "塚口", "伊丹", "川西池田", "中山寺", "宝塚", "生瀬", "西宮名塩", "武田尾", "道場", "三田", "新三田"];
                return fukuchiRapidStops.includes(st.name);
            }
            if (this.type === "快速" && this.trackId.includes("Tozai")) return true;
            if (this.type === "普通") return true;
            return false;
        }

        if (st.name === "向日町操" && !["回送", "貨物", "臨時"].includes(this.type) && this.dest !== "向日町操") return false;

        if (this.type === "普通") {
            if (["宮原操", "向日町操", "吹田貨"].includes(st.name)) return false;
            if (isFreight && st.name !== "ひめじ別所") return false;
            return true;
        }
        
        if (["貨物", "臨時"].includes(this.type)) {
            /* ★貨物列車は、以前は旅客駅の ひめじ別所・鷹取・西大路・吹田貨 に停まって
               乗務員交代・待避をしていた。いまは独立した貨物ターミナルの着発線に入る
               (js/34-freight-terminals.js)。旅客駅に停まるのは試運転などの臨時列車だけ。 */
            if (this.type === "貨物") return false;
            if (st.name === "ひめじ別所" && this.skipHimejiFreight) return false;
            if (st.name === "西大路" && this.skipKyotoFreight) return false;
            return (["ひめじ別所", "鷹取", "吹田貨", "西大路"].includes(st.name) || isFreight) ? true : false;
        }

        const stType = (realSt.type !== undefined) ? realSt.type : 0;
        
        if (this.type === "快速") {
            const stIdx = STATION_MAP[st.name];
            if (stIdx >= 0 && stIdx <= STATION_MAP["西明石"]) return true;
            // 朝の京都発の快速は京都〜高槻で長岡京だけに停まる (js/24-service-rules.js の kyotoEarlyRapid)
            if (this.kyotoEarlyNo && this.kyotoEarlyNo === this.trainNo &&
                stIdx > STATION_MAP["高槻"] && stIdx < STATION_MAP["京都"]) return KYOTO_EARLY_RAPID.stops.indexOf(st.name) >= 0;
            if (stIdx >= STATION_MAP["高槻"]) return true;
            if (isFreight) return false;
            return (stType >= 1);
        }

        if (isFreight) return false;
        if (this.type === "新快速") {
            if (["姫路", "加古川", "西明石", "明石", "神戸", "三ノ宮", "芦屋", "尼崎", "大阪", "新大阪", "高槻", "京都"].includes(st.name)) return true;
            return (stType >= 2);
        }
        
        if (this.type === "特急") {
            // こうのとり (福知山線直通) は尼崎にも停まる
            if (this.trainNo && this.trainNo.indexOf("こうのとり") >= 0) return ["尼崎", "大阪", "新大阪"].includes(st.name);
            return ["姫路", "明石", "三ノ宮", "大阪", "新大阪", "京都", "敦賀"].includes(st.name);
        }
        return false;
};

/**
 * 自分の線路の番線が埋まっているとき、同じ向きのもう1本の線路 (外側線 ⇔ 内側線) の番線に入れるか。
 *
 * ■ 利用者の指摘
 *   西明石の3番 (下り内側線) のように、転てつ器があって入れる番線なのに、
 *   新快速 (下り外側線) は外側線の番線が空くまで手前で止まっていた。
 * ■ どの駅で使えるか
 *   複々線の中で、外側線と内側線をつなぐ渡り線のある駅 (SWITCHABLE_STATIONS。配線略図で確かめた
 *   「転線できる駅」)。進路の表 (STATION_ROUTES) を持つ駅はそちらで決めるので使わない。
 * ■ 条件
 *   ・入る先の番線に、入る線路から進路がつながっていること (canArriveAt)
 *   ・その駅で停まる列車は、ホームのある線であること
 *   ・入る先の線路の後続 (すぐ手前の2閉塞) に列車が迫っていないこと (相手の番線を奪わない)
 *   ・入る先に空きが2本以上あるか、入る先の線路の後続がいないこと
 * 戻り値 { trackId, block, lane } / null
 */
Train.prototype.siblingPlatformEntry = function (nextBlock, dry) {
    if (globalThis.__NO_SIBLING) return null;
    if (!nextBlock || !isRealStationBlock(nextBlock)) return null;
    if (!/^(Up|Down)_(In|Out)$/.test(this.trackId)) return null;
    if (["貨物"].indexOf(this.type) >= 0) return null;
    const st = blockStationName(nextBlock);
    if (!st || STATION_ROUTES[st] || STATION_SHARED_LANES[st]) return null;
    if (SWITCHABLE_STATIONS.indexOf(st) < 0 || !innerTrackExists(nextBlock.stationIdx)) return null;
    const sibId = this.trackId.indexOf("In") >= 0 ? this.trackId.replace("In", "Out") : this.trackId.replace("Out", "In");
    const sb = (this.game.trackMgr.blocks[sibId] || [])[nextBlock.index];
    if (!sb || sb.x === -1000 || blockStationName(sb) !== st) return null;
    const stops = typeof this.passengerStopsAt === "function" ? this.passengerStopsAt(st) : true;
    const free = [];
    for (let l = 0; l < sb.lanes.length; l++) {
        if (sb.lanes[l] !== null) continue;
        if (!canArriveAt(st, sibId, l)) continue;
        if (stops && !laneHasPlatform(st, sibId, l)) continue;
        free.push(l);
    }
    if (!free.length) return null;
    /* 入る先の線路の列車の番線を奪わない。
       ・入る先には、入ったあとも空いている番線が1本以上残ること (free が2本以上)
       ・入る先の線路の後ろ1駅ぶんに、その駅へ向かって来る列車がいないこと
       ★以前はこの2つを緩くしていたので、西明石で新快速が下り内側線の番線を取り、
         内側線から来る普通が手前で待って、西明石〜加古川で団子になった (実測 種3: 241 → 597 Tick)。 */
    if (free.length < 2) return null;
    const sblks = this.game.trackMgr.blocks[sibId];
    for (let k = 1; k <= UNITS_PER_STATION; k++) {
        const b = sblks[nextBlock.index - this.dir * k];
        if (b && b.lanes.some(l => l && l.dir === this.dir)) return null;
    }
    if (!dry) {
        this.game.siblingStats = this.game.siblingStats || {};
        this.game.siblingStats[st] = (this.game.siblingStats[st] || 0) + 1;
    }
    return { trackId: sibId, block: sb, lane: free[free.length - 1] };
};

/**
 * ★遅れのときの救済: 上下をつなぐ渡り線で、反対方向の線路の番線へ入る (利用者の指摘 2026-10)。
 * ■ 何が起きていたか
 *   両方ののど (到着側・発車側) に上下の渡り線がある駅でも、反対側の番線を使えるのは終着列車だけだった
 *   (terminalCrossArrival)。自分の側が満線だと、反対側の番線が空いていても手前で止まり、
 *   後続を巻き込んで詰まっていた。
 * ■ 条件
 *   ・その駅の両ののどに上下の渡り線がある (STATION_ARRIVAL_CROSSOVER の up と down。canCrossArriveAt の決まりも満たす)
 *   ・自分の側に入れる番線が無い (findFreeLane / siblingPlatformEntry で入れない)
 *   ・遅れているか止まっている (ふだんの運転では使わない)
 *   ・反対側に、客扱いをする列車ならホームのある番線の空きがある
 *   ・反対側の番線を取ったあとも空きが1本残るか、反対方向から1駅以内に来る列車がいない (相手の番線を奪わない)
 *   戻り値 { trackId, block, lane } / null
 */
const CROSS_RELIEF_EXCLUDE = ["放出"];
Train.prototype.crossoverReliefEntry = function (nextBlock) {
    if (globalThis.__NO_CROSS_RELIEF) return null;
    if (!nextBlock || !isRealStationBlock(nextBlock)) return null;
    if (["普通", "快速", "新快速", "回送"].indexOf(this.type) < 0) return null;
    if (this.serviceChange || this.trackChangeReservation || this.turnbackTrack) return null;
    if (!((this.stuckTime || 0) >= 60 || (this.delayTime || 0) >= 120)) return null;
    const st = blockStationName(nextBlock);
    if (!st || st === this.dest || !canCrossArriveAt(st, 1) || !canCrossArriveAt(st, -1)) return null;
    // 放出の2・3番は折り返し・電留線の出入り専用 (通る列車は入れない。tools/check_hanaten.js)
    if (CROSS_RELIEF_EXCLUDE.indexOf(st) >= 0) return null;
    if (trackDirOf(this.trackId) !== this.dir) return null;
    const oppId = this.oppositeTrackId(st);
    if (!oppId || oppId === this.trackId) return null;
    // ★出るときに反対側のホームから自分の線路へ戻れる形の渡り線 (向き) であること
    if (!crossoverThroatAllows(st, oppId, "depart")) return null;
    const ob = this.game.trackMgr.blocks[oppId];
    const oppB = ob ? ob[nextBlock.index] : null;
    if (!oppB || oppB.x === -1000 || blockStationName(oppB) !== st) return null;
    const stops = typeof this.passengerStopsAt === "function" ? this.passengerStopsAt(st) : true;
    const free = [];
    for (let l = 0; l < oppB.lanes.length; l++) {
        if (oppB.lanes[l] !== null) continue;
        if (stops && !laneHasPlatform(st, oppId, l)) continue;
        free.push(l);
    }
    if (!free.length) return null;
    if (free.length < 2) {
        // 反対方向からこの駅へ向かってくる列車 (反対の線路で、この駅より先にいて近づいてくる) がいれば使わない
        for (let k = 1; k <= UNITS_PER_STATION; k++) {
            const b = ob[nextBlock.index + this.dir * k];
            if (b && b.lanes.some(x => x && x.dir === -this.dir)) return null;
        }
    }
    return { trackId: oppId, block: oppB, lane: free[free.length - 1] };
};
