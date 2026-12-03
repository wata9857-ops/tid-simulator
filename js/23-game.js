/* このファイルは index.html から分割されたものです。
   GameSystem (メインループ・異常事象) と起動処理 */
/**
 * ==================================================
 * 7. GameSystem (メインシステム - 時間停止修正)
 * ==================================================
 */
class GameSystem {
    constructor() {
        this.currentTime = 4.0 * 3600;
        this.isEmergency = false;
        this.radioTimer = 0;
        this.radioZone = null;   // 防護無線の受信範囲 (setRadioZone)。null なら全線
        this.emergencyState = { type: "none", timer: 0 };
        // 人身事故・沿線異常の発生間隔を延長 (約5〜9時間に1回)
        this.nextEmergencyTime = this.currentTime + (Math.random() * 14400 + 18000);
        // 車両点検・踏切異常などの発生間隔を延長 (約1〜2.5時間に1回)
        this.nextMinorTroubleTime = this.currentTime + (Math.random() * 5400 + 3600);

        this.trackMgr = new TrackManager();
        // 信号機と閉塞の管理 (js/25-signals.js)。
        // ブロックの在線から現示を組み立て、列車の発車・進入・速度を決める。
        this.signals = new SignalSystem(this);
        /* 運転指令の記録簿 (js/32-records.js)。指令連絡と輸送障害を1件ずつ残し、
           輸送障害の報告書 (社員限り) を作る。障害より先に作っておく。 */
        this.records = (typeof OpsRecords === "function") ? new OpsRecords(this) : null;
        // 輸送障害 (js/26-incidents.js)。事故・故障を線路と信号の状態として起こす。
        this.incidents = new IncidentSystem(this);
        // 大規模な障害と段階的な運転再開 (js/26-incidents.js の RecoveryControl)
        this.recovery = new RecoveryControl(this);
        // 運用計画 (js/27-operations.js)。出区・送り込み・増発・復旧回送。
        this.ops = new OperationsManager(this);
        /* 編成ごとの行路の記録 (js/30-duty-log.js)。
           「この編成が今日どう回っているか」を実際に起きたことから書き留める。 */
        this.duty = new DutyLog(this);
        /* 指令と現場のやりとり (js/31-comms.js)。
           自動の運転整理はそのままで、その上に「連絡 → 指令の判断」を足す。
           答えが無いときは別の指令員が引き取るので、運転は止まらない。 */
        this.comms = new CommSystem(this);
        /* 多客の催し (花火大会・コンサートなど) の臨時輸送 (js/36-special-events.js) */
        this.events = (typeof SpecialEventSystem === "function") ? new SpecialEventSystem(this) : null;
        /* 画面どうしで同じシミュレーションを共有する仕組み (js/29-sim-bus.js)。
           同じブラウザで開いた画面のうち1つが本体になり、残りはその状態を映す。 */
        this.bus = null;
        this.trains = [];
        this.fleet = new FleetManager(this);   // 編成(車両)の在庫と運用規則
        this.spawner = new Spawner(this);
        this.ui = new UIManager(this);
        this.renderer = null;

        this.lastTime = 0;
        this.scrollContainer = null;
        this._lastScroll = -1;
        this._lastBlink = -1;
    }

    /**
     * 起動時の編成配置。
     * 実際の選定規則・配置先は FleetManager (js/06-fleet.js) が持つ。
     * 留置される編成の編成番号は毎回シャッフルされるため、起動ごとに変わる。
     */
    initVehicles() {
        this.fleet.init();
    }

