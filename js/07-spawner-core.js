/* このファイルは index.html から分割されたものです。
   Spawner 本体 (コンストラクタ) と編成割当の入口 */
/**
 * ==================================================
 * 3. Spawner (生成管理)
 * ==================================================
 */
class Spawner {
    constructor(game) {
        this.game = game;
        this.lastDay = 0;
        this.nextSpawnTime = { "Up":{}, "Down":{} };
        this.trainCounters = { "普通":1, "快速":1, "新快速":1, "特急":1, "貨物":1, "回送":1, "臨時":1 };
        /* 号の数字は、列車としての下りが奇数 (利用者の指摘 ④ 2026-10。js/38d-train-numbers.js)。
           はまかぜ・スーパーはくと・こうのとり・はるかは この線路図の下り (dir -1) が下り、
           サンダーバードは 大阪→敦賀 (dir 1) が下り。以前はすべて上りを奇数にしていた */
        this.tokkyuCounters = { "Sはくと": {up:2, down:1}, "はまかぜ": {up:2, down:1}, "こうのとり": {up:2, down:1}, "サンダーバード": {up:1, down:2}, "はるか": {up:2, down:1} };
        this.activeTrainNos = new Set();
        this.spawnedExtras = new Set();
        this.lastRapidStart = { "Up": "", "Down": "" };

        // ★追加: 敦賀・近江塩津発着新快速の湖西線/琵琶湖線 交互生成フラグ
        this.nextKoseiRouteUp = true;
        this.nextKoseiRouteDown = true;

        // 固有タイマー
        this.kobeStartersSpawned = 0; this.nextKobeSpawn = 4.5 * 3600 + 300;
        this.amagasakiStartersSpawned = 0; this.nextAmagasakiDownSpawn = 4.5 * 3600 + 300;
        this.amagasakiUpStartersSpawned = 0; this.nextAmagasakiUpSpawn = 4.5 * 3600 + 300;
        this.sannomiyaUpStartersSpawned = 0; this.nextSannomiyaUpSpawn = 4.5 * 3600 + 900;
        this.nextNishiAkashiSpawn = 4.5 * 3600 + 100;
        this.nextMukoHamakazeTime = 4.5 * 3600 + 1800;
        this.nextMukoKounotoriTime = 4.5 * 3600 + 3600;

        this.earlyKyotoUpSpawned = 0; this.nextEarlyKyotoUpSpawn = 4.0 * 3600 + 600;    // 4:10開始
        this.earlyTakatsukiUpSpawned = 0;
        this.nextEarlyTakatsukiUpSpawn = 4.0 * 3600 + 1200; // 4:20開始

        this.nextMaibaraExtendTime = 4.0 * 3600; // ★追加: 米原発の近江塩津・敦賀延長タイマー

        // ★追加: 湖西線普通列車の独立生成用タイマー
        this.nextKoseiLocalUp = 4.0 * 3600 + Math.random() * 300;
        this.nextKoseiLocalDown = 4.0 * 3600 + Math.random() * 300;

        // ★修正: assignVehicles内に紛れ込んでいたコードをここへ移動
        this.nextFukuchiUp = 4.0 * 3600 + Math.random() * 300;
        this.nextFukuchiDown = 4.0 * 3600 + Math.random() * 300; // 追加: 福知山線下り(宝塚方面)
        this.nextTozaiDown = 4.0 * 3600 + Math.random() * 300;
        this.nextTozaiUp = 4.0 * 3600 + Math.random() * 300;     // 追加: 東西線上り(京橋方面)

        this.nextFukuchiLocalDest = "新三田"; // 宝塚方面普通列車の交互行き先用
        this.nextTozaiRapidDest = "新三田";   // 東西線発快速(日中)の交互行き先用

        ["Up", "Down"].forEach(d => { for(let t in INTERVALS) this.nextSpawnTime[d][t] = 4.0 * 3600 + Math.random()*300; });
    }
}

/**
 * 編成(Vehicle)の割り当て。実際の選定規則は FleetManager (js/06-fleet.js) が持つ。
 * 呼び出し側の互換のため、引数と戻り値は従来どおり。
 */
