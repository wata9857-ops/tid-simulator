/* このファイルは index.html から分割されたものです。
   TrackManager (線路・ブロック・見合わせ区間の管理) */
/**
 * ==================================================
 * 2. ユーティリティ & TrackManager (線路管理)
 * ==================================================
 */
class TrackManager {
    constructor() {
        this.blocks = {};
        this.trackY = {};
        this.manualSuspensions = [];
        this.suspendedSections = { "Up_Out":[], "Up_In":[], "Down_In":[], "Down_Out":[], "Up_Hoppo":[], "Down_Hoppo":[] };
        /* 運転再開後の「段階的な開通」(js/26-incidents.js)。
           見合わせを解いたあとも、指令が1区間ずつ開通させるまで
           列車を進められない区間。 { trackId, start, end, id } */
        this.recoveryHolds = [];
        /* 徐行 (速度規制)。
           輸送障害から復旧したあと、しばらく現場付近を低速で通す。
           { trackId, start, end, factor, reason, until } */
        this.speedRestrictions = [];
        this.initLayout();
        this.initBlocks();
    }

    initLayout() {
        let currentY = 60;
        this.trackY["Up_Hoppo"] = currentY; currentY += 100;
        this.trackY["Up_Out"] = currentY; currentY += 120;
        this.trackY["Up_In"] = currentY; currentY += 120;
        this.trackY["Down_In"] = currentY; currentY += 120;
        this.trackY["Down_Out"] = currentY; currentY += 100;
        this.trackY["Down_Hoppo"] = currentY; currentY += 140; // 少し広げる
        /* 嵯峨野線 (京都〜園部)。京都の下・学研都市線 (河内磐船) の上に2段入れる
           (CANVAS_HEIGHT もそのぶん広げてある)。横位置は京都[55]〜園部[40] で、湖西線 (山科[56]〜) とは重ならない */
        this.trackY["Sagano_Down"] = currentY; currentY += 110;
        this.trackY["Sagano_Up"] = currentY; currentY += 130;
        this.trackY["Kosei_Up"] = currentY; currentY += 120;   // ★湖西線追加
        this.trackY["Kosei_Down"] = currentY;                  // ★湖西線追加
        this.trackY["Fukuchi_Up"] = currentY;
        this.trackY["Tozai_Up"] = currentY; currentY += 120;
        this.trackY["Fukuchi_Down"] = currentY;
        this.trackY["Tozai_Down"] = currentY; currentY += 120;
        // 赤穂線は JR宝塚線・JR東西線と横位置が重ならないので同じ段に描く
        this.trackY["Ako_Up"] = this.trackY["Fukuchi_Up"];
        this.trackY["Ako_Down"] = this.trackY["Fukuchi_Down"];
        /* 2026-12 に足した線区 (js/03-stations.js の BRANCH_LINES の row)。JR東西線・学研都市線の下に並べる
           (利用者が選んだ並び 2026-12)。
             おおさか東線・梅田貨物線 (新大阪〜うめきた) → 大和路線・奈良線 → 梅田貨物線 (うめきた〜西九条)・桜島線
             → 環状線 西九条方・阪和線 → 環状線 京橋方・羽衣線・関西空港線
           環状線の2段は上下に並べ、外回りを外側にする (西九条方の段は _Down = 外回りが上、京橋方の段は _Up = 外回りが下。flip)。
           福島どうし・天王寺と寺田町を半円でつないで長円にする。同じ段の線区は横位置が重ならない (端の同じ駅1つだけは重なってよい)。
           草津線は嵯峨野線の段 (row: "sagano") を使う。
           [段, 上下線のあいだ, 次の段までのすき間, 上下を入れかえるか]。間隔は利用者の指摘 (「詰めすぎ」) で前の 1.2〜1.3倍 */
        const NEW_ROWS = [["higashi", 130, 210], ["yamatoji", 130, 410], ["sakura", 120, 400],
                          ["loopW", 170, 110, true], ["loopE", 120, 230, true]];   // 天王寺 (12本の番線) のぶん環状線 西九条方は広く
        // 放出の電留線 (学研都市線の下に描く) の下から始める
        if (BRANCH_LINES.some(L => L.isNew && L.row !== "sagano")) currentY += 140;
        NEW_ROWS.forEach(([row, inner, after, flip]) => {
            const lines = BRANCH_LINES.filter(L => L.isNew && L.row === row);
            if (!lines.length) return;
            lines.forEach(L => {
                this.trackY[L.prefix + (flip ? "_Down" : "_Up")] = currentY;
                this.trackY[L.prefix + (flip ? "_Up" : "_Down")] = currentY + inner;
            });
            currentY += inner + after;
        });
        BRANCH_LINES.filter(L => L.isNew && L.row === "sagano").forEach(L => {
            this.trackY[L.prefix + "_Up"] = this.trackY["Sagano_Up"];
            this.trackY[L.prefix + "_Down"] = this.trackY["Sagano_Down"];
        });
        /* 貨物ターミナルの着発線。旅客向けの線路図では北方貨物線 (下) と湖西線のあいだに
           構内を描く (js/17-renderer.js の drawFreightTerminals)。
           ターミナルどうし・ほかの線区とは横位置が重ならない。 */
        TRACKS.forEach(trk => {
            if (trk.type === "freight_terminal") {
                const ft = FREIGHT_TERMINALS[trk.terminal];     // 百済タ・安治川口タは、その線区の段の下
                const L = ft && ft.line ? BRANCH_LINE_BY_KEY[ft.line] : null;
                this.trackY[trk.id] = L ? this.trackY[L.prefix + "_Down"] + 110 : this.trackY["Down_Hoppo"] + 70;
            }
            if (trk.type === "siding") this.trackY[trk.id] = (stationBranchLine(trk.siding) === "tozai") ? this.trackY["Tozai_Up"] : this.trackY["Up_In"];
            /* 新線の引上線・留置線 (SIDINGS の rows。阪和線の天王寺・和歌山など) は、その線区の段に置く (2026-12) */
            const sdr = trk.type === "siding" && SIDINGS[trk.siding] && SIDINGS[trk.siding].rows;
            if (sdr && this.trackY[sdr[0]] !== undefined && /^(Hanwa|Kanku|Hagoromo|Nara|Yamatoji|Loop)/.test(sdr[0])) this.trackY[trk.id] = this.trackY[sdr[0]];
        });
    }

