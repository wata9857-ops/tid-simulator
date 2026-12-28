/* 総合指令 (指令所の業務全体): 通信の分類・事象ごとの運転整理方針・周辺列車・特急/貨物・他線区との連携・
   乗換接続の調整・長時間抑止の列車・未解決事項・今後の予測 (利用者の依頼 2026-12「総合指令・列車無線システムの大幅改善」)。

   ■ なぜ要るか
     これまでの通信 (js/31-comms.js・js/32b-train-radio.js・js/32c-radio-desk.js) は、どれも「起きたことを言葉にする」
     までで、1日に数百件の交信が同じ一覧に並んでいた。重要な連絡が日常の申告に埋もれ、
     事故が起きても「いま何を決めていて、何が決まっていないのか」「次に何が起きそうか」が分からなかった。
     実際の総合指令所は、事象ごとに
       初動 (当該列車・周辺列車・駅・関係箇所への連絡) → 方針の検討と共有 (見合わせ区間・折返し・直通・特急・貨物・振替)
       → 現場の報告を受けて見込みを更新 → 方針の変更と訂正連絡 → 運転再開と運転順序 → ダイヤが戻るまでの整理
     を回し続け、そのあいだも別の事象・乗換の接続・長く止まった列車の車内・貨物の行き先を見ている。

   ■ このファイルがすること (シミュレーションの側。両方の画面が読む)
     1. 通信の分類 … 列車無線 (TrainRadio.add) と全体連絡 (RadioDesk.bc) を受けて、6つの系統に振り分ける。
          emg     緊急列車無線        事故・異常の発見・緊急停止・旅客救済
          alert   緊急全体連絡        運転見合わせの第1報・防護無線・地震
          notice  全体連絡・運転通告  方針・続報・運転再開・今後の運転計画・訂正
          indiv   個別列車無線        抑止・行先変更・打ち切り・状況確認
          liaison 関係箇所間連絡      他線区指令・駅・JR貨物・車両/乗務員指令・施設/電力/信号
          routine 通常申告            遅延申告・到着報告・定例報告 (裏で記録し、同じ用件はまとめる)
        同じ事象についての同じ用件 (見合わせで止まった列車の報告など) は1件にまとめて「×本数」を数え、
        重要度が上がったときだけ改めて知らせる。
     2. 事象 (CcEvent) … 輸送障害 (game.incidents) ごとに1つ。他社線の運転見合わせ (RadioDesk.ext) も「他線区の事象」として持つ。
          ・初動: 当該列車の状況報告 (停止位置・車両・車内)、周辺列車の抽出と個別の指示 (先行・後続・対向・支障区間内)、
                  駅・関係箇所・他線区指令への連絡
          ・方針: 見合わせ区間 / 折返し運転 / 運転本数 / 直通運転 / 特急 / 貨物 / 振替輸送 / 車両運用 / 乗務員 / 駅の旅客対応 /
                  復旧見込み / 運転再開の順序 / 平常ダイヤへの復帰。「検討中」「決定」「変更」「完了」と、なぜそう決めたか (理由) を持ち、
                  変わるたびに履歴に残して訂正の全体連絡を出す
          ・見込み: 最初は「見込み立たず」。現場の報告ごとに幅つきの見込み (○時○分〜○時○分) を出し、進むほど幅を狭める
          ・既存の自動の運転整理 (区間運休・直通運転中止・特急の取りやめ・ダイヤ回復の折返し) の決定も、理由つきで方針の履歴に取り込む
          ・運転再開後も、遅れの列車が減るまで「ダイヤ回復」として見続け、平常に戻ったら閉じる
     3. 実際の運行に効かせるもの
          ・乗換の接続待ち … 主要駅 (CC_HUBS) で、遅れて着く列車から別の線区の列車への乗換を見て、待つと決めたら
                              接続先の列車をその駅で本当に止め、接続元が着いて乗換の時間が経ったら発車させる
          ・貨物 … 支障区間を通る貨物列車をターミナル (京都タ・吹田タ・神戸タ・姫路タ) で出発抑止 (生成を止める)。
                   走っている貨物は、有効長の足りる待避駅 (CC_FREIGHT_REFUGE) で抑止して支障区間へ入れない。
                   運転再開のあとは旅客列車を先に通し、5分おいてから1本ずつ出す。1時間出せなければ運休になる (既存の決まり)
          ・長く止まった列車の旅客救済 … 降車誘導を選ぶと、隣の線路をその間 本当に見合わせる (誘導中の安全のため)
          ・急病人の引き継ぎ … 駅で救急隊に引き継ぐあいだ、その列車を本当に止める
     4. 判断待ち (decisions) … 指令員が選ぶ場面。答えが無ければ期限で別の指令員が推奨どおりに処理する (31-comms と同じ考え方)。
     5. 未解決事項 (tasks)・今後の予測 (forecast 15/30/60分後) を計算して画面へ渡す。

   ■ 乱数を使わない
     言い回し・抽選は recHash01 で決める。Math.random を使うと、同じ種で走らせたほかの検証の結果が変わる。

   ■ 画面
     Super-TID の「総合指令」(js/48-tid-center.js)。旅客向け画面 (index.html) では答える人がいないので、
     判断待ちはすべて期限で推奨どおりに処理される。 */

const CC_TICK = 10;                    // 見回りの間隔 [秒]
const CC_FEED_MAX = 1500;              // 覚えておく通信の件数
const CC_ROUTINE_MERGE = 900;          // 通常申告を1件にまとめる間隔 [秒]
const CC_CONN_SCAN = 30;               // 乗換接続を見る間隔 [秒]
const CC_CONN_MAX_WAIT = 90;           // ふだんの接続待ちの上限 [秒] (利用者の指示 2026-12: 最大1分半)
const CC_CONN_LAST_WAIT = 300;         // 最終の接続 (終電) の接続待ちの上限 [秒]。下の条件をすべて満たすときだけ
/** 接続待ちをさせない列車 (大阪環状線の列車は、どの駅でも・終電でも待たない。環状線へ直通する列車も待たせない) */
const CC_LOOP_ST = ["天王寺", "新今宮", "西九条", "大阪", "京橋"];
function ccNeverWaits(t, trackId, st) {
    if (!t || t.loopSvc || t.loopSlot || /^Loop[EW]_/.test(trackId || "")) return true;
    return CC_LOOP_ST.indexOf(st) >= 0 && /^Loop[EW]_/.test(t.trackId || "");
}
const CC_FREIGHT_AFTER = 300;          // 運転再開から貨物を出し始めるまで [秒] (旅客列車を先に通す)
const CC_FREIGHT_GAP = 150;            // 抑止していた貨物を出す間隔 [秒]
const CC_HELD_MIN = 600;               // 長時間抑止として扱い始める停止時間 [秒]
const CC_DECISION_LIMIT = 60;          // 判断待ちの期限の既定 [秒]

const CC_CHANNELS = [
    { key: "emg",     label: "緊急列車無線",       short: "緊急無線", rank: 5, desc: "事故発生・異常の発見・緊急停止・旅客救済" },
    { key: "alert",   label: "緊急全体連絡",       short: "緊急全体", rank: 4, desc: "運転見合わせ・防護無線・地震・緊急の指示" },
    { key: "notice",  label: "全体連絡・運転通告", short: "全体通告", rank: 3, desc: "運転整理の方針・続報・運転再開・今後の運転計画・訂正" },
    { key: "indiv",   label: "個別列車無線",       short: "個別無線", rank: 2, desc: "抑止・行先変更・打ち切り・状況確認・接続待ち" },
    { key: "liaison", label: "関係箇所間連絡",     short: "関係箇所", rank: 2, desc: "他線区指令・駅・JR貨物・車両/乗務員/施設/電力/信号" },
    { key: "routine", label: "通常申告",           short: "通常",     rank: 0, desc: "遅延申告・到着報告・定例報告 (裏で記録し、同じ用件はまとめる)" }
];
const CC_CH = {};
CC_CHANNELS.forEach(c => { CC_CH[c.key] = c; });

/* 指令台 (関係箇所)。実際の大阪総合指令所は線区ごとに輸送指令の台があり、ほかに設備・車両・乗務員・営業の指令がある。
   台の分け方はシミュレーターの線区に合わせた代表的なもの。 */
const CC_DESKS = {
    keihanshin: { name: "京阪神線 輸送指令 (JR京都線・JR神戸線)", short: "京阪神線指令" },
    biwako:     { name: "琵琶湖・湖西線 輸送指令",               short: "琵琶湖・湖西線指令" },
    north:      { name: "JR宝塚線・JR東西線・学研都市線 輸送指令", short: "宝塚・東西・学研指令" },
    loop:       { name: "大阪環状線・桜島線 輸送指令",           short: "環状線指令" },
    south:      { name: "阪和線・関西空港線 輸送指令",           short: "阪和線指令" },
    yamato:     { name: "大和路線・おおさか東線 輸送指令",       short: "大和路・おおさか東線指令" },
    kyoto:      { name: "奈良線・嵯峨野線・草津線 輸送指令",     short: "京都地区指令" },
    sanyo:      { name: "山陽線 (姫路以西)・赤穂線 輸送指令",    short: "山陽線指令" },
    freight:    { name: "JR貨物 関西支社 輸送指令",              short: "JR貨物指令" },
    rolling:    { name: "車両指令 (車両運用)",                   short: "車両指令" },
    crew:       { name: "乗務員指令 (乗務員運用)",               short: "乗務員指令" },
    sales:      { name: "営業指令 (旅客案内・振替輸送)",         short: "営業指令" },
    facility:   { name: "施設指令 (保線区)",                     short: "施設指令" },
    power:      { name: "電力指令 (電力区)",                     short: "電力指令" },
    signal:     { name: "信号通信指令 (信号通信区)",             short: "信号通信指令" },
    police:     { name: "所轄の警察署",                           short: "警察" },
    fire:       { name: "消防 (救急隊)",                          short: "消防" }
};

/* 線区の短い名前 → 呼び方 */
const CC_LINE_NAMES = {
    main: "東海道・山陽本線", kosei: "湖西線", fukuchi: "JR宝塚線", tozai: "JR東西線・学研都市線", ako: "赤穂線",
    sagano: "嵯峨野線", higashi: "おおさか東線", umeda: "梅田貨物線", yamatoji: "大和路線", nara: "奈良線",
    sakurajima: "桜島線", loop: "大阪環状線", hanwa: "阪和線", hagoromo: "羽衣線", kanku: "関西空港線", kusatsu: "草津線"
};

/* 直通運転 (線区をまたいで走る列車の組)。at は境の駅。main の事象は境の駅が近いときだけ相手にする。 */
const CC_THROUGH = [
    { a: "fukuchi", b: "tozai",    at: "尼崎",   name: "JR宝塚線⇔JR東西線" },
    { a: "fukuchi", b: "main",     at: "尼崎",   name: "JR宝塚線⇔JR京都線・JR神戸線 (丹波路快速・大阪方面)" },
    { a: "tozai",   b: "main",     at: "尼崎",   name: "JR東西線⇔JR神戸線" },
    { a: "kosei",   b: "main",     at: "山科",   name: "湖西線⇔JR京都線 (新快速・サンダーバード)" },
    { a: "kusatsu", b: "main",     at: "草津",   name: "草津線⇔琵琶湖線 (京都方面直通)" },
    { a: "ako",     b: "main",     at: "相生",   name: "赤穂線⇔JR神戸線 (新快速)" },
    { a: "loop",    b: "yamatoji", at: "天王寺", name: "大阪環状線⇔大和路線 (大和路快速)" },
    { a: "loop",    b: "hanwa",    at: "天王寺", name: "大阪環状線⇔阪和線 (関空快速・紀州路快速)" },
    { a: "hanwa",   b: "kanku",    at: "日根野", name: "阪和線⇔関西空港線" },
    { a: "hanwa",   b: "hagoromo", at: "鳳",     name: "阪和線⇔羽衣線" },
    { a: "higashi", b: "yamatoji", at: "久宝寺", name: "おおさか東線⇔大和路線 (直通快速)" },
    { a: "higashi", b: "main",     at: "新大阪", name: "おおさか東線⇔JR京都線 (新大阪)" },
    { a: "sakurajima", b: "loop",  at: "西九条", name: "桜島線⇔大阪環状線" },
    { a: "nara",    b: "yamatoji", at: "木津",   name: "奈良線⇔大和路線 (みやこ路快速の奈良方面)" },
    { a: "umeda",   b: "hanwa",    at: "天王寺", name: "特急はるか・くろしお (梅田貨物線・阪和線)" },
    { a: "umeda",   b: "main",     at: "新大阪", name: "特急はるか・くろしお (新大阪〜梅田貨物線)" }
];

/* 乗換駅 (接続を調整する駅)。walk … 乗換に要る時間 [秒] (同じホームの向かい合わせは短い)。
   pairs … 接続元の線区 → 接続先の線区。base … 1本あたりの乗換客の目安 (ふだんの昼)。 */
const CC_HUBS = {
    "京橋":   { walk: 240, pairs: [["tozai", "loop", 160], ["loop", "tozai", 140]] },
    "放出":   { walk: 120, pairs: [["higashi", "tozai", 90], ["tozai", "higashi", 70]] },
    "尼崎":   { walk: 120, pairs: [["fukuchi", "main", 150], ["main", "fukuchi", 140], ["tozai", "fukuchi", 80], ["fukuchi", "tozai", 80]] },
    "天王寺": { walk: 240, pairs: [["hanwa", "loop", 160], ["loop", "hanwa", 150], ["yamatoji", "loop", 120], ["loop", "yamatoji", 110], ["hanwa", "yamatoji", 50]] },
    "久宝寺": { walk: 120, pairs: [["higashi", "yamatoji", 80], ["yamatoji", "higashi", 80]] },
    "新今宮": { walk: 180, pairs: [["yamatoji", "loop", 90], ["loop", "yamatoji", 90]] },
    "大阪":   { walk: 300, pairs: [["main", "loop", 200], ["loop", "main", 200], ["fukuchi", "loop", 60]] },
    "京都":   { walk: 300, pairs: [["main", "nara", 110], ["nara", "main", 110], ["main", "sagano", 110], ["sagano", "main", 110]] },
    "草津":   { walk: 180, pairs: [["kusatsu", "main", 90], ["main", "kusatsu", 90]] },
    "木津":   { walk: 120, pairs: [["tozai", "nara", 40], ["nara", "tozai", 40], ["yamatoji", "nara", 40], ["nara", "yamatoji", 40]] },
    "鴫野":   { walk: 90,  pairs: [["higashi", "tozai", 40], ["tozai", "higashi", 40]] },
    "西九条": { walk: 90,  pairs: [["loop", "sakurajima", 90], ["sakurajima", "loop", 70]] },
    "新大阪": { walk: 300, pairs: [["higashi", "main", 70], ["main", "higashi", 70]] },
    "山科":   { walk: 120, pairs: [["kosei", "main", 60], ["main", "kosei", 60]] },
    "相生":   { walk: 120, pairs: [["ako", "main", 40], ["main", "ako", 40]] },
    "日根野": { walk: 60,  pairs: [["kanku", "hanwa", 40], ["hanwa", "kanku", 40]] },
    "鳳":     { walk: 120, pairs: [["hagoromo", "hanwa", 30], ["hanwa", "hagoromo", 30]] }
};

/* 貨物列車を抑止できる駅 (待避線・着発線のある駅) と、そこに入れる貨物の長さ [両] (有効長。コキ車の両数の目安)。
   代表的な値で、実際の有効長を1駅ずつ写したものではない。シミュレーションでは、その線路の駅に2線以上あることも確かめる。 */
const CC_FREIGHT_REFUGE = {
    "米原": 26, "彦根": 20, "能登川": 20, "野洲": 26, "草津": 24, "高槻": 26, "吹田": 26,
    "尼崎": 24, "神戸": 20, "西明石": 26, "東加古川": 26, "姫路": 26, "網干": 26,
    "近江塩津": 26, "近江今津": 24, "堅田": 24
};
/* 貨物ターミナルと、本線の位置 (この駅のインデックスで支障区間の前後を見る) */
const CC_FREIGHT_TERM_ST = { "京都タ": "京都", "吹田タ": "吹田", "神戸タ": "神戸", "姫路タ": "姫路", "米原": "米原", "敦賀": "敦賀", "上郡": "上郡" };

/* 事象の種類ごとの扱い。unknown … 見込みが立つまで (進み具合の割合)。depts … 現場へ出る関係箇所 */
const CC_FAMILY = {
    jinshin:     { label: "人身事故",     unknown: 0.35, depts: ["police", "fire", "facility", "rolling"], vehicle: "前頭部・床下の点検が必要", evac: true },
    syaryo:      { label: "車両故障",     unknown: 0.20, depts: ["rolling"], vehicle: "故障箇所の調査中" },
    kikikosho:   { label: "車両機器の故障", unknown: 0.18, depts: ["rolling"], vehicle: "機器の復帰扱いを試行中" },
    door:        { label: "ドアの故障",   unknown: 0.15, depts: ["rolling"], vehicle: "ドアの締切扱いを検討" },
    fumikiri:    { label: "踏切支障",     unknown: 0.25, depts: ["police", "signal", "facility"], vehicle: "前頭部の点検が必要" },
    kasen:       { label: "架線・電力設備の異常", unknown: 0.30, depts: ["power", "facility"], vehicle: "パンタグラフの点検が必要", noPower: true },
    kyubyonin:   { label: "急病人の救護", unknown: 0.10, depts: ["fire"], vehicle: "異常なし" },
    major:       { label: "気象・災害",   unknown: 0.40, depts: ["facility"], vehicle: "異常なし" },
    shingo:      { label: "信号設備の故障", unknown: 0.25, depts: ["signal"], vehicle: "異常なし" },
    shishobutsu: { label: "線路の支障物", unknown: 0.22, depts: ["facility", "police"], vehicle: "床下の点検が必要" },
    tentetsu:    { label: "転てつ器の故障", unknown: 0.25, depts: ["signal", "facility"], vehicle: "異常なし" },
    gaibu:       { label: "外部要因",     unknown: 0.25, depts: ["police", "facility"], vehicle: "異常なし" }
};
/* 赤い緊急に上げる事象の種類 */
const CC_SEVERE = ["jinshin", "fumikiri"];
const CC_FAMILY_DEFAULT = { label: "輸送障害", unknown: 0.25, depts: ["facility"], vehicle: "点検中" };

/* 関係箇所の現場の進み (r … 障害の進み具合)。文の {p} は場所 */
const CC_DEPT_STEPS = {
    police:   [[0.02, "出動の要請を受けました。所轄から向かいます。"], [0.15, "現着しました。現場の検証を始めます。"], [0.55, "検証はまもなく終わります。"], [0.8, "検証を終了しました。線路内から退避します。"]],
    fire:     [[0.02, "救急隊が出動しました。"], [0.12, "現着しました。負傷者の救護にあたります。"], [0.45, "負傷者を搬送しました。"]],
    facility: [[0.03, "保線区員が出動します。到着まで約20分。"], [0.25, "現着しました。線路の状態を確認しています。"], [0.6, "軌道に異常はありません (または応急処置を終えました)。"], [0.85, "線路の確認を終えました。列車の運転に支障ありません。"]],
    power:    [[0.03, "電力区員が出動します。き電の状態を監視しています。"], [0.25, "現着しました。架線の状態を確認しています。"], [0.6, "応急の処置にかかっています。"], [0.85, "き電を再開できます。試験送電をします。"]],
    signal:   [[0.03, "信号通信区員が出動します。"], [0.25, "現着しました。機器室で故障箇所を調べています。"], [0.6, "故障した部品を交換しています。"], [0.85, "動作試験を終えました。正常に現示します。"]],
    rolling:  [[0.04, "車両所の検修係を手配しました。"], [0.3, "現着しました。当該編成を点検しています。"], [0.7, "点検を終えました。自力で回送できます (または救援が必要か判断中)。"]]
};

/* ------------------------------------------------------------------ 小さな道具 */
function ccH(s) { return (typeof recHash01 === "function") ? recHash01(String(s)) : 0.5; }
function ccPick(seed, list) { return list[Math.floor(ccH(seed) * list.length) % list.length]; }
function ccClock(sec) { return (typeof recClock === "function") ? recClock(sec) : String(Math.round(sec)); }
function ccMin(sec) { return Math.max(0, Math.round(sec / 60)); }
function ccCeil5(sec) { return Math.ceil(sec / 300) * 300; }
function ccSt(s) { return String(s || "").replace(/駅$/, ""); }

