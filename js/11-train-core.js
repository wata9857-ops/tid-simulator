/* このファイルは index.html から分割されたものです。
   Train 本体: 生成・初期配置・毎Tickの状態遷移 */
/**
* ==================================================
 * 4. Train (列車クラス)
 * ==================================================
 */
class Train {
    constructor(config, game) {
        this.game = game;
        this.vehicles = config.vehicles || []; // ★追加
        this.workTrain = config.workTrain || null;   // "工臨" / "単機" (機関車の列車。js/24-service-rules.js)
        this.id = "t_" + Math.random().toString(36).substr(2, 9); // ★追加: 一意のID
        this.type = config.type;
        this.dir = config.dir; 
        this.trackId = config.trackId;
        this.startName = config.startName;
        this.dest = config.dest || game.spawner.getDestination(this.type, this.dir, config.startName, this.trackId);
        this.trainNo = config.name ? config.name : game.spawner.generateTrainNumber(this.type, this.dir, config.startName, this.trackId, this.dest);

        /* 運用名 (dutyName)。
           車両の選定に使う「この列車が担当している運用の名前」。
           送り込み回送のように列車番号と運用が食い違う場合、
           列車番号ではなく運用名で車両を選ばないと
           「はまかぜの送り込み回送に通勤形が入る」ことになってしまう。 */
        this.dutyName = config.dutyName ||
            (config.serviceChange && config.serviceChange.type === "特急" && config.serviceChange.name
                ? config.serviceChange.name : this.trainNo);

        this.state = "initializing"; 
        this.currBlockIndex = -1;
        this.lane = 0;
        this.timer = 0;
        this.stuckTime = 0;
        this.delayTime = 0; // ★追加: 累積遅延時間（秒）
        this.hasDeparted = false; // ★追加: 始発駅を一度でも出発したかのフラグ
        this.depotOutConfig = null; // ★追加: 留置場からの出区設定
        // 新快速の枠 (js/08-spawner-mainline.js の checkShinkaisokuSlots) の大阪の時刻
        if (config.skTarget) { this.skTarget = config.skTarget; this.skOrigin = config.skOrigin; this.skBorn = config.skBorn; }
        this.isFinalStop = false; // ★修正: 終着駅フラグの明示的初期化
        
        
        
        // ... (これ以降の constructor 内のコードは変更なし) ...
        this.nextAction = config.nextAction || "turnback";
        this.isManuallySuspended = false;
        this.rerouteToOuter = false;
        this.plannedStop = null;
        this.minorTrouble = false;
        this.minorTroubleTimer = 0;
        this.troubleInfo = { active: false, cause: "", status: "" };
        this.serviceChange = config.serviceChange || null;
        this.hasStoppedAtCurrent = false;
        this.trackChangeReservation = null;

        // ★追加: 抑止放置検知タイマー
        this.manualSuspendTimer = 0;
        this.hasNotifiedSuspendLong = false;
        
        // ★追加: 運行継続ジャッジ機能（インタラクティブ・トラブル対応）
        this.isJudging = false;
        this.judgeTimer = 0;
        
        // ★追加: 乗務員からの各種連絡イベント用フラグ
        this.notifiedEvents = { 
            stuck: false, passenger: false, connection: false, passSkip: false, 
            turnbackShort: false, stationEvent: false 
        };

        // ★追加: 姫路貨物・京都貨物のランダム通過フラグ (各50%の確率で通過)
        this.skipHimejiFreight = Math.random() < 0.5;
        this.skipKyotoFreight = Math.random() < 0.5;

        this.isKoseiRoute = false;
        this.updateKoseiRoute();

        this.initPosition();
    }

    /**
     * 湖西線経由かどうかを決める。
     * 折り返して行先が変わったときにも呼び直す必要があるので、
     * コンストラクタから切り出してメソッドにした。
     * (以前はコンストラクタでしか決めていなかったため、
     *  「敦賀発 京都行き(湖西線経由)」が折り返し後に「米原行き」へ
     *  変わっても湖西線に入り続け、終点にたどり着けなくなっていた)
     */
    updateKoseiRoute() {
            /* ★湖西線経由かどうかの決定と保持。
               敦賀・近江塩津を発着する列車は、湖西線経由と琵琶湖線経由の2通りがある。
               ただし、行先(または始発)が米原・野洲など琵琶湖線内の駅なら
               湖西線を通ってもそこへは行けないので、必ず琵琶湖線経由にする。
               (以前はこの判定が無く、「敦賀発 米原行き」が湖西線に入って
                終点にたどり着けなくなっていた) */
            const viaKoseiPossible = (other) => {
                const i = STATION_MAP[other];
                return (i === undefined) || (i <= STATION_MAP["山科"]);
            };
            // 折り返しのたびに呼ぶので、いったん初期値に戻してから決め直す
            this.isKoseiRoute = false;
            if (this.type === "新快速") {
                const koseiStsOnly = ["近江今津", "永原", "マキノ", "近江中庄", "新旭", "安曇川", "近江高島", "北小松", "近江舞子", "堅田", "おごと温泉", "比叡山坂本", "大津京"];
                if (this.dir === 1) {
                    if (koseiStsOnly.includes(this.dest)) {
                        this.isKoseiRoute = true;
                    } else if (["敦賀", "近江塩津"].includes(this.dest) && viaKoseiPossible(this.startName)) {
                        // 敦賀・近江塩津行きは琵琶湖線経由と湖西線経由を交互にする
                        this.isKoseiRoute = this.game.spawner.nextKoseiRouteUp;
                        this.game.spawner.nextKoseiRouteUp = !this.game.spawner.nextKoseiRouteUp;
                    }
                } else if (this.dir === -1) {
                    if (koseiStsOnly.includes(this.startName)) {
                        this.isKoseiRoute = true;
                    } else if (["敦賀", "近江塩津"].includes(this.startName) && viaKoseiPossible(this.dest)) {
                        // 敦賀・近江塩津発は琵琶湖線経由と湖西線経由を交互にする
                        this.isKoseiRoute = this.game.spawner.nextKoseiRouteDown;
                        this.game.spawner.nextKoseiRouteDown = !this.game.spawner.nextKoseiRouteDown;
                    }
                }
            } else if (this.trackId.includes("Kosei")) {
                this.isKoseiRoute = true;
            } else if (this.type === "特急") {
                if (this.dir === 1 && ["敦賀", "近江塩津"].includes(this.dest) && viaKoseiPossible(this.startName)) this.isKoseiRoute = true;
                if (this.dir === -1 && ["敦賀", "近江塩津"].includes(this.startName) && viaKoseiPossible(this.dest)) this.isKoseiRoute = true;
            } else {
                /* ★湖西線の普通に入れるのは京都支所の221系・223系だけ。
                   いまの編成でその条件を満たせないときは湖西線へ入れず、
                   琵琶湖線 (米原) 経由にする。
                   (以前は編成を見ずに経路を決めていたため、
                    敦賀・近江塩津発の普通が網干の車両で湖西線を走り、
                    編成の規則を破っていた) */
                const stockOkForKosei = () => {
                    if (this.type !== "普通") return true;
                    if (!this.vehicles || !this.vehicles.length) return true;
                    return this.game.fleet.canServe(
                        this.vehicles, this.startName, "普通",
                        this.dir === 1 ? "Kosei_Up" : "Kosei_Down", this.dest);
                };
                const koseiStsAll = ["敦賀", "近江塩津", "近江今津", "永原", "マキノ", "近江中庄", "新旭", "安曇川", "近江高島", "北小松", "近江舞子", "堅田", "おごと温泉", "比叡山坂本", "大津京", "富山タ"];
                if (this.dir === 1 && koseiStsAll.includes(this.dest) &&
                    viaKoseiPossible(this.startName) && stockOkForKosei()) this.isKoseiRoute = true;
                if (this.dir === -1 && koseiStsAll.includes(this.startName) &&
                    viaKoseiPossible(this.dest) && stockOkForKosei()) this.isKoseiRoute = true;
            }
    }