    // 【修正】TrackManagerクラスの initBlocks() 内
    initBlocks() {
        const KOSEI_STATIONS = _shiftKeys({
            57: {name: "大津京", lanes: 2}, 58: {name: "唐崎", lanes: 1}, 
            60: {name: "比叡山坂本", lanes: 1}, 61: {name: "おごと温泉", lanes: 2}, 
            63: {name: "堅田", lanes: 2}, 64: {name: "小野", lanes: 1}, 65: {name: "和邇", lanes: 1}, 
            67: {name: "蓬莱", lanes: 1}, 68: {name: "志賀", lanes: 1}, 
            70: {name: "比良", lanes: 1}, 71: {name: "近江舞子", lanes: 2}, 72: {name: "北小松", lanes: 1},
            74: {name: "近江高島", lanes: 1}, 75: {name: "安曇川", lanes: 2}, 
            77: {name: "新旭", lanes: 1}, 78: {name: "近江今津", lanes: 2}, 79: {name: "近江中庄", lanes: 1}, 
            81: {name: "マキノ", lanes: 1}, 82: {name: "永原", lanes: 2}
        });

        // ★追加: 福知山線・東西線の駅定義
        const FUKUCHI_STATIONS = _shiftKeys({
            23: {name: "新三田", lanes: 2}, 24: {name: "三田", lanes: 1}, 
            25: {name: "道場", lanes: 2}, 26: {name: "武田尾", lanes: 1},
            27: {name: "西宮名塩", lanes: 1}, 28: {name: "生瀬", lanes: 1},
            29: {name: "宝塚", lanes: 2}, 30: {name: "中山寺", lanes: 1}, 
            31: {name: "川西池田", lanes: 2}, 32: {name: "北伊丹", lanes: 1}, 
            33: {name: "伊丹", lanes: 1}, 34: {name: "猪名寺", lanes: 1}, 
            35: {name: "塚口", lanes: 2}
        });
        /* JR東西線 (尼崎[36] 〜 京橋[44]) と、そこから直通する
           片町線(学研都市線) の 鴫野[45]・放出[46] まで。
           放出は2面4線で待避・折り返しができる。 */
        /* JR東西線 (尼崎 〜 京橋) と、そこから直通する学研都市線 (片町線) の
           鴫野 〜 木津。駅は js/03-stations.js の TOZAI_STATIONS_MAP から取る
           (レーン数は番線の定義から決まるので、ここでは既定値だけ)。 */
        /* 番線の書き起こしが無い駅のレーン数 (下の branchLanes の fallback)。表に無い線区・駅は1 */
        const BRANCH_FALLBACK_LANES = { kosei: KOSEI_STATIONS, fukuchi: FUKUCHI_STATIONS };

        /* 分岐線の駅のレーン数。
           ★番線の定義 (js/03-stations.js の stationBranchLanes) から取る。
             ここに別の表を持つと、番線の数と線路の数が食い違い、
             「線路の無い番線」と「番線の無い線路」が同時に生まれる。
             その食い違いのために、実際は島式1面2線の 大阪天満宮・大阪城北詰 に
             「上待」「下待」という実在しない番線が生えていた。
             fallback は書き起こしが無い駅のための保険。 */
        const branchLanes = (stName, trackId, fallback) => {
            if (typeof stationBranchLanes !== "function") return fallback;
            if (!STATION_PLATFORM_RULES[stName]) return fallback;
            const n = stationBranchLanes(stName);
            return (trackId.indexOf("Up") === 0 || trackId.indexOf("_Up") > 0) ? n.up : n.down;
        };

        TRACKS.forEach(trk => {
            if (trk.type === "freight_terminal" || trk.type === "siding") return;      // 貨物ターミナル・引上線は下でまとめて作る
            let trackBlocks = [];
            for (let i = 0; i < STATIONS.length; i++) {
                let stationX = 100 + (i * UNITS_PER_STATION) * BLOCK_WIDTH;
                let isHoppo = trk.id.includes("Hoppo");
                let validHoppo = (i >= W(36) && i <= W(44));
                /* 分岐線 (湖西線・JR宝塚線 …) の線路は、js/03-stations.js の BRANCH_LINES の
                   範囲 [lo, hi] の中だけに実体がある。範囲の外はプレースホルダにする。
                   ★内側線 (電車線) があるのは複々線の西明石〜草津だけ。
                   それより西・東は複線で、内側線という線路は存在しない。
                   以前は全線にわたって内側線のブロックを作っていたため、
                     ・配線略図に無い線路が線路図上に生まれる
                     ・何かの経路でそこに入った列車が、線路の無い場所を走る
                     ・駅の番線と線路の数が合わない (栗東・彦根など46駅)
                   という食い違いが出ていた。
                   湖西線などと同じく、範囲外はプレースホルダにする。 */
                const bLine = branchLineOfTrack(trk.id);
                const inBranch = (k) => k >= bLine.lo && k <= bLine.hi;
                /* 播州赤穂の位置 (インデックス0) は赤穂線だけ。本線の線路は上郡で終わる。 */
                let isMainRow = !bLine;
                let mainGap = isMainRow && !!STATIONS[i].branchOnly;
                let isInner = trk.id.includes("In") && !isHoppo;
                let validInner = (i >= STATION_MAP["西明石"] && i <= STATION_MAP["草津"]);

                // ★修正: 範囲外はプレースホルダ(-1000)にする判定を拡張
                if ((isHoppo && !validHoppo) || (bLine && !inBranch(i)) || (isInner && !validInner) || mainGap) {
                    trackBlocks.push({ index: trackBlocks.length, trackId: trk.id, isStation: false, x: -1000, y: this.trackY[trk.id], lanes: [null] });
                    if (i < STATIONS.length - 1) {
                        for (let k = 1; k <= BLOCKS_PER_STATION_GAP; k++) {
                            trackBlocks.push({ index: trackBlocks.length, trackId: trk.id, isStation: false, x: -1000, y: this.trackY[trk.id], lanes: [null] });
                        }
                    }
                    continue;
                }

                let stName = STATIONS[i].name;
                let laneCount = 1;
                let specialStation = false;

                // (前回のY座標の動的決定は削除し、元に戻します)
                let blockY = this.trackY[trk.id];

                if (isHoppo) {
                    if (i === W(39)) { stName = "宮原操"; laneCount = 2; specialStation = true; } 
                    else if (i === W(41)) { stName = "吹田貨"; laneCount = 4; specialStation = true; } 
                    else { stName = ""; laneCount = 1; }
                } else if (bLine) {
                    if (bLine.ends[i]) {
                        // 本線と共用の駅 (山科・尼崎・相生・京都など)。レーン数は登録表のとおり
                        stName = bLine.ends[i].name; laneCount = bLine.ends[i].lanes; specialStation = true;
                    } else if (bLine.stations[i]) {
                        stName = bLine.stations[i];
                        /* 新しい線区で、別の線区・本線の番線の定義を持つ駅 (京橋・鴫野・放出・木津・天王寺 …) は、
                           その定義を借りると別の線区の番線が生えるので、配線図を取り込むまで1線にしておく */
                        const ownRule = !bLine.isNew || stationBranchLine(stName) === bLine.key;
                        laneCount = ownRule ? branchLanes(stName, trk.id, BRANCH_FALLBACK_LANES[bLine.key] && BRANCH_FALLBACK_LANES[bLine.key][i]
                                                          ? BRANCH_FALLBACK_LANES[bLine.key][i].lanes : 1) : 1;
                        specialStation = true;
                    } else {
                        stName = bLine.pass; laneCount = 1; specialStation = true;
                    }
                } else {
                    /* 本線のレーン数。
                       ★数え方は js/03-stations.js の stationMainLaneCount() に
                         まとめてある。以前はここに if の連なりで書いていて、
                         番線の縦位置 (stationLaneBaseYs) と食い違っていた駅が
                         86駅中 23駅あった。食い違うと、線路の描かれていない
                         高さに列車が出て、別の番線の札や列車と重なる。 */
                    laneCount = (stationTrackLanes(stName)[trk.id]) || 1;
                }

                // ★修正: 追加した路線の除外条件を反映しつつ blockY を適用
                if (stName === "向日町操" && !isHoppo && !bLine) {
                    // レーン数は js/03-stations.js の1か所から取る (線路図と揃える)
                    trackBlocks.push({ index: trackBlocks.length, trackId: trk.id, stationIdx: i, isStation: true, x: stationX, y: blockY, lanes: new Array(laneCount).fill(null), hoppoStationName: "向日町操" });
                } else {
                    trackBlocks.push({ index: trackBlocks.length, trackId: trk.id, stationIdx: i, isStation: true, x: stationX, y: blockY, lanes: new Array(laneCount).fill(null), hoppoStationName: specialStation ? stName : null });
                }

                if (i < STATIONS.length - 1) {
                    /* ★線区の端の駅から先は線路が無い。
                       以前は端の駅 (放出・近江塩津・草津の内側線・北方貨物線の端) の
                       先にも、次の駅までのブロックを本物の線路として作っていた。
                       その先に駅は無いので、何かの拍子にそこへ入った列車は
                       行き止まりで動けなくなり、後続を止めてしまう。
                       実際に、放出行きの列車が放出を過ぎて四条畷方へ進み、
                       JR東西線を詰まらせていた (放出の電留線は四条畷方にあるが、
                       出入区は放出駅の番線から直接行うので、線路図の上では
                       ここに線路は要らない)。
                       端の駅から先はプレースホルダにして、線区の端として扱う
                       (js/12-train-move.js の endOfLineStop)。 */
                    const nextValid = !((isHoppo && !(i + 1 >= W(36) && i + 1 <= W(44))) ||
                                        (bLine && !inBranch(i + 1)) ||
                                        (isInner && !(i + 1 >= STATION_MAP["西明石"] && i + 1 <= STATION_MAP["草津"])) ||
                                        (isMainRow && STATIONS[i + 1] && STATIONS[i + 1].branchOnly));
                    // ★修正: 斜め補間を行わず、純粋に一定のY座標（尼崎だけ本線）でブロックを生成する
                    for (let k = 1; k <= BLOCKS_PER_STATION_GAP; k++) {
                        trackBlocks.push(nextValid
                            ? { index: trackBlocks.length, trackId: trk.id, isStation: false, x: stationX + (k * BLOCK_WIDTH), y: blockY, lanes: [null] }
                            : { index: trackBlocks.length, trackId: trk.id, isStation: false, x: -1000, y: blockY, lanes: [null], stub: true });
                    }
                }
            }
            this.blocks[trk.id] = trackBlocks;
        });

        this.initFreightTerminalBlocks();

        /* ★尼崎駅のレーン(番線)共有化処理。
           本数は番線の定義から取る (js/03-stations.js)。
           実物は島式4面8線＋北側の通過線(9番)で、
             上り側 9,8,7,6,5 の5線 / 下り側 4,3,2,1 の4線
           ここを 4/4 の決め打ちにしていたため、9番の通過線が無く、
           7番 (宝塚線・東西線の上り) も持てていなかった。 */
        const amaLanes = (typeof stationTrackLanes === "function")
            ? stationTrackLanes("尼崎") : null;
        const amaUpN = amaLanes ? ((amaLanes.Up_Out || 0) + (amaLanes.Up_In || 0)) : 4;
        const amaDownN = amaLanes ? ((amaLanes.Down_In || 0) + (amaLanes.Down_Out || 0)) : 4;
        let amaUpLanes = new Array(Math.max(1, amaUpN)).fill(null);
        let amaDownLanes = new Array(Math.max(1, amaDownN)).fill(null);

        ["Up_Out", "Up_In", "Fukuchi_Up", "Tozai_Up"].forEach(tid => {
            if (this.blocks[tid]) {
                let amaB = this.blocks[tid].find(b => b.stationIdx === STATION_MAP["尼崎"]);
                if (amaB) amaB.lanes = amaUpLanes;
            }
        });

        ["Down_Out", "Down_In", "Fukuchi_Down", "Tozai_Down"].forEach(tid => {
            if (this.blocks[tid]) {
                let amaB = this.blocks[tid].find(b => b.stationIdx === STATION_MAP["尼崎"]);
                if (amaB) amaB.lanes = amaDownLanes;
            }
        });

        this.shareStationLanes();
        this.shareMainStationLanes();
        this.shareSingleTrackLanes();
    }