    init() {
        this.renderer = new Renderer(this);
        this.scrollContainer = document.getElementById("scroll-container");
        this.initUI();
        this.initVehicles();
        
        // ★修正: 指定した留置場にのみ回送表示の予備車を配置
        for (let stName in DEPOTS) {
            let reserveCount = 0;
            if (stName === "野洲") {
                reserveCount = 2;
            } else if (stName === "宮原操" || stName === "向日町操") {
                reserveCount = 3;
            }

            if (reserveCount > 0) {
                for (let i = 0; i < reserveCount; i++) {
                    let assigned = this.spawner.assignVehicles(stName, "回送", "Up_In", "京都");
                    if (!assigned) continue;
                    let t = new Train({ type: "回送", dir: 1, trackId: "Up_In", startName: stName, name: "予備", vehicles: assigned }, this);
                    t.state = "in_depot";
                    t.timer = -1; // -1は待機状態(出区予定なし)
                    t.startName = stName;
                    t.depotOutConfig = null;
                    t.trainNo = "";
                    
                    // 初期化で本線に置かれた場合を想定して消去
                    let blks = this.trackMgr.blocks[t.trackId];
                    if (blks && blks[t.currBlockIndex] && blks[t.currBlockIndex].lanes[t.lane] === t) {
                        freeOwnLane(blks[t.currBlockIndex].lanes, t);
                    }
                    
                    depotAdd(stName, t);
                    this.trains.push(t); // ★追加: 予備車もメインの列車管理配列に登録し、指令パッドから認識可能にする
                }
            }
        }

        /* 画面どうしの共有を始める。
           同じブラウザで旅客向け画面と Super-TID 画面を開いたとき、
           先に開いた方が本体になり、あとから開いた方はその状態を映す。 */
        this.bus = new SimBus(this);
        this.bus.start();

        // 初回タイムスタンプを0と見なしてループ開始
        requestAnimationFrame((ts) => { this.lastTime = ts; this.loop(ts); });
        document.getElementById("loading-msg").style.display = "none";
        document.getElementById("scroll-container").scrollLeft = 100 + (STATION_MAP["大阪"] * UNITS_PER_STATION) * BLOCK_WIDTH - window.innerWidth/2;
    }

    initUI() {
        const mkOpt = (s) => `<option value="${s}">${s}</option>`;
        const stOpts = STATIONS.map(s => mkOpt(s.name)).join("");
        document.getElementById("cmd-stop-at").innerHTML += stOpts;
        document.getElementById("sus-start").innerHTML += stOpts;
        document.getElementById("sus-end").innerHTML += stOpts;
        // 着発番線変更の駅は、選んだ列車に合わせて js/20-ui-cmd.js が作る
        if (this.ui.fillTrackChangeStations) this.ui.fillTrackChangeStations(null);
    }