    initPosition() {
        let actualStart = this.startName;
        /* ★以前は 松井山手・四条畷 → 尼崎、網干・播州赤穂・上郡 → 姫路 と
           読み替えていた (線路図の外だったため)。いまはどれも線路図の中の駅。 */

        const startStIdx = STATION_MAP[actualStart] !== undefined ?
            STATION_MAP[actualStart] : (this.dir===1?0:(STATIONS.length-1));
            
        if ((startStIdx < STATION_MAP["西明石"] || startStIdx > STATION_MAP["草津"]) && this.trackId.includes("In") && !this.trackId.includes("Hoppo")) {
            this.trackId = this.trackId.replace("In", "Out");
        }
        
        if (actualStart === "向日町操" && !this.trackId.includes("Hoppo") && this.dir === -1) this.trackId = "Down_Out";
        const blks = this.game.trackMgr.blocks[this.trackId];
        if (!blks) { this.state = "finished"; return; }

        let startBlock = blks.find(b => b.isStation && STATIONS[b.stationIdx].name === actualStart);
        
        // 追加: 湖西線など hoppoStationName に登録されている特殊駅からの生成を許可
        if (!startBlock) {
            startBlock = blks.find(b => b.hoppoStationName === actualStart);
        }

        if (!startBlock && ["向日町操", "宮原操", "吹田貨"].includes(actualStart)) {
            if (this.trackId.includes("Hoppo")) {
                if (actualStart === "宮原操") startBlock = blks.find(b => b.stationIdx === STATION_MAP["新大阪"]);
                if (actualStart === "吹田貨") startBlock = blks.find(b => b.stationIdx === STATION_MAP["吹田"]);
            } else if (actualStart === "向日町操") {
                startBlock = blks.find(b => b.hoppoStationName === "向日町操");
            } else if (actualStart === "宮原操") {
                // 旅客の出区は本線経由。新大阪の京都方の連絡線の分岐から本線へ出る (js/04-depots.js の miyaharaMainStartBlock)
                startBlock = miyaharaMainStartBlock(blks, this.dir, this.type);
            }
        }

        let freeLane = -1;
        
        /* ★修正: 留置場がある駅の始発は、まず留置場内に生成する (貨物は除く)。
           ただし turnbackFirst の留置線 (京都・尼崎) は「運用の終わり」専用なので、
           ここで始発を作ると出区待ちの列に並んで5〜10分遅れて発車することになり、
           折り返しの要になる駅の列車が薄くなる。そこは駅の着発線に直接作る。 */
        const depHere0 = DEPOTS[actualStart];
        // 線路図の外から入ってくる特急 (新三田から入るこうのとり) は留置場を通さず、線路の上に出す
        // 嵯峨野線の特急 (きのさき・はしだて・まいづる) も園部より先から入ってくる
        const fromBeyond = this.type === "特急" && this.trainNo && /こうのとり|きのさき|はしだて|まいづる/.test(this.trainNo);
        if (this.type !== "貨物" && !fromBeyond && depHere0 && !depHere0.turnbackFirst &&
            depotHasRoom(actualStart)) {
            let hOfDay = (this.game.currentTime / 3600) % 24;
            // 朝など生成可能な時間帯 (深夜帯はスキップ)
            if (hOfDay >= 4.0 && hOfDay < 23.0) {
                this.startName = actualStart; // ★出区処理時の不一致(網干等のままになるバグ)を防ぐため更新
                this.state = "in_depot";
                
                // ★修正: 既に出区待ちの列車がいれば、その次の始発列車として充当（待機時間を調整）
                let maxTimer = 0;
                DEPOTS[actualStart].trains.forEach(t => {
                    if (t.timer > maxTimer) maxTimer = t.timer;
                });
                // ★修正: 出区前のもう少し早い段階から表示するため、基本の待機時間を 5〜8分(300〜480秒) に延ばす
                // ★待ち時間の上限 (js/14-train-turnback.js と同じ理由)
                this.timer = Math.max(300 + Math.random() * 180, Math.min(maxTimer + 120, 660)); 
                /* ★新快速の枠の列車 (skTarget) は出区待ちの列に並ばず、すぐ出る。
                     並ぶと 5〜11分遅れて出て、2日目の朝 (留置場に出区待ちがいる) の上りの新快速が
                     大阪の枠から 30分近く遅れていた。 */
                if (this.skTarget) this.timer = 15;
                /* 出区の準備をする車両所 (向日町操) は、準備の時間ぶん前もって手配する。
                   手配した時点で着発線に据え付け、20〜30分の点検・ブレーキ試験のあと発車する。 */
                if (depHere0.prep) {
                    this.prepLead = depHere0.prep.lead[0] + Math.random() * (depHere0.prep.lead[1] - depHere0.prep.lead[0]);
                    this.timer = Math.max(this.timer, this.prepLead);
                }
                
                this.depotOutConfig = { type: this.type, dest: this.dest, trainNo: this.trainNo,
                                        dir: this.dir, dutyName: this.dutyName };
                depotAdd(actualStart, this);   // ★二重登録を防ぐためヘルパー経由にする
                return;
            }
        }

        if (startBlock) {
             let lanes = startBlock.lanes;
             if (isMiyaharaJunction(this.trackId, startBlock)) {
                 freeLane = (lanes[0] === null) ? 0 : -1;    // 駅間の1線 (宮原の連絡線の分岐)
             } else if (startBlock.freightTerminal) {
                 // 貨物ターミナル発は、着発線・E&S の線から出る (js/34-freight-terminals.js)
                 freeLane = freightTerminalLaneFor(startBlock, "depart");
             } else if (actualStart === "向日町操") { for(let l=lanes.length-1; l>=0; l--) if(lanes[l]===null) { freeLane=l; break; } }
             else {
                 // 進路のつながっている番線から選ぶ (js/13-train-hold.js)
                 freeLane = pickRouteLane(startBlock, actualStart, this.trackId, "depart",
                                          this.type, (this.game.currentTime / 3600) % 24, false);
                 // 旅客列車の始発は、ホームのある線から (js/13-train-hold.js の「ホームの無い線に旅客列車を停めない」)
                 if (freeLane >= 0 && PASSENGER_TYPES.indexOf(this.type) >= 0 &&
                     !laneHasPlatform(actualStart, this.trackId, freeLane)) {
                     freeLane = -1;
                     for (let l = 0; l < lanes.length; l++) {
                         if (lanes[l] === null && laneHasPlatform(actualStart, this.trackId, l) &&
                             canDepartTo(actualStart, this.trackId, l, this.trackId)) { freeLane = l; break; }
                     }
                 }
             }
        }

        /* ★出す番線と、その駅へ近づく列車・単線区間の列車がぶつからないかを確かめる
             (js/13-train-hold.js の spawnConflict)。木津で、単線を近づいてくる列車の前に
             回送が生成されて向かい合った。当たるときは線路に出さない。
             留置場のある駅なら留置場で待たせ、出区の判定 (同じ確認を通る) で改めて出す。 */
        if (startBlock && freeLane !== -1 && spawnConflict(this.game, this.trackId, startBlock, freeLane, this)) {
            freeLane = -1;
            if (this.type !== "貨物" && depHere0 && depotHasRoom(actualStart)) {
                noteSpawnGuard(this.game, "生成→留置場で待機");
                this.startName = actualStart;
                this.state = "in_depot";
                this.timer = this.skTarget ? 30 : 60;
                this.depotOutConfig = { type: this.type, dest: this.dest, trainNo: this.trainNo,
                                        dir: this.dir, dutyName: this.dutyName };
                depotAdd(actualStart, this);
                return;
            }
            noteSpawnGuard(this.game, "生成を見送り");
        }

        if (startBlock && freeLane !== -1) {
            // ★修正: ここで無条件に編成を引き直していたため、GameSystem.addTrain() が
            //        先に割り当てた編成が行き場を失い、1本生成するごとに1編成が
            //        留置場に戻らないまま消えていた。これが在庫切れの主因で、
            //        結果として宝塚線・東西線などの列車が生成されなくなっていた。
            //        すでに編成が付いている場合はそれをそのまま使う。
            if (!this.vehicles || this.vehicles.length === 0) {
                // ★その駅にある編成だけを使う (瞬間移動をしない)
                this.vehicles = this.game.spawner.assignVehicles(actualStart, this.type,
                    this.trackId, this.dest, this.dutyName, { noBorrow: true });
            }
            if (!this.vehicles || this.vehicles.length === 0) {
                this.state = "finished";
                this.game.spawner.activeTrainNos.delete(this.trainNo);
                return;
            }
            this.currBlockIndex = startBlock.index;
            this.lane = freeLane;
            startBlock.lanes[this.lane] = this;
            this.state = "waiting_start";
            this.timer = 300;
        } else {
            // ★修正: 配置に失敗した場合も編成を留置場へ返す (取りっぱなしを防ぐ)
            this.game.fleet.release(actualStart, this.vehicles);
            this.vehicles = [];
            this.state = "finished";
            this.game.spawner.activeTrainNos.delete(this.trainNo);
        }
    }

    /**
     * 抑止・防護無線・運転見合わせで止められている間の遅延加算。
     *
     * 以前は「出発済み(hasDeparted)」かつ「直前のブロックが列車で埋まっている」
     * ときだけ遅れを積んでいた。そのため
     *   ・防護無線や運転見合わせで前方が空っぽのまま止められている列車
     *   ・折り返し直後・出区直後で hasDeparted がまだ false の列車
     * には遅れが付かず、指令が抑止しても遅延が増えないという不具合になっていた。
     * 指令による停止は理由を問わず遅延なので、ここでまとめて加算する。
     */
    addHoldDelay() {
        // 始発の発車時刻前 (まだ発車時刻になっていない) なら遅延ではない
        if (this.state === "waiting_start" && this.timer > 0) return;
        this.delayTime += CONFIG.TICK_SEC;
    }