    /**
     * 貨物ターミナル (js/03-stations.js の FREIGHT_TERMINALS) の着発線。
     *
     * ほかの線路と同じ長さのブロックの並びを作り、着発線の位置 (pos) だけを
     * 本物のブロック (レーン = 着発線の本数) にする。残りは線路の無いプレースホルダ。
     * 列車は本線の同じ位置のブロックから横に入り、発車するときは本線の次のブロックへ出る
     * (js/34-freight-terminals.js)。着発線のブロックの x は本線の同じ位置のブロックと同じなので、
     * 転線先を x で探す move() の処理がそのまま使える。
     */
    initFreightTerminalBlocks() {
        const len = (this.blocks["Up_Out"] || []).length;
        TRACKS.forEach(trk => {
            if (trk.type !== "freight_terminal") return;
            const key = trk.terminal;
            const ft = FREIGHT_TERMINALS[key];
            const y = this.trackY[trk.id];
            const arr = [];
            for (let i = 0; i < len; i++) {
                arr.push({ index: i, trackId: trk.id, isStation: false, x: -1000, y: y, lanes: [null] });
            }
            if (ft && ft.pos >= 0 && ft.pos < len) {
                const n = (trk.dir === 1) ? ft.lanes.up : ft.lanes.down;
                arr[ft.pos] = {
                    index: ft.pos, trackId: trk.id, isStation: false,
                    x: 100 + ft.pos * BLOCK_WIDTH, y: y,
                    lanes: new Array(n).fill(null),
                    hoppoStationName: key, freightTerminal: key
                };
            }
            this.blocks[trk.id] = arr;
        });
        // 駅の引上線 (js/03-stations.js の SIDINGS)。同じく1つのブロックだけが実体
        TRACKS.forEach(trk => {
            if (trk.type !== "siding") return;
            const sd = SIDINGS[trk.siding];
            const y = this.trackY[trk.id];
            const arr = [];
            for (let i = 0; i < len; i++) arr.push({ index: i, trackId: trk.id, isStation: false, x: -1000, y: y, lanes: [null] });
            if (sd && sd.pos >= 0 && sd.pos < len) {
                arr[sd.pos] = { index: sd.pos, trackId: trk.id, isStation: false, x: 100 + sd.pos * BLOCK_WIDTH, y: y,
                                lanes: new Array(sd.lanes).fill(null), siding: trk.siding };
            }
            this.blocks[trk.id] = arr;
        });
    }

