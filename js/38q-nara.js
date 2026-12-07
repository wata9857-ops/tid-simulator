/* 奈良線 (京都〜木津) と、みやこ路快速など奈良まで直通する列車の運転 (2026-12)。

   ■ 資料
     配線 … docs/data/nara-haisen.md (スクリーンショット (948)・(949) の配線略図の書き起こし)
     時刻 … docs/data/nara-tt.md (京都駅・奈良駅 奈良線 平日 2026年10月3日改正)
     調査 … docs/research/nara-line.md (番線の使い方・停車駅・単線区間・折り返し。出典つき)
   ■ 線路と駅 (js/03-stations.js の NARA_STATIONS_MAP。段は おおさか東線と同じ "higashi")
     Nara_Up (画面の右へ・dir 1) が上り (京都方面)、Nara_Down が下り (木津・奈良方面)。
     京都 [94] は奈良線だけの頭端式ホーム 8・9・10番 (番線の札は「京都 奈良線」。本線の京都[64] とはつながない)。
     木津 [76] は学研都市線・大和路線・奈良線の1つの駅 (js/03-stations.js の MERGED_STATIONS["木津"]。1 学研・2 京都/加茂方面・3 奈良線から奈良方面・4 加茂から奈良方面)。
       奈良線は大和路線の段にあり、木津で大和路線と一本の線路になる。
     単線 … 城陽〜山城多賀 (行き違いは 長池・山城青谷) と 玉水〜木津 (行き違いは 棚倉・上狛)。
     宇治 … 島式2面4線。京都方に片渡り。1・3番が待避線、2・4番が本線。京都から来た宇治止まりは 1番で折り返す。
     城陽 … 相対式2面2線と木津方の引上線。折り返しは 2番に着く → 引上線 → 1番から出る。
   ■ 運転
     京都発 (下り) は京都駅の時刻表 (NARA_KYOTO_TT) の時刻・種別・行先どおりの枠で、
     奈良発 (上り・京都行き) は奈良駅の時刻表 (NARA_NARA_TT) の枠で出す。
     終点に着いた列車は、次の空いた枠を受け持って折り返す (受け持てない列車は京都電留・奈良支所へ)。
     城陽・宇治行きは、着いた駅で折り返して京都行きの普通になる。
     みやこ路快速・区間快速は木津から関西本線 (大和路線の段) を通って奈良まで走る (js/03-stations.js の LINE_JUNCTIONS)。
   ■ 編成は奈良支所の 221系・205系 (編成の担当が作る)。まだ無いときは列車を出さない
     (検査 tools/check_nara.js だけは __NARA_BORROW_STOCK で京都支所の 221系を借りて走らせる)。 */

const NARA_KYOTO_KEY = "京都 奈良線";
const NARA_ON = !!(typeof BRANCH_LINE_BY_KEY !== "undefined" && BRANCH_LINE_BY_KEY.nara);
const NARA_KYOTO_IDX = NARA_ON ? lineStationIdx("nara", "京都") : -1;     // 94
const NARA_KIZU_IDX = NARA_ON ? lineStationIdx("nara", "木津") : -1;      // 76
const NARA_NARA_IDX = NARA_ON && BRANCH_LINE_BY_KEY.yamatoji ? lineStationIdx("yamatoji", "奈良") : -1;   // 74

function isNaraTrack(trackId) { return /^Nara_/.test(trackId || ""); }

/* ------------------------------------------------------------------ 番線 (配線略図 (948)・(949) と docs/research/nara-line.md)

   ys(上り線の高さ, 下り線の高さ) … 番線の縦位置 (labels と同じ並び)。上り線 (Nara_Up) が画面の上。
   図に番線番号は書かれていないので、番号は調査 (Wikipedia の各駅の記事) による。分からない駅は 1=上り・2=下り のまま。 */
const NARA_PLATFORMS = {
    /* 番号はどの駅も Wikipedia の各駅ののりば表 (2026-12-08 に確かめた)。1番 = 上り (京都方面)・2番 = 下り。黄檗だけ逆。
       面・線の数は配線略図 (948)・(949) (docs/data/nara-haisen.md)。相対式の駅も Super-TID・線路図では
       2線のあいだに1本のホームの帯で描く (共通の描き方。ホームの形は README の奈良線の節) */
    "東福寺":   { labels: ["1", "2"] },                     // 相対式2面2線。分岐器の無い停留所
    "稲荷":     { labels: ["1", "2"] },                     // 相対式2面2線
    "JR藤森":   { labels: ["1", "2"] },                     // 相対式2面2線
    "桃山":     { labels: ["1", "2"] },                     // 2面2線 (2017〜2019年に3番線を撤去)。図の細い線の側線は本線につながるか読めない
    "六地蔵":   { labels: ["1", "2"] },                     // 島式1面2線 (高架)
    "木幡":     { labels: ["1", "2"] },                     // 相対式2面2線
    "黄檗":     { labels: ["2", "1"] },                     // 相対式2面2線。1番が下り (宇治・木津方面)。ふつうと逆
    /* 宇治 … 島式2面4線。図の上から 線1 (上りの待避線 1番)・線2 (上り本線 2番) | 線3 (下りの待避線 3番)・線4 (下り本線 4番)。
       並びは [上り本線 2, 上りの待避線 1, 下りの待避線 3, 下り本線 4] (レーン番号は着発線の選び方に合わせた)。
       島式ホームは 1・2番 と 3・4番 */
    "宇治":     { labels: ["2", "1", "3", "4"], ys: (u, d) => [u + 15, u - 15, d - 15, d + 15] },
    "JR小倉":   { labels: ["1", "2"] },                     // 相対式2面2線。分岐器の無い停留所
    "新田":     { labels: ["1", "2"] },                     // 相対式2面2線。図の細い線の側線は本線につながるか読めない
    "城陽":     { labels: ["1", "2"] },                     // 相対式2面2線。木津方に引上線 (SIDINGS。2番の線が木津方へ伸びて行き止まり)
    "長池":     { labels: ["1", "2"] },                     // 相対式2面2線。単線の行き違い駅
    "山城青谷": { labels: ["1", "2"] },                     // 相対式2面2線。単線の行き違い駅
    "山城多賀": { labels: ["1", "2"] },                     // 相対式2面2線。京都方で単線にまとまる (2020-12 から方向別)
    "玉水":     { labels: ["1", "2"] },                     // 相対式2面2線。木津方で単線にまとまる
    "棚倉":     { labels: ["1", "2"] },                     // 相対式2面2線。単線の行き違い駅 (実物は2番が上下の一線スルー)
    "上狛":     { labels: ["1", "2"] },                     // 相対式2面2線。単線の行き違い駅 (実物は1番が上下の一線スルー)
    /* 京都 … 奈良線用の頭端式 2面3線 8・9・10番 (Wikipedia 京都駅「南側に奈良線用の頭端式ホーム2面3線 (このうち1線のみ大阪方面に延びている)」)。
       配線略図 (949) では 10番の片面ホーム・8番と9番の島式ホーム・その2つを行き止まりの端でつなぐホームの3つの長方形に、線は3本。
       8番だけ京都貨物方へ伸びて東海道本線につながる (この線路図では本線の京都とはつながない)。
       並びは上 (下り線の側) から 8・9・10 にして (レーンは上り線の側から 10・9・8)、8・9番を島式、10番を片面に描く。
       どの番線も東福寺方の上下線につながる */
    /* ★利用者の指摘 (2026-12): 京都の奈良線は 4線3ホーム (配線略図 (949) でも線は4本)。番号の資料が無い4本目は
         「留置」(ホームの無い留置線。夜の留置・折り返し待ちに使う) として足す */
    [NARA_KYOTO_KEY]: { labels: ["10", "9", "8", "留置"], ys: (u, d) => [u, u + (d - u) / 3, u + (d - u) * 2 / 3, d],
                        platform: [true, true, true, false] }
};