Spawner.prototype.assignVehicles = function (startName, type, trackId, dest, trainNo = "", opts) {
    return this.game.fleet.assign(startName, type, trackId, dest, trainNo, opts);
};

/** 編成を留置場へ返す。列車の消滅・入区・折り返しのときに呼ぶ。 */
Spawner.prototype.releaseVehicles = function (nearName, vehicles) {
    this.game.fleet.release(nearName, vehicles);
};

Spawner.prototype.update = function (currentTime) {
        // 防護無線は発報地点の周辺の列車だけを止める (GameSystem.radioStops)。列車の生成は止めない
        const H = 3600;
        
        // 24時間経過判定とタイマーの翌日基準リセット
        let currentDay = Math.floor(currentTime / (24 * H));
        if (currentDay > this.lastDay) {
            this.lastDay = currentDay;
            let base = currentDay * 24 * H;
            
            this.kobeStartersSpawned = 0; this.nextKobeSpawn = base + 4.5 * H + 300;
            this.amagasakiStartersSpawned = 0; this.nextAmagasakiDownSpawn = base + 4.5 * H + 300;
            this.amagasakiUpStartersSpawned = 0; this.nextAmagasakiUpSpawn = base + 4.5 * H + 300;
            this.sannomiyaUpStartersSpawned = 0; this.nextSannomiyaUpSpawn = base + 4.5 * H + 900;
            this.nextNishiAkashiSpawn = base + 4.5 * H + 100;
            this.nextMukoHamakazeTime = base + 4.5 * H + 1800;
            this.nextMukoKounotoriTime = base + 4.5 * H + 3600;
            this.earlyKyotoUpSpawned = 0; this.nextEarlyKyotoUpSpawn = base + 4.0 * H + 600;
            this.earlyTakatsukiUpSpawned = 0; this.nextEarlyTakatsukiUpSpawn = base + 4.0 * H + 1200;
            this.nextMaibaraExtendTime = base + 4.0 * H; // ★追加: 米原発の近江塩津・敦賀延長タイマー
            this.nextKoseiLocalUp = base + 4.0 * H + Math.random() * 300;
            this.nextKoseiLocalDown = base + 4.0 * H + Math.random() * 300;
            this.nextFukuchiUp = base + 4.0 * H + Math.random() * 300;
            this.nextFukuchiDown = base + 4.0 * H + Math.random() * 300;
            this.nextTozaiDown = base + 4.0 * H + Math.random() * 300;
            this.nextTozaiUp = base + 4.0 * H + Math.random() * 300;

            ["Up", "Down"].forEach(d => { for(let t in INTERVALS) this.nextSpawnTime[d][t] = base + 4.0 * H + Math.random()*300; });
            this.spawnedExtras.clear();
        }

        /* 貨物列車は吹田貨物ターミナルの時刻表どおり、夜中も走らせる (js/38-freight-timetable.js) */
        this.checkFreightSchedule(currentTime);

        let hOfDay = (currentTime / H) % 24;
        
        // ★22:45 (22.75H) から 4:00 までは新規列車の生成を停止
        if (hOfDay >= 22.75 || hOfDay < 4.0) return;
        
        /* 在線本数の上限。
           ★これは「暴走したときの保険」で、本数を決めるものではない。
             本数は実際の駅時刻表から写したパターンダイヤ
             (js/10-timetable.js) が決める。

             以前は昼間の上限が 220本で、実際に必要な本数 (230〜250本) より
             少なかった。そのため 11時を過ぎると上限に張り付いて
             checkIntervalSpawns がまるごと止まり、昼間と夕ラッシュは
             新規生成が一切行われていなかった。
             残った列車の折り返しだけで走らせていたので、
               ・朝にできた「普通ばかり」の偏りがそのまま一日続く
               ・時刻表と関係なく間隔がばらつき、団子運転になる
             という状態になっていた。
             線区の実際の所要時間 (姫路〜敦賀で片道約3時間) と
             時刻表の本数から見て必要な在線本数を通せるようにする。 */
        let maxTrains = 430;
        if (hOfDay >= 6.0 && hOfDay < 6.5) { maxTrains = 420; }
        else if (hOfDay >= 6.5 && hOfDay < 9.5) { maxTrains = 520; }
        else if (hOfDay >= 17 && hOfDay < 19.5) { maxTrains = 520; }
        else if (hOfDay >= 22.0) { maxTrains = 330; }

        /* ★上限の掛け方を線区ごとに分けた。
           以前は在線本数が上限を超えると、この時点で丸ごと打ち切っていたため、
           本線が混んでいるあいだ湖西線・JR宝塚線・JR東西線の列車が
           まったく生成されなくなっていた。
           (車両所からの計画出区が増えて本線の在線が増えたことで表面化した)
           分岐線には別の枠を持たせ、本線の混雑に巻き込まれないようにする。 */
        const trains = this.game.trains;
        const isBranch = (t) => t.trackId.indexOf("Kosei") === 0 ||
                                t.trackId.indexOf("Fukuchi") === 0 ||
                                t.trackId.indexOf("Tozai") === 0;
        let branchCount = 0;
        for (const t of trains) if (isBranch(t)) branchCount++;
        const mainCount = trains.length - branchCount;

        this.checkFixedSpawns(currentTime);
        this.checkExtraSpawns(currentTime);

        // 本線 (琵琶湖線・JR京都線・JR神戸線・北陸線)
        if (mainCount <= maxTrains) this.checkIntervalSpawns(currentTime);

        // 分岐線。3線区あわせて BRANCH_MAX_TRAINS 本まで。
        if (branchCount <= BRANCH_MAX_TRAINS) {
            this.checkKoseiSpawns(currentTime);
            this.checkFukuchiTozaiSpawns(currentTime);
        }
        // 姫路より西の普通 (本線の枠で数える)
        if (mainCount <= maxTrains) this.checkWestSpawns(currentTime);
};