    addTrain(config) {
        let actualStart = config.startName;
        /* ふだんのダイヤに無い種別・行先の組み合わせを直す (利用者の指摘 3.。js/24-service-rules.js)。
           障害のときは運転整理として実際にあり得るので直さない。 */
        if (config.type !== "回送" && config.type !== "貨物" && config.type !== "特急" && config.type !== "臨時") {
            normalizeServiceConfig(this, config, config.startName, config.trackId, config.vehicles);
        }
        /* 新快速の枠の時刻が来ているあいだは、その始発駅から同じ向きにほかの列車を出さない
           (js/08-spawner-mainline.js の skHeld。出区・送り込みも含む) */
        if (config.type !== "新快速" && config.type !== "貨物" && this.spawner && this.spawner.skHeld &&
            this.spawner.skHeld(config.startName, config.dir)) return false;
        if (config.serviceChange && ["普通", "快速"].indexOf(config.serviceChange.type) >= 0) {
            const sc = config.serviceChange;
            const scCfg = { type: sc.type, dest: sc.dest, dir: sc.dir || config.dir };
            if (normalizeServiceConfig(this, scCfg, sc.at, sc.trackId || config.trackId, config.vehicles)) {
                sc.type = scCfg.type; sc.dest = scCfg.dest;
            }
        }
        // (姫路より西・学研都市線は線路図の中の駅になったので読み替えない)

        // 車両選定に使う運用名 (送り込み回送などで列車番号と運用が食い違う場合の対策)
        const dutyName = config.dutyName ||
            (config.serviceChange && config.serviceChange.type === "特急" && config.serviceChange.name
                ? config.serviceChange.name : config.name);

        // 特急・特急の送り込み回送は留置場の予備車では代替できない (専用編成のため)
        const needsOwnStock = (config.type === "特急") ||
            (typeof expressKeyFromName === "function" && !!expressKeyFromName(dutyName));

        /* ★始発の裏付け (js/27-operations.js)。
           留置場の無い駅 (須磨・三ノ宮など) が始発の列車は、
           手前の車両所からの送り込み回送に置き換える。
           置き換えたときは、その回送が当駅で営業列車に変わるので
           ここでの生成は行わない。 */
        //   (すでに編成が決まっている場合は、その編成のための列車なので置き換えない)
        if (!config.vehicles && this.ops && this.ops.backOrigin(config)) return true;

        /* 留置場に出区予定の無い予備車がいれば、それを次の運用に充てる。
           ★呼び出し側がすでに編成を用意している場合は、この道を通ると
             その編成が行き場を失って在庫から消えてしまうので通さない。 */
        if (config.type !== "貨物" && !needsOwnStock && !config.vehicles && DEPOTS[actualStart]) {
            let depot = DEPOTS[actualStart];
            let reserveTrain = depot.trains.find(t => !t.depotOutConfig && t.timer === -1);
            if (reserveTrain) {
                // ★修正: 予備車は「回送」として編成を割り当てられているため、ここで
                //        種別を書き換えるとその種別の運用条件を満たさない編成が
                //        本線に出てしまっていた (新快速が4両になる等)。
                //        新しい種別・行先で条件を満たすか確認し、駄目なら差し替える。
                // 差し替えられなければ予備車は元の編成のまま残す (tryReassign)
                let assigned = this.fleet.tryReassign(actualStart, config.type, config.trackId,
                    config.dest, dutyName, reserveTrain.vehicles);
                if (!this.fleet.canServe(assigned, actualStart, config.type, config.trackId, config.dest, dutyName)) {
                    reserveTrain.vehicles = assigned;
                    return false;
                }
                reserveTrain.vehicles = assigned;

                reserveTrain.type = config.type;
                reserveTrain.dest = config.dest || this.spawner.getDestination(config.type, config.dir, config.startName);
                reserveTrain.dir = config.dir;
                reserveTrain.trackId = config.trackId;
                /* ★実際に入っている留置場の名前を持たせる。
                   config.startName は「網干」のように線路図の外の名前が
                   入ることがあり、それを持たせると出区のときに
                   留置場が見つからず出られなくなる。 */
                reserveTrain.startName = actualStart;
                reserveTrain.trainNo = config.name || this.spawner.generateTrainNumber(config.type, config.dir, config.startName, config.trackId, config.dest);
                reserveTrain.dutyName = dutyName || reserveTrain.trainNo;
                reserveTrain.nextAction = config.nextAction || "turnback";
                
                if (config.skTarget) { reserveTrain.skTarget = config.skTarget; reserveTrain.skOrigin = config.skOrigin; reserveTrain.skBorn = config.skBorn; }
                reserveTrain.depotOutConfig = { type: reserveTrain.type, dest: reserveTrain.dest,
                    trainNo: reserveTrain.trainNo, dir: reserveTrain.dir, dutyName: reserveTrain.dutyName };
                
                let maxTimer = 0;
                depot.trains.forEach(t => {
                    if (t !== reserveTrain && t.timer > maxTimer) maxTimer = t.timer;
                });
                // ★待ち時間の上限 (js/14-train-turnback.js と同じ理由)
                reserveTrain.timer = Math.max(300 + Math.random() * 180, Math.min(maxTimer + 120, 660));
                if (config.skTarget) reserveTrain.timer = 15;   // 新快速の枠の列車は出区待ちの列に並ばない
                
                return true; 
            }
        }
        
        if (!config.vehicles) {
            /* 第5引数は「運用名」。送り込み回送のように列車番号と運用が違う場合でも
               正しい車両 (はるか=281系 など) を選べるようにする。

               ★noBorrow: 離れた留置場から編成を借り出さない。
                 借り出しは在庫の付け替えだけなので、編成が線路を走らずに
                 始発駅へ現れてしまう (瞬間移動)。
                 足りないときは、下の railInStock() が
                 「編成を持っている車両所からの送り込み回送」を手配する。 */
            let assigned = this.spawner.assignVehicles(config.startName, config.type,
                config.trackId, config.dest, dutyName, { noBorrow: true });
            if (!assigned || assigned.length === 0) {
                if (this.ops && this.ops.railInStock(config)) return true;
                return false;
            }
            config.vehicles = assigned;
        }

        const t = new Train(config, this);
        if (t.state !== "finished") { this.trains.push(t); return true; }
        
        // 生成失敗時は車両を留置場に戻す
        this.fleet.release(config.startName, config.vehicles);
        return false;
    }
    getTrain(id) { return this.trains.find(t => t.id === id); }