if (NARA_ON) {
    for (const n in NARA_PLATFORMS) {
        const p = NARA_PLATFORMS[n];
        STATION_PLATFORM_RULES[n] = { labels: p.labels.slice(), lanes: p.platform ? p.platform.slice() : p.labels.map(() => true) };
        // 読み込みの途中で引かれていたら捨てる (番線の表は起動のときに作り直す)
        [_branchLaneCache, _stationSlotShape, _stationLaneMapCache, _stationLaneTrackCache].forEach(c => { delete c[n]; });
    }
    const prevBaseYs = stationLaneBaseYs;
    stationLaneBaseYs = function (stationName, upOutY, upInY, downInY, downOutY) {
        const p = NARA_PLATFORMS[stationName];
        if (!p) return prevBaseYs(stationName, upOutY, upInY, downInY, downOutY);
        return p.ys ? p.ys(upOutY, downOutY) : [upOutY, downOutY];
    };
    /* 京都は頭端式で上下で番線を共有する */
    STATION_SHARED_LANES[NARA_KYOTO_KEY] = "all";
    STATION_REVERSE_SINGLE_LINE[NARA_KYOTO_KEY] = "奈良線の頭端式ホーム (2面3線の 8〜10番)。着いた番線のまま向きを変えて東福寺方へ出る (配線略図 (949)・Wikipedia 京都駅)";
    /* 番線の使い分け。京都 … 決まった使い分けは無い (調査: 未確定)。快速を 10番から、普通を 9・8番から入れる (割り切り)。
       宇治 … 快速は本線 (2・4番)、普通は待避線 (1・3番) に入って快速と接続する */
    STATION_PLATFORM_USE[NARA_KYOTO_KEY] = {
        "快速": { normal: ["10", "9", "8"] },
        "普通": { normal: ["9", "8", "10"] },
        "回送": { normal: ["留置", "8", "9", "10"] },
        "臨時": { normal: ["8", "9", "10"] }
    };
    STATION_PLATFORM_USE["宇治"] = {
        "快速": { normal: ["2", "4", "1", "3"] },
        "普通": { normal: ["1", "3", "2", "4"] },
        "回送": { normal: ["2", "4", "1", "3"] }
    };
    /* 宇治の京都方の片渡り (配線略図 (948): 線2 (上り本線) の木津方 → 線4 (下り本線) の京都方の向き)。
       京都から来た下りは、この片渡りで 1・2番 (上り側) に入れる (Wikipedia「1番は京都方面からの到着もでき」)。
       下りのホーム (3・4番) で向きを変えて京都方へ出る向きには渡れない (片渡りの向きが逆)。
       だから京都から来た宇治止まりは 1・2番に着いて、そのまま京都行きになる (当駅始発の京都行きは1番)。
       木津方には上下の渡り線が無いので、木津方から来た列車は宇治で折り返せない */
    STATION_REVERSE_BY_CROSSOVER["宇治"] = [["Nara_Up", "Nara_Down"]];
    STATION_ARRIVAL_CROSSOVER["宇治"] = { up: false, down: true };
    STATION_CROSSOVER_THROAT["宇治"] = { up: "", down: "a" };

    /* 単線区間 (区間の両端は行き違いのできる駅) */
    [["城陽", "長池"], ["長池", "山城青谷"], ["山城青谷", "山城多賀"],
     ["玉水", "棚倉"], ["棚倉", "上狛"], ["上狛", "木津"]].forEach(([a, b]) => {
        SINGLE_TRACK_UNITS.push({ id: "奈良線 " + a + "〜" + b, up: "Nara_Up", down: "Nara_Down", lo: a, hi: b });
    });

    /* 城陽の木津方の引上線。2番 (下り) に着いた城陽止まりが入り、1番 (上り) へ戻って京都方へ出る */
    SIDINGS["城陽"] = { id: "Joyo", name: "引上線 (木津方)", pos: lineStationIdx("nara", "城陽") * UNITS_PER_STATION - 1, side: "R",
                        from: ["Nara_Down"], labels: ["1", "2"], lanes: 1, mustUse: true, rows: ["Nara_Up", "Nara_Down"],
                        ref: "スクリーンショット (948)" };
    TRACKS.push({ id: "Sid_Joyo", label: "城陽 引上線", dir: 0, type: "siding", siding: "城陽" });
    STATION_REVERSE_BY_DRAWUP["城陽"] = "木津方の引上線。2番に着いた城陽止まりが引上線で向きを変え、1番から京都方へ出る (配線略図 (948)・Wikipedia 城陽駅)";

    /* 木津の側線 (配線略図 (948) の細い線)。1番の線 (線4) の平城山方から2本出て、どちらも行き止まり
       (1本はホームの下に沿って加茂方へ、1本は平城山方へ)。名前は図に無いので「側線」と呼ぶ。
       1番で折り返す学研都市線の列車が、待ちの長いとき (js/35-sidings.js の SIDING_MIN_LAYOVER 以上) に入って 1番を空ける。
       戻るときは単線区間 (祝園〜木津) に列車が居なければ (spawnConflict)。
       ★図の右上 (2番・3番の線の平城山方) の細い線は、本線との接続部が短い横棒で描かれていて、つながっているか読めないので作らない */
    if (BRANCH_LINE_BY_KEY.yamatoji) {
        SIDINGS["木津"] = { id: "Kizu", name: "側線 (平城山方)", pos: lineStationIdx("nara", "木津") * UNITS_PER_STATION - 1, side: "R",
                            from: ["Tozai_Up", "Tozai_Down"], labels: ["1"], lanes: 2, rows: ["Yamatoji_Up", "Yamatoji_Down"],
                            ref: "スクリーンショット (948)" };
        TRACKS.push({ id: "Sid_Kizu", label: "木津 側線", dir: 0, type: "siding", siding: "木津" });
    }

    /* 京都 (奈良線) は本線の京都と同じ名前の別の駅 (1つの駅にしない)。奈良線の線路ではその番線の表 (「京都 奈良線」) を使う */
    const prevForeign = newLineForeignStation;
    newLineForeignStation = function (stName, trackId) {
        if (stName === "京都" && isNaraTrack(trackId)) return false;
        return prevForeign(stName, trackId);
    };

    TT_SERVICE_END.nara = 24.0;   // 京都 23:46 の奈良行きが最終
}