    /**
     * 尼崎以外の「番線を共有する駅」(js/03-stations.js の STATION_SHARED_LANES) の
     * レーンを共有にする。
     *   side … 上り側の線路どうし・下り側の線路どうしで共有 (相生: 本線と赤穂線)
     *   all  … その駅にブロックを持つ線路すべてで共有 (単線の駅・線区の端の駅)
     * レーンの並びは stationLaneEntry() と同じ (上り外・上り内・下り内・下り外の順)。
     */
    shareStationLanes() {
        for (const st in STATION_SHARED_LANES) {
            if (st === "尼崎") continue;             // 尼崎は上で本線の本数から作っている
            const mode = STATION_SHARED_LANES[st];
            const map = stationLaneMap(st);
            const hits = [];
            TRACKS.forEach(trk => {
                /* 新しい線区の線路は、その線区の駅でなければ共有に入れない (大阪の環状線・木津の大和路線など)。
                   配線図を取り込むまでは別の番線として持つ (本線の大阪の番線に環状線の列車が入らないように) */
                const bl = branchLineOfTrack(trk.id);
                if (bl && bl.isNew && stationBranchLine(st) !== bl.key &&
                    !(MERGED_TABLES[st] && MERGED_TABLES[st].lines.indexOf(bl.key) >= 0)) return;   // 1つの駅にした乗り換え駅は共有する
                const b = (this.blocks[trk.id] || []).find(x => x.x !== -1000 &&
                    (x.isStation || x.hoppoStationName) && platKey(blockStationName(x), trk.id) === st);
                if (b) hits.push({ trk: trk, b: b });
            });
            if (!hits.length) continue;
            if (mode === "all") {
                const n = map.Up_Out.length + map.Up_In.length + map.Down_In.length + map.Down_Out.length;
                const arr = new Array(Math.max(1, n)).fill(null);
                hits.forEach(h => { h.b.lanes = arr; });
            } else {
                const upN = map.Up_Out.length + map.Up_In.length;
                const dnN = map.Down_In.length + map.Down_Out.length;
                const up = new Array(Math.max(1, upN)).fill(null);
                const dn = new Array(Math.max(1, dnN)).fill(null);
                hits.forEach(h => { h.b.lanes = (h.trk.dir === 1) ? up : dn; });
            }
        }
    }