    loop(timestamp) {
        // エラーが発生してもループを止めない
        try {
            const deltaTime = timestamp - this.lastTime;
            let needDraw = false;
            /* 1Tick進めるのに待つ実時間。
               既定 (CONFIG.timeScale = 1.0) では 1000ms = これまでどおり。
               倍率を下げると待ち時間が伸びるので、シミュレーション時間だけが
               ゆっくり進む。1Tickの中身 (CONFIG.TICK_SEC) は変えないので、
               列車の走行・時刻表・信号・運転整理の判定は一切変わらない。 */
            const stepMs = 1000 / (CONFIG.timeScale || 1);
            if (deltaTime >= stepMs) {
                this.lastTime = timestamp; // ★エラー時の時間暴走を防ぐため、update前に更新
                /* 本体の画面だけがシミュレーションを進める。
                   従の画面は本体から届く状態を映すだけなので、
                   同じブラウザで2枚開いても二重に時間が進むことはない。 */
                if (!this.bus || this.bus.isHost) {
                    this.update();
                    if (this.bus) this.bus.publish();
                }
                needDraw = true;                       // 状態が進んだので再描画
            }
            // スクロール位置が変わった時のみ再描画(可視領域クリッピングの対象が変わるため)
            const scrollL = this.scrollContainer ? this.scrollContainer.scrollLeft : 0;
            if (scrollL !== this._lastScroll) { this._lastScroll = scrollL; needDraw = true; }
            // 抑止/防護無線の点滅は500ms周期。位相が変わった時だけ再描画すれば十分。
            const blink = Math.floor(timestamp / 500) % 2;
            if (blink !== this._lastBlink) { this._lastBlink = blink; needDraw = true; }

            // 毎フレーム(約60fps)の全面再描画をやめ、変化があった時だけ描画する
            if (needDraw) this.renderer.draw();
        } catch (e) {
            console.error("Game Loop Error:", e);
        }
        requestAnimationFrame((ts) => this.loop(ts));
    }

    update() {
        this.currentTime += CONFIG.TICK_SEC;
        // ★追加: 消滅済み・出区済みの列車を留置場の在線リストから掃除する
        depotPrune();
        this.trackMgr.pruneSpeedRestrictions(this.currentTime);
        this.checkEmergency();
        this.incidents.update();          // 輸送障害の発生・進行・復旧
        this.recovery.update();           // 段階的な運転再開 (区間ごとの開通)
        this.spawner.update(this.currentTime);
        if (this.events) this.events.update(this.currentTime);   // 催しの臨時輸送
        this.ops.update(this.currentTime); // 出区計画・間隔の穴埋め
        // 修繕の手配・事業用列車・終電後の線路閉鎖 (js/38b-night-work.js)。障害のときも止めない
        if (this.ops.checkRepairs) this.ops.checkRepairs(this.currentTime);
        if (this.ops.checkNightWorks) this.ops.checkNightWorks(this.currentTime);
        if (this.spawner.checkWorkPatterns) this.spawner.checkWorkPatterns(this.currentTime);
        this.comms.update();               // 指令と現場のやりとり
        this.trains = this.trains.filter(t => t.state !== "finished");
        this.trains.sort((a,b)=>PRIORITY[b.type]-PRIORITY[a.type]);
        this.trains.forEach(t => t.update());

        /* 行先の見張り。折り返しや運転整理で行先・向きが書き換わった直後に、
           いまの線路・向きでたどり着けるかを確かめ、駄目なら直す。
           (js/27-operations.js の fixUnreachableDest) */
        this.trains.forEach(t => {
            if (t.state === "finished" || t.state === "in_depot" || t.overnightStable) return;
            this.ops.fixUnreachableDest(t);
            /* いまの編成で走れない運用になっていたら当駅止まりに短縮する
               (js/27-operations.js の fixIllegalStock) */
            if (!globalThis.__NOFIX) this.ops.fixIllegalStock(t);
        });
        /* 詰まりの見張り (js/27-operations.js の watchdog)。
           どこにも行けない列車を放置すると、後続が次々に止まって線区全体が詰まる。 */
        this.ops.watchdog(this.currentTime);

        
        this.duty.update();                // 編成ごとの行路を書き留める

        this.ui.updateClock(this.currentTime);
        
        // ★毎分業務連絡を更新
        if (this.currentTime % 60 === 0) {
            this.ui.updateStaffLog(this);
        }
        
        // ★追加: 電光掲示板が開いている場合、シミュレーター時刻の1分(60秒)ごとに表示を自動更新する
        if (this.ui.currentBoardStation && this.currentTime % 60 === 0) {
            this.ui.showDepartureBoard(this.ui.currentBoardStation);
        }
    }

    /**
     * 防護無線の自動解除だけをここで見る。
     * 事故・故障そのものの進行と復旧は IncidentSystem (js/26-incidents.js) が持つ。
     * 以前はこのメソッドが「区間の見合わせ・復旧・メッセージ」まで全部抱えていたため、
     * 事故の種類を増やすたびにここが膨らみ、実際の線路の状態とも噛み合わなくなっていた。
     */
    checkEmergency() {
        if (!this.isEmergency) return;
        this.radioTimer -= CONFIG.TICK_SEC;
        if (this.radioTimer <= 0) {
            this.isEmergency = false;
            this.radioZone = null;
            const el = document.getElementById("emg-control");
            if (el) el.style.display = "none";
            const eb = document.getElementById("emergency-banner");
            if (eb) eb.style.display = "none";
            this.ui.updateBanner(
                "【防護無線解除】発報地点周辺の安全が確認されたため、当該区間以外は運転を再開します。" +
                "（当該区間は引き続き運転を見合わせます）", "banner-orange");
        }
    }