/* 線路の作り直し: 城陽の引上線の高さ・京都 (奈良線) のホームの共有 */
if (NARA_ON) {
    const prevLayout = TrackManager.prototype.initLayout;
    TrackManager.prototype.initLayout = function () {
        prevLayout.call(this);
        if (this.trackY["Nara_Up"] !== undefined) this.trackY["Sid_Joyo"] = this.trackY["Nara_Up"];
        if (this.trackY["Yamatoji_Up"] !== undefined && SIDINGS["木津"]) this.trackY["Sid_Kizu"] = this.trackY["Yamatoji_Up"];
    };
    /* 京都 (奈良線) のホームを上下で共有のレーンにする (本線と同じ名前の別の駅なので、骨組みの共有に入らない) */
    const prevShare = TrackManager.prototype.shareStationLanes;
    TrackManager.prototype.shareStationLanes = function () {
        prevShare.call(this);
        const U = UNITS_PER_STATION;
        const share = (idx, tracks, key) => {
            const arr = new Array(STATION_PLATFORM_RULES[key].labels.length).fill(null);
            tracks.forEach(tid => {
                const b = this.blocks[tid] && this.blocks[tid][idx * U];
                if (b && b.x !== -1000) b.lanes = arr;
            });
        };
        share(NARA_KYOTO_IDX, ["Nara_Up", "Nara_Down"], NARA_KYOTO_KEY);
    };
}

/* ------------------------------------------------------------------ 時刻表 (docs/data/nara-tt.md の書き起こし)

   書式: 分 + 種別 + 行先。種別 … 無印 普通 / み Dみやこ路快速 / D D区間快速 / 区 区間快速 / H H快速
   行先 … 奈 奈良 / 城 城陽 / 宇 宇治 / 京 京都 / 西 西明石 / 三 新三田 */
const NARA_KYOTO_TT = {
    5:  "33奈 51奈",
    6:  "11奈 22城 35城 48奈",
    7:  "5宇 15奈 29奈 40宇 51D奈 55奈",
    8:  "2奈 13奈 26城 35宇 44D奈 55城",
    9:  "10奈 22奈 34み奈 45城 56奈",
    10: "4み奈 15城 27奈 34み奈 45城 57奈",
    11: "4み奈 15城 27奈 34み奈 45城 57奈",
    12: "4み奈 15城 27奈 34み奈 45城 57奈",
    13: "4み奈 15城 27奈 34み奈 45城 57奈",
    14: "4み奈 15城 27奈 34み奈 45城 57奈",
    15: "4み奈 15城 27奈 34み奈 45城 57奈",
    16: "4み奈 15城 27奈 34み奈 44城 57奈",
    17: "3み奈 11城 26奈 33み奈 41城 56奈",
    18: "3み奈 11城 26奈 33み奈 41城 56奈",
    19: "3み奈 11城 23城 33D奈 40奈 53城",
    20: "5D奈 9奈 24城 35D奈 41奈 56宇",
    21: "5D奈 13奈 28宇 36D奈 48城",
    22: "2D奈 12奈 32宇 43D奈 56奈",
    23: "19奈 46奈"
};
const NARA_NARA_TT = {
    4:  "48京",
    5:  "22京 39区西 46京 50H三",
    6:  "5京 19京 29D京 45D京 54D京",
    7:  "1京 13み京 16京 26み京 32D京 45京",
    8:  "5京 25京 39京 57D京",
    9:  "26京 37み京 53京",
    10: "7み京 24京 37み京 54京",
    11: "7み京 24京 37み京 50京",
    12: "7み京 24京 37み京 50京",
    13: "7み京 24京 37み京 50京",
    14: "7み京 24京 37み京 50京",
    15: "7み京 24京 37み京 54京",
    16: "7み京 24京 37み京 54京",
    17: "7み京 20京 37み京 50京",
    18: "10京 19京 37み京 50京",
    19: "10京 18D京 50京",
    20: "20D京 50京",
    21: "20D京 50京",
    22: "14京 42京",
    23: "10京"
};
const NARA_TT_DEST = { "奈": "奈良", "城": "城陽", "宇": "宇治", "京": "京都", "西": "西明石", "三": "新三田" };
const NARA_KINDS = { "": "普通", "み": "みやこ路快速", "D": "区間快速", "区": "区間快速", "H": "快速" };
/** 時刻表を [{ h, m, kind, type, dest }] にする。奈良発の西明石・新三田行き (学研都市線・大和路線の列車) は奈良線を走らないので入れない */
function naraParseTT(tt) {
    const out = [];
    Object.keys(tt).map(Number).sort((a, b) => a - b).forEach(h => {
        tt[h].split(/\s+/).forEach(tok => {
            const m = /^(\d+)(み|D|区|H)?(.)$/.exec(tok);
            if (!m) return;
            const dest = NARA_TT_DEST[m[3]];
            if (dest === "西明石" || dest === "新三田") return;
            const kind = NARA_KINDS[m[2] || ""];
            out.push({ h: h, m: Number(m[1]), kind: kind, type: kind === "普通" ? "普通" : "快速", dest: dest });
        });
    });
    return out;
}
const NARA_TIMETABLE = { "京都": naraParseTT(NARA_KYOTO_TT), "奈良": naraParseTT(NARA_NARA_TT) };

