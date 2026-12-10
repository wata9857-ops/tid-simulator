/* 大和路線 (関西本線 JR難波〜木津) と、大和路快速・区間快速 (大和路線⇔大阪環状線) の運転。

   ■ 線路と駅 (js/03-stations.js の YAMATOJI_STATIONS_MAP・Yamatoji_Up / Yamatoji_Down)
     Yamatoji_Up (画面の右・dir 1) が上り (王寺・奈良・木津方面)、Yamatoji_Down が下り (天王寺・JR難波方面)。
     番線・進路・渡り線は js/03-stations.js (STATION_PLATFORM_RULES の大和路線の表・STATION_ROUTES の王寺・奈良) と
     js/40-tid-theme.js (TID_JUNCTIONS)。乗り換え駅 (今宮・新今宮・天王寺・久宝寺・木津) の番線は共通の表 (MERGED_STATIONS)。
     加茂は線路図の外。加茂行きは木津で線路図の外へ出て、加茂で折り返した扱いで木津から下りとして戻る。

   ■ 運転の形 (docs/data/yamatoji-tt.md の4点。平日 2026年10月3日改正)
     時刻表の列車ごとに「始発駅を出る枠」を作り、枠の時刻に出す。
       上り … 天王寺 (王寺・奈良方面) の表
                普通・快速 → JR難波始発 (天王寺の時刻から JR難波〜天王寺の所要を引く)
                大和路快速・区間快速 → 天王寺の環状線ホーム始発。内回り (寺田町・京橋・大阪・福島・西九条) で一周し、
                                        新今宮で大和路線へ移る (天王寺の時刻から一周の所要を引く)。天王寺の内回りの線から
                                        そのまま大和路線へ入らないよう、京橋方に入るまで行先を西九条にしておく (yjLoopUpDest)
              奈良 (加茂方面) の表で、天王寺から来る列車に当たらないもの → 奈良始発の加茂行き
       下り … 奈良 (王寺・天王寺・大阪方面) の表 → 奈良始発 (時刻どおり)
                大和路快速・区間快速 (行先「大阪方面」) は新今宮から環状線外回りへ入り、西九条・大阪・京橋を回って
                天王寺 (環状線ホーム) まで。大阪から先は普通 (docs/research/yamatoji.md 2章の注)
              天王寺 (JR難波方面) の表で、奈良始発の列車に当たらないもの → 王寺始発 (快速は和歌山線から来る列車)
     着いた列車は、その駅を出る次の空いた枠を受け持って折り返す (JR難波・王寺・柏原・奈良)。
     天王寺の環状線ホームに着いた大和路快速・区間快速は、すぐ引上線へ入り (線路図では隠す)、
     次の環状線ホーム発の枠でまた出る (14番着 → 引上線 → 11番発)。
     加茂行きは木津で線路図の外へ出し、約25分後に奈良始発の枠 (快速系) を木津から受け持って戻る。
   ■ 割り切ったところ (README の大和路線の節)
     「快速 奈良・高田」のような分割する列車は前の行先だけ。★・※ (奈良から京都・奈良線へ) の普通は奈良止まり。
     直通快速 (F直) はおおさか東線の担当、らくラクやまと (683系) は編成が無いので出さない。 */

/* ------------------------------------------------------------------ 時刻表 (docs/data/yamatoji-tt.md のまま) */
const YJ_TT_TENNOJI_UP = {
    5:  "18奈 35奈 56※京",
    6:  "18★京 28王 45区快加 48京 57奈",
    7:  "5王 13王 19Q快加 25王 30Q快加 37王 43Q快奈 48王 53王 57Q快加",
    8:  "2王 7Q快奈 13王 18Q快奈 26王 30Q快奈 38王 43Q快加 48Q快王 54王 59Q快奈",
    9:  "4王 10王 14Q快加 19王 25王 30Q快奈 40王 45Q快加 55王",
    10: "0大快奈 10王 15Q大加 25王 30Q大奈 40王 45Q大加 55王",
    11: "0Q大奈 10王 15Q大奈 25王 30Q大奈 40王 45Q大加 55王",
    12: "0Q大奈 10王 15Q大奈 25王 30Q大奈 40王 45Q大加 55王",
    13: "0Q大奈 10王 15Q大奈 25王 30Q大奈 40王 45Q大加 55王",
    14: "0Q大奈 10王 15Q大奈 25王 30Q大奈 40王 45Q大加 55王",
    15: "0Q大奈 10王 15Q大加 25王 30Q大奈 40王 45Q大加 55王",
    16: "0Q大奈 10王 15Q大加 25王 30Q大加 40王 45Q大加 50柏 55王",
    17: "0Q大奈 4柏 7Q快奈 13王 20Q大加 27王 33区快奈 37柏 40Q快奈 45王 50区快加 57王",
    18: "3区快奈 7柏 10Q快奈 15王 20区快加・五 27王 33区快奈 37柏 41快奈・高 45王 50区快加 57王",
    19: "3区快奈・高 7柏 11Q快奈 15王 20区快加 27王 33区快奈・五 37柏 41Q快奈 45王 51区快加 57王",
    20: "5らや奈 7Q区奈 10王 15柏 18Q区加 26Q快奈 30王 35Q区奈 45王 50Q区加",
    21: "0王 5Q区奈 15王 20Q区加 30王 35Q区奈 45王 50Q快加",
    22: "0王 5Q区奈 15王 20Q快加 29王 35Q区奈 44王 50区快加・五",
    23: "0王 5Q快奈 20王 27Q快加 40奈",
    0:  "0奈 24王"
};
const YJ_TT_TENNOJI_NAMBA = {
    5:  "9難 37難 58難",
    6:  "12難 27難 33Q快難 42難 52難 57難",
    7:  "1Q快難 8難 15難 23快難 27難 35Q快難 40難 47快難 52難 54快難 59快難",
    8:  "4難 11快難 16難 20快難 23快難 28難 35難 40Q快難 45快難 50難 54Q快難 59難",
    9:  "14難 18難 29難 44難 59難",
    10: "14難 29難 44難 59難", 11: "14難 29難 44難 59難", 12: "14難 29難 44難 59難",
    13: "14難 29難 44難 59難", 14: "14難 29難 44難 59難", 15: "14難 29難 44難 59難",
    16: "14難 29難 32難 44難 52難",
    17: "7難 14Q快難 22難 29難 37難 44Q快難 52難 59難",
    18: "7難 14Q快難 22難 29難 37難 44Q快難 52難 59難",
    19: "7難 14Q快難 22難 29難 37難 47Q快難 52難 59難",
    20: "7難 14難 21Q快難 29難 38難 45Q快難 51難",
    21: "0難 14難 25Q快難 34難 45Q快難 54難",
    22: "5Q快難 15難 25Q快難 33難 47Q快難",
    23: "2難 27難",
    0:  "1難 17難"
};
const YJ_TT_NARA_DOWN = {
    4:  "50難",
    5:  "10難 24難 38難 48難 58Q快難",
    6:  "7難 12F直阪 24Q快難 30難 36Q区大 42F直阪 48Q区大 55Q快難 59区快大",
    7:  "5F直阪 8快難 13らや新 20快難 24区快大 30F直阪 36快難 48Q区大",
    8:  "0Q快難 15Q快難 31大快大 45Q大大",
    9:  "0Q大大 15Q大大 30Q大大 45Q大大",
    10: "0Q大大 15Q大大 30Q大大 45Q大大", 11: "0Q大大 15Q大大 30Q大大 45Q大大",
    12: "0Q大大 15Q大大 30Q大大 45Q大大", 13: "0Q大大 15Q大大 30Q大大 45Q大大",
    14: "0Q大大 15Q大大 30Q大大 45Q大大", 15: "0Q大大 15Q大大 30Q大大 45Q大大",
    16: "0Q大大 10Q区大 25Q区大 40Q区大 55Q区大",
    17: "10Q区大 25Q区大 40Q区大 55区快大",
    18: "3Q快難 10Q区大 25Q区大 33Q快難 40Q区大 55Q区大",
    19: "10Q快難 25区快大 40Q快難 55Q区大",
    20: "10Q快難 30区快大 50Q快難",
    21: "10Q快難 29Q快難 50Q快難",
    22: "10Q快難 40難",
    23: "9難 30難",
    0:  "0王"
};
const YJ_TT_NARA_KAMO = {
    5: "3加 43加", 6: "9加 37加", 7: "5加 28区快加 54Q快加", 8: "13Q快加 42Q快加", 9: "20Q快加 50Q快加",
    10: "20Q快加 50Q大加", 11: "20Q大加", 12: "20Q大加", 13: "20Q大加", 14: "20Q大加",
    15: "20Q大加 50Q大加", 16: "20Q大加 50Q大加", 17: "11Q大加 30Q大加", 18: "0Q大加 30区快加 58区快加",
    19: "30区快加", 20: "0区快加 30区快加", 21: "0Q区加 30Q区加", 22: "0Q区加 30Q快加", 23: "0Q快加 30区快加",
    0: "6Q快加"
};
const YJ_TT_DEST = { "難": "JR難波", "王": "王寺", "柏": "柏原", "奈": "奈良", "加": "加茂", "京": "奈良",
                     "高": "王寺", "五": "王寺", "大": "大阪方面", "阪": "大阪", "新": "新大阪" };