    /**
     * 信号待ちによる遅延加算。
     * 「前方のブロックが満線」に加えて「前方が運転見合わせ区間」も遅延とみなす。
     * 見合わせ区間には列車が入れないので前方は空のままで、
     * 満線判定だけでは遅れが増えなかった。
     */
    addBlockedDelay(blks) {
        const nextIdx = this.currBlockIndex + this.dir;
        if (nextIdx < 0 || nextIdx >= blks.length) return;
        const isFull = blks[nextIdx].lanes.every(l => l !== null);
        const isSuspended = this.game.trackMgr.isSuspended(this.trackId, nextIdx);
        if (!isFull && !isSuspended) return;
        /* ★短い信号待ちは遅れに数えない。
           列車の続く線区では、先行列車との間隔をとるための短い停止は
           いつでも起きていて、ダイヤにもその余裕時分が入っている。
           以前はこれも全て遅れとして積んでいたため、
           支障が何も起きていなくても列車が何時間も遅れている
           扱いになり、折り返しの判断などが狂っていた。
           見合わせによる停止は最初から遅れとして積む。 */
        if (!isSuspended && this.stuckTime < 60) return;
        this.delayTime += CONFIG.TICK_SEC;
    }

    /**
     * 回復運転。
     * 遅れている列車が支障なく走れているときは、余裕時分のぶんだけ
     * 少しずつ遅れを取り戻す。実際の運転でも、遅れた列車は
     * 駅間の余裕時分や停車時分を詰めて回復を図る。
     * 抑止中・輸送障害中・速度規制中は取り戻さない。
     */
    recoverDelay() {
        if (this.delayTime <= 0) return;
        if (this.stuckTime > 0 || this.minorTrouble) return;
        if (this.isManuallySuspended || this.game.radioStops(this)) return;
        if (this.game.trackMgr.speedFactor(this.trackId, this.currBlockIndex) > 1) return;
        this.delayTime = Math.max(0, this.delayTime - 3);   // 1ブロックあたり3秒
    }