Spawner.prototype.checkFixedSpawns = function (ct) {
        if (this.kobeStartersSpawned < 4 && ct >= this.nextKobeSpawn) {
            this.game.addTrain({type:"普通", dir:-1, trackId:"Down_In", dest:"西明石", startName:"神戸"});
            this.kobeStartersSpawned++; this.nextKobeSpawn += 1200;
        }
        if (this.amagasakiStartersSpawned < 4 && ct >= this.nextAmagasakiDownSpawn) {
            this.game.addTrain({type:"普通", dir:-1, trackId:"Down_In", dest:"西明石", startName:"尼崎"});
            this.amagasakiStartersSpawned++; this.nextAmagasakiDownSpawn += 1200;
        }
        if (this.amagasakiUpStartersSpawned < 4 && ct >= this.nextAmagasakiUpSpawn) {
            this.game.addTrain({type:"普通", dir:1, trackId:"Up_In", dest:"京都", startName:"尼崎"});
            this.amagasakiUpStartersSpawned++; this.nextAmagasakiUpSpawn += 900;
        }
        if (this.sannomiyaUpStartersSpawned < 2 && ct >= this.nextSannomiyaUpSpawn) {
            this.game.addTrain({type:"普通", dir:1, trackId:"Up_In", dest:"高槻", startName:"三ノ宮"});
            this.sannomiyaUpStartersSpawned++; this.nextSannomiyaUpSpawn += 1200;
        }
        if (ct >= this.nextNishiAkashiSpawn) {
            /* ★在線本数の目安を見る。ここは1日じゅう25分おきに回っていて、
               どの駅時刻表にも対応しない「素通しの増発」になっていた。
               本線の普通が目安を超えているときは出さない。 */
            if (Math.random() < 0.7 && !ttOverBudget(this.game, "main", "普通")) {
                this.game.addTrain({type:"普通", dir:1, trackId:"Up_In", dest:"高槻", startName:"西明石"});
            }
            this.nextNishiAkashiSpawn += 1500;
        }
        if (this.earlyKyotoUpSpawned < 4 && ct >= this.nextEarlyKyotoUpSpawn) {
            this.game.addTrain({type:"快速", dir:1, trackId:"Up_In", dest:"米原", startName:"京都"});
            this.earlyKyotoUpSpawned++; 
            this.nextEarlyKyotoUpSpawn += 1800; 
        }
        if (this.earlyTakatsukiUpSpawned < 3 && ct >= this.nextEarlyTakatsukiUpSpawn) {
            this.game.addTrain({type:"快速", dir:1, trackId:"Up_In", dest:"野洲", startName:"高槻"});
            this.earlyTakatsukiUpSpawned++; 
            this.nextEarlyTakatsukiUpSpawn += 2400; 
        }
};