/** 線路ID → 線区の短い名前 (main / kosei / tozai / loop …) */
function ccLineKey(tid) {
    if (!tid) return "main";
    if (/^Frt_/.test(tid)) return "freight";
    let k = (typeof lineOfTrack === "function") ? lineOfTrack(tid) : null;
    if (!k) return "main";
    if (k === "loop_w" || k === "loop_e") return "loop";
    if (k === "umeda_n" || k === "umeda_s") return "umeda";
    return k;
}
/** 線区の短い名前 → 呼び方 (main は場所で書き分ける) */
function ccLineName(key, tid, stIdx) {
    if (key === "main" && typeof recLineName === "function") return recLineName(tid || "Up_Out", stIdx);
    return CC_LINE_NAMES[key] || key || "";
}
/** その線路・場所を受け持つ輸送指令の台 */
function ccDeskOf(tid, stIdx) {
    const k = ccLineKey(tid);
    if (k === "kosei") return "biwako";
    if (k === "fukuchi" || k === "tozai") return "north";
    if (k === "loop" || k === "sakurajima" || k === "umeda") return "loop";
    if (k === "hanwa" || k === "hagoromo" || k === "kanku") return "south";
    if (k === "yamatoji" || k === "higashi") return "yamato";
    if (k === "nara" || k === "sagano" || k === "kusatsu") return "kyoto";
    if (k === "ako") return "sanyo";
    if (k === "freight") return "freight";
    const i = (stIdx === undefined || stIdx === null) ? -1 : stIdx;
    if (typeof STATION_MAP !== "undefined") {
        if (i >= 0 && STATION_MAP["姫路"] !== undefined && i <= STATION_MAP["姫路"]) return "sanyo";
        if (i >= 0 && STATION_MAP["京都"] !== undefined && i > STATION_MAP["京都"]) return "biwako";
    }
    return "keihanshin";
}
/** 線区の短い名前 → 輸送指令の台 */
function ccDeskOfLine(key) {
    return { kosei: "biwako", fukuchi: "north", tozai: "north", loop: "loop", sakurajima: "loop", umeda: "loop",
             hanwa: "south", hagoromo: "south", kanku: "south", yamatoji: "yamato", higashi: "yamato",
             nara: "kyoto", sagano: "kyoto", kusatsu: "kyoto", ako: "sanyo", main: "keihanshin" }[key] || "keihanshin";
}
function ccDeskName(k) { return (CC_DESKS[k] || { short: k }).short; }

/* ---- 方面指令ごとの仕分け (利用者の指摘 2026-12-26) ---- */
const CC_LINE_DESKS = ["keihanshin", "biwako", "north", "loop", "south", "yamato", "kyoto", "sanyo"];      // 線区を受け持つ台
const CC_DESK_WORDS = [["south", /阪和|関西空港線|羽衣/], ["yamato", /大和路|おおさか東/], ["loop", /環状|桜島|ゆめ咲|梅田貨物/], ["north", /宝塚|東西線|学研/],
                       ["kyoto", /奈良線|嵯峨野|草津線/], ["biwako", /琵琶湖|湖西|北陸/], ["sanyo", /赤穂|姫路以西|山陽線/], ["keihanshin", /京都線|神戸線|京阪神|東海道/]];
/** 文字の中の線区の名前 → 受け持ちの台 (いくつでも) */
function ccDesksInText(s) { return s ? CC_DESK_WORDS.filter(w => w[1].test(s)).map(w => w[0]) : []; }
/** 事象に関係する台 (受け持ち・直通する線区・影響の出ている線区) */
function ccEventDesks(ev) {
    const out = [ev.desk];
    (ev.partners || []).forEach(p => out.push(ccDeskOfLine(p.a === ev.lineKey ? p.b : p.a)));
    Object.keys(ev.effects || {}).forEach(k => out.push(ev.effects[k].desk));
    return out.filter((d, i) => CC_LINE_DESKS.indexOf(d) >= 0 && out.indexOf(d) === i);
}
/** 通信の1件に関係する台。列車 → 事象 → 線区の名前 の順に決める */
function ccFeedDesks(c, it) {
    const out = [], add = (d) => { if (CC_LINE_DESKS.indexOf(d) >= 0 && out.indexOf(d) < 0) out.push(d); };
    ccDesksInText(it.line).forEach(add);
    if (!out.length) it.trainNos.slice(0, 4).forEach(n => {
        const t = c.game.trains.find(x => x.trainNo === n && x.state !== "finished");
        if (t) add(ccDeskOf(t.trackId, ccStIdx(c.game, t.trackId, t.currBlockIndex)));
    });
    if (!out.length) ccDesksInText(it.title).forEach(add);
    const ev = it.ev && c.events.find(e => e.id === it.ev);
    if (ev) add(ev.desk);
    return out;
}

/** 線路のその位置から、近い駅の名前 (dir の向きに k ブロックずつ広げて探す) */
function ccNearSt(game, tid, index) {
    const blks = game.trackMgr.blocks[tid] || [];
    for (let k = 0; k < UNITS_PER_STATION * 3; k++) {
        for (const s of [1, -1]) {
            const b = blks[index + s * k];
            if (b && b.x !== -1000 && isRealStationBlock(b)) return blockStationName(b);
        }
    }
    return "";
}
/** 線路の index から dir の向きにたどって最初の駅 (index を含まない) */
function ccStToward(game, tid, index, dir, maxK) {
    const blks = game.trackMgr.blocks[tid] || [];
    for (let k = 1; k <= (maxK || UNITS_PER_STATION * 6); k++) {
        const b = blks[index + dir * k];
        if (!b) break;
        if (b.x !== -1000 && isRealStationBlock(b)) return { name: blockStationName(b), index: b.index !== undefined ? b.index : index + dir * k, lanes: b.lanes ? b.lanes.length : 1 };
    }
    return null;
}
function ccStIdx(game, tid, index) {
    const n = ccNearSt(game, tid, index);
    return n && typeof STATION_MAP !== "undefined" ? STATION_MAP[n] : undefined;
}

function ccIsFreight(t) { return !!t && (t.type === "貨物" || t.isFreight); }
function ccIsExpress(t) { return !!t && t.type === "特急"; }
function ccCarries(t) {
    try { return (typeof trainCarriesPassengers === "function") ? trainCarriesPassengers(t) : !["回送", "貨物"].includes(t.type); }
    catch (e) { return false; }
}
function ccCars(t) { return (t && t.vehicles ? t.vehicles : []).reduce((s, v) => s + (v.cars || 0), 0) || 4; }
function ccTypeName(t) { return (t && t.vehicles && t.vehicles[0] && t.vehicles[0].type) || ""; }
/** トイレの無い形式 (通勤形・地下鉄直通形) */
function ccNoToilet(t) { return /^(207|321|323|205|201|103)系/.test(ccTypeName(t)); }
/** 乗車率の目安 (0〜2)。時間帯と種別から決め、列車ごとに少しばらつかせる */
function ccLoad(game, t) {
    if (!ccCarries(t)) return 0;
    const h = (game.currentTime / 3600) % 24;
    let base = 0.5;
    if (h >= 7 && h < 9.5) base = 1.35; else if (h >= 17 && h < 20) base = 1.15;
    else if (h >= 9.5 && h < 17) base = 0.55; else if (h >= 20 && h < 23) base = 0.7; else base = 0.35;
    if (t.type === "新快速") base *= 1.12;
    if (t.type === "特急") base *= 0.6;
    if ((CONFIG.dayType || "") === "holiday" && base > 1) base *= 0.7;
    return Math.max(0.05, base + (ccH("load:" + t.trainNo) - 0.5) * 0.4);
}
function ccLoadText(x) {
    if (x >= 1.5) return `混雑 (乗車率 約${Math.round(x * 100)}%、立ち客多数)`;
    if (x >= 1.0) return `やや混雑 (乗車率 約${Math.round(x * 100)}%)`;
    if (x >= 0.5) return `座席がほぼ埋まる程度 (乗車率 約${Math.round(x * 100)}%)`;
    return `空いている (乗車率 約${Math.round(x * 100)}%)`;
}
/** 季節 (シミュレーションの月) */
function ccMonth() { try { return (typeof RV_CONFIG !== "undefined" && RV_CONFIG.month) || (new Date().getMonth() + 1); } catch (e) { return 12; } }
function ccHvac() { const m = ccMonth(); return (m >= 6 && m <= 9) ? "冷房" : ((m <= 3 || m >= 11) ? "暖房" : "送風"); }

/** その列車がいま止まっている駅 (駅間なら null) */
function ccHere(game, t) { try { return commStationName(game, t); } catch (e) { return null; } }
function ccWhere(game, t) { try { return commWhere(game, t); } catch (e) { return "駅間"; } }

/* ------------------------------------------------------------------ 列車を止める・出す (実際の運行に効かせる)

   ★止めるのは必ずこの2つを通す。理由 (t.ccHold) を持たせ、見回り (watchHolds) で必ず解く。
     指令の「抑止」(DISPATCH.hold) を呼ぶと、そのたびに帯と列車無線が出るので、ここでは同じことを静かに行い、
     交信はこちらで書く。 */
function ccHoldTrain(game, t, st, kind, opt) {
    if (!t || t.state === "finished" || t.recoveryHold || t.commIncident) return false;
    const o = opt || {};
    const here = ccHere(game, t);
    const rec = { kind: kind, st: st, at: game.currentTime, until: o.until || null, ev: o.ev || null, setSusp: false, note: o.note || "" };
    if (here && here === st) {
        if (!t.isManuallySuspended) { t.isManuallySuspended = true; t.manualSuspendTimer = 0; t.hasNotifiedSuspendLong = false; rec.setSusp = true; }
        if (t.plannedStop === st) t.plannedStop = null;
    } else {
        if (t.plannedStop && t.plannedStop !== st) return false;     // ほかの指令の抑止を上書きしない
        t.plannedStop = st;
        rec.planned = true;
    }
    t.ccHold = rec;
    return true;
}
function ccReleaseTrain(game, t) {
    if (!t || !t.ccHold) return;
    const h = t.ccHold;
    t.ccHold = null;
    if (h.planned && t.plannedStop === h.st) t.plannedStop = null;
    if (t.commIncident || t.recoveryHold || t.commHoldLimit) return;
    // 駅に着いて plannedStop で止まったか、こちらが止めたときだけ解く
    if ((h.setSusp || h.planned) && t.isManuallySuspended) {
        t.isManuallySuspended = false;
        t.manualSuspendTimer = 0;
        t.hasNotifiedSuspendLong = false;
        if (t.state === "holding") { t.state = "running"; t.timer = 15; }
    }
}

/* ================================================================== 総合指令の本体 */
class CommandCenter {
    constructor(game) {
        this.game = game;
        this.feed = [];          // 分類した通信
        this.seq = 0;
        this.byKey = {};         // まとめる用件 → 通信
        this.events = [];        // 事象
        this.eseq = 0;
        this.decisions = [];     // 判断待ち
        this.decided = [];       // 判断の記録 (新しい順)
        this.dseq = 0;
        this.talks = [];         // 時間をかけて続く交信 (関係箇所・列車)
        this.liaisons = [];      // 回答待ちの照会
        this.connHeld = {};      // 接続待ちをした列車 (列車@駅)
        this.conns = [];         // 決めた接続 (実行中・済み)
        this.connSeen = {};
        this.stopWatch = {};     // 列車の id → { since, idx, reported:{} }
        this.prevState = {};     // 列車の id → 状態 (到着報告)
        this.freightHeld = [];   // 抑止している貨物 (走っている列車)
        this.freightGateLog = {};// 出発抑止した時刻表の列車 (キー → 記録)
        this.explain = [];       // 自動の運転整理の判断と理由 (事象に結びつかないものも)
        this.forecastCache = null;
        this.tasksCache = null;
        this.next = 0; this.nextConn = 0; this.nextHeld = 0; this.nextRoutine = 0; this.nextFc = 0; this.nextFreight = 0;
        this.stats = { feed: 0, merged: 0, events: 0, policy: 0, decisions: 0, autoDecided: 0, connWait: 0, connSkip: 0,
                       freightGate: 0, freightHold: 0, freightCancel: 0, evac: 0, sick: 0, talks: 0 };
        this._own = 0;
    }
    now() { return this.game.currentTime; }
    host() { const g = this.game; return !(g.bus && !g.bus.isHost); }
    rl() { return (typeof radioOf === "function") ? radioOf(this.game) : null; }
    desk() { return (typeof radioDeskOf === "function") ? radioDeskOf(this.game) : null; }

    // ============================================================== 通信の受け取りと分類
    /**
     * 通信を1件積む。m = { ch, kind, title, text, level, src, line, trainNos, ev, key, merge (秒), rec, lines }
     * key があって merge 秒以内に同じ key があれば、1件にまとめて数を足す (重要度が上がったら新しく積む)。
     */
    push(m) {
        const now = this.now();
        let ch = CC_CH[m.ch] ? m.ch : "routine";
        /* ★赤い緊急 (緊急列車無線・緊急全体連絡) は、人身事故・踏切事故・防護無線・地震だけ (利用者の指摘 2026-12:
             飛来物・車両故障などで赤い帯が出るのはうっとうしい)。ほかは個別列車無線・全体連絡に回す。 */
        if (ch === "emg" || ch === "alert") {
            const ev = m.ev ? this.events.find(e => e.id === m.ev) : null;
            const severe = (ev && CC_SEVERE.indexOf(ev.family) >= 0) || /防護無線|地震/.test((m.kind || "") + (m.title || ""));
            if (!severe) ch = ch === "emg" ? "indiv" : "notice";
        }
        if (m.key) {
            const old = this.byKey[m.key];
            if (old && now - old.lastAt <= (m.merge || CC_ROUTINE_MERGE) && CC_CH[old.ch].rank >= CC_CH[ch].rank) {
                old.count++;
                old.lastAt = now;
                if (m.text) old.text = m.text;
                (m.trainNos || []).forEach(n => { if (n && old.trainNos.indexOf(n) < 0) old.trainNos.push(n); });
                if (old.trainNos.length > 40) old.trainNos = old.trainNos.slice(-40);
                if (m.rec && old.recs.length < 30) old.recs.push(m.rec);
                this.stats.merged++;
                return old;
            }
        }
        const it = { id: "F" + (++this.seq), at: now, lastAt: now, ch: ch, kind: m.kind || "", title: m.title || m.kind || "",
                     text: m.text || "", level: m.level || "info", src: m.src || "", line: m.line || "",
                     trainNos: (m.trainNos || []).filter(Boolean), ev: m.ev || null, key: m.key || null, count: 1,
                     rec: m.rec || null, recs: m.rec ? [m.rec] : [], lines: m.lines || null };
        it.desks = ccFeedDesks(this, it);
        this.feed.push(it);
        if (this.feed.length > CC_FEED_MAX) {
            const drop = this.feed.shift();
            if (drop && drop.key && this.byKey[drop.key] === drop) delete this.byKey[drop.key];
        }
        if (m.key) this.byKey[m.key] = it;
        this.stats.feed++;
        return it;
    }

    /** 列車無線の記録 (TrainRadio.add) を分類して積む */
    /** 始まったばかりの輸送障害の事象がまだ無ければ作る (第一報の交信と結びつけるため) */
    ensureEvents() {
        const g = this.game;
        if (!this.host() || !g.incidents) return;
        if (g.incidents.active.some(inc => !this.events.some(e => e.incId === inc.id))) this.syncEvents();
    }
    fromRadio(t, rec) {
        if (this._own || !rec) return;
        this.ensureEvents();
        const k = rec.kind || "", lv = rec.level || "info", src = rec.src || "";
        let ch = "indiv", key = null, merge = 0;
        const ev = this.eventForTrain(t);
        /* ★緊急列車無線に入れるのは、実際の輸送障害 (game.incidents) の当該列車の交信と防護無線だけ。
             輸送障害として扱っていない日常の連絡 (線路支障・落とし物・ホームの非常ボタンなど) は、
             重要度が高くても個別列車無線にする (利用者の指摘 2026-12)。 */
        const ownInc = this.events.find(e => e.kind === "incident" && e.phase !== "終結" && e.inc && e.inc.train === t &&
                                             this.game.incidents && this.game.incidents.active.indexOf(e.inc) >= 0);
        if (/輸送障害/.test(k)) ch = "emg";
        else if (k === "防護無線") { ch = "emg"; key = "radio:" + (ev ? ev.id : ""); merge = 3600; }
        else if (k === "見合わせ") { ch = "indiv"; key = "susp:" + (ev ? ev.id : ccLineKey(t.trackId)); merge = 3600; }
        else if (k === "照会") { ch = "routine"; key = "inq:" + rec.title; }
        else if (lv === "critical") ch = ownInc ? "emg" : "indiv";
        else if (lv === "info" && /現場/.test(src)) { ch = "routine"; key = "field:" + k + ":" + (rec.line || ""); }
        else if (/自動/.test(src)) { key = "auto:" + k + ":" + (ev ? ev.id : rec.line || ""); merge = 600; }
        const title = key && /^(susp|radio):/.test(key)
            ? (k === "防護無線" ? "防護無線を受信して停止した列車" : "運転見合わせで停車中の列車の状況報告")
            : (rec.title || k);
        this.push({ ch: ch, kind: k, title: title, text: (rec.lines[0] || {}).text || "", level: lv, src: src || "現場",
                    line: rec.line, trainNos: [rec.no], ev: ev ? ev.id : null, key: key, merge: merge, rec: rec });
    }