    update() {
        if (this.state === "finished") return;
        // 貨物ターミナルの着発線にいるあいだは、出ていく本線を決めておく (js/34-freight-terminals.js)
        if (this.terminalWork || isFreightTerminalTrack(this.trackId)) this.syncFreightTerminalExit();
        // 駅の引上線を使う折り返し (js/35-sidings.js)
        // 引上線で向きを変える列車は、引上線に入れるまで毎回試す (js/27-operations.js の moveToOppositeTrack)
        if (this.sidingTurnPending && !isSidingTrack(this.trackId)) this.turnbackAt = this.sidingTurnPending;
        if (this.turnbackAt || isSidingTrack(this.trackId)) this.sidingStep();
        
        // ★修正: 留置場内での待機・出区処理 (緊急停止等の影響を受けないように最優先で処理)
        if (this.state === "in_depot") {
            let hOfDay = (this.game.currentTime / 3600) % 24;
            /* 夜の留置。出区の予定が営業の時間 (その線区の終電) のあとになる列車は、
               出区させずに留置場で朝まで休ませる (編成はその留置場の在庫に戻る)。
               ★以前は 23時になると出区待ちの列車をすべて消していたので、
                 放出・新三田から出る学研都市線・JR宝塚線の 23時台の列車が走らなかった。 */
            if (hOfDay >= 23.0 || hOfDay < 4.0) {
                const lineHere = ttDepotLine(depotKeyOf(this.startName));
                const leaveAt = hOfDay + Math.max(0, this.timer || 0) / 3600;
                if (!this.depotOutConfig || !ttInService(lineHere, leaveAt)) {
                    this.remove(); return;
                }
            }
            if (this.timer > 0) {
                this.timer -= CONFIG.TICK_SEC;
                /* ★1Tickは15秒なので、15の倍数でない待ち時間は0を飛び越えて
                   負の値になる。0で止めておかないと、たまたま -1 になった車両が
                   下の「待機中」の目印と区別できず、出区できないまま
                   留置場の枠を占め続けてしまう。 */
                if (this.timer < 0) this.timer = 0;
            }
            /* 出区する運用が決まっている車両だけを出区させる。
               運用の決まっていない予備車 (depotOutConfig が無い) は、
               指令または出区計画が運用を与えるまで留置場で待つ。 */
            /* 出区の準備をする車両所 (向日町操) では、発車の少し前に着発線へ据え付ける
               (js/04-depots.js の prep)。据え付けたあとは着発線で発車を待つ。 */
            const prepDep = DEPOTS[depotKeyOf(this.startName)];
            const prep = prepDep && prepDep.prep;
            if (prep && this.depotOutConfig && !this.forceDepotOut) {
                if (!this.prepLead) this.prepLead = prep.lead[0] + Math.random() * (prep.lead[1] - prep.lead[0]);
                if (this.timer > 0 && this.timer <= this.prepLead) {
                    this.tryDepotOut(this.startName, false, Math.max(prep.min, this.timer));
                    return;
                }
            }
            if (this.timer <= 0 && this.depotOutConfig) {
                // ★改善: 強制出区フラグを引数として渡す
                this.tryDepotOut(this.startName, this.forceDepotOut);
            }
            return;
        }

        /* ★在線の登録の自己修復。
           運転整理で線路を移すときに、ごくまれに登録が外れたままになることがある。
           外れていると後続列車がそこへ進入できてしまうので、毎Tick直す。
           抑止中・防護無線中でも直したいので、それらの判定より前に置く。 */
        {
            const hb = this.game.trackMgr.blocks[this.trackId];
            const cb = hb ? hb[this.currBlockIndex] : null;
            if (cb && cb.lanes && cb.x !== -1000 && cb.lanes.indexOf(this) < 0) {
                let slot = (this.lane >= 0 && this.lane < cb.lanes.length &&
                            cb.lanes[this.lane] === null) ? this.lane : -1;
                if (slot < 0) {
                    /* 進路のつながっている番線に入れる (js/13-train-hold.js)。
                       いちばん手前の空きに入れると、あり得ない番線に
                       列車が現れることがあった。 */
                    const stn = blockStationName(cb);
                    slot = stn ? pickRouteLane(cb, stn, this.trackId, "arrive", this.type,
                                               (this.game.currentTime / 3600) % 24, false)
                               : cb.lanes.indexOf(null);
                    if (slot < 0) slot = cb.lanes.indexOf(null);
                }
                if (slot >= 0) { this.lane = slot; cb.lanes[slot] = this; }
            }
        }

        /* 駅で朝まで留置している編成 (js/27-operations.js の STATION_STABLING)。
           番線を占めたまま朝の始発の時刻を待つ。抑止・輸送障害の影響も受けない。 */
        if (this.overnightStable) { this.game.ops.stabledStep(this); return; }

        // 指令の着発番線変更: すでにその駅に居るなら、その場で構内の転線をする
        if (this.trackChangeReservation) this.applyTrackReservation();

        // 相生のように番線を共有する分岐駅では、進む線路の名前をその場で付け替える
        this.relabelAtSharedJunction();
        // 線路の向きと列車の向きが食い違っていたら、発車のときに正しい側へ渡る
        this.fixDirectionTrack();

        /* ★複々線 (西明石〜草津) の外に内側線は無い。
           線路データには全線ぶんの内側線ブロックがあるが、実際の線路は
           草津から東・西明石から西は複線なので、何かの経路で内側線に
           乗ってしまった列車は外側線へ戻す。
           戻さないと、Super-TID の線路図に線路が描かれていない場所へ
           列車が出てしまう (線路図と在線が食い違う)。 */
        if (this.trackId.indexOf("In") >= 0 && this.trackId.indexOf("Hoppo") < 0 &&
            !this.isFinalStop && this.state !== "turning_back") {
            /* ★終着駅に着いた列車・折り返し中の列車は対象外。
               折り返す列車は到着のときから反対方向の着発線に入れている
               (js/12-train-move.js の turnbackArrivalTrack) ので、
               いまの向きで見ると「先が線路の無い区間」になる。
               ここで外側線へ移そうとすると、番線が空くまで
               holding のままになり、折り返せなくなる。 */
            const ib = this.game.trackMgr.blocks[this.trackId];
            const icb = ib ? ib[this.currBlockIndex] : null;
            const si = icb ? icb.stationIdx : undefined;
            const inb = ib ? ib[this.currBlockIndex + this.dir] : null;
            /* 内側線がそこで終わっている (複々線の端の西明石・草津) 場合も、
               外側線へ移らないと先へ進めない。
               ★転線は move() の中で行っているが、前方が線路の無い区間だと
                 checkHold が先に止めてしまい move() に入らない。
                 そのため西明石で下り内側線の列車が永久に動かなくなり、
                 その後ろに下り列車が延々と連なっていた。 */
            const deadEnd = !inb || inb.x === -1000;
            /* ★行先の駅に着いている列車は動かさない (そこで折り返す・入区する)。
                 終着の印 (isFinalStop) が付く前にここを通ると、西明石止まりの普通が外側線へ移されて
                 そのまま西明石を発車し、大久保まで走っていた (207系が西明石より西へ出る原因の1つ)。 */
            const atDest = !!icb && isRealStationBlock(icb) && blockStationName(icb) === this.dest;
            if (atDest && !this.serviceChange) this.isFinalStop = true;
            if (si !== undefined && !atDest &&
                (deadEnd || si < STATION_MAP["西明石"] || si > STATION_MAP["草津"])) {
                const outId = this.trackId.replace("In", "Out");
                const ob = this.game.trackMgr.blocks[outId];
                const onb = ob ? ob[this.currBlockIndex] : null;
                if (onb && onb.x !== -1000) {
                    /* ★外側線の番線は外側線の決まりで選ぶ (以前は内側線の線路のまま選んでいたので、
                         草津で快速が上り外側線の通過線 (ホームの無い線) に入り、そこで客扱いをしていた)。
                         まだ客扱いをしていない列車は、ホームのある番線だけにする */
                    const keepT = this.trackId;
                    this.trackId = outId;
                    let lane = this.findFreeLane(onb);
                    this.trackId = keepT;
                    const stN = isRealStationBlock(onb) ? blockStationName(onb) : null;
                    if (lane !== -1 && stN && !this.hasStoppedAtCurrent && this.passengerStopsAt(stN) &&
                        !laneHasPlatform(stN, outId, lane)) {
                        lane = -1;
                        for (let l = 0; l < onb.lanes.length; l++) {
                            if (onb.lanes[l] === null && laneHasPlatform(stN, outId, l) && canArriveAt(stN, outId, l)) { lane = l; break; }
                        }
                    }
                    if (lane !== -1) {
                        /* ★自分が入っている枠だけを空ける。
                           this.lane が実際の枠とずれていることがあり、
                           そのまま lanes[this.lane] を空けると
                           別の列車の在線を消してしまう。 */
                        if (icb) {
                            const at = icb.lanes.indexOf(this);
                            if (at >= 0) icb.lanes[at] = null;
                        }
                        this.trackId = outId;
                        this.lane = lane;
                        onb.lanes[lane] = this;
                    } else {
                        /* 外側線が空くまで待つ。ここで待たずに走らせると、
                           線路の無い内側線を何駅も進んでしまう。
                           実際にも、進路が開くまで場内で待つ。 */
                        this.state = "holding";
                        this.timer = 15;
                        this.addHoldDelay();
                        return;
                    }
                }
            }
        }

        if (this.game.radioStops(this) || this.isManuallySuspended) { 
            // ★追加: 抑止時間計測と乗務員からの連絡
            if (this.isManuallySuspended) {
                this.manualSuspendTimer += CONFIG.TICK_SEC;
                if (this.manualSuspendTimer >= 1200 && !this.hasNotifiedSuspendLong) {
                    this.hasNotifiedSuspendLong = true;
                    const blks = this.game.trackMgr.blocks[this.trackId];
                    const currentBlock = blks ? blks[this.currBlockIndex] : null;
                    const currentStName = currentBlock ? (currentBlock.hoppoStationName || (currentBlock.stationIdx >= 0 ? STATIONS[currentBlock.stationIdx].name : "")) : "駅間";
                    
                    this.game.ui.updateBanner(`【乗務員連絡】${currentStName}停車中の ${this.trainNo} は抑止指示から20分経過しました。運転再開の指示をお願いします。`, "banner-blue");
                }
            }

            // ★修正: 停車中(stopped)や折り返し待機中(turning_back)の列車を強制的に holding に上書きしないように保護
            // (上書きされると、抑止解除時に running に戻され、そのまま前進して終着駅を飛び越えてしまうため)
            if (["waiting_start", "stopped", "turning_back"].includes(this.state)) {
                if (this.state === "waiting_start") {
                    if (this.timer > 0) this.timer -= CONFIG.TICK_SEC;
                }
                // ★修正: 以前は hasDeparted のときだけ加算していたため、折り返し直後や
                //        出区直後(hasDeparted=false)の列車が抑止・防護無線で止められても
                //        遅れが増えなかった。抑止指示・防護無線は指令による停止なので、
                //        発車時刻を過ぎて動けない限り遅延として積む。
                this.addHoldDelay();
                return;
            }
            this.state = "holding";
            this.addHoldDelay();
            return;
        }

        if (this.minorTrouble) {
            if (this.hasDeparted) this.delayTime += CONFIG.TICK_SEC;
            this.handleMinorTrouble();
            return;
        }

        // ★追加: 機外停車や発車待ちによる長時間のスタック検知
        if (this.stuckTime >= 900 && !this.notifiedEvents.passenger && trainCarriesPassengers(this)) {
            this.notifiedEvents.passenger = true;
            this.game.ui.updateBanner(`【乗務員連絡】${this.trainNo} ですが、車内のお客様から運転再開見込みの問い合わせが相次いでいます。アナウンスのための目安をお願いします。`, "banner-blue");
        }

        if (this.timer > 0) { this.timer -= CONFIG.TICK_SEC; }

        const blks = this.game.trackMgr.blocks[this.trackId];
        const currentBlock = blks[this.currBlockIndex];
        const currentStName = blockStationName(currentBlock);


        // ★追加: 駅停車中の旅客対応トラブル (荷物挟まり / 急病人)
        if (this.state === "stopped" && this.hasStoppedAtCurrent && this.timer > 0 && this.timer < 30 &&
            trainCarriesPassengers(this)) {
            // 発生確率をさらに引き下げ (0.1%に変更)
            if (!this.notifiedEvents.stationEvent && Math.random() < 0.001) { 
                this.notifiedEvents.stationEvent = true;
                if (Math.random() < 0.5) {
                    this.game.ui.updateBanner(`【乗務員連絡】${currentStName}駅にてドアにお客様の荷物が挟まり、再開閉を繰り返しています。客扱いが難航しており発車が遅れます。（${this.trainNo}）`, "banner-blue");
                    this.timer += 60;
                    this.delayTime += 60; // ★追加: システム上の遅延としても1分加算
                } else {
                    this.game.ui.updateBanner(`【乗務員連絡】${currentStName}駅到着時、${this.trainNo}車内で急病人発生の申告がありました。現在駅係員を手配し救護中です。発車が数分遅れます。`, "banner-blue");
                    this.timer += 120; // ★変更: 停車時間を2分に調整
                    this.delayTime += 120; // ★追加: システム上の遅延としても2分加算
                }
            }
        }

        // ★修正: 目的地が向日町操の場合のみ消滅させるようにし、下り貨物などが通過時に消滅するバグを防止
        if (currentStName.includes("向日町操") && this.dest === "向日町操") {
            this.nextAction = "depot";
            this.remove(); return;
        }

        /* 折り返しの印は、走り出したら消す (保険)。
           印が残ったまま走り続けると、前方を別の線路で見てしまう。 */
        if (this.turnbackTrack && this.turnbackTrack === this.trackId) this.turnbackTrack = null;

        if (this.timer <= 0) {
            switch(this.state) {
                case "waiting_start":
                case "stopped":
                case "holding":
                    if (this.state === "stopped") {
                        // ★修正: 終着駅や打ち切り時はホームで停車完了後に各アクションへ移行する
                        if (this.isFinalStop || currentStName === this.dest) { 
                            if (this.nextAction === "remove" || this.nextAction === "in_depot_remove") {
                                if (this.nextAction === "in_depot_remove") {
                                    this.game.ui.updateBanner(`【入区】${this.trainNo} は ${currentStName}留置場に入区し、運用を終了(消滅)しました。`, "banner-orange");
                                }
                                this.remove(); return;
                            }
                            if (this.nextAction === "depot" || this.nextAction === "in_depot_leave") {
                                let h = (this.game.currentTime / 3600) % 24;
                                let isDaytime = (h >= 9.5 && h < 17.0);
                                let allowedCap = (DEPOTS[currentStName]) ? (isDaytime ? Math.floor(DEPOTS[currentStName].capacity / 2) : DEPOTS[currentStName].capacity) : 0;

                                if (this.type !== "貨物" && DEPOTS[currentStName] && DEPOTS[currentStName].trains.length < allowedCap) {
                                    this.enterDepot(currentStName);
                                } else {
                                    // ★追加: 特定の駅では消滅させずに回送延長を行う
                                    if (!this.tryConvertDeadhead(currentStName)) {
                                        this.remove();
                                    }
                                }
                                return;
                            }
                            // 貨物ターミナルでの荷役・機回し → 次の貨物列車
                            if (this.nextAction === "freight_turn") {
                                this.freightTerminalWork(currentStName);
                                return;
                            }
                            if (this.nextAction === "stop_same_home") {
                                this.isManuallySuspended = true;
                                this.manualSuspendTimer = 0;
                                this.hasNotifiedSuspendLong = false;
                                this.nextAction = "wait_instruction"; // ★修正: turnbackからwait_instructionへ
                                this.game.ui.updateBanner(`【指令】${this.trainNo} は ${currentStName}駅にて同ホーム抑止手配されました。`, "banner-orange");
                                return;
                            }
                            // ★追加: 同ホーム抑止後の解除時判定
                            if (this.nextAction === "wait_instruction") {
                                if (this.isManuallySuspended) return; // 抑止中は待機
                                
                                let currentIdx = STATION_MAP[currentStName];
                                let destIdx = STATION_MAP[this.dest];
                                if (currentIdx === undefined) {
                                    if (currentStName === "宮原操") currentIdx = STATION_MAP["新大阪"];
                                    else if (currentStName === "向日町操") currentIdx = STATION_MAP["向日町操"];
                                }
                                if (destIdx === undefined) {
                                    if (this.dest === "宮原操") destIdx = STATION_MAP["新大阪"];
                                    else if (this.dest === "向日町操") destIdx = STATION_MAP["向日町操"];
                                    else if (this.dest === "吹田貨") destIdx = STATION_MAP["吹田"];
                                }

                                let expectedDir = this.dir;
                                // 線区をまたぐ行先は、線区のつながりで向きを決める (js/06-fleet.js)
                                const rd = routeDirection(currentStName, this.dest);
                                if (rd) expectedDir = rd;
                                else if (currentIdx !== undefined && destIdx !== undefined && currentIdx !== destIdx &&
                                         routeLineOf(currentStName) === routeLineOf(this.dest)) {
                                    expectedDir = destIdx > currentIdx ? 1 : -1;
                                }

                                if (expectedDir !== this.dir || this.dest === currentStName) {
                                    // 反対方面の行き先が設定された、または行き先がそのままなら折り返し
                                    this.nextAction = "turnback";
                                    this.state = "turning_back";
                                    this.game.ui.updateBanner(`【指令】${this.trainNo} は ${currentStName}駅にて反対方面への折り返しを開始します。`, "banner-orange");
                                    return;
                                } else {
                                    // 同方向の先の駅が設定された場合は延長運転
                                    this.nextAction = "turnback"; // 次の終点用に戻す
                                    this.isFinalStop = false;
                                    this.hasStoppedAtCurrent = false; // ★追加: 全停車駅通過バグ修正
                                    this.state = "running";
                                    this.timer = 15;
                                    this.game.ui.updateBanner(`【指令】${this.trainNo} は ${currentStName}駅からの延長運転を開始します。`, "banner-orange");
                                    return;
                                }
                            }
                            // 上記以外(turnback, stop_opposite_home)は折り返しへ
                            this.state = "turning_back";
                            return; 
                        }
                    }
                    
                    /* ★線区の端で止まっているときは、分岐・合流の転線をやり直す。
                       湖西線を下ってきた列車は山科で本線へ移らないと先へ進めないが、
                       転線を試すのは「走行中(running)」の判定だけだった。
                       そのため、山科で本線の番線が空くのを待って holding になった列車が
                       二度と転線を試さず、その後ろに湖西線の列車が何時間も
                       連なったまま動けなくなっていた。
                       ここで試し直すことで、番線が空いた時点で本線へ入れる。 */
                    {
                        const fwdBlks = (this.turnbackTrack &&
                                         this.game.trackMgr.blocks[this.turnbackTrack])
                            ? this.game.trackMgr.blocks[this.turnbackTrack] : blks;
                        const aheadBlk = fwdBlks[this.currBlockIndex + this.dir];
                        if (aheadBlk && aheadBlk.x === -1000) this.checkLogicUpdates();
                        if (this.state === "running") return;   // 転線できたら次のTickで走らせる

                        /* ★転線もできず前方に線路が無いなら、ここが線区の端。
                           終点扱いにして運用を終える (js/12-train-move.js の
                           endOfLineStop)。以前はここで checkHold が
                           「前が塞がっている」と見て抑止を続けたため、
                           放出・新三田に列車が溜まり、尼崎から本線の下りまで
                           詰まりが波及していた。

                           山科のように「転線すれば先へ進める」場所で
                           打ち切らないよう、
                             ・自分の終点に着いている
                             ・または前方に線路が無いまま10分以上動けていない
                           のどちらかに限る。 */
                        if (aheadBlk && aheadBlk.x === -1000) {
                            const hereName = blockStationName(blks[this.currBlockIndex]);
                            const atDest = hereName && (hereName === this.dest ||
                                                        STATION_MAP[this.dest] === undefined);
                            if (atDest || this.stuckTime > 600) {
                                if (this.endOfLineStop()) return;
                            }
                        }
                    }

                    // 修正: 常に true を渡し、ホールド状態でもしっかり間隔チェックを継続させる
                    // ★追加: 指令パッドの「強制発車」が出ている列車は間隔チェックを飛ばす。
                    //        (進路が空いているかどうかは move() が findFreeLane で見るので、
                    //         強制発車でも同一番線への突入は起きない)
                    if (!this.forceStart && this.checkHold(true)) {
                        this.timer = 15;
                        this.state = "holding"; 
                        this.stuckTime += CONFIG.TICK_SEC;
                        
                        // ★追加: 見合わせ区間手前の駅での普通列車の自動折り返し（深刻な詰まりの緩和）
                        if (this.stuckTime > 420 && this.type === "普通" && !this.isManuallySuspended) {
                            const nextIdx = this.currBlockIndex + this.dir;
                            if (this.game.trackMgr.isSuspended(this.trackId, nextIdx)) {
                                const cb = blks[this.currBlockIndex];
                                if (cb && (cb.isStation || cb.hoppoStationName)) {
                                    let congestedTrains = 0;
                                    for (let k = 1; k <= UNITS_PER_STATION * 3; k++) {
                                        let idx = this.currBlockIndex - (this.dir * k);
                                        if (idx >= 0 && idx < blks.length) {
                                            congestedTrains += blks[idx].lanes.filter(l => l !== null && l.dir === this.dir).length;
                                        }
                                    }
                                    // 条件: 後方に3本以上詰まっていて、10%の確率で発動
                                    /* ★折り返せる駅でしか折り返さない。
                                       以前は「湖西線通過」のようなダミーブロックや、
                                       その列車が通過する駅を行先にしてしまい、
                                       たどり着けない行先が生まれていた。 */
                                    const turnName = blockStationName(cb);
                                    /* 折り返せる駅で、かつ、いまの編成でその区間の
                                       運用に入れることが条件。
                                       (例: 東西線直通の207系が、打ち切りによって
                                        本線の姫路口の運用に化けてしまうのを防ぐ) */
                                    /* ★実物の配線で方転できる駅だけ。
                                       SWITCHABLE_STATIONS / OVERTAKE_STATIONS は
                                       「転線できる駅」「待避できる駅」の表であって
                                       「向きを変えられる駅」ではない。
                                       これを条件にしていたため、長岡京のように
                                       上下をつなぐ渡り線も引上線も無い駅で
                                       折り返しが発生していた。
                                       方転できない駅では折り返さず、そのまま
                                       抑止して待つ (下の遅延加算に進む)。 */
                                    const canTurnHere = isRealStationBlock(cb) &&
                                        canReverseAtDir(turnName, this.dir) &&
                                        this.game.fleet.canServe(this.vehicles, turnName, this.type,
                                            this.trackId, turnName, this.dutyName);
                                    if (congestedTrains >= 3 && canTurnHere && Math.random() < 0.1) {
                                        this.dest = turnName;
                                        this.nextAction = "turnback";
                                        this.state = "turning_back";
                                        this.timer = 60;
                                        this.stuckTime = 0;
                                        this.hasDeparted = false;
                                        this.game.ui.updateBanner(`【運転整理】見合わせ区間手前の列車詰まり緩和のため、${this.trainNo} は ${this.dest}駅 で折り返し運転を行います。`, "banner-orange");
                                    }
                                }
                            }
                        }

                        // 修正: 出発済みの場合のみ、直前が塞がっている時に遅延を加算
                        if (this.hasDeparted) {
                            this.addBlockedDelay(blks);
                        } else {
                            // ★追加: まだ発車していない列車でも、前方が運転見合わせ区間で
                            //        足止めされている場合は遅延として積む。
                            //        (通常の続行間隔待ちは下の救済ロジックに任せ、遅延にしない)
                            /* 貨物列車が線路閉鎖の明けを待つのは遅れではない (js/38c-dispatch-rules.js の _workWait) */
                            if (!this._workWait && this.game.trackMgr.isSuspended(this.trackId, this.currBlockIndex + this.dir)) {
                                this.delayTime += CONFIG.TICK_SEC;
                            }
                            // 追加: 始発駅で5分(1200秒)以上発車できない場合の救済ロジック
                            if (this.stuckTime > 1200 && ["普通", "快速"].includes(this.type)) {
                                this.type = "回送";
                                this.game.spawner.activeTrainNos.delete(this.trainNo);
                                this.trainNo = this.game.ops.deadheadNo("M", this.dir);
                                
                                // 回送先を決定
                                // ★回送先は必ず進行方向の前方から選ぶ
                                //   (後方の駅を行先にすると終点に着けない)
                                const cb0 = blks[this.currBlockIndex];
                                const hereName = cb0.hoppoStationName ||
                                    (cb0.stationIdx >= 0 ? STATIONS[cb0.stationIdx].name : this.startName);
                                const hereIdx = STATION_MAP[hereName];
                                if (this.dir === 1) {
                                    this.dest = (hereIdx !== undefined && hereIdx < STATION_MAP["向日町操"] && Math.random() < 0.5)
                                        ? "向日町操" : this.game.spawner.fallbackTerminal(1, hereName, this.trackId);
                                } else {
                                    this.dest = (hereIdx !== undefined && hereIdx > STATION_MAP["宮原操"] && Math.random() < 0.5)
                                        ? "宮原操" : this.game.spawner.fallbackTerminal(-1, hereName, this.trackId);
                                }
                                this.nextAction = "depot";
                                
                                this.game.ui.updateBanner(`【運転整理】${this.startName}駅での発車詰まりを検知。${this.trainNo}を回送に変更し外側線へ退避させます。`, "banner-orange");
                                
                                // 外側線への転線を試行
                                let targetTrack = this.trackId.replace("In", "Out");
                                this.attemptTrackSwitch(targetTrack, 50);
                                this.stuckTime = 0; // リセット
                            }
                        }
                    } else {
                        this.state = "running";
                        if (!this.hasDeparted && typeof noteStationDeparture === "function") {
                            // 始発駅を発車した (始発の続行間隔 js/16-train-adjust.js)
                            const db = (this.game.trackMgr.blocks[this.trackId] || [])[this.currBlockIndex];
                            if (db && isRealStationBlock(db)) noteStationDeparture(this.game, blockStationName(db), this.dir, this);
                        }
                        this.hasDeparted = true;
                        this.preparing = null;     // 出区の準備を終えて本線へ出た
                        this.hasStoppedAtCurrent = false;
                        this.stuckTime = 0;
                        this.forceStart = false; // ★発車できたので強制発車フラグを解除
                        this.notifiedEvents.stuck = false;     // ★追加
                        this.notifiedEvents.passenger = false; // ★追加
                        this.timer = this.calcTravelTime();
                        
                        // ★深夜帯の到着予測と行先の事前変更をチェック
                        this.checkLateNightDestination();
                    }
                    break;

                case "running":
                    this.checkLogicUpdates();
                    if (this.state !== "holding") {
                        if (!this.forceStart && this.checkHold(true)) { // ★強制発車フラグがある場合はcheckHoldを無視
                            this.timer = 15;
                            this.stuckTime += CONFIG.TICK_SEC;
                            
                            if (this.hasDeparted) {
                                this.addBlockedDelay(blks);
                            }
                            /* ★走行中 (running) のまま線区の端で止まった列車も終点扱いにする。
                               以前は停車・抑止中の列車しか見ていなかったので、
                               走りながら線区の端に着いた列車は checkHold に止められたまま
                               いつまでも running で残り、後続を塞いでいた
                               (放出を過ぎて四条畷方へ進んだ列車がこの形で動けなくなった)。 */
                            if (this.lineEndAhead()) {
                                const hn = blockStationName(blks[this.currBlockIndex]);
                                const atDest = hn && (hn === this.dest || STATION_MAP[this.dest] === undefined);
                                if (atDest || this.stuckTime > 300) this.endOfLineStop();
                            }
                        } else {
                            this.stuckTime = 0;
                            this.forceStart = false; // ★移動が完了したら強制発車フラグを解除
                              this.recoverDelay();
                              this.move();
                        }
                    }
                    break;
                    
                case "turning_back":
                    this.executeTurnBack();
                    break;
            }
        } else if (this.state === "running") {
            if (this.game.trackMgr.isSuspended(this.trackId, this.currBlockIndex + this.dir, this)) {
                this.state = "holding";
                this.timer = 15;
                this.addHoldDelay();
            }
        }
    }

