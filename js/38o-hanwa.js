/* 阪和線 (天王寺〜和歌山)・関西空港線 (日根野〜関西空港)・羽衣線 (鳳〜東羽衣) の運転。
   直通列車の 関空快速・紀州路快速・直通快速 (阪和線→大阪環状線)・特急はるか・くろしお もここで出す。

   ■ 資料
     docs/research/hanwa.md (Web の調査)・docs/data/hanwa-tt.md (JRおでかけネットの駅時刻表 平日 2026-10-03 改正)・
     docs/data/hanwa-haisen.md (配線略図の書き起こし)。食い違いは README の阪和線の節に書いた。
   ■ 番線
     待避のできる駅 (鶴ケ丘・杉本町・上野芝・和泉府中・東岸和田・東貝塚・熊取・長滝・和泉砂川・紀伊) と、
     終点の和歌山・関西空港・りんくうタウン・東羽衣の番線を配線略図と調査のとおりに書いた (HANWA_PLATFORMS)。
     ★天王寺・日根野・鳳は「1つの駅」(環状線・大和路線・阪和線・関西空港線・羽衣線で番線を共通にする) に
       作り直している最中なので、ここでは番線を書かない (天王寺の阪和線ホームだけ、試験のための仮の表を置く)。
     2面2線の駅 (美章園・南田辺 …) は番線の番号が未確定なので、骨組みの仮の表 (下り1・上り2) のまま。
   ■ 運転の形 (時刻表の「枠」。js/38l-sagano.js の京都の枠と同じ考え方)
     天王寺発の下り … 天王寺の阪和線ホームに着いた上りが、次の空いた枠 (普通・区間快速・快速・R快速・関空快速) を受け持つ
     関空快速・紀州路快速 (併結) … 上りは日根野で併結して環状線へ入り、外回りで京橋を通って天王寺 (環状線ホーム 12・13番) に着き、
                                  そこで向きを変えて内回りを一周し、天王寺 15番から阪和線へ入る (docs/research/loop-sakurajima.md)。
                                  下りは日根野で分割 (関西空港寄り4両が関空快速、大阪寄り4両が紀州路快速。関空快速が先に出る)
     日根野発の上り … 日根野で折り返す列車・日根野支所からの出区が、日根野の時刻表の枠 (普通・快速・R快速・区間快速) を受け持つ
     熊取・鳳・和泉府中・東岸和田・和泉砂川 で折り返す列車 … そのまま天王寺行き (日中の熊取は区間快速)
     和歌山・関西空港 で折り返す列車 … 次の併結の枠の紀州路快速・関空快速になる (深夜は駅泊して朝の枠に充てる)
     はるか … 京都 (嵯峨野線ホーム 30番) → 新大阪 → 大阪 (うめきた) → 西九条 → 天王寺 → 日根野 → 関西空港。
              関西空港で折り返して上りのはるか (京都・野洲行き) になる
     くろしお … 新大阪 (おおさか東線の段) から阪和線へ。和歌山より先 (白浜・新宮) は和歌山で線路図の外へ出る。
                上りは和歌山 (線路図の外から入る) → 天王寺 → 大阪 → 新大阪
     羽衣線 … 1本の編成が鳳 5番 ⇔ 東羽衣を往復 (日中15分・朝夕17分おき、ワンマン) */

/* ------------------------------------------------------------------ 時刻表 (docs/data/hanwa-tt.md の書き起こしそのまま) */
const HANWA_TENNOJI_TT = {
    5:  "11和 25空関 39日 54空関 56和",
    6:  "9熊 13空紀関・和 18和 26空紀関・海 30日 37特は関 40鳳 43空紀◎関・湯 48和 56空紀◎関・和 58鳳",
    7:  "2区和 7特は関 12日 15空紀◎関・和 23快鳳 24日 29空紀◎関・和 32鳳 37特は関 39空紀関・和 40日 48快日 50岸 53空紀関・和 59特く新",
    8:  "0熊 3快日 7鳳 10特は関 13空紀関・和 19鳳 23空紀関・和 28快日 31鳳 35区日 37鳳 40特は関 42空紀関・和 51区日 53鳳 57空紀関・和",
    9:  "4特は関 6区日 8鳳 12空紀関・和 20特く白 21区日 23鳳 25空紀関・和 32特は関 35区熊 38鳳 40空紀関・和 49区熊 53鳳 55空紀関・和",
    10: "4区熊 8鳳 10空紀関・和 17特は関 19区熊 23鳳 25空紀関・和 32特く白 34区熊 38鳳 40空紀関・和 47特は関 49区熊 53鳳 55空紀関・和",
    11: "4区熊 8鳳 10空紀関・和 17特は関 19区熊 23鳳 25空紀関・和 32特く白 34区熊 38鳳 40空紀関・和 47特は関 49区熊 53鳳 55空紀関・和",
    12: "4区熊 8鳳 10空紀関・和 17特は関 19区熊 23鳳 25空紀関・和 32特く新 34区熊 38鳳 40空紀関・和 47特は関 49区熊 53鳳 55空紀関・和",
    13: "4区熊 8鳳 10空紀関・和 17特は関 19区熊 23鳳 25空紀関・和 32特く白 34区熊 38鳳 40空紀関・和 47特は関 49区熊 53鳳 55空紀関・和",
    14: "4区熊 8鳳 10空紀関・和 17特は関 19区熊 23鳳 25空紀関・和 34区日 38鳳 40空紀関・和 47特は関 49区日 53鳳 55空紀関・和",
    15: "4区日 8鳳 10空紀関・和 17特は関 19区日 23鳳 25空紀関・和 32特く新 34区日 38鳳 40空紀関・和 47特は関 49区日 53鳳 55空紀関・和",
    16: "4区熊 8鳳 10空紀関・和 17特は関 19区熊 23鳳 27空紀関・和 32特く白 35区熊 38鳳 42空紀関・和 47特は関 51区熊 54熊 57空紀関・和",
    17: "4区熊 10熊 14空紀関・和 20特は関 22区熊 25熊 29空紀関・和 35特く新 37快日 40熊 44空紀関・和 50特は関 52快日 55熊 59空紀関・和",
    18: "7快日 10熊 14空紀関・和 20特は関 22快日 25熊 29空紀関・和 35特く白 37快日 40熊 44空紀関・和 50特は関 52快日 55熊 59空紀関・和",
    19: "5特く和 7快日 10熊 14空紀関・和 20特は関 22R日 25熊 29空紀関・和 35特く新 37R和 40日 44空紀関・和 50特は関 52R日 55和 59空紀関・和",
    20: "7R和 10熊 14空紀関・和 20特は関 22R日 25和 29空紀関・和 35特く白 37R和 40日 44空関 50特は関 52R日 55日 59空紀関・和",
    21: "7快和 10日 14快日 21特は関 23快鳳 25日 29空紀関・和 40和 44空関 51快和 55府 59空紀関・御",
    22: "6特く和 8和 13快岸 21快和 23砂 30空関 37日 45空紀関・和 49和",
    23: "1快日 3和 10特く和 18日 22快日 33鳳 42快日 52日",
    0:  "0快鳳 8鳳 24鳳"
};
/* 天王寺 在来線特急 (大阪 (地下)・新大阪・京都方面)。らくラクやまと (特ら) は大和路線の担当なので使わない */
const HANWA_TENNOJI_LTD_UP_TT = {
    6:  "2特く新大 59特く新大",
    7:  "21特は京 45特く新大 57特ら新大",
    8:  "9特は京 42特は京",
    9:  "1特く新大 21特は京 35特く新大 50特は京",
    10: "20特は京 35特く京 50特は京",
    11: "20特は京 35特く新大 50特は京",
    12: "20特は京 35特く新大 50特は京",
    13: "20特は京 50特は京",
    14: "20特は京 35特く新大 50特は京",
    15: "20特は京 35特く新大 50特は京",
    16: "20特は京 35特く新大 50特は京",
    17: "20特は京 35特く新大 50特は京",
    18: "20特は京 34特く新大 49特は京",
    19: "19特は京 35特く新大 49特は野",
    20: "19特は京 49特は野",
    21: "19特は京 49特く新大 59特は京",
    22: "50特は京"
};
/* 日根野 阪和線 (鳳・天王寺・大阪方面)。特急は天王寺の表で出すので、ここでは使わない */
const HANWA_HINENO_UP_TT = {
    4:  "35天",
    5:  "3天 19天 28R天 31天 34特く新大 40天 47R天 52天 59区天",
    6:  "1直大 8天 10R天 18天 21特く新大 23R天 30直大 35天 38直大 41特は京 45快天 49天 54直大 56天",
    7:  "4直大 7天 11特く新大 17直大 20天 27直大 31天 36特は京 37快天 45直大 49天 51快天 59直大",
    8:  "5特は京 6天 9快天 18空紀大 22区天 27快天 30特く新大 33空紀大 39区天 48空紀大 50特は京 56区天",
    9:  "4特く新大 6空紀大 18空紀大 20特は京 27区天 33空紀大 41区天 47空紀大 51特は京 55区天",
    10: "3空紀大 9特く京 10区天 18空紀大 34空紀大 48空紀大",
    11: "3空紀大 8特く新大 18空紀大 33空紀大 48空紀大",
    12: "3空紀大 8特く新大 18空紀大 35空紀大 48空紀大",
    13: "3空紀大 18空紀大 35空紀大 48空紀大",
    14: "3空紀大 8特く新大 18空紀大 35空紀大 48空紀大",
    15: "3空紀大 8特く新大 18空紀大 26区天 33空紀大 41区天 48空紀大 51区天",
    16: "2空紀大 6区天 8特く新大 18空紀大 25区天 33空紀大 40区天 47空紀大",
    17: "2空紀大 6R天 8特く新大 17空紀大 21R天 32空紀大 35R天 47空紀大 49天",
    18: "0空紀大 8特く新大 14空紀大 19快天 30空紀大 36快天 47空紀大 50快天",
    19: "2空紀大 5快天 9特く新大 17空紀大 20快天 32空紀大 40快天 47空紀大 50快天",
    20: "2空紀大 5快天 17空紀天 32空紀大 51空紀天",
    21: "2空紀大 17空紀天 23特く新大 25天 38空紀大 54空紀大",
    22: "2天 5空大 20天 27空紀天 43空紀大 48天",
    23: "3空天 7天 24空紀大"
};
/* 日根野 和歌山方面・関西空港方面 (検査で本数を比べるだけに使う) */
const HANWA_HINENO_WAKAYAMA_TT = {
    5: "13和 32和", 6: "13和 52紀和", 7: "0和 8紀海 21紀◎湯 28和 39紀◎和 53紀◎和 58区和",
    8: "7紀◎和 12和 21紀和 25特く新 38紀和 53紀和", 9: "12紀和 23紀和 39紀和 46特く白 54紀和",
    10: "9紀和 22紀和 36紀和 51紀和 57特く白", 11: "8紀和 24紀和 36紀和 51紀和 57特く白",
    12: "6紀和 21紀和 36紀和 51紀和 57特く新", 13: "6紀和 21紀和 36紀和 51紀和 57特く白",
    14: "6紀和 21紀和 36紀和 51紀和", 15: "6紀和 21紀和 36紀和 51紀和 57特く新",
    16: "6紀和 21紀和 35紀和 52紀和 58特く白", 17: "8紀和 24紀和 38紀和 56紀和",
    18: "2特く新 13紀和 27紀和 41紀和 56紀和", 19: "3特く白 13紀和 28紀和 32特く和 41紀和 57紀和",
    20: "2特く新 13紀和 19快和 28紀和 41紀和 49快和 57紀和", 21: "2特く白 13紀和 19快和 32和 41紀和 51快和 58和",
    22: "13紀和 27快和 35特く和 43紀御 59快和", 23: "8和 26紀和 30和 38特く和 44砂", 0: "1和 18和"
};
const HANWA_HINENO_KANKU_TT = {
    5: "34関", 6: "0空関 22関 32空関 50空関", 7: "6空関 19空関 36空関 51空関", 8: "5空関 19空関 37空関 51空関",
    9: "10空関 21空関 37空関 52空関", 10: "7空関 20空関 35空関 49空関", 11: "6空関 21空関 34空関 49空関",
    12: "4空関 19空関 34空関 49空関", 13: "4空関 19空関 34空関 49空関", 14: "4空関 19空関 34空関 49空関",
    15: "4空関 19空関 34空関 49空関", 16: "4空関 19空関 34空関 50空関", 17: "6空関 22空関 36空関 48特は関 54空関",
    18: "10空関 18特は関 25空関 40空関 47特は関 54空関", 19: "11空関 17特は関 25空関 39空関 47特は関 55空関",
    20: "11空関 17特は関 25空関 39空関 47特は関 55空関", 21: "10空関 17特は関 26空関 39空関 49特は関",
    22: "11空関 21空関 41空関", 23: "6空関 24空関"
};
/* 行先の記号。「大」(大阪方面) は環状線の京橋を通って天王寺 (環状線ホーム) まで一周する (下の hanwaLoopUp) */
const HANWA_TT_DEST = { "鳳": "鳳", "府": "和泉府中", "岸": "東岸和田", "熊": "熊取", "日": "日根野", "砂": "和泉砂川",
    "和": "和歌山", "海": "海南", "湯": "湯浅", "御": "御坊", "白": "白浜", "新": "新宮", "関": "関西空港",
    "天": "天王寺", "大": "京橋", "新大": "新大阪", "京": "京都", "野": "野洲" };
/* 種別の記号 → 種別 (type) と画面の呼び方 (kind) */
const HANWA_TT_KIND = {
    "":    { type: "普通", kind: "普通" },
    "区":  { type: "快速", kind: "区間快速" },
    "快":  { type: "快速", kind: "快速" },
    "R":   { type: "快速", kind: "快速", ureshi: true },
    "直":  { type: "快速", kind: "直通快速", join: true },
    "空":  { type: "快速", kind: "関空快速" },
    "紀":  { type: "快速", kind: "紀州路快速" },
    "紀◎": { type: "快速", kind: "紀州路快速", south: "快速" },
    "空紀": { type: "快速", kind: "関空快速・紀州路快速", join: true },
    "空紀◎": { type: "快速", kind: "関空快速・紀州路快速", join: true, south: "快速" },
    "特は": { type: "特急", exp: "はるか" },
    "特く": { type: "特急", exp: "くろしお" },
    "特ら": null
};
/** 時刻表の文字列を [{ h, m, code, dests: [行先…] }] にする (0時台は24時として持つ) */
function hanwaParseTT(tt) {
    const out = [];
    Object.keys(tt).map(Number).forEach(h => {
        tt[h].split(/\s+/).forEach(tok => {
            const m = /^(\d+)(空紀◎|空紀|紀◎|特は|特く|特ら|区|快|R|直|空|紀)?(.+)$/.exec(tok);
            if (!m) return;
            out.push({ h: h < 4 ? h + 24 : h, m: Number(m[1]), code: m[2] || "",
                       dests: m[3].split("・").map(d => HANWA_TT_DEST[d] || d) });
        });
    });
    return out.sort((a, b) => (a.h * 60 + a.m) - (b.h * 60 + b.m));
}

/* ------------------------------------------------------------------ 番線 (配線略図と Wikipedia の各駅ののりば。2026-12 総点検)

   ■ 出典
     配線 … 配線略図.net 阪和線 (スクリーンショット (943)〜(947)。docs/data/hanwa-haisen.md)。書き起こしと図が食い違う所は図を採った
     番号 … Wikipedia の各駅の記事の「のりば」(JRおでかけネットの構内図が出典)。2026-12-08 に取り直した
   ■ 書き方
     ラベルの並び = 下り線 (Hanwa_Up。天王寺→和歌山) の本線・待避線、上り線 (Hanwa_Down) の本線・待避線。
     本線を先に書く (急行・快速は先頭の番線から、普通は待避のできる駅で後ろの番線 (待避線) から探すので)。
     ys は縦位置 (下り線の位置 u・上り線の位置 d から)。「内側」= 上下線のあいだ、「外側」= その外。
     略図 (944〜946) は上が下り線 (東側)。Super-TID は 180度回した向き (上が上り線) で描く。 */