Spawner.prototype.checkExtraSpawns = function (ct) {
        let base = this.lastDay * 24 * 3600;
        EXTRA_TRAINS.forEach((data, index) => {
            if (this.spawnedExtras.has(index) || ct < base + data.time) return;
            this.spawnedExtras.add(index);
            let trackId = data.hoppo ? ((data.dir === 1) ? "Up_Hoppo" : "Down_Hoppo") : ((data.dir === 1) ? "Up_Out" : "Down_Out");
            if (data.work) {
                /* 工臨・単機回送: 機関車 (と工事用貨車) を、始発駅に居るものから組む
                   (js/24-service-rules.js の WORK_LOCO_FLEET)。居なければ運転を取りやめる。 */
                const vs = ServiceRules.takeWork(data.work.loco, data.work.cars || null, data.start, data.dest);
                if (!vs) {
                    this.game.ui.updateBanner("【工臨】" + data.name + " は " + data.start + "に機関車が居ないため運転を取りやめます。", "banner-blue");
                    return;
                }
                const ok = this.game.addTrain({ type: data.type, dir: data.dir, trackId: trackId, dest: data.dest,
                    startName: data.start, name: data.name, dutyName: data.name, vehicles: vs,
                    nextAction: "remove", workTrain: data.work.cars ? "工臨" : "単機" });
                if (!ok) { vs.forEach(v => ServiceRules.giveBack(v, data.start)); return; }
                const what = data.work.cars ? ("工臨 (" + vs[0].type + " + " + vs[1].type + " " + vs[1].cars + "両)")
                                            : ("単機回送 (" + vs[0].type + ")");
                this.game.ui.updateBanner("【工臨】" + data.name + " " + data.start + "→" + data.dest + " " + what + " が発車します。", "banner-blue");
                return;
            }
            if (Math.random() > 0.4) return;
            this.game.addTrain({ type: data.type, dir: data.dir, trackId: trackId, dest: data.dest, startName: data.start, name: data.name, nextAction: "depot" });
        });
};

    // ★追加: checkKoseiSpawns用の重み付け抽選ヘルパー
Spawner.prototype.weightedRandom = function (options) {
        let total = options.reduce((sum, o) => sum + o.w, 0);
        let r = Math.random() * total;
        let s = 0;
        for (let o of options) {
            s += o.w;
            if (r < s) return o.d || o.n;
        }
        return options[0].d || options[0].n;
};

Spawner.prototype.generateTrainNumber = function (type, dir, startName, trackId) {
        let base = 100;
        let candidate = "";
        let safe = 0;
        
        // ★修正: 回送・臨時も重複チェックと使用中リスト(activeTrainNos)への追加を正しく行う
        if (type === "回送" || type === "臨時") {
            let prefix = type === "回送" ? "回" : "臨";
            do {
                candidate = prefix + (Math.floor(Math.random() * 8000) + 1000) + (type==="回送"?"M":"");
                safe++;
            } while (this.activeTrainNos.has(candidate) && safe < 500);
            this.activeTrainNos.add(candidate);
            return candidate;
        }

        if (type === "普通") base = (["大阪","高槻","尼崎"].includes(startName)) ? 500 : 100;
        else if (type === "快速") base = 700; else if (type === "新快速") base = 3400; else if (type === "特急") base = 4000; else if (type === "貨物") base = 1000;
        
        let suffix = "M";
        if (type === "貨物") suffix = ""; else if (type === "快速" && trackId.includes("In")) suffix = "T";
        
        let num = 0;
        safe = 0;
        do {
            this.trainCounters[type]++; 
            if(this.trainCounters[type] > 999) this.trainCounters[type] = 1; // ★99から999に拡張(枯渇防止)
            num = base + this.trainCounters[type];
            if (dir === -1 && num % 2 === 0) num++; else if (dir === 1 && num % 2 !== 0) num++;
            candidate = num + suffix; 
            safe++;
        } while(this.activeTrainNos.has(candidate) && safe < 500); // ★50から500に拡張
        
        this.activeTrainNos.add(candidate);
        return candidate;
};