    /** 進行方向の前方が線区の端 (線路の無い区間) か */
    lineEndAhead() {
        const own = this.game.trackMgr.blocks[this.trackId];
        const fwd = (this.turnbackTrack && this.game.trackMgr.blocks[this.turnbackTrack]) || own;
        if (!fwd) return false;
        const nb = fwd[this.currBlockIndex + this.dir];
        return !nb || nb.x === -1000;
    }

    checkLogicUpdates() {
        const blk = this.game.trackMgr.blocks[this.trackId][this.currBlockIndex];
        let timeH = (this.game.currentTime / 3600) % 24;

        /* ------------------------------------------------ 走行線路 (外側線/内側線)

           どちら側を走るかは js/24-service-rules.js の serviceTrackSide() が
           1か所で決める。以前はここと move()・checkHold() に別々の条件が
           書かれていて、
             ・新快速が京都から先で内側線に移っていた
               (いまの新快速は該当区間を通して外側線)
             ・快速が朝以外・上り方向でも外側線を走っていた
               (いまの快速は平日朝の 高槻→大阪 だけ外側線)
           という食い違いが出ていた。
           規則の詳細と根拠は js/24-service-rules.js の
           「走行線路の規則」を参照。 */
        if (!/Kosei|Fukuchi|Tozai|Ako|Sagano|Hoppo/.test(this.trackId) &&
            innerTrackExists(blk.stationIdx)) {
            const want = serviceTrackIdAt(this, blk.stationIdx, timeH);
            /* ★移った先の線路が進行方向に続いているか確かめる。

               内側線 (電車線) は複々線の西明石〜草津にしか無い。
               その端の駅で「普通・快速は内側線」という規則をそのまま当てると、
               複線区間へ出るために外側線へ移った列車を、同じ駅で内側線へ
               戻してしまう。すると内側線の先はプレースホルダなので進めず、
               外側線へ戻され…を繰り返して、複線区間へ出られなくなる。
               実測では、この往復のために 西明石 以西へ抜ける下り普通が減り、
               折り返してくる上り普通が 西明石〜大阪 で 10.4本 → 4.0本 まで
               落ちていた (tools/check_service.js の間隔が 2.5駅 → 4.6駅)。 */
            const continues = (tid) => {
                const tb = this.game.trackMgr.blocks[tid];
                const nb = tb ? tb[this.currBlockIndex + this.dir] : null;
                return !!(nb && nb.x !== -1000);
            };
            if (want !== this.trackId && continues(want)) {
                /* 転線できるのは駅 (着発線) だけ。駅間で線路を移ることはできない。
                   ★新快速・特急のように必ず外側線を走る種別は、
                     内側線に居る状態を放置すると線路図と食い違うので、
                     次の駅まで待たずにその場で試す (元の動きと同じ)。 */
                const mustMove = (serviceTrackSide(this, blk.stationIdx, timeH) === "out");
                const edge = blk.isStation && (blk.stationIdx === STATION_MAP["草津"] || blk.stationIdx === STATION_MAP["西明石"]);
                if (edge && !globalThis.__HOP_IN_STATION) {
                    /* ★複々線の端 (草津・西明石) では、停まっている列車をその場で隣の線路の番線へ飛び移らせない
                         (利用者の指摘 5. 草津で停車中の列車が番線を移っていた)。ここでの内外の振り分けは
                         move() が発車のときに渡り線で行う (js/12-train-move.js の「複々線の端での内外の振り分け」)。 */
                } else if (blk.isStation || blk.hoppoStationName || mustMove) {
                    this.attemptTrackSwitch(want, 20, true);
                }
            }
        }
        
        // 以下の貨物・特急・転線予約・回送のロジックは元のまま維持
        if (["貨物","回送","臨時"].includes(this.type) && this.type !== "特急") {
            // 本線から北方貨物線への進入は「貨物」に限定し、特急間合いの回送が大阪・新大阪をスルーするバグを防止
            if (this.type === "貨物") {
                if (this.dir===1 && this.trackId==="Up_Out" && blk.stationIdx>=W(36) && blk.stationIdx<=W(37)) this.attemptTrackSwitch("Up_Hoppo", 200);
                /* ★下りが列車線から貨物線 (北方貨物線) へ入るのは茨木 (千里丘方) だけ (配線略図 695/696)。
                     以前は吹田でも入れていたが、吹田では本線と貨物線はつながっていない。 */
                if (this.dir===-1 && this.trackId==="Down_Out" && blk.stationIdx === W(44)) this.attemptTrackSwitch("Down_Hoppo", 200);
            } else if (this.dest === "宮原操" && this.dir === 1 && this.trackId === "Up_Out" &&
                       (isTsukamotoAmagasakiGap(blk) || blk.stationIdx === W(37))) {
                /* ★神戸・宝塚方から宮原へ入る回送は、尼崎から北方貨物線 (塚本信号場) を通って宮原に入る。
                     大阪を通って新大阪の位置から入るのは、大阪で折り返して引き上げる列車と京都方からの列車だけ
                     (js/04-depots.js の miyaharaViaHoppo)。
                     ★北方貨物線へ分かれるのは塚本〜尼崎の駅間 (塚本信号場)。以前は尼崎の駅の中で
                       北方貨物線へ飛び移っていた (利用者の指摘 2026-12)。駅間の同じ位置のブロックへ移り、
                       北方貨物線が塞がっていれば駅間 (分岐の手前) で空くのを待つ。
                       塚本まで来てしまったときだけ、塚本から入る (保険)。 */
                this.attemptTrackSwitch("Up_Hoppo", isTsukamotoAmagasakiGap(blk) ? 5 : 200, false);
            }
            // 北方貨物線は idx36-44 のみ実体ブロックを持ち、その先はプレースホルダ(x:-1000)。
            // 端で本線へ復帰させないと不可視区間へ進入し、列車が消滅していた。両端で本線へ戻す。（既に北方貨物線にいる列車が対象）
            if (this.dir===1 && this.trackId==="Up_Hoppo" && blk.stationIdx>=W(43) && blk.stationIdx<=W(44)) this.attemptTrackSwitch("Up_Out", 200);
            /* 下りは塚本〜尼崎の駅間 (塚本信号場) で列車線に合流する。駅間の同じ位置のブロックへ移る。
               駅間で移れずに北方貨物線の尼崎の位置まで来たときは、尼崎の駅へ入る (北方貨物線はその先が無い) */
            if (this.dir===-1 && this.trackId==="Down_Hoppo" && (isTsukamotoAmagasakiGap(blk) || blk.stationIdx === W(36))) this.attemptTrackSwitch("Down_Out", 5, isTsukamotoAmagasakiGap(blk));
        }

        // ★湖西線の分岐・合流ロジック
        if (blk.stationIdx === STATION_MAP["山科"]) {
            if (this.dir === -1 && this.trackId === "Kosei_Down") {
                // 下り(湖西線→本線)
                let target = (this.type === "新快速" || this.type === "特急") ? "Down_Out" : "Down_In";
                this.attemptTrackSwitch(target, 200);
            } else if (this.dir === 1 && !this.trackId.includes("Kosei")) {
                // 上り(本線→湖西線)
                if (this.isKoseiRoute) {
                    // _koseiChecked のフラグを廃止し、転線に成功するまで毎フレーム試行する
                    this.attemptTrackSwitch("Kosei_Up", 200);
                }
            }
        }

        if (blk.stationIdx === STATION_MAP["近江塩津"]) {
            if (this.dir === 1 && this.trackId === "Kosei_Up") {
                /* 上り(湖西線→本線)。
                   ★近江塩津は複々線の外なので内側線は無い。必ず外側線へ移す。
                     以前は普通・快速を Up_In へ移していたため、
                     線路図に無い内側線を走ることになっていた。 */
                this.attemptTrackSwitch("Up_Out", 200);
            } else if (this.dir === -1 && !this.trackId.includes("Kosei")) {
                // 下り(本線→湖西線) 
                if (this.isKoseiRoute) {
                    this.attemptTrackSwitch("Kosei_Down", 200);
                }
            }
        }

        /* 指令の着発番線変更は applyTrackReservation / reservedEntry
           (js/13-train-hold.js) が受け持つ。以前はここで駅に着くたびに
           転線を試し、指定のレーンを見ないうえに予約も消さなかった。 */

        /* ★行先で向きを変えるのに要る線路 (routeNeedTrack) に乗っている列車は、外側線へ戻さない */
        const need = this.routeNeedTrack();
        if (this.type === "回送" && this.trackId.includes("In") && need !== this.trackId) this.rerouteToOuter = true;
        if (need === this.trackId) this.rerouteToOuter = false;
        if (this.rerouteToOuter && this.trackId.includes("In")) {
            const stName = blockStationName(blk);
            /* ★転線できる駅を待避駅だけに限っていたため、京都は
               OVERTAKE_STATIONS に入っておらず、京都 → 向日町操 の回送が
               内側線 (電車線) を走っていた。渡り線のある主要駅
               (SWITCHABLE_STATIONS) でも移れるようにする。 */
            if (OVERTAKE_STATIONS.includes(stName) || SWITCHABLE_STATIONS.includes(stName)) {
                this.attemptTrackSwitch(this.trackId.replace("In", "Out"), 20, true);
            }
        }

        /* ★行先で向きを変えるのに要る線路へ、内外の渡り線のある最後の駅で移っておく (利用者の指摘 2026-12)。
             例) 西明石から神戸へ送り込む回送 (神戸から上りの営業列車になる) は、神戸の渡り線・引上線が
                 内側線にしかつながっていないので、須磨で上り内側線へ移る。以前は外側線のまま神戸に着き、
                 向きを変えられずに消えていた。
             最後の駅より手前ではふだんの規則 (回送は外側線など) のまま走り、最後の駅で移る。 */
        if (need && need !== this.trackId && isRealStationBlock(blk) &&
            SWITCHABLE_STATIONS.indexOf(blockStationName(blk)) >= 0 && this.routeLastSwitchHere(need)) {
            this.needSwitchTries = (this.needSwitchTries || 0) + 1;
            // 移る先の番線が空くまで少し待つ (待ちすぎて線区を止めない)
            this.attemptTrackSwitch(need, 20, this.needSwitchTries > 8);
        } else if (!need) this.needSwitchTries = 0;
    }