const _hwIn = (y, o) => y + (o > y ? 15 : -15);      // 上下線のあいだ (内側) の線
const _hwOut = (y, o) => y + (o > y ? -15 : 15);     // 外側の線
/* 島式2面4線 (本線が内側、待避線が外側。ホームは本線と待避線のあいだ): 下り本線・下り待避線・上り本線・上り待避線 */
const _hwIsland = (u, d) => [_hwIn(u, d), _hwOut(u, d), _hwIn(d, u), _hwOut(d, u)];
/* 相対式2面2線 (分岐器の無い棒線駅)。dn = 下りののりば、up = 上りののりば (Wikipedia の各駅ののりば) */
const _hwTwo = (dn, up) => ({ labels: [dn, up], lanes: [true, true], ys: (u, d) => [u, d] });
const HANWA_PLATFORMS = {
    /* ---- 相対式2面2線の駅 (略図 944〜946 で分岐器なし)。Wikipedia の各駅ののりば:
         1番が下り … 美章園・南田辺・長居・我孫子町・浅香・三国ケ丘・百舌鳥・津久野・富木・北信太・信太山・久米田・
                     下松・和泉橋本・東佐野・新家・和泉鳥取
         1番が上り … 堺市・山中渓・六十谷・紀伊中ノ島 */
    "美章園": _hwTwo("1", "2"), "南田辺": _hwTwo("1", "2"), "長居": _hwTwo("1", "2"), "我孫子町": _hwTwo("1", "2"),
    "浅香": _hwTwo("1", "2"), "堺市": _hwTwo("2", "1"), "三国ケ丘": _hwTwo("1", "2"), "百舌鳥": _hwTwo("1", "2"),
    "津久野": _hwTwo("1", "2"), "富木": _hwTwo("1", "2"), "北信太": _hwTwo("1", "2"), "信太山": _hwTwo("1", "2"),
    "久米田": _hwTwo("1", "2"), "下松": _hwTwo("1", "2"), "和泉橋本": _hwTwo("1", "2"), "東佐野": _hwTwo("1", "2"),
    "新家": _hwTwo("1", "2"), "和泉鳥取": _hwTwo("1", "2"), "山中渓": _hwTwo("2", "1"), "六十谷": _hwTwo("2", "1"),
    "紀伊中ノ島": _hwTwo("2", "1"),
    /* ---- 島式2面4線 (4線2ホーム)。内側の2線が本線、外側の2線が待避線。ホームは本線と待避線のあいだ (略図の台形の枠の中のホーム)
       鶴ケ丘 … 1・2番 上り / 3・4番 下り。2・3番が本線 (高架) */
    "鶴ケ丘":   { labels: ["3", "4", "2", "1"], lanes: [true, true, true, true], ys: _hwIsland },
    /* 和泉府中・東岸和田・東貝塚・熊取・紀伊 … 1・2番 下り / 3・4番 上り。2・3番が本線 */
    "和泉府中": { labels: ["2", "1", "3", "4"], lanes: [true, true, true, true], ys: _hwIsland },
    "東岸和田": { labels: ["2", "1", "3", "4"], lanes: [true, true, true, true], ys: _hwIsland },
    "東貝塚":   { labels: ["2", "1", "3", "4"], lanes: [true, true, true, true], ys: _hwIsland },
    "熊取":     { labels: ["2", "1", "3", "4"], lanes: [true, true, true, true], ys: _hwIsland },
    "紀伊":     { labels: ["2", "1", "3", "4"], lanes: [true, true, true, true], ys: _hwIsland },
    /* 長滝・和泉砂川 … 1・2番 上り / 3・4番 下り。2・3番が本線。
       ★長滝は以前「上野芝と同じ (本線にホーム無し)」としていたが、略図 945 を見直すとホームは台形の枠の中
         (本線と待避線のあいだの島式)。Wikipedia (島式2面4線) とも合う */
    "長滝":     { labels: ["3", "4", "2", "1"], lanes: [true, true, true, true], ys: _hwIsland },
    "和泉砂川": { labels: ["3", "4", "2", "1"], lanes: [true, true, true, true], ys: _hwIsland },
    /* 杉本町 … 島式2面4線。略図 944: 上から 線1 (待避線)・ホーム・線2 (下り本線)・線3 (上り側の待避線。上下線のあいだ)・ホーム・線4 (上り本線)。
       Wikipedia: 奇数番線 (1・3番) が本線で柵があり使わない (通過だけ)。2番 上り・4番 下り に停まる。
       → 下り: 3番 本線 (内側)・4番 (外側)、上り: 1番 本線 (外側)・2番 (内側)。上り側だけ本線が外側 */
    "杉本町":   { labels: ["3", "4", "1", "2"], lanes: [false, true, false, true],
                  ys: (u, d) => [_hwIn(u, d), _hwOut(u, d), _hwOut(d, u), _hwIn(d, u)] },
    /* 上野芝 … 相対式2面2線 ＋ 中央に通過線 2本 (新幹線型)。ホームは外側の線の外 (略図 944)。1番 下り・2番 上り */
    "上野芝":   { labels: ["下通", "1", "上通", "2"], lanes: [false, true, false, true], ys: _hwIsland },
    /* 和歌山 … 5面8線 (JR 1〜8番、6番は欠番) ＋ 貴志川線 9番。阪和線が使うのは 1番 (単式)・2・3番 (島式)・4・5番 (島式) の
       5線3ホーム (Wikipedia 和歌山駅・略図 946)。1番 くろしお上り、2・3番 阪和線上り (2番はきのくに線へ入れない)、
       4・5番 阪和線上り・きのくに線 (くろしお下りは4番)。7・8番 (和歌山線・紀勢本線 和歌山市方) と 9番 (貴志川線) は持たない。
       略図の並び (上 = 下り線の側から): 4・5番の島式 / 2・3番の島式 / 下り本線 … 1番 (単式)。1番が上り線の側 (Super-TID の上)。
       2・3番のどちらが上かは略図で読み切れない (2番を1番の側にした)。
       頭端の扱い (上下で番線を共有し、着いた番線のまま向きを変える)。上下の線路の位置だけに置く (間に置くと待避線が足される) */
    "和歌山":   { labels: ["1", "2", "3", "4", "5"], lanes: [true, true, true, true, true],
                  ys: (u, d) => [_hwOut(d, u), _hwIn(d, u), u + (d > u ? 20 : -20), u, u + (d > u ? -20 : 20)] },
    /* 関西空港線 りんくうタウン … 島式2面4線のうち JR は内側の 2番 (下り 関西空港方面)・3番 (上り)。外側の 1・4番は南海 (Wikipedia) */
    "りんくうタウン": { labels: ["2", "3"], lanes: [true, true], ys: (u, d) => [u, d] },
    /* 関西空港 … JR は島式1面2線の 3番 (天王寺・大阪方面)・4番 (はるか・関空快速)。1・2番は南海 (Wikipedia)。
       略図 947 は南海の島式ホームも合わせて2面4線に描いている。行き止まりで、着いた番線のまま向きを変える */
    "関西空港": { labels: ["3", "4"], lanes: [true, true], ys: (u, d) => [u, d] },
    /* 東羽衣 … 1面1線の高架駅 (行き止まり)。Wikipedia ののりば表に番号が無いので「のりば」と呼ぶ */
    "東羽衣":   { labels: ["のりば"], lanes: [true], ys: (u, d) => [u] },
};
/* 天王寺・日根野・鳳の番線は、乗り換え駅を1つの駅にした表 (js/03-stations.js の MERGED_STATIONS) にある */
/* 和歌山より先 (きのくに線。くろしお・紀州路快速の一部) は和歌山で線路図の外へ出る */
const KINOKUNI_BEYOND = ["海南", "湯浅", "御坊", "紀伊田辺", "白浜", "新宮"];
KINOKUNI_BEYOND.forEach(d => { BEYOND_LINE_END[d] = "和歌山"; });
/* くろしおの直通 (新大阪 → 梅田貨物線 → 西九条 → 天王寺 → 阪和線) の行先にきのくに線の駅を足す */
LINE_JUNCTIONS.forEach(j => {
    if ((j.at === 48 && j.to === "UmedaN_Down") || (j.at === 53 && j.from === "UmedaS_Up" && j.to === "LoopW_Up") ||
        (j.at === 59 && j.to === "Hanwa_Up"))
        /* ★行先の配列はほかの行 (桜島線の SAKURAJIMA_PLACES など) と共有していることがあるので、写してから足す
             (以前は共有の配列に足してしまい、くろしお 白浜・新宮行きが西九条で桜島線へ入っていた。利用者の指摘 2026-12) */
        j.dests = j.dests.concat(KINOKUNI_BEYOND.filter(d => j.dests.indexOf(d) < 0));
});
LINE_TURNS.forEach(u => { if (u.at === 59 && u.to === "Hanwa_Up" && u.dests) u.dests = u.dests.concat(KINOKUNI_BEYOND.filter(d => u.dests.indexOf(d) < 0)); });
Object.keys(HANWA_PLATFORMS).forEach(n => { STATION_PLATFORM_RULES[n] = HANWA_PLATFORMS[n]; });
Object.assign(STATION_SHARED_LANES, { "和歌山": "all", "関西空港": "all", "東羽衣": "all" });
Object.assign(STATION_REVERSE_SINGLE_LINE, {
    "和歌山": "阪和線の終点。阪和線の 1〜5番は紀伊中ノ島方ののどで上下につながり、着いた番線のまま向きを変える (略図 946)",
    "関西空港": "関西空港線の終点 (JR 3・4番)。日根野方に両渡り2組 (略図 947)。着いた番線のまま向きを変える",
    "東羽衣": "羽衣線の終点 (1面1線の行き止まり)"
});
/* 上下の本線をつなぐ渡り線 (略図 944〜947)。Super-TID の TID_JUNCTIONS (js/40-tid-theme.js) と同じ場所 */
Object.assign(STATION_REVERSE_BY_CROSSOVER, {
    "杉本町":   [["Hanwa_Up", "Hanwa_Down"]],                                // 和歌山方に 下り本線 → 上り側の待避線 (2番) の片渡り
    "鳳":       [["Hanwa_Up", "Hanwa_Down"], ["Hanwa_Up", "Hanwa_Down"]],    // 天王寺方に片渡り2つ、和歌山方に両渡り2組
    "和泉府中": [["Hanwa_Up", "Hanwa_Down"]],                                // 天王寺方に片渡り
    "東岸和田": [["Hanwa_Up", "Hanwa_Down"]],                                // 天王寺方に片渡り
    "東貝塚":   [["Hanwa_Up", "Hanwa_Down"]],                                // 天王寺方に片渡り (2013年に折り返し設備)
    "熊取":     [["Hanwa_Up", "Hanwa_Down"], ["Hanwa_Up", "Hanwa_Down"]],    // 天王寺方・和歌山方に片渡り
    "日根野":   [["Hanwa_Up", "Hanwa_Down"], ["Hanwa_Up", "Hanwa_Down"]],    // 熊取方に片渡り2つ、長滝方に両渡り
    "和泉砂川": [["Hanwa_Up", "Hanwa_Down"], ["Hanwa_Up", "Hanwa_Down"]],    // 天王寺方・和歌山方に片渡り
    "紀伊":     [["Hanwa_Up", "Hanwa_Down"]],                                // 天王寺方に片渡り
    "りんくうタウン": [["Kanku_Up", "Kanku_Down"]]                           // 関西空港方に片渡り (強風で連絡橋が止まったときの折り返し)
});
/* 渡り線がどちら側ののどにあるか (js/03-stations.js の STATION_REVERSE_SIDE)。阪和線は Hanwa_Up (dir 1) が下り = 天王寺から来る列車。
     up   … 天王寺方から来た列車 (dir 1) が天王寺方へ折り返せる (天王寺方に渡り線がある)
     down … 和歌山方から来た列車 (dir -1) が和歌山方へ折り返せる (和歌山方に渡り線がある)
   ★利用者の指摘 (2026-12): 書いていなかったので両向きとも折り返せる扱いになり、
     天王寺方にしか渡り線の無い東貝塚で上りを折り返して熊取行きにするなど、配線の上でできない折り返しをしていた */
Object.assign(STATION_REVERSE_SIDE, {
    "杉本町":   { up: false, down: true },    // 和歌山方だけ
    "鳳":       { up: true,  down: true },
    "和泉府中": { up: true,  down: false },   // 天王寺方だけ
    "東岸和田": { up: true,  down: false },
    "東貝塚":   { up: true,  down: false },
    "熊取":     { up: true,  down: true },
    "日根野":   { up: true,  down: true },
    "和泉砂川": { up: true,  down: true },
    "紀伊":     { up: true,  down: false }
});
/* 待避・転線のできる駅 (天王寺・日根野・鳳は1つの駅の表で決める) */
["鶴ケ丘", "杉本町", "上野芝", "和泉府中", "東岸和田", "東貝塚", "熊取", "長滝", "和泉砂川", "紀伊"].forEach(n => {
    if (OVERTAKE_STATIONS.indexOf(n) < 0) OVERTAKE_STATIONS.push(n);
    if (PASSING_STATIONS.indexOf(n) < 0) PASSING_STATIONS.push(n);
});
["和泉府中", "東岸和田", "東貝塚", "熊取", "和泉砂川", "紀伊", "和歌山", "関西空港", "りんくうタウン"].forEach(n => {
    if (SWITCHABLE_STATIONS.indexOf(n) < 0) SWITCHABLE_STATIONS.push(n);
});
/* 番線の使い分け (本線の待避駅と同じ書き方。js/03-stations.js の STATION_PLATFORM_USE)
   待避駅 … 普通は外側の待避線のホームに入り、快速・特急は本線 (真ん中) を通る。ふさがっていればもう一方も使う。
            杉本町・上野芝は本線にホームが無いので、普通は待避線のホームだけ (空かなければ手前で待つ)。
   HANWA_PASSING_USE … 普通の順 (下りの待避線・下りの本線・上りの待避線・上りの本線)。快速・特急はその逆 (本線から) */
const HANWA_PASSING_USE = {
    "鶴ケ丘":   ["4", "3", "1", "2"], "和泉府中": ["1", "2", "4", "3"], "東岸和田": ["1", "2", "4", "3"],
    "東貝塚":   ["1", "2", "4", "3"], "熊取":     ["1", "2", "4", "3"], "紀伊":     ["1", "2", "4", "3"],
    "長滝":     ["4", "3", "1", "2"], "和泉砂川": ["4", "3", "1", "2"]
};
Object.keys(HANWA_PASSING_USE).forEach(n => {
    const loc = HANWA_PASSING_USE[n];
    const main = [loc[1], loc[0], loc[3], loc[2]];
    STATION_PLATFORM_USE[n] = { "普通": { normal: loc.slice() }, "快速": { normal: main }, "特急": { normal: main } };
});
STATION_PLATFORM_USE["杉本町"] = { "普通": { normal: ["4", "2"] }, "快速": { normal: ["3", "4", "1", "2"] }, "特急": { normal: ["3", "4", "1", "2"] } };
STATION_PLATFORM_USE["上野芝"] = { "普通": { normal: ["1", "2"] }, "快速": { normal: ["下通", "1", "上通", "2"] }, "特急": { normal: ["下通", "1", "上通", "2"] } };
Object.assign(STATION_PLATFORM_USE, {
    // 和歌山 … くろしお下りは4番、上りは1番。阪和線の普通・快速は 2・3番を先に (Wikipedia: 日中は 2・3番に紀州路快速)
    "和歌山": { "特急": { normal: ["4", "1", "5"] }, "快速": { normal: ["3", "2", "5", "4"] }, "普通": { normal: ["2", "3", "5", "4"] } },
    // 関西空港 … 4番 はるか (京都方面)・3番 関空快速 (天王寺・大阪方面)
    "関西空港": { "特急": { normal: ["4", "3"] }, "快速": { normal: ["3", "4"] }, "普通": { normal: ["3", "4"] } }
});

/* 引上線・留置線 (本物の線路 Sid_*。js/35-sidings.js が使う。2026-12 利用者の指摘「描くだけでなく使えるように」)
   天王寺 … 阪和線ホームの東部市場前方 (美章園方) に引上線1本。1番・2・3番の線から入る (略図 943・Wikipedia 天王寺駅「阪和線ホームの東側に引上線1本」)
   和歌山 … 紀三井寺方 (宮前方) に留置線 2線と、踏切を挟んで1線 (Wikipedia 和歌山駅)。略図 946 では 4・5番の線と下り本線 (1番) の延長から入る
   天王寺・和歌山で次の枠を長く待つ列車 (SIDING_MIN_LAYOVER 以上) は、ここで待って発車の2分前にホームへ戻る (hanwaReady)。
   ★日根野の長滝方の細線・鳳の線4の下の細線は保守用車の側線とみられる (略図の細線。凡例が切れていて判読不能) ので線路にしない。
     日根野・鳳は車両所 (日根野支所・鳳派出所) で留置する */
SIDINGS["天王寺 阪和線"] = { id: "TennojiHanwa", station: "天王寺", name: "阪和線 引上線", idx: 59, pos: 59 * UNITS_PER_STATION + 1, side: "L",
                      from: ["Hanwa_Up", "Hanwa_Down"], labels: ["1", "2・3"], lanes: 2, rows: ["Hanwa_Down", "Hanwa_Up"],   // 引上線は2線 (利用者の指摘 2026-12)
                      ref: "スクリーンショット (943)・Wikipedia 天王寺駅" };
SIDINGS["和歌山"] = { id: "Wakayama", station: "和歌山", name: "留置線 (紀三井寺方)", idx: 93, pos: 93 * UNITS_PER_STATION + 1, side: "L",
                      from: ["Hanwa_Up", "Hanwa_Down"], labels: ["1", "4", "5"], lanes: 3, rows: ["Hanwa_Down", "Hanwa_Up"],
                      ref: "スクリーンショット (946)・Wikipedia 和歌山駅" };
TRACKS.push({ id: "Sid_TennojiHanwa", label: "天王寺 阪和線 引上線", dir: 0, type: "siding", siding: "天王寺 阪和線" },
            { id: "Sid_Wakayama", label: "和歌山 留置線", dir: 0, type: "siding", siding: "和歌山" });

/* 営業の時間・在線の目安 (js/10-timetable.js の表に阪和線の行を足す) */
Object.assign(TT_SERVICE_END, { hanwa: 24.6, kanku: 24.2, hagoromo: 23.9 });
Object.assign(TT_ACTIVE_BUDGET, { hanwa: { "普通": 40, "快速": 60, "特急": 20, "回送": 20 },
                                  kanku: { "普通": 6, "快速": 20, "特急": 8, "回送": 6 },
                                  hagoromo: { "普通": 2, "回送": 2 } });