/* ------------------------------------------------------------------ 停車駅 (docs/research/nara-line.md の 3。2026-03 から)

   みやこ路快速 … 京都・東福寺・稲荷・六地蔵・宇治・JR小倉・新田・城陽・玉水・木津・奈良 (平城山は通過)
   区間快速     … 京都・東福寺・稲荷・六地蔵・宇治、宇治から先は奈良まで各駅 (平城山にも停まる)
   普通         … 各駅 */
const NARA_MIYAKOJI_STOPS = ["京都", "東福寺", "稲荷", "六地蔵", "宇治", "JR小倉", "新田", "城陽", "玉水", "木津", "奈良"];
const NARA_SECTION_SKIP = ["JR藤森", "桃山", "木幡", "黄檗"];
/** 奈良線の列車 (奈良線の線路・奈良線の列車として木津〜奈良を走るもの) の、その駅に停まるか。決まらなければ null */
function naraStops(t, name) {
    const onNara = isNaraTrack(t.trackId);
    if (!onNara && !(t.naraKind && /^Yamatoji_/.test(t.trackId || ""))) return null;
    if (["貨物", "回送", "臨時"].indexOf(t.type) >= 0) return false;
    if (/通過$/.test(name)) return false;
    if (t.type === "特急") return ["京都", "宇治", "奈良"].indexOf(name) >= 0;     // 臨時特急「いにしへ」
    if (t.type !== "快速") return true;
    if (t.naraKind === "みやこ路快速") return NARA_MIYAKOJI_STOPS.indexOf(name) >= 0;
    // 区間快速 (種別が快速で種類の印が無いものも区間快速として扱う)
    return NARA_SECTION_SKIP.indexOf(name) < 0;
}
if (NARA_ON) {
    const prevStop = Train.prototype.shouldStop;
    Train.prototype.shouldStop = function (st) {
        const r = st && st.name ? naraStops(this, st.name) : null;
        return r === null ? prevStop.call(this, st) : r;
    };
}

/* ------------------------------------------------------------------ 種別の呼び方・列車番号

   みやこ路快速・区間快速は全列車にうれしートが付く (時刻表の「Dみ快」「D区」)。
   列車番号は資料に無いので割り切りで決めた (下り奇数・上り偶数):
     普通 (奈良発着) 6xxM / 普通 (城陽・宇治発着) 5xxM / みやこ路快速 7xxM / 区間快速 8xxM */
if (NARA_ON) {
    const prevName = trainServiceName;
    trainServiceName = function (t) {
        if (t && t.type === "快速" && t.naraKind) return "D" + t.naraKind;
        return prevName(t);
    };
}
function naraNoKey(kind, dir, startName, dest) {
    const short = [startName, dest].some(n => n === "城陽" || n === "宇治");
    const base = kind === "みやこ路快速" ? 700 : kind === "区間快速" ? 800 : (short ? 500 : 600);
    return { base: base, odd: dir === -1 ? 1 : 0, key: base + ":" + (dir === -1 ? 1 : 0) };
}
/** 出したが使わなかった番号のぶん、順番を戻す */
function naraUnseq(sp, kind, dir, startName, dest) {
    const k = naraNoKey(kind, dir, startName, dest).key;
    if (sp.naraNoSeq && sp.naraNoSeq[k]) sp.naraNoSeq[k]--;
}
/** 列車番号を出す (その日に使った番号・走っている番号は避ける) */
function naraTrainNo(sp, kind, dir, startName, dest) {
    const day = Math.floor(((sp.game.currentTime || 0) - 4 * 3600) / 86400);
    if (sp.naraNoDay !== day) { sp.naraNoDay = day; sp.naraNoUsed = new Set(); sp.naraNoSeq = {}; }
    const { base, odd, key } = naraNoKey(kind, dir, startName, dest);
    let n = sp.naraNoSeq[key] || 0;
    for (let k = 0; k < 50; k++, n++) {
        const no = (base + ((n % 50) * 2) + odd) + "M";
        if (sp.naraNoUsed.has(no) || sp.activeTrainNos.has(no)) continue;
        sp.naraNoSeq[key] = n + 1;
        sp.naraNoUsed.add(no);
        return no;
    }
    return sp.generateTrainNumber("普通", dir, startName, "Up_Out", dest);
}
if (NARA_ON) {
    /* 奈良線の線路の上で付け直す列車番号 (運転整理など、ほかの処理が呼ぶとき) も奈良線の番号にする
       (js/38d-train-numbers.js は行先の「奈良」を学研都市線とみなす) */
    const prevGen = Spawner.prototype.generateTrainNumber;
    Spawner.prototype.generateTrainNumber = function (type, dir, startName, trackId, dest) {
        if (isNaraTrack(trackId) && (type === "普通" || type === "快速"))
            return naraTrainNo(this, type === "快速" ? "区間快速" : "普通", dir, startName, dest);
        return prevGen.call(this, type, dir, startName, trackId, dest);
    };
}

/* ------------------------------------------------------------------ 行先 (枠を通らないとき。運転整理など)

   京都方へ向く列車は京都、木津方へ向く列車は奈良 (京都発の普通は時刻表の比率で城陽・宇治も) */
const NARA_PLACES_ALL = NARA_ON ? Object.values(NARA_STATIONS_MAP).concat(["平城山", "奈良"]) : [];
function naraContext(startName, trackId) { return isNaraTrack(trackId); }
function naraPos(name) {
    if (name === "奈良") return NARA_NARA_IDX;
    if (name === "平城山") return NARA_NARA_IDX + 1;
    return lineStationIdx("nara", name);
}
if (NARA_ON) {
    const prevDest = Spawner.prototype.getDestination;
    Spawner.prototype.getDestination = function (type, dir, startName, trackId) {
        if (!naraContext(startName, trackId)) return prevDest.call(this, type, dir, startName, trackId);
        if (dir === 1) return "京都";
        if (type !== "普通" || startName !== "京都") return "奈良";
        return this.weightedRandom([{ d: "奈良", w: 67 }, { d: "城陽", w: 28 }, { d: "宇治", w: 6 }]);
    };
    const prevSan = Spawner.prototype.sanitizeDestination;
    Spawner.prototype.sanitizeDestination = function (dest, dir, startName, type, trackId) {
        if (!naraContext(startName, trackId)) return prevSan.call(this, dest, dir, startName, type, trackId);
        const a = naraPos(startName), b = naraPos(dest);
        if (a !== undefined && b !== undefined && (b - a) * dir > 0) return dest;
        return this.fallbackTerminal(dir, startName, trackId);
    };
    const prevFb = Spawner.prototype.fallbackTerminal;
    Spawner.prototype.fallbackTerminal = function (dir, startName, trackId) {
        if (!naraContext(startName, trackId)) return prevFb.call(this, dir, startName, trackId);
        return dir === 1 ? "京都" : "奈良";
    };
    /* 奈良線の駅・京都・木津・奈良どうしの向き (奈良[74]〜木津[76]〜京都[94] は線路図の上で一直線) */
    const prevDir = routeDirection;
    routeDirection = function (a, b) {
        const la = routeLineOf(a), lb = routeLineOf(b);
        if (la === "nara" || lb === "nara") {
            const ok = (n, l) => l === "nara" || n === "京都" || n === "木津" || n === "奈良" || n === "平城山";
            if (ok(a, la) && ok(b, lb) && a !== b) {
                const pa = naraPos(a), pb = naraPos(b);
                if (pa !== undefined && pb !== undefined && pa !== pb) return pb > pa ? 1 : -1;
            }
        }
        return prevDir(a, b);
    };
}