    /**
     * 行先 (送り込み先・終着駅) で向きを変えるのに要る線路。要らなければ null。
     * 行先の駅で、いまの線路のどの番線からも向きを変えられない (渡り線・引上線がつながっていない) とき、
     * 向きを変えられる番線のある同じ向きの線路を返す (js/27-operations.js の reverseTracksAt)。
     */
    routeNeedTrack() {
        if (!/^(Up|Down)_(In|Out)$/.test(this.trackId) || this.turnbackTrack) return null;
        const sc = this.serviceChange;
        const T = sc && sc.at ? sc.at : this.dest;
        if (!T || STATION_MAP[T] === undefined) return null;
        let reverse = false;
        if (sc && sc.at === T) reverse = this.game.ops.directionFor(T, sc.dest) === -this.dir;
        else if (["普通", "快速", "新快速"].indexOf(this.type) >= 0 && (!this.nextAction || this.nextAction === "turnback") && !DEPOTS[T]) reverse = true;
        if (!reverse) return null;
        const list = reverseTracksAt(this.game, T, this.dir);
        if (!list || !list.length || list.indexOf(this.trackId) >= 0) return null;
        const cand = list.filter(x => /^(Up|Down)_(In|Out)$/.test(x));
        return cand.length ? cand[0] : null;
    }