/* ------------------------------------------------------------------ 線区・駅の判定 */
function hanwaOnLine(trackId) { return /^(Hanwa|Kanku|Hagoromo)_/.test(trackId || ""); }
const HANWA_LOCAL_PLACES = _stationsOf(HANWA_STATIONS_MAP, KANKU_STATIONS_MAP, HAGOROMO_STATIONS_MAP);
function hanwaIdx(name) { const i = lineStationIdx("hanwa", name); return i === undefined ? lineStationIdx("kanku", name) : i; }
/** 列車がいる駅の名前 (駅のブロックでなければ "") */
function hanwaHere(t) {
    const b = t && (t.game.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
    return b && isRealStationBlock(b) ? blockStationName(b) : "";
}
function hanwaIsExpress(t, name) { return !!t && t.type === "特急" && (t.trainNo || "").indexOf(name) >= 0; }
const HANWA_EXPRESS_RE = /はるか|くろしお/;

/* ------------------------------------------------------------------ 停車駅 (docs/research/hanwa.md の 2章) */
const HANWA_RAPID_STOPS = ["天王寺", "堺市", "三国ケ丘", "鳳", "和泉府中", "東岸和田", "熊取", "日根野", "和泉砂川", "紀伊", "六十谷", "和歌山"];
const HANWA_KANKU_STOPS_N = ["天王寺", "堺市", "三国ケ丘", "鳳", "和泉府中", "東岸和田", "熊取", "日根野"];
const HANWA_SECTION_STOPS_N = ["天王寺", "堺市", "三国ケ丘", "鳳"];
function hanwaStopsAt(t, name, trackId) {
    if (["貨物", "回送", "臨時"].indexOf(t.type) >= 0) return false;
    if (/^Hagoromo_/.test(trackId)) return true;
    if (t.type === "特急") {
        if (hanwaIsExpress(t, "はるか")) return ["天王寺", "日根野", "関西空港"].indexOf(name) >= 0;
        return ["天王寺", "日根野", "和歌山"].indexOf(name) >= 0;
    }
    if (/^Kanku_/.test(trackId) || t.type === "普通" || !t.hanwaKind) {
        if (t.type === "快速" && !t.hanwaKind && !/^Kanku_/.test(trackId)) return HANWA_RAPID_STOPS.indexOf(name) >= 0;
        return true;
    }
    const idx = hanwaIdx(name);
    const north = idx === undefined || idx <= 84;
    switch (t.hanwaKind) {
        case "区間快速": return (idx !== undefined && idx > 72) || HANWA_SECTION_STOPS_N.indexOf(name) >= 0;
        case "快速": case "直通快速": return HANWA_RAPID_STOPS.indexOf(name) >= 0;
        default:   // 関空快速・紀州路快速 (併結を含む)
            if (north) return HANWA_KANKU_STOPS_N.indexOf(name) >= 0;
            return t.hanwaSouth === "快速" ? HANWA_RAPID_STOPS.indexOf(name) >= 0 : true;
    }
}
(function () {
    const prev = Train.prototype.shouldStop;
    Train.prototype.shouldStop = function (st) {
        if (!st || !st.name) return prev.call(this, st);
        const tid = this.trackId || "";
        if (hanwaOnLine(tid)) {
            if (st.name.indexOf("通過") >= 0) return false;
            if (this.serviceChange && this.serviceChange.at === st.name) return true;
            return hanwaStopsAt(this, st.name, tid);
        }
        /* 環状線・おおさか東線を走る阪和線の直通列車 */
        if (/^(Loop[EW]|Higashi)_/.test(tid)) {
            if (this.type === "特急" && HANWA_EXPRESS_RE.test(this.trainNo || ""))
                return ["新大阪", "大阪", "天王寺"].indexOf(st.name) >= 0;
            if (this.hanwaKind && this.type === "快速") {
                // 関空快速・紀州路快速は環状線の 野田・芦原橋・今宮 を通過 (直通快速は各駅)
                if (this.hanwaKind === "直通快速") return true;
                return ["野田", "芦原橋", "今宮"].indexOf(st.name) < 0;
            }
        }
        return prev.call(this, st);
    };
})();

/** 画面に出す行先 (列車の札・列車情報・線路図)。日根野で分割する下りの 8両は「関西空港・和歌山」のように2つの行先を出す
    (js/17-renderer.js・js/40-tid-theme.js・js/42-tid-ui.js が、この関数があれば使う) */
function trainDestLabel(t) {
    if (!t) return "";
    const sp = t.hanwaSplit;
    if (sp && sp.kishuDest && t.dest && sp.kishuDest !== t.dest && (t.vehicles || []).length >= 2) return t.dest + "・" + sp.kishuDest;
    return t.dest || "";
}
/* 画面に出す種別 (区間快速・関空快速・紀州路快速・R快速 …) */
(function () {
    const prev = trainServiceName;
    trainServiceName = function (t) {
        if (t && t.hanwaKind && t.type === "快速") return (t.ureshi && t.hanwaKind === "快速" ? "R" : "") + t.hanwaKind;
        return prev(t);
    };
})();

/* ------------------------------------------------------------------ 番線の選び方
   天王寺 (1つの駅の表)。環状線から阪和線へ入る直通 (関空快速・はるか・くろしお) は 15番、
   阪和線の頭端に着く列車は 6・7番 (普通)・8・9番・2・3番 / 4・5番 (快速系)・1番 (Wikipedia 天王寺駅のりば)。
   天王寺の番線の使い分けの表 (STATION_PLATFORM_USE["天王寺"]) は環状線・大和路線と共有なので、阪和線の分はここで選ぶ */
const HANWA_TN_HEAD = ["1", "2・3", "4・5", "6・7", "8・9"];
/* 通過線のある待避駅 (阪和線) */
const HANWA_PASS_TRACK_STATIONS = ["鶴ケ丘", "杉本町", "上野芝", "和泉府中", "東岸和田", "東貝塚", "熊取", "長滝", "和泉砂川", "紀伊"];
const HANWA_TURN_LANES = { "鳳": ["3", "1"], "日根野": ["1", "3"], "熊取": ["1"], "和泉府中": ["1"], "東岸和田": ["1"],
                           "東貝塚": ["1"], "和泉砂川": ["4"] };
(function () {
    const prev = Train.prototype.findFreeLane;
    Train.prototype.findFreeLane = function (block, toTrack) {
        const st = block && isRealStationBlock(block) ? blockStationName(block) : "";
        const to = toTrack || this.trackId || "";
        /* 天王寺方から来てその駅で折り返す列車は、本線をふさがないように折り返しの番線へ (Wikipedia 各駅ののりば・ダイヤの節)
           鳳 3番 (当駅折り返しの普通)・1番、日根野 1番 (天王寺・大阪方面へ折り返す列車)、熊取・和泉府中 1番、和泉砂川 4番 */
        /* 日根野で併結する上りの部分列車は 3番 (誘導信号機は3番だけ。Wikipedia 日根野駅)。先着が 3番で待ち、
           後着は空いた番線に着いてすぐ 3番の列車につながる (hanwaJoinStep) */
        if (st === "日根野" && this.hanwaJoin && this.dir === -1) {
            for (const lb of ["3", "4", "2", "1"]) {
                const l = stationLaneIndexOf(st, this.trackId, lb);
                if (l >= 0 && l < block.lanes.length && block.lanes[l] === null && canArriveAt(st, this.trackId, l)) return l;
            }
        }
        const turn = HANWA_TURN_LANES[st];
        if (turn && this.trackId === "Hanwa_Up" && this.dest === st) {
            for (const lb of turn) {
                const l = stationLaneIndexOf(st, "Hanwa_Up", lb);
                if (l >= 0 && l < block.lanes.length && block.lanes[l] === null && canArriveAt(st, "Hanwa_Up", l)) return l;
            }
        }
        if (st === "天王寺" && (/^Hanwa_/.test(to) || /^Hanwa_/.test(this.trackId || ""))) {
            const pick = (labels) => {
                for (const lb of labels) {
                    const l = stationLaneIndexOf("天王寺", "Hanwa_Up", lb);
                    if (l >= 0 && l < block.lanes.length && block.lanes[l] === null) return l;
                }
                return -1;
            };
            // 環状線から阪和線へ (下りの直通)
            if (to === "Hanwa_Up" && !/^Hanwa_/.test(this.trackId || "")) return pick(["15"]);
        }
        /* ★天王寺の環状線ホーム (利用者の指定の表): 阪和線から環状線へは18番、大和路線から環状線へは17番、
             環状線から大和路線へは16番、外回りで着く関空・紀州路快速は13番 (12・13番は1本の線)、大和路快速・普通は14番 */
        if (st === "天王寺") {
            const pickOn = (tid, labels) => {
                for (const lb of labels) {
                    const l = stationLaneIndexOf("天王寺", tid, lb);
                    if (l >= 0 && l < block.lanes.length && block.lanes[l] === null) return l;
                }
                return -1;
            };
            const cur = this.trackId || "";
            if (to === "LoopW_Down" && cur === "Hanwa_Down") { const l = pickOn(cur, ["18", "17"]); if (l >= 0) return l; }
            if (to === "LoopW_Down" && cur === "Yamatoji_Down") { const l = pickOn(cur, ["17", "18"]); if (l >= 0) return l; }
            if (to === "Yamatoji_Up" && /^Loop/.test(cur)) { const l = pickOn("Yamatoji_Up", ["16"]); if (l >= 0) return l; }
            if (to === "LoopW_Down" && /^Loop/.test(cur) && this.dest === "天王寺") {
                const l = pickOn("LoopW_Down", (this.hanwaKind || this.hanwaLoopUp) ? ["12・13", "14"] : ["14", "12・13"]);
                if (l >= 0) return l;
            }
        }
        if (st === "天王寺" && (/^Hanwa_/.test(to) || /^Hanwa_/.test(this.trackId || ""))) {
            const pick = (labels) => {
                for (const lb of labels) {
                    const l = stationLaneIndexOf("天王寺", "Hanwa_Up", lb);
                    if (l >= 0 && l < block.lanes.length && block.lanes[l] === null) return l;
                }
                return -1;
            };
            // 阪和線から天王寺止まり
            if (this.trackId === "Hanwa_Down" && this.dest === "天王寺")
                return pick(this.type === "普通" || this.type === "回送" ? ["6・7", "8・9", "2・3", "4・5", "1"] : ["2・3", "4・5", "1", "6・7", "8・9"]);
        }
        /* ★待避駅 (通過線のある駅) では、止まる列車はホームのある線だけ・通過する列車は通過線を先に (2026-12 利用者の指摘:
             上野芝などで普通が通過線に入って止まり続け、後ろの普通・快速まで止まっていた) */
        if (HANWA_PASS_TRACK_STATIONS.indexOf(st) >= 0 && /^Hanwa_/.test(this.trackId || "") && st !== this.dest) {
            const stops = this.type !== "回送" && this.type !== "貨物" && typeof this.passengerStopsAt === "function" && this.passengerStopsAt(st);
            const tid = this.trackId;
            const lanesOf = (wantPlat) => {
                const out = [];
                for (let l = 0; l < block.lanes.length; l++) if (block.lanes[l] === null && !!isPlatformLane(st, tid, l) === wantPlat && canArriveAt(st, tid, l)) out.push(l);
                return out;
            };
            if (stops) { const p = lanesOf(true); return p.length ? p[0] : -1; }
            const thr = lanesOf(false);
            if (thr.length) return thr[0];
        }
        return prev.call(this, block, toTrack);
    };
    /* 生成のときの番線の希望 (hanwaLane) */
    const prevPick = pickRouteLane;
    pickRouteLane = function (block, stName, trackId, mode, type, hour, outer) {
        const want = globalThis.__hanwaLaneWant;
        if (want && hanwaOnLine(trackId)) {
            for (const lb of want) {
                const l = stationLaneIndexOf(stName, trackId, lb);
                if (l >= 0 && block.lanes[l] === null) return l;
            }
        }
        const l = prevPick(block, stName, trackId, mode, type, hour, outer);
        // 天王寺から阪和線へ出す列車 (天王寺始発) は頭端の 1〜8番から
        if (stName === "天王寺" && /^Hanwa_/.test(trackId) && (l < 0 || HANWA_TN_HEAD.indexOf(platformLabelOf(stName, trackId, l)) < 0)) {
            for (const lb of ["2・3", "4・5", "1", "6・7", "8・9"]) {
                const k = stationLaneIndexOf(stName, trackId, lb);
                if (k >= 0 && block.lanes[k] === null) return k;
            }
            return -1;
        }
        return l;
    };
})();

/* ------------------------------------------------------------------ 所要時間 (枠の時刻を逆算するための見込み)

   はるかは京都を、関空快速は天王寺 (環状線ホーム) を、上りの部分列車は和歌山・関西空港を、時刻表の駅の時刻より
   この時間だけ前に出す。実際にかかった時間で少しずつ直す (hanwaLearn)。単位は秒 */
const HANWA_LEAD = {
    kyoto: 60 * 60,     // 京都 → 天王寺 (はるか)
    shin:  35 * 60,     // 新大阪 → 天王寺 (くろしお)
    loop:  42 * 60,     // 天王寺12番 → 内回り一周 → 天王寺 15番 (関空快速・紀州路快速。2026-12 利用者の指定の運行に合わせて一周ぶん)
    kt:    50 * 60,     // 関西空港 → 天王寺 (はるか上り)
    wt:    70 * 60,     // 和歌山 → 天王寺 (くろしお上り)
    wk:    50 * 60,     // 和歌山 → 日根野 (紀州路快速の部分列車。日根野で 5分待つぶんを含む。走らせて測ると 45〜50分)
    kh:    15 * 60,     // 関西空港 → 日根野 (関空快速の部分列車。日根野で待つぶんを含む)
    feed:  75 * 60      // 日根野支所 (鳳派出所) → 天王寺 (送り込みの回送)
};
const HANWA_LEAD_REF = { kyoto: "天王寺", shin: "天王寺", loop: "天王寺", kt: "天王寺", wt: "天王寺", wk: "日根野", kh: "日根野", feed: "天王寺" };
const HANWA_LEAD_MARGIN = { wk: 300, kh: 240 };   // 日根野に着いてから併結の相手を待つ余裕 (秒)
function hanwaLearn(t, refName) {
    const k = t.hanwaLeadKey;
    if (!k || t.hanwaLeadDone || !(t.hanwaDepAt > 0) || HANWA_LEAD_REF[k] !== refName) return;
    t.hanwaLeadDone = true;
    const obs = t.game.currentTime - t.hanwaDepAt + (HANWA_LEAD_MARGIN[k] || 0);
    if (obs < 300 || obs > 3 * 3600) return;
    HANWA_LEAD[k] = Math.round(HANWA_LEAD[k] * 0.6 + obs * 0.4);
    (t.game.hanwaLeadLog = t.game.hanwaLeadLog || []).push({ k: k, obs: obs, lead: HANWA_LEAD[k] });
}

/* ------------------------------------------------------------------ 時刻表の枠

   1日ぶんの枠を日ごとに作る。kind:
     tn       … 天王寺 (阪和線ホーム) 発の下り。普通・区間快速・快速・R快速・関空快速 (単独)
     loop     … 関空快速・紀州路快速 (併結)。天王寺の環状線ホームを出て内回りを一周し、天王寺 15番 (ref) から阪和線へ
     haruka   … 京都発の下りのはるか (ref は天王寺の時刻)
     kuro     … 新大阪発の下りのくろしお (ref は天王寺の時刻)
     hn       … 日根野発の上り (普通・快速・R快速・区間快速。天王寺行き)
     join     … 日根野で併結して出る上り (関空快速・紀州路快速・直通快速)。部分列車は和歌山・関西空港から
     kankuUp  … 関西空港発の関空快速 (単独。ref は日根野の時刻)
     harukaUp … 関西空港発の上りのはるか (ref は天王寺の時刻)
     kuroUp   … 和歌山 (線路図の外) から入る上りのくろしお (ref は天王寺の時刻)
   枠 = { kind, ref (時刻表の時刻・秒), leadKey, type, hanwaKind, dest, kishuDest, south, ureshi, name, holder, done } */
/* ★関空快速・紀州路快速・直通快速を環状線へ直通させるか (false なら天王寺の阪和線ホーム発着。環状線が乱れたときの運転整理の形)。
     上り: 日根野 → 天王寺で外回り (LoopW_Down) → 西九条 → 福島 (折り返しの端) → 大阪 → 京橋。
     下り: 京橋で次の下りの枠を受け持ち → 寺田町 (折り返しの端) → 天王寺で阪和線 (15番) → 日根野で分割 */
const HANWA_LOOP_THROUGH = true;
function hanwaSlotAt(s) { return s.leadKey ? s.ref - HANWA_LEAD[s.leadKey] : s.ref; }
Spawner.prototype.hanwaSlotsOf = function (day) {
    this.hanwaDays = this.hanwaDays || {};
    if (this.hanwaDays[day]) return this.hanwaDays[day];
    for (const k in this.hanwaDays) if (Number(k) < day - 1) delete this.hanwaDays[k];
    const base = day * 86400, list = [];
    const at = (e) => base + e.h * 3600 + e.m * 60;
    const mk = (kind, e, extra) => Object.assign({ kind: kind, ref: at(e), holder: null, done: false, nextTry: 0, day: day }, extra);
    hanwaParseTT(HANWA_TENNOJI_TT).forEach(e => {
        const K = HANWA_TT_KIND[e.code];
        if (!K) return;
        if (K.exp === "はるか") list.push(mk("haruka", e, { leadKey: "kyoto", type: "特急", exp: "はるか", dest: "関西空港" }));
        else if (K.exp === "くろしお") list.push(mk("kuro", e, { leadKey: "shin", type: "特急", exp: "くろしお", dest: e.dests[0] }));
        else if (e.dests.length > 1 && !HANWA_LOOP_THROUGH) list.push(mk("tn", e, { type: K.type, hanwaKind: K.kind, dest: e.dests[0],
                                                              kishuDest: e.dests[1], south: K.south || null }));
        else if (e.dests.length > 1) list.push(mk("loop", e, { leadKey: "loop", type: K.type, hanwaKind: K.kind, dest: e.dests[0],
                                                              kishuDest: e.dests[1], south: K.south || null }));
        else list.push(mk("tn", e, { type: K.type, hanwaKind: K.kind, dest: e.dests[0], ureshi: !!K.ureshi }));
    });
    hanwaParseTT(HANWA_TENNOJI_LTD_UP_TT).forEach(e => {
        const K = HANWA_TT_KIND[e.code];
        if (!K || !K.exp) return;
        if (K.exp === "はるか") list.push(mk("harukaUp", e, { leadKey: "kt", type: "特急", exp: "はるか", dest: e.dests[0] }));
        else list.push(mk("kuroUp", e, { leadKey: "wt", type: "特急", exp: "くろしお", dest: e.dests[0] }));
    });
    hanwaParseTT(HANWA_HINENO_UP_TT).forEach(e => {
        const K = HANWA_TT_KIND[e.code];
        if (!K || K.exp) return;
        const upDest = (e.dests[0] === "京橋" && !HANWA_LOOP_THROUGH) ? "天王寺" : e.dests[0];
        if (K.join) list.push(mk("join", e, { type: K.type, hanwaKind: K.kind, dest: upDest }));
        else if (K.kind === "関空快速") list.push(mk("kankuUp", e, { leadKey: "kh", type: K.type, hanwaKind: K.kind, dest: upDest }));
        else list.push(mk("hn", e, { type: K.type, hanwaKind: K.kind, dest: e.dests[0], ureshi: !!K.ureshi }));
    });
    // 特急の号 (下りは奇数・上りは偶数。時刻順に振る)
    const no = { "はるか": [1, 2], "くろしお": [1, 2] };
    list.sort((a, b) => a.ref - b.ref).forEach(s => {
        if (!s.exp) return;
        const up = /Up$/.test(s.kind);
        s.name = s.exp + no[s.exp][up ? 1 : 0] + "号";
        no[s.exp][up ? 1 : 0] += 2;
    });
    /* ★普通を4本に1本間引く (利用者の指摘 2026-12「阪和線の本数が多すぎる」。シミュレーターの線路の容量では
         時刻表どおりの本数だと待避駅で普通が詰まり、快速の併結にも響いていた)。快速・関空/紀州路快速・特急は間引かない */
    /* ★特急 (はるか・くろしお) も上下それぞれ2本に1本 間引く (利用者の指摘 2026-12「はるか・くろしおが多すぎる」) */
    const cnt = { tn: 0, hn: 0, haruka: 0, harukaUp: 0, kuro: 0, kuroUp: 0 };
    const thinned = list.filter(sl => {
        if (sl.exp && cnt[sl.kind] !== undefined) return (++cnt[sl.kind]) % HANWA_EXPRESS_THIN !== 0;
        if (sl.type !== "普通" || (sl.kind !== "tn" && sl.kind !== "hn")) return true;
        /* ★朝夕のラッシュ (6〜9時台・16時半〜20時台) の普通は間引かず時刻表どおり (2026-12 利用者の指摘
             「阪和線の本数は時刻表通りか。特にラッシュ時間帯」。間引きで 6時台 6→2本・8時台 6→2本・18時台 4→2本になっていた) */
        const hh = ((sl.ref % 86400) / 3600);
        if ((hh >= 6 && hh < 10) || (hh >= 16.5 && hh < 21)) return true;
        cnt[sl.kind]++;
        return cnt[sl.kind] % HANWA_LOCAL_THIN !== 0;
    });
    return (this.hanwaDays[day] = thinned);
};
const HANWA_LOCAL_THIN = 4;   // 普通は この本数に1本 間引く
const HANWA_EXPRESS_THIN = 2; // 特急は この本数に1本 間引く
function hanwaHolder(s) {
    const t = s.holder;
    return (t && t.state !== "finished" && t.hanwaSlot === s) ? t : null;
}
/** 受け持てる次の枠 (kinds のどれか。出る時刻が now+minLead 〜 now+maxLead) */
Spawner.prototype.hanwaNextSlot = function (kinds, minLead, maxLead, filter) {
    const now = this.game.currentTime, day = Math.floor(now / 86400);
    let best = null;
    for (const d of [day - 1, day, day + 1]) {
        if (d < 0) continue;
        for (const s of this.hanwaSlotsOf(d)) {
            if (s.done || kinds.indexOf(s.kind) < 0 || hanwaHolder(s) || (filter && !filter(s))) continue;
            // 普通の待ちが始発駅まで及んでいるあいだは普通の枠を受け持たせない (hanwaLocalOriginBlocked)
            if (s.type === "普通" && (s.kind === "tn" || s.kind === "hn") && hanwaLocalOriginBlocked(this.game, s.kind)) continue;
            const lead = hanwaSlotAt(s) - now;
            if (lead < minLead || lead > maxLead) continue;
            if (!best || hanwaSlotAt(s) < hanwaSlotAt(best)) best = s;
        }
    }
    return best;
};
function hanwaAllSlots(sp) {
    const now = sp.game.currentTime, day = Math.floor(now / 86400);
    const out = [];
    for (const d of [day - 1, day]) if (d >= 0) out.push(...sp.hanwaSlotsOf(d));
    return out;
}
/** 列車の印を消す (別の枠・別の役目に移るとき) */
function hanwaClear(t) {
    t.hanwaSlot = null; t.hanwaJoin = null; t.hanwaRole = null; t.hanwaSplit = null; t.hanwaLoopUp = false;
    t.hanwaLeadKey = null; t.hanwaLeadDone = false; t.hanwaDepAt = 0; t.hanwaStable = false; t.hanwaNext = null; t.hanwaFinalDest = null;
}
/** 着いた列車を発車の準備に戻す */
function hanwaReady(t, stName, timer) {
    t.startName = stName;
    t.state = "waiting_start"; t.timer = Math.max(30, timer);
    t.hasDeparted = false; t.hasStoppedAtCurrent = false; t.isFinalStop = false; t.stuckTime = 0;
    t.serviceChange = null;
    // 引上線・留置線のある駅 (天王寺の阪和線ホーム・和歌山) で長く待つなら、そこで待つ (js/35-sidings.js の sidingStep)
    if (sidingKeyOf(stName, t.trackId) && t.timer >= SIDING_MIN_LAYOVER + SIDING_RETURN_SEC && hanwaOnLine(t.trackId)) t.turnbackAt = stName;
}
/** 列車番号・種別・行先を付け直す */
function hanwaRename(t, type, dest, name, stName) {
    const sp = t.game.spawner;
    sp.activeTrainNos.delete(t.trainNo);
    t.type = type; t.dest = dest;
    t.trainNo = name || sp.generateTrainNumber(type, t.dir, stName, t.trackId, dest);
    t.dutyName = t.trainNo;
    sp.activeTrainNos.add(t.trainNo);
}
/** 枠を受け持たせる (列車はもう発車の向きを向いていること) */
function hanwaTake(t, s, stName, extra) {
    const now = t.game.currentTime;
    hanwaClear(t);
    hanwaRename(t, s.type, s.dest, s.name || null, stName);
    t.hanwaKind = s.type === "特急" ? null : (s.hanwaKind || null);
    t.ureshi = !!s.ureshi;
    t.hanwaSouth = s.south || null;
    t.nextAction = "hanwa_turn";
    t.hanwaSlot = s; s.holder = t;
    if (s.kind === "loop" || s.kind === "haruka" || s.kind === "kuro" || s.kind === "harukaUp" || s.kind === "kuroUp" || s.kind === "kankuUp")
        t.hanwaLeadKey = s.leadKey;
    if (s.kishuDest) t.hanwaSplit = { kishuDest: s.kishuDest, south: s.south || null };
    if (s.dest === "京橋") t.hanwaLoopUp = true;
    if (extra) Object.assign(t, extra);
    hanwaReady(t, stName, hanwaSlotAt(s) - now);
    hanwaNote(t.game, "take", s, t);
}
function hanwaNote(g, ev, s, t) {
    const log = (g.hanwaLog = g.hanwaLog || []);
    log.push({ at: g.currentTime, ev: ev, kind: s ? s.kind : null, ref: s ? s.ref : null, train: t ? t.trainNo : null,
               here: t ? hanwaHere(t) : null });
    if (log.length > 6000) log.splice(0, 1000);
}
/** その駅で向きを変える (着いた番線のまま、または渡り線で)。変えられなければ false */
function hanwaTurn(t, stName) {
    if (t.game.ops.moveToOppositeTrack(t, stName, -t.dir)) return true;
    /* 上下で番線を共有する頭端の番線 (別の番線の表を持つ天王寺の阪和線ホームなど。方転の表は駅名で引くので
       canReverseAt("天王寺") が通らない) は、着いた番線のまま向きだけ変える */
    const g = t.game;
    const blk = (g.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
    const opp = lineTrackId(t.trackId, -t.dir);
    const nb = blk && opp && (g.trackMgr.blocks[opp] || []).find(b => b.x !== -1000 && Math.abs(b.x - blk.x) < 5);
    if (!nb || nb.lanes !== blk.lanes || blk.lanes.indexOf(t) < 0) return false;
    const lb = platformLabelOf(stName, t.trackId, blk.lanes.indexOf(t));
    const headEnd = STATION_REVERSE_SINGLE_LINE[platKey(stName, t.trackId)] ||
        (stName === "天王寺" && HANWA_TN_HEAD.indexOf(lb) >= 0) ||                  // 天王寺の阪和線の頭端ホーム
        (stName === "鳳" && /^Hagoromo_/.test(t.trackId) && lb === "5");          // 鳳の羽衣線ホーム (5番、行き止まりの扱い)
    if (!headEnd) return false;
    t.trackId = opp; t.dir = -t.dir; t.currBlockIndex = nb.index; t.lane = blk.lanes.indexOf(t);
    t.turnbackTrack = null;
    return true;
}

/* ------------------------------------------------------------------ 編成 */
/** 編成を用意する。その駅の留置場 → 日根野・鳳 (日根野支所) の順に探し、無ければ借りる (編成担当の日根野支所が入るまでの受け皿) */
function hanwaVehicles(g, start, type, trackId, dest, name, cars) {
    let vs = null, from = start;
    for (const at of [start, "日根野", "鳳"]) {
        vs = g.fleet.assign(at, type, trackId, dest, name, { noBorrow: true });
        if (vs && vs.length) { from = at; break; }
    }
    /* 4両 (関空快速・紀州路快速の部分列車) を頼んだのに 6両などが来たら返して、4両の編成を探し直す
       (6両が部分列車になって日根野で 6+4・6+6 の10〜12両になっていた。2026-12) */
    if (cars === 4 && vs && vs.length && vs.reduce((a, v) => a + v.cars, 0) !== 4) {
        try {
            g.fleet.release(from, vs);
            const prof = g.fleet.profileFor(start, type, trackId, dest, name);
            const one = g.fleet.findOne(fleetHomeOf(start), prof, 4, [], true, false);
            vs = (one && one[0] && one[0].cars === 4) ? [one[0]] : null;
        } catch (e) { vs = null; }
        if (!vs) return null;
    }
    if (!vs || !vs.length) vs = g.fleet.assign(start, type, trackId, dest, name, null);
    if (!vs || !vs.length) return null;
    // 8両 (4両＋4両) にする
    if (cars === 8 && type !== "特急" && vs.reduce((a, v) => a + v.cars, 0) === 4) {
        try {
            const prof = g.fleet.profileFor(start, type, trackId, dest, name);
            const add = g.fleet.findOne(fleetHomeOf(start), prof, 4, vs, true, false);
            if (add) vs.push(add[0]);
        } catch (e) { /* 足せなければ 4両のまま */ }
    }
    /* 8両 (関空快速・紀州路快速。日根野で分割する) を頼んだのに 6両1本が来たら、同じ所の 4両を2本に替える
       (6両1本では日根野で分割できず、紀州路快速が出なかった。2026-12) */
    if (cars === 8 && type !== "特急" && vs.length === 1 && vs[0].cars !== 4 && vs[0].cars !== 8) {
        try {
            const prof = g.fleet.profileFor(start, type, trackId, dest, name);
            const a = g.fleet.findOne(fleetHomeOf(from), prof, 4, vs, true, true, true);
            const b = a && g.fleet.findOne(fleetHomeOf(from), prof, 4, [a[0]], true, true);
            if (a && b) { g.fleet.release(from, vs); vs = [a[0], b[0]]; }
            else if (a) g.fleet.release(a[1], [a[0]]);
        } catch (e) { /* 6両のまま */ }
    }
    return vs;
}
/** 列車を出す。出せたらその列車 (留置場で出区を待つ列車を含む) */
function hanwaSpawn(g, cfg, cars) {
    cfg.hanwaOwned = true;
    if (!cfg.name) cfg.name = g.spawner.generateTrainNumber(cfg.type, cfg.dir, cfg.startName, cfg.trackId, cfg.dest);
    if (!cfg.vehicles) cfg.vehicles = hanwaVehicles(g, cfg.startName, cfg.type, cfg.trackId, cfg.dest, cfg.dutyName || cfg.name, cars);
    if (!cfg.vehicles) return null;
    const saved = globalThis.__hanwaLaneWant;
    globalThis.__hanwaLaneWant = cfg.hanwaLane || null;
    let ok;
    try { ok = g.addTrain(cfg); } finally { globalThis.__hanwaLaneWant = saved; }
    if (ok === false) return null;
    return g.trains.find(o => o.state !== "finished" && (o.trainNo === cfg.name ||
                              (o.depotOutConfig && o.depotOutConfig.trainNo === cfg.name))) || null;
}

/* ------------------------------------------------------------------ はるか (08-spawner の乱数の はるか は出さない)

   はるかの運転はここ (時刻表の枠) で決める。js/08-spawner-mainline.js の spawnTokkyu が出す
   新大阪発・京都発のはるかは出さない (時刻表に無い時刻のはるかになり、新大阪から湧いて出ていた) */
(function () {
    const prev = GameSystem.prototype.addTrain;
    GameSystem.prototype.addTrain = function (config) {
        if (config && !config.hanwaOwned && config.type === "特急" && /^はるか/.test(config.name || "")) return false;
        const r = prev.call(this, config);
        if (r !== false && config && config.hanwaOwned && config.name) {
            for (const t of this.trains) {
                if (!t || t.state === "finished") continue;
                if (t.trainNo !== config.name && !(t.depotOutConfig && t.depotOutConfig.trainNo === config.name)) continue;
                if (config.hanwaKind) t.hanwaKind = config.hanwaKind;
                if (config.hanwaNext) t.hanwaNext = config.hanwaNext;
                if (config.hanwaSouth) t.hanwaSouth = config.hanwaSouth;
                if (config.ureshi) t.ureshi = true;
            }
        }
        return r;
    };
})();

/* ------------------------------------------------------------------ 着いた列車の折り返し */
(function () {
    const prev = Train.prototype.executeTurnBack;
    Train.prototype.executeTurnBack = function () {
        try {
            const r = hanwaTurnBack(this);
            if (r) return;
        } catch (e) { console.error("阪和線の折り返し: " + e + " " + (e.stack || "")); }
        if (this.nextAction === "hanwa_turn") this.nextAction = "turnback";
        return prev.call(this);
    };
})();
/** 天王寺の阪和線ホーム (1・2・3〜8・9番) で空いている線の数 (列車 t の居る線は除く) */
function hanwaTennojiFree(t) {
    const b = (t.game.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
    if (!b || !b.lanes) return 0;
    return b.lanes.filter((x, l) => !x && /^(1|2・3|4・5|6・7|8・9)$/.test(platformLabelOf("天王寺", t.trackId, l) || "")).length;
}
function hanwaNight(h) { return h >= 22.5 || h < 4.5; }
/** 回送で車両所 (日根野支所・鳳派出所) へ。いま向いている向きのまま、または向きを変えて */
function hanwaToDepot(t, stName, depot) {
    const g = t.game;
    const want = hanwaIdx(depot), here = hanwaIdx(stName);
    const dirTo = (want !== undefined && here !== undefined && want !== here) ? (want > here ? 1 : -1) : t.dir;
    if (/^Kanku_/.test(t.trackId) && depot === "日根野" && t.dir !== -1 && !hanwaTurn(t, stName)) return false;
    if (!/^Kanku_/.test(t.trackId) && dirTo !== t.dir && !hanwaTurn(t, stName)) return false;
    hanwaClear(t);
    hanwaRename(t, "回送", depot, null, stName);
    t.hanwaKind = null;
    t.nextAction = "depot";
    hanwaReady(t, stName, 240);
    hanwaNote(g, "depot", null, t);
    return true;
}
/** 2駅のあいだ (線路 tid の上) に見合わせの区間があるか */
function hanwaSuspendedBetween(g, tid, a, b) {
    const ba = stationBlockOn(g, tid, a), bb = stationBlockOn(g, tid, b);
    if (!ba || !bb) return false;
    for (let i = Math.min(ba.index, bb.index); i <= Math.max(ba.index, bb.index); i++) if (g.trackMgr.isSuspended(tid, i)) return true;
    return false;
}
/** 天王寺方面 (上り線 Hanwa_Down の st〜天王寺) が、新しく天王寺行きを足すと困るほど詰まっているか。困るなら理由の文字列 */
function hanwaReturnJammed(g, st) {
    if (hanwaIdx(st) === undefined) return null;
    if (hanwaSuspendedBetween(g, "Hanwa_Down", st, "天王寺")) return "天王寺方面が見合わせ中";
    const hb = stationBlockOn(g, "Hanwa_Down", st), tb = stationBlockOn(g, "Hanwa_Down", "天王寺");
    if (hb && tb) {
        const lo = Math.min(hb.index, tb.index), hi = Math.max(hb.index, tb.index);
        const stuck = g.trains.filter(o => o.trackId === "Hanwa_Down" && o.state !== "finished" && o.state !== "in_depot" &&
            o.currBlockIndex >= lo && o.currBlockIndex <= hi && o.hasDeparted && !o._routineHold && (o.stuckTime || 0) >= 300).length;
        if (stuck >= 3) return `天王寺方面で動けない列車 ${stuck}本`;
    }
    if (typeof capOverLimit === "function" && capOverLimit(g, "Hanwa_Down", st)) return "運転本数の削減中で在線が上限";
    return null;
}
function hanwaJamNote(g, old, st, why, what) {
    g.hanwaJamAvoid = (g.hanwaJamAvoid || 0) + 1;
    g.ui.updateBanner(`【運転整理】${why}のため、${old} は${st}で天王寺行きにせず、${what}します。`, "banner-orange");
}
/** 着いた列車の行き先を決める。扱ったら true (扱わなければ既定の折り返しへ) */
function hanwaTurnBack(t) {
    const g = t.game, sp = g.spawner, now = g.currentTime, h = (now / 3600) % 24;
    const st = hanwaHere(t);
    if (!st) return false;
    const tid = t.trackId || "";

    /* はるか (上り) が京都の嵯峨野線ホームに着いた … 次の下りのはるかの枠 (25分以内) を受け持つ。
       無ければ渡り線から向日町操へ回送 (30番をふさがない) */
    if (st === "京都" && isSaganoTrack(tid) && (t.hanwaNext || (t.saganoNext && t.saganoNext.haruka))) {
        const nx = t.hanwaNext;
        const s = (nx && nx.slot && !hanwaHolder(nx.slot) && !nx.slot.done) ? nx.slot
                : sp.hanwaNextSlot(["haruka"], 6 * 60, 25 * 60);
        // はるかは 30番から出る (送り込みの回送が 31番に着いたときは、30番が空くのを待って移る)
        if (!saganoShiftLane(t, s ? ["30"] : saganoLinkLabelsFor(t))) { t.timer = 30; return true; }
        if (!saganoTurnAtKyoto(t)) { t.timer = 30; return true; }
        t.saganoNext = null;
        if (s) {
            hanwaTake(t, s, "京都", { toMainline: true });
            t.saganoLinkUsed = 0;
            return true;
        }
        hanwaClear(t);
        const old = t.trainNo;
        hanwaRename(t, "回送", "向日町操", null, "京都");
        t.dutyName = old; t.nextAction = "depot"; t.toMainline = true;
        hanwaReady(t, "京都", 300);
        return true;
    }
    if (!hanwaOnLine(tid) && !(/^Loop/.test(tid) && (t.hanwaLoopUp || t.hanwaKind))) return false;

    /* ★環状線の関空快速・紀州路快速 (2026-12 利用者の指定「大阪環状線・天王寺駅の運行ロジック」の 6.)
         天王寺18番 → 外回り一周 (新今宮・西九条・大阪・京橋・鶴橋) → 天王寺13番 (終着) → その場で向きを変える
         → 12番から内回り (寺田町・鶴橋・京橋・大阪・西九条・新今宮) を一周 → 天王寺15番 → 阪和線。
         以前は京橋で次の枠を受け持ってそのまま外回りで阪和線へ戻り、内回りを走らなかった。
         京橋 … 天王寺13番まで外回りを続ける (京橋止まりにしない)
         天王寺 (外回りで着いた) … 次の「環状線 → 阪和線」の枠 (loop) を受け持ち、向きを変えて12番から内回りへ。
                                   枠が無ければ内回りで森ノ宮支所へ回送して休ませる (環状線の中で日根野行きの回送は出さない) */
    if (/^Loop/.test(tid)) {
        if (st === "京橋" && /^LoopE_Up$/.test(tid)) {
            const kind = t.hanwaKind;
            hanwaClear(t);
            hanwaRename(t, "快速", "天王寺", null, st);
            t.hanwaKind = kind || "関空快速"; t.hanwaLoopUp = true; t.nextAction = "hanwa_turn";
            hanwaReady(t, st, 30);
            return true;
        }
        if (st !== "天王寺" || tid !== "LoopW_Down") return false;
        const up = yjLoopUpTrack();
        let s = sp.hanwaNextSlot(["loop"], 2 * 60, 25 * 60);
        /* 25分以内に枠が無くても、45分以内の枠を受け持つ列車がほかに居ない (外回りで天王寺へ向かう関空・紀州路快速が
           足りない) なら、引上線が空いていれば引上線で待ってその枠を受け持つ (森ノ宮支所へ入れると、その枠は
           天王寺の阪和線ホームから出す受け皿頼みになっていた。2026-12) */
        if (!s && sidingOccupancy(g, "天王寺 環状線").some(x => x === null)) {
            const later = sp.hanwaNextSlot(["loop"], 25 * 60, 45 * 60);
            if (later) {
                const pending = g.trains.filter(o => o !== t && o.state !== "finished" && /^Loop/.test(o.trackId || "") &&
                                                     o.dest === "天王寺" && (o.hanwaLoopUp || o.hanwaKind)).length;
                const open = hanwaAllSlots(sp).filter(x => x.kind === "loop" && !x.done && !hanwaHolder(x) &&
                                                         hanwaSlotAt(x) >= now && hanwaSlotAt(x) <= hanwaSlotAt(later)).length;
                if (pending < open) s = later;
            }
        }
        if (s && loopSwitchTrack(t, up)) {
            const old = t.trainNo;
            hanwaTake(t, s, st);
            t.hanwaFinalDest = t.dest; t.dest = "西九条";   // 天王寺で阪和線へ入らないように (内回りに入ってから戻す)
            g.ui.updateBanner(`【阪和線】${old} は天王寺13番に着き、その場で折り返して12番から ${t.trainNo} (内回り) になります。`, "banner-blue");
            return true;
        }
        if (DEPOTS["森ノ宮"]) {      // 外回りの京橋行き普通として京橋まで走り、京橋の分岐から森ノ宮支所へ入る
            hanwaClear(t); t.hanwaKind = null;
            nlMoriRename(t, st);
            return true;
        }
        t.timer = 30; return true;
    }

    /* 羽衣線 */
    if (/^Hagoromo_/.test(tid)) return hagoromoTurn(t, st);

    /* 折り返せない駅 (渡り線の無い2面2線の駅) が終点になってしまった列車 (運転整理などで行先が縮められた) …
       その先の折り返せる駅まで走らせる */
    if (/^Hanwa_/.test(tid) && !canReverseAtDir(st, t.dir) && !STATION_REVERSE_SINGLE_LINE[platKey(st, tid)] && !DEPOTS[st]) {
        /* 上り (和歌山方から天王寺方へ) は、天王寺方へいちばん近い「和歌山方へ折り返せる駅」まで (無ければ天王寺) */
        const here = hanwaIdx(st);
        const up = (tid === "Hanwa_Down") ? ["杉本町"].concat(HANWA_TURN_DOWN)
            .filter(n => here !== undefined && hanwaIdx(n) < here && canReverseAtDir(n, -1)).sort((a, b) => hanwaIdx(b) - hanwaIdx(a))[0] : null;
        const nd = up || hanwaFallbackDest(t.dir, st, tid);
        if (nd && nd !== st) {
            t.dest = nd; t.isFinalStop = false;
            hanwaReady(t, st, 30);
            g.hanwaExtend = (g.hanwaExtend || 0) + 1;
            return true;
        }
    }

    /* はるか・くろしお */
    if (t.type === "特急" || (t.type === "回送" && t.hanwaNext)) {
        if (st === "関西空港" && (hanwaIsExpress(t, "はるか") || (t.hanwaNext && t.hanwaNext.slot))) {
            if (!hanwaTurn(t, st)) { t.timer = 30; return true; }
            const nx = t.hanwaNext;
            const s = (nx && nx.slot && !hanwaHolder(nx.slot) && !nx.slot.done) ? nx.slot
                    : sp.hanwaNextSlot(["harukaUp"], 5 * 60, 30 * 60);
            if (s) { hanwaTake(t, s, st); return true; }
            const old = t.trainNo;
            hanwaClear(t);
            hanwaRename(t, "回送", "日根野", null, st);
            t.dutyName = old; t.nextAction = "depot";
            hanwaReady(t, st, 300);
            return true;
        }
        if (st === "和歌山" && hanwaIsExpress(t, "くろしお")) {
            if (!hanwaTurn(t, st)) { t.timer = 30; return true; }
            const s = sp.hanwaNextSlot(["kuroUp"], 10 * 60, 90 * 60);
            if (s) { hanwaTake(t, s, st); return true; }
            t.remove();      // 和歌山の留置線・新在家派出所 (線路図の外) へ
            return true;
        }
        return false;
    }

    /* 駅泊の列車 (朝の枠を待つ) は、枠の見張り (hanwaSlotStep) が扱う */
    if (t.hanwaStable) { t.timer = 600; return true; }

    /* 天王寺の阪和線ホーム (頭端) … 次の天王寺発の枠 (45分以内)。深夜は駅泊。どちらも無ければ鳳派出所へ回送 */
    if (st === "天王寺") {
        if (!hanwaTurn(t, st)) { t.timer = 30; return true; }
        // 送り込みの回送 … 受け持つはずの枠に入る
        const nx = t.hanwaNext;
        if (nx && nx.slot && !nx.slot.done && !hanwaHolder(nx.slot)) {
            hanwaLearn(t, st);
            hanwaTake(t, nx.slot, st);
            return true;
        }
        const two = (t.vehicles || []).length >= 2;
        const s = sp.hanwaNextSlot(["tn"], 4 * 60, 45 * 60, x => !x.kishuDest || two);
        if (s) { hanwaTake(t, s, st); return true; }
        /* 駅泊は阪和線ホーム (1・2・3〜8・9番の5線) のうち2線を空けておける時だけ。以前は駅泊 4本と回送待ちで
           5線が全部埋まり、あとから着く上りが天王寺手前・美章園・南田辺で朝まで動けなかった (2026-12) */
        if (hanwaNight(h) && g.trains.filter(o => o.hanwaStable && hanwaHere(o) === "天王寺").length < 3 && hanwaTennojiFree(t) >= 2) {
            const m = sp.hanwaNextSlot(["tn"], 4 * 60, 9 * 3600);
            if (m) return hanwaStable(t, m, st);
        }
        return hanwaToDepot(t, st, DEPOTS["鳳"] ? "鳳" : "日根野");
    }
    /* 関西空港 … 次の併結の枠の関空快速 (部分列車) か、関空快速 (単独) の枠。深夜は駅泊 */
    if (st === "関西空港") {
        if (!hanwaTurn(t, st)) { t.timer = 30; return true; }
        const j = sp.hanwaNextSlot(["join"], 6 * 60, 30 * 60, s => hanwaPartFree(s, "kanku") && hanwaPartAt(s, "kanku") >= now - 180);
        const k = sp.hanwaNextSlot(["kankuUp"], 4 * 60, 30 * 60);
        // 部分列車になれるのは4両だけ (6両がなると日根野で 6+4・6+6 の10〜12両になっていた。2026-12)
        const four = (t.vehicles || []).reduce((a, v) => a + v.cars, 0) === 4;
        if (j && four && (!k || hanwaPartAt(j, "kanku") <= hanwaSlotAt(k))) return hanwaTakePart(t, j, "kanku", st);
        if (k) { hanwaTake(t, k, st); return true; }
        if (hanwaNight(h) && g.trains.filter(o => o.hanwaStable && hanwaHere(o) === "関西空港").length < 1) {
            const m = sp.hanwaNextSlot(["join"], 30 * 60, 9 * 3600, s => hanwaPartFree(s, "kanku"));
            if (m && four) return hanwaStable(t, m, st, "kanku");
        }
        return hanwaToDepot(t, st, "日根野");
    }
    /* 和歌山 … 次の併結の枠の紀州路快速 (部分列車)。深夜は駅泊。無ければ普通 日根野行き */
    if (st === "和歌山") {
        if (!hanwaTurn(t, st)) { t.timer = 30; return true; }
        const j = sp.hanwaNextSlot(["join"], 0, 75 * 60, s => hanwaPartFree(s, "kishu") && hanwaPartAt(s, "kishu") >= now - 300);
        if (j && (t.vehicles || []).reduce((a, v) => a + v.cars, 0) === 4) return hanwaTakePart(t, j, "kishu", st);   // 部分列車は4両だけ
        if (hanwaNight(h) && g.trains.filter(o => o.hanwaStable && hanwaHere(o) === "和歌山").length < 4) {
            const m = sp.hanwaNextSlot(["join"], 30 * 60, 9 * 3600, s => hanwaPartFree(s, "kishu"));
            if (m && (t.vehicles || []).reduce((a, v) => a + v.cars, 0) === 4) return hanwaStable(t, m, st, "kishu");
        }
        if (!ttInService("hanwa", h, t)) return hanwaToDepot(t, st, "日根野");
        hanwaClear(t);
        hanwaRename(t, "普通", "日根野", null, st);
        t.hanwaKind = null; t.nextAction = "hanwa_turn";
        hanwaReady(t, st, 300 + Math.random() * 300);
        return true;
    }
    /* 日根野で終わる列車 … 日根野発の上りの枠 (40分以内)。無ければ日根野支所へ */
    if (st === "日根野" && /^Hanwa_/.test(tid)) {
        let s = sp.hanwaNextSlot(["hn"], 3 * 60, (DEPOTS["日根野"] ? 15 : 40) * 60);   // 長く待つなら日根野支所へ入る (ホームの1〜3番を長くふさいで下りが入れず、熊取〜東岸和田で詰まった)
        // 天王寺方面が詰まっているときは、新しく上りの営業列車にせず日根野支所に入れる (利用者の指摘 2026-12)
        if (s && DEPOTS["日根野"] && hanwaReturnJammed(g, st)) s = null;
        if (s) {
            if (t.dir !== -1 && !hanwaTurn(t, st)) { t.timer = 30; return true; }
            hanwaTake(t, s, st); return true;
        }
        if (DEPOTS["日根野"]) {
            if (t.type !== "回送") { hanwaClear(t); hanwaRename(t, "回送", "日根野", null, st); t.hanwaKind = null; }
            t.nextAction = "depot"; t.enterDepot("日根野"); return true;
        }
        if (t.dir !== -1 && !hanwaTurn(t, st)) { t.timer = 30; return true; }
        hanwaClear(t);
        hanwaRename(t, "普通", "天王寺", null, st);
        t.hanwaKind = null; t.nextAction = "hanwa_turn";
        hanwaReady(t, st, 300);
        return true;
    }
    /* 途中の折り返し (熊取・鳳・和泉府中・東岸和田・東貝塚・和泉砂川 …) … 天王寺行き。日中の熊取は区間快速 */
    if (/^Hanwa_/.test(tid) && t.dir === 1) {
        if (!ttInService("hanwa", h, t)) {
            const dep = DEPOTS[st] ? st : ((hanwaIdx(st) >= 79 || !DEPOTS["鳳"]) ? "日根野" : "鳳");
            if (DEPOTS[st]) { t.nextAction = "depot"; t.enterDepot(st); return true; }
            return hanwaToDepot(t, st, dep);
        }
        /* ★利用者の指摘 (2026-12): 熊取などで折り返す列車が、天王寺方面がすでに詰まっているのに次々と天王寺行きになり、
             詰まりをさらに大きくしていた。天王寺方面が見合わせ・詰まり・運転本数の削減で在線が上限のときは、
             新しく天王寺行きにせず、そのまま前 (和歌山方) の日根野支所へ回送する。前へも行けなければ鳳派出所へ回送する */
        const jam = hanwaReturnJammed(g, st);
        if (jam) {
            const old = t.trainNo;
            if (DEPOTS[st]) {
                hanwaClear(t); hanwaRename(t, "回送", st, null, st); t.hanwaKind = null;
                t.nextAction = "depot"; t.enterDepot(st);
                hanwaJamNote(g, old, st, jam, st + "で入区");
                return true;
            }
            if (DEPOTS["日根野"] && hanwaIdx(st) < hanwaIdx("日根野") && !hanwaSuspendedBetween(g, "Hanwa_Up", st, "日根野")) {
                hanwaClear(t); hanwaRename(t, "回送", "日根野", null, st); t.hanwaKind = null;
                t.nextAction = "depot"; t.isFinalStop = false;
                hanwaReady(t, st, 60);
                hanwaJamNote(g, old, st, jam, "折り返さずに日根野支所へ回送");
                return true;
            }
            if (DEPOTS["鳳"] && hanwaIdx(st) > hanwaIdx("鳳") && !hanwaSuspendedBetween(g, "Hanwa_Down", st, "鳳") && hanwaToDepot(t, st, "鳳")) {
                hanwaJamNote(g, old, st, jam, "折り返して鳳派出所へ回送 (営業しない)");
                return true;
            }
        }
        if (!hanwaTurn(t, st)) {
            /* ★折り返せない (渡り線の先が埋まっている) まま 3分たったら、回送でそのまま日根野へ進んで日根野支所に入る
                 (以前は 30秒ごとに試し続けて熊取の 1・2番に居座り、下りが詰まっていた。2026-12 利用者の指摘) */
            t.hanwaTurnTry = (t.hanwaTurnTry || 0) + 1;
            if (t.hanwaTurnTry >= 6 && DEPOTS["日根野"] && hanwaIdx(st) < hanwaIdx("日根野")) {
                t.hanwaTurnTry = 0;
                hanwaClear(t);
                hanwaRename(t, "回送", "日根野", null, st);
                t.nextAction = "depot";
                t.isFinalStop = false;
                hanwaReady(t, st, 30);
                return true;
            }
            t.timer = 30; return true;
        }
        t.hanwaTurnTry = 0;
        hanwaClear(t);
        const sect = st === "熊取" && t.hanwaKind === "区間快速";
        hanwaRename(t, sect ? "快速" : "普通", "天王寺", null, st);
        t.hanwaKind = sect ? "区間快速" : null;
        t.nextAction = "hanwa_turn";
        hanwaReady(t, st, 240 + Math.random() * 240);
        return true;
    }
    return false;
}
/** 深夜に駅泊させる (枠 s の 15分前に列車番号を付けて発車を待たせる) */
function hanwaStable(t, s, stName, role) {
    const g = t.game;
    g.spawner.activeTrainNos.delete(t.trainNo);
    hanwaClear(t);
    t.type = "留置"; t.trainNo = ""; t.dutyName = ""; t.hanwaKind = null;
    t.dest = s.dest;
    t.hanwaStable = true; t.hanwaStableSlot = s; t.hanwaStableRole = role || null;
    if (role) s[role] = t; else s.holder = t;
    t.nextAction = "hanwa_turn";
    hanwaReady(t, stName, 3600);
    t.hanwaStable = true;
    hanwaNote(g, "stable", s, t);
    return true;
}

/* ------------------------------------------------------------------ 日根野の分割・併結

   上り: 和歌山から紀州路快速 (4両)、関西空港から関空快速 (4両) が日根野に着き、紀州路快速の後ろ (和歌山寄り) に
         関空快速を連結して 8両で出る (先に着いた方が待つ)。片方が来なければ来た方だけで出る。
   下り: 8両で日根野に着いた列車の関西空港寄り4両が関空快速、大阪寄り4両が紀州路快速。関空快速が先に出て、
         紀州路快速は2分あとに和歌山方へ出る */
function hanwaPartAt(s, role) {
    return s.ref - HANWA_LEAD[role === "kishu" ? "wk" : "kh"];
}
/** 列車の詳細に出す併結・分割の案内 (js/42-tid-ui.js)。無ければ null */
function hanwaCoupleText(t) {
    const hm = (sec) => { const m = Math.floor(((sec % 86400) + 86400) % 86400 / 60); return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
    if (t.hanwaJoin) {
        const s = t.hanwaJoin, o = hanwaJoinPartner(t);
        const otherKind = t.hanwaRole === "kishu" ? "関西空港からの関空快速" : "和歌山からの紀州路快速";
        const waiting = t.state === "stopped" && hanwaHere(t) === "日根野";
        return (waiting ? "併結待ち … " : "") + "日根野で" + otherKind + (o && o.trainNo ? " (" + o.trainNo + ")" : "") + "と併結、日根野 " + hm(s.ref) + " 発 " + s.dest + "行き 8両";
    }
    if (t.hanwaSplit) return "日根野で分割 (前4両 関西空港行き・後4両 和歌山行き)";
    return null;
}
/** 併結の枠 s の部分列車 role を受け持つ列車がまだ居ないか (受け持った列車が終わった・入区したなら空き) */
function hanwaPartFree(s, role) {
    const p = s[role];
    return !(p && p.state !== "finished" && p.state !== "in_depot" &&
             (p.hanwaJoin === s || (p.hanwaStable && p.hanwaStableSlot === s)));
}
function hanwaTakePart(t, s, role, stName) {
    const now = t.game.currentTime;
    hanwaClear(t);
    hanwaRename(t, "快速", s.dest, null, stName);
    t.hanwaKind = role === "kishu" ? (s.hanwaKind === "直通快速" ? "直通快速" : "紀州路快速") : (s.hanwaKind === "直通快速" ? "直通快速" : "関空快速");
    t.hanwaSouth = null;
    t.hanwaJoin = s; t.hanwaRole = role; s[role] = t;
    t.hanwaLeadKey = role === "kishu" ? "wk" : "kh";
    if (s.dest === "京橋") t.hanwaLoopUp = true;
    t.nextAction = "hanwa_turn";
    hanwaReady(t, stName, hanwaPartAt(s, role) - now);
    hanwaNote(t.game, "part-" + role, s, t);
    return true;
}
/** 日根野の上り線のブロック (併結はここで) */
function hanwaHinenoBlock(g, trackId) { return stationBlockOn(g, trackId, "日根野"); }
/** 併結の相手の部分列車 (まだ走っている・日根野で待っている。来ないなら null) */
function hanwaJoinPartner(t) {
    const s = t.hanwaJoin, r = t.hanwaRole === "kishu" ? "kanku" : "kishu";
    return (s && !hanwaPartFree(s, r) && s[r] !== t) ? s[r] : null;
}
function hanwaJoinStep(t) {
    const s = t.hanwaJoin;
    if (!s || t.state !== "stopped" || hanwaHere(t) !== "日根野" || t.dir !== -1) return;
    const g = t.game, now = g.currentTime;
    hanwaLearn(t, "日根野");
    if (!t.hanwaArrAt) t.hanwaArrAt = now;
    const other = hanwaJoinPartner(t);
    let near = other && other.hanwaJoin === s && other.state === "stopped" && hanwaHere(other) === "日根野" && other.dir === -1;
    /* 後着が日根野のすぐ手前 (長滝方・りんくうタウン方の最後の閉塞) まで来ていれば、先着の待つ番線に入れてつなぐ
       (関西空港からの列車が入れるのは 3・4番だけで、3番に先着が居て 4番を本線の列車が使っていると、手前で止まったまま
        先着が時間切れで単独で出ていた) */
    if (!near && other && other.hanwaJoin === s && other.dir === -1 && other.hasDeparted && /^(Hanwa|Kanku)_Down$/.test(other.trackId || "")) {
        const hb = hanwaHinenoBlock(g, other.trackId);
        const ob = (g.trackMgr.blocks[other.trackId] || [])[other.currBlockIndex];
        if (hb && ob && !isRealStationBlock(ob) && other.currBlockIndex > hb.index && other.currBlockIndex - hb.index <= 1) {
            other.hanwaArrAt = now + 1;
            near = true;
        }
    }
    if (near) {
        /* 先に着いて待っていた方の番線に、あとから来た方が入ってつながる (実物: 先着が 3番で待ち、後着が同じ番線に入って併結。
           Wikipedia 日根野駅「連結を行う電車は全て3番のりばを使用」)。編成の並びは 大阪寄りが紀州路快速、和歌山寄りが関空快速 */
        const first = (other.hanwaArrAt || 0) <= t.hanwaArrAt ? other : t;
        const keep = first, drop = first === t ? other : t;
        const kishuT = t.hanwaRole === "kishu" ? t : other, kankuT = kishuT === t ? other : t;
        const veh = (kishuT.vehicles || []).concat(kankuT.vehicles || []);
        const dropBlk = g.trackMgr.blocks[drop.trackId][drop.currBlockIndex];
        freeOwnLane(dropBlk.lanes, drop);
        keep.vehicles = veh;
        drop.vehicles = [];
        g.spawner.activeTrainNos.delete(drop.trainNo);
        drop.state = "finished";
        hanwaClear(keep);
        hanwaRename(keep, "快速", s.dest, null, "日根野");
        keep.hanwaKind = s.hanwaKind;
        keep.hanwaSlot = s; s.holder = keep;
        if (s.dest === "京橋") keep.hanwaLoopUp = true;
        keep.nextAction = "hanwa_turn";
        keep.timer = Math.max(keep.timer, s.ref - now, 180);   // 併結の作業 (連結・ブレーキの試験) に3分 (2026-12 利用者の指摘「併結時間も停車時分も入れて」)
        g.hanwaJoins = (g.hanwaJoins || 0) + 1;
        hanwaNote(g, "join", s, keep);
        keep.hanwaArrAt = 0;
        return;
    }
    if (now < s.ref - 30) { t.timer = Math.max(t.timer, s.ref - now); return; }
    /* 相手の部分列車が居る (走っている・始発駅で発車を待っている) なら、着くまで待つ。上限は時刻表の日根野発の 7分あと (相手がまだ始発駅なら 2分あと)
       (片方だけで出ると、相手も片方だけで出て、京橋行きが倍の本数に見える。2026-12 利用者の指摘) */
    if (other && now < s.ref + (other.hasDeparted ? 420 : 120)) { t.timer = Math.max(t.timer, 30); return; }
    /* 時刻になっても相手が来ない … 日根野支所から4両を出してつなぐ (支所は駅の長滝方のすぐ隣)。
       遅れている相手は、日根野に着いたら日根野支所へ入る (hanwaJoinStep の先頭)。
       支所に4両が無いときだけ来た方だけで出る */
    if (DEPOTS["日根野"] && (t.vehicles || []).reduce((a, v) => a + v.cars, 0) === 4) {   // 4両の部分列車だけ (6両などにつなぐと10両の快速になった)
        let add = null;
        try { add = g.fleet.assign("日根野", "快速", "Hanwa_Down", s.dest, "", { noBorrow: true }); } catch (e) { add = null; }
        if (add && add.length && add.reduce((a, v) => a + v.cars, 0) === 4) {
            t.vehicles = t.hanwaRole === "kishu" ? t.vehicles.concat(add) : add.concat(t.vehicles);
            if (other) { other.hanwaJoin = null; other.hanwaLate = s; }
            hanwaClear(t);
            hanwaRename(t, "快速", s.dest, null, "日根野");
            t.hanwaKind = s.hanwaKind;
            t.hanwaSlot = s; s.holder = t;
            if (s.dest === "京橋") t.hanwaLoopUp = true;
            t.nextAction = "hanwa_turn";
            t.timer = Math.max(t.timer, 90);
            t.hanwaArrAt = 0;
            g.hanwaJoins = (g.hanwaJoins || 0) + 1;
            g.hanwaJoinDepot = (g.hanwaJoinDepot || 0) + 1;
            hanwaNote(g, "join-depot", s, t);
            return;
        } else if (add && add.length) { try { g.fleet.release("日根野", add); } catch (e) { /* そのまま */ } }
    }
    /* ★片方 (4両) だけで環状線へは入らない (環状線へ乗り入れるのは8両だけ。利用者の指摘 2026-12)。
         相手も日根野支所の4両も無いときは、4両のまま 天王寺 (阪和線の頭端ホーム) 止まりにする */
    t.hanwaJoin = null; t.hanwaArrAt = 0;
    if (s.dest === "京橋" || t.hanwaLoopUp) {
        hanwaClear(t);
        hanwaRename(t, "快速", "天王寺", null, "日根野");
        t.hanwaKind = t.hanwaRole === "kanku" ? "関空快速" : "紀州路快速";
        t.hanwaLoopUp = false;
        t.nextAction = "hanwa_turn";
        t.timer = Math.max(t.timer || 0, 60);
        if (other) { other.hanwaJoin = null; other.hanwaLate = s; }
    } else if (!hanwaHolder(s)) { t.hanwaSlot = s; s.holder = t; }
    g.hanwaJoinAlone = (g.hanwaJoinAlone || 0) + 1;
    hanwaNote(g, other ? "alone-late" : "alone-none", s, t);
}
function hanwaSplitStep(t) {
    const sp = t.hanwaSplit;
    if (!sp || t.state !== "stopped" || hanwaHere(t) !== "日根野" || t.dir !== 1) return;
    const g = t.game;
    t.hanwaSplit = null;
    if (!t.vehicles || t.vehicles.length < 2) { hanwaNote(g, "nosplit", null, t); return; }
    const hb = hanwaHinenoBlock(g, "Hanwa_Up");
    if (!hb) return;
    let lane = -1;
    for (const lb of ["2", "1"]) {
        const l = stationLaneIndexOf("日根野", "Hanwa_Up", lb);
        if (l >= 0 && hb.lanes[l] === null) { lane = l; break; }
    }
    if (lane < 0) lane = hb.lanes.indexOf(null);
    if (lane < 0) { hanwaNote(g, "nosplit", null, t); return; }
    // 関西空港寄り (前) 4両が関空快速、大阪寄り (後ろ) 4両が紀州路快速
    const kishuVeh = [t.vehicles.pop()];
    const no = g.spawner.generateTrainNumber("快速", 1, "日根野", "Hanwa_Up", sp.kishuDest);
    const k = new Train({ type: "快速", dir: 1, trackId: "__hanwa__", startName: "日根野", dest: sp.kishuDest, name: no,
                          nextAction: "hanwa_turn", vehicles: kishuVeh }, g);
    k.vehicles = kishuVeh;
    k.trackId = "Hanwa_Up"; k.dir = 1; k.currBlockIndex = hb.index; k.lane = lane; hb.lanes[lane] = k;
    k.trainNo = no; k.dutyName = no; k.dest = sp.kishuDest; k.type = "快速";
    g.spawner.activeTrainNos.add(no);
    k.hanwaKind = "紀州路快速"; k.hanwaSouth = sp.south;
    hanwaReady(k, "日根野", Math.max(t.timer, 60) + 120);
    g.trains.push(k);
    t.hanwaKind = "関空快速";
    g.hanwaSplits = (g.hanwaSplits || 0) + 1;
    hanwaNote(g, "split", t.hanwaSlot, k);
}

/* ------------------------------------------------------------------ 走っている列車の見張り */
(function () {
    const prev = Train.prototype.checkLogicUpdates;
    Train.prototype.checkLogicUpdates = function () {
        prev.call(this);
        if (this.state === "finished" || this.state === "in_depot") return;
        /* 遅れて日根野に着いた部分列車 (相手は日根野支所の4両とつないで先に出た) は、日根野支所へ入る (2026-12。併結しない関空快速・紀州路快速を走らせない) */
        if (this.hanwaLate && this.state === "stopped" && hanwaHere(this) === "日根野" && this.dir === -1 && DEPOTS["日根野"]) {
            this.hanwaLate = null;
            this.game.ui.updateBanner(`【阪和線】${this.trainNo} は日根野で併結の相手が先に出たため、日根野支所に入ります。`, "banner-blue");
            this.enterDepot("日根野");
            return;
        }
        // 天王寺12番から内回りに入ったら、本来の行先 (阪和線の駅) に戻す (天王寺15番から阪和線へ入る)
        if (this.hanwaFinalDest && this.trackId === "LoopE_Down") { this.dest = this.hanwaFinalDest; this.hanwaFinalDest = null; }
        if (this.hanwaJoin) hanwaJoinStep(this);
        if (this.hanwaSplit) hanwaSplitStep(this);
        if (this.hanwaLeadKey && !this.hanwaDepAt && this.hasDeparted && this.state === "running") this.hanwaDepAt = this.game.currentTime;
        if (this.hanwaLeadKey && !this.hanwaLeadDone && this.state === "stopped") {
            const here = hanwaHere(this);
            if (here) hanwaLearn(this, here);
        }
    };
})();
/* 分割・併結は駅に止まっているあいだに見る (checkLogicUpdates は走っているあいだしか呼ばれないので、
   以前は日根野での分割・併結が1回も起きていなかった。2026-12 の check_hanwa) */
(function () {
    const prev = Train.prototype.update;
    Train.prototype.update = function () {
        const r = prev.apply(this, arguments);
        // 遅れて日根野に着いた部分列車は日根野支所へ (相手は支所の4両とつないで先に出た)
        if (this.hanwaLate && this.state === "stopped" && hanwaHere(this) === "日根野" && this.dir === -1 && DEPOTS["日根野"]) {
            this.hanwaLate = null;
            this.game.ui.updateBanner(`【阪和線】${this.trainNo} は日根野で併結の相手が先に出たため、日根野支所に入ります。`, "banner-blue");
            this.enterDepot("日根野");
            return r;
        }
        if (this.state === "stopped" && (this.hanwaJoin || this.hanwaSplit)) {
            try {
                if (this.hanwaJoin) hanwaJoinStep(this);
                if (this.hanwaSplit) hanwaSplitStep(this);
            } catch (e) { console.error("阪和線の分割・併結: " + e + " " + (e.stack || "")); }
        }
        return r;
    };
})();
/* 枠を受け持つ列車は、枠の時刻になったら前が空いていれば出す (発車の間隔の調整は通さない。js/38l-sagano.js と同じ) */
(function () {
    const prev = Train.prototype.checkHold;
    Train.prototype.checkHold = function (isStarting) {
        // 枠の列車・併結の部分列車 (日根野で待ち合わせる) は、始発駅の発車の間隔の調整で遅らせない
        if (isStarting && (this.hanwaSlot || this.hanwaJoin) && this.state === "waiting_start") return prev.call(this, false);
        return prev.call(this, isStarting);
    };
})();
/* 行先の見張り: 和歌山より先 (きのくに線) の行先は和歌山で、駅泊・枠待ちの列車はそのまま */
(function () {
    const prev = OperationsManager.prototype.canReach;
    OperationsManager.prototype.canReach = function (train) {
        if (train && (train.hanwaStable || (train.hanwaLoopUp && /^Loop/.test(train.trackId || "")))) return true;
        // きのくに線の行先 (白浜・新宮など) は、和歌山まで行けるかで見る (梅田貨物線・環状線の上のくろしお)
        if (train && KINOKUNI_BEYOND.indexOf(train.dest) >= 0 && branchLineOfTrack(train.trackId) && branchLineOfTrack(train.trackId).isNew) {
            const b = (this.game.trackMgr.blocks[train.trackId] || [])[train.currBlockIndex];
            const idx = b && b.stationIdx !== undefined ? b.stationIdx : Math.round(train.currBlockIndex / UNITS_PER_STATION);
            return lineReachable(this.game.trackMgr.blocks, train.trackId, idx, "和歌山");
        }
        return prev.call(this, train);
    };
})();

/* ------------------------------------------------------------------ 行先の受け皿 (運転整理などで行先を決め直すとき)

   本線向けの決め方のままだと、阪和線の列車に尼崎・近江塩津のような本線の行先が付いていた。
   阪和線・関西空港線・羽衣線の上では、その線区で折り返せる駅を行先にする */
const HANWA_TURN_DOWN = ["鳳", "和泉府中", "東岸和田", "東貝塚", "熊取", "日根野", "和泉砂川", "紀伊", "和歌山"];
function hanwaContext(startName, trackId) { return hanwaOnLine(trackId) || (!trackId && HANWA_LOCAL_PLACES.indexOf(startName) >= 0 && startName !== "天王寺"); }
function hanwaFallbackDest(dir, startName, trackId) {
    if (/^Hagoromo_/.test(trackId || "")) return dir === 1 ? "東羽衣" : "鳳";
    if (/^Kanku_/.test(trackId || "")) return dir === 1 ? "関西空港" : "天王寺";
    const here = hanwaIdx(startName);
    if (dir === -1) return "天王寺";
    const c = HANWA_TURN_DOWN.filter(n => here === undefined || hanwaIdx(n) > here);
    return c.length ? c[0] : "和歌山";
}
/** その線路・向きで startName から dest へ行けるか (直通・乗り移りもたどる) */
function hanwaAheadOk(startName, dest, dir, trackId) {
    if (!dest || dest === startName) return false;
    const g = globalThis.game;
    const idx = hanwaIdx(startName) !== undefined ? hanwaIdx(startName) : lineStationIdx("hagoromo", startName);
    if (!g || !g.trackMgr || idx === undefined || !trackId) return true;
    const tid = lineTrackId(trackId, dir) || trackId;
    return lineReachable(g.trackMgr.blocks, tid, idx, lineEndForBeyond(dest, tid) || dest);
}
(function () {
    const prevFb = Spawner.prototype.fallbackTerminal;
    Spawner.prototype.fallbackTerminal = function (dir, startName, trackId) {
        if (!hanwaContext(startName, trackId)) return prevFb.call(this, dir, startName, trackId);
        return hanwaFallbackDest(dir, startName, trackId);
    };
    const prevDest = Spawner.prototype.getDestination;
    Spawner.prototype.getDestination = function (type, dir, startName, trackId) {
        if (!hanwaContext(startName, trackId)) return prevDest.call(this, type, dir, startName, trackId);
        let opts;
        if (/^Hagoromo_/.test(trackId || "") || /^Kanku_/.test(trackId || "")) opts = [{ d: hanwaFallbackDest(dir, startName, trackId), w: 1 }];
        else if (dir === -1) opts = [{ d: "天王寺", w: 1 }];
        else opts = [{ d: "鳳", w: 35 }, { d: "熊取", w: 30 }, { d: "日根野", w: 20 }, { d: "和歌山", w: 15 }];
        return this.sanitizeDestination(this.weightedRandom(opts), dir, startName, type, trackId);
    };
    const prevSan = Spawner.prototype.sanitizeDestination;
    Spawner.prototype.sanitizeDestination = function (dest, dir, startName, type, trackId) {
        if (!hanwaContext(startName, trackId)) return prevSan.call(this, dest, dir, startName, type, trackId);
        if (hanwaAheadOk(startName, dest, dir, trackId)) return dest;
        return hanwaFallbackDest(dir, startName, trackId);
    };
    /* 回送の行き先の車両所: 日根野支所 (日根野)・鳳派出所 (鳳)。まだ無ければ線区の端 */
    const prevNear = OperationsManager.prototype.nearestDepotAhead;
    OperationsManager.prototype.nearestDepotAhead = function (train, hereName) {
        if (!train || !hanwaOnLine(train.trackId)) return prevNear.call(this, train, hereName);
        const here = hanwaIdx(hereName);
        const cands = ["鳳", "日根野"].filter(n => DEPOTS[n]).map(n => ({ name: n, idx: hanwaIdx(n) }));
        if (!cands.length || here === undefined) return null;
        cands.forEach(c => { c.dist = (c.idx - here) * train.dir; c.ahead = c.dist >= 0; });
        cands.sort((a, b) => (b.ahead - a.ahead) || (Math.abs(a.dist) - Math.abs(b.dist)));
        return cands[0];
    };
})();

/* ------------------------------------------------------------------ 羽衣線 (1本の編成が鳳 5番 ⇔ 東羽衣を往復) */
function hagoromoHeadway(h) { return (h >= 9.5 && h < 16.5) ? 15 * 60 : 17 * 60; }
function hagoromoTurn(t, st) {
    const g = t.game, now = g.currentTime, h = (now / 3600) % 24;
    if (!hanwaTurn(t, st)) { t.timer = 30; return true; }
    if (st === "東羽衣") {
        hanwaRename(t, "普通", "鳳", null, st);
        t.nextAction = "hanwa_turn";
        hanwaReady(t, st, 120);
        return true;
    }
    // 鳳: 次の発車 (前の発車から間隔をあける)。終電 (23:40 ごろ) のあとは鳳派出所へ
    if (h >= 23.6 || h < 4.5) {
        hanwaRename(t, "回送", "鳳", null, st);
        t.remove();
        g.hagoromoEnd = (g.hagoromoEnd || 0) + 1;
        return true;
    }
    const next = Math.max(now + 90, (g.hagoromoLastDep || 0) + hagoromoHeadway(h));
    hanwaRename(t, "普通", "東羽衣", null, st);
    t.nextAction = "hanwa_turn";
    hanwaReady(t, st, next - now);
    g.hagoromoLastDep = next;
    return true;
}
/** 羽衣線を受け持つ編成。鳳の車両所で出区を待つもの・出区して阪和線側の線路から5番へ向かうものも数える
    (数えていなかったので、支障のあとに2本目を出し、鳳5番と東羽衣で向き合って動けなくなっていた。利用者の指摘 2026-12) */
function hagoromoUnits(g) {
    return g.trains.filter(t => {
        if (t.state === "finished") return false;
        const c = t.state === "in_depot" ? t.depotOutConfig : null;
        return /^Hagoromo_/.test(t.trackId || "") || t.dest === "東羽衣" || !!c && (c.dest === "東羽衣" || /^Hagoromo_/.test(c.trackId || ""));
    });
}
/** 羽衣線は単線で、入れる編成は1本だけ。2本以上になったら鳳に居るほうを入区させて5番を空ける。行先は向きに合わせる */
function hagoromoGuard(g) {
    const U = hagoromoUnits(g);
    U.forEach(t => {
        if (t.type !== "普通" || !/^Hagoromo_/.test(t.trackId || "") || ["running", "holding", "stopped", "waiting_start"].indexOf(t.state) < 0) return;
        const d = trackDirOf(t.trackId) === 1 ? "東羽衣" : "鳳";
        if (t.nextAction !== "hanwa_turn") t.nextAction = "hanwa_turn";       // 運転整理で入区・打ち切りにされても往復を続ける (回送に変えた列車は入区できる)
        if (trackDirOf(t.trackId) === t.dir && t.dest !== d && hanwaHere(t) !== d) { t.dest = d; t.nextAction = "hanwa_turn"; }
    });
    if (U.length < 2) return;
    // 線路に出ていない (出区待ち) → 鳳に居る、の順に片付ける。駅間・東羽衣の編成は残す
    const rank = (t) => t.state === "in_depot" ? 0 : (hanwaHere(t) === "鳳" ? 1 : 9);
    const x = U.filter(t => rank(t) < 9 && !t.minorTrouble && !t.commIncident).sort((a, b) => rank(a) - rank(b))[0];
    if (!x || (x.state === "in_depot" && x.forceDepotOut)) return;
    const no = x.trainNo || (x.depotOutConfig && x.depotOutConfig.trainNo) || "";
    if (x.state === "in_depot") { x.depotOutConfig = null; return; }        // 出区を取りやめて、車両所に残す
    const D = DEPOTS["鳳"];
    if (D && (D.trains || []).length < (D.capacity || 0)) x.enterDepot("鳳"); else x.remove();
    g.hagoromoSurplus = (g.hagoromoSurplus || 0) + 1;
    g.ui.updateBanner(`【羽衣線】${no} は、羽衣線の編成が2本になるため鳳で入区させ、5番のりばを空けます。`, "banner-orange");
}
Spawner.prototype.hagoromoStep = function (ct) {
    const g = this.game, h = (ct / 3600) % 24;
    hagoromoGuard(g);
    if (h < 5.3 || h >= 23.0) return;
    if (hagoromoUnits(g).length) return;
    if (ct < (this.hagoromoNextTry || 0)) return;
    this.hagoromoNextTry = ct + 600;
    const t = hanwaSpawn(g, { type: "普通", dir: 1, trackId: "Hagoromo_Up", startName: "鳳", dest: "東羽衣", nextAction: "hanwa_turn" });
    if (t) { g.hagoromoLastDep = ct + 120; g.hagoromoSpawns = (g.hagoromoSpawns || 0) + 1; }
};

/* ------------------------------------------------------------------ 枠の見張りと生成 */
Spawner.prototype.hanwaSlotStep = function (ct) {
    const g = this.game;
    if (ct < (this.hanwaStepNext || 0)) return;
    this.hanwaStepNext = ct + 20;
    for (const s of hanwaAllSlots(this)) {
        if (s.done) continue;
        const t = hanwaHolder(s);
        const at = hanwaSlotAt(s);
        if (t) {
            if (t.hasDeparted && t.state === "running") {
                s.done = true; s.departedAt = ct;
                if (!t.hanwaDepAt) t.hanwaDepAt = ct;
                hanwaNote(g, "dep", s, t);
            }
            continue;
        }
        // 駅泊の列車 … 15分前に列車番号を付ける
        const stab = s.holder && s.holder.state !== "finished" && s.holder.hanwaStable && s.holder.hanwaStableSlot === s ? s.holder : null;
        if (stab && ct >= at - 900) { stab.hanwaStable = false; hanwaTake(stab, s, hanwaHere(stab)); continue; }
        if (stab) continue;
        /* 環状線 → 阪和線の枠 (loop) の at は天王寺12番を出る時刻 (ref の 40分あまり前)。at+30分で見切ると、
           天王寺の阪和線ホームから出す最後の受け皿 (ref の 3分前) より先に見切ってしまい、受け皿が1回も動かなかった */
        if (ct > (s.kind === "loop" ? Math.max(at + 1800, s.ref + 300) : at + 1800)) { s.done = true; s.missed = true; hanwaNote(g, "missed", s, null); continue; }
        if (ct < s.nextTry) continue;
        /* 普通の待ちが始発駅まで及んでいれば、その普通は出さない (利用者の指定 2026-12。非常時も同じ) */
        if (s.type === "普通" && (s.kind === "tn" || s.kind === "hn") && ct >= at - 240 && hanwaLocalOriginBlocked(g, s.kind)) {
            s.done = true; s.cancelled = true; hanwaNote(g, "cancel", s, null); continue;
        }
        switch (s.kind) {
            case "tn": {
                /* 天王寺には車両所が無い。着く上りで足りないときは、日根野支所 (鳳派出所) から送り込みの回送を出す */
                const feeder = s.feeder && g.trains.find(o => o.state !== "finished" && o.hanwaNext && o.hanwaNext.slot === s);
                if (!feeder && ct >= at - HANWA_LEAD.feed - 300 && ct < at - 15 * 60 && !hanwaTnSupplied(this, s)) this.hanwaFeed(s);
                // 送り込みが間に合わない・出せなかったときの最後の受け皿 (天王寺で出す)
                if (!feeder && ct >= at - 180) this.hanwaFill(s, "天王寺", "Hanwa_Up", 1, (s.ureshi || s.kishuDest) ? 8 : 0);
                break;
            }
            case "hn":   if (ct >= at - 240) this.hanwaFill(s, "日根野", "Hanwa_Down", -1, 0); break;
            case "kankuUp": if (ct >= at - 120) this.hanwaFill(s, "関西空港", "Kanku_Down", -1, 4); break;
            case "loop": {
                /* 天王寺13番へ向かっている関空・紀州路快速が足りなければ、森ノ宮支所から出す (12番を出る 25〜8分前) */
                const sat = hanwaSlotAt(s);
                if (!s.feeder && ct >= sat - 25 * 60 && ct < sat - 8 * 60) {
                    const pending = g.trains.filter(o => o.state !== "finished" && /^Loop/.test(o.trackId || "") && o.dest === "天王寺" &&
                                                         (o.hanwaLoopUp || o.hanwaKind)).length;
                    const due = hanwaAllSlots(this).filter(x => x.kind === "loop" && !x.done && !hanwaHolder(x) &&
                                                               hanwaSlotAt(x) >= ct && hanwaSlotAt(x) <= sat).length;
                    if (pending < due) this.hanwaFeedLoop(s);
                }
            }
                // 環状線を回ってくる列車が居なければ、天王寺の阪和線ホームから出す (早朝・深夜の天王寺発の関空快速と同じ形)
                if (ct >= s.ref - 180) this.hanwaFill(s, "天王寺", "Hanwa_Up", 1, 8, true);
                break;
            case "haruka":
                if (!s.feeder && ct >= at - 40 * 60 && ct < at - 15 * 60 && !g.trains.some(o => o.state !== "finished" &&
                    o.hanwaNext && o.hanwaNext.slot === s)) {
                    s.nextTry = ct + 120;
                    const no = this.generateTrainNumber("回送", 1, "向日町操", "Up_Out", "京都");
                    const f = hanwaSpawn(g, { type: "回送", dir: 1, trackId: "Up_Out", dest: "京都", startName: "向日町操",
                                              nextAction: "sagano_turn", name: no, dutyName: s.name,
                                              saganoVia: true, hanwaNext: { slot: s } });
                    if (f) { s.feeder = no; f.hanwaNext = { slot: s }; }
                }
                if (ct >= at - 120) this.hanwaFillExpress(s, "京都", "Sagano_Down", -1, { toMainline: true });
                break;
            case "kuro":  if (ct >= at - 120) this.hanwaFillExpress(s, "新大阪", "UmedaN_Down", -1, {}); break;
            case "harukaUp": if (ct >= at - 120) this.hanwaFillExpress(s, "関西空港", "Kanku_Down", -1, {}); break;
            case "kuroUp": if (ct >= at - 120) this.hanwaFillExpress(s, "和歌山", "Hanwa_Down", -1, {}); break;
            case "join": {
                const alive = (r) => !hanwaPartFree(s, r);
                /* 部分列車の片方を受け持つ列車が和歌山・関西空港に着いていなければ、その駅で出す
                   (以前は片方だけが来て、来た方だけで発車していた。2026-12 利用者の指摘「京橋行きが大量発生」) */
                if (!alive("kishu") && ct >= hanwaPartAt(s, "kishu") - 300 && ct < s.ref - 15 * 60) this.hanwaFillPart(s, "kishu");
                if (!alive("kanku") && ct >= hanwaPartAt(s, "kanku") - 300 && ct < s.ref - 5 * 60) this.hanwaFillPart(s, "kanku");
                // 部分列車が1本も来ていなければ、日根野支所から 8両で出す
                if (!alive("kishu") && !alive("kanku") && ct >= s.ref - 240) this.hanwaFill(s, "日根野", "Hanwa_Down", -1, 8);
                break;
            }
        }
    }
};
/** 天王寺発の枠 s の時刻までに、天王寺に着いて枠を受け持てる列車が足りているか (早い枠から順に割り当てて見る) */
function hanwaTnSupplied(sp, s) {
    const g = sp.game, now = g.currentTime;
    const tnIdx = 59 * UNITS_PER_STATION;
    const eta = [];
    for (const o of g.trains) {
        if (o.state === "finished" || o.trackId !== "Hanwa_Down" || o.dest !== "天王寺" || o.type === "特急") continue;
        if (o.hanwaNext && o.hanwaNext.slot) continue;                 // ほかの枠への送り込み
        if (o.hanwaSlot && !o.hanwaSlot.done && o.hanwaSlot.kind === "tn") continue;
        const gaps = Math.max(0, (o.currBlockIndex - tnIdx) / UNITS_PER_STATION);
        eta.push(now + gaps * 150 + (hanwaHere(o) === "天王寺" ? 0 : 300));
    }
    eta.sort((a, b) => a - b);
    const need = hanwaAllSlots(sp).filter(x => x.kind === "tn" && !x.done && !hanwaHolder(x) && !x.feeder && x.ref <= s.ref)
                                  .sort((a, b) => a.ref - b.ref);
    let k = 0;
    for (const x of need) {
        const ok = k < eta.length && eta[k] <= x.ref - 240;
        if (x === s) return ok;
        if (ok) k++;
    }
    return true;
}
/** 天王寺発の枠 s のための送り込みの回送 (日根野支所・鳳派出所 → 天王寺) */
Spawner.prototype.hanwaFeed = function (s) {
    const g = this.game;
    s.nextTry = g.currentTime + 120;
    const from = DEPOTS["鳳"] ? "鳳" : "日根野";
    const cars = (s.ureshi || s.kishuDest) ? 8 : 0;
    const vs = (() => {
        let v = g.fleet.assign(from, s.type, "Hanwa_Down", "天王寺", "", { noBorrow: true });
        if (v && v.length && cars === 8 && v.reduce((a, x) => a + x.cars, 0) === 4) {
            try {
                const prof = g.fleet.profileFor(from, s.type, "Hanwa_Down", "天王寺", "");
                const add = g.fleet.findOne(fleetHomeOf(from), prof, 4, v, true, true);
                if (add) v.push(add[0]);
            } catch (e) { /* 4両のまま */ }
        }
        return v && v.length ? v : null;
    })();
    if (!vs) return false;
    /* ★鳳派出所から天王寺への送り込みは、阪和線が詰まっていない・乱れていないなら普通 (客扱い) で走らせる
         (2026-12 利用者の指摘「鳳出区から天王寺へは回送じゃなくて客扱いしたほうがいい」) */
    const type = (from === "鳳" && hanwaLineCalm(g)) ? "普通" : "回送";
    const t = hanwaSpawn(g, { type: type, dir: -1, trackId: "Hanwa_Down", startName: from, dest: "天王寺",
                              nextAction: "hanwa_turn", vehicles: vs, hanwaNext: { slot: s } });
    if (!t) return false;
    t.hanwaNext = { slot: s };
    t.hanwaLeadKey = "feed"; t.hanwaLeadDone = false;
    s.feeder = t.trainNo;
    g.hanwaFeeds = (g.hanwaFeeds || 0) + 1;
    hanwaNote(g, "feed", s, t);
    return true;
};
/** 阪和線 (上り) が詰まっていない・乱れていないか (見合わせ・輸送障害が無く、10分以上止まっている列車が居ない) */
function hanwaLineCalm(g) {
    if (g.isEmergency) return false;
    if ((g.trackMgr.manualSuspensions || []).some(r => /^(Hanwa|Kanku)_/.test(r.trackId || ""))) return false;
    return !g.trains.some(t => t.state !== "finished" && t.trackId === "Hanwa_Down" && t.stuckTime > 600);
}
/** 森ノ宮支所から、環状線 → 阪和線の枠 (loop) の関空・紀州路快速を出す (朝。利用者の指摘 2026-12)。
    森ノ宮を出て外回りで天王寺13番に着き、そこで枠を受け持って12番から内回りへ (hanwaTurnBack の環状線の扱い) */
Spawner.prototype.hanwaFeedLoop = function (s) {
    const g = this.game;
    s.nextTry = g.currentTime + 120;
    if (!DEPOTS["森ノ宮"] || !nlKyobashiFree(g, "LoopE_Up")) return false;
    let vs = g.fleet.assign("森ノ宮", "快速", "Hanwa_Up", s.dest, "", { noBorrow: true });
    if (vs && vs.length && vs.reduce((a, x) => a + x.cars, 0) === 4) {
        try {
            const prof = g.fleet.profileFor("森ノ宮", "快速", "Hanwa_Up", s.dest, "");
            const add = g.fleet.findOne(fleetHomeOf("森ノ宮"), prof, 4, vs, true, true);
            if (add) vs.push(add[0]);
        } catch (e) { /* 4両のまま */ }
    }
    if (!vs || !vs.length || !vs.every(v => v.group === "HINENO") || vs.reduce((a, x) => a + x.cars, 0) !== 8) {
        if (vs && vs.length) { try { g.fleet.release("森ノ宮", vs); } catch (e) { } }
        return false;
    }
    // 森ノ宮支所を出て京橋から外回りの普通 天王寺行きとして走る (京橋の分岐から出る。回送にしない)
    const t = hanwaSpawn(g, { type: "普通", dir: trackDirOf("LoopE_Up"), trackId: "LoopE_Up", startName: "京橋", dest: "天王寺",
                              nextAction: "hanwa_turn", vehicles: vs });
    if (!t) { try { g.fleet.release("森ノ宮", vs); } catch (e) { } return false; }
    t.hanwaLoopUp = true;
    s.feeder = t.trainNo;
    hanwaNote(g, "feedLoop", s, t);
    return true;
};
/** 受け持つ列車の居ない枠の列車を、始発の駅で出す */
Spawner.prototype.hanwaFill = function (s, start, trackId, dir, cars, asTennoji) {
    const g = this.game;
    s.nextTry = g.currentTime + 60;
    const t = hanwaSpawn(g, { type: s.type, dir: dir, trackId: trackId, startName: start, dest: s.dest,
                              nextAction: "hanwa_turn", hanwaKind: s.hanwaKind, hanwaLane: asTennoji ? ["1", "2・3", "4・5"] : null }, cars);
    if (!t) return false;
    if (t.state === "in_depot") { t.hanwaSlot = s; s.holder = t; t.hanwaKind = s.hanwaKind; return true; }
    hanwaTake(t, s, start);
    if (asTennoji) { t.hanwaLeadKey = null; t.timer = Math.max(60, s.ref - g.currentTime); }
    s.spawned = true;
    hanwaNote(g, "spawn", s, t);
    return true;
};
/** 併結の枠 s の部分列車 (role: kishu = 和歌山発の紀州路快速、kanku = 関西空港発の関空快速) を始発駅で出す (4両) */
Spawner.prototype.hanwaFillPart = function (s, role) {
    const g = this.game;
    const key = "nextTry_" + role;
    if (g.currentTime < (s[key] || 0)) return false;
    s[key] = g.currentTime + 60;
    const start = role === "kishu" ? "和歌山" : "関西空港", trackId = role === "kishu" ? "Hanwa_Down" : "Kanku_Down";
    /* 始発駅で、あとの枠の部分列車として発車を待っている列車が居れば、先にこの枠へ回す (関西空港は2線しか無く、
       あとの枠を待つ列車でふさがっていると出せなかった)。あとの枠には次に着く列車が入る */
    const waiting = g.trains.find(o => o.state === "waiting_start" && !o.hasDeparted && o.hanwaRole === role && o.hanwaJoin &&
                                       o.hanwaJoin !== s && o.hanwaJoin.ref > s.ref && (hanwaHere(o) === start || sidingStationOf(sidingOfTrack(o.trackId)) === start));
    if (waiting) {
        const later = waiting.hanwaJoin;
        later[role] = null;
        hanwaTakePart(waiting, s, role, start);
        hanwaNote(g, "move-" + role, s, waiting);
        return true;
    }
    const t = hanwaSpawn(g, { type: "快速", dir: -1, trackId: trackId, startName: start, dest: s.dest, nextAction: "hanwa_turn" }, 4);
    if (!t) { hanwaNote(g, "fillfail-" + role, s, null); return false; }
    if (t.state === "in_depot") { t.hanwaJoin = s; t.hanwaRole = role; s[role] = t; return true; }
    hanwaTakePart(t, s, role, start);
    hanwaNote(g, "spawn-" + role, s, t);
    return true;
};
Spawner.prototype.hanwaFillExpress = function (s, start, trackId, dir, extra) {
    const g = this.game;
    s.nextTry = g.currentTime + 60;
    const cfg = Object.assign({ type: "特急", dir: dir, trackId: trackId, startName: start, dest: s.dest, name: s.name,
                                nextAction: "hanwa_turn" }, extra);
    if (s.exp === "くろしお" && KINOKUNI_BEYOND.indexOf(s.dest) >= 0) cfg.nextAction = "remove";
    if (/Up$/.test(s.kind)) cfg.nextAction = (s.exp === "くろしお" && s.dest === "新大阪") ? "remove" : "depot";
    if (s.kind === "harukaUp" && s.dest === "京都") { cfg.saganoVia = true; cfg.saganoNext = { haruka: true }; cfg.nextAction = "depot"; }
    const t = hanwaSpawn(g, cfg);
    if (!t) return false;
    hanwaTake(t, s, start);
    t.nextAction = cfg.nextAction;
    if (cfg.toMainline) t.toMainline = true;
    if (cfg.saganoVia) { t.saganoVia = true; t.saganoNext = cfg.saganoNext; }
    s.spawned = true;
    hanwaNote(g, "spawn", s, t);
    return true;
};
/* 枠を受け持った特急の行先の扱い (くろしおの白浜・新宮行きは和歌山で線路図の外へ、上りのはるかは京都の 30番で折り返す) */
(function () {
    const prevTake = hanwaTake;
    hanwaTake = function (t, s, stName, extra) {
        prevTake(t, s, stName, extra);
        if (s.exp === "くろしお" && !/Up$/.test(s.kind) && KINOKUNI_BEYOND.indexOf(s.dest) >= 0) t.nextAction = "remove";
        if (s.kind === "kuroUp") t.nextAction = s.dest === "新大阪" ? "remove" : "depot";
        if (s.kind === "harukaUp") {
            if (s.dest === "京都") { t.saganoVia = true; t.saganoNext = { haruka: true }; t.nextAction = "depot"; }
            else t.nextAction = "depot";
        }
        if (s.kind === "haruka") t.toMainline = isSaganoTrack(t.trackId);
    };
})();

/** 起動の朝 (1日目の4時): 和歌山・関西空港・天王寺に夜を明かした編成を置き、けさの枠に充てる */
Spawner.prototype.hanwaPlaceInitial = function (ct) {
    const g = this.game, h = (ct / 3600) % 24;
    if (h < 3.5 || h >= 4.6 || globalThis.__NO_STATION_STABLING || globalThis.__NO_DAY1_STABLING) return;
    const place = (stName, trackId, slot, role) => {
        const b = stationBlockOn(g, trackId, stName);
        if (!b) return false;
        const lane = b.lanes.indexOf(null);
        if (lane < 0) return false;
        const vs = hanwaVehicles(g, stName, "快速", trackId, slot.dest, "", 4);
        if (!vs) return false;
        const t = new Train({ type: "回送", dir: trackDirOf(trackId), trackId: "__hanwa__", startName: stName, dest: slot.dest, name: "留置" }, g);
        t.vehicles = vs;
        t.trackId = trackId; t.dir = trackDirOf(trackId); t.currBlockIndex = b.index; t.lane = lane; b.lanes[lane] = t;
        g.spawner.activeTrainNos.delete(t.trainNo);
        g.trains.push(t);
        hanwaStable(t, slot, stName, role);
        return true;
    };
    const joins = this.hanwaSlotsOf(Math.floor(ct / 86400)).filter(s => s.kind === "join").slice(0, 3);
    joins.forEach(s => { place("和歌山", "Hanwa_Down", s, "kishu"); });
    if (joins[0]) place("関西空港", "Kanku_Down", joins[0], "kanku");
};
/* 駅泊の部分列車 … 出る時刻 (部分列車の時刻) の15分前に列車番号を付ける */
Spawner.prototype.hanwaStableStep = function (ct) {
    for (const t of this.game.trains) {
        if (t.state === "finished" || !t.hanwaStable) continue;
        const s = t.hanwaStableSlot;
        /* ★駅泊の列車の扱い (2026-12 利用者の指摘「日をまたいだあと和歌山・鳳などで列車番号の無い列車が朝になっても動かない」)。
             駅泊の待ち (1時間) が枠より先に切れると、番号の無い「留置」のまま枠の行先 (和歌山など) へ走り出し、
             着いた先で枠を取られて二度と動かなかった。
             ・枠がまだ先 … 発車を待たせ続ける
             ・枠が終わった・別の列車が受け持った … 駅泊をやめて、その駅の折り返しの扱い (hanwaTurnBack) に戻す */
        const mine = s && !s.done && (t.hanwaStableRole ? s[t.hanwaStableRole] === t : (!s.holder || s.holder === t));
        if (!mine) {
            t.hanwaStable = false; t.hanwaStableSlot = null; t.hanwaStableRole = null;
            if (t.state !== "running") { t.state = "turning_back"; t.timer = 30; t.nextAction = "hanwa_turn"; }
            continue;
        }
        if (t.state === "waiting_start" && t.timer < 120) t.timer = 600;
        if (!t.hanwaStableRole) continue;
        if (ct >= hanwaPartAt(s, t.hanwaStableRole) - 900) {
            t.hanwaStable = false;
            hanwaTakePart(t, s, t.hanwaStableRole, hanwaHere(t));
        }
    }
};

(function () {
    const prev = Spawner.prototype.update;
    Spawner.prototype.update = function (currentTime) {
        const r = prev.call(this, currentTime);
        try {
            if (!this.hanwaDay1) { this.hanwaDay1 = true; this.hanwaPlaceInitial(currentTime); }
            this.hanwaSlotStep(currentTime);
            this.hanwaStableStep(currentTime);
            this.hagoromoStep(currentTime);
        } catch (e) { console.error("阪和線の生成: " + e + " " + (e.stack || "")); }
        return r;
    };
})();

/* ------------------------------------------------------------------ 阪和線の普通の待避 (2026-12 利用者の指定。上野芝周辺の渋滞)
   阪和線 (Hanwa_Up/Down) の普通が駅で発車するかどうかは、この決まりだけで決める (本線用の待避・続行間隔の判定は通さない)。
   見るのは閉塞の空き・信号の故障・見合わせだけ。
   (1) すぐ後ろの列車が優等 (快速・特急など)
       (1-1) 次の待避駅に優等より遅れて着く見込み → 優等が追い抜くまで待つ
       (1-2) 追いつかれない → すぐ発車
   (2) すぐ後ろの列車が普通
       (2-1) その普通が (1-1) で待っている → その普通が待っている優等で (1) を当てはめる
       (2-2) こちらへ向かって来ている → すぐ発車して次の待避駅へ
   (3) この駅で2本以上に抜かれたら、後続にかかわらずすぐ発車
       (ただし優等が1つ手前の閉塞か同じ駅に居るときは先に通す)
   待ちの上限は 18分。待ちが始発駅 (天王寺・日根野) まで及んだら、その方向の普通の枠は出さない (hanwaLocalOriginBlocked) */
const HANWA_OVERTAKE_STATIONS = ["天王寺", "鶴ケ丘", "杉本町", "上野芝", "鳳", "和泉府中", "東岸和田", "東貝塚", "熊取", "日根野", "長滝", "和泉砂川", "紀伊", "和歌山"];
const HANWA_LOCAL_WAIT_MAX = 18 * 60;   // 待ちの上限 [秒]
const HANWA_DWELL_EST = 40;             // 途中駅の停車の見込み [秒]
function hanwaIsLocal(t) { return !!t && t.type === "普通" && (t.trackId === "Hanwa_Up" || t.trackId === "Hanwa_Down"); }
function hanwaIsHigher(o, t) { return o.type !== "普通" && o.type !== "貨物" && o.getPriority() > t.getPriority(); }
/** 進む向きの次の待避駅の閉塞番号 (無ければ -1) */
function hanwaNextOvertakeIdx(t) {
    const U = UNITS_PER_STATION, here = Math.floor(t.currBlockIndex / U);
    let best = -1;
    HANWA_OVERTAKE_STATIONS.forEach(n => {
        const i = hanwaIdx(n);
        if (i === undefined || (i - here) * t.dir <= 0) return;
        if (best < 0 || (i - best) * t.dir < 0) best = i;
    });
    return best < 0 ? -1 : best * U;
}
/** すぐ後ろの列車 (同じ線路・同じ向き。同じ駅の別の番線で発車前の列車を含む) */
function hanwaFollower(t, skip) {
    const g = t.game, blks = g.trackMgr.blocks[t.trackId], U = UNITS_PER_STATION;
    for (let k = 0; k <= U * 12; k++) {
        const b = blks[t.currBlockIndex - t.dir * k];
        if (!b) break;
        for (const o of b.lanes) {
            if (!o || o === t || o.dir !== t.dir || o.state === "finished" || (skip && skip.indexOf(o) >= 0)) continue;
            if (k === 0 && o.hasDeparted && o.state === "running") continue;
            return { train: o, back: k };
        }
    }
    return null;
}
/** 列車 o が閉塞 idx に着くまでの見込み [秒] */
function hanwaEta(o, idx) {
    const U = UNITS_PER_STATION, run = BLOCK_RUN_SEC[o.type] || BLOCK_RUN_SEC["普通"];
    const n = (idx - o.currBlockIndex) * o.dir;
    if (n <= 0) return 0;
    let sec = n * run + ((o.state === "stopped" || o.state === "holding" || o.state === "waiting_start") ? Math.max(0, o.timer) : 0);
    for (let i = o.currBlockIndex + o.dir; (idx - i) * o.dir > 0; i += o.dir) {
        if (i % U) continue;
        const b = (o.game.trackMgr.blocks[o.trackId] || [])[i];
        if (b && isRealStationBlock(b) && hanwaStopsAt(o, blockStationName(b), o.trackId)) sec += HANWA_DWELL_EST;
    }
    return sec;
}
/** 優等 e に次の待避駅の手前で追いつかれるか (1-1) */
function hanwaCaughtBy(t, e, nxt) {
    return hanwaEta(e, nxt) <= hanwaEta(t, nxt) + (BLOCK_RUN_SEC[e.type] || 40);
}
/** 待つなら待つ相手の優等、待たないなら null */
function hanwaLocalYieldTo(t) {
    const nxt = hanwaNextOvertakeIdx(t);
    if (nxt < 0) return null;
    const blks = t.game.trackMgr.blocks[t.trackId];
    // (3) 2本以上に抜かれたら、優等が1つ手前の閉塞か同じ駅に居るときだけ待つ
    if ((t._hwPassed || 0) >= 2) {
        for (const k of [0, 1]) {
            const b = blks[t.currBlockIndex - t.dir * k];
            const e = b && b.lanes.find(o => o && o !== t && o.dir === t.dir && o.state !== "finished" && hanwaIsHigher(o, t) &&
                                             !(k === 0 && o.hasDeparted && o.state === "running"));
            if (e) return e;
        }
        return null;
    }
    const f = hanwaFollower(t);
    if (!f) return null;
    let e = f.train;
    if (!hanwaIsHigher(e, t)) {
        // (2-1) 後ろの普通が優等を待っている → その優等で (1)。 (2-2) 向かって来ている → 発車
        if (!(e.type === "普通" && e._hwYield && e._hwWaitFor && e._hwWaitFor.state !== "finished")) return null;
        e = e._hwWaitFor;
        if (e.trackId !== t.trackId || (e.currBlockIndex - t.currBlockIndex) * t.dir > 0) return null;
    }
    return hanwaCaughtBy(t, e, nxt) ? e : null;   // (1-1) / (1-2)
}
/** この駅で抜かれた本数を数える (後ろ・同じ駅に居た優等が前へ出たら1本) */
function hanwaCountPassed(t, here) {
    if (t._hwAt !== here) { t._hwAt = here; t._hwPassed = 0; t._hwWait = 0; t._hwSeen = []; }
    const my = t.currBlockIndex;
    (t._hwSeen || []).forEach(o => {
        if (o.trackId === t.trackId && (o.currBlockIndex - my) * t.dir > 0) t._hwPassed++;
        else if (o.trackId !== t.trackId || o.state === "finished") { /* 別の線路へ・終わった … 数えない */ }
    });
    const blks = t.game.trackMgr.blocks[t.trackId], seen = [];
    for (let k = 0; k <= UNITS_PER_STATION * 3; k++) {
        const b = blks[my - t.dir * k];
        if (!b) break;
        b.lanes.forEach(o => { if (o && o !== t && o.dir === t.dir && hanwaIsHigher(o, t)) seen.push(o); });
    }
    t._hwSeen = seen;
}
/** 普通の待ちが始発駅 (天王寺・日根野) まで及んでいるか。kind … "tn" (天王寺発の下り) / "hn" (日根野発の上り) */
function hanwaLocalOriginBlocked(g, kind) {
    const tid = kind === "tn" ? "Hanwa_Up" : "Hanwa_Down", dir = kind === "tn" ? 1 : -1;
    const o0 = hanwaIdx(kind === "tn" ? "天王寺" : "日根野"), U = UNITS_PER_STATION;
    // 始発駅から進む向きの最初の待避駅まで
    let o1 = -1;
    HANWA_OVERTAKE_STATIONS.forEach(n => { const i = hanwaIdx(n); if (i !== undefined && (i - o0) * dir > 0 && (o1 < 0 || (i - o1) * dir < 0)) o1 = i; });
    if (o1 < 0) return false;
    return g.trains.some(t => t.state !== "finished" && t.trackId === tid && t._hwYield &&
                              (t.currBlockIndex - o0 * U) * dir >= 0 && (o1 * U - t.currBlockIndex) * dir >= 0);
}
(function () {
    const prev = Train.prototype.checkHold;
    Train.prototype.checkHold = function (isStarting) {
        const blks = this.game.trackMgr.blocks[this.trackId];
        const here = hanwaIsLocal(this) && blks ? hanwaHere(this) : "";
        if (!here || here === this.dest || this.turnbackTrack || this.workStops || this.trackReservation ||
            !(this.state === "stopped" || this.state === "holding" || this.state === "waiting_start")) {
            this._hwYield = false; this._hwWaitFor = null;
            return prev.call(this, isStarting);
        }
        const nextIdx = this.currBlockIndex + this.dir, nextBlk = blks[nextIdx];
        if (!nextBlk || nextBlk.x === -1000) { this._hwYield = false; return prev.call(this, isStarting); }
        this._routineHold = false;
        // 閉塞の空き・信号の故障・見合わせ (これは必ず守る)
        if (this.game.signals && this.game.signals.hasFault(this.trackId, nextIdx)) { this.signalAspect = "R"; return true; }
        if (this.game.trackMgr.isSuspended(this.trackId, nextIdx, this)) return true;
        // 始発駅で発車前の普通は、待ちが始発駅まで及んでいるあいだは出さない
        if (!this.hasDeparted && ((here === "天王寺" && this.dir === 1) || (here === "日根野" && this.dir === -1)) &&
            hanwaLocalOriginBlocked(this.game, this.dir === 1 ? "tn" : "hn")) { this._routineHold = true; return true; }
        hanwaCountPassed(this, here);
        let e = null;
        if (HANWA_OVERTAKE_STATIONS.indexOf(here) >= 0 && (this._hwWait || 0) < HANWA_LOCAL_WAIT_MAX) e = hanwaLocalYieldTo(this);
        this._hwYield = !!e; this._hwWaitFor = e;
        if (e) {
            this._hwWait = (this._hwWait || 0) + CONFIG.TICK_SEC;
            this._routineHold = true;
            return true;
        }
        // 鳳 (羽衣線)・日根野 (関西空港線) で別の線路へ移る列車は、移る先の線路の閉塞で見る (move と同じ)
        const jt = blks[this.currBlockIndex] && lineJunctionTrack(this.trackId, blks[this.currBlockIndex].stationIdx, this.dest);
        if (jt && jt !== this.trackId) {
            const jb = (this.game.trackMgr.blocks[jt] || []).find(b => (nextBlk.stationIdx !== undefined && b.stationIdx === nextBlk.stationIdx) || Math.abs(b.x - nextBlk.x) < 20);
            return jb ? this.findFreeLane(jb, jt) < 0 : prev.call(this, isStarting);
        }
        return this.findFreeLane(nextBlk) < 0;
    };
})();

/* ★環状線を回る関空快速・紀州路快速 (日根野支所の 223系・225系) は、行先が環状線の駅 (天王寺13番・内回りの間の西九条) でも
     「環状線の行先なら森ノ宮の 323系」の規則で縮めない (大和路線の yjKind と同じ。2026-12 利用者の指定の運行) */
(function () {
    const prev = OperationsManager.prototype.fixIllegalStock;
    OperationsManager.prototype.fixIllegalStock = function (t) {
        /* ★天王寺の環状線の引上線 (Sid_TennojiLoop。js/38n-loop.js の loopTennojiSidingWait) で枠の時刻を待つあいだも同じ。
             以前は引上線に入ったとたん「行先 西九条は 323系の運用」として天王寺止まりに縮められ、ホームへ戻ると
             天王寺で終点扱いになって枠を手放し、朝の関空・紀州路快速 (天王寺発) が 1時間に 0〜1本になっていた (2026-12) */
        const tid = (t && t.sidingBack && isSidingTrack(t.trackId || "")) ? (t.sidingBack.trackId || "") : (t && t.trackId) || "";
        if (t && (t.hanwaKind || t.hanwaLoopUp || t.hanwaFinalDest) && /^Loop/.test(tid) &&
            (t.vehicles || []).every(v => v.group === "HINENO")) return false;
        return prev.apply(this, arguments);
    };
})();