    /**
     * 本線の駅のレーンを使う線区 (js/03-stations.js の MERGED_STATIONS の mainKey。新大阪のおおさか東線・梅田貨物線)。
     * その線区の線路のその駅のブロックを、本線の mainKey の線路のブロックと同じレーンの配列にする (尼崎と同じ形)。
     */
    shareMainStationLanes() {
        for (const st in MERGED_STATIONS) {
            const m = MERGED_STATIONS[st];
            for (const key in m.lines) {
                const mk = m.lines[key].mainKey, L = BRANCH_LINE_BY_KEY[key];
                if (!mk || !L) continue;
                const host = (this.blocks[mk] || [])[m.idx * UNITS_PER_STATION];
                if (!host || host.x === -1000) continue;
                ["_Up", "_Down"].forEach(sfx => {
                    const b = (this.blocks[L.prefix + sfx] || [])[m.idx * UNITS_PER_STATION];
                    if (b && b.x !== -1000) b.lanes = host.lanes;
                });
            }
        }
    }

    /**
     * 単線区間 (js/03-stations.js の SINGLE_TRACK_UNITS) の中のブロックは、
     * 上下の線路でレーンを共有する。線路は1本しかないので、
     * 上り列車がいるブロックに下り列車は入れない。
     */
    shareSingleTrackLanes() {
        for (const u of SINGLE_TRACK_UNITS) {
            const up = this.blocks[u.up], dn = this.blocks[u.down];
            if (!up || !dn) continue;
            const r = singleUnitBlockRange(u);
            for (let i = r[0]; i <= r[1]; i++) {
                if (!up[i] || !dn[i] || up[i].x === -1000 || dn[i].x === -1000) continue;
                // 駅のブロックは shareStationLanes で共有済み (単線の駅は "all")
                if (up[i].lanes !== dn[i].lanes) dn[i].lanes = up[i].lanes;
            }
        }
    }