    /** 行先までのあいだに、ここより先で線路 need へ移れる駅 (内外の渡り線のある駅) が無いか */
    routeLastSwitchHere(need) {
        const sc = this.serviceChange;
        const T = sc && sc.at ? sc.at : this.dest;
        const nb = this.game.trackMgr.blocks[need];
        if (!nb) return false;
        for (let i = this.currBlockIndex + this.dir; i >= 0 && i < nb.length; i += this.dir) {
            const b = nb[i];
            if (!b || b.x === -1000) return true;            // need の線路がここより先で途切れる
            if (!isRealStationBlock(b)) continue;
            const n = blockStationName(b);
            if (n === T) return true;
            if (SWITCHABLE_STATIONS.indexOf(n) >= 0) return false;
        }
        return true;
    }

    /* ------------------------------------------------------------ 折り返しと番線

       ■ 何が起きていたか
         列車が駅に着いて折り返すと、そのたびに番線が変わっていた。
         到着は下り線の着発線、発車は上り線の着発線という作りなので、
         折り返しのときに必ず「反対側の線路」へ移していたためである。

       ■ 実際の運用
         折り返し列車は、到着のときから「折り返しに使う番線」に入る。
         高槻や京都のように渡り線のある駅では、下り列車でも上り側の
         着発線へ入れて、そこで種別・行先・列車番号を変えて発車する。
         つまり
             到着番線 → 折り返し → 同じ番線から発車
         になる。線路の配線上どうしても転線が必要なときだけ、
         構内を移動する (それは実際の入換動作にあたる)。

       ■ どう直したか
         「行先がこの駅で、着いたら折り返す」列車は、
         到着時の進入先を反対方向の線路にする (turnbackArrivalTrack)。
         折り返しの処理 (js/14-train-turnback.js) は、すでにその線路に
         居ることを見て、番線を変えずに向きだけ変える。
    */