    /** 全体連絡・関係箇所の交信 (RadioDesk.bc) を分類して積む */
    fromBroadcast(rec) {
        if (this._own || !rec) return;
        this.ensureEvents();
        let ch;
        const ev = this.events.find(e => e.incId && rec.group === e.incId) || null;
        // 緊急全体連絡は、実際の輸送障害の第1報・防護無線・地震だけ
        if (rec.scope !== "全体") ch = "liaison";
        else if (/解除|再開|終了/.test(rec.kind)) ch = "notice";
        else if ((ev && rec.level === "critical") || /第1報|地震 \(緊急|防護無線/.test(rec.kind)) ch = "alert";
        else ch = "notice";
        this.push({ ch: ch, kind: rec.kind, title: rec.title, text: (rec.lines[0] || {}).text || "", level: rec.level,
                    src: rec.src, line: rec.line, ev: ev ? ev.id : null, rec: rec });
    }

    /** 運転指令ログの帯 (自動の運転整理を含む) から、判断と理由を取り込む */
    fromBanner(msg) {
        if (!msg) return;
        const m = /【([^】]+)】\s*(.*)$/.exec(msg);
        if (!m) return;
        const kind = m[1], body = m[2];
        if (!/運転整理|運休|区間運休|運転取りやめ|直通運転中止|種別変更|入区手配|自動再開|振替|運転再開/.test(kind)) return;
        const why = (body.match(/([^、。]{2,50}?)(?:の)?ため/) || [])[1] || "";
        const ev = this.eventForText(body);
        const item = { at: this.now(), kind: kind, text: body, why: why || "運転整理の決まり", ev: ev ? ev.id : null };
        this.explain.push(item);
        if (this.explain.length > 300) this.explain.shift();
        if (ev) {
            const topic = /特急/.test(body) ? "express" : (/直通/.test(kind) ? "through" : (/区間運休|運休/.test(kind) ? "frequency" : "turnback"));
            this.logPolicy(ev, topic, "実施", body, why ? why + "のため (自動の運転整理)" : "自動の運転整理の決まりによる", "自動の運転整理");
        }
    }

    eventForTrain(t) {
        if (!t) return null;
        const act = this.events.filter(e => e.phase !== "終結" && e.kind === "incident");
        const k = ccLineKey(t.trackId);
        return act.find(e => e.inc && e.inc.train === t) || act.find(e => e.lineKey === k) || null;
    }
    eventForText(s) {
        const act = this.events.filter(e => e.phase !== "終結" && e.kind === "incident");
        return act.find(e => e.place && s.indexOf(e.place) >= 0) ||
               act.find(e => e.stations && e.stations.some(n => n && s.indexOf(n) >= 0)) ||
               (act.length === 1 ? act[0] : null);
    }

    // ============================================================== 交信を書く (時間をかけて続くもの)
    /**
     * 交信を始める。o = { ch, kind, title, level, ev, line, t (列車。無ければ関係箇所の交信), scope, key,
     *                     steps:[{ s (始まりからの秒), role, who, text }] }
     * 最初の行で記録を作り、あとの行は時刻が来たら同じ記録に足す。
     */
    talk(o) {
        if ((o.ch === "emg" || o.ch === "alert") && !o.ev) o.ch = o.ch === "emg" ? "indiv" : "notice";
        const st = { o: o, at0: this.now(), idx: 0, rec: null, item: null };
        this.talks.push(st);
        this.stats.talks++;
        this.stepTalk(st);
        return st;
    }
    stepTalk(st) {
        const now = this.now(), o = st.o;
        const rl = this.rl();
        if (!rl) { st.done = true; return; }
        while (st.idx < o.steps.length) {
            const s = o.steps[st.idx];
            if ((s.s || 0) > now - st.at0) break;
            const text = typeof s.text === "function" ? s.text() : s.text;
            st.idx++;
            if (!text) continue;
            const line = { role: s.role || "cmd", who: s.who || "指令", text: text };
            if (!st.rec) {
                this._own++;
                try {
                    if (o.t && this.game.getTrain(o.t.id)) {
                        st.rec = rl.add(o.t, { kind: o.kind, title: o.title, level: o.level || "info", src: o.src || "総合指令", lines: [line] });
                    } else {
                        const d = this.desk();
                        if (d) st.rec = d.bc({ kind: o.kind, title: o.title, level: o.level || "info", scope: o.scope || "関係箇所",
                                               group: o.group || (o.ev ? o.ev.incId || o.ev.id : ""), line: o.line || "", lines: [line] });
                    }
                } finally { this._own--; }
                if (!st.rec) { st.done = true; return; }
                st.item = this.push({ ch: o.ch, kind: o.kind, title: o.title, text: text, level: o.level || "info", src: o.src || "総合指令",
                                      line: o.line || st.rec.line || "", trainNos: o.t ? [o.t.trainNo] : (o.trainNos || []),
                                      ev: o.ev ? o.ev.id : null, rec: st.rec, key: o.key || null, merge: o.merge || 0 });
                if (o.ev) this.evLog(o.ev, `${o.kind}: ${o.title}`, o.ch);
            } else {
                rl.append(st.rec, [line]);
                if (st.item) {
                    st.item.lastAt = now;
                    if (o.reNotify) st.item.renotify = now;
                }
            }
        }
        if (st.idx >= o.steps.length) st.done = true;
    }

    // ============================================================== 判断待ち
    /**
     * d = { kind, title, text, ev, facts:[[項目, 値]], options:[{ key, label, hint }], rec (推奨), reason (推奨の理由),
     *       limit, apply(key, by, d) , trainNos }
     */
    addDecision(d) {
        const now = this.now();
        d.id = "D" + (++this.dseq);
        d.at = now;
        d.limit = Math.max(15, d.limit || CC_DECISION_LIMIT);
        d.deadline = now + d.limit;
        this.decisions.push(d);
        this.stats.decisions++;
        this.push({ ch: d.ch || "indiv", kind: "判断待ち", title: d.title, text: d.text, level: "important",
                    ev: d.ev ? d.ev.id : null, trainNos: d.trainNos || [], src: "総合指令" });
        return d;
    }
    decide(id, key, by) {
        const i = this.decisions.findIndex(d => d.id === id);
        if (i < 0) return { ok: false, msg: "その判断はすでに処理されています。" };
        const d = this.decisions[i];
        this.decisions.splice(i, 1);
        const opt = d.options.find(o => o.key === key) || d.options.find(o => o.key === d.rec) || d.options[0];
        let msg = "";
        try { msg = d.apply ? (d.apply(opt.key, by, d) || "") : ""; } catch (e) { console.error("判断の処理に失敗しました", e); }
        const rec = { id: d.id, at: d.at, doneAt: this.now(), kind: d.kind, title: d.title, choice: opt.label, by: by,
                      recommended: d.rec === opt.key, reason: d.reason || "", facts: d.facts || [], ev: d.ev ? d.ev.id : null };
        this.decided.unshift(rec);
        if (this.decided.length > 200) this.decided.pop();
        if (by !== "指令") this.stats.autoDecided++;
        if (d.ev) this.evLog(d.ev, `判断「${d.title}」→ ${opt.label} (${by})`, "decision");
        return { ok: true, msg: msg || `${d.title}: ${opt.label}` };
    }

    // ============================================================== 毎Tick
    tick() {
        const now = this.now();
        if (now < this.next) return;
        this.next = now + CC_TICK;
        const safe = (name, fn) => { try { fn(); } catch (e) { console.error("総合指令: " + name + " に失敗しました", e); } };
        safe("事象", () => this.syncEvents());
        this.events.forEach(ev => safe("事象の進行", () => this.stepEvent(ev)));
        this.talks.forEach(st => safe("交信", () => this.stepTalk(st)));
        this.talks = this.talks.filter(st => !st.done && now - st.at0 < 4 * 3600);
        safe("照会", () => this.stepLiaisons());
        // 期限の来た判断は、別の指令員が推奨どおりに処理する
        this.decisions.filter(d => now >= d.deadline).forEach(d => safe("判断の代行", () => this.decide(d.id, d.rec, "他の指令員 (代行)")));
        safe("抑止の見回り", () => this.watchHolds());
        // 降車誘導のために掛けた隣の線路の見合わせを、時間が来たら解く
        (this.evacs || []).filter(x => now >= x.until).forEach(x => {
            x.recs.forEach(r => { const a = this.game.trackMgr.manualSuspensions; const i = a.indexOf(r); if (i >= 0) a.splice(i, 1); });
            x.done = true;
        });
        if (this.evacs) this.evacs = this.evacs.filter(x => !x.done);
        if (now >= this.nextConn) { this.nextConn = now + CC_CONN_SCAN; safe("乗換接続", () => this.scanConnections()); }
        if (now >= this.nextHeld) { this.nextHeld = now + 30; safe("長時間抑止", () => this.scanHeld()); }
        if (now >= this.nextFreight) { this.nextFreight = now + 30; safe("貨物", () => this.scanFreight()); }
        if (now >= this.nextRoutine) { this.nextRoutine = now + 60; safe("通常申告", () => this.routineReports()); }
        if (now >= this.nextFc) { this.nextFc = now + 60; safe("予測", () => { this.forecastCache = this.computeForecast(); this.tasksCache = this.computeTasks(); }); }
    }

    // ============================================================== 事象
    syncEvents() {
        const g = this.game, now = this.now();
        (g.incidents ? g.incidents.active : []).forEach(inc => {
            if (inc.type && inc.type.family === "major" && !inc.trackId) return;
            if (!this.events.some(e => e.incId === inc.id)) this.newIncidentEvent(inc);
        });
        // 他社線の運転見合わせ (振替輸送の受託) も他線区の事象として持つ
        const d = this.desk();
        const ext = d && d.ext;
        if (ext && !this.events.some(e => e.kind === "external" && e.group === ext.group)) this.newExternalEvent(ext);
        // 終わった事象は少し残してから捨てる
        this.events = this.events.filter(e => !(e.phase === "終結" && now - (e.closedAt || now) > 6 * 3600));
    }

    newIncidentEvent(inc) {
        const g = this.game, now = this.now();
        const fam = CC_FAMILY[inc.type.family] || CC_FAMILY_DEFAULT;
        const stIdx = ccStIdx(g, inc.trackId, inc.index);
        const lineKey = ccLineKey(inc.trackId);
        const pos = (typeof deskPos === "function") ? deskPos(g, inc.trackId, inc.index, inc.train ? inc.train.dir : 1) : { short: inc.place, text: inc.place };
        const ev = {
            id: "E" + (++this.eseq), kind: "incident", incId: inc.id, inc: inc,
            name: inc.type.name, scenario: inc.scenario || "", family: inc.type.family || inc.type.id, famLabel: fam.label,
            place: inc.place, posText: pos.text || inc.place, trackId: inc.trackId, index: inc.index, stIdx: stIdx,
            lineKey: lineKey, lineName: ccLineName(lineKey, inc.trackId, stIdx), desk: ccDeskOf(inc.trackId, stIdx),
            trainNo: inc.trainNo || "", startedAt: inc.startedAt || now, phase: "初動", phaseLog: [{ at: now, phase: "初動" }],
            est: { known: false, text: "見込み立たず (現場の確認中)", lo: null, hi: null, history: [] },
            policy: {}, policyLog: [], timeline: [], related: [], relatedAt: 0, f: {}, deptAt: {},
            partners: [], stations: [pos.prev, pos.next, pos.atSt].filter(Boolean), held: [], interact: []
        };
        this.events.push(ev);
        this.stats.events++;
        this.evLog(ev, `${ev.name}${ev.scenario ? " (" + ev.scenario + ")" : ""} 発生 — ${ev.posText}`, "phase");
        // 直通運転の相手
        ev.partners = CC_THROUGH.filter(p => {
            if (p.a !== lineKey && p.b !== lineKey) return false;
            if (lineKey !== "main") return true;
            const ji = STATION_MAP[p.at];
            return ji !== undefined && stIdx !== undefined && Math.abs(ji - stIdx) <= 12;
        });
        // 同時に起きているほかの事象との関わり (同じ線区・直通でつながる線区)
        this.events.filter(o => o !== ev && o.phase !== "終結").forEach(o => {
            const linked = o.lineKey === ev.lineKey || ev.partners.some(p => p.a === o.lineKey || p.b === o.lineKey);
            if (!linked) return;
            const txt = `${o.name} (${o.place}) と同じ${o.lineKey === ev.lineKey ? "線区" : "直通の系統"}で発生。折返し駅・車両・乗務員の手配が重なるため、方針をあわせて調整する`;
            ev.interact.push({ ev: o.id, text: txt });
            o.interact.push({ ev: ev.id, text: `${ev.name} (${ev.place}) が${o.lineKey === ev.lineKey ? "同じ線区" : "直通先"}で発生。方針の見直しが必要` });
            this.evLog(o, `別の事象 ${ev.name} (${ev.place}) が関係する線区で発生`, "interact");
        });
        this.evInitial(ev);
        return ev;
    }

    newExternalEvent(ext) {
        const now = this.now();
        const o = ext.o || {};
        const ev = {
            id: "E" + (++this.eseq), kind: "external", group: ext.group, ext: ext,
            name: `${o.line || "他社線"} 運転見合わせ`, scenario: ext.cz || "", family: "external", famLabel: "他線区の輸送障害",
            place: ext.sec || "", posText: `${o.line || ""} ${ext.sec || ""}`, lineKey: "external", lineName: o.line || "他社線",
            desk: "sales", startedAt: ext.at || now, phase: "支障中", phaseLog: [{ at: now, phase: "支障中" }],
            est: { known: true, text: `${ccClock(ext.eta)}ごろ (${o.line || "他社"}の発表)`, lo: ext.eta - 600, hi: ext.eta + 600, history: [] },
            policy: {}, policyLog: [], timeline: [], related: [], f: {}, deptAt: {}, partners: [], stations: (ext.sts || []).slice(), held: [], interact: []
        };
        this.events.push(ev);
        this.stats.events++;
        this.evLog(ev, `${ev.name} (${ev.scenario}) — 振替輸送の受託を要請された`, "phase");
        const sts = (ext.sts || []).join("・");
        this.setPolicy(ev, "transfer", "決定", `${o.line || "他社線"}の振替輸送を受託 (${sts}駅で案内)`, "他社線の運転見合わせ。振替輸送の要請を受けた", "営業指令");
        this.setPolicy(ev, "stations", "決定", `${sts}駅で旅客の集中に備え、改札・ホームの案内を強化。混雑が続く場合は入場規制を検討`, "振替輸送で乗換客が集中するため", "指令");
        const busy = (this.now() / 3600) % 24 >= 7 && (this.now() / 3600) % 24 < 20;
        this.setPolicy(ev, "frequency", busy ? "検討中" : "決定",
            busy ? `振替客の多い区間の増結・臨時列車の設定を検討 (車両指令に予備車を照会中)` : "夜間・閑散時間のため増発は行わない",
            busy ? "日中の振替輸送で輸送力が不足するおそれ" : "振替客が少ない時間帯", "指令");
        this.talk({ ch: "liaison", kind: "関係箇所", title: `他社線 ${o.line || ""} 見合わせ — 振替輸送の受託・旅客集中への対応`, level: "important", ev: ev,
            steps: [
                { s: 0, role: "other", who: "営業指令", text: `${o.line || "他社線"}が${ext.sec || ""}で運転を見合わせています (${ext.cz || ""})。振替輸送の受託をお願いします。${sts}駅で旅客の集中が見込まれます。` },
                { s: 30, role: "cmd", who: "指令", text: `指令了解。振替輸送を受託します。${sts}駅には、ホームの監視と案内の強化を指示します。混雑状況は15分ごとに報告してください。` },
                { s: 90, role: "station", who: `${ccSt((ext.sts || [])[0])}駅`, text: `${ccSt((ext.sts || [])[0])}駅です。振替のお客様が増えています。現在、改札付近に滞留はありません。引き続き監視します。` },
                { s: 150, role: "other", who: "車両指令", text: busy ? "車両指令です。予備車は宮原・向日町に各1本あります。増結・臨時列車が必要なら連絡してください。" : "車両指令です。夜間のため予備車の手配は行いません。" }
            ] });
        return ev;
    }

    /** 事象の記録 (時系列) */
    evLog(ev, text, kind) {
        if (!ev) return;
        ev.timeline.push({ at: this.now(), text: text, kind: kind || "" });
        if (ev.timeline.length > 300) ev.timeline.shift();
    }
    setPhase(ev, ph) {
        if (ev.phase === ph) return;
        ev.phase = ph;
        ev.phaseLog.push({ at: this.now(), phase: ph });
        this.evLog(ev, "段階: " + ph, "phase");
    }

    /**
     * 方針を決める・変える。同じ内容なら何もしない。
     *   topic … section / turnback / frequency / through / express / freight / transfer / rolling / crew / stations / eta / resume / normal
     *   status … 検討中 / 決定 / 実施 / 変更 / 完了 / 取消
     * 決まっていた内容が変わったら「方針の変更」として、訂正の全体連絡を出す。
     */
    setPolicy(ev, topic, status, text, reason, by, opt) {
        const cur = ev.policy[topic];
        if (cur && cur.text === text && cur.status === status) return cur;
        /* 数 (本数・分) が変わっただけなら方針は変わっていない。中身をその場で書き換え、訂正の連絡は出さない
           (以前は「折返し 3本 → 4本」のたびに訂正の全体連絡が出て、1つの事象で何十回も訂正していた) */
        const norm = (x) => String(x).replace(/[0-9０-９]+/g, "#");
        if (cur && cur.status === status && norm(cur.text) === norm(text)) { cur.text = text; cur.reason = reason || cur.reason; return cur; }
        const o = opt || {};
        const changed = !!(cur && (cur.status === "決定" || cur.status === "実施") && cur.text !== text && status !== "完了");
        const p = { topic: topic, status: changed && status === "決定" ? "変更" : status, text: text, reason: reason || "", by: by || "指令",
                    at: this.now(), prev: cur ? cur.text : null, prevStatus: cur ? cur.status : null, executed: !!o.executed };
        ev.policy[topic] = p;
        ev.policyLog.push(p);
        if (ev.policyLog.length > 200) ev.policyLog.shift();
        this.stats.policy++;
        if (changed && !o.quiet) this.announceChange(ev, p, cur);
        return p;
    }
    /** 既存の自動の運転整理の実施を、方針の履歴に足す (いまの方針は上書きしない) */
    logPolicy(ev, topic, status, text, reason, by) {
        const p = { topic: topic, status: status, text: text, reason: reason, by: by, at: this.now(), prev: null, auto: true, executed: true };
        ev.policyLog.push(p);
        if (ev.policyLog.length > 200) ev.policyLog.shift();
        (ev.autoActs || (ev.autoActs = [])).push(p);
        if (ev.autoActs.length > 60) ev.autoActs.shift();
    }
    announceChange(ev, p, prev) {
        const topic = CC_POLICY_TOPICS[p.topic] || p.topic;
        const d = this.desk();
        if (!d) return;
        this._own++;
        let rec = null;
        try {
            rec = d.bc({ kind: "運転整理方針 変更", title: `方針変更 (${topic}) ${ev.lineName} ${ev.place}`, level: "important", scope: "全体",
                         group: ev.incId || ev.id, line: ev.lineName,
                         lines: d.allCall(`${ev.lineName}の${ev.name}に伴う運転整理について、先ほどの連絡を訂正します。` +
                                          `${topic}は「${prev.text}」としていましたが、「${p.text}」に変更します。理由: ${p.reason}。各列車・各駅は変更後の内容で取り扱ってください。`,
                                          { area: ev.lineName }) });
        } finally { this._own--; }
        if (rec) this.push({ ch: "notice", kind: "訂正連絡", title: `方針変更: ${topic} — ${ev.lineName}`, text: p.text, level: "important",
                             src: "総合指令", line: ev.lineName, ev: ev.id, rec: rec });
    }

    /** 進行 */
    stepEvent(ev) {
        if (ev.phase === "終結") return;
        if (ev.kind === "external") return this.stepExternal(ev);
        const g = this.game, now = this.now(), inc = ev.inc;
        const active = !!(inc && g.incidents && g.incidents.active.indexOf(inc) >= 0);
        if (active) {
            const el = now - ev.startedAt;
            const ratio = Math.max(0, Math.min(1, 1 - (inc.timer || 0) / (inc.totalSec || 1)));
            ev.ratio = ratio;
            if (!ev.f.related && el >= 20) { ev.f.related = true; this.evRelated(ev, true); }
            if (!ev.f.liaison && el >= 45) { ev.f.liaison = true; this.evLiaison(ev); }
            if (ev.f.related && now - ev.relatedAt >= 120) this.evRelated(ev, false);
            this.evDepts(ev, ratio);
            this.evEstimate(ev, ratio, el);
            this.evPolicy(ev);
            if (ev.phase === "初動" && el >= 180) this.setPhase(ev, "支障中 (復旧作業)");
            return;
        }
        if (!ev.f.resumed) { ev.f.resumed = true; this.evResume(ev); return; }
        this.evNormalize(ev);
    }

    // ---------------------------------------------------------- 初動
    evInitial(ev) {
        const g = this.game, inc = ev.inc, t = inc.train;
        const fam = CC_FAMILY[ev.family] || CC_FAMILY_DEFAULT;
        // 見合わせ区間・当該列車の扱い
        const sec = this.sectionText(ev);
        ev.sectionText = sec.text;
        ev.stations = ev.stations.concat(sec.stations).filter((x, i, a) => x && a.indexOf(x) === i);
        if (sec.text) this.setPolicy(ev, "section", "決定", sec.text, `${ev.name}の現場を含む区間。${inc.type.radio ? "防護無線を発報。" : ""}安全の確認がとれるまで列車を入れない`, "指令");
        else this.setPolicy(ev, "section", "決定", `見合わせは行わない。当該列車 ${ev.trainNo || ""} のみ ${ev.posText} で抑止、後続列車は続行で運転`,
                            `${ev.name}は当該列車だけの支障。線路・設備に支障はない`, "指令");
        this.setPolicy(ev, "eta", "検討中", "見込み立たず (現場の確認中)", "現場からの第一報の段階で、状況が分からない", "指令");
        if (sec.text) this.setPolicy(ev, "turnback", "検討中", "折返し運転の要否を検討中 (候補: " + (this.turnCandidates(ev).join("・") || "—") + ")",
                                     "復旧の見込みが分かるまで決められない", "指令");
        if (this.onFreightRoute(ev)) this.setPolicy(ev, "freight", "検討中", "支障区間を通る貨物列車の扱いを JR貨物と協議中 (当面 ターミナルで出発抑止)",
                                                    "支障区間に貨物列車が入ると長時間 駅間で止まる", "指令");
        // 当該列車からの状況報告 (緊急列車無線)
        if (t && g.getTrain(t.id)) {
            const crew = (typeof radioCrewName === "function") ? radioCrewName(t) : (t.trainNo + " 運転士");
            const load = ccLoad(g, t);
            const cars = ccCars(t);
            const pas = ccCarries(t);
            const sev = ccH("sev:" + inc.id);
            const sc = ccScene(g, t);
            const seed = ev.id + t.trainNo;
            const famKey = (k) => CC_PHR[k + ":" + ev.family] ? k + ":" + ev.family : k + ":*";
            const objs = ["自転車", "倒木の枝", "置き石のような石", "段ボール", "鉄製の板", "シカ"];
            const pv = { no: t.trainNo, pos: ev.posText, name: ev.name, radio: inc.type.radio ? "防護無線を発報しました。" : "",
                         car: 1 + Math.floor(ccH(seed + "car") * cars), obj: ccPick(seed + "obj", objs), who: crew };
            const inside = ccP("inside", seed, { pas: pas, load: ccLoadText(load) + (sc.rush ? "、通勤のお客様で混み合っています" : ""),
                                                 inj: ccP(famKey("inj"), seed, pv) });
            const hvacTxt = !pas ? "" : (fam.noPower ? `停電のため${ccHvac()}が止まっています。車内の温度に注意します。` : `${ccHvac()}は正常です。`);
            const steps = [
                { s: 0, role: "crew", who: crew, text: ccP(famKey("first"), seed, pv) },
                { s: 12, role: "cmd", who: "指令", text: ccP("confirm", seed, Object.assign({ q: ccP(famKey("q"), seed, pv) }, pv)) },
                { s: 70, role: "crew", who: crew, text: ccP("detail", seed, { who: crew, cars: cars, veh: ccFill(ccP(famKey("veh"), seed, pv), pv),
                                                                             inside: inside, inside2: inside.replace(/^車内は?、?/, ""), hvac: hvacTxt }) },
                { s: 90, role: "cmd", who: "指令", text: ccP("arrange", seed, { who: crew, depts: fam.depts.map(k => ccDeskName(k)).join("・"),
                                                                               pas: pas ? ccP("arrangePas", seed) : "" }) }
            ];
            if (sc.wx === "雨" && ccH(seed + "wx") < 0.6) steps.push({ s: 110, role: "crew", who: crew, text: `${crew}です。雨が強いので、外に出ての確認は足元に注意して行います。` });
            this.talk({ ch: "emg", kind: "当該列車 状況報告", title: `${t.trainNo} 状況報告 (${ev.name})`, level: "critical", ev: ev, t: t, steps: steps, reNotify: true });
        }
        // 駅への事故発生の連絡
        const sts = ev.stations.slice(0, 2);
        sts.forEach((s, i) => {
            const v = { st: s, center: RADIO_CENTER, pos: ev.posText, name: ev.name, what: sec.text ? sec.text + "で運転を見合わせます。" : "当該列車を抑止しています。" };
            this.talk({ ch: "liaison", kind: "駅への連絡", title: `${s}駅へ ${ev.name}の発生連絡`, level: "important", ev: ev, line: ev.lineName,
                steps: [
                    { s: 30 + i * 20, role: "cmd", who: "指令", text: ccP("stCall", ev.id + s, v) },
                    { s: 55 + i * 20, role: "station", who: `${s}駅`, text: ccP("stAck", ev.id + s, v) }
                ] });
        });
    }

    /** 見合わせ区間の書き出し */
    sectionText(ev) {
        const g = this.game, inc = ev.inc;
        if (!inc.suspensions || !inc.suspensions.length) {
            if (inc.faults && inc.faults.length) {
                const f = inc.faults[0];
                const a = ccStToward(g, f.trackId, f.start, -1), b = ccStToward(g, f.trackId, f.end, 1);
                const st = [a && a.name, b && b.name].filter(Boolean);
                return { text: `${st.join("〜")}間 信号の故障区間 (代用閉塞・徐行で運転)`, stations: st };
            }
            return { text: "", stations: [] };
        }
        const s0 = inc.suspensions[0];
        const a = ccStToward(g, s0.trackId, s0.start, -1), b = ccStToward(g, s0.trackId, s0.end, 1);
        const st = [a && a.name, b && b.name].filter(Boolean);
        const both = inc.suspensions.length >= 2;
        return { text: `${st.join("〜")}間 ${both ? "上下線" : (/Up/.test(s0.trackId) ? "上り線" : "下り線")} 運転見合わせ`, stations: st };
    }

    /** 折返し運転の候補の駅 (支障区間の両側で、配線で折り返せる駅) */
    turnCandidates(ev) {
        const g = this.game, inc = ev.inc, out = [];
        if (!inc || !inc.suspensions || !inc.suspensions.length) return out;
        const s0 = inc.suspensions[0];
        [[s0.start, -1], [s0.end, 1]].forEach(([from, d]) => {
            let idx = from;
            for (let n = 0; n < 6; n++) {
                const st = ccStToward(g, s0.trackId, idx, d, UNITS_PER_STATION * 4);
                if (!st) break;
                let ok = false;
                try { ok = canReverseAtDir(st.name, -d); } catch (e) { ok = false; }   // 支障へ向かって着く向き (-d) で折り返せるか
                if (ok) { if (out.indexOf(st.name) < 0) out.push(st.name); break; }
                idx = st.index;
            }
        });
        return out;
    }
    /** その線区でいま実際に手前の折り返しをしている駅 (既存の運転整理の結果) */
    observedTurns(ev) {
        const set = {};
        this.game.trains.forEach(t => {
            if (!t.shortTurnAt || t.state === "finished") return;
            if (ccLineKey(t.trackId) !== ev.lineKey) return;
            set[t.shortTurnAt] = (set[t.shortTurnAt] || 0) + 1;
        });
        return set;
    }

    // ---------------------------------------------------------- 周辺列車
    /** 支障区間のまわりの列車を、役割 (当該・支障区間内・先行・後続・対向) ごとに抜き出す */
    relatedTrains(ev) {
        const g = this.game, inc = ev.inc;
        const tracks = (typeof parallelTracks === "function") ? parallelTracks(inc.trackId) : [inc.trackId];
        let s = inc.index - 2, e = inc.index + 2;
        (inc.suspensions || []).forEach(r => { s = Math.min(s, r.start); e = Math.max(e, r.end); });
        const R = UNITS_PER_STATION * 4;
        const d0 = inc.train ? inc.train.dir : 0;
        const out = [];
        g.trains.forEach(t => {
            if (!t || !t.trainNo || t.state === "finished" || t.state === "in_depot") return;
            if (tracks.indexOf(t.trackId) < 0) return;
            const i = t.currBlockIndex;
            let role = null;
            if (inc.train === t) role = "当該";
            else if (i >= s && i <= e) role = "支障区間内";
            else if (t.dir === 1 && i < s && s - i <= R) role = d0 === 1 ? "後続" : (d0 === -1 ? "対向" : "接近");
            else if (t.dir === -1 && i > e && i - e <= R) role = d0 === -1 ? "後続" : (d0 === 1 ? "対向" : "接近");
            else if (t.dir === 1 && i > e && i - e <= R) role = d0 === 1 ? "先行" : "通過済み";
            else if (t.dir === -1 && i < s && s - i <= R) role = d0 === -1 ? "先行" : "通過済み";
            if (!role) return;
            const dist = Math.min(Math.abs(i - s), Math.abs(i - e));
            out.push({ t: t, role: role, dist: dist });
        });
        const order = { "当該": 0, "支障区間内": 1, "対向": 2, "後続": 3, "接近": 3, "先行": 4, "通過済み": 5 };
        return out.sort((a, b) => (order[a.role] - order[b.role]) || (a.dist - b.dist));
    }

    /** 列車ごとの状況と、指令の判断 (実際の状態から書く) */
    trainSituation(ev, x) {
        const g = this.game, t = x.t, inc = ev.inc;
        const here = ccHere(g, t);
        const stopped = t.state === "holding" || t.state === "stopped";
        const where = here ? here + "駅" : ccWhere(g, t);
        const pas = ccCarries(t);
        let state, act, safe = false;
        if (x.role === "当該") {
            state = `${where}で停車 (${ev.name})`;
            act = "現場の処置が終わるまで待機。車両の点検の結果で運転継続・回送を判断";
        } else if (x.role === "支障区間内") {
            state = stopped ? `${where}で停車中` : `${where}を走行中`;
            act = here ? "駅で抑止 (ドアを開けて待機。お客様には他の交通機関も案内)"
                       : "駅間で停車。車内の状況を確認し、長引けば旅客救済を検討";
        } else if (x.role === "後続" || x.role === "接近") {
            if (t.shortTurnAt) { state = `${t.shortTurnAt}駅で折返しの手配済み`; act = `${t.shortTurnAt}駅で運転を打ち切り、折り返す (運転整理)`; }
            else if (stopped && here) { state = `${here}駅で抑止中`; act = "見合わせ区間の手前の駅で抑止 (駅間に出さない)"; }
            else if (stopped) { state = `${where}で停車中`; act = "前方の列車に続いて停車。次の駅に入れしだい駅で抑止"; }
            else {
                const nx = (typeof trainStationsAhead === "function") ? (trainStationsAhead(g, t, 2) || []).filter(n => n !== here)[0] : "";
                state = `${where}を走行中`; act = nx ? `次の${nx}駅で抑止の見込み` : "見合わせ区間の手前で抑止";
            }
        } else if (x.role === "対向") {
            if (g.radioStops && g.radioStops(t)) { state = `${where}で防護無線により停止`; act = "発報の解除まで停止。解除後は現場付近を 15km/h 以下の注意運転"; }
            else if (inc.suspensions && inc.suspensions.length) { state = stopped ? `${where}で停車中` : `${where}を走行中`; act = "対向線も見合わせ区間。手前の駅で抑止"; }
            else { state = `${where}を走行中`; act = "現場付近は注意運転 (25km/h 以下) で通過。異常があれば直ちに報告"; safe = true; }
        } else if (x.role === "先行") {
            state = `${where}を走行中`; act = "運転継続 (支障区間の外)。現場通過時に異常の有無を報告"; safe = true;
        } else {
            state = `${where}を走行中`; act = "運転継続 (現場を通過済み)"; safe = true;
        }
        return { no: t.trainNo, id: t.id, type: t.type, dest: t.dest, role: x.role, state: state, act: act, safe: safe,
                 pas: pas, load: pas ? Math.round(ccLoad(g, t) * 100) : 0, delay: Math.round((t.delayTime || 0) / 60),
                 freight: ccIsFreight(t), express: ccIsExpress(t), where: where, inStation: !!here };
    }

    evRelated(ev, first) {
        const g = this.game, now = this.now();
        ev.relatedAt = now;
        const list = this.relatedTrains(ev).slice(0, 18);
        const prev = {};
        ev.related.forEach(r => { prev[r.id] = r; });
        ev.related = list.map(x => this.trainSituation(ev, x));
        // 指示 (無線) は、初めて関係した列車と、状況が変わった列車だけ
        let n = 0;
        list.forEach(x => {
            const s = ev.related.find(r => r.id === x.t.id);
            const p = prev[x.t.id];
            if (!s || x.role === "当該") return;
            if (p && p.act === s.act) return;
            if (n >= (first ? 6 : 3)) return;
            n++;
            this.relatedRadio(ev, x.t, s, first);
        });
        if (first) {
            const counts = {};
            ev.related.forEach(r => { counts[r.role] = (counts[r.role] || 0) + 1; });
            this.evLog(ev, "関係列車の抽出: " + Object.keys(counts).map(k => `${k} ${counts[k]}本`).join("・"), "related");
        }
    }
    relatedRadio(ev, t, s, first) {
        const crew = (typeof radioCrewName === "function") ? radioCrewName(t) : t.trainNo + " 運転士";
        const no = t.trainNo;
        let body, rb, ch = "indiv", level = "important";
        const seed = ev.id + no + s.role;
        const v = { pos: ev.posText, name: ev.name, sec: ev.sectionText || "前方区間", act: s.act.replace(/。$/, ""), who: crew };
        if (s.role === "対向" && /防護無線/.test(s.state)) {
            ch = "emg"; level = "critical";
            body = ccP("rel:radioStop", seed, v); rb = "発報中は停止、解除後 現場付近 15キロ以下";
        } else if (s.role === "支障区間内") {
            body = ccP(s.inStation ? "rel:inSpanSt" : "rel:inSpanBetween", seed, v);
            rb = s.inStation ? "当駅で抑止、ドア開けて待機" : "その場で停車、車内状況を報告";
            if (!s.inStation) { ch = "emg"; level = "critical"; }
        } else if (s.role === "後続" || s.role === "接近") {
            body = ccP("rel:follow", seed, v); rb = s.act.replace(/。$/, "");
        } else if (s.role === "対向") {
            body = ccP("rel:opp", seed, v); rb = s.act;
        } else {
            body = ccP("rel:ahead", seed, v); rb = "運転継続、異状あれば報告";
        }
        const reply = s.role === "先行" && first ? ccP("rel:aheadReply", seed, v) : null;
        const cv = { center: RADIO_CENTER, no: no, read: (typeof radioReadNo === "function") ? radioReadNo(no) : "", crew: crew.slice(no.length).trim(), who: crew, rb: rb };
        const steps = [
            { s: 0, role: "cmd", who: "指令", text: ccP("call", seed, cv) },
            { s: 5, role: "crew", who: crew, text: ccP("answer", seed, cv) },
            { s: 10, role: "cmd", who: "指令", text: body + " どうぞ。" },
            { s: 20, role: "crew", who: crew, text: ccP("ack", seed, cv) + (reply ? " " + reply : "") },
            { s: 25, role: "cmd", who: "指令", text: ccP("close", seed, cv) }
        ];
        this.talk({ ch: ch, kind: `関係列車 (${s.role})`, title: `${no} ${s.role}: ${s.act}`, level: level, ev: ev, t: t, steps: steps });
    }

    // ---------------------------------------------------------- 関係箇所 (他線区指令・JR貨物・車両/乗務員/営業)
    evLiaison(ev) {
        const g = this.game, inc = ev.inc;
        const own = ccDeskName(ev.desk);
        // 他線区指令: 直通運転の受け入れ
        ev.partners.slice(0, 3).forEach((p, i) => {
            const other = p.a === ev.lineKey ? p.b : p.a;
            const odesk = ccDeskOfLine(other);
            if (odesk === ev.desk) return;
            const lanes = this.stationLanes(p.at, other);
            const ok = lanes >= 2;
            const nIn = g.trains.filter(t => t.state !== "finished" && ccLineKey(t.trackId) === other && ccCarries(t)).length;
            const v = { own: own, to: ccDeskName(odesk), line: ev.lineName, pos: ev.posText, name: ev.name, sec: ev.sectionText || "当該区間",
                        pname: p.name, at: p.at, lanes: lanes, n: Math.max(1, Math.round(nIn / 6)) };
            const ask = ccP("partnerQ", ev.id + p.at, v);
            const ans = ccP(ok ? "partnerOk" : "partnerNg", ev.id + p.at, v);
            const lia = this.ask(ev, { to: odesk, topic: "直通運転の受け入れ", q: ask, a: ans, delay: 45 + i * 25 + Math.round(ccH(ev.id + p.at) * 60) });
            ev.f["partner:" + p.at] = lia.id;
        });
        // JR貨物
        if (this.onFreightRoute(ev)) {
            const nFr = g.trains.filter(t => ccIsFreight(t) && t.state !== "finished" && ccLineKey(t.trackId) === ev.lineKey).length;
            this.ask(ev, { to: "freight", topic: "貨物列車の扱い",
                q: ccP("freightQ", ev.id, { own: own, line: ev.lineName, pos: ev.posText, name: ev.name, sec: ev.sectionText || "当該区間", n: nFr }),
                a: ccP("freightA", ev.id),
                delay: 60 + Math.round(ccH("fr" + ev.id) * 50) });
        }
        // 車両指令・乗務員指令 (見合わせのときだけ)
        if (inc.suspensions && inc.suspensions.length) {
            this.ask(ev, { to: "rolling", topic: "車両運用",
                q: ccP("rollingQ", ev.id, { line: ev.lineName, name: ev.name }),
                a: () => ccP("rollingA", ev.id, { spare: this.spareText(), depot: ev.stations[0] || "最寄り" }),
                delay: 120 + Math.round(ccH("rv" + ev.id) * 60) });
            this.ask(ev, { to: "crew", topic: "乗務員運用",
                q: ccP("crewQ", ev.id, { line: ev.lineName, name: ev.name }),
                a: () => ccP("crewA", ev.id, { st: ev.stations.slice(0, 2).join("・") || "最寄りの駅" }),
                delay: 150 + Math.round(ccH("cr" + ev.id) * 90) });
        }
    }

    /** 照会と回答 (回答までは未解決事項に出す。遅いときは再確認を入れる) */
    ask(ev, o) {
        const now = this.now();
        const lia = { id: "L" + (++this.dseq), ev: ev ? ev.id : null, to: o.to, topic: o.topic, at: now, answerAt: now + (o.delay || 60),
                      recheckAt: now + Math.min(150, (o.delay || 60) * 0.7), done: false, rechecked: false };
        this.liaisons.push(lia);
        const st = this.talk({ ch: "liaison", kind: "関係箇所", title: `${ccDeskName(o.to)}: ${o.topic}`, level: "important", ev: ev, line: ev ? ev.lineName : "",
            steps: [{ s: 0, role: "cmd", who: "指令", text: o.q }] });
        lia.talk = st;
        lia.a = o.a;
        lia.who = ccDeskName(o.to);
        return lia;
    }
    stepLiaisons() {
        const now = this.now(), rl = this.rl();
        this.liaisons.forEach(l => {
            if (l.done || !l.talk || !l.talk.rec) return;
            if (!l.rechecked && (l.answerAt - l.at) > 90 && now >= l.recheckAt && now < l.answerAt) {
                l.rechecked = true;
                rl.append(l.talk.rec, [{ role: "cmd", who: "指令", text: ccP("recheck", l.id, { who: l.who, topic: l.topic }) },
                                       { role: "other", who: l.who, text: ccP("recheckA", l.id, { who: l.who }) }]);
            }
            if (now >= l.answerAt) {
                l.done = true;
                const a = typeof l.a === "function" ? l.a() : l.a;
                rl.append(l.talk.rec, [{ role: "other", who: l.who, text: a }, { role: "cmd", who: "指令", text: ccP("relay_ok", l.id) + "よろしくお願いします。" }]);
                if (l.talk.item) l.talk.item.lastAt = now;
                const ev = this.events.find(e => e.id === l.ev);
                if (ev) this.evLog(ev, `${l.who}から回答: ${l.topic}`, "liaison");
            }
        });
        this.liaisons = this.liaisons.filter(l => !l.done || now - l.answerAt < 600);
    }

    /** その駅のその線区の番線の数 (ブロックのレーンの数) */
    stationLanes(st, lineKey) {
        const g = this.game;
        let best = 0;
        Object.keys(g.trackMgr.blocks).forEach(tid => {
            if (lineKey && ccLineKey(tid) !== lineKey) return;
            const blks = g.trackMgr.blocks[tid];
            const b = blks.find(x => x && x.x !== -1000 && isRealStationBlock(x) && blockStationName(x) === st);
            if (b && b.lanes) best = Math.max(best, b.lanes.length);
        });
        return best || 1;
    }
    spareText() {
        const f = this.game.fleet;
        if (!f || !f.pools) return "不明";
        const top = Object.keys(f.pools).map(k => [k, f.pools[k].length]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4);
        return top.length ? top.map(x => `${x[0]} ${x[1]}本`).join("・") : "ありません";
    }

    // ---------------------------------------------------------- 現場 (関係箇所) の進み
    evDepts(ev, ratio) {
        const fam = CC_FAMILY[ev.family] || CC_FAMILY_DEFAULT;
        fam.depts.forEach(dk => {
            const steps = CC_DEPT_STEPS[dk] || [];
            const done = ev.deptAt[dk] || 0;
            for (let i = done; i < steps.length; i++) {
                if (ratio < steps[i][0]) break;
                ev.deptAt[dk] = i + 1;
                const who = ccDeskName(dk);
                const rl = this.rl();
                const key = "dept:" + ev.id + ":" + dk;
                const it = this.byKey[key];
                const line = { role: "other", who: who, text: `${who}です。${ev.posText}: ${steps[i][1]}` };
                if (it && it.rec && rl) { rl.append(it.rec, [line]); it.lastAt = this.now(); it.count++; it.text = line.text; }
                else this.talk({ ch: "liaison", kind: "現場の進み", title: `${who}: ${ev.name}の現場対応`, level: "info", ev: ev, line: ev.lineName, key: key, merge: 7200,
                                 steps: [{ s: 0, role: "other", who: who, text: line.text }] });
                this.evLog(ev, `${who}: ${steps[i][1]}`, "dept");
            }
        });
    }

    // ---------------------------------------------------------- 見込み (幅つき、現場の報告ごとに更新)
    evEstimate(ev, ratio, el) {
        const inc = ev.inc, now = this.now();
        const fam = CC_FAMILY[ev.family] || CC_FAMILY_DEFAULT;
        const R = Math.max(60, inc.timer || 60);
        const est = ev.est;
        const phaseKey = inc.phase + ":" + (inc.announcedAt || 0);
        if (!est.known) {
            if (ratio < fam.unknown || el < 240) return;
            est.known = true;
        } else if (est.phaseKey === phaseKey && !(est.hi && now > est.hi)) {
            return;
        }
        est.phaseKey = phaseKey;
        // 幅は進むほど狭く。真の残り R の前後に、事象ごとに決まったずれ
        const width = 0.15 + 0.55 * (1 - ratio);
        const skew = (ccH("skew:" + ev.id + ":" + inc.phase) - 0.5) * 0.3;
        const lo = now + ccCeil5(Math.max(300, R * (1 - width * 0.6 + skew)));
        const hi = now + ccCeil5(Math.max(R * (1 + width + skew), (lo - now) + 600));
        const prevLo = est.lo, prevHi = est.hi;
        est.lo = lo; est.hi = hi;
        est.text = `${ccClock(lo)}〜${ccClock(hi)}ごろ`;
        const basis = this.estBasis(ev, ratio);
        est.history.push({ at: now, lo: lo, hi: hi, text: est.text, basis: basis });
        if (est.history.length > 30) est.history.shift();
        let kind = "初回";
        if (prevHi) kind = hi > prevHi + 600 ? "延長" : (hi < prevHi - 600 ? "前倒し" : "更新");
        this.setPolicy(ev, "eta", "決定", `運転再開 ${est.text} の見込み (${basis})`,
                       kind === "初回" ? "現場からの第一報で見込みが立った" : `現場の報告 (${basis}) により見込みを${kind}`, "指令", { quiet: kind === "更新" || kind === "初回" });
        this.evLog(ev, `復旧見込み (${kind}): ${est.text} — ${basis}`, "eta");
        if (kind === "延長" || kind === "初回") {
            const d = this.desk();
            if (d) {
                this._own++;
                let rec = null;
                try {
                    rec = d.bc({ kind: "運転通告", title: `復旧見込み${kind === "初回" ? "" : "の変更"} ${ev.lineName} ${ev.place}`, level: kind === "延長" ? "important" : "info", scope: "全体",
                                 group: ev.incId, line: ev.lineName,
                                 lines: d.allCall(`${ev.lineName} ${ev.place}の${ev.name}について、${basis}。運転再開は${est.text}の見込み${kind === "延長" ? "に変更します" : "です"}。` +
                                                  "見込みは現場の状況により変わることがあります。", { area: ev.lineName }) });
                } finally { this._own--; }
                if (rec) this.push({ ch: "notice", kind: "運転通告", title: `復旧見込み${kind === "延長" ? " 延長" : ""}: ${est.text} (${ev.lineName})`, text: basis, level: "important",
                                     src: "総合指令", line: ev.lineName, ev: ev.id, rec: rec });
            }
        }
    }
    estBasis(ev, ratio) {
        const fam = ev.family;
        if (fam === "jinshin") return ratio < 0.6 ? "警察の現場検証中" : (ratio < 0.85 ? "検証終了、車両の点検中" : "車両の点検を終え、線路の確認中");
        if (fam === "syaryo" || fam === "kikikosho" || fam === "door") return ratio < 0.5 ? "車両所の係員が点検中" : "応急処置を終え、自力で回送できる見込み";
        if (fam === "kasen") return ratio < 0.5 ? "電力区員が架線を点検中" : "応急処置中、試験送電の準備";
        if (fam === "shingo" || fam === "tentetsu") return ratio < 0.5 ? "信号通信区員が故障箇所を調査中" : "部品の交換中";
        if (fam === "fumikiri") return ratio < 0.5 ? "警察の検証と踏切の点検中" : "踏切の動作試験中";
        if (fam === "major") return ratio < 0.5 ? "規制値を超える状態が続いている" : "規制値を下回った。線路の巡回中";
        return ratio < 0.5 ? "現場の確認中" : "復旧作業の終盤";
    }
    /** 指令が見ている再開までの残り [秒] (見込みが無ければ null) */
    estRemain(ev) {
        if (!ev.est.known || !ev.est.lo) return null;
        return Math.max(0, (ev.est.lo + ev.est.hi) / 2 - this.now());
    }

    // ---------------------------------------------------------- 方針 (見込みと実際の状態から)
    evPolicy(ev) {
        const g = this.game, inc = ev.inc;
        const rem = this.estRemain(ev);
        const blocking = !!(inc.suspensions && inc.suspensions.length);
        const remMin = rem === null ? null : Math.round(rem / 60);
        const remTxt = remMin === null ? "見込み不明" : `再開まで約${remMin}分`;
        if (!blocking) {
            if (ev.lineKey && !ev.policy.frequency) this.setPolicy(ev, "frequency", "決定", "運転本数は変えない (遅れは続行で回復)", "線路の支障が無く、後続は続行できる", "指令");
            return;
        }
        // 折返し運転
        const cands = this.turnCandidates(ev);
        const obs = this.observedTurns(ev);
        const obsTxt = Object.keys(obs).length ? `実施中: ${Object.keys(obs).map(k => k + " " + obs[k] + "本").join("・")}` : "";
        if (rem === null) {
            // 見込みが立たないまま長い (30分) なら折返しに踏み切る
            if (this.now() - ev.startedAt >= 1800)
                this.setPolicy(ev, "turnback", "決定", `${cands.join("・") || "手前の駅"}で折返し運転${obsTxt ? " (" + obsTxt + ")" : ""}`,
                               "見込みが立たないまま30分が経過。抑止を続けると駅・駅間に列車が滞留する", "指令", { executed: !!obsTxt });
        } else if (rem >= 1800) {
            this.setPolicy(ev, "turnback", "決定", `${cands.join("・") || "手前の駅"}で折返し運転${obsTxt ? " (" + obsTxt + ")" : ""}`,
                           `${remTxt}。抑止のまま待つと、手前の駅と駅間に ${ev.related.filter(r => r.role === "後続" || r.role === "接近" || r.role === "対向").length}本以上が滞留する`, "指令", { executed: !!obsTxt });
        } else {
            this.setPolicy(ev, "turnback", "決定", "折返し運転は行わない (手前の駅で抑止して待つ)",
                           `${remTxt}。折返しの準備 (行先変更・入れ替え) より早く再開できる`, "指令");
        }
        const turning = ev.policy.turnback && /折返し運転$|折返し運転 \(/.test(ev.policy.turnback.text) && !/行わない/.test(ev.policy.turnback.text);
        // 運転本数 (折返し駅の処理能力)
        if (turning) {
            const caps = cands.map(n => [n, this.stationLanes(n, ev.lineKey)]);
            const tight = caps.filter(c => c[1] <= 1).map(c => c[0]);
            this.setPolicy(ev, "frequency", "決定",
                tight.length ? `折返し区間は運転本数を約半分に削減 (${tight.join("・")}駅は折返しが1線のため)` : "折返し区間は所定の本数で運転 (折返し駅の番線に余裕あり)",
                tight.length ? `${tight.join("・")}駅の折返しの処理能力 (1線) を超える列車が来ると、駅の手前で詰まる` : `${caps.map(c => c[0] + " " + c[1] + "線").join("・")} で折り返せる`, "指令");
            this.setPolicy(ev, "rolling", "決定", "折返しで入区予定の変わる編成は最寄りの車両所へ入れ、翌朝の出区に合わせて送り込む。予備車: " + this.spareText(),
                           "折返し運転で車両の運用がずれる", "指令");
        } else if (ev.policy.frequency && ev.policy.frequency.status !== "決定") {
            this.setPolicy(ev, "frequency", "決定", "運転本数は変えない (再開後に間隔を調整)", remTxt, "指令");
        }
        // 直通運転
        if (ev.partners.length) {
            const names = ev.partners.map(p => p.name.replace(/ \(.*\)$/, "")).join("・");
            if (rem === null || rem >= 900)
                this.setPolicy(ev, "through", "決定", `直通運転を中止 (${names})。直通列車は ${ev.partners.map(p => p.at).filter((x, i, a) => a.indexOf(x) === i).join("・")}駅で打ち切り・折返し`,
                               `${remTxt}。直通先へ遅れを広げない`, "指令");
            else this.setPolicy(ev, "through", "決定", `直通運転は継続 (${names})。境の駅で間隔を調整`, `${remTxt}。短時間のため直通を続ける`, "指令");
        }
        // 特急
        const exps = g.trains.filter(t => ccIsExpress(t) && t.state !== "finished" && t.state !== "in_depot" &&
                                          (ccLineKey(t.trackId) === ev.lineKey || ev.partners.some(p => ccLineKey(t.trackId) === p.a || ccLineKey(t.trackId) === p.b)));
        if (exps.length || ev.policy.express) {
            const names = exps.slice(0, 4).map(t => t.trainNo).join("・");
            if (rem === null || rem >= 3600)
                this.setPolicy(ev, "express", "決定", `特急は区間運休・運転取りやめ (支障区間を通る列車)。${names ? "走行中: " + names + "。" : ""}後続の特急は始発駅で取りやめを判断`,
                               `${remTxt}。特急を途中駅で長時間抑止すると、折返しの運用と車両の送り込みが崩れる`, "指令");
            else this.setPolicy(ev, "express", "決定", `特急は手前の主要駅で抑止し、再開後は優先して通す${names ? " (" + names + ")" : ""}`,
                               `${remTxt}。運休より抑止の方が影響が小さい`, "指令");
        }
        // 貨物
        if (this.onFreightRoute(ev)) {
            const held = this.freightHeld.filter(h => h.ev === ev.id).length;
            const gated = Object.values(this.freightGateLog).filter(x => x.ev === ev.id && !x.released).length;
            if (rem !== null && rem >= 5400)
                this.setPolicy(ev, "freight", "決定", `貨物列車は支障区間を通るものを運休の方向で JR貨物と協議。ターミナル出発抑止 ${gated}本・途中駅で抑止 ${held}本`,
                               `${remTxt}。1時間半以上抑止すると、後の貨物の発車と旅客列車の運転に響く`, "指令", { executed: true });
            else this.setPolicy(ev, "freight", "決定", `貨物列車はターミナルで出発抑止 (${gated}本)・有効長の足りる待避駅で抑止 (${held}本)。再開後は旅客列車のあとに順次発車`,
                               `支障区間に入れない。${remTxt}`, "指令", { executed: true });
        }
        // 振替輸送・駅
        if (rem === null || rem >= 1800) {
            this.setPolicy(ev, "transfer", "決定", "振替輸送を実施 (他社線・並行する線区)", `${remTxt}`, "営業指令");
            const h = (this.now() / 3600) % 24;
            const rush = (h >= 7 && h < 9.5) || (h >= 17 && h < 20);
            if (rush) this.setPolicy(ev, "stations", "決定", `${ev.stations.slice(0, 3).join("・")}駅で入場規制の準備。乗換駅のホームの監視を強化`, "通勤時間帯で、抑止中の駅に旅客が滞留する", "指令");
        }
        // 乗務員
        const longHeld = ev.related.filter(r => r.delay >= 40).length;
        if (longHeld) this.setPolicy(ev, "crew", "決定", `抑止の長い列車 ${longHeld}本の乗務員を ${ev.stations.slice(0, 2).join("・") || "最寄りの駅"}で交代`,
                                     "遅れで乗務員の交代時刻・勤務時間を超える", "乗務員指令");
    }

    // ---------------------------------------------------------- 運転再開
    evResume(ev) {
        const g = this.game, now = this.now();
        ev.resumeAt = now;
        this.setPhase(ev, "運転再開");
        const plan = g.recovery && g.recovery.plans ? g.recovery.plans.find(p => p.incId === ev.incId || (p.inc && p.inc.id === ev.incId)) : null;
        const order = plan ? "区間内の抑止列車を先頭から順に解除 (段階的な運転再開)、続いて手前で抑止中の列車"
                           : "① 支障区間内の列車 → ② 手前の駅で抑止中の普通・快速 → ③ 特急 → ④ 貨物 (5分後から1本ずつ)";
        this.setPolicy(ev, "resume", "決定", `${ccClock(now)} 運転再開。運転順序: ${order}`, `${ev.name}の処置が終わり、線路・設備の安全を確認した`, "指令");
        if (ev.policy.section) this.setPolicy(ev, "section", "完了", ev.policy.section.text + " → 解除", "運転再開", "指令", { quiet: true });
        if (ev.policy.turnback && !/行わない/.test(ev.policy.turnback.text)) this.setPolicy(ev, "turnback", "完了", "折返し運転を順次解除し、所定の行先に戻す", "運転再開", "指令", { quiet: true });
        if (ev.policy.through) this.setPolicy(ev, "through", "完了", "直通運転を順次再開 (間隔を見て境の駅で調整)", "運転再開", "指令", { quiet: true });
        if (ev.policy.eta) this.setPolicy(ev, "eta", "完了", `${ccClock(now)} 運転再開 (見込み ${ev.est.text})`, "運転再開", "指令", { quiet: true });
        if (ev.policy.freight) this.setPolicy(ev, "freight", "実施", `旅客列車を先に通し、${ccMin(CC_FREIGHT_AFTER)}分後から抑止中の貨物を1本ずつ発車`, "運転再開後の運転順序", "指令", { quiet: true, executed: true });
        this.setPolicy(ev, "normal", "検討中", "平常ダイヤへの復帰: 遅れの列車の間隔を調整中", "再開直後は列車の間隔が乱れている", "指令");
        // 運転通告 (再開後の扱い)
        const d = this.desk();
        if (d) {
            const slow = ev.inc && ev.inc.type && ev.inc.type.slow ? `現場付近は当分の間 ${recSlowSpeed(ev.inc.type.slow.factor)} 以下の徐行です。` : "";
            this._own++;
            let rec = null;
            try {
                rec = d.bc({ kind: "運転通告", title: `運転再開後の運転順序 ${ev.lineName}`, level: "important", scope: "全体", group: ev.incId, line: ev.lineName,
                             lines: d.allCall(`${ev.lineName} ${ev.place}の運転再開に伴う運転通告です。${slow}運転順序は ${order} とします。` +
                                              "抑止中の列車は、指令の解除の指示があるまで発車しないでください。", { area: ev.lineName }) });
            } finally { this._own--; }
            if (rec) this.push({ ch: "notice", kind: "運転通告", title: `運転再開後の運転順序 (${ev.lineName})`, text: order, level: "important", src: "総合指令", line: ev.lineName, ev: ev.id, rec: rec });
        }
        // 関係箇所への再開の連絡
        ev.partners.slice(0, 2).forEach(p => {
            const other = p.a === ev.lineKey ? p.b : p.a;
            const odesk = ccDeskOfLine(other);
            if (odesk === ev.desk) return;
            this.talk({ ch: "liaison", kind: "関係箇所", title: `${ccDeskName(odesk)}: 運転再開と直通の再開`, level: "info", ev: ev, line: ev.lineName,
                steps: [
                    { s: 0, role: "cmd", who: ccDeskName(ev.desk), text: `${ccDeskName(odesk)}へ。${ev.lineName}は${ccClock(now)}に運転を再開しました。${p.name}の直通は、間隔が整いしだい ${p.at}駅で順次再開します。` },
                    { s: 60, role: "other", who: ccDeskName(odesk), text: `${ccDeskName(odesk)}です。了解しました。${p.at}駅で折り返していた列車は次の列車から直通に戻します。遅れが大きい列車は${p.at}止まりのまま運転します。` }
                ] });
        });
        if (this.onFreightRoute(ev)) {
            this.talk({ ch: "liaison", kind: "関係箇所", title: "JR貨物指令: 運転再開と貨物の発車順", level: "info", ev: ev, line: ev.lineName,
                steps: [
                    { s: 0, role: "cmd", who: "指令", text: `JR貨物指令へ。${ev.lineName}は運転を再開しました。旅客列車を先に通し、${ccMin(CC_FREIGHT_AFTER)}分後から抑止中の貨物列車を順に出します。ターミナルの出発抑止も解除します。` },
                    { s: 50, role: "other", who: "JR貨物指令", text: "JR貨物指令です。了解しました。遅れの大きい列車は、後続の貨物の時刻にあわせて着発線を調整します。" }
                ] });
        }
        this.evLog(ev, "運転再開", "phase");
    }

    /** 運転再開後: 遅れが減るまで見続ける (ダイヤ回復) */
    evNormalize(ev) {
        const g = this.game, now = this.now();
        if (ev.phase === "運転再開" && now - ev.resumeAt >= 120) this.setPhase(ev, "ダイヤ回復");
        if (ev.nextNorm && now < ev.nextNorm) return;
        ev.nextNorm = now + 300;
        const mine = g.trains.filter(t => t.state !== "finished" && t.state !== "in_depot" && ccCarries(t) && ccLineKey(t.trackId) === ev.lineKey);
        const late = mine.filter(t => (t.delayTime || 0) >= 300);
        const maxD = late.reduce((m, t) => Math.max(m, t.delayTime || 0), 0);
        const turning = mine.filter(t => t.shortTurnAt).length;
        const heldFr = this.freightHeld.filter(h => h.ev === ev.id).length;
        ev.recovery = { late: late.length, maxDelay: Math.round(maxD / 60), turning: turning, freight: heldFr, at: now };
        const elapsed = now - ev.resumeAt;
        if ((late.length <= 2 && turning === 0 && heldFr === 0) || elapsed >= 2 * 3600) {
            this.setPolicy(ev, "normal", "完了", elapsed >= 2 * 3600 ? `ダイヤ回復を打ち切り、以後は通常の運転整理で対応 (遅れ5分以上 ${late.length}本)`
                                                                  : "平常ダイヤに復帰 (遅れ5分以上の列車 2本以下)", `再開から${ccMin(elapsed)}分`, "指令", { quiet: true });
            this.setPhase(ev, "終結");
            ev.closedAt = now;
            const d = this.desk();
            if (d) {
                this._own++;
                let rec = null;
                try {
                    rec = d.bc({ kind: "運転通告", title: `平常ダイヤへの復帰 ${ev.lineName}`, level: "info", scope: "全体", group: ev.incId, line: ev.lineName,
                                 lines: d.allCall(`${ev.lineName}は、${ev.place}の${ev.name}に伴うダイヤの乱れがおおむね回復しました。以後は通常の運転整理とします。`) });
                } finally { this._own--; }
                if (rec) this.push({ ch: "notice", kind: "運転通告", title: `平常ダイヤへ復帰 (${ev.lineName})`, text: "", level: "info", src: "総合指令", line: ev.lineName, ev: ev.id, rec: rec });
            }
            return;
        }
        const txt = `遅れ5分以上 ${late.length}本 (最大 ${ccMin(maxD)}分)・手前で折返し中 ${turning}本・抑止中の貨物 ${heldFr}本`;
        this.setPolicy(ev, "normal", "実施", `ダイヤ回復中: ${txt}。間隔の開いた所は後続を続行させ、遅れの大きい列車は手前で折り返す`, `再開から${ccMin(elapsed)}分`, "指令", { quiet: true });
        this.push({ ch: "notice", kind: "ダイヤ回復状況", title: `ダイヤ回復状況 ${ev.lineName}`, text: txt, level: "info", src: "総合指令", line: ev.lineName, ev: ev.id,
                    key: "norm:" + ev.id, merge: 3600 });
    }

    stepExternal(ev) {
        const d = this.desk(), now = this.now();
        if (d && d.ext && d.ext.group === ev.group) {
            if (!ev.f.mid && d.ext.midSaid) {
                ev.f.mid = true;
                this.evLog(ev, "他社線の続報 (見込みの更新)", "eta");
                ev.est.history.push({ at: now, text: ev.est.text, basis: "他社の続報" });
            }
            return;
        }
        if (!ev.f.end) {
            ev.f.end = true;
            this.setPolicy(ev, "transfer", "完了", "振替輸送の受託を終了", "他社線が運転を再開した", "営業指令", { quiet: true });
            if (ev.policy.frequency && ev.policy.frequency.status === "検討中") this.setPolicy(ev, "frequency", "取消", "増発の検討を取りやめ", "他社線の運転再開", "指令", { quiet: true });
            if (ev.policy.stations) this.setPolicy(ev, "stations", "完了", "駅の案内強化を通常に戻す", "他社線の運転再開", "指令", { quiet: true });
            this.setPhase(ev, "終結");
            ev.closedAt = now;
        }
    }

    // ============================================================== 貨物
    /** 事象が貨物列車の走る線路 (本線・北方貨物線・湖西線) にあるか */
    onFreightRoute(ev) {
        if (!ev || ev.kind !== "incident") return false;
        const tid = ev.trackId || "";
        return ev.lineKey === "main" || ev.lineKey === "kosei" || /Hoppo/.test(tid);
    }
    /** 時刻表の貨物列車 (e) の道筋が、その事象の支障区間を通るか */
    freightPathHits(leg, ev) {
        if (!this.onFreightRoute(ev) || ev.stIdx === undefined) return false;
        if (ev.lineKey === "kosei") return /^T51/.test(leg.loco || "");
        const o = STATION_MAP[CC_FREIGHT_TERM_ST[leg.from] || leg.from];
        if (o === undefined) return false;
        const de = STATION_MAP[CC_FREIGHT_TERM_ST[leg.dest] || leg.dest];
        const end = de !== undefined ? de : (leg.dir === 1 ? STATIONS.length - 1 : 0);
        return leg.dir === 1 ? (ev.stIdx >= o && ev.stIdx <= end) : (ev.stIdx <= o && ev.stIdx >= end);
    }
    /** ターミナルの出発抑止 (Spawner.trySpawn の前で呼ぶ)。止めるなら true */
    freightGate(e) {
        if (!e || !e.leg) return false;
        const now = this.now();
        const ev = this.events.find(x => x.kind === "incident" && x.phase !== "終結" && this.freightPathHits(e.leg, x) &&
            (x.phase !== "運転再開" && x.phase !== "ダイヤ回復" ? true : now - (x.resumeAt || 0) < CC_FREIGHT_AFTER));
        const log = this.freightGateLog[e.key];
        if (!ev) {
            if (log && !log.released) {
                log.released = now;
                this.push({ ch: "liaison", kind: "貨物 出発抑止解除", title: `貨物 ${e.leg.no} ${e.leg.from}発 出発抑止を解除`, text: `${ccMin(now - log.at)}分の抑止`,
                            level: "info", src: "JR貨物指令", trainNos: [e.leg.no], key: "fgate-rel", merge: 900 });
            }
            return false;
        }
        if (!log) {
            this.freightGateLog[e.key] = { key: e.key, no: e.leg.no, from: e.leg.from, dest: e.leg.dest, at: now, ev: ev.id, released: 0 };
            this.stats.freightGate++;
            this.push({ ch: "liaison", kind: "貨物 出発抑止", title: `貨物 ${e.leg.no} (${e.leg.from}→${e.leg.dest}) ターミナルで出発抑止`,
                        text: `${ev.lineName} ${ev.place}の${ev.name}のため、支障区間に入れない`, level: "important", src: "JR貨物指令",
                        trainNos: [e.leg.no], ev: ev.id, key: "fgate:" + ev.id, merge: 3600 });
            this.evLog(ev, `貨物 ${e.leg.no} を ${e.leg.from} で出発抑止`, "freight");
        }
        return true;
    }

    /** 走っている貨物を待避駅で抑止 / 再開後に順に出す / 出発抑止のまま運休になった列車の記録 */
    scanFreight() {
        const g = this.game, now = this.now();
        const act = this.events.filter(e => e.kind === "incident" && e.phase !== "終結" && this.onFreightRoute(e));
        // --- 抑止
        g.trains.forEach(t => {
            if (!ccIsFreight(t) || t.state === "finished" || t.state === "in_depot" || t.ccHold || t.recoveryHold) return;
            if (ccLineKey(t.trackId) !== "main" && ccLineKey(t.trackId) !== "kosei") return;
            const ev = act.find(e => e.phase === "初動" || e.phase === "支障中 (復旧作業)");
            if (!ev || !ev.inc || !ev.inc.suspensions || !ev.inc.suspensions.length) return;
            const tracks = parallelTracks(ev.trackId);
            if (tracks.indexOf(t.trackId) < 0) return;
            const s0 = ev.inc.suspensions.reduce((m, r) => Math.min(m, r.start), 1e9), e0 = ev.inc.suspensions.reduce((m, r) => Math.max(m, r.end), -1);
            const i = t.currBlockIndex;
            const ahead = t.dir === 1 ? (s0 > i && s0 - i <= UNITS_PER_STATION * 25) : (e0 < i && i - e0 <= UNITS_PER_STATION * 25);
            if (!ahead) return;
            const len = 20 + Math.round(ccH("flen:" + t.trainNo) * 6);
            const blks = g.trackMgr.blocks[t.trackId] || [];
            // 前方 (支障区間の手前まで) で、有効長の足りる待避駅のうち、支障区間にいちばん近い駅
            let pick = null, skipped = [];
            for (let k = 1; ; k++) {
                const j = i + t.dir * k;
                if (j < 0 || j >= blks.length || (t.dir === 1 ? j >= s0 : j <= e0)) break;
                const b = blks[j];
                if (!b || b.x === -1000 || !isRealStationBlock(b)) continue;
                const n = blockStationName(b);
                const cap = CC_FREIGHT_REFUGE[n];
                if (!cap) continue;
                if (cap < len) { skipped.push(`${n} (有効長 ${cap}両)`); continue; }
                if (!b.lanes || b.lanes.length < 2) continue;
                pick = n;
            }
            if (!pick) return;
            if (!ccHoldTrain(g, t, pick, "freight", { ev: ev.id })) return;
            this.freightHeld.push({ id: t.id, no: t.trainNo, st: pick, ev: ev.id, at: now, len: len });
            this.stats.freightHold++;
            this.evLog(ev, `貨物 ${t.trainNo} (${len}両) を ${pick} で抑止`, "freight");
            const crew = (typeof radioCrewName === "function") ? radioCrewName(t) : t.trainNo + " 機関士";
            this.talk({ ch: "indiv", kind: "貨物 抑止", title: `貨物 ${t.trainNo} ${pick}で抑止 (有効長 ${CC_FREIGHT_REFUGE[pick]}両)`, level: "important", ev: ev, t: t,
                steps: [
                    { s: 0, role: "cmd", who: "指令", text: `${RADIO_CENTER}から ${t.trainNo} 機関士、応答願います。どうぞ。` },
                    { s: 5, role: "crew", who: crew, text: `${crew}です。どうぞ。` },
                    { s: 10, role: "cmd", who: "指令", text: ccP("freightHold", t.trainNo + ev.id, { pos: ev.posText, name: ev.name, sec: ev.sectionText || "当該区間", no: t.trainNo, st: pick, skip: skipped.length ? `手前の${skipped.join("・")}は有効長が足りないため使いません。` : "" }) + "どうぞ。" },
                    { s: 20, role: "crew", who: crew, text: `${crew}、${pick}駅 待避線で抑止、了解しました。` },
                    { s: 25, role: "cmd", who: "指令", text: "復唱よし。以上。" }
                ] });
        });
        // --- 再開後に順に出す (旅客列車を先に通す)
        let lastRel = this._lastFreightRel || -1e9;
        this.freightHeld.slice().forEach(h => {
            const t = g.getTrain(h.id);
            const ev = this.events.find(e => e.id === h.ev);
            const done = () => { this.freightHeld.splice(this.freightHeld.indexOf(h), 1); };
            if (!t || t.state === "finished" || !t.ccHold || t.ccHold.kind !== "freight") { if (t && t.ccHold && t.ccHold.kind === "freight") ccReleaseTrain(g, t); done(); return; }
            const resumed = !ev || ev.phase === "終結" || (ev.resumeAt && now - ev.resumeAt >= CC_FREIGHT_AFTER);
            const stale = now - h.at > 3 * 3600;
            if (!(resumed || stale)) return;
            if (now - lastRel < CC_FREIGHT_GAP && !stale) return;
            lastRel = now;
            ccReleaseTrain(g, t);
            done();
            if (ev) this.evLog(ev, `貨物 ${h.no} の抑止を解除 (${h.st}、${ccMin(now - h.at)}分)`, "freight");
            const crew = (typeof radioCrewName === "function") ? radioCrewName(t) : t.trainNo + " 機関士";
            this.talk({ ch: "indiv", kind: "貨物 抑止解除", title: `貨物 ${h.no} ${h.st}の抑止解除`, level: "info", ev: ev, t: t,
                steps: [
                    { s: 0, role: "cmd", who: "指令", text: `${t.trainNo} 機関士、こちら${RADIO_CENTER}。${h.st}駅の抑止を解除します。旅客列車の続行になります。信号の現示に従って運転してください。どうぞ。` },
                    { s: 8, role: "crew", who: crew, text: `${crew}、抑止解除、信号確認のうえ発車、了解しました。` }
                ] });
        });
        this._lastFreightRel = lastRel;
        // --- 出発抑止のまま1時間を過ぎて出られなかった列車 (既存の決まりで運休になる)
        const F = g.spawner && g.spawner.frt;
        if (F && F.queue) {
            Object.values(this.freightGateLog).forEach(x => {
                if (x.canceled || x.released) return;
                const e = F.queue.find(q => q.key === x.key);
                if (!e || e.state !== "missed") return;
                x.canceled = now;
                this.stats.freightCancel++;
                const ev = this.events.find(v => v.id === x.ev);
                if (ev) this.evLog(ev, `貨物 ${x.no} (${x.from}→${x.dest}) 運休`, "freight");
                this.talk({ ch: "liaison", kind: "貨物 運休", title: `貨物 ${x.no} (${x.from}→${x.dest}) 運休`, level: "important", ev: ev,
                    steps: [
                        { s: 0, role: "other", who: "JR貨物指令", text: `JR貨物指令です。${x.no}列車 (${x.from}→${x.dest}) は、出発抑止が1時間を超えたため本日は運休とします。積荷は後続列車に振り替えます。` },
                        { s: 30, role: "cmd", who: "指令", text: `指令了解。${x.no}列車 運休、記録します。後続の貨物の発車順は再開後に調整します。` }
                    ] });
            });
        }
    }

    // ============================================================== 抑止の見回り (取り残しを作らない)
    watchHolds() {
        const g = this.game, now = this.now();
        g.trains.forEach(t => {
            const h = t.ccHold;
            if (!h) return;
            if (t.state === "finished") { t.ccHold = null; return; }
            if (h.kind === "conn") {
                const c = this.conns.find(x => x.bId === t.id && x.state === "wait");
                if (!c) { ccReleaseTrain(g, t); return; }
                // 環状線の線路を通って着いた列車は、着いてからも待たせない
                if (ccHere(g, t) === c.st && ccNeverWaits(t, null, c.st)) { c.state = "skipped"; c.doneAt = now; ccReleaseTrain(g, t); return; }
                const a = g.getTrain(c.aId);
                const aHere = a && ccHere(g, a) === c.st;
                if (aHere && !c.aArr) c.aArr = now;
                // 本来の発車時刻からの待ちが上限に達したら、乗換の途中でも出す
                if (!c.bAt && ccHere(g, t) === c.st) c.bAt = now;
                const due = c.bAt ? Math.max(c.bLeave || 0, c.bAt + 45) : Infinity;
                const over = now >= due + (c.cap || CC_CONN_MAX_WAIT);
                const aGone = !a || a.state === "finished" || (a.dest !== c.aDest && !aHere);
                const ready = c.aArr && now - c.aArr >= Math.min(c.walk, 150);
                if (ready || aGone || over || now >= c.until) {
                    c.state = ready ? "done" : (aGone ? "lost" : "timeout");
                    c.doneAt = now;
                    ccReleaseTrain(g, t);
                    this.connDone(c, t);
                }
                // 接続駅にたどり着かない (行先変更など) まま時間が経った
                if (h.planned && t.plannedStop !== h.st && !t.isManuallySuspended && now - h.at > 120) { t.ccHold = null; }
                return;
            }
            if (h.kind === "sick" || h.kind === "evac") {
                if (now >= (h.until || 0)) ccReleaseTrain(g, t);
                return;
            }
            // 貨物は scanFreight が解く。万一の取り残しは3時間で解く
            if (now - h.at > 3 * 3600) ccReleaseTrain(g, t);
        });
    }

    // ============================================================== 乗換接続
    scanConnections() {
        const g = this.game, now = this.now();
        const h = (now / 3600) % 24;
        if (h >= 1.2 && h < 5) return;
        if (typeof etaSnapshot !== "function") return;
        let snap;
        try { snap = etaSnapshot(g); } catch (e) { return; }
        if (!snap || !snap.byStation) return;
        const pending = this.decisions.filter(d => d.kind === "接続").length;
        Object.keys(CC_HUBS).forEach(st => {
            const hub = CC_HUBS[st];
            const rows = (snap.byStation[st] || []).filter(x => x.e && x.plan && x.plan.train);
            if (!rows.length) return;
            const arr = rows.filter(x => {
                const A = x.plan.train;
                return ccCarries(A) && x.e.stops !== false && !x.e.here && x.e.arr > now && x.e.arr - now <= 900 && (A.delayTime || 0) >= 120;
            });
            arr.forEach(xa => {
                const A = xa.plan.train;
                const la = ccLineKey(xa.e.trackId);
                hub.pairs.filter(p => p[0] === la).forEach(p => {
                    const deps = rows.filter(x => {
                        const B = x.plan.train;
                        if (B === A || !ccCarries(B) || x.e.term || !x.e.stops) return false;
                        if (ccLineKey(x.e.trackId) !== p[1]) return false;
                        if (ccNeverWaits(B, x.e.trackId, st) || (CC_LOOP_ST.indexOf(st) >= 0 && (x.plan.stops || []).some(e => /^Loop[EW]_/.test(e.trackId || "")))) return false;      // 大阪環状線は接続待ちをしない
                        if (this.connHeld[B.id + "@" + st]) return false;        // 同じ駅で2回は待たせない (何本も続けて待つと際限なく遅れる)
                        if (B.ccHold || B.commIncident || B.recoveryHold || B.isManuallySuspended) return false;
                        return x.e.leave >= now + 20 && x.e.leave < xa.e.arr + hub.walk && x.e.leave + CC_CONN_LAST_WAIT >= xa.e.arr + hub.walk;
                    }).sort((a, b) => a.e.leave - b.e.leave);
                    if (!deps.length) return;
                    const xb = deps[0];
                    const B = xb.plan.train;
                    const key = A.id + ">" + B.id + "@" + st;
                    if (this.connSeen[key]) return;
                    // 同じ向き・同じ線区の次の列車 (後続)
                    const next = rows.filter(x => x.plan.train !== B && ccLineKey(x.e.trackId) === p[1] && x.e.trackId === xb.e.trackId &&
                                                  x.e.stops && !x.e.term && x.e.leave > xb.e.leave).sort((a, b) => a.e.leave - b.e.leave)[0];
                    const gap = next ? next.e.leave - xb.e.leave : Infinity;
                    const need = Math.ceil(xa.e.arr + hub.walk - xb.e.leave);
                    const last = (h >= 23 || h < 1.2) && (gap === Infinity || gap >= 2400);
                    const maxWait = last ? CC_CONN_LAST_WAIT : CC_CONN_MAX_WAIT;
                    if (need > maxWait || need < 30) return;
                    // 後続がすぐ来るなら接続はとらない (当務の判断にもしない)
                    if (!last && gap < 600) return;
                    // 終電は慎重に: 1分半を超えて待たせるかは、到着の見込みが固まる (10分前を切る) まで決めない
                    if (last && need > CC_CONN_MAX_WAIT && xa.e.arr - now > 600) return;
                    this.connSeen[key] = now;
                    const pax = Math.round(p[2] * ccLoad(g, A) * (CC_HUB_TIME(h)) * (0.8 + ccH(key) * 0.4));
                    const bLate = Math.round((B.delayTime || 0) / 60);
                    const down = this.downstreamMargin(snap, B, xb, st);
                    const otherEv = this.events.find(e => e.phase !== "終結" && e.kind === "incident" && e.lineKey === la && e.phase !== "ダイヤ回復");
                    // 推奨: 最終の接続は待つ。後続まで間が空く・乗換客が多い・待ち時間が短いなら待つ。後続がすぐなら見送る
                    let rec, reason;
                    if (otherEv) { rec = "skip"; reason = `${CC_LINE_NAMES[la] || la}は${otherEv.name}で運転が乱れ、到着の見込みが不確か`; }
                    else if (last && down && down.margin < need) { rec = "skip"; reason = `最終の接続だが、待つと${B.trainNo}が${down.st}で${down.what}への接続を落とす`; }
                    else if (last) { rec = "wait"; reason = `最終の接続 (後続${gap === Infinity ? "なし" : "まで" + ccMin(gap) + "分"})。乗り継げないと帰れないお客様が出る`; }
                    else if (gap <= 480) { rec = "skip"; reason = `後続 ${next ? next.plan.train.trainNo : ""} が${ccMin(gap)}分後に発車。待つと${B.trainNo}の遅れが広がる`; }
                    else if (down && down.margin < need) { rec = "skip"; reason = `${B.trainNo}は${down.st}で${down.what}への接続があり、待つと余裕 ${ccMin(down.margin)}分を使い切る`; }
                    else if (need <= 120 || (pax >= 80 && gap >= 900)) { rec = "wait"; reason = `待ちは約${ccMin(need) || 1}分。後続まで${gap === Infinity ? "60分以上" : ccMin(gap) + "分"}・乗換客 約${pax}人`; }
                    else { rec = "skip"; reason = `待ちが約${ccMin(need)}分と長い。後続 ${ccMin(gap)}分後に案内する`; }
                    const facts = [
                        ["接続元", `${A.trainNo} ${A.type} (${CC_LINE_NAMES[la] || la}) 遅れ約${Math.round((A.delayTime || 0) / 60)}分・${st}着 ${ccClock(xa.e.arr)}見込み`],
                        ["接続先", `${B.trainNo} ${B.type} ${B.dest}行き (${CC_LINE_NAMES[p[1]] || p[1]}) ${st}発 ${ccClock(xb.e.leave)}予定${bLate ? "・遅れ約" + bLate + "分" : ""}`],
                        ["乗換時間", `${ccMin(hub.walk)}分 → 約${ccMin(need) || 1}分の接続待ちが必要`],
                        ["推定乗換客", `約${pax}人`],
                        ["後続列車", next ? `${next.plan.train.trainNo} ${ccClock(next.e.leave)}発 (${ccMin(gap)}分後)` : "60分以内になし"],
                        ["他駅の接続", down ? `${down.st}で${down.what} (余裕 ${ccMin(down.margin)}分)` : "影響なし"],
                        ["最終の接続", last ? "はい (終電付近)" : "いいえ"]
                    ];
                    const c = { id: "C" + (++this.dseq), st: st, aId: A.id, aNo: A.trainNo, aDest: A.dest, bId: B.id, bNo: B.trainNo, from: la, to: p[1], bLeave: xb.e.leave,
                                walk: hub.walk, need: need, pax: pax, last: last, gap: gap, at: now, state: "asked", facts: facts, reason: reason, rec: rec };
                    // ★利用者の指示 (2026-12): 接続はすべて自動で決める (判断待ちとして画面に上げない)
                    const ask = false;
                    const limit = Math.max(15, Math.min(50, xb.e.leave - now - 15));
                    if (!ask) { this.applyConn(c, rec, "当務の指令員"); return; }
                    this.addDecision({ kind: "接続", ch: "liaison", title: `接続調整 ${st}: ${CC_LINE_NAMES[la] || la} ${A.trainNo} → ${CC_LINE_NAMES[p[1]] || p[1]} ${B.trainNo}`,
                        text: `${A.trainNo} が約${Math.round((A.delayTime || 0) / 60)}分遅れで${st}に着きます。${B.trainNo} への乗換に約${ccMin(need) || 1}分足りません。接続を取りますか。`,
                        facts: facts, rec: rec, reason: reason, limit: limit, trainNos: [A.trainNo, B.trainNo],
                        options: [{ key: "wait", label: `接続をとる (最大${Math.ceil(need / 60)}分待つ)`, hint: `${B.trainNo} を${st}で抑止し、${A.trainNo} の乗換客を待って発車` },
                                  { key: "skip", label: "接続を見送る", hint: next ? `乗換客は後続 ${next.plan.train.trainNo} (${ccMin(gap)}分後) へ案内` : "乗換客には代わりの経路を案内" }],
                        apply: (key, by) => this.applyConn(c, key, by) });
                });
            });
        });
        // 古い印を捨てる
        Object.keys(this.connHeld).forEach(k => { if (now - this.connHeld[k] > 7200) delete this.connHeld[k]; });
        Object.keys(this.connSeen).forEach(k => { if (now - this.connSeen[k] > 3600) delete this.connSeen[k]; });
        this.conns = this.conns.filter(c => c.state === "wait" || now - (c.doneAt || c.at) < 3 * 3600);
    }
    /** B の次の乗換駅での接続の余裕 (待つと他駅の接続を落とさないか) */
    downstreamMargin(snap, B, xb, st0) {
        const plan = snap.plans.get(B);
        if (!plan) return null;
        for (const e of plan.stops) {
            if (e.arr <= xb.e.leave || e.name === st0 || !e.stops || !CC_HUBS[e.name]) continue;
            const hub = CC_HUBS[e.name];
            const fam = ccLineKey(e.trackId);
            const outs = (snap.byStation[e.name] || []).filter(x => x.plan.train !== B && x.e.stops && !x.e.term &&
                hub.pairs.some(p => p[0] === fam && p[1] === ccLineKey(x.e.trackId)) && x.e.leave >= e.arr + hub.walk && x.e.leave - (e.arr + hub.walk) <= 600);
            if (!outs.length) return null;
            const o = outs.sort((a, b) => a.e.leave - b.e.leave)[0];
            return { st: e.name, what: `${CC_LINE_NAMES[ccLineKey(o.e.trackId)] || ""} ${o.plan.train.trainNo}`, margin: o.e.leave - (e.arr + hub.walk) };
        }
        return null;
    }
    applyConn(c, key, by) {
        const g = this.game, now = this.now();
        const A = g.getTrain(c.aId), B = g.getTrain(c.bId);
        c.by = by; c.choice = key;
        this.conns.push(c);
        if (key !== "wait" || !B || !A) {
            c.state = "skipped"; c.doneAt = now;
            this.stats.connSkip++;
            this.push({ ch: "routine", kind: "接続見送り", title: `${c.st}: ${c.aNo} → ${c.bNo} 接続見送り`, text: c.reason, level: "info", src: by,
                        trainNos: [c.aNo, c.bNo], key: "connskip:" + c.st, merge: 1800 });
            if (A && ccCarries(A)) {
                const cond = (typeof radioCrewName === "function") ? radioCrewName(A, "conductor") : A.trainNo + " 車掌";
                this.talk({ ch: "indiv", kind: "接続の案内", title: `${A.trainNo} 車掌へ: ${c.st}での接続 見送り`, level: "info", t: A,
                    steps: [{ s: 0, role: "cmd", who: "指令", text: `${cond}、指令です。` + ccP("connSkip", c.id, { st: c.st, bno: c.bNo, to: CC_LINE_NAMES[c.to] || "" }) + " どうぞ。" },
                            { s: 8, role: "conductor", who: cond, text: `${cond}、${c.st}駅 ${c.bNo} 接続なし、後続を案内、了解しました。` }] });
            }
            return `${c.st}: ${c.bNo} は接続を見送ります。`;
        }
        c.cap = c.last ? CC_CONN_LAST_WAIT : CC_CONN_MAX_WAIT;
        const wait = Math.min(c.cap, c.need + (c.last ? 60 : 0));
        if (!ccHoldTrain(g, B, c.st, "conn", { until: now + 1500 })) {
            c.state = "skipped"; c.doneAt = now;
            return `${c.bNo} はすでに別の抑止が掛かっているため、接続待ちを掛けられませんでした。`;
        }
        c.state = "wait";
        this.connHeld[c.bId + "@" + c.st] = now;
        c.until = now + Math.max(0, (B.ccHold.planned ? 600 : 0)) + wait + 60;
        this.stats.connWait++;
        const crew = (typeof radioCrewName === "function") ? radioCrewName(B) : B.trainNo + " 運転士";
        this.talk({ ch: "indiv", kind: "接続待ち", title: `${B.trainNo} ${c.st}で接続待ち (${c.aNo})`, level: "important", t: B,
            steps: [
                { s: 0, role: "cmd", who: "指令", text: `${RADIO_CENTER}から ${B.trainNo} 運転士、応答願います。どうぞ。` },
                { s: 5, role: "crew", who: crew, text: `${crew}です。どうぞ。` },
                { s: 10, role: "cmd", who: "指令", text: ccP("connCmd", c.id, { no: B.trainNo, st: c.st, from: CC_LINE_NAMES[c.from] || "", ano: c.aNo, wait: wait <= 60 ? "1分" : wait <= 90 ? "1分半" : Math.ceil(wait / 60) + "分", late: Math.round(((A && A.delayTime) || 0) / 60) }) + " どうぞ。" },
                { s: 20, role: "crew", who: crew, text: `${crew}、${c.st}駅で ${c.aNo} 接続待ち、了解しました。` },
                { s: 25, role: "cmd", who: "指令", text: "復唱よし。車掌には接続待ちの車内放送を依頼します。以上。" }
            ] });
        this.talk({ ch: "liaison", kind: "駅への連絡", title: `${c.st}駅: ${B.trainNo} 接続待ち`, level: "info", line: "",
            steps: [{ s: 0, role: "cmd", who: "指令", text: `${c.st}駅、こちら${RADIO_CENTER}。${B.trainNo} は ${c.aNo} の接続をとります。乗換の案内をお願いします。` },
                    { s: 12, role: "station", who: `${c.st}駅`, text: `${c.st}駅、了解しました。乗換通路とホームで接続の案内を放送します。` }] });
        return `${B.trainNo} を ${c.st} で接続待ちとします (${c.aNo})。`;
    }
    connDone(c, B) {
        const g = this.game;
        const txt = c.state === "done" ? `接続完了。${c.bNo} 発車 (乗換客 約${c.pax}人)` : (c.state === "lost" ? `${c.aNo} が${c.st}に来ないため接続待ちを打ち切り` : "接続待ちの上限に達したため発車");
        this.push({ ch: "routine", kind: "接続完了報告", title: `${c.st}: ${c.aNo} → ${c.bNo} ${txt}`, text: txt, level: "info", src: `${c.st}駅`,
                    trainNos: [c.aNo, c.bNo], key: "conndone:" + c.st, merge: 1800 });
        if (B && g.getTrain(B.id)) {
            const crew = (typeof radioCrewName === "function") ? radioCrewName(B) : B.trainNo + " 運転士";
            this.talk({ ch: "indiv", kind: "接続待ち完了", title: `${B.trainNo} ${c.st} ${txt}`, level: "info", t: B,
                steps: [{ s: 0, role: "station", who: `${c.st}駅`, text: `指令、${c.st}駅です。${c.aNo} からの乗換のお客様、乗車を終えました。` },
                        { s: 5, role: "cmd", who: "指令", text: `${B.trainNo} 運転士、接続待ちを解除します。発車してください。どうぞ。` },
                        { s: 10, role: "crew", who: crew, text: `${crew}、接続待ち解除、発車します。` }] });
        }
    }

    // ============================================================== 長時間抑止の列車
    scanHeld() {
        const g = this.game, now = this.now();
        const seen = {};
        g.trains.forEach(t => {
            if (!t || !t.trainNo || t.state === "finished" || t.state === "in_depot" || t.overnightStable) return;
            seen[t.id] = true;
            const w = this.stopWatch[t.id] || (this.stopWatch[t.id] = { idx: t.currBlockIndex, tid: t.trackId, since: now, rep: {} });
            if (w.idx !== t.currBlockIndex || w.tid !== t.trackId || t.state === "running" && t.stuckTime < 30) {
                w.idx = t.currBlockIndex; w.tid = t.trackId; w.since = now; w.rep = {};
                return;
            }
            const held = now - w.since;
            if (held < CC_HELD_MIN) return;
            // ふだんの長い停車 (始発駅での待機・夜の留置・折り返しの待ち) は除く
            if (!t.hasDeparted && !t.isManuallySuspended) return;
            if (t.state === "turning_back") return;
            const ev = this.eventForTrain(t);
            if (!ev && !t.isManuallySuspended && held < 1200) return;
            this.heldStep(t, w, held, ev);
        });
        Object.keys(this.stopWatch).forEach(id => { if (!seen[id]) delete this.stopWatch[id]; });
    }
    heldStep(t, w, held, ev) {
        const g = this.game, now = this.now();
        const here = ccHere(g, t);
        const pas = ccCarries(t);
        const crew = (typeof radioCrewName === "function") ? radioCrewName(t) : t.trainNo + " 運転士";
        const cond = (typeof radioCrewName === "function") ? radioCrewName(t, "conductor") : t.trainNo + " 車掌";
        const load = ccLoad(g, t) + Math.min(0.4, held / 3600 * 0.3) * (here ? 1 : 0);   // 駅ではホームから乗り込んでくる
        const min = Math.floor(held / 60);
        const eta = ev && ev.est && ev.est.known ? `運転再開は${ev.est.text}の見込みです。` : "運転再開の見込みはまだ立っていません。";
        const remain = ev ? this.estRemain(ev) : null;
        const where = here ? here + "駅" : ccWhere(g, t);
        // 10分: 状況の報告と問い合わせ
        if (!w.rep.r10 && held >= 600) {
            w.rep.r10 = true;
            const toilet = ccNoToilet(t) ? "この編成にはトイレがありません。" : "";
            const seed = t.trainNo + ":" + Math.floor(w.since / 60);
            const inside = pas ? `車内は${ccLoadText(load)}、${ccHvac()}は正常です。${toilet}` : "";
            const why = ev ? `${ev.place}の${ev.name}のため、前が止まっています。` : "前方の支障のためです。";
            this.talk({ ch: "indiv", kind: "長時間停車 状況報告", title: `${t.trainNo} ${where}で${min}分停車 — 車内の状況`, level: "important", ev: ev, t: t,
                steps: [
                    { s: 0, role: "crew", who: crew, text: ccP("held10", seed, { who: crew, where: where, min: min, inside: inside }) },
                    { s: 20, role: "cmd", who: "指令", text: ccP("held10ans", seed, { who: crew, why: why, eta: eta }) +
                        (pas && here ? "ドアは開けたままにしてください。" : "") + "どうぞ。" },
                    { s: 30, role: "crew", who: crew, text: ccP("ack", seed, { who: crew, rb: "車内のご案内を継続" }) }
                ] });
        }
        if (!pas) return;
        // 20分: トイレ・空調・体調
        if (!w.rep.r20 && held >= 1200) {
            w.rep.r20 = true;
            const sick = !!ev && ccH("sick:" + t.trainNo + ":" + Math.floor(w.since / 600)) < 0.03 + Math.max(0, load - 1) * 0.04;
            if (ccNoToilet(t)) {
                this.talk({ ch: "indiv", kind: "車内設備", title: `${t.trainNo} トイレの要望 (トイレなしの編成)`, level: "important", ev: ev, t: t,
                    steps: [
                        { s: 0, role: "conductor", who: cond, text: ccP("toilet", t.trainNo + min, { cond: cond }) },
                        { s: 20, role: "cmd", who: "指令", text: ccP("toiletAns", t.trainNo + min, { cond: cond, here: here }) + "どうぞ。" },
                        { s: 30, role: "conductor", who: cond, text: `${cond}、了解しました。` }
                    ] });
            }
            if (sick) this.sickPassenger(t, ev, here);
        }
        // 駅間で長い: 旅客救済の判断
        // 旅客救済は、支障区間の中で駅間に止まった列車だけ (詰まりの列に並んだ列車は、前が動けば駅に入れる)。1つの事象で1本まで
        const inSpan = ev && ev.related && ev.related.some(r => r.id === t.id && r.role === "支障区間内");
        if (!here && inSpan && !w.rep.rescue && !ev.f.rescued && held >= 1800 && (remain === null || remain >= 1800)) {
            ev.f.rescued = true;
            w.rep.rescue = true;
            this.rescueDecision(t, ev, held, load);
        }
        // 駅で長い (抑止): 降車の案内・振替
        if (here && !w.rep.st40 && held >= 2400) {
            w.rep.st40 = true;
            this.talk({ ch: "routine", kind: "抑止継続", title: `${t.trainNo} ${here}駅で${min}分抑止 — 振替の案内`, level: "info", ev: ev, t: t,
                key: "heldst:" + (ev ? ev.id : here), merge: 3600,
                steps: [{ s: 0, role: "station", who: `${here}駅`, text: `指令、${here}駅です。${t.trainNo} の抑止が${min}分になります。お客様の一部は振替輸送で移動されています。ホームの滞留はありません。` },
                        { s: 15, role: "cmd", who: "指令", text: `${here}駅、了解。引き続き振替輸送の案内をお願いします。${eta}` }] });
        }
    }
    sickPassenger(t, ev, here) {
        const g = this.game;
        const cond = (typeof radioCrewName === "function") ? radioCrewName(t, "conductor") : t.trainNo + " 車掌";
        const st = here || ((typeof trainStationsAhead === "function") ? (trainStationsAhead(g, t, 2) || [])[0] : "") || "最寄り";
        this.stats.sick++;
        this.talk({ ch: "emg", kind: "急病人", title: `${t.trainNo} 車内で体調不良のお客様 (長時間停車)`, level: "critical", ev: ev, t: t, reNotify: true,
            steps: [
                { s: 0, role: "conductor", who: cond, text: ccP("sick", "sk" + t.trainNo, { cond: cond, who2: ccP("sickWho", "w" + t.trainNo), car: 1 + Math.floor(ccH("c" + t.trainNo) * ccCars(t)) }) },
                { s: 20, role: "cmd", who: "指令", text: `${cond}、了解。${here ? here + "駅で救急隊に引き継ぎます。駅係員を向かわせます。" : st + "駅に着いたら救急隊に引き継ぎます。それまで付き添ってください。"}どうぞ。` },
                { s: 30, role: "conductor", who: cond, text: `${cond}、了解しました。` }
            ] });
        this.addDecision({ kind: "急病人", ch: "emg", title: `${t.trainNo} 急病人の引き継ぎ (${st}駅)`, ev: ev, trainNos: [t.trainNo],
            text: `${t.trainNo} の車内に体調不良のお客様がいます。${st}駅で救急隊に引き継ぐあいだ、列車を止めますか。`,
            facts: [["列車", `${t.trainNo} ${t.type} ${t.dest}行き`], ["場所", here ? here + "駅 (停車中)" : ccWhere(g, t)], ["引き継ぎ駅", st + "駅"]],
            rec: "hold", reason: "救急隊への引き継ぎを確実に行う (後続への影響は数分)",
            options: [{ key: "hold", label: `${st}駅で引き継ぎ (約6分止める)`, hint: "救急隊が着くまで発車させない" },
                      { key: "staff", label: "駅係員に任せて発車", hint: "お客様を駅で降ろし、駅係員が付き添う" }],
            apply: (key) => {
                if (!g.getTrain(t.id)) return "当該列車はすでに運転を終えていました。";
                if (key === "hold" && !t.ccHold) {
                    ccHoldTrain(g, t, st, "sick", { until: this.now() + 360 + (here ? 0 : 900) });
                    if (t.ccHold) t.ccHold.until = this.now() + 360 + (t.ccHold.planned ? 900 : 0);
                    if (ev) this.evLog(ev, `${t.trainNo} 急病人の引き継ぎのため ${st}駅で抑止`, "train");
                    return `${t.trainNo} を ${st}駅で救急隊への引き継ぎまで止めます。`;
                }
                return `${t.trainNo} の急病人は駅係員に引き継ぎ、列車は発車させます。`;
            } });
    }
    rescueDecision(t, ev, held, load) {
        const g = this.game;
        const min = Math.floor(held / 60);
        const remain = ev ? this.estRemain(ev) : null;
        const blks = g.trackMgr.blocks[t.trackId] || [];
        const tracks = parallelTracks(t.trackId).filter(x => x !== t.trackId);
        const rec = min >= 50 && remain !== null && remain >= 2400 ? "evac" : "wait";
        const pax = Math.round(load * ccCars(t) * 140);
        this.addDecision({ kind: "旅客救済", ch: "emg", title: `${t.trainNo} 駅間停車 ${min}分 — 旅客救済の判断`, ev: ev, trainNos: [t.trainNo], limit: 90,
            text: `${t.trainNo} が${ccWhere(g, t)}で${min}分止まっています。乗客 約${pax}人。救済の方法を決めてください。`,
            facts: [["車両", `${ccTypeName(t) || ""} ${ccCars(t)}両 ${ccNoToilet(t) ? "(トイレなし)" : ""}`], ["車内", ccLoadText(load)], [ccHvac(), CC_FAMILY[ev && ev.family] && CC_FAMILY[ev.family].noPower ? "停電で使えない" : "正常"],
                    ["再開の見込み", ev && ev.est.known ? ev.est.text : "立っていない"], ["隣の線路", tracks.length ? `${tracks.length}本 (降車誘導中は見合わせが必要)` : "なし"]],
            rec: rec, reason: rec === "evac" ? "長時間の停車で車内の負担が大きく、再開まで時間がかかる" : "再開が近く、線路への降車はかえって危険",
            options: [{ key: "wait", label: "車内で待機を続ける", hint: "空調・車内放送を続け、15分ごとに状況を確認" },
                      { key: "evac", label: "線路に降ろして最寄り駅へ誘導", hint: "隣の線路を約20分見合わせ、係員が誘導する (実際に隣の線路を止める)" }],
            apply: (key) => {
                if (!g.getTrain(t.id)) return "当該列車はすでに動いていました。";
                if (key !== "evac") {
                    this.talk({ ch: "indiv", kind: "旅客救済", title: `${t.trainNo} 車内で待機継続`, level: "info", ev: ev, t: t,
                        steps: [{ s: 0, role: "cmd", who: "指令", text: `${t.trainNo} 車掌、こちら${RADIO_CENTER}。車内で待機を続けます。空調と車内放送を続け、15分ごとに状況を知らせてください。どうぞ。` },
                                { s: 10, role: "conductor", who: t.trainNo + " 車掌", text: `${t.trainNo} 車掌、車内で待機継続、了解しました。` }] });
                    return `${t.trainNo} は車内で待機を続けます。`;
                }
                // 実際に隣の線路を見合わせる (誘導中の安全)
                const now = this.now(), dur = 1200;
                const added = [];
                tracks.forEach(tid => {
                    const b2 = g.trackMgr.blocks[tid];
                    if (!b2) return;
                    const rec2 = { trackId: tid, start: Math.max(0, t.currBlockIndex - 2), end: Math.min(b2.length - 1, t.currBlockIndex + 2), owner: "cc:evac:" + t.id };
                    g.trackMgr.manualSuspensions.push(rec2);
                    added.push(rec2);
                });
                (this.evacs || (this.evacs = [])).push({ until: now + dur, recs: added });
                t.ccEvacuated = now;
                this.stats.evac++;
                if (ev) {
                    this.evLog(ev, `${t.trainNo} の旅客を線路に降ろして誘導 (隣の線路を${ccMin(dur)}分見合わせ)`, "train");
                    this.setPolicy(ev, "stations", "実施", `${t.trainNo} の旅客 約${pax}人を最寄り駅へ徒歩で誘導中 (隣の線路を${ccMin(dur)}分見合わせ)`, "駅間で長時間停車", "指令", { quiet: true, executed: true });
                }
                this.talk({ ch: "emg", kind: "旅客救済", title: `${t.trainNo} 降車誘導 — 隣の線路を見合わせ`, level: "critical", ev: ev, t: t, reNotify: true,
                    steps: [
                        { s: 0, role: "cmd", who: "指令", text: `${t.trainNo} 運転士・車掌、こちら${RADIO_CENTER}。旅客を線路に降ろして最寄りの駅へ誘導します。隣の線路は見合わせました。係員が着いてから、はしごを使って降車させてください。どうぞ。` },
                        { s: 15, role: "conductor", who: t.trainNo + " 車掌", text: `${t.trainNo} 車掌、係員の到着後に降車誘導、了解しました。` },
                        { s: 240, role: "station", who: "誘導の係員", text: "指令、係員です。現着しました。降車誘導を始めます。足の不自由なお客様には担架を用意しています。" },
                        { s: 900, role: "station", who: "誘導の係員", text: "指令、降車誘導を終えました。お客様は全員、駅に着きました。線路内から退避しました。" },
                        { s: 920, role: "cmd", who: "指令", text: "指令了解。隣の線路の見合わせは、退避の確認後に解除します。以上。" }
                    ] });
                return `${t.trainNo} の旅客を降車誘導します (隣の線路を${ccMin(dur)}分見合わせ)。`;
            } });
    }

    // ============================================================== 通常申告 (裏で記録し、まとめる)
    routineReports() {
        const g = this.game, now = this.now();
        const seen = {};
        g.trains.forEach(t => {
            if (!t || !t.trainNo) return;
            seen[t.id] = true;
            const prev = this.prevState[t.id];
            this.prevState[t.id] = t.state;
            const line = ccLineName(ccLineKey(t.trackId), t.trackId, (typeof commStationIdx === "function") ? commStationIdx(g, t) : undefined);
            // 到着報告 (終着して運転を終えた・入区した旅客列車)
            if (prev && prev !== t.state && (t.state === "finished" || t.state === "in_depot") && t.hasDeparted && ccCarries(t)) {
                const d = Math.round((t.delayTime || 0) / 60);
                this.push({ ch: "routine", kind: "到着報告", title: `到着報告 (${line})`, text: `${t.trainNo} ${t.dest}着${d ? "・遅れ " + d + "分" : "・定時"}`,
                            level: "info", src: "乗務員", line: line, trainNos: [t.trainNo], key: "arr:" + line, merge: CC_ROUTINE_MERGE });
            }
            // 遅延申告 (5分ごとの区切りで、5分以上遅れた列車が1回ずつ)
            const d = t.delayTime || 0;
            if (d >= 300 && t.state !== "finished" && ccCarries(t)) {
                const b = Math.floor(d / 300);
                if ((t.ccDelayRep || 0) < b) {
                    t.ccDelayRep = b;
                    let why = "";
                    try { why = (typeof dutyHoldReason === "function") ? dutyHoldReason(g, t) : ""; } catch (e) { why = ""; }
                    this.push({ ch: "routine", kind: "遅延申告", title: `遅延申告 (${line})`, text: `${t.trainNo} 約${Math.round(d / 60)}分遅れ${why ? " — " + why : ""}`,
                                level: "info", src: "乗務員", line: line, trainNos: [t.trainNo], key: "delay:" + line, merge: CC_ROUTINE_MERGE });
                }
            }
            // 定例報告 (出区)
            if (prev === "in_depot" && t.state !== "in_depot" && t.state !== "finished") {
                this.push({ ch: "routine", kind: "定例報告", title: `出区点検完了 (${line})`, text: `${t.trainNo} ${t.startName || ""} 出区点検・制動試験 異常なし`,
                            level: "info", src: "乗務員", line: line, trainNos: [t.trainNo], key: "out:" + line, merge: CC_ROUTINE_MERGE });
            }
        });
        Object.keys(this.prevState).forEach(id => { if (!seen[id]) delete this.prevState[id]; });
    }

    // ============================================================== 今後の予測 (15・30・60分後)
    computeForecast() {
        const g = this.game, now = this.now();
        const out = [];
        const add = (h, level, cat, text, why, ev) => out.push({ h: h, level: level, cat: cat, text: text, why: why, ev: ev ? ev.id : null });
        const hr = (now / 3600) % 24;
        this.events.filter(e => e.kind === "incident" && e.phase !== "終結").forEach(ev => {
            const rem = this.estRemain(ev);
            const blocking = ev.inc && ev.inc.suspensions && ev.inc.suspensions.length;
            [15, 30, 60].forEach(h => {
                const still = ev.phase !== "運転再開" && ev.phase !== "ダイヤ回復" && (rem === null || rem > h * 60);
                if (!still) return;
                if (blocking) {
                    // 手前の駅に溜まる列車
                    const appr = this.relatedTrains(ev).filter(x => (x.role === "後続" || x.role === "対向" || x.role === "接近") && ccCarries(x.t)).length;
                    const more = Math.round(appr + h / 6);
                    const lanes = ev.stations.slice(0, 2).reduce((s, n) => s + this.stationLanes(n, ev.lineKey), 0);
                    if (more > lanes + 2) add(h, "warn", "駅・駅間の滞留", `${ev.lineName}: 手前に約${more}本が滞留 (手前の駅の番線 ${lanes}線)`,
                                              "駅に入りきらない列車が駅間で止まる。折返し・本数削減を早めに", ev);
                    // 折返し駅の処理能力
                    const obs = this.observedTurns(ev);
                    Object.keys(obs).forEach(st => {
                        const cap = Math.max(1, this.stationLanes(st, ev.lineKey)) * Math.floor(h / 4);
                        const n = obs[st] + Math.round(h / 8);
                        if (n > cap) add(h, "warn", "折返し駅の処理能力", `${st}: 折返し ${n}本に対し処理できるのは約${cap}本`, "折返し駅の手前で列車が詰まる。手前の別の駅でも折り返す", ev);
                    });
                    // 長時間の駅間停車
                    const between = ev.related.filter(r => r.role === "支障区間内" && !r.inStation && r.pas).length;
                    if (between && h >= 30) add(h, "crit", "旅客救済", `${ev.lineName}: 駅間停車 ${between}本の旅客救済が必要になるおそれ`, "停車が1時間に近づく。降車誘導の準備 (隣の線路の見合わせ・係員の手配)", ev);
                    // 終電
                    if (hr + h / 60 >= 23.3 && hr < 23.9) add(h, "crit", "終電・最終接続", `${ev.lineName}: 終電までに再開できないおそれ`, "最終の接続を落とす。臨時列車・接続待ち・振替輸送の延長を検討", ev);
                }
                // 貨物
                const fr = this.freightHeld.filter(x => x.ev === ev.id).length + Object.values(this.freightGateLog).filter(x => x.ev === ev.id && !x.released && !x.canceled).length;
                if (fr >= 2) add(h, h >= 60 ? "crit" : "warn", "貨物の滞留", `抑止中の貨物 ${fr}本 (さらに増える見込み)`, "待避線・着発線が埋まると後の貨物も出せない。運休を JR貨物と協議", ev);
                // 乗務員
                const crewOver = ev.related.filter(r => r.delay + h >= 60).length;
                if (crewOver >= 2 && h >= 30) add(h, "warn", "乗務員", `抑止の長い列車 ${crewOver}本の乗務員が勤務の区切りを超える見込み`, "交代要員を折返し駅・抑止駅へ", ev);
            });
        });
        // 車両の偏在・不足 (予備の無い車両所)
        const f = g.fleet;
        if (f && f.pools && this.events.some(e => e.kind === "incident" && e.phase !== "終結")) {
            const empty = ["宮原操", "向日町操", "網干", "明石", "森ノ宮", "日根野", "奈良"].filter(n => f.pools[n] && f.pools[n].length === 0);
            if (empty.length) add(30, "warn", "車両", `予備車なし: ${empty.join("・")}`, "折返し・入区の変更で編成が偏っている。次の出区に車両が足りないおそれ");
        }
        if (hr >= 21.5 || hr < 1) {
            const late = this.events.filter(e => e.kind === "incident" && e.phase !== "終結");
            if (late.length) add(60, "warn", "翌朝の運用", "夜間までずれ込んだ運用の乱れが、翌朝の始発の車両配置に影響するおそれ", "夜のうちに車両所間の送り込み回送を計画する");
        }
        // 接続 (終電付近)
        if (hr >= 22.5 || hr < 1) {
            const lates = g.trains.filter(t => ccCarries(t) && (t.delayTime || 0) >= 300 && t.state !== "finished").length;
            if (lates) add(15, "warn", "終電・最終接続", `遅れのある旅客列車 ${lates}本 — 終電付近の接続を確認`, "最終の接続は接続待ちを優先する");
        }
        // 他社線
        this.events.filter(e => e.kind === "external" && e.phase !== "終結").forEach(ev => {
            add(30, "warn", "旅客の集中", `${ev.lineName}の振替客が ${ev.stations.join("・")} に集中`, "ホームの監視・入場規制の準備", ev);
        });
        const rank = { crit: 0, warn: 1, info: 2 };
        return out.sort((a, b) => (a.h - b.h) || (rank[a.level] - rank[b.level]));
    }

    // ============================================================== 未解決事項
    computeTasks() {
        const g = this.game, now = this.now();
        const out = [];
        const add = (pri, cat, text, ev, since) => out.push({ pri: pri, cat: cat, text: text, ev: ev ? ev.id : null, since: since || now });
        this.decisions.forEach(d => add(0, "判断待ち", `${d.title} (残り ${Math.max(0, Math.round(d.deadline - now))}秒)`, d.ev, d.at));
        const cl = g.comms ? g.comms.pending || [] : [];
        cl.forEach(p => add(0, "応答待ちの連絡", `${p.from}: ${p.title}`, null, p.at));
        this.events.filter(e => e.phase !== "終結").forEach(ev => {
            Object.keys(ev.policy).forEach(k => {
                const p = ev.policy[k];
                if (p.status === "検討中") add(1, "方針 検討中", `${ev.name} ${ev.place}: ${CC_POLICY_TOPICS[k] || k} — ${p.text}`, ev, p.at);
            });
            if (ev.kind === "incident" && !ev.est.known && ev.phase !== "運転再開" && ev.phase !== "ダイヤ回復") add(1, "復旧見込み", `${ev.name} ${ev.place}: 見込み立たず (現場の報告待ち)`, ev, ev.startedAt);
            const fam = CC_FAMILY[ev.family];
            if (fam && ev.inc && g.incidents.active.indexOf(ev.inc) >= 0) {
                fam.depts.forEach(dk => {
                    const n = (CC_DEPT_STEPS[dk] || []).length;
                    if ((ev.deptAt[dk] || 0) < n) add(2, "設備・現場の復旧待ち", `${ccDeskName(dk)}: ${ev.place} (${ev.deptAt[dk] || 0}/${n} 段階)`, ev, ev.startedAt);
                });
            }
            if (ev.phase === "ダイヤ回復" && ev.recovery) add(2, "ダイヤ回復", `${ev.lineName}: 遅れ5分以上 ${ev.recovery.late}本・折返し中 ${ev.recovery.turning}本`, ev, ev.resumeAt);
        });
        this.liaisons.filter(l => !l.done).forEach(l => add(1, "回答待ちの照会", `${l.who}: ${l.topic}${l.rechecked ? " (再確認済み)" : ""}`, this.events.find(e => e.id === l.ev), l.at));
        this.freightHeld.forEach(h => add(2, "抑止中の貨物", `${h.no} ${h.st}駅で抑止 (${ccMin(now - h.at)}分・${h.len}両)`, this.events.find(e => e.id === h.ev), h.at));
        Object.values(this.freightGateLog).filter(x => !x.released && !x.canceled).forEach(x => add(2, "出発抑止中の貨物", `${x.no} ${x.from}発 ${x.dest}行き (${ccMin(now - x.at)}分)`, this.events.find(e => e.id === x.ev), x.at));
        this.conns.filter(c => c.state === "wait").forEach(c => add(1, "接続待ち", `${c.st}: ${c.bNo} が ${c.aNo} を待っている`, null, c.at));
        Object.keys(this.stopWatch).forEach(id => {
            const w = this.stopWatch[id];
            if (now - w.since < 1200) return;
            const t = g.getTrain(id);
            if (!t || !t.hasDeparted || t.state === "finished" || t.state === "in_depot" || !t.trainNo) return;
            if (!t.isManuallySuspended && !this.eventForTrain(t)) return;
            add(ccHere(g, t) ? 2 : 1, "長時間停車", `${t.trainNo} ${ccWhere(g, t)} ${ccMin(now - w.since)}分`, this.eventForTrain(t), w.since);
        });
        return out.sort((a, b) => (a.pri - b.pri) || (a.since - b.since));
    }

    // ============================================================== 画面向け
    tasks() { return this.tasksCache || (this.tasksCache = this.computeTasks()); }
    forecast() { return this.forecastCache || (this.forecastCache = this.computeForecast()); }
    unreadSince(at) {
        const c = {};
        this.feed.forEach(it => { if (it.lastAt > at) c[it.ch] = (c[it.ch] || 0) + 1; });
        return c;
    }
    /** 画面へ出す事象の形 (参照を持たない) */
    eventView(ev) {
        return { id: ev.id, kind: ev.kind, name: ev.name, scenario: ev.scenario, famLabel: ev.famLabel, place: ev.place, posText: ev.posText,
                 lineName: ev.lineName, desk: ccDeskName(ev.desk), deskKey: ev.desk, desks: ccEventDesks(ev),
                 effects: Object.keys(ev.effects || {}).map(k => Object.assign({ g: k }, ev.effects[k])), trainNo: ev.trainNo, startedAt: ev.startedAt, phase: ev.phase,
                 phaseLog: ev.phaseLog.slice(), est: { known: ev.est.known, text: ev.est.text, history: ev.est.history.slice() },
                 policy: Object.keys(ev.policy).map(k => Object.assign({ name: CC_POLICY_TOPICS[k] || k }, ev.policy[k])),
                 policyLog: ev.policyLog.slice(-80).map(p => Object.assign({ name: CC_POLICY_TOPICS[p.topic] || p.topic }, p)),
                 timeline: ev.timeline.slice(-120), related: ev.related.slice(), interact: ev.interact.slice(),
                 partners: ev.partners.map(p => p.name + " (" + p.at + ")"), recovery: ev.recovery || null,
                 resumeAt: ev.resumeAt || null, closedAt: ev.closedAt || null, ratio: ev.ratio || 0 };
    }
    feedView(it) {
        const lines = it.rec && it.rec.lines ? it.rec.lines.slice(-16).map(l => ({ at: l.at, role: l.role, who: l.who, text: l.text })) : (it.lines || []);
        return { id: it.id, at: it.at, lastAt: it.lastAt, ch: it.ch, kind: it.kind, title: it.title, text: it.text, level: it.level, src: it.src,
                 line: it.line, desks: it.desks || [], trainNos: it.trainNos.slice(0, 12), ev: it.ev, count: it.count, lines: lines, renotify: it.renotify || 0,
                 recN: it.recs ? it.recs.length : 0 };
    }
    snapshot() {
        return {
            feed: this.feed.slice(-260).map(it => this.feedView(it)),
            events: this.events.map(ev => this.eventView(ev)),
            decisions: this.decisions.map(d => ({ id: d.id, kind: d.kind, title: d.title, text: d.text, facts: d.facts || [], rec: d.rec, reason: d.reason || "",
                                                   options: d.options.map(o => ({ key: o.key, label: o.label, hint: o.hint || "" })), at: d.at, deadline: d.deadline,
                                                   limit: d.limit, ev: d.ev ? d.ev.id : null, trainNos: d.trainNos || [] })),
            decided: this.decided.slice(0, 60), forecast: this.forecast(), tasks: this.tasks(), explain: this.explain.slice(-80),
            conns: this.conns.slice(-40).map(c => ({ st: c.st, aNo: c.aNo, bNo: c.bNo, state: c.state, choice: c.choice, by: c.by, at: c.at, pax: c.pax, need: c.need, reason: c.reason, last: c.last })),
            stats: Object.assign({}, this.stats), at: this.now()
        };
    }
    load(s) { this.mirror = s; }
    /** 画面が読む形 (本体ではその場で作り、従側では写しを使う) */
    view() { return this.host() ? this.snapshot() : (this.mirror || null); }
}

/* 一人当たりの乗換客の時間帯の重み */
function CC_HUB_TIME(h) { return (h >= 7 && h < 9.5) ? 1.6 : ((h >= 17 && h < 20) ? 1.3 : ((h >= 22) ? 0.8 : 1.0)); }

const CC_POLICY_TOPICS = {
    section: "見合わせ区間", turnback: "折返し運転", frequency: "運転本数", through: "直通運転", express: "特急列車",
    freight: "貨物列車", transfer: "振替輸送", rolling: "車両運用", crew: "乗務員運用", stations: "駅・旅客対応",
    eta: "復旧見込み", resume: "運転再開・運転順序", normal: "平常ダイヤへの復帰"
};

/** その画面の総合指令 (無ければ作る) */
function centerOf(game) {
    if (!game) return null;
    if (!game.center) game.center = new CommandCenter(game);
    return game.center;
}

/* ================================================================== 既存の仕組みに重ねる */
(function () {
    // 列車無線・全体連絡を分類する
    if (typeof TrainRadio === "function") {
        const baseAdd = TrainRadio.prototype.add;
        TrainRadio.prototype.add = function (t, ex) {
            const rec = baseAdd.call(this, t, ex);
            try { if (rec && this.game) centerOf(this.game).fromRadio(t, rec); } catch (e) { console.error("総合指令: 無線の分類に失敗しました", e); }
            return rec;
        };
    }
    if (typeof RadioDesk === "function") {
        const baseBc = RadioDesk.prototype.bc;
        RadioDesk.prototype.bc = function (b) {
            const rec = baseBc.call(this, b);
            try { if (rec && this.game) centerOf(this.game).fromBroadcast(rec); } catch (e) { console.error("総合指令: 全体連絡の分類に失敗しました", e); }
            return rec;
        };
    }
    // 毎Tick (本体の画面だけ)
    if (typeof DutyLog === "function") {
        const baseDuty = DutyLog.prototype.update;
        DutyLog.prototype.update = function () {
            const r = baseDuty.call(this);
            const g = this.game;
            if (!(g.bus && !g.bus.isHost)) { try { centerOf(g).tick(); } catch (e) { console.error("総合指令の進行に失敗しました", e); } }
            return r;
        };
    }
    // 貨物ターミナルの出発抑止 (時刻表の貨物列車を出す前に見る)
    if (typeof Spawner === "function") {
        const baseTry = Spawner.prototype.trySpawn;
        Spawner.prototype.trySpawn = function (type, dir, forcedStart, plan) {
            if (type === "貨物" && plan && plan.leg && this.game && this.game.center) {
                try { if (this.game.center.freightGate(plan)) return false; } catch (e) { console.error(e); }
            }
            return baseTry.apply(this, arguments);
        };
    }
    if (typeof OpsRecords === "function") {
        const R = OpsRecords.prototype;
        const baseBanner = R.onBanner;
        R.onBanner = function (msg, cls) {
            const r = baseBanner.apply(this, arguments);
            try { centerOf(this.game).fromBanner(msg); } catch (e) { console.error(e); }
            return r;
        };
        // 従側の画面へ写す
        const baseSnap = R.snapshot;
        R.snapshot = function () {
            const s = baseSnap.call(this);
            try { s.center = this.game.center ? this.game.center.snapshot() : null; } catch (e) { s.center = null; }
            return s;
        };
        const baseLoad = R.load;
        R.load = function (snap) {
            baseLoad.call(this, snap);
            if (snap && snap.center) centerOf(this.game).load(snap.center);
        };
    }
    // 判断待ちへの答えも、ほかの指令と同じ道 (js/28-dispatch.js) を通す (従側の画面からも答えられる)
    if (typeof DISPATCH !== "undefined") {
        DISPATCH.ccDecide = function (game, cmd) {
            const c = centerOf(game);
            return c ? c.decide(cmd.id, cmd.key, cmd.by || "指令") : { ok: false, msg: "総合指令の仕組みがありません。" };
        };
    }
})();