/* 種別記号 → 種類。local 普通 / rapid 快速 (JR難波発着) / section 区間快速 / yamatoji 大和路快速 /
   raku らくラクやまと / direct 直通快速 (おおさか東線の担当) */
const YJ_TT_KIND = { "": "local", "快": "rapid", "Q快": "rapid", "区快": "section", "Q区": "section",
                     "大快": "yamatoji", "Q大": "yamatoji", "らや": "raku", "F直": "direct" };
const YJ_KIND_NAME = { local: "普通", rapid: "快速", section: "区間快速", yamatoji: "大和路快速", raku: "らくラクやまと" };
/** 時刻表の文字列 → [{ t (その日の秒。0〜3時台は 24時以降), kind, dest, ureshi, note }] */
function yjParseTT(tt) {
    const out = [];
    Object.keys(tt).map(Number).forEach(h => {
        const hh = h < 4 ? h + 24 : h;
        tt[h].split(/\s+/).forEach(tok => {
            const m = /^(\d+)(らや|F直|大快|Q大|Q区|Q快|区快|快)?([※★])?(.+)$/.exec(tok);
            if (!m) return;
            const k = m[2] || "";
            const d = m[4].split("・");
            out.push({ t: hh * 3600 + Number(m[1]) * 60, kind: YJ_TT_KIND[k], dest: YJ_TT_DEST[d[0]] || "奈良",
                       split: d[1] ? YJ_TT_DEST[d[1]] : null, ureshi: k.charAt(0) === "Q", note: m[3] || null });
        });
    });
    return out.sort((a, b) => a.t - b.t);
}

/* ------------------------------------------------------------------ 所要時間 (秒)
   このシミュレーターで実際に走らせて測った値 (tools/check_yamatoji.js の「所要」)。始発の時刻を逆算するのに使う */
const YJ_RUN = {
    nambaToTennoji: { local: 9 * 60, rapid: 8 * 60 },          // JR難波 → 天王寺 (発車まで)
    loopUp: 46 * 60,                                            // 天王寺 (環状線ホーム) → 内回り一周 → 天王寺 (大和路線)
    tennojiToNara: { local: 52 * 60, rapid: 38 * 60, section: 38 * 60, yamatoji: 36 * 60 },
    naraToTennoji: { local: 52 * 60, rapid: 38 * 60, section: 38 * 60, yamatoji: 36 * 60 },
    ojiToTennoji: { local: 38 * 60, rapid: 20 * 60 },
    ojiToKashiwara: 10 * 60,
    kizuToNara: 7 * 60,
    kamoRound: 26 * 60                                          // 木津で外へ出てから木津へ戻るまで (加茂折り返し)
};

/* ------------------------------------------------------------------ 小さな道具 */
/** 天王寺の環状線ホームから内回り (寺田町・鶴橋・京橋方) へ出る線路。
    環状線を 大阪〜天王寺 で折りたたむ配置なら LoopE_Down、寺田町・福島で折りたたむ配置 (天王寺が西九条方の段の途中) なら LoopW_Up */