/* ------------------------------------------------------------------ 編成

   奈良支所の 221系・205系 (編成の担当が js/02-fleet-data.js・js/06-fleet.js に足す)。
   みやこ路快速は 221系 6両、区間快速は 221系、普通は 221系・205系 (運用の条件は編成の担当の SERVICE_RULES)。 */
/** 奈良支所の編成が在庫にあるか (group "NARA" か、所属に「奈良」が入る編成) */
function naraFleetReady(g) {
    if (g.__naraFleetReady === undefined) g.__naraFleetReady = !!(g.fleet && g.fleet.all.some(v => v.group === "NARA" || /奈良/.test(v.base || "")));
    return g.__naraFleetReady;
}
/** 奈良支所の留置場 (DEPOTS のキー)。編成の担当が「平城山」にまとめる (それまでは「奈良」) */
function naraDepotName() {
    return (typeof DEPOTS !== "undefined" && DEPOTS["平城山"]) ? "平城山" : "奈良";
}
/** 列車に入れる編成を取る。from … "京都" (京都電留) / "奈良" (奈良支所) */
function naraTakeStock(g, from, type, trackId, dest, name) {
    if (naraFleetReady(g)) {
        if (from === "奈良") from = naraDepotName();
        let vs = g.fleet.assign(from, type, trackId, dest, name, { noBorrow: true });
        if (!vs || !vs.length) vs = g.fleet.assign(from, type, trackId, dest, name, null);
        return (vs && vs.length) ? vs : null;
    }
    // 奈良支所がまだ無い (編成の担当の作業待ち)。検査のときだけ京都支所の編成を借りる
    if (!globalThis.__NARA_BORROW_STOCK) return null;
    const vs = g.fleet.assign("京都", "普通", "Up_Out", "京都", name, { noBorrow: true });
    return (vs && vs.length) ? vs : null;
}
function naraReleaseStock(g, at, vehicles) {
    if (!vehicles || !vehicles.length) return;
    g.fleet.release(naraFleetReady(g) ? (at === "奈良" ? naraDepotName() : at) : "京都", vehicles);
}
/** その編成でその枠を走れるか (編成の担当の運用の条件。奈良支所がまだ無いときは見ない) */
function naraCanServe(g, vehicles, from, s) {
    if (!naraFleetReady(g)) return true;
    const tid = from === "京都" ? "Nara_Down" : "Yamatoji_Up";
    return g.fleet.canServe(vehicles, from, s.type, tid, s.dest, null);
}

/* ------------------------------------------------------------------ 発車の枠 (京都・奈良)

   1日ぶんの枠を日ごとに作る。枠 = { at (秒), from, kind, type, dest, train, done, nextTry } */
const NARA_TERMINALS = {
    "京都": { trackId: "Nara_Down", dir: -1, idx: () => NARA_KYOTO_IDX },
    "奈良": { trackId: "Yamatoji_Up", dir: 1, idx: () => NARA_NARA_IDX }
};
Spawner.prototype.naraSlotsOf = function (from, day) {
    this.naraSlotDays = this.naraSlotDays || {};
    const key = from + ":" + day;
    if (this.naraSlotDays[key]) return this.naraSlotDays[key];
    for (const k in this.naraSlotDays) if (Number(k.split(":")[1]) < day - 1) delete this.naraSlotDays[k];
    const list = NARA_TIMETABLE[from].map(e => ({
        at: day * 86400 + e.h * 3600 + e.m * 60, from: from, kind: e.kind, type: e.type, dest: e.dest,
        train: null, done: false, nextTry: 0
    }));
    return (this.naraSlotDays[key] = list);
};
function naraSlotHolder(s) {
    const t = s.train;
    return (t && t.state !== "finished" && t.naraSlot === s) ? t : null;
}
/** その駅で、その列車が受け持てる次の空いた枠 (minLead 秒後〜maxLead 秒後) */
Spawner.prototype.naraNextSlot = function (from, t, minLead, maxLead) {
    const now = this.game.currentTime;
    const day = Math.floor(now / 86400);
    for (const d of [day, day + 1]) {
        for (const s of this.naraSlotsOf(from, d)) {
            if (s.done || naraSlotHolder(s) || s.at - now < minLead) continue;
            if (maxLead !== undefined && s.at - now > maxLead) return null;
            if (t && t.vehicles && t.vehicles.length && !naraCanServe(this.game, t.vehicles, from, s)) continue;
            return s;
        }
    }
    return null;
};
/** その駅 (京都・奈良) の発車のホームのブロック */
function naraTermBlock(g, from) {
    const T = NARA_TERMINALS[from];
    const b = (g.trackMgr.blocks[T.trackId] || [])[T.idx() * UNITS_PER_STATION];
    return (b && b.x !== -1000) ? b : null;
}
/** いまその駅 (京都・奈良) のホームに居るか */
function naraAt(t, from) {
    const T = NARA_TERMINALS[from];
    if (!t || t.currBlockIndex !== T.idx() * UNITS_PER_STATION) return false;
    if (from === "京都") return isNaraTrack(t.trackId);
    return /^Yamatoji_/.test(t.trackId || "");
}
/** 列車に枠の列車番号・種別・行先を付けて発車を待たせる (向きはもう枠の向き) */
function naraTakeSlot(t, s, no) {
    const g = t.game, sp = g.spawner;
    const T = NARA_TERMINALS[s.from];
    sp.activeTrainNos.delete(t.trainNo);
    t.type = s.type;
    t.naraKind = s.kind;
    t.naraTrain = true;
    t.dest = s.dest;
    t.trainNo = no || naraTrainNo(sp, s.kind, T.dir, s.from, s.dest);
    t.dutyName = t.trainNo;
    sp.activeTrainNos.add(t.trainNo);
    t.startName = s.from;
    t.nextAction = "turnback";
    t.naraSlot = s; s.train = t; s.taken = true;
    t.naraStable = false;
    t.serviceChange = null;
    t.state = "waiting_start";
    t.timer = Math.max(60, s.at - g.currentTime);
    t.hasDeparted = false; t.hasStoppedAtCurrent = false; t.isFinalStop = false; t.stuckTime = 0; t.delayTime = 0;
}
/** 京都の 9・10番で朝まで駅泊させる (枠の15分前に列車番号を付ける) */
const NARA_KYOTO_STABLE_MAX = 2;
const NARA_KYOTO_STABLE_LANES = ["9", "10"];
function naraStableAtKyoto(t, s, initial) {
    const g = t.game;
    const oldNo = t.trainNo;
    g.spawner.activeTrainNos.delete(t.trainNo);
    t.type = "留置"; t.trainNo = ""; t.dutyName = "";
    t.dest = s.dest; t.startName = "京都"; t.naraTrain = true;
    t.naraStable = true; t.naraSlot = s; s.train = t;
    t.serviceChange = null; t.nextAction = "turnback";
    t.state = "waiting_start"; t.timer = Math.max(60, s.at - g.currentTime);
    t.hasDeparted = false; t.hasStoppedAtCurrent = false; t.isFinalStop = false; t.stuckTime = 0; t.delayTime = 0;
    g.ops.stats.stabled = (g.ops.stats.stabled || 0) + 1;
    if (!initial) g.ui.updateBanner(`【夜間留置】${oldNo} は京都 (奈良線) で運用を終え、編成 ${t.vehicles.map(v => v.fullId).join("+")} は` +
                                    `${stabledPlatformLabel(t)}で朝まで留置します (翌朝 ${stabledClock((s.at / 3600) % 24)} 発に充当)。`, "banner-blue");
}
function naraKyotoStabled(g) {
    return g.trains.filter(o => o.state !== "finished" && o.naraStable && naraAt(o, "京都"));
}