    /** 徐行を置く。until はゲーム内時刻(秒)。 */
    addSpeedRestriction(trackId, start, end, factor, reason, until) {
        this.speedRestrictions.push({
            trackId: trackId, start: Math.min(start, end), end: Math.max(start, end),
            factor: factor, reason: reason || "徐行", until: until
        });
    }

    /** 期限切れの徐行を片付ける。毎Tick呼ぶ。 */
    pruneSpeedRestrictions(now) {
        for (let i = this.speedRestrictions.length - 1; i >= 0; i--) {
            if (this.speedRestrictions[i].until <= now) this.speedRestrictions.splice(i, 1);
        }
    }

    /** そのブロックの所要時間の倍率 (徐行がなければ 1.0) */
    speedFactor(trackId, idx) {
        let f = 1.0;
        for (const r of this.speedRestrictions) {
            if (r.trackId === trackId && idx >= r.start && idx <= r.end) {
                if (r.factor > f) f = r.factor;
            }
        }
        return f;
    }

    /** そのブロックにかかっている徐行の理由 (画面表示用) */
    speedReason(trackId, idx) {
        for (const r of this.speedRestrictions) {
            if (r.trackId === trackId && idx >= r.start && idx <= r.end) return r.reason;
        }
        return "";
    }

    /**
     * そのブロックに列車を進めてはいけないか (運転見合わせ・段階開通の抑止)。
     *   train … 渡すと、段階開通の区間で「確認列車」の許可を持つ列車は通す
     */
    /** そのブロックにかかっている終電後の線路閉鎖 (無ければ null。js/38b-night-work.js) */
    workClosureAt(trackId, idx) {
        if (!this.workClosures) return null;
        for (const c of this.workClosures) if (c.trackId === trackId && idx >= c.start && idx <= c.end) return c;
        return null;
    }

    isSuspended(trackId, idx, train) {
        for(let m of this.manualSuspensions) if(m.trackId===trackId && idx>=m.start && idx<=m.end) return true;
        /* 終電後の線路閉鎖 (js/38b-night-work.js)。事業用の列車 (workPermit) だけは入れる */
        if (this.workClosures && !(train && train.workPermit)) {
            for (const c of this.workClosures) if (c.trackId === trackId && idx >= c.start && idx <= c.end) return true;
        }
        for (const r of this.recoveryHolds) {
            if (r.trackId !== trackId || idx < r.start || idx > r.end) continue;
            if (train && r.grant && r.grant === train.id) continue;
            return true;
        }
        const secs = this.suspendedSections[trackId];
        if (secs) for (let s of secs) if (idx >= s.start && idx <= s.end) return true;
        return false;
    }
}