    /** その駅で折り返す予定か (到着時の進入先を決めるのに使う) */
    willTurnBackHere(stName) {
        if (["貨物", "回送", "臨時", "特急"].indexOf(this.type) >= 0) return false;
        if (this.serviceChange) return false;          // 当駅で別の列車に変わる
        if (this.nextAction && this.nextAction !== "turnback") return false;
        if (!stName) return false;
        /* ★留置場があって空きがある駅では、着いた列車はいったん入区する
           (js/14-train-turnback.js)。折り返し用の着発線へ入れる意味が無く、
           反対方向のホームを長くふさぐだけなので対象外にする。 */
        const dep = DEPOTS[stName];
        if (dep && dep.trains.length < dep.capacity) return false;
        /* ★大阪・新大阪・尼崎・三ノ宮は、通り抜ける列車がとても多い。
           実物ではこれらの折り返しに専用の引上線 (大阪の11番線・
           新大阪の引上線など) を使うので、ホームを長くふさがない。
           この線路図は引上線を持っていないため、ここで同一ホーム
           折り返しをやるとホームが足りなくなり、実測で
           大阪〜西明石の列車間隔が 3.5駅 → 7.9駅 まで開いた。
           これらの駅では、これまでどおり折り返しのときに構内を移動する。 */
        if (["大阪", "新大阪", "尼崎", "三ノ宮"].indexOf(stName) >= 0) return false;
        /* 折り返せるのは渡り線・引上線のある駅だけ。
           配線略図をもとにした一覧 (js/03-stations.js) を使う。 */
        return SWITCHABLE_STATIONS.indexOf(stName) >= 0 ||
               OVERTAKE_STATIONS.indexOf(stName) >= 0;
    }

    /** 折り返したあとに走る線路ID (反対方向の同じ側) */
    oppositeTrackId(stName) {
        const nd = -this.dir;
        let tid;
        if (this.trackId.indexOf("Kosei") === 0)        tid = (nd === 1) ? "Kosei_Up" : "Kosei_Down";
        else if (this.trackId.indexOf("Fukuchi") === 0) tid = (nd === 1) ? "Fukuchi_Up" : "Fukuchi_Down";
        else if (this.trackId.indexOf("Tozai") === 0)   tid = (nd === 1) ? "Tozai_Up" : "Tozai_Down";
        else if (this.trackId.indexOf("Ako") === 0)     tid = (nd === 1) ? "Ako_Up" : "Ako_Down";
        else if (this.trackId.indexOf("Sagano") === 0)  tid = (nd === 1) ? "Sagano_Up" : "Sagano_Down";
        else if (this.trackId.indexOf("Hoppo") >= 0)    tid = (nd === 1) ? "Up_Out" : "Down_Out";
        else tid = (nd === 1 ? "Up_" : "Down_") + (this.trackId.indexOf("In") >= 0 ? "In" : "Out");
        const idx = STATION_MAP[stName];
        if (tid.indexOf("In") >= 0 && !innerTrackExists(idx)) tid = tid.replace("In", "Out");
        return tid;
    }

    /**
     * 折り返したあと、発車のときに入る線路。
     *
     * ★折り返しは「その場で向きを変える」形にしている。
     *   到着した番線にそのまま留まり、種別・行先・列車番号だけが変わる。
     *   反対方向の線路へ移るのは発車のときで、駅の渡り線を通る。
     *   (js/14-train-turnback.js の executeTurnBack / move())
     *   こうすると、到着番線と発車番線が同じになる。
     *
     * この値が入っている列車は、次にブロックを進むときに
     * この線路へ移る (js/12-train-move.js)。
     */
    turnbackDepartTrack() {
        return this.turnbackTrack || null;
    }

    /**
     * その駅でいるべき線路ID。
     * 規則は js/24-service-rules.js の serviceTrackSide() が1か所で決める。
     * 内側線が無い駅では外側線を返す。
     */
    wantTrackAt(stIdx) {
        const h = (this.game.currentTime / 3600) % 24;
        return serviceTrackIdAt(this, stIdx, h);
    }

    /**
     * 線路を移る (転線)。
     *   soft = true のときは、移れなくてもその場で待たせない。
     *     ★走行線路の規則 (外側線/内側線) による転線は「できれば移る」もので、
     *       移れないからといって駅で止めてはいけない。止めると、内側線が
     *       埋まっているあいだ快速・普通が発車できず線区が詰まる。
     *     分岐・合流 (山科の湖西線など) のように「移らないと先へ進めない」
     *       転線は soft を付けずに呼び、進路が開くまで待つ。
     */
    attemptTrackSwitch(targetId, dist = 20, soft = false) {
        if (!targetId || targetId === this.trackId) return false;
        const blks = this.game.trackMgr.blocks[this.trackId];
        const targetBlks = this.game.trackMgr.blocks[targetId];
        if (!targetBlks) return false;
        const curB = blks[this.currBlockIndex];
        const targetB = targetBlks.find(b => Math.abs(b.x - curB.x) < dist);
        if (!targetB || targetB.x === -1000) return false;
        /* ★上下で番線を共有する駅 (京都・野洲など) では、いまの番線から移る先の線路へ出られるなら
             番線はそのままで線路の名前だけ変える (駅の中で別の番線へ飛び移らない。2026-10) */
        if (targetB.lanes === curB.lanes && curB.lanes.indexOf(this) >= 0 && (curB.isStation || curB.hoppoStationName)) {
            const stN = curB.hoppoStationName || (STATIONS[curB.stationIdx] || {}).name;
            const here = curB.lanes.indexOf(this);
            const allowed = stN ? stationRouteLanes(stN, targetId, "depart") : null;
            if (!allowed || allowed.indexOf(here) >= 0) {
                this.trackId = targetId; this.currBlockIndex = targetB.index; this.lane = here;
                this.rerouteToOuter = false;
                return true;
            }
            /* ★いまの番線から移る先の線路へ出られないときも、駅の中で別の番線へ移らない
                 (芦屋の2番 (下り内) → 1番 (下り外) の瞬間移動。利用者の指摘 2026-12)。
                 いまの番線のまま発車し、駅の先ののどの渡り線で移る (turnbackTrack。js/12-train-move.js) */
            if (curB.isStation && trackDirOf(targetId) === this.dir && trackDirOf(this.trackId) === this.dir &&
                /^(Up|Down)_(In|Out)$/.test(targetId) && stN && SWITCHABLE_STATIONS.indexOf(stN) >= 0) {
                this.turnbackTrack = targetId;
                this.rerouteToOuter = false;
                return true;
            }
        }
        /* ★外側線⇔内側線 (同じ向き) は、内外をつなぐ渡り線のある駅 (SWITCHABLE_STATIONS) の構内でだけ移る。
             駅間や渡り線の無い駅で横へ移ると、線路の無い所をワープすることになる
             (利用者の指摘 2026-12: 西明石派出から須磨への回送が外側線から急に内側線へ移っていた)。
             移れないときは、次の渡り線のある駅で移る。上り⇔下りの線路へ横に移ることもしない。 */
        if (/^(Up|Down)_(In|Out)$/.test(this.trackId) && /^(Up|Down)_(In|Out)$/.test(targetId)) {
            const sameDir = trackDirOf(this.trackId) === trackDirOf(targetId);
            const stN = isRealStationBlock(curB) ? blockStationName(curB) : null;
            if (!sameDir || !stN || SWITCHABLE_STATIONS.indexOf(stN) < 0) {
                if (!soft) { this.state = "holding"; this.timer = 5; }
                return false;
            }
        }
        // ★修正: 0番レーン固定をやめ、全レーンから空きを探す
        /* 移った先の線路から出られる番線を選ぶ。
           ★ここで移る先を渡していなかったため、尼崎のように線路ごとに
             使える番線が決まっている駅で、移った先の線路につながって
             いない番線に入っていた (tools/check_routes.js で検出)。 */
        let freeLane = this.findFreeLane(targetB, targetId);
        if (freeLane !== -1) {
            freeOwnLane(curB.lanes, this);
            this.trackId = targetId; this.currBlockIndex = targetB.index; this.lane = freeLane;
            targetB.lanes[freeLane] = this; this.rerouteToOuter = false;
            return true;
        }
        if (!soft) {
            this.state = "holding";
            this.timer = 5;
        }
        return false;
    }
}