/* 京都電留 (近鉄の南側。奈良線の留置線)。線路図には描かず、京都の奈良線ホームから出入りする扱いにする
   (調査: t-take の運用表の「京都電留南」。221系 6両 1本・205系 2本ほどが夜を明かし、日中も 205系が入る)。
   入っている編成は this.naraKyotoYard に持つ。 */
const NARA_KYOTO_YARD_MAX = 3;

/** 列車を線路から外す (入区・電留入り) */
function naraRetire(t) {
    const g = t.game;
    const b = (g.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
    if (b) freeOwnLane(b.lanes, t);
    g.spawner.activeTrainNos.delete(t.trainNo);
    t.state = "finished";
    t.naraSlot = null;
}

/* ------------------------------------------------------------------ 終点での折り返し

   京都 … 次の空いた枠 (40分以内) を受け持つ。夜 (次の枠が翌朝) は 9・10番で駅泊。どちらも無ければ京都電留へ入る
          (いっぱいなら奈良支所へ回送)
   奈良 … 次の空いた奈良発の枠 (40分以内) を受け持つ。無ければ奈良支所へ入る
   城陽・宇治 … 折り返して京都行きの普通になる (城陽は引上線、宇治は京都方の片渡り) */
/* 奈良は大和路線と共有の中線 (3・4番) で折り返すので、長く居座ると後の列車 (奈良線・大和路線) が平城山の手前で詰まる。
   奈良では20分より先の枠は受け持たず、奈良支所へ入る (2026-12 の点検) */
const NARA_TURN_LEAD = { min: 240, max: 40 * 60, naraMax: 20 * 60 };
if (NARA_ON) {
    const prevTurn = Train.prototype.executeTurnBack;
    Train.prototype.executeTurnBack = function () {
        const g = this.game, sp = g.spawner;
        const blk = (g.trackMgr.blocks[this.trackId] || [])[this.currBlockIndex];
        const st = blk ? blockStationName(blk) : "";
        const h = (g.currentTime / 3600) % 24;
        const mine = this.naraTrain || isNaraTrack(this.trackId);
        if (!mine || this.type === "特急" || this.workTrain) return prevTurn.call(this);

        /* ---- 京都 (奈良線ホーム) */
        if (st === "京都" && isNaraTrack(this.trackId)) {
            const s = (this.nextAction !== "depot" && this.type !== "回送") ? sp.naraNextSlot("京都", this, NARA_TURN_LEAD.min, NARA_TURN_LEAD.max) : null;
            if (s) {
                if (!g.ops.moveToOppositeTrack(this, "京都", -1)) { this.timer = 30; return; }
                naraTakeSlot(this, s);
                return;
            }
            const night = (h >= 22.5 || h < 4.5);
            const lb = platformLabelOf("京都", this.trackId, blk.lanes.indexOf(this));
            const ms = night ? sp.naraNextSlot("京都", this, NARA_TURN_LEAD.min) : null;
            if (ms && naraKyotoStabled(g).length < NARA_KYOTO_STABLE_MAX && NARA_KYOTO_STABLE_LANES.indexOf(lb) >= 0) {
                if (!g.ops.moveToOppositeTrack(this, "京都", -1)) { this.timer = 30; return; }
                naraStableAtKyoto(this, ms, false);
                return;
            }
            sp.naraKyotoYard = sp.naraKyotoYard || [];
            if (sp.naraKyotoYard.length < NARA_KYOTO_YARD_MAX) {
                const old = this.trainNo;
                sp.naraKyotoYard.push(this.vehicles);
                g.ui.updateBanner(`【奈良線】${old} は京都で運用を終え、京都電留へ入ります (${this.vehicles.map(v => v.fullId).join("+")})。`, "banner-blue");
                this.vehicles = [];
                naraRetire(this);
                sp.naraStats.yardIn++;
                return;
            }
            // 京都電留もいっぱい … 奈良支所へ回送
            if (!g.ops.moveToOppositeTrack(this, "京都", -1)) { this.timer = 30; return; }
            sp.activeTrainNos.delete(this.trainNo);
            const old = this.trainNo;
            const dep = naraDepotName();
            this.type = "回送"; this.dest = dep; this.nextAction = "depot"; this.naraKind = null; this.naraTrain = true;
            this.trainNo = sp.generateTrainNumber("回送", -1, "京都", this.trackId, dep);
            this.dutyName = this.trainNo;
            sp.activeTrainNos.add(this.trainNo);
            this.startName = "京都";
            this.state = "waiting_start"; this.timer = 300;
            this.hasDeparted = false; this.hasStoppedAtCurrent = false; this.isFinalStop = false; this.stuckTime = 0;
            g.ui.updateBanner(`【奈良線】${old} は京都で運用を終え、${this.trainNo} として奈良支所へ回送します。`, "banner-blue");
            return;
        }

        /* ---- 奈良 (大和路線の段の奈良。ホームの配線は大和路線の担当) */
        if (st === "奈良" && /^Yamatoji_Down$/.test(this.trackId)) {
            const s = (this.nextAction !== "depot" && this.type !== "回送") ? sp.naraNextSlot("奈良", this, NARA_TURN_LEAD.min, NARA_TURN_LEAD.naraMax) : null;
            if (s) {
                if (!naraTurnAtNara(this)) { this.timer = 30; return; }
                naraTakeSlot(this, s);
                return;
            }
            // 奈良支所へ入る (奈良支所の留置場ができていればそこへ。まだ無ければ線路図の外へ出る扱い)
            const dep = naraDepotName();
            if (dep === "奈良" && typeof DEPOTS !== "undefined" && DEPOTS["奈良"]) { this.enterDepot("奈良"); sp.naraStats.naraIn++; return; }
            /* 奈良支所が平城山にあるとき … 奈良で向きを変えて平城山へ回送する */
            if (dep !== "奈良" && DEPOTS[dep]) {
                if (!naraTurnAtNara(this)) { this.timer = 30; return; }
                sp.activeTrainNos.delete(this.trainNo);
                const old = this.trainNo;
                this.type = "回送"; this.dest = dep; this.nextAction = "depot"; this.naraKind = null;
                this.trainNo = sp.generateTrainNumber("回送", 1, "奈良", this.trackId, dep);
                this.dutyName = this.trainNo;
                sp.activeTrainNos.add(this.trainNo);
                this.startName = "奈良";
                this.state = "waiting_start"; this.timer = 240;
                this.hasDeparted = false; this.hasStoppedAtCurrent = false; this.isFinalStop = false; this.stuckTime = 0;
                sp.naraStats.naraIn++;
                g.ui.updateBanner(`【奈良線】${old} は奈良で運用を終え、${this.trainNo} として奈良支所 (${dep}) へ回送します。`, "banner-blue");
                return;
            }
            const old = this.trainNo;
            naraReleaseStock(g, "奈良", this.vehicles);
            this.vehicles = [];
            naraRetire(this);
            sp.naraStats.naraIn++;
            g.ui.updateBanner(`【奈良線】${old} は奈良で運用を終え、奈良支所へ入ります。`, "banner-blue");
            return;
        }

        /* ---- 城陽・宇治 (京都から来た当駅止まり) … 京都行きの普通になって折り返す */
        if ((st === "城陽" || st === "宇治") && isNaraTrack(this.trackId) && this.dest === st && this.type !== "回送" && this.nextAction !== "depot") {
            /* 宇治は京都方の片渡りで 1番 (上りの線) に着いていることがある (着いたときに反対側へ入った)。そのときは向きだけ変える */
            if (this.trackId === "Nara_Up" || this.dir === 1) { this.dir = 1; this.turnbackTrack = null; }
            else if (!g.ops.moveToOppositeTrack(this, st, 1)) { this.timer = 30; return; }
            sp.activeTrainNos.delete(this.trainNo);
            this.type = "普通"; this.naraKind = "普通"; this.naraTrain = true;
            this.dest = "京都"; this.startName = st; this.nextAction = "turnback";
            this.trainNo = naraTrainNo(sp, "普通", 1, st, "京都");
            this.dutyName = this.trainNo;
            sp.activeTrainNos.add(this.trainNo);
            this.state = "waiting_start";
            this.timer = st === "城陽" ? 600 : 420;
            this.hasDeparted = false; this.hasStoppedAtCurrent = false; this.isFinalStop = false; this.stuckTime = 0;
            sp.naraStats.shortTurn[st] = (sp.naraStats.shortTurn[st] || 0) + 1;
            return;
        }
        return prevTurn.call(this);
    };
}
/** 奈良で向きを変える (奈良の 3・4番は上下で共有の中線。js/38p-yamatoji.js・STATION_ROUTES["奈良"]) */
function naraTurnAtNara(t) {
    return t.game.ops.moveToOppositeTrack(t, "奈良", 1);
}

/* 京都 (奈良線) から京都駅の本線側の留置線へは入れない。入区の代わりに折り返しの処理へ回す */
if (NARA_ON) {
    const prevEnter = Train.prototype.enterDepot;
    Train.prototype.enterDepot = function (stName) {
        if (isNaraTrack(this.trackId) && stName === "京都") {
            this.nextAction = "depot";
            this.state = "turning_back";
            return;
        }
        return prevEnter.call(this, stName);
    };
}

/* ------------------------------------------------------------------ 列車の生成 (枠の見張り) */
Spawner.prototype.naraSlotStep = function (ct) {
    const g = this.game;
    const day = Math.floor(ct / 86400);
    for (const from of ["京都", "奈良"]) {
        const T = NARA_TERMINALS[from];
        const tb = naraTermBlock(g, from);
        if (!tb) continue;
        for (const d of [day - 1, day]) {
            const key = from + ":" + d;
            const list = (this.naraSlotDays && this.naraSlotDays[key]) ? this.naraSlotDays[key] : (d === day ? this.naraSlotsOf(from, d) : null);
            if (!list) continue;
            for (const s of list) {
                if (s.done) continue;
                const t = naraSlotHolder(s);
                if (t) {
                    if (t.trackId === T.trackId && t.currBlockIndex !== tb.index && t.hasDeparted) {
                        s.done = true; s.departedAt = ct; s.trainNo = t.trainNo; t.naraSlot = null;
                        continue;
                    }
                    if (t.naraStable && ct >= s.at - 900) naraTakeSlot(t, s);
                    // 奈良支所から出区してホームに着いた列車は、ここで枠の時刻を待たせる
                    else if (!s.taken && !t.naraStable && naraAt(t, s.from) && t.state === "waiting_start" && !t.depotOutConfig) naraTakeSlot(t, s, t.trainNo);
                    continue;
                }
                if (ct > s.at + 1800) { s.done = true; s.missed = true; this.naraStats.missed++; continue; }
                if (ct < s.nextTry || ct < s.at - 300) continue;
                this.naraSpawnSlot(s, ct);
            }
        }
    }
};
/** 受け持つ列車の居ない枠の列車を出す (京都は京都電留から、奈良は奈良支所から) */
Spawner.prototype.naraSpawnSlot = function (s, ct) {
    const g = this.game, T = NARA_TERMINALS[s.from];
    s.nextTry = ct + 60;
    const tb = naraTermBlock(g, s.from);
    if (!tb || tb.lanes.indexOf(null) < 0) return false;
    const name = naraTrainNo(this, s.kind, T.dir, s.from, s.dest);
    let vs = null, fromYard = false;
    if (s.from === "京都" && this.naraKyotoYard && this.naraKyotoYard.length) {
        const k = this.naraKyotoYard.findIndex(v => naraCanServe(g, v, "京都", s));
        if (k >= 0) { vs = this.naraKyotoYard.splice(k, 1)[0]; fromYard = true; }
    }
    if (!vs) vs = naraTakeStock(g, s.from === "京都" ? "京都" : "奈良", s.type, T.trackId, s.dest, name);
    if (!vs) { this.naraStats.noStock++; this.naraNoUsed.delete(name); naraUnseq(this, s.kind, T.dir, s.from, s.dest); return false; }
    const n0 = g.trains.length;
    /* 京都 (奈良線) から出す列車は、京都駅の本線側の留置線 (DEPOTS["京都"]) を通さない。
       奈良は奈良支所 (DEPOTS["奈良"]) から出区する (出区してから枠の時刻を待つ) */
    const save = DEPOTS["京都"];
    if (s.from === "京都") delete DEPOTS["京都"];
    let ok;
    try {
        ok = g.addTrain({ type: s.type, dir: T.dir, trackId: T.trackId, dest: s.dest, startName: s.from, name: name,
                          nextAction: "turnback", vehicles: vs });
    } finally { if (save) DEPOTS["京都"] = save; }
    const t = ok === false ? null : g.trains.slice(n0).find(o => o.trainNo === name && o.state !== "finished");
    if (!t) {
        if (fromYard) this.naraKyotoYard.push(vs); else naraReleaseStock(g, s.from, vs);
        this.naraNoUsed.delete(name); naraUnseq(this, s.kind, T.dir, s.from, s.dest);
        return false;
    }
    if (naraAt(t, s.from)) naraTakeSlot(t, s, name);
    else { t.naraTrain = true; t.naraKind = s.kind; t.naraSlot = s; s.train = t; }     // 出区を待つ (出区してから枠の時刻まで待つ)
    this.naraStats.spawned[s.from]++;
    if (fromYard) this.naraStats.yardOut++;
    return true;
};
/** 起動の朝 (1日目の 4時): 京都の 9・10番に夜を明かした編成を置き、京都電留にも編成を置く */
Spawner.prototype.naraPlaceInitial = function (ct) {
    const g = this.game;
    const h = (ct / 3600) % 24;
    if (h < 3.5 || h >= 4.5 || globalThis.__NO_STATION_STABLING || globalThis.__NO_DAY1_STABLING) return;
    const kb = naraTermBlock(g, "京都");
    if (!kb) return;
    const slots = this.naraSlotsOf("京都", Math.floor(ct / 86400)).filter(s => !s.done && !naraSlotHolder(s));
    let k = 0;
    for (const lb of NARA_KYOTO_STABLE_LANES) {
        const s = slots[k];
        const lane = stationLaneIndexOf("京都", "Nara_Down", lb);
        if (!s || lane < 0 || kb.lanes[lane]) continue;
        const vs = naraTakeStock(g, "京都", s.type, "Nara_Down", s.dest, "");
        if (!vs) break;
        const t = new Train({ type: "回送", dir: -1, trackId: "__day1__", startName: "京都", dest: s.dest, name: "留置" }, g);
        t.vehicles = vs;
        t.trackId = "Nara_Down"; t.currBlockIndex = kb.index; t.lane = lane; kb.lanes[lane] = t;
        g.spawner.activeTrainNos.delete(t.trainNo);
        g.trains.push(t);
        naraStableAtKyoto(t, s, true);
        k++;
    }
    this.naraKyotoYard = this.naraKyotoYard || [];
    while (this.naraKyotoYard.length < 2) {
        const vs = naraTakeStock(g, "京都", "普通", "Nara_Down", "奈良", "");
        if (!vs) break;
        this.naraKyotoYard.push(vs);
    }
};
/** 発車の時刻を待つ列車 (枠を受け持って京都・奈良に居る列車) は、前が空いていれば出す (嵯峨野線と同じ) */
if (NARA_ON) {
    const prevHold = Train.prototype.checkHold;
    Train.prototype.checkHold = function (isStarting) {
        if (isStarting && this.naraSlot && (naraAt(this, "京都") || naraAt(this, "奈良"))) return prevHold.call(this, false);
        return prevHold.call(this, isStarting);
    };
    const prevUpd = Spawner.prototype.update;
    Spawner.prototype.update = function (currentTime) {
        const r = prevUpd.call(this, currentTime);
        try { this.checkNaraSpawns(currentTime); } catch (e) { console.error("奈良線の生成: " + e + " " + (e.stack || "")); }
        return r;
    };
}
Spawner.prototype.checkNaraSpawns = function (ct) {
    this.naraStats = this.naraStats || { spawned: { "京都": 0, "奈良": 0 }, missed: 0, noStock: 0, yardIn: 0, yardOut: 0,
                                         naraIn: 0, naraFlip: 0, shortTurn: {} };
    this.naraNoUsed = this.naraNoUsed || new Set();
    if (!naraFleetReady(this.game) && !globalThis.__NARA_BORROW_STOCK) return;   // 編成がまだ無い
    if (!this.naraDay1) { this.naraDay1 = true; this.naraPlaceInitial(ct); }
    if (ct < (this.naraNextStep || 0)) return;
    this.naraNextStep = ct + 10;
    this.naraSlotStep(ct);
};

/* 編成の運用範囲の見張り (js/27-operations.js の fixIllegalStock): 奈良支所がまだ無く、検査で京都支所の編成を借りているあいだは見ない */
if (NARA_ON) {
    const prevIllegal = OperationsManager.prototype.fixIllegalStock;
    OperationsManager.prototype.fixIllegalStock = function (train) {
        if (train && train.naraTrain && !naraFleetReady(this.game)) return false;
        return prevIllegal.call(this, train);
    };
}

/* 行先の見張り (js/27-operations.js の canReach): 駅泊・枠を待つ列車はそのまま */
if (NARA_ON) {
    const prevReach = OperationsManager.prototype.canReach;
    OperationsManager.prototype.canReach = function (train) {
        if (train && train.naraStable) return true;
        return prevReach.call(this, train);
    };
}