    /**
     * 防護無線の発報。止まるのは発報地点の周辺 (前後おおむね2駅) を走る、
     * 同じ線群 (本線の4線・湖西線の上下など) の列車だけにする。
     * ★以前は1回の発報で線路図の全列車が3分間止まっていた。実際の防護無線は
     *   受信できる範囲 (約1〜2km) の列車しか止めず、離れた線区は止まらない。
     * trackId を省くと全線 (指令の手動発報で場所が決まらないとき)。
     */
    setRadioZone(trackId, index, sec) {
        this.isEmergency = true;
        this.radioTimer = Math.max(this.radioTimer || 0, sec || 180);
        this.radioZone = null;
        const blks = trackId ? this.trackMgr.blocks[trackId] : null;
        if (blks && blks[index]) {
            // 発報地点から前後に2駅ぶんの駅ブロックまでの x の範囲
            const edge = (dir) => {
                let seen = 0, x = blks[index].x;
                for (let i = index + dir; i >= 0 && i < blks.length; i += dir) {
                    const b = blks[i];
                    if (b.x === -1000) break;
                    x = b.x;
                    if (isRealStationBlock(b) && ++seen >= 2) break;
                }
                return x;
            };
            const a = edge(-1), z = edge(1);
            this.radioZone = { tracks: parallelTracks(trackId), x0: Math.min(a, z), x1: Math.max(a, z) };
        }
        const el = (typeof document !== "undefined") ? document.getElementById("emg-control") : null;
        if (el) el.style.display = "block";
    }

    /** そのブロックが防護無線の受信範囲か */
    radioCovers(trackId, idx) {
        if (!this.isEmergency) return false;
        const z = this.radioZone;
        if (!z) return true;
        if (z.tracks.indexOf(trackId) < 0) return false;
        const blks = this.trackMgr.blocks[trackId];
        const b = blks ? blks[idx] : null;
        return !!b && b.x >= z.x0 && b.x <= z.x1;
    }

    /** その列車が防護無線で止められているか */
    radioStops(t) {
        return this.radioCovers(t.trackId, t.currBlockIndex);
    }

    /** 指令パッドなどから任意の輸送障害を起こす (検証・訓練用) */
    triggerEmergency(typeId) {
        return this.incidents.trigger(typeId || "jinshin");
    }

    /** 車両故障など、列車に付く輸送障害を1件起こす (検証・訓練用) */
    checkMinorTrouble() {
        if (this.currentTime > this.nextMinorTroubleTime) {
            this.incidents.trigger();
            this.nextMinorTroubleTime = this.currentTime + (Math.random() * 5400 + 3600);
        }
    }

    /**
     * 指令による防護無線・見合わせの全解除。
     * 起きている輸送障害もまとめて打ち切る (指令の判断による強制再開)。
     * 列車の位置や遅れには手を触れないので、溜まった遅れはそのまま残る。
     */
    clearEmergency() {
        const live = this.incidents.active.length;
        if (live > 0 && typeof confirm === "function" &&
            !confirm("安全確認未了です。防護無線及び見合わせ区間を強制解除しますか？")) return;
        this.isEmergency = false;
        this.radioTimer = 0;
        this.radioZone = null;
        this.emergencyState = { type: "none", timer: 0 };
        this.incidents.clearAll("指令による強制解除");
        const hide = (id) => { const e = document.getElementById(id); if (e) e.style.display = "none"; };
        hide("emg-control"); hide("emergency-banner"); hide("info-banner");
        this.trackMgr.manualSuspensions = [];
        if (this.recovery) this.recovery.clearAll();
        this.signals.clearFaults();
        this.trains.forEach(t => {
            t.isManuallySuspended = false;
            t.minorTrouble = false;
            t.troubleInfo = { active: false, cause: "", status: "" };
            if (t.state === "holding") { t.state = "running"; t.timer = 15; }
        });
        this.ui.updateBanner("【指令】防護無線・運転見合わせを全て解除しました。全線運転を再開します。", "banner-orange");
        if (typeof alert === "function") alert("防護無線・見合わせ解除。全線運転再開。");
    }
}

/* 起動処理は js/39-boot.js に移した。
   GameSystem がこのファイルより後に読み込む仕組み (信号・障害・出入区計画) を
   使うため、インスタンスの生成を最後のファイルまで遅らせている。 */