function yjLoopUpTrack() {
    return (typeof lineStationIdx === "function" && lineStationIdx("loop_e", "天王寺") !== undefined) ? "LoopE_Down" : "LoopW_Up";
}
function isYamatojiTrack(tid) { return /^Yamatoji_/.test(tid || ""); }
function yjBlockName(g, t) {
    const b = (g.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
    return b && isRealStationBlock(b) ? blockStationName(b) : null;
}
const YJ_BEYOND = ["加茂"];
/* ★線路図の外の行先 (加茂) を、大和路線へ入る直通 (環状線・おおさか東線 → Yamatoji_Up) の行先に足す (2026-12 利用者の指摘:
     環状線を一周した加茂行きが天王寺で大和路線へ移らず、環状線を回り続けていた。LINE_JUNCTIONS の dests に加茂が無かった) */
LINE_JUNCTIONS.forEach(j => {
    if (j.to === "Yamatoji_Up" && j.dests && j.dests.indexOf("奈良") >= 0)
        YJ_BEYOND.forEach(n => { if (j.dests.indexOf(n) < 0) j.dests = j.dests.concat([n]); });
});
/** 奈良支所の留置場 (DEPOTS のキー)。奈良支所を1つにまとめると「平城山」(佐保から入出区)、それまでは「奈良」 */
function yjDepot() { return (typeof DEPOTS !== "undefined" && DEPOTS["平城山"]) ? "平城山" : "奈良"; }
/** 列車番号 (普通・大和路快速は K、区間快速は Y。上り (奈良方面) が偶数) */
Spawner.prototype.yjTrainNo = function (kind, dir) {
    this.yjNoCounter = this.yjNoCounter || { local: 0, rapid: 0, section: 0, yamatoji: 0, kaiso: 0 };
    const base = { local: 1700, rapid: 3200, section: 2300, yamatoji: 2800, kaiso: 9600 }[kind] || 1700;
    const suf = kind === "section" ? "Y" : kind === "kaiso" ? "回" : "K";
    let cand = "", safe = 0;
    do {
        this.yjNoCounter[kind] = (this.yjNoCounter[kind] + 2) % 200;
        let n = base + this.yjNoCounter[kind];
        if (dir === 1 && n % 2) n++;
        if (dir === -1 && n % 2 === 0) n++;
        cand = kind === "kaiso" ? "回" + n + "K" : n + suf;
        safe++;
    } while (this.activeTrainNos.has(cand) && safe < 300);
    this.activeTrainNos.add(cand);
    return cand;
};

/* ------------------------------------------------------------------ 停車駅
   普通 … 全駅。快速 (JR難波発着) … JR難波・新今宮・天王寺・久宝寺・王寺から先の各駅 (今宮は通過)。
   区間快速 … 大和路線内は新今宮・天王寺・久宝寺・王寺から先の各駅、環状線内は各駅。
   大和路快速 … 大和路線内は天王寺・久宝寺・王寺から先の各駅、環状線内は野田・芦原橋・今宮を通過
   (大阪から天王寺までの外回りは普通)。回送は停まらない。 */
const YJ_RAPID_SKIP = ["今宮", "東部市場前", "平野", "加美", "八尾", "志紀", "柏原", "高井田", "河内堅上", "三郷"];
function yjShouldStop(t, name) {
    if (t.type === "回送") return false;
    const k = t.yjKind;
    if (k === "local" || t.type === "普通") return true;
    const onLoop = /^Loop/.test(t.trackId);
    if (onLoop) {
        if (k === "yamatoji") return ["野田", "芦原橋", "今宮"].indexOf(name) < 0;
        return true;
    }
    return YJ_RAPID_SKIP.indexOf(name) < 0;
}
(function () {
    const prev = Train.prototype.shouldStop;
    Train.prototype.shouldStop = function (st) {
        if (this.yjKind && st && st.name && (isYamatojiTrack(this.trackId) || /^Loop/.test(this.trackId))) {
            if (/通過$/.test(st.name)) return false;
            if (this.serviceChange && this.serviceChange.at === st.name) return true;
            return yjShouldStop(this, st.name);
        }
        return prev.call(this, st);
    };
})();

/* ------------------------------------------------------------------ 番線の使い分け (STATION_PLATFORM_USE)
   JR難波 … 1・2番 普通、3・4番 快速 / 久宝寺 … 普通 1・4番、快速 2・3番 (終日の緩急接続) /
   平野 … 普通は 1番 (下り副本線)・2番、快速は下り本線 (通過線) / 柏原 … 普通は 2番・4番、夕方は 3番 (待避) も /
   王寺 … 普通は 3番 (折り返し)、快速は 1番・2番 / 奈良 … 上りは 5番、下りは 2番 (折り返しは 3・4番。下の findFreeLane) */
Object.assign(STATION_PLATFORM_USE, {
    "JR難波": { "普通": { normal: ["1", "2", "3", "4"] }, "快速": { normal: ["3", "4", "2", "1"] }, "回送": { normal: ["1", "2", "3", "4"] } },
    "久宝寺": { "普通": { normal: ["1", "4", "2", "3"] }, "快速": { normal: ["2", "3", "1", "4"] } },
    "平野":   { "普通": { normal: ["1", "2", "3"], rush: ["1", "2", "3"], evening: ["1", "3", "2"] },
                "快速": { normal: ["下通", "2", "1", "3"] }, "回送": { normal: ["下通", "2", "1", "3"] } },
    "柏原":   { "普通": { normal: ["2", "4", "3"], evening: ["2", "3", "4"] },
                "快速": { normal: ["下通", "4", "2", "3"] }, "回送": { normal: ["下通", "4", "2", "3"] } },
    "王寺":   { "普通": { normal: ["3", "1", "2"] }, "快速": { normal: ["1", "2", "3"] }, "回送": { normal: ["3", "1", "2"] } },
    /* ★2026-12: 奈良の下り (木津方から来て王寺方へ出る列車。奈良支所からの出区も) は 2番・1番を先に使い、
         3・4番 (3方向に出られる中線) を折り返す列車に空けておく。以前は 2番の次が 4・3番で、奈良始発の発車待ちが
         3・4番をふさぎ、木津方から来た奈良止まり (奈良線など) が奈良の手前で 10分以上止まっていた */
    "奈良":   { "普通": { normal: ["5", "2", "1", "3", "4"] }, "快速": { normal: ["5", "2", "1", "4", "3"] } }
});
/* 奈良止まり・王寺止まり・柏原止まり (そこで折り返す列車) は、折り返して出られる番線に入れる
   (奈良は 3・4番、王寺は 3番、柏原は 3番)。奈良線・学研都市線から奈良へ来る列車も同じ */
/* 着いた駅で次の枠を待つ上限 (秒)。これより先の枠しか無ければ、王寺は電留線へ、奈良は奈良支所へ入り、
   JR難波・柏原は王寺へ回送する (着発線を長くふさがない) */
const YJ_TURN_WAIT = { "JR難波": 25 * 60, "王寺": 14 * 60, "奈良": 22 * 60, "柏原": 22 * 60 };
const YJ_TURN_LANES = { "奈良": ["4", "3"], "王寺": ["3", "2"], "柏原": ["3"] };

/* ------------------------------------------------------------------ 引上線・電留線 (2026-12 総点検。配線略図.net 関西本線 952・953・955)
   描くだけの印 (TID_JUNCTIONS の stubs) ではなく、列車が実際に入る線路 (js/03-stations.js の SIDINGS・Sid_<id>。js/35-sidings.js)。
   折り返しの待ちが長い列車・その駅で運用を終えて次の始発を待つ列車が入り、発車の 2分前にホームへ戻る。
     JR難波 … 1番・4番の奥の引上線 2本 (955)
     王寺   … 中線 2本 (1番と 2番のあいだ) と王寺派出所の電留線 (8〜14番・区1〜9)・上引・下引 (953)。
              線路図では 20本ぶんの1つの線として描く (派出所の構内図は無い)
     奈良   … 郡山方の上下本線のあいだの引上線 1本 (952)。3・4番 (中線) で折り返す列車が入る */
const YJ_SIDINGS = {
    "JR難波": { id: "JRNamba", name: "引上線 (1・4番の奥)", side: "R", off: -1, labels: ["1", "4"], lanes: 2, ref: "スクリーンショット (955)" },
    /* ★王寺派出所の電留線は留置場 (js/04-depots.js の DEPOTS["王寺"]。放出・敦賀と同じ枠) にした。ここは駅の中線 2本だけ
         (以前は中線と電留線をまとめて 20線の1つの線にしていて、表示が分かりにくく、夜も列車が入らなかった。利用者の指摘 2026-12) */
    "王寺":   { id: "Oji", name: "中線", side: "L", off: 1, labels: ["1", "2", "3"], lanes: 2, ref: "スクリーンショット (953)" },
    "奈良":   { id: "NaraPull", name: "引上線 (郡山方)", side: "R", off: -1, labels: ["3", "4"], lanes: 1, ref: "スクリーンショット (952)" }
};
for (const st in YJ_SIDINGS) {
    const d = YJ_SIDINGS[st], idx = lineStationIdx("yamatoji", st);
    if (idx === undefined || SIDINGS[st]) continue;
    SIDINGS[st] = { id: d.id, name: d.name, plate: d.plate, pos: idx * UNITS_PER_STATION + d.off, side: d.side,
                    from: ["Yamatoji_Up", "Yamatoji_Down"], labels: d.labels, lanes: d.lanes,
                    rows: ["Yamatoji_Up", "Yamatoji_Down"], ref: d.ref };
    TRACKS.push({ id: "Sid_" + d.id, label: st + " " + d.name, dir: 0, type: "siding", siding: st });
}
(function () {
    const prevLayout = TrackManager.prototype.initLayout;
    TrackManager.prototype.initLayout = function () {
        prevLayout.call(this);
        for (const st in YJ_SIDINGS) {
            if (this.trackY["Yamatoji_Up"] !== undefined) this.trackY["Sid_" + YJ_SIDINGS[st].id] = this.trackY["Yamatoji_Up"];
        }
    };
})();
/** 駅の引上線・電留線に空きがあるか */
function yjSidingFree(g, st) {
    const sd = SIDINGS[st];
    if (!sd || !YJ_SIDINGS[st]) return false;
    const b = (g.trackMgr.blocks[sidingTrackId(st)] || [])[sd.pos];
    return !!(b && b.lanes.some(x => x === null));
}
/* 引上線・電留線で待てる長さ (秒)。これより先の枠しか無ければ、これまでどおり (JR難波は王寺へ回送・王寺は線路図の外の電留線) */
/* 王寺は中線で 50分まで待つ。それより先の枠しか無ければ王寺派出所の電留線 (留置場) へ入り、枠の時刻に出区する */
const YJ_SIDING_WAIT = { "JR難波": 90 * 60, "王寺": 50 * 60, "奈良": 40 * 60 };
(function () {
    const prev = Train.prototype.findFreeLane;
    Train.prototype.findFreeLane = function (block, toTrack) {
        const st = block && isRealStationBlock(block) ? blockStationName(block) : null;
        const tid = toTrack || this.trackId;
        if (st && YJ_TURN_LANES[st] && isYamatojiTrack(tid) && this.dest === st &&
            !(st === "柏原" && this.dir !== 1)) {
            for (const lb of YJ_TURN_LANES[st]) {
                const l = stationLaneIndexOf(st, tid, lb);
                if (l >= 0 && l < block.lanes.length && block.lanes[l] === null) return l;
            }
            /* ★2026-12: 奈良の 3・4番がふさがっているときは、郡山方から来た奈良止まりは 5番 (上り本線) に入る
                 (5番は郡山方からの入線と木津方への発車だけができる。折り返さずに佐保 (奈良支所) へ入る。executeTurnBack)。
                 以前は 5番が空いていても 3・4番が空くまで奈良の手前で待ち、後ろの列車が郡山方で詰まっていた */
            if (st === "奈良" && tid === "Yamatoji_Up") {
                const l = stationLaneIndexOf(st, tid, "5");
                if (l >= 0 && l < block.lanes.length && block.lanes[l] === null) return l;
            }
            return -1;
        }
        return prev.call(this, block, toTrack);
    };
})();

/* ------------------------------------------------------------------ 発車の枠 (1日ぶん)
   枠 = { at (秒), origin, dir, kind, dest, ureshi, train, done, missed } */
Spawner.prototype.yjSlotsOf = function (day) {
    this.yjSlotDays = this.yjSlotDays || {};
    if (this.yjSlotDays[day]) return this.yjSlotDays[day];
    for (const k in this.yjSlotDays) if (Number(k) < day - 1) delete this.yjSlotDays[k];
    const base = day * 86400, R = YJ_RUN;
    const out = [];
    const mk = (o) => { o.at += base; o.train = null; o.done = false; o.nextTry = 0; out.push(o); return o; };
    const up = yjParseTT(YJ_TT_TENNOJI_UP), namba = yjParseTT(YJ_TT_TENNOJI_NAMBA);
    const naraDn = yjParseTT(YJ_TT_NARA_DOWN), kamo = yjParseTT(YJ_TT_NARA_KAMO);
    // ---- 上り
    up.forEach(e => {
        if (e.kind === "raku" || e.kind === "direct") return;
        const loop = (e.kind === "section" || e.kind === "yamatoji");
        const at = loop ? e.t - R.loopUp : e.t - R.nambaToTennoji[e.kind];
        // 天王寺の環状線ホームから内回り (寺田町・京橋方) へ出る線路
        mk({ at: at, origin: loop ? "天王寺" : "JR難波", dir: 1, kind: e.kind, dest: e.dest, ureshi: e.ureshi,
             ref: e.t, refName: "天王寺", track: loop ? yjLoopUpTrack() : "Yamatoji_Up" });
    });
    // 奈良始発の加茂行き (天王寺からの加茂行きに当たらないもの)
    const kamoUsed = {};
    up.filter(e => e.dest === "加茂").forEach(e => {
        const want = e.t + (R.tennojiToNara[e.kind] || R.tennojiToNara.rapid);
        let best = -1, bd = 1e9;
        kamo.forEach((k, i) => { const d = Math.abs(k.t - want); if (!kamoUsed[i] && d < bd && d <= 15 * 60) { bd = d; best = i; } });
        if (best >= 0) kamoUsed[best] = true;
    });
    kamo.forEach((k, i) => {
        if (kamoUsed[i]) return;
        mk({ at: k.t, origin: "奈良", dir: 1, kind: k.kind, dest: "加茂", ureshi: k.ureshi, ref: k.t, refName: "奈良", track: "Yamatoji_Up" });
    });
    // ---- 下り (奈良始発)
    const nambaUsed = {};
    naraDn.forEach(e => {
        if (e.kind === "raku" || e.kind === "direct") return;
        mk({ at: e.t, origin: "奈良", dir: -1, kind: e.kind, dest: e.dest === "大阪方面" ? "京橋" : e.dest,
             loopRun: e.dest === "大阪方面", ureshi: e.ureshi, ref: e.t, refName: "奈良", track: "Yamatoji_Down" });
        if (e.dest !== "JR難波") return;
        const want = e.t + R.naraToTennoji[e.kind];
        let best = -1, bd = 1e9;
        namba.forEach((n, i) => {
            if (nambaUsed[i] || (n.kind === "local") !== (e.kind === "local")) return;
            const d = Math.abs(n.t - want);
            if (d < bd && d <= 10 * 60) { bd = d; best = i; }
        });
        if (best >= 0) nambaUsed[best] = true;
    });
    // 王寺始発 (天王寺の JR難波方面の表で、奈良始発に当たらないもの。快速は和歌山線から来る列車)
    namba.forEach((n, i) => {
        if (nambaUsed[i]) return;
        mk({ at: n.t - R.ojiToTennoji[n.kind === "local" ? "local" : "rapid"], origin: "王寺", dir: -1, kind: n.kind,
             dest: "JR難波", ureshi: n.ureshi, ref: n.t, refName: "天王寺", track: "Yamatoji_Down", wakayama: n.kind !== "local" });
    });
    out.sort((a, b) => a.at - b.at);
    return (this.yjSlotDays[day] = out);
};
function yjSlotHolder(s) {
    const t = s.train;
    return (t && t.state !== "finished" && t.yjSlot === s) ? t : null;
}
/** origin を出る、まだ受け持ちの無い次の枠 (lead 秒後以降、max 秒後まで)。kinds で種類を絞る */
Spawner.prototype.yjNextSlot = function (origin, dir, minLead, maxLead, accept) {
    const now = this.game.currentTime, day = Math.floor(now / 86400);
    for (const d of [day - 1, day, day + 1]) {
        if (d < 0) continue;
        for (const s of this.yjSlotsOf(d)) {
            if (s.done || s.claimed || yjSlotHolder(s) || s.origin !== origin || s.dir !== dir) continue;
            const lead = s.at - now;
            if (lead < minLead) continue;
            if (lead > maxLead) break;
            if (accept && !accept(s)) continue;
            return s;
        }
    }
    return null;
};

/** 列車に枠の種別・行先・番号を付けて、枠の時刻に出るよう待たせる */
/** 天王寺の環状線ホームから内回りで出る列車は、天王寺で大和路線へ入らないように (天王寺の LoopW_Up → Yamatoji_Up の直通)、
    いったん行先を西九条にしておき、環状線の京橋方 (LoopE_Down) に入ったら本来の行先に戻す (checkLogicUpdates) */
function yjLoopUpDest(t, s) {
    t.yjFinalDest = null;
    if (s.origin === "天王寺" && s.dir === 1 && /^Loop/.test(s.track)) { t.yjFinalDest = s.dest; t.dest = "西九条"; }
}
/** 列車に枠の種類・行先を付ける (番号・状態は触らない) */
function yjMark(t, s) {
    t.yjKind = s.kind;
    t.type = s.kind === "local" ? "普通" : "快速";
    t.dest = s.dest;
    yjLoopUpDest(t, s);
    t.yjLoopRun = !!s.loopRun;
    t.yjLoopTurned = false;
    t.ureshi = !!s.ureshi;
    t.nextAction = "turnback";
    t.yjSlot = s; s.train = t; s.claimed = true;
}
function yjTakeSlot(t, s, startName, departAt, keepNo) {
    const g = t.game, sp = g.spawner;
    if (!keepNo) sp.activeTrainNos.delete(t.trainNo);
    t.yjKind = s.kind;
    t.type = s.kind === "local" ? "普通" : "快速";
    t.dest = s.dest;
    yjLoopUpDest(t, s);
    t.yjLoopRun = !!s.loopRun;
    t.yjLoopTurned = false;
    if (!keepNo) t.trainNo = sp.yjTrainNo(s.kind, s.dir);
    t.dutyName = t.trainNo;
    t.ureshi = !!s.ureshi;
    t.startName = startName || s.origin;
    t.nextAction = "turnback";
    t.yjSlot = s; s.train = t; s.claimed = true;
    t.serviceChange = null;
    t.state = "waiting_start";
    t.timer = Math.max(30, (departAt || s.at) - g.currentTime);
    t.hasDeparted = false; t.hasStoppedAtCurrent = false; t.isFinalStop = false; t.stuckTime = 0; t.delayTime = 0;
}

/* ------------------------------------------------------------------ 天王寺の引上線・加茂 (線路図の外で待つ編成)
   { vehicles, readyAt, from } の列。天王寺の引上線は 3本まで (環状線ホームの西側に2本 + 14・15番のあいだの1本) */
const YJ_TENNOJI_SIDING_MAX = 3;
function yjHide(t, poolName, readyAt) {
    const g = t.game, sp = g.spawner;
    const blks = g.trackMgr.blocks[t.trackId];
    if (blks && blks[t.currBlockIndex]) freeOwnLane(blks[t.currBlockIndex].lanes, t);
    depotRemove(t);
    sp.yjPools = sp.yjPools || { "天王寺": [], "加茂": [], "王寺": [] };
    /* 編成は奈良支所の在庫へ戻す (線路図の外で待つあいだも編成の数が合うように。出すときは奈良支所の在庫から取る)。
       列には「いつから使えるか」だけを残す */
    try { g.fleet.release(yjDepot(), t.vehicles); } catch (e) {}
    sp.yjPools[poolName].push({ readyAt: readyAt, from: t.trainNo, kind: t.yjKind });
    t.vehicles = [];
    t.state = "finished";
    sp.activeTrainNos.delete(t.trainNo);
    sp.yjStats = sp.yjStats || {};
    sp.yjStats["hide_" + poolName] = (sp.yjStats["hide_" + poolName] || 0) + 1;
}

/** 王寺で運用を終えた列車を王寺派出所の電留線 (留置場 DEPOTS["王寺"]) へ入れる。編成は王寺の在庫になり、次の王寺始発の枠で出区する。
    留置場が無ければ (以前の形) 線路図の外で待つ */
function yjEnterOji(t) {
    const g = t.game;
    if (!DEPOTS["王寺"]) {
        g.ui.updateBanner(`【大和路線】${t.trainNo} は王寺で運用を終え、王寺の電留線に入ります。`, "banner-blue");
        yjHide(t, "王寺", g.currentTime + 4 * 60);
        return;
    }
    if (isSidingTrack(t.trackId) && t.sidingBack) {
        // 中線に居る列車は、中線から電留線へ入る (ホームを通らない)
        t.sidingBack = null; t.sidingTurned = null;
    }
    t.yjKind = null; t.yjKaiso = false; t.yjSlot = null; t.yjLoopRun = false;
    t.nextAction = "depot";
    const sp = g.spawner;
    sp.yjStats = sp.yjStats || {};
    sp.yjStats.ojiIn = (sp.yjStats.ojiIn || 0) + 1;
    t.enterDepot("王寺");
}

/* ------------------------------------------------------------------ 折り返し
   JR難波・王寺・柏原・奈良 … 次の空いた枠を受け持つ。無ければ JR難波は王寺へ回送、ほかは車両所へ (無ければ運用を終える)
   天王寺 (環状線ホーム) … 引上線へ (線路図から外す)。引上線が埋まっていれば大和路線へ回送 (奈良へ)
   木津 (加茂行き) … 線路図の外へ出す (加茂で折り返した扱い) */
(function () {
    const prev = Train.prototype.executeTurnBack;
    Train.prototype.executeTurnBack = function () {
        if (!this.yjKind && !this.yjKaiso) return prev.call(this);
        const g = this.game, sp = g.spawner, now = g.currentTime;
        const st = yjBlockName(g, this);
        if (!st) return prev.call(this);
        // 天王寺の環状線ホーム
        if (/^Loop/.test(this.trackId) && st === "天王寺") {
            /* ★2026-12: 環状線ホームの新今宮方の引上線 (SIDINGS["天王寺 環状線"]。js/38n-loop.js) が空いていれば、
                 次の環状線ホーム発の枠を受け持ち、本当に引上線へ入ってから 11番へ戻る (14番着 → 引上線 → 11番発)。
                 空いていないときだけ、これまでどおり線路図の外で待つ (yjHide) */
            const upTrack = yjLoopUpTrack();
            const sk = sidingKeyOf("天王寺", this.trackId);
            const sb = sk ? (g.trackMgr.blocks[sidingTrackId(sk)] || [])[SIDINGS[sk].pos] : null;
            if (sb && sb.lanes.indexOf(null) >= 0 && typeof loopSwitchTrack === "function") {
                const s = sp.yjNextSlot("天王寺", 1, 6 * 60, 50 * 60);
                if (s && s.track === upTrack && loopSwitchTrack(this, upTrack)) {
                    const old = this.trainNo;
                    yjTakeSlot(this, s, "天王寺");
                    this.turnbackAt = "天王寺";
                    g.ui.updateBanner(`【大和路線】${old} は天王寺 (環状線ホーム) に着き、引上線に入って ${this.trainNo} になります。`, "banner-blue");
                    return;
                }
            }
            const pool = (sp.yjPools && sp.yjPools["天王寺"]) || [];
            if (pool.length < YJ_TENNOJI_SIDING_MAX) {
                g.ui.updateBanner(`【大和路線】${this.trainNo} は天王寺 (環状線ホーム) に着き、引上線に入ります。`, "banner-blue");
                yjHide(this, "天王寺", now + 4 * 60);
                return;
            }
            /* 引上線が埋まっている … 内回りで森ノ宮支所へ回送して休ませる (2026-12 利用者の指摘: 環状線の中で佐保行きの回送はあり得ない) */
            if (DEPOTS["森ノ宮"] && typeof loopSwitchTrack === "function" && loopSwitchTrack(this, "LoopW_Down")) {
                // 外回りの京橋行き普通として京橋まで走り、京橋の分岐から森ノ宮支所へ入る (回送にしない)
                this.yjKind = null; this.yjSlot = null; this.yjLoopRun = false;
                nlMoriRename(this, "天王寺");
                return;
            }
            this.timer = 30;
            return;
        }
        if (!isYamatojiTrack(this.trackId)) return prev.call(this);
        // 奈良の 5番 (上り本線) に着いた奈良止まりは王寺方へ折り返せない (5番からは木津方へしか出られない) … 佐保 (奈良支所) へ
        if (st === "奈良" && this.dir === 1 && DEPOTS["平城山"] && platformLabelOf("奈良", this.trackId, this.lane) === "5") {
            this.yjToKaiso("平城山", st); return;
        }
        if (st === "JR難波" || st === "王寺" || st === "奈良" || st === "柏原") {
            const dir = -this.dir;
            let s = null, departAt = null;
            if (st === "柏原") {
                // 王寺始発の普通の枠を柏原から受け持つ (柏原を通る時刻に出る)
                s = sp.yjNextSlot("王寺", -1, -YJ_RUN.ojiToKashiwara + 240, YJ_TURN_WAIT["柏原"], x => x.kind === "local");
                if (s) departAt = s.at + YJ_RUN.ojiToKashiwara;
            } else {
                const max = YJ_TURN_WAIT[st];
                const local = this.yjKind === "local";
                s = sp.yjNextSlot(st, dir, 240, max, x => (x.kind === "local") === local) || sp.yjNextSlot(st, dir, 240, max);
                /* 引上線・電留線に空きがあれば、もっと先の枠まで待てる (ホームは引上線へ入って空ける。js/35-sidings.js) */
                if (!s && YJ_SIDING_WAIT[st] && yjSidingFree(g, st)) {
                    s = sp.yjNextSlot(st, dir, 240, YJ_SIDING_WAIT[st], x => (x.kind === "local") === local) ||
                        sp.yjNextSlot(st, dir, 240, YJ_SIDING_WAIT[st]);
                }
            }
            if (s) {
                if (!g.ops.moveToOppositeTrack(this, st, dir)) { this.timer = 30; return; }
                const old = this.trainNo;
                yjTakeSlot(this, s, st, departAt);
                if (SIDINGS[st] && YJ_SIDINGS[st] && !isSidingTrack(this.trackId)) this.turnbackAt = st;   // 待ちが長ければ引上線・電留線へ
                g.ui.updateBanner(`【大和路線】${old} は${st}で折り返し、${this.trainNo} (${YJ_KIND_NAME[s.kind]} ${s.dest === "京橋" ? "大阪環状線" : s.dest}行き) になります。`, "banner-blue");
                return;
            }
            if (st === "JR難波") {
                if (!g.ops.moveToOppositeTrack(this, st, 1)) { this.timer = 30; return; }
                this.yjToKaiso("王寺", st);
                return;
            }
            // 柏原止まりで受け持つ枠が無い … 王寺の電留線へ回送
            if (st === "柏原") { this.yjToKaiso("王寺", st); return; }
            // 王寺 … 電留線へ (線路図では隠す。次の王寺始発の枠で出る)
            if (st === "王寺") { yjEnterOji(this); return; }
            // 奈良 … 奈良支所へ。奈良支所が平城山 (佐保) にまとまったら、木津方へ向いている列車は平城山まで回送して入る
            if (st === "奈良" && !DEPOTS[st] && DEPOTS["平城山"] && this.dir === 1) { this.yjToKaiso("平城山", st); return; }
            // 車両所 (奈良支所) があれば入る。無ければ運用を終える
            this.yjKind = null; this.yjKaiso = false;
            if (DEPOTS[st]) { this.nextAction = "depot"; this.enterDepot(st); return; }
            this.remove();
            return;
        }
        return prev.call(this);
    };
    Train.prototype.yjToKaiso = function (dest, here) {
        const sp = this.game.spawner;
        sp.activeTrainNos.delete(this.trainNo);
        const old = this.trainNo;
        this.yjKind = null; this.yjKaiso = true; this.yjSlot = null; this.yjLoopRun = false;
        this.type = "回送"; this.dest = dest; this.nextAction = "turnback";
        this.trainNo = sp.yjTrainNo("kaiso", this.dir);
        this.dutyName = this.trainNo;
        this.startName = here;
        this.state = "waiting_start"; this.timer = 120;
        this.hasDeparted = false; this.hasStoppedAtCurrent = false; this.isFinalStop = false; this.stuckTime = 0;
        this.game.ui.updateBanner(`【大和路線】${old} は${here}で運用を終え、${this.trainNo} として${dest}へ回送します。`, "banner-blue");
    };
})();

/* 回送 (yjKaiso) が行先に着いたら、車両所に入る (無ければ運用を終える) */
(function () {
    const prev = Train.prototype.executeTurnBack;
    Train.prototype.executeTurnBack = function () {
        if (this.yjKaiso && !this.yjKind) {
            const st = yjBlockName(this.game, this);
            if (st === this.dest) {
                this.yjKaiso = false;
                if (st === "王寺") { yjEnterOji(this); return; }
                if (DEPOTS[st]) { this.nextAction = "depot"; this.enterDepot(st); return; }
                this.remove(); return;
            }
        }
        return prev.call(this);
    };
})();

/* 加茂行きは木津で線路図の外へ (js/12-train-move.js の BEYOND_LINE_END で木津止まりになり、入区の処理へ来る) */
(function () {
    const prev = Train.prototype.tryConvertDeadhead;
    Train.prototype.tryConvertDeadhead = function (stName) {
        if (this.yjKind && stName === "木津" && YJ_BEYOND.indexOf(this.dest) >= 0) {
            this.game.ui.updateBanner(`【大和路線】${this.trainNo} (加茂行き) は木津から線路図の外 (加茂) へ出ます。`, "banner-blue");
            yjHide(this, "加茂", this.game.currentTime + YJ_RUN.kamoRound);
            return true;
        }
        return prev.call(this, stName);
    };
    const prevEnter = Train.prototype.enterDepot;
    Train.prototype.enterDepot = function (stName) {
        if (this.yjKind && stName === "木津" && YJ_BEYOND.indexOf(this.dest) >= 0) {
            yjHide(this, "加茂", this.game.currentTime + YJ_RUN.kamoRound);
            return;
        }
        return prevEnter.call(this, stName);
    };
})();

/* 行先が線路図の外 (加茂) の列車・環状線を回る列車は着けるものとする (js/27-operations.js の fixUnreachableDest に直させない) */
(function () {
    const prev = OperationsManager.prototype.canReach;
    OperationsManager.prototype.canReach = function (train) {
        if (train && train.yjKind && YJ_BEYOND.indexOf(train.dest) >= 0 && train.trackId === "Yamatoji_Up") return true;
        /* 環状線を回る列車 (天王寺の環状線ホームから内回りで出て大和路線へ・新今宮から外回りで回って天王寺へ) は、
           線路と直通・乗り移りをたどって見る (以前の判定は天王寺の位置を取り違えて「着けない」とし、行先を草津に変えていた) */
        if (train && (train.yjKind || train.yjKaiso) && branchLineOfTrack(train.trackId) && train.state !== "in_depot") {
            const d = YJ_BEYOND.indexOf(train.dest) >= 0 ? "木津" : train.dest;   // 加茂行きは木津まで行ければよい
            return lineReachable(this.game.trackMgr.blocks, train.trackId, Math.floor(train.currBlockIndex / UNITS_PER_STATION), d);
        }
        return prev.call(this, train);
    };
})();

/* 大和路線の枠の列車の編成は奈良支所の 221系 (枠を受け持つときに決まっている)。環状線を回るあいだ行先が環状線の駅
   (西九条・京橋・天王寺) になるので、「行先の線区の編成ではない」として当駅止まりに縮められないようにする
   (js/27-operations.js の fixIllegalStock。環状線の行先だと森ノ宮の 323系の規則になる) */
(function () {
    const prev = OperationsManager.prototype.fixIllegalStock;
    OperationsManager.prototype.fixIllegalStock = function (t) {
        if (t && t.yjKind) return false;
        return prev.apply(this, arguments);
    };
})();

/* 環状線を回る大和路快速・区間快速 (下り)。大阪を過ぎて京橋方 (LoopE_Up) に入ったら、天王寺行きの普通にする */
(function () {
    const prev = Train.prototype.checkLogicUpdates;
    Train.prototype.checkLogicUpdates = function () {
        prev.call(this);
        if (this.yjFinalDest && this.trackId === "LoopE_Down" && this.state !== "finished") {
            this.dest = this.yjFinalDest;
            this.yjFinalDest = null;
        }
        if (this.yjLoopRun && !this.yjLoopTurned && this.trackId === "LoopE_Up" && this.state !== "finished") {
            this.yjLoopTurned = true;
            this.dest = "天王寺";
            this.type = "普通";
        }
    };
})();

/* ------------------------------------------------------------------ 列車を出す */
Spawner.prototype.yjVehicles = function (origin, type, track, dest, name) {
    /* 天王寺の環状線ホームから出る大和路快速は、森ノ宮支所で休んでいる奈良支所の編成を先に使う (利用者の指摘 2026-12) */
    if (origin === "天王寺" && /^Loop/.test(track || "") && type !== "普通" && DEPOTS["森ノ宮"]) {
        const vs = this.game.fleet.assign("森ノ宮", type, "Yamatoji_Up", dest, name, { noBorrow: true });
        if (vs && vs.length && vs.every(v => v.group === "NARA")) return vs;
        if (vs && vs.length) { try { this.game.fleet.release("森ノ宮", vs); } catch (e) { } }
    }
    const g = this.game;
    /* 留置場のある駅 (王寺派出所) はその在庫から。JR難波・天王寺 (JR難波の引上線・天王寺の引上線は留置場として無い) は
       奈良支所の在庫から借りて始発駅に置く (割り切り。README) */
    const own = !!DEPOTS[origin];
    const home = globalThis.__YJ_BORROW_FROM || (own ? origin : yjDepot());
    let vs = null;
    try { vs = g.fleet.assign(home, type, track, dest, name, { noBorrow: own && !globalThis.__YJ_BORROW_FROM }); } catch (e) { vs = null; }
    /* 王寺派出所の電留線が空のときは、これまでどおり奈良支所の在庫から借りる (割り切り。出区は王寺の電留線から) */
    if ((!vs || !vs.length) && origin === "王寺" && own && !globalThis.__YJ_BORROW_FROM) {
        try { vs = g.fleet.assign(yjDepot(), type, track, dest, name, { noBorrow: true }); } catch (e) { vs = null; }
        if (vs && vs.length) { this.yjStats = this.yjStats || {}; this.yjStats.ojiBorrow = (this.yjStats.ojiBorrow || 0) + 1; }
    }
    return (vs && vs.length) ? vs : null;
};
/** 受け持つ列車の居ない枠の列車を始発駅で出す */
Spawner.prototype.yjSpawnSlot = function (s, ct) {
    const g = this.game;
    s.nextTry = ct + 60;
    const type = s.kind === "local" ? "普通" : "快速";
    const name = this.yjTrainNo(s.kind, s.dir);
    let vs = null, fromPool = null;
    if (s.origin === "天王寺" || s.origin === "王寺") {
        const pool = (this.yjPools && this.yjPools[s.origin]) || [];
        const i = pool.findIndex(p => p.readyAt <= ct);
        if (i >= 0) fromPool = pool[i];
    }
    vs = this.yjVehicles(s.origin, type, s.track, s.dest, name);
    if (!vs) { this.activeTrainNos.delete(name); this.yjStats = this.yjStats || {}; this.yjStats.noStock = (this.yjStats.noStock || 0) + 1; return false; }
    const ok = g.addTrain({ type: type, dir: trackDirOf(s.track) || s.dir, trackId: s.track, dest: s.dest, startName: s.origin, name: name,
                            nextAction: "turnback", vehicles: vs });
    const t = ok !== false ? g.trains.find(o => o.state !== "finished" && o.trainNo === name) : null;
    if (!t) {
        this.activeTrainNos.delete(name);
        try { g.fleet.release(DEPOTS[s.origin] ? s.origin : yjDepot(), vs); } catch (e) {}
        return false;
    }
    if (fromPool) this.yjPools[s.origin].splice(this.yjPools[s.origin].indexOf(fromPool), 1);
    if (t.state === "in_depot") {
        // 留置場 (奈良支所) から出区して枠の列車になる
        yjMark(t, s);
        t.depotOutConfig = { type: t.type, dest: t.dest, trainNo: t.trainNo, dir: t.dir, dutyName: t.trainNo };
        t.timer = Math.max(15, s.at - ct - 150);
        return true;
    }
    yjTakeSlot(t, s, s.origin, null, true);
    t.timer = Math.max(15, s.at - ct);
    return true;
};
/* ★早朝の天王寺 (環状線ホーム) 発の大和路快速を、1日3本まで森ノ宮支所の編成で京橋始発にする (2026-12 利用者の指摘)。
     京橋の分岐から出て内回り (京橋→大阪→西九条→新今宮) を走り、新今宮・天王寺から大和路線へ入る。
     天王寺11番を出る時刻の 25分前に京橋を出る */
const YJ_KYOBASHI_LEAD = 25 * 60, YJ_KYOBASHI_MAX = 3, YJ_KYOBASHI_UNTIL = 9.6;   // 天王寺の環状線ホーム発は 5:59 の次が 9時台なので 9時台の前半まで
/** 森ノ宮支所で休んでいる奈良支所の 221系を在庫から直に取る (8両・6両、無ければ 4両+4両)。無ければ null */
function yjTakeMori(g) {
    const pool = (g.fleet.pools || {})["森ノ宮"];
    if (!pool) return null;
    const ok = (v) => v.group === "NARA" && VEH.is221(v);
    let pick = pool.filter(v => ok(v) && v.cars === 8).slice(0, 1);      // 大和路快速は 8両 (8両の編成か 4両+4両)
    if (!pick.length) { const f = pool.filter(v => ok(v) && v.cars === 4); if (f.length >= 2) pick = f.slice(0, 2); }
    if (!pick.length) return null;
    pick.forEach(v => pool.splice(pool.indexOf(v), 1));
    return pick;
}
Spawner.prototype.yjKyobashiStep = function (ct) {
    const g = this.game, day = Math.floor(ct / 86400);
    if (!DEPOTS["森ノ宮"] || !this.yjSlotsOf) return;
    this.yjKyo = this.yjKyo || {};
    if ((this.yjKyo[day] || 0) >= YJ_KYOBASHI_MAX) return;
    for (const s of this.yjSlotsOf(day)) {
        if (s.done || s.claimed || s.train || s.kind === "local" || s.origin !== "天王寺" || !/^Loop/.test(s.track || "")) continue;
        if (((s.at % 86400) / 3600) >= YJ_KYOBASHI_UNTIL) continue;
        const go = s.at - YJ_KYOBASHI_LEAD;
        /* 京橋の内回りのホーム (3番) は環状線の内回りがみな通る1線なので、発車の 3分前から置く (5分遅れまで待つ)。
           以前は 20分前から置き、3番を長くふさいで後ろの内回りが京橋の手前で 15分以上止まっていた */
        if (ct < go - 3 * 60 || ct > go + 5 * 60 || ct < (s.kyoTry || 0)) continue;
        s.kyoTry = ct + 60;
        if (!nlKyobashiFree(g, "LoopE_Down")) continue;      // 京橋のホームが空いていなければ編成を取り出さない
        const type = "快速", name = this.yjTrainNo(s.kind, s.dir);
        const vs = yjTakeMori(g);
        if (!vs) { this.activeTrainNos.delete(name); continue; }
        const ok = g.addTrain({ type: type, dir: trackDirOf("LoopE_Down"), trackId: "LoopE_Down", startName: "京橋", dest: s.dest, name: name,
                                nextAction: "turnback", vehicles: vs });
        const t = ok !== false ? g.trains.find(o => o.state !== "finished" && o.trainNo === name) : null;
        if (!t) { try { g.fleet.release("森ノ宮", vs); } catch (e) { } this.activeTrainNos.delete(name); continue; }
        yjTakeSlot(t, s, "京橋", null, true);
        t.yjFinalDest = null; t.dest = s.dest; t.yjLoopRun = false;
        t.timer = Math.max(15, go - ct);
        this.yjKyo[day] = (this.yjKyo[day] || 0) + 1;
        g.ui.updateBanner(`【大和路線】${t.trainNo} (大和路快速 ${s.dest}行き) は森ノ宮支所から京橋始発で出ます。`, "banner-blue");
        if (this.yjKyo[day] >= YJ_KYOBASHI_MAX) return;
    }
};
/** 加茂で折り返した編成を、木津から下りとして出す (奈良始発の快速系の枠を木津から受け持つ) */
Spawner.prototype.yjKamoReturn = function (ct) {
    const pool = (this.yjPools && this.yjPools["加茂"]) || [];
    for (let i = 0; i < pool.length; i++) {
        const p = pool[i];
        if (p.readyAt > ct) continue;
        if (!p.slot) {
            const s = this.yjNextSlot("奈良", -1, YJ_RUN.kizuToNara + 60, 60 * 60, x => x.kind !== "local") ||
                      this.yjNextSlot("奈良", -1, YJ_RUN.kizuToNara + 60, 60 * 60);
            if (!s) {
                // 夜などで受け持つ枠が無い … 編成を在庫へ戻す (加茂の留置線で夜を明かした扱い)
                if (ct - p.readyAt > 3600) pool.splice(i--, 1);
                continue;
            }
            p.slot = s; s.claimed = true;
        }
        const s = p.slot;
        if (ct < s.at - YJ_RUN.kizuToNara - 120) continue;
        const g = this.game;
        const type = s.kind === "local" ? "普通" : "快速";
        const name = this.yjTrainNo(s.kind, -1);
        const vs = this.yjVehicles(yjDepot(), type, "Yamatoji_Down", s.dest, name);   // 奈良支所の在庫から
        if (!vs) { this.activeTrainNos.delete(name); continue; }
        const ok = g.addTrain({ type: type, dir: -1, trackId: "Yamatoji_Down", dest: s.dest, startName: "木津", name: name,
                                nextAction: "turnback", vehicles: vs });
        const t = ok !== false ? g.trains.find(o => o.state !== "finished" && o.trainNo === name) : null;
        if (!t) { this.activeTrainNos.delete(name); try { g.fleet.release(yjDepot(), vs); } catch (e) {} continue; }
        yjTakeSlot(t, s, "木津", s.at - YJ_RUN.kizuToNara, true);
        t.yjFromKamo = true;
        pool.splice(i--, 1);
    }
};

/* ★王寺派出所の電留線に夜を明かした編成 (起動の朝)。大和路線の普通・快速に入る 221系の 4両・6両を奈良支所の在庫から選んで置く
     (FLEET_BASES の "王寺" は配分 0。8両の 221系・205系は大和路線の王寺始発に使わないので置かない) */
const YJ_OJI_STOCK = { 6: 8, 4: 6 };
function yjOjiStock(g) {
    const P = g.fleet.pools || {}, oji = P["王寺"], src = P[yjDepot()];
    if (!oji || !src || !DEPOTS["王寺"]) return;
    for (const cars in YJ_OJI_STOCK) {
        const pick = src.filter(v => v.group === "NARA" && VEH.is221(v) && v.cars === Number(cars)).slice(0, YJ_OJI_STOCK[cars]);
        pick.forEach(v => { src.splice(src.indexOf(v), 1); v.at = "王寺"; oji.push(v); });
    }
}
Spawner.prototype.yjStep = function (ct) {
    if (!this.yjOjiStocked) { this.yjOjiStocked = true; try { yjOjiStock(this.game); } catch (e) { console.error("王寺の在庫: " + e); } }
    try { this.yjKyobashiStep(ct); } catch (e) { console.error("大和路線 京橋始発: " + e); }
    const day = Math.floor(ct / 86400);
    this.yjPools = this.yjPools || { "天王寺": [], "加茂": [], "王寺": [] };
    this.yjKamoReturn(ct);
    for (const d of [day - 1, day]) {
        if (d < 0) continue;
        const list = (d === day) ? this.yjSlotsOf(d) : (this.yjSlotDays && this.yjSlotDays[d]);
        if (!list) continue;
        for (const s of list) {
            if (s.done) continue;
            const t = yjSlotHolder(s);
            if (t) {
                if (t.hasDeparted && yjBlockName(this.game, t) !== t.startName) {
                    s.done = true; s.departedAt = ct; t.yjSlot = null;
                    if (t.yjLoopRun === undefined) t.yjLoopRun = !!s.loopRun;
                }
                continue;
            }
            if (s.claimed && !s.train) continue;   // 加茂から戻る編成が受け持つ
            if (s.claimed && s.train && s.train.state === "finished") s.claimed = false;
            if (ct > s.at + 1800) { s.done = true; s.missed = true; continue; }
            const lead = DEPOTS[s.origin] ? 600 : 90;   // 留置場から出る列車は出区のぶん早く手配する
            if (ct < s.at - lead || ct < s.nextTry) continue;
            this.yjSpawnSlot(s, ct);
        }
    }
    // 引上線に長く居る編成 (夜) は在庫へ戻す
    const tp = this.yjPools["天王寺"];
    for (let i = tp.length - 1; i >= 0; i--) {
        if (ct - tp[i].readyAt > 3 * 3600) tp.splice(i, 1);
    }
};
(function () {
    const prev = Spawner.prototype.update;
    Spawner.prototype.update = function (currentTime) {
        const r = prev.call(this, currentTime);
        try { if (BRANCH_LINE_BY_KEY.yamatoji) this.yjStep(currentTime); }
        catch (e) { console.error("大和路線の生成: " + e + " " + (e.stack || "")); }
        return r;
    };
})();

/* 枠どおりに出る列車は、発車の間隔の調整 (団子を作らない・優等に譲る) を通さない (嵯峨野線と同じ) */
(function () {
    const prev = Train.prototype.checkHold;
    Train.prototype.checkHold = function (isStarting) {
        if (isStarting && this.yjSlot && this.state !== "running") return prev.call(this, false);
        return prev.call(this, isStarting);
    };
})();

/* 運転整理 (途中の駅での折り返し・打ち切り) で行先を付け直すときの受け皿。
   大和路線の上では、上り (奈良方面) は 王寺 (王寺より先なら奈良)、下り (天王寺方面) は JR難波 にする
   (以前は本線の表から選ばれ、奈良線の京都行きなどになっていた) */
(function () {
    const prev = Spawner.prototype.getDestination;
    Spawner.prototype.getDestination = function (type, dir, startName, trackId) {
        if (!isYamatojiTrack(trackId)) return prev.call(this, type, dir, startName, trackId);
        const here = lineStationIdx("yamatoji", startName);
        if (dir === 1) return (here !== undefined && here >= lineStationIdx("yamatoji", "王寺")) ? "奈良" : "王寺";
        return (here !== undefined && here <= lineStationIdx("yamatoji", "JR難波")) ? "王寺" : "JR難波";
    };
    const prevTb = Train.prototype.executeTurnBack;
    Train.prototype.executeTurnBack = function () {
        const r = prevTb.call(this);
        // 途中の駅で運転整理として折り返した列車は、枠の列車ではない。行先が大和路線の外なら付け直す
        if (this.yjKind && isYamatojiTrack(this.trackId) && this.state !== "finished" && !this.yjSlot &&
            this.dest && lineStationIdx("yamatoji", this.dest) === undefined && YJ_BEYOND.indexOf(this.dest) < 0 && this.type !== "回送") {
            this.dest = this.game.spawner.getDestination(this.type, this.dir, yjBlockName(this.game, this) || this.startName, this.trackId);
        }
        return r;
    };
})();
