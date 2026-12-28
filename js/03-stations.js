/* このファイルは index.html から分割されたものです。
   駅一覧・番線ルール・STATION_MAP・線路(TRACKS)・臨時列車の定義 */
/* 姫路より西 (山陽本線 上郡方・赤穂線) の駅のぶんだけ、本線・分岐線の
   インデックスをずらす値。インデックスを数字で書く所は
   すべて W(姫路を0としたときの番号) で書く (js/05-track-manager.js なども同じ)。

   姫路より西の並び (配線略図 スクリーンショット(723)〜(725).png)
     0 播州赤穂 (赤穂線だけの位置。本線の線路はここに無い)
     1 上郡 (本線) / 坂越 (赤穂線)
     2 有年 (本線) / 西相生 (赤穂線)
     3 相生 … 赤穂線が分かれる
     4 竜野  5 網干  6 はりま勝原  7 英賀保  8 手柄山平和公園  9 姫路
   赤穂線は相生の先で本線 (上郡方) と同じ横位置を別の線路で走るので、
   JR宝塚線・湖西線と同じく「分岐線」として持つ。 */
const WEST_SHIFT = 9;
/* ★NEW_LINES_ON … 2026-12 の新しい線区 (阪和線・大和路線 …。BRANCH_LINES の isNew) を有効にするか。
     登録表への書き換えだけを先に入れて、既存の線区の動きが変わらないことを確かめるために置いた */
const NEW_LINES_ON = true;
/** 姫路を 0 としたときのインデックスを、実際のインデックスに直す */
function W(n) { return n + WEST_SHIFT; }
/** 数字のキーを持つ表のキーを WEST_SHIFT だけずらす */
function _shiftKeys(obj) { const o = {}; for (const k in obj) o[Number(k) + WEST_SHIFT] = obj[k]; return o; }

const STATIONS = [
    /* 姫路より西。播州赤穂は赤穂線の終点で、本線の線路はここに無い
       (branchOnly)。本線の西の端は上郡。 */
    {name:"播州赤穂", type:2, cap:3, stopTime: STOP_TIME.MEDIUM, branchOnly: "ako"},
    {name:"上郡", type:2, cap:3, stopTime: STOP_TIME.MEDIUM}, {name:"有年", type:2, cap:2, stopTime: STOP_TIME.SHORT},
    {name:"相生", type:2, cap:3, stopTime: STOP_TIME.SHORT}, {name:"竜野", type:2, cap:3, stopTime: STOP_TIME.SHORT},
    {name:"網干", type:2, cap:3, stopTime: STOP_TIME.SHORT}, {name:"はりま勝原", type:2, cap:2, stopTime: STOP_TIME.SHORT},
    {name:"英賀保", type:2, cap:3, stopTime: STOP_TIME.SHORT}, {name:"手柄山平和公園", type:2, cap:2, stopTime: STOP_TIME.SHORT},
    {name:"姫路", type:2, cap:4, stopTime: STOP_TIME.MEDIUM}, {name:"東姫路", type:0, cap:2, stopTime: STOP_TIME.SHORT}, {name:"御着", type:0, cap:3, stopTime: STOP_TIME.SHORT}, {name:"ひめじ別所", type:0, cap:2, stopTime: STOP_TIME.SHORT}, {name:"曽根", type:0, cap:2, stopTime: STOP_TIME.SHORT},
    {name:"宝殿", type:0, cap:4, stopTime: STOP_TIME.SHORT}, {name:"加古川", type:2, cap:4, stopTime: STOP_TIME.SHORT}, {name:"東加古川", type:0, cap:3, stopTime: STOP_TIME.SHORT}, {name:"土山", type:0, cap:3, stopTime: STOP_TIME.SHORT}, {name:"魚住", type:0, cap:2, stopTime: STOP_TIME.SHORT}, {name:"大久保", type:0, cap:5, stopTime: STOP_TIME.SHORT}, 
    {name:"西明石", type:2, cap:6, stopTime: STOP_TIME.LONG}, {name:"明石", type:2, cap:4, stopTime: STOP_TIME.SHORT}, {name:"朝霧", type:0, cap:4, stopTime: STOP_TIME.SHORT}, {name:"舞子", type:1, cap:4, stopTime: STOP_TIME.SHORT}, {name:"垂水", type:1, cap:4, stopTime: STOP_TIME.SHORT}, {name:"塩屋", type:0, cap:4, stopTime: STOP_TIME.SHORT}, 
    {name:"須磨", type:1, cap:6, stopTime: STOP_TIME.SHORT}, {name:"須磨海浜公園", type:0, cap:4, stopTime: STOP_TIME.SHORT}, {name:"鷹取", type:0, cap:4, stopTime: STOP_TIME.SHORT}, {name:"新長田", type:0, cap:4, stopTime: STOP_TIME.SHORT}, {name:"兵庫", type:1, cap:4, stopTime: STOP_TIME.SHORT}, 
    {name:"神戸", type:2, cap:5, stopTime: STOP_TIME.SHORT}, {name:"元町", type:1, cap:4, stopTime: STOP_TIME.SHORT}, {name:"三ノ宮", type:2, cap:4, stopTime: STOP_TIME.MEDIUM},
    {name:"摩耶", type:0, cap:6, stopTime: STOP_TIME.SHORT, hasDownSiding: true}, {name:"灘", type:0, cap:4, stopTime: STOP_TIME.SHORT}, {name:"六甲道", type:1, cap:4, stopTime: STOP_TIME.SHORT}, {name:"住吉", type:1, cap:4, stopTime: STOP_TIME.SHORT}, {name:"摂津本山", type:0, cap:4, stopTime: STOP_TIME.SHORT}, {name:"甲南山手", type:0, cap:4, stopTime: STOP_TIME.SHORT}, 
    {name:"芦屋", type:2, cap:6, stopTime: STOP_TIME.MEDIUM}, {name:"さくら夙川", type:0, cap:4, stopTime: STOP_TIME.SHORT}, {name:"西宮", type:1, cap:6, stopTime: STOP_TIME.SHORT}, {name:"甲子園口", type:0, cap:5, stopTime: STOP_TIME.SHORT}, {name:"立花", type:0, cap:4, stopTime: STOP_TIME.SHORT}, 
    {name:"尼崎", type:2, cap:8, stopTime: STOP_TIME.MEDIUM}, {name:"塚本", type:0, cap:4, stopTime: STOP_TIME.SHORT}, {name:"大阪", type:2, cap:9, stopTime: STOP_TIME.LONG}, {name:"新大阪", type:2, cap:10, stopTime: STOP_TIME.MEDIUM}, {name:"東淀川", type:0, cap:4, stopTime: STOP_TIME.SHORT}, {name:"吹田", type:0, cap:4, stopTime: STOP_TIME.SHORT}, 
    {name:"岸辺", type:0, cap:4, stopTime: STOP_TIME.SHORT}, {name:"千里丘", type:0, cap:4, stopTime: STOP_TIME.SHORT}, {name:"茨木", type:1, cap:6, stopTime: STOP_TIME.SHORT}, {name:"JR総持寺", type:0, cap:4, stopTime: STOP_TIME.SHORT}, {name:"摂津富田", type:0, cap:4, stopTime: STOP_TIME.SHORT}, 
    {name:"高槻", type:2, cap:6, stopTime: STOP_TIME.MEDIUM}, {name:"島本", type:0, cap:4, stopTime: STOP_TIME.SHORT}, {name:"山崎", type:0, cap:5, stopTime: STOP_TIME.SHORT}, {name:"長岡京", type:1, cap:4, stopTime: STOP_TIME.SHORT}, {name:"向日町操", type:2, cap:4, stopTime: STOP_TIME.SHORT, isSeparateLine: true},
    {name:"向日町", type:0, cap:4, stopTime: STOP_TIME.SHORT}, {name:"桂川", type:0, cap:4, stopTime: STOP_TIME.SHORT}, {name:"西大路", type:0, cap:4, stopTime: STOP_TIME.SHORT}, {name:"京都", type:2, cap:8, stopTime: STOP_TIME.LONG},
    {name:"山科", type:2, cap:4, stopTime: STOP_TIME.SHORT}, {name:"大津", type:2, cap:4, stopTime: STOP_TIME.SHORT}, {name:"膳所", type:1, cap:4, stopTime: STOP_TIME.SHORT}, {name:"石山", type:2, cap:4, stopTime: STOP_TIME.SHORT}, {name:"瀬田", type:1, cap:4, stopTime: STOP_TIME.SHORT},
    {name:"南草津", type:2, cap:4, stopTime: STOP_TIME.SHORT}, {name:"草津", type:2, cap:6, stopTime: STOP_TIME.MEDIUM}, {name:"栗東", type:1, cap:4, stopTime: STOP_TIME.SHORT}, {name:"守山", type:2, cap:4, stopTime: STOP_TIME.SHORT}, {name:"野洲", type:2, cap:6, stopTime: STOP_TIME.MEDIUM},
    {name:"篠原", type:1, cap:4, stopTime: STOP_TIME.SHORT}, {name:"近江八幡", type:2, cap:5, stopTime: STOP_TIME.SHORT}, {name:"安土", type:1, cap:4, stopTime: STOP_TIME.SHORT}, {name:"能登川", type:2, cap:5, stopTime: STOP_TIME.SHORT}, {name:"稲枝", type:1, cap:4, stopTime: STOP_TIME.SHORT},
    {name:"河瀬", type:1, cap:4, stopTime: STOP_TIME.SHORT}, {name:"南彦根", type:1, cap:4, stopTime: STOP_TIME.SHORT}, {name:"彦根", type:2, cap:5, stopTime: STOP_TIME.SHORT}, {name:"米原", type:2, cap:8, stopTime: STOP_TIME.LONG}, {name:"坂田", type:2, cap:4, stopTime: STOP_TIME.SHORT},
    {name:"田村", type:2, cap:4, stopTime: STOP_TIME.SHORT}, {name:"長浜", type:2, cap:6, stopTime: STOP_TIME.MEDIUM}, {name:"虎姫", type:2, cap:4, stopTime: STOP_TIME.SHORT}, {name:"河毛", type:2, cap:4, stopTime: STOP_TIME.SHORT}, {name:"高月", type:2, cap:4, stopTime: STOP_TIME.SHORT},
    {name:"木ノ本", type:2, cap:4, stopTime: STOP_TIME.SHORT}, {name:"余呉", type:2, cap:4, stopTime: STOP_TIME.SHORT}, {name:"近江塩津", type:2, cap:6, stopTime: STOP_TIME.MEDIUM}, {name:"新疋田", type:2, cap:4, stopTime: STOP_TIME.SHORT}, {name:"敦賀", type:2, cap:8, stopTime: STOP_TIME.LONG}
];

const STATION_PLATFORM_RULES = {
    /* ---- 姫路より西 (配線略図 スクリーンショット(724)/(725).png)
       上郡 … 下り本線(島式)・中線(島式)・上り本線(単式)。線区の西の端で、
              どの番線からも折り返せる (上下で番線を共有する)。
       相生 … 下り本線(単式 1番)・中線(島式 2番)・上り本線(島式 3番)。
              赤穂線は下り本線と中線から出入りする。
       竜野 … 下り本線と上り本線の島式＋下り側の待避線(単式)。上下をつなぐ渡り線は無い。
       網干 … 上り本線(単式 1番)・下り本線(島式 2番)・折返し線(島式 3番)。
              網干総合車両所は下り側から出入りする。
       英賀保 … 下り本線(単式)・中線(島式)・上り本線(島式)。中線は両端で上下本線につながる。 */
    "播州赤穂": { labels:["1","2","3"], lanes:[true,true,true] },
    "坂越": { labels:["1"], lanes:[true] }, "西相生": { labels:["1"], lanes:[true] },
    "上郡": { labels:["1","2","3"], lanes:[true,true,true] }, "有年": { labels:["2","1"], lanes:[true,true] },
    "相生": { labels:["3","2","1"], lanes:[true,true,true] }, "竜野": { labels:["3","2","1"], lanes:[true,true,true] },
    "網干": { labels:["1","2","3"], lanes:[true,true,true] }, "はりま勝原": { labels:["2","1"], lanes:[true,true] },
    "英賀保": { labels:["3","2","1"], lanes:[true,true,true] }, "手柄山平和公園": { labels:["2","1"], lanes:[true,true] },
    "姫路": { labels:["4","3","2","1"], lanes:[true,true,true,true] }, "東姫路": { labels:["2","1"], lanes:[true,true] }, "御着": { labels:["3","2","1"], lanes:[true,true,true] }, "ひめじ別所": { labels:["2","1"], lanes:[true,true] }, "曽根": { labels:["2","1"], lanes:[true,true] },
    "宝殿": { labels:["上通","3","2","1"], lanes:[false,true,true,true] }, "加古川": { labels:["4","3","2","1"], lanes:[true,true,true,true] }, "東加古川": { labels:["3","2","1"], lanes:[true,true,true] }, "土山": { labels:["3","2","1"], lanes:[true,true,true] }, "魚住": { labels:["2","1"], lanes:[true,true] },
    "大久保": { labels:["4","3","2","1","下通"], lanes:[true,true,true,true,false] }, "西明石": { labels:["6","5","4","3","2","1"], lanes:[true,true,true,true,true,true] }, "明石": { labels:["4","3","2","1"], lanes:[true,true,true,true] }, "朝霧": { labels:["上外","2","1","下外"], lanes:[false,true,true,false] },
    "舞子": { labels:["上外","2","1","下外"], lanes:[false,true,true,false] }, "垂水": { labels:["上外","2","1","下外"], lanes:[false,true,true,false] }, "塩屋": { labels:["上外","2","1","下外"], lanes:[false,true,true,false] }, "須磨": { labels:["上外","4","3","2","1","下外"], lanes:[false,true,true,true,true,false] },
    "須磨海浜公園": { labels:["上外","2","1","下外"], lanes:[false,true,true,false] }, "鷹取": { labels:["上外","2","1","下外"], lanes:[false,true,true,false] }, "新長田": { labels:["上外","2","1","下外"], lanes:[false,true,true,false] }, "兵庫": { labels:["4","3","2","1"], lanes:[true,true,true,true] },
    "神戸": { labels:["1","2","3","4","5"], lanes:[true,true,true,true,true] }, "元町": { labels:["4","3","2","1"], lanes:[true,true,true,true] }, "三ノ宮": { labels:["4","3","2","1"], lanes:[true,true,true,true] }, "摩耶": { labels:["上待","上外","2","1","下外"], lanes:[false,false,true,true,false] },
    "灘": { labels:["4","3","2","1"], lanes:[true,true,true,true] }, "六甲道": { labels:["4","3","2","1"], lanes:[true,true,true,true] }, "住吉": { labels:["4","3","2","1"], lanes:[true,true,true,true] }, "摂津本山": { labels:["4","3","2","1"], lanes:[true,true,true,true] }, "甲南山手": { labels:["上外","2","1","下外"], lanes:[false,true,true,false] },
    "芦屋": { labels:["上通","4","3","2","1","下通"], lanes:[false,true,true,true,true,false] }, "さくら夙川": { labels:["上外","2","1","下外"], lanes:[false,true,true,false] }, "西宮": { labels:["上待","4","3","2","1","下待"], lanes:[false,true,true,true,true,false] }, "甲子園口": { labels:["4","3","1","2","下外"], lanes:[true,true,true,true,false] },
    "立花": { labels:["4","3","2","1"], lanes:[true,true,true,true] }, "尼崎": { labels:["9","8","7","6","5","4","3","2","1"], lanes:[false,true,true,true,true,true,true,true,true] }, "塚本": { labels:["1","2","3","4"], lanes:[true,true,true,true] }, "大阪": { labels:["8","9","10","11","7","6","5","4","3"], lanes:[true,true,true,true,true,true,true,true,true] },
    "新大阪": { labels:["1","2","3","4","上通","5","6","7","8","9","10"], lanes:[true,true,true,true,false,true,true,true,true,true,true] }, "東淀川": { labels:["4","3","2","1"], lanes:[true,true,true,true] }, "吹田": { labels:["4","3","2","1"], lanes:[true,true,true,true] }, "岸辺": { labels:["4","3","2","1"], lanes:[true,true,true,true] },
    "千里丘": { labels:["4","3","2","1"], lanes:[true,true,true,true] }, "茨木": { labels:["上待","4","3","2","1","下待"], lanes:[false,true,true,true,true,false] }, "JR総持寺": { labels:["上外","2","1","下外"], lanes:[false,true,true,false] }, "摂津富田": { labels:["4","3","2","1"], lanes:[true,true,true,true] },
    "高槻": { labels:["6","5","4","3","2","1"], lanes:[true,true,true,true,true,true] }, "島本": { labels:["上外","2","1","下外"], lanes:[false,true,true,false] }, "山崎": { labels:["4","3","2","1","下待"], lanes:[true,true,true,true,false] }, "長岡京": { labels:["4","3","2","1"], lanes:[true,true,true,true] },
    "向日町": { labels:["1","2","3","4","上待"], lanes:[true,true,true,true,false] }, "向日町操": { labels:["上外","上り着発1","上り着発2","上内","下内","下外","下り着発1","下り着発2"], lanes:[false,false,false,false,false,false,false,false], type:"yard" }, "桂川": { labels:["上外","2","1","下外"], lanes:[false,true,true,false] }, "西大路": { labels:["4","3","2","1"], lanes:[true,true,true,true] },
    "京都": { labels:["下通","0","2","3","4","5","6","7"], lanes:[false,true,true,true,true,true,true,true] },
    "山科": { labels:["上通","3","2","下通"], lanes:[false,true,true,false] }, "大津": { labels:["1","2","3","4"], lanes:[true,true,true,true] }, "膳所": { labels:["1","2","3","4","上待","下待"], lanes:[true,true,true,true,false,false] }, "石山": { labels:["4","3","2","1","上待","下待"], lanes:[true,true,true,true,false,false] }, "瀬田": { labels:["4","3","2","1"], lanes:[true,true,true,true] },
    "南草津": { labels:["4","3","2","1"], lanes:[true,true,true,true] }, "草津": { labels:["上通","6","5","4","3","下通","2","1"], lanes:[false,true,true,true,true,false,true,true] }, "栗東": { labels:["2","1"], lanes:[true,true] }, "守山": { labels:["2","1"], lanes:[true,true] }, "野洲": { labels:["上待","3","2","1"], lanes:[false,true,true,true] },
    "篠原": { labels:["2","1"], lanes:[true,true] }, "近江八幡": { labels:["上待","3","2","1"], lanes:[false,true,true,true] }, "安土": { labels:["3","2","1"], lanes:[true,true,true] }, "能登川": { labels:["3","2","1"], lanes:[true,true,true] }, "稲枝": { labels:["2","1"], lanes:[true,true] },
    "河瀬": { labels:["3","2","1"], lanes:[true,true,true] }, "南彦根": { labels:["2","1"], lanes:[true,true] }, "彦根": { labels:["2","1"], lanes:[true,true] }, "米原": { labels:["8","7","6","5","4","3","2","1"], lanes:[true,true,true,true,true,true,true,true] }, "坂田": { labels:["2","1"], lanes:[true,true] },
    "田村": { labels:["2","1"], lanes:[true,true] }, "長浜": { labels:["4","3","2","1"], lanes:[true,true,true,true] }, "虎姫": { labels:["2","1"], lanes:[true,true] }, "河毛": { labels:["2","1"], lanes:[true,true] }, "高月": { labels:["2","1"], lanes:[true,true] },
    "木ノ本": { labels:["3","2","1"], lanes:[true,true,true] }, "余呉": { labels:["2","1"], lanes:[true,true] }, "近江塩津": { labels:["4","3","2","1"], lanes:[true,true,true,true] }, "新疋田": { labels:["3","2","1"], lanes:[true,true,true] }, "敦賀": { labels:["7","6","5","4","3"], lanes:[true,true,true,true,true] }
};

Object.assign(STATION_PLATFORM_RULES, {
    "大津京": { labels:["4","3","2","1"], lanes:[true,true,true,true] }, "唐崎": { labels:["2","1"], lanes:[true,true] },
    "比叡山坂本": { labels:["2","1"], lanes:[true,true] },  "おごと温泉": { labels:["4","3","2","1"], lanes:[true,true,true,true] },
    "堅田": { labels:["4","3","2","1"], lanes:[true,true,true,true] }, "小野": { labels:["2","1"], lanes:[true,true] }, "和邇": { labels:["2","1"], lanes:[true,true] },
    "蓬莱": { labels:["2","1"], lanes:[true,true] }, "志賀": { labels:["2","1"], lanes:[true,true] }, "比良": { labels:["2","1"], lanes:[true,true] }, "近江舞子": { labels:["4","3","2","1"], lanes:[true,true,true,true] },
    "北小松": { labels:["2","1"], lanes:[true,true] }, "近江高島": { labels:["2","1"], lanes:[true,true] },
    "安曇川": { labels:["4","3","2","1"], lanes:[true,true,true,true] }, "新旭": { labels:["2","1"], lanes:[true,true] },
    "近江今津": { labels:["4","3","2","1"], lanes:[true,true,true,true] },  "近江中庄": { labels:["2","1"], lanes:[true,true] },
    "マキノ": { labels:["2","1"], lanes:[true,true] }, "永原": { labels:["4","3","2","1"], lanes:[true,true,true,true] }
});

Object.assign(STATION_PLATFORM_RULES, {
    "新三田": { labels:["4","3","2","1"], lanes:[true,true,true,true] },"三田": { labels:["2","1"], lanes:[true,true] },"道場": { labels:["2","1"], lanes:[true,true] },"武田尾": { labels:["2","1"], lanes:[true,true] },
    "西宮名塩": { labels:["2","1"], lanes:[true,true] },"生瀬": { labels:["2","1"], lanes:[true,true] },"宝塚": { labels:["3","2","1"], lanes:[true,true,true] }, "中山寺": { labels:["2","1"], lanes:[true,true] },
    "川西池田": { labels:["3","2","1"], lanes:[true,true,true] }, "北伊丹": { labels:["2","1"], lanes:[true,true] }, "伊丹": { labels:["2","1"], lanes:[true,true] },
    "猪名寺": { labels:["2","1"], lanes:[true,true] }, "塚口": { labels:["3","2","1"], lanes:[true,true,true] }, "加島": { labels:["2","1"], lanes:[true,true] },
    "御幣島": { labels:["2","1"], lanes:[true,true] }, "海老江": { labels:["2","1"], lanes:[true,true] }, "新福島": { labels:["2","1"], lanes:[true,true] }, "北新地": { labels:["2","1"], lanes:[true,true] }, "大阪天満宮": { labels:["2","1"], lanes:[true,true] }, "大阪城北詰": { labels:["2","1"], lanes:[true,true] },
    /* JR東西線・学研都市線の京橋。地平の 2面2線 (配線略図 スクリーンショット(712).png)。大阪城北詰方に引上線がある。
       ★以前は「3番 (木津方面) / 4番 (尼崎方面)、1・2番は環状線」としていたが、実物は逆で
         1番 = JR東西線 北新地・尼崎方面 / 2番 = 学研都市線 四条畷・松井山手方面 (地平)、
         3番 = 環状線 内回り / 4番 = 環状線 外回り (高架) (Wikipedia「京橋駅 (大阪府)」のりば。2026-12 に確かめた)。
         環状線と1つの駅にしたので (MERGED_STATIONS)、ここは実物の 2・1 に直した。表は下の MERGED_STATIONS で作り直す。
       ★以前は4本の番線を持たせていて、実在しない番線が2本あった。 */
    "京橋": { labels:["2","1"], lanes:[true,true] },
    /* 鴫野・放出は おおさか東線と1つの駅にした (MERGED_STATIONS で表を作り直す)。番線は実物どおり
       (鴫野: 学研 3 四条畷方面・4 京橋方面、放出: 学研 1 四条畷方面・4 京橋方面、2・3 はおおさか東線と共用。
        以前は鴫野 4/1、放出の上下が逆だった。docs/research/osaka-higashi.md) */
    "鴫野": { labels:["3","4"], lanes:[true,true] },
    "放出": { labels:["1","2","3","4"], lanes:[true,true,true,true] },
    /* 学研都市線 放出〜木津 (配線略図 スクリーンショット(726)〜(728).png)
       松井山手〜京田辺・京田辺〜木津は単線。交換できるのは
       大住・京田辺・JR三山木・祝園だけで、同志社前・下狛・西木津・木津 (学研都市線ホーム) は
       1線しかない。単線の駅は上下で番線を共有する (STATION_SHARED_LANES)。 */
    "徳庵": { labels:["1","2","3"], lanes:[true,true,true] }, "鴻池新田": { labels:["2","1"], lanes:[true,true] },
    "住道": { labels:["4","3","2","1"], lanes:[true,true,true,true] }, "野崎": { labels:["2","1"], lanes:[true,true] },
    "四条畷": { labels:["4","3","2","1"], lanes:[true,true,true,true] }, "忍ケ丘": { labels:["2","1"], lanes:[true,true] },
    "寝屋川公園": { labels:["2","1"], lanes:[true,true] }, "星田": { labels:["2","1"], lanes:[true,true] },
    "河内磐船": { labels:["2","1"], lanes:[true,true] }, "津田": { labels:["2","1"], lanes:[true,true] },
    "藤阪": { labels:["2","1"], lanes:[true,true] }, "長尾": { labels:["2","1"], lanes:[true,true] },
    "松井山手": { labels:["2","1"], lanes:[true,true] }, "大住": { labels:["2","1"], lanes:[true,true] },
    "京田辺": { labels:["3","4","2","1"], lanes:[true,true,true,true] }, "同志社前": { labels:["1"], lanes:[true] },
    "JR三山木": { labels:["2","1"], lanes:[true,true] }, "下狛": { labels:["1"], lanes:[true] },
    "祝園": { labels:["2","1"], lanes:[true,true] }, "西木津": { labels:["1"], lanes:[true] },
    "木津": { labels:["1"], lanes:[true] }
});

/* 嵯峨野線 (山陰本線 京都〜園部)。配線略図.net「山陰本線（京都～鳥取）」図01〜04 を描き起こしたもの
   (haisenryakuzu.net/documents/jr/west/sanin_1/)。京都〜園部は全線複線 (2010年に複線化を終えた)。
     梅小路京都西・丹波口・円町・花園・太秦・保津峡・馬堀・並河・千代川・八木・吉富 … 2面2線 (渡り線なし)
     二条 … 島式1面2線 (高架。渡り線なし)
     嵯峨嵐山 … 2面4線。上り本線 (いちばん外) と上りの待避線が島式、下り本線と下りの待避線が島式。
                京都方ののどに 上り本線 → 下り本線 の片渡り (京都から来た当駅止まりがそのまま京都方へ折り返す)
     亀岡 … 2面4線。上り本線 (単線並列ではない) と、下り本線から両端で分かれる中線・着発線。
            京都方ののどに 上り本線 ↔ 下り本線 の片渡り。保守用車の側線 (図の上の行き止まり)
     園部 … 2面4線。上下本線のあいだに両端とも両渡り (シーサス)。園部より先 (船岡方) は単線。
            福知山方に電留線 (吹田総合車両所京都支所 園部派出) が櫛形に並ぶ (js/04-depots.js の "園部")
   番線は 上り側 (京都方面) を先に書く。2面4線は ["4","3","2","1"] = 上りの外・上りの内・下りの内・下りの外。 */
Object.assign(STATION_PLATFORM_RULES, {
    "梅小路京都西": { labels:["2","1"], lanes:[true,true] }, "丹波口": { labels:["2","1"], lanes:[true,true] },
    "二条": { labels:["2","1"], lanes:[true,true] }, "円町": { labels:["2","1"], lanes:[true,true] },
    "花園": { labels:["2","1"], lanes:[true,true] }, "太秦": { labels:["2","1"], lanes:[true,true] },
    "嵯峨嵐山": { labels:["4","3","2","1"], lanes:[true,true,true,true] },
    "保津峡": { labels:["2","1"], lanes:[true,true] }, "馬堀": { labels:["2","1"], lanes:[true,true] },
    "亀岡": { labels:["4","3","2","1"], lanes:[true,true,true,true] },
    "並河": { labels:["2","1"], lanes:[true,true] }, "千代川": { labels:["2","1"], lanes:[true,true] },
    "八木": { labels:["2","1"], lanes:[true,true] }, "吉富": { labels:["2","1"], lanes:[true,true] },
    "園部": { labels:["4","3","2","1"], lanes:[true,true,true,true] },
    /* 京都駅の嵯峨野線ホーム (頭端式 3面4線の 30〜33番)。本線の「京都」とは別の札で持つ (platKey)。
       4線とも梅小路京都西方ののどで嵯峨野線の上り・下りの両方につながる。
       30番 (関空特急はるか) と 31番は、梅小路方の渡り線で本線 (下り外側線・上り外側線) にもつながる
       (配線略図.net 山陰本線 図01・スクリーンショット(935).png)。 */
    "京都 嵯峨野線": { labels:["33","32","31","30"], lanes:[true,true,true,true] }
});

/* 草津線 (柘植〜草津。docs/data/kusatsu-haisen.md・docs/research/kusatsu-line.md)。全線単線。
     交換駅 … 手原・石部・三雲・甲南・甲賀 (相対式2面2線。1番 = 上り (柘植方面)・2番 = 下り (草津方面))
     棒線   … 甲西・寺庄・油日 (1線。上下で番線を共有する)
     貴生川 … JR は相対式2面2線の 1番・3番 (2番の中線は 2019年に撤去)。どちらの線も両方向に発着できる (上下で共有)
     柘植   … 草津線は 3番 (運転上の1番線) と 2番 (関西本線上りと共用)。両渡りでどちらにも入れる (上下で共有)
     草津   … 草津線のホームは 1番 (京都方が行き止まり)・2番。本線の草津と1つの駅 (下の MERGED_STATIONS の「草津 草津線」の表)
   番線は上り (_Up = 柘植方面) の側を先に書く。 */
Object.assign(STATION_PLATFORM_RULES, {
    "手原": { labels:["1","2"], lanes:[true,true] }, "石部": { labels:["1","2"], lanes:[true,true] },
    "甲西": { labels:["1"], lanes:[true] },          "三雲": { labels:["1","2"], lanes:[true,true] },
    "貴生川": { labels:["1","3"], lanes:[true,true] }, "甲南": { labels:["1","2"], lanes:[true,true] },
    "寺庄": { labels:["1"], lanes:[true] },          "甲賀": { labels:["1","2"], lanes:[true,true] },
    "油日": { labels:["1"], lanes:[true] },          "柘植": { labels:["3","2"], lanes:[true,true] }
});

/* 大和路線 (関西本線 JR難波〜木津)。docs/research/yamatoji.md (各駅の Wikipedia ののりば表・配線略図.net) と
   docs/data/yamatoji-haisen.md (配線略図の書き起こし) から。Yamatoji_Up (画面の右・dir 1) が上り (王寺・奈良方面)。
   番線は 上り側 (Yamatoji_Up) を先に書く。ホームの無い線 (平野・柏原の下り本線) は lanes を false にして「下通」と呼ぶ。
   今宮・新今宮・天王寺 (環状線の担当)・木津 (奈良線の担当) はここに書かない。
     ★2026-12 総点検: 配線略図.net 関西本線 (スクリーンショット(952)〜(955)。木津〜JR難波の全駅が載っている) と
       各駅の Wikipedia ののりば表で全駅を突き合わせた (docs/data/audit-newlines.md)。
     2面2線 (停留所) … 1番が上り (王寺・奈良方面)。法隆寺だけ 1番が下り
                        (高井田・河内堅上・三郷も Wikipedia ののりば表で 1番 = 上り・2番 = 下り と確かめた。2026-12)
     JR難波 … 地下・島式2面4線の終点 (通過式)。1・2番 主に普通、3・4番 主に快速。上下で番線を共有する
              (今宮方に両渡り (シーサス) と内側2線のあいだの両渡り。1番・4番の奥が引上線 (955))
     平野   … 図の上 (Super-TID の上 = 上り側) から 3番 上り副本線・2番 上り本線 (島式) / 下り本線 (ホームの無い通過線) /
              1番 下り副本線 (単式)。★上り線と下り線をつなぐ渡り線は無い (954)。待避はできるが折り返せない。
              貨物線 (正覚寺(信)方・百済(タ)方) は上り側 (3番の外) につながる
              (★以前は ["2","3",…] で 上り本線を外側に描いていた。図では 3番 (副本線) が外側)
     久宝寺 … 島式2面4線 (乗り換え駅なので番線の表は MERGED_STATIONS)。上り線と下り線は八尾方の引上線 (3番の延長) を
              通してだけつながる (2番 → 引上線 → 3番。図939・953)。1↔2・3↔4 の片渡りは両端にある
     柏原   … 4番 上り本線・3番 上り待避線 (天王寺方から来た柏原止まりの折り返し) / 下り本線 (ホームなし)・2番 下り待避線
     王寺   … 1番 上り本線 / 2番 下り本線 / 3番 上下副本線 (JR難波からの普通の折り返し)。4・5番は和歌山線 (線路図の外)。
              上下で番線を共有し、どの線路からどの番線へ入れるかは STATION_ROUTES
     奈良   … 高架の島式3面5線。5番 上り本線 (木津方面)・2番 下り本線 (王寺方面)・3・4番 中線 (3方向に出られる)・1番 桜井線 */
Object.assign(STATION_PLATFORM_RULES, {
    "JR難波": { labels:["1","2","3","4"], lanes:[true,true,true,true] },
    "東部市場前": { labels:["1","2"], lanes:[true,true] },
    "平野": { labels:["3","2","下通","1"], lanes:[true,true,false,true] },
    "加美": { labels:["1","2"], lanes:[true,true] },
    "八尾": { labels:["1","2"], lanes:[true,true] }, "志紀": { labels:["1","2"], lanes:[true,true] },
    "柏原": { labels:["4","3","下通","2"], lanes:[true,true,false,true] },
    "高井田": { labels:["1","2"], lanes:[true,true] }, "河内堅上": { labels:["1","2"], lanes:[true,true] },
    "三郷": { labels:["1","2"], lanes:[true,true] },
    /* 王寺 (配線略図 953): Super-TID の上から 1番 (単式・上り本線) / 中線2本 (電留線) / 2番 (下り本線)・島式・3番 (上下副本線) /
       4番 (和歌山線副本線)・島式・5番 (和歌山線着発線)。中線と王寺派出所の電留線は引上線・電留線 (SIDINGS["王寺"]) で持つ */
    "王寺": { labels:["1","2","3","4","5"], lanes:[true,true,true,true,true] },
    "法隆寺": { labels:["2","1"], lanes:[true,true] }, "大和小泉": { labels:["1","2"], lanes:[true,true] },
    "郡山": { labels:["1","2"], lanes:[true,true] },
    "奈良": { labels:["5","4","3","2","1"], lanes:[true,true,true,true,true] },
    "平城山": { labels:["1","2"], lanes:[true,true] }
});
/* ------------------------------------------------------------------ 1つの駅にする乗り換え駅 (2026-12)

   ■ 何をするか
     線区ごとに別の駅として描いていた乗り換え駅を、尼崎・相生・京都 (嵯峨野線) と同じく1つの駅にする
     (利用者の指摘 2026-12。別の駅のままにするのは奈良線の京都[94] だけ)。
       ・番線は実物の番号の1つの表 (STATION_PLATFORM_RULES[駅名])。どの線区の線路のブロックも
         同じレーンの配列を使う (STATION_SHARED_LANES "all"。js/05-track-manager.js の shareStationLanes)
       ・線区ごとに入れる番線・出られる番線は STATION_ROUTES の arrive / depart (下の _mergedRoutes が作る)
       ・線路図 (js/17-renderer.js)・Super-TID (js/41-tid-render.js) は1つの駅の枠で描き、
         列車はその番線を持つ線区の段の、その番線の位置に描く (mergedLaneY)
   ■ 書き方 (lines の各線区)
       up / down … その線区の段に描く番線 (_Up の線路の側 / _Down の線路の側)。番線の持ち主はこの線区
       arrUp / arrDown … その線区の _Up / _Down の線路から入れる番線 (無ければ up / down)
       depart … 出られる番線 (無ければ、その線区の up・down・arrUp・arrDown ぜんぶ。折り返せるように)
       table … 番線の表の名前 (本線と同じ名前の駅で、線路がまったく別の番線。大阪の環状線・うめきた など)
       drawOn … その線区の線路を、線路図・Super-TID で別の線区の段のその駅へ斜めに下ろして (上げて) 入れる
                (尼崎と同じ形。その駅がその線区の端で、あいだの段にほかの線路が無いとき。木津の学研都市線 → 大和路線の段)
     番線の番号は docs/research/*.md (Wikipedia の各駅ののりば) のとおり。配線の細部 (どの番線からどこへ渡れるか) は
     線区ごとの担当が入れる (骨組み)。ホームの無い線は「貨1」のように番号でない名前にする。
   ■ 本線と同じ名前の駅 (大阪・新大阪・草津) … 本線の番線の表はそのままにして、新線の線路の番線を
     別の表 (table) に持つ (線路が別で、ホームも別)。線路図では本線の駅と同じ名前の枠でまとめて描く。 */
const MERGED_STATIONS = NEW_LINES_ON ? {
    /* 天王寺: 阪和線ホーム 1・2・3・4・5・6・7・8・9 (頭端。線路は 1 / 2・3 / 4・5 / 6・7 / 8・9 の5本。2・3番などは1本の線路を
       両側から挟む乗車・降車のホーム。Wikipedia 天王寺駅・配線略図 943 の5線)、環状線 11・12・13 (1本の線)・14、
       大和路線 15〜18 (阪和線直通は 15・18)。ホームの無い 4番線 (14と15のあいだ) は略した。
       docs/research/loop-sakurajima.md・hanwa.md・yamatoji.md */
    /* place: 環状線 (西九条方) の段の中の割合 (0 = 内回り LoopW_Up、1 = 外回り LoopW_Down)。大和路線 15〜18 は外回りの外側
       (関西本線が環状線を立体交差で越えて入る。TRACK_OVERLAYS)、阪和線の頭端の 1〜8・9 はさらにその外側 */
    /* ★大和路線は鴫野〜放出と同じく、環状線の2線を挟んで外側に描く (15・16 は内回りの外、17・18 は外回りの外。利用者の指摘 2026-12) */
    "天王寺": { idx: 59, place: { "11": 0, "12・13": 0.5, "14": 1, "16": -0.42, "15": -0.22, "17": 1.22, "18": 1.42,
                                  "1": 2.2, "2・3": 2.4, "4・5": 2.6, "6・7": 2.8, "8・9": 3.0 }, lines: {
        loop_w:   { up: ["11", "12・13"], down: ["14"], arrDown: ["14", "12・13"] },
        yamatoji: { up: ["15", "16"], down: ["17", "18"], arrUp: ["15", "16", "14"] },
        hanwa:    { up: ["1", "2・3", "4・5"], down: ["6・7", "8・9"], arrUp: ["15", "1", "2・3", "4・5", "6・7", "8・9"],
                    arrDown: ["6・7", "8・9", "1", "2・3", "4・5", "18"] } } },
    /* 新今宮: 外側 1 (内回り)・4 (外回り) が環状線、内側 2 (JR難波方面)・3 (天王寺方面) が大和路線 */
    "新今宮": { idx: 58, place: { "1": 0, "3": -0.32, "2": 1.32, "4": 1 }, lines: {   // 実物は 環状・関西・関西・環状。描くのは環状線を挟む形 (TRACK_OVERLAYS)
        loop_w:   { up: ["1"], down: ["4"] },
        yamatoji: { up: ["3"], down: ["2"] } } },
    /* 今宮: 環状線 3 (外回り)・4 (内回り)、大和路線 1 (天王寺・王寺方面)・2 (JR難波方面) */
    "今宮": { idx: 57, place: { "4": 0, "1": -0.32, "2": 1.32, "3": 1 }, lines: {
        loop_w:   { up: ["4"], down: ["3"] },
        yamatoji: { up: ["1"], down: ["2"] } } },
    /* 西九条: 1 (外回り)・2・3 (ゆめ咲線の中線1本)・4 (内回り)。北側にホームの無い梅田貨物線2本
       (貨1 = 桜島線へ向かう貨物、貨2 = うめきたへ向かう線) */
    "西九条": { idx: 53, lines: {
        loop_w:     { up: ["4"], down: ["1"] },
        sakurajima: { up: ["2・3"], down: [], arrDown: ["2・3"] },
        umeda_s:    { up: ["貨1"], down: ["貨2"] } } },
    /* 京橋: 環状線 (高架) 3 (内回り)・4 (外回り) と JR東西線/学研都市線 (地平) 1 (尼崎方面)・2 (木津方面) は階層が違うので
       1つの駅にしない (利用者の指摘 2026-12)。ここは環状線の京橋の番線の表 (「京橋 環状線」) だけ。plain … 枠でまとめない */
    "京橋": { idx: 53, plain: true, lines: {
        loop_e: { table: "京橋 環状線", up: ["4"], down: ["3"] } } },
    /* 鴫野: 線路別。1・2 がおおさか東線 (1 放出方面・2 新大阪方面)、3・4 が学研都市線 (3 四条畷方面・4 京橋方面) */
    /* place: 学研都市線の段の中の割合 (0 = 学研 上り Tozai_Up、1 = 学研 下り Tozai_Down)。おおさか東線は外側 (北) の2線 */
    /* ★見やすさのため (利用者の指摘 2026-12「複々線になっていない・鴫野でつながっていない」)、鴫野〜放出のおおさか東線は
         学研都市線の下り線のすぐ外側 (南) に2線を平行に描く (おおさか東線の段が学研都市線の段のすぐ下なので、交差せずに出入りできる)。
         番線の番号は実物のまま */
    "鴫野": { idx: 54, place: { "1": -0.45, "2": 1.45, "3": 0, "4": 1 }, lines: {
        tozai:   { up: ["3"], down: ["4"] },
        higashi: { up: ["1"], down: ["2"] } } },
    /* 放出: 方向別。1 学研上り (四条畷方面)・2 おおさか東線 久宝寺方面・3 おおさか東線 新大阪方面・4 学研下り (京橋方面)。
       学研都市線は一部 2・3 も使う */
    "放出": { idx: 55, place: { "2": 0, "1": -0.45, "3": 1.45, "4": 1 }, lines: {   // 実物は方向別 (1・2|3・4)。描くのは本線の複々線と同じく学研都市線を挟む形 (TRACK_OVERLAYS)
        /* 放出の番線 (利用者の指摘 2026-12): 1・3 がおおさか東線 (1 久宝寺方面・3 新大阪方面)、2 が学研都市線 木津方面、4 が学研都市線 京橋方面 */
        tozai:   { up: ["2"], down: ["4"], arrUp: ["2", "1"], arrDown: ["4", "3"] },
        higashi: { up: ["1"], down: ["3"] } } },
    /* 久宝寺: 1 大和路 上り本線・2 上り副本線 (おおさか東線の当駅止まり・緩急接続の快速)・3 下り副本線 (おおさか東線)・4 下り本線 */
    "久宝寺": { idx: 63, lines: {
        yamatoji: { up: ["1"], down: ["4"], arrUp: ["1", "2"], arrDown: ["4", "3"] },
        higashi:  { up: ["2"], down: ["3"] } } },
    /* 木津: 1 学研都市線 (上下とも)、2 奈良線 京都方面・大和路線 加茂方面、3 奈良線 奈良方面、4 大和路線 奈良方面。
       配線略図 (948) の上から 線1 (4番・線2から分かれる)・線2 (3番・加茂方⇔平城山方)・線3 (2番・奈良線⇔平城山方)・線4 (1番・線3から分かれ、
       片町線につながる)。島式ホームは 4・3番 と 2・1番。order … 線路図・Super-TID の番線の並び (_Up の線路の側 → _Down の線路の側。
       以前は 4・2・3・1 の並びで、島式ホームの組が 4・2番 と 3・1番 になっていた) */
    "木津": { idx: 76, order: ["1", "2", "3", "4"], lines: {
        yamatoji: { up: ["2"], down: ["4"], arrDown: ["4", "3"] },
        nara:     { up: [], down: ["3"], arrUp: ["2"], arrDown: ["3", "4"] },
        tozai:    { up: ["1"], down: [], arrDown: ["1"], drawOn: "yamatoji" } } },
    /* 日根野: 島式2面4線。東から 1 (下り待避線)・2 (下り本線)・3 (上り待避線。上下本線のあいだ)・4 (上り本線)
       (Wikipedia 日根野駅「2・4番のりばが本線、1・3番のりばが待避線」・配線略図 945/947 の線 1〜4)。
       並びは配線図どおり (up は _Up の線路の側から、down は真ん中から _Down の線路へ。mergedLayout)。
       熊取方ののど … 下り本線 → 1・2・3 (2 → 3 の片渡り)、上り本線 ← 1・2 (下り本線 → 上り本線 の片渡り)。
       長滝方ののど … 2・3 の両渡り、4 と関西空港線の両渡り (配線の上では長滝方から来た上りは 1〜4 のどれにも入れる)。
       ★シミュレーターでは上りは 4・3、下りは 2・1・3 だけに入れる (上下で番線を共有する表なので、反対方向の本線に着けると
         後続が入れずに詰まった。3番は併結・下りの分岐器は「滅多に使用されず」Wikipedia)。
       関西空港線: 関西空港方面へ出られるのは 1〜3、関西空港からは 3・4 (Wikipedia・開業時の配線図) */
    "日根野": { idx: 84, lines: {
        hanwa: { up: ["1", "2"], down: ["4", "3"], arrUp: ["2", "1", "3"], arrDown: ["4", "3"] },
        kanku: { up: [], down: [], arrUp: ["1", "2", "3"], arrDown: ["3", "4"], depart: ["1", "2", "3"] } } },
    /* 鳳: 単式1面1線 + 島式2面4線。東から 1 (下り待避線)・2 (下り本線)・3 (上下本線のあいだの線。和歌山方が行き止まり、
       当駅折り返しの普通が着いて出る)・4 (上り本線)・5 (羽衣線。西側の単式) (Wikipedia 鳳駅・配線略図 944 の線 1〜5)。
       天王寺方ののど … 下り本線 → 1・2・3、上り本線 → 下り本線・3 の片渡り。和歌山方ののど … 3・4 の両渡り、2・3 の両渡り
       → 和歌山方から来た上りは 4・3・2 に入れる (Wikipedia「一部2番のりば」)。★シミュレーターでは上りは 4・3 だけ
         (2番 (下り本線) に上りを着けると、3番・1番の折り返しとあわせて下りが入れなくなって詰まった) */
    "鳳": { idx: 72, lines: {
        hanwa:    { up: ["1", "2"], down: ["4", "3"], arrUp: ["2", "1", "3"], arrDown: ["4", "3"] },
        hagoromo: { up: ["5"], down: [], arrDown: ["5"] } } },
    /* 大阪: 本線 3〜11 (本線の表のまま)、環状線 1 (内回り)・2 (外回り) (高架)、うめきた 21・22 (西九条方面)・23・24 (新大阪方面) (地下) */
    "大阪": { idx: 47, main: true, lines: {
        loop_e:  { table: "大阪 環状線", up: ["2"], down: ["1"] },
        /* うめきた: 新大阪方の線 (UmedaN) が 23・24、西九条方の線 (UmedaS) が 21・22。
           線路図・Super-TID でそれぞれの段に描き、梅田貨物線の線が大阪の枠の中で途切れないように表を2つに分ける */
        /* ★どちらの向きの列車も 2線のどちらにも入れる (北行き 24 だけ・南行き 23 だけにすると、おおさか東線の折り返しが
             居座ったときに梅田貨物線のはるか・くろしおが入れず、新大阪〜西九条が詰まっていた。2026-12) */
        umeda_n: { table: "大阪 うめきた 23・24", up: ["24"], down: ["23"], arrUp: ["24", "23"], arrDown: ["23", "24"] },
        umeda_s: { table: "大阪 うめきた 21・22", up: ["21"], down: ["22"], arrUp: ["21", "22"], arrDown: ["22", "21"] } } },
    /* 福島: 環状線の長円の左の端。京橋方・西九条方の両方の段にある1つの駅 (1 内回り・2 外回り)。
       外回りは西九条方 (LoopW_Down) から着いて京橋方 (LoopE_Up) に移り、内回りはその逆 (LINE_TURNS) */
    "福島": { idx: 46, lines: {
        loop_w: { up: ["1"], down: ["2"] },
        loop_e: { up: [], down: [], arrUp: ["2"], arrDown: ["1"] } } },
    /* 新大阪: 本線の新大阪と1つの表 (本線の「新大阪」。1〜3番が梅田貨物線・おおさか東線のホーム)。
       mainKey … この線区の線路の新大阪のブロックは、本線の上り外のブロックと同じレーンの配列を使い、番線は上り外の並びで引く
       (js/05-track-manager.js・_laneKeyOf)。進路は下の STATION_ROUTES["新大阪"] */
    "新大阪": { idx: 48, main: true, mainShared: true, lines: {
        higashi: { mainKey: "Up_Out" },
        umeda_n: { mainKey: "Up_Out" } } },
    /* 草津: 草津線のホームは 1 (京都方が行き止まり)・2 (草津線から京都方面へ東海道本線下りへ出られる)。
       草津線の担当 (js/38s-kusatsu.js): 草津線の列車は 1・2 のどちらにも着いて折り返すので、2 も草津線の表に持つ
       (★本線の表にも 2 がある (本線の下り外。実物は同じ線)。線路図の上では別のレーン。草津〜柘植の時刻表は 1・2 を交互に使う) */
    /* ★草津線は本線の草津のホーム (下り外の 2番と、京都方が行き止まりの 1番) を共有する (新大阪と同じ mainKey)。
         京都・向日町からの営業回送が渡り線で本線と草津線を行き来できるように (利用者の指摘 2026-12)。進路は STATION_ROUTES["草津"] */
    "草津": { idx: 71, main: true, mainShared: true, lines: {
        kusatsu: { mainKey: "Down_Out" } } }
} : {};
/* 大阪環状線の長円の左の端 (福島[46])。京橋方の段と西九条方の段の両方にあり、外回り・内回りの列車が
   向きを変えて通り抜ける (LINE_TURNS)。どちらの段のブロックも同じ2線を使う (右の端は 天王寺[59] ⇔ 寺田町[60] の半円)。
   相対式・島式の2線で 1番 = 内回り・2番 = 外回り (docs/research/loop-sakurajima.md)。
   京橋方の段は _Up が外回り、西九条方の段は _Up が内回り */
if (NEW_LINES_ON) Object.assign(MERGED_STATIONS, {
    "福島":   { idx: 46, lines: { loop_e: { up: ["2"], down: ["1"] }, loop_w: { up: ["1"], down: ["2"] } } }
});
/** その線区の、その乗り換え駅での番線の表の名前 (1つの駅でなければ null) */
function mergedTableOf(stName, lineKey) {
    const m = MERGED_STATIONS[stName];
    const spec = m && m.lines[lineKey];
    return spec ? (spec.table || stName) : null;
}
/* ------------------------------------------------------------------ 別の段に寄せて描く区間 (2026-12)

   複々線の区間 (となりの線区と並んで走る区間) と、本線の駅に入る所は、その線区の線路を
   となりの線区 (host) の段に寄せて描く (利用者の指摘 2026-12)。線路IDごとの在線・直通 (LINE_JUNCTIONS) は変えない。描き方だけ。
     at   … { インデックス: [_Up の線路の位置, _Down の線路の位置] }。位置は host の段の中の割合
            (0 = host の _Up の線路 (本線なら上り外)、1 = host の _Down の線路 (本線なら下り外)。外へ出るときは 0 より小さい・1 より大きい)
     lead … [左で自分の段に戻るインデックス, 右で自分の段に戻るインデックス] (null … その側は線区の端)
   線路は自分の段 → (斜め) → host の段の at の位置 → (斜め) → 自分の段 と描く。駅の番線は MERGED_STATIONS の place で同じ割合に置く。
     ・おおさか東線 鴫野〜放出 … 学研都市線と並ぶ複々線。鴫野は線路別 (北 2 線がおおさか東線)、放出は方向別
       (学研都市線の上下のあいだにおおさか東線)。鴫野〜放出で学研都市線の上り (四条畷方面) がおおさか東線を乗り越える
       (docs/data/higashi-haisen.md・docs/research/osaka-higashi.md)。JR野江〜鴫野 (城東貨物線の線路) は斜めに上がって入る
     ・大和路線 今宮〜新今宮〜天王寺 … 環状線と並ぶ複々線。今宮・新今宮は 環状・関西・関西・環状 の並び
       (新今宮 1 内回り・2 JR難波方面・3 天王寺方面・4 外回り)。今宮の JR難波方で関西本線 2 本が環状線の線路と立体交差して内側に入り、
       天王寺の手前で関西本線 2 本が環状線の線路を立体交差で越えて外側 (環状線のホームの外) の 15〜18 番へ入る
       (docs/data/loop-haisen.md の今宮・新今宮・天王寺、yamatoji-haisen.md)。JR難波・東部市場前で大和路線の段へ戻る
     ・おおさか東線・梅田貨物線の新大阪 … 本線の新大阪の 1〜3 番 (上り外の外側) へ斜めに上がって入る */
const TRACK_OVERLAYS = NEW_LINES_ON ? [
    /* ★おおさか東線・梅田貨物線は新大阪で本線のホームを共有するだけで、本線の線路は通らない (利用者の指摘 2026-12)。
         線路はおおさか東線の段をまっすぐ (うめきた〜新大阪〜南吹田) 描き、本線の段へは寄せない */
    /* 鴫野〜放出 (京橋と鴫野のあいだ〜放出と徳庵のあいだ) は、本線の複々線と同じく学研都市線の2線を挟んで
       おおさか東線を外側に描く (上に久宝寺方面・下に新大阪方面)。JR野江・高井田中央からはまっすぐ伸ばして切る (斜めの線は描かない。利用者の指摘 2026-12) */
    { line: "higashi",  host: "tozai",  hideLead: true, lead: [53.3, 55.7], at: { 53.5: [-0.45, 1.45], 54: [-0.45, 1.45], 55: [-0.45, 1.45], 55.5: [-0.45, 1.45] } },
    /* 大和路線 JR難波〜今宮〜新今宮〜天王寺〜東部市場前: 鴫野〜放出と同じく環状線を挟んで外側に平行に (JR難波と今宮のあいだ〜天王寺と東部市場前のあいだ)。
       JR難波・東部市場前からはまっすぐ伸ばして切る (斜めの線なし。利用者の指摘 2026-12) */
    /* 阪和線は天王寺で頭端式 (1〜9番。行き止まり)。環状線の線路とまっすぐつながって見えないよう、天王寺では頭端のホームの高さへ入れる (2026-12 利用者の指摘) */
    { line: "hanwa",    host: "loop_w", lead: [null, 59.6], at: { 59: [2.55, 2.75] } },
    { line: "yamatoji", host: "loop_w", hideLead: true, lead: [56.3, 59.7], at: { 56.5: [-0.32, 1.32], 57: [-0.32, 1.32], 58: [-0.32, 1.32], 59: [-0.32, 1.32], 59.5: [-0.32, 1.32] } }
] : [];
/** host の段の _Up 側・_Down 側の線路ID ("main" は本線の上り外・下り外) */
function overlayHostTracks(host) {
    if (host === "main") return ["Up_Out", "Down_Out"];
    const H = BRANCH_LINE_BY_KEY[host];
    return H ? [H.prefix + "_Up", H.prefix + "_Down"] : null;
}
/** その線路の、その位置 (インデックス。小数でよい) で寄せて描くときの縦位置。寄せない所は null。trackY は描く画面の trackY */
function overlayY(trackId, pos, trackY) {
    const L = branchLineOfTrack(trackId);
    if (!L) return null;
    const up = trackDirOfBranch(trackId) === 1;
    const own = trackY[trackId];
    for (const o of TRACK_OVERLAYS) {
        if (o.line !== L.key) continue;
        const ats = Object.keys(o.at).map(Number).sort((a, b) => a - b);
        const lo = o.lead[0] !== null ? o.lead[0] : ats[0], hi = o.lead[1] !== null ? o.lead[1] : ats[ats.length - 1];
        if (pos < lo || pos > hi) continue;
        const ht = overlayHostTracks(o.host);
        if (!ht || trackY[ht[0]] === undefined || trackY[ht[1]] === undefined || own === undefined) return null;
        const hy = (t) => trackY[ht[0]] + (trackY[ht[1]] - trackY[ht[0]]) * t;
        const pts = [];
        if (o.lead[0] !== null) pts.push([o.lead[0], own]);
        ats.forEach(i => pts.push([i, hy(o.at[i][up ? 0 : 1])]));
        if (o.lead[1] !== null) pts.push([o.lead[1], own]);
        if (pts.length === 1) return pts[0][1];
        for (let k = 0; k < pts.length - 1; k++) {
            const [a, ya] = pts[k], [b, yb] = pts[k + 1];
            if (pos >= a && pos <= b) return (b === a) ? ya : ya + (yb - ya) * (pos - a) / (b - a);
        }
        return null;
    }
    return null;
}
/** 寄せて描く区間の、a〜b のあいだの線を描かないか。hideLead の区間 (新大阪・天王寺) は、自分の段と host の段を斜めに結ぶ線を描かない
    (利用者の指摘 2026-12「環状線と西木津〜木津以外の白い線は消す」。鴫野〜放出は出入りの線を残す) */
function overlayHideSeg(trackId, a, b) {
    const L = branchLineOfTrack(trackId);
    if (!L) return false;
    return TRACK_OVERLAYS.some(o => o.line === L.key && o.hideLead && o.lead.some(x => x !== null && (x === a || x === b)));
}
/** 寄せて描く区間の折れ線の点 (インデックス。小数を含む)。区間の両端・at の点・あいだの整数 */
function overlayPoints(trackId) {
    const sp = overlaySpan(trackId);
    if (!sp) return [];
    const L = branchLineOfTrack(trackId), pts = new Set([sp[0], sp[1]]);
    TRACK_OVERLAYS.forEach(o => { if (o.line !== L.key) return; o.lead.forEach(x => { if (x !== null) pts.add(x); }); Object.keys(o.at).forEach(k => pts.add(Number(k))); });
    for (let i = Math.ceil(sp[0]); i <= sp[1]; i++) pts.add(i);
    return Array.from(pts).filter(p => p >= sp[0] && p <= sp[1]).sort((a, b) => a - b);
}
/** その線路が寄せて描く区間の [始め, 終わり] のインデックス (無ければ null) */
function overlaySpan(trackId) {
    const L = branchLineOfTrack(trackId);
    if (!L) return null;
    let out = null;
    TRACK_OVERLAYS.forEach(o => {
        if (o.line !== L.key) return;
        const ats = Object.keys(o.at).map(Number);
        const lo = o.lead[0] !== null ? o.lead[0] : Math.min(...ats), hi = o.lead[1] !== null ? o.lead[1] : Math.max(...ats);
        out = out ? [Math.min(out[0], lo), Math.max(out[1], hi)] : [lo, hi];
    });
    return out;
}
/** その線区が、その駅で host の段に寄せて描かれるなら host の線区 ("main" も)。無ければ null */
function overlayHostAt(lineKey, idx) {
    const o = TRACK_OVERLAYS.find(x => x.line === lineKey && x.at[idx] !== undefined);
    return o ? o.host : null;
}

/** 本線の駅のレーンを使う線区の線路なら、その本線の線路ID (新大阪の Higashi_*・UmedaN_* → "Up_Out")。無ければ null */
function mergedMainKey(stName, trackId) {
    const m = MERGED_STATIONS[stName];
    const L = m && branchLineOfTrack(trackId);
    const sp = L && m.lines[L.key];
    return (sp && sp.mainKey) || null;
}
/** 番線の表の、_Up の側・_Down の側の番線の数 */
function mergedSideCount(tableName) {
    const t = MERGED_TABLES[tableName];
    let up = 0, down = 0;
    if (t) t.labels.forEach(lb => { if (t.side[lb] === "down") down++; else up++; });
    return { up: up, down: down };
}
/**
 * 1つの駅にした乗り換え駅の、線路図での番線の並び。
 *   trackY … 線路IDごとの縦位置 (線路図の TrackManager.trackY・Super-TID の trackY)
 * 番線はその番線を持つ線区 (MERGED_STATIONS の up / down) の段に描く。同じ段の線区 (大和路線と奈良線の木津) はまとめる。
 * _Up の側の番線は _Up の線路から段の真ん中へ、_Down の側は _Down の線路から真ん中へ並べる。
 * 戻り値 { rows: [{ keys, yUp, yDown, labels: [{label, y, table, platform}] }], labelY: {表名|番線: y}, top, bottom }
 */
function mergedLayout(stName, trackY) {
    const m = MERGED_STATIONS[stName];
    if (!m) return null;
    const rows = [];
    for (const key in m.lines) {
        const L = BRANCH_LINE_BY_KEY[key];
        if (!L || m.lines[key].mainKey) continue;        // 本線の駅のレーンを使う線区 (新大阪) は本線の駅の番線として描く
        const ov = overlayHostAt(key, m.idx);
        const sp0 = m.lines[key], RL = (sp0.drawOn && BRANCH_LINE_BY_KEY[sp0.drawOn]) || (ov && BRANCH_LINE_BY_KEY[ov]) || L;   // drawOn・寄せて描く区間 (TRACK_OVERLAYS) は別の線区の段に描く
        const yU = trackY[RL.prefix + "_Up"], yD = trackY[RL.prefix + "_Down"];
        if (yU === undefined || yD === undefined) continue;
        let r = rows.find(x => x.yUp === yU && x.yDown === yD);
        if (!r) { r = { keys: [], yUp: yU, yDown: yD, up: [], down: [], labels: [] }; rows.push(r); }
        r.keys.push(key);
        const sp = m.lines[key], tn = sp.table || stName;
        (sp.up || []).forEach(lb => r.up.push({ label: lb, table: tn, key: key }));
        (sp.down || []).forEach(lb => r.down.push({ label: lb, table: tn, key: key }));
    }
    const labelY = {};
    let top = Infinity, bottom = -Infinity;
    rows.forEach(r => {
        /* 線区ごとにまとめて (天王寺: 環状線 → 阪和線)、_Up の線路から _Down の線路へ等間隔に並べる。
           線区の中では _Up の側の番線 → _Down の側の番線 */
        const seq = [];
        r.keys.forEach(k => {
            r.up.filter(e => e.key === k).forEach(e => seq.push(e));
            r.down.filter(e => e.key === k).slice().reverse().forEach(e => seq.push(e));
        });
        /* 番線の並びを書いた駅 (order … _Up の線路の側 → _Down の線路の側) はその順 (木津。島式ホームの組が配線略図どおりになるように) */
        if (m.order) seq.sort((a, b) => (m.order.indexOf(a.label) + 1 || 99) - (m.order.indexOf(b.label) + 1 || 99));
        const N = seq.length;
        [[seq, 0]].forEach(([arr]) => {
            arr.forEach((e, k) => {
                let y = N > 1 ? r.yUp + (r.yDown - r.yUp) * k / (N - 1) : (r.up.length ? r.yUp : r.yDown);
                // place … 番線の位置を段の中の割合で決めてある駅 (複々線の駅。TRACK_OVERLAYS と同じ割合)
                if (m.place && m.place[e.label] !== undefined) y = r.yUp + (r.yDown - r.yUp) * m.place[e.label];
                const rule = STATION_PLATFORM_RULES[e.table];
                const li = rule ? rule.labels.indexOf(e.label) : -1;
                r.labels.push({ label: e.label, y: y, table: e.table, platform: li >= 0 ? !!rule.lanes[li] : true });
                if (labelY[e.table + "|" + e.label] === undefined) labelY[e.table + "|" + e.label] = y;
                top = Math.min(top, y); bottom = Math.max(bottom, y);
            });
        });
        top = Math.min(top, r.yUp, r.yDown); bottom = Math.max(bottom, r.yUp, r.yDown);
    });
    return { rows: rows, labelY: labelY, top: top, bottom: bottom };
}
/** 1つの駅にした乗り換え駅で、その線路・レーンの列車を描く縦位置 (番線を持つ線区の段の上)。当てはまらなければ null */
function mergedLaneY(stName, trackId, lane, trackY) {
    const L = branchLineOfTrack(trackId);
    if (!L || !mergedTableOf(stName, L.key)) return null;
    const e = stationLaneEntry(stName, trackId, lane);
    if (!e) return null;
    const lay = mergedLayout(stName, trackY);
    const y = lay && lay.labelY[platKey(stName, trackId) + "|" + e.label];
    return (y === undefined) ? null : y;
}
/**
 * その線区の線路を、端の駅で別の線区の段へ下ろす (drawOn) か。
 * 戻り値 { at: 駅のインデックス, from: 1つ手前の駅のインデックス, to: 下ろす先の線区 } (無ければ null)
 */
function mergedPullOf(lineKey) {
    const L = BRANCH_LINE_BY_KEY[lineKey];
    if (!L) return null;
    for (const st in MERGED_STATIONS) {
        const m = MERGED_STATIONS[st], sp = m.lines[lineKey];
        if (!sp || !sp.drawOn || (m.idx !== L.lo && m.idx !== L.hi)) continue;
        const d = (m.idx === L.hi) ? -1 : 1;
        let from = m.idx + d;
        while (from > L.lo && from < L.hi && !L.stations[from]) from += d;
        return { at: m.idx, from: from, to: sp.drawOn };
    }
    return null;
}
/** 1つの駅にした駅か (本線と同じ名前の駅も含む) */
function isMergedStation(stName) { return !!MERGED_STATIONS[stName]; }
/* 番線の表名 → { labels, owner: {番線: 線区}, side: {番線: "up"/"down"}, lines: [線区] } */
const MERGED_TABLES = {};
(function () {
    for (const st in MERGED_STATIONS) {
        const m = MERGED_STATIONS[st];
        for (const key in m.lines) {
            const sp = m.lines[key];
            if (sp.mainKey) continue;          // 本線の表をそのまま使う (新大阪)
            const tn = sp.table || st;
            const t = MERGED_TABLES[tn] = MERGED_TABLES[tn] || { station: st, labels: [], owner: {}, side: {}, lines: [] };
            t.lines.push(key);
            [["up", sp.up], ["down", sp.down]].forEach(([side, arr]) => (arr || []).forEach(lb => {
                if (t.labels.indexOf(lb) >= 0) return;
                t.labels.push(lb); t.owner[lb] = key; t.side[lb] = side;
            }));
        }
    }
    for (const tn in MERGED_TABLES) {
        const t = MERGED_TABLES[tn];
        STATION_PLATFORM_RULES[tn] = { labels: t.labels.slice(), lanes: t.labels.map(lb => !/^貨/.test(lb)), merged: true };
    }
})();

/* ---- 大阪環状線・桜島線の途中駅 (配線略図 スクリーンショット(940)〜(943) = docs/data/loop-haisen.md。
   図に番線番号が無いので番号は docs/research/loop-sakurajima.md の各駅ののりば)。乗り換え駅・両端は上の MERGED_STATIONS。
     環状線の中間駅は 1番 = 内回り・2番 = 外回り。京橋方の段 (loop_e) は _Up が外回りなので ["2","1"]、
     西九条方の段 (loop_w) は _Up が内回りなので ["1","2"]。
     安治川口・ユニバーサルシティ … 1番 = 上り (西九条方)・2番 = 下り (桜島方)。桜島 … 島式1面2線の行き止まり (上下で共有) */
Object.assign(STATION_PLATFORM_RULES, {
    "天満": { labels:["2","1"], lanes:[true,true] }, "桜ノ宮": { labels:["2","1"], lanes:[true,true] },
    "大阪城公園": { labels:["2","1"], lanes:[true,true] }, "森ノ宮": { labels:["2","1"], lanes:[true,true] },
    "玉造": { labels:["2","1"], lanes:[true,true] }, "鶴橋": { labels:["2","1"], lanes:[true,true] },
    "桃谷": { labels:["2","1"], lanes:[true,true] }, "寺田町": { labels:["2","1"], lanes:[true,true] },
    "野田": { labels:["1","2"], lanes:[true,true] }, "弁天町": { labels:["1","2"], lanes:[true,true] },
    "大正": { labels:["1","2"], lanes:[true,true] }, "芦原橋": { labels:["1","2"], lanes:[true,true] },
    "安治川口": { labels:["2","1"], lanes:[true,true] }, "ユニバーサルシティ": { labels:["2","1"], lanes:[true,true] },
    "桜島": { labels:["1","2"], lanes:[true,true] }
});
const LOOP_TWO_TRACK_STATIONS = ["天満", "桜ノ宮", "大阪城公園", "森ノ宮", "玉造", "鶴橋", "桃谷", "寺田町",
    "野田", "弁天町", "大正", "芦原橋", "安治川口", "ユニバーサルシティ", "桜島"];

/* JR東西線ブロックの東端。京橋の先、片町線の鴫野・放出まで作る。
   ここを伸ばすと線路・駅・留置場もそこまで描かれる。 */
const TOZAI_EAST_IDX = W(67);

/* 尼崎から JR東西線へ入る (= 本線ではなく東西線を走る) 行先。
   以前は同じ配列が5つのファイルに重複して書かれていて、
   駅を足すたびに全部直さないと経路がずれていた。ここ1か所にまとめる。 */
const TOZAI_THROUGH_DESTS = ["同志社前", "松井山手", "四条畷", "木津", "京田辺",
                             "奈良", "長尾", "放出", "鴫野", "京橋",
                             "徳庵", "鴻池新田", "住道", "野崎", "忍ケ丘", "寝屋川公園", "星田",
                             "河内磐船", "津田", "藤阪", "大住", "JR三山木", "下狛", "祝園", "西木津"];

/* 相生から赤穂線へ入る行先 (相生より西で赤穂線の上にある駅) */
const AKO_THROUGH_DESTS = ["播州赤穂", "坂越", "西相生", "長船", "岡山"];

/* 京都から嵯峨野線へ入る行先 (嵯峨野線の駅と、園部より先で線路図の外の駅) */
const SAGANO_THROUGH_DESTS = ["梅小路京都西", "丹波口", "二条", "円町", "花園", "太秦", "嵯峨嵐山",
                              "保津峡", "馬堀", "亀岡", "並河", "千代川", "八木", "吉富", "園部",
                              "福知山", "綾部", "東舞鶴", "天橋立", "宮津", "豊岡", "城崎温泉"];
/* 園部より先 (線路図の外)。ここへ行く列車は園部から線路図の外へ出る */
const SAGANO_BEYOND = ["福知山", "綾部", "東舞鶴", "天橋立", "宮津", "豊岡", "城崎温泉"];

/* 尼崎より東 (大阪・京都方面) の本線の主要駅。
   JR宝塚線からここへ直通する列車は丹波路快速などで、
   宮原の223系/225系が受け持つ、という判定に使う。 */
const MAINLINE_EAST_OF_AMAGASAKI = ["大阪", "新大阪", "東淀川", "吹田", "岸辺", "千里丘",
    "茨木", "JR総持寺", "摂津富田", "高槻", "島本", "山崎", "長岡京",
    "向日町", "桂川", "西大路", "京都", "山科", "草津", "野洲", "米原"];

/* 尼崎から JR宝塚線(福知山線)へ入る行先。同上。 */
const FUKUCHI_THROUGH_DESTS = ["塚口", "新三田", "三田", "道場", "宝塚",
                               "篠山口", "福知山", "豊岡", "城崎温泉"];

/* 内側線と外側線を行き来できる駅 (転線できる駅)。
   ★「方向を変えられる駅」ではない。方転できるかは canReverseAt() で見る。
     この表には 長岡京・西宮・向日町・茨木・川西池田 のように
     同じ向きどうしの渡り線しか無い駅も入っている。 */
const SWITCHABLE_STATIONS = ["新三田", "宝塚", "川西池田", "塚口", "放出", "京橋",
    "京都", "向日町", "長岡京", "高槻", "茨木", "新大阪", "大阪", "尼崎", "芦屋", "西宮", "須磨", "大久保", "加古川", "宝殿", "御着", "姫路", "西明石", "草津", "野洲", "米原", "長浜", "近江塩津", "敦賀",
    "堅田", "近江舞子", "近江今津", // ★追加
    // 姫路より西・学研都市線 (配線略図 (723)〜(728))
    "上郡", "相生", "網干", "英賀保", "播州赤穂",
    "徳庵", "四条畷", "長尾", "松井山手", "大住", "京田辺", "JR三山木", "祝園",
    "同志社前", "木津",         // 単線上の1線の駅。そのまま向きを変える
    "嵯峨嵐山", "亀岡", "園部", // 嵯峨野線 (配線略図.net 山陰本線 図03・図04)
    "JR難波", "平野", "久宝寺", "柏原", "王寺", "奈良"   // 大和路線 (docs/data/yamatoji-haisen.md)
];
/* 待避 (追い抜き) ができる駅。これも方転できるかとは別。 */
const OVERTAKE_STATIONS = ["新三田", "道場", "宝塚", "川西池田", "塚口", "放出","高槻","大阪","尼崎","芦屋","須磨","大久保","西明石","加古川", "宝殿", "草津", "野洲", "河瀬", "安土", "近江八幡", "能登川", "米原", "長浜", "近江塩津", "敦賀", "大津京", "おごと温泉", "堅田", "近江舞子", "安曇川", "近江今津", "永原",
    "上郡", "相生", "竜野", "網干", "英賀保", "播州赤穂",
    "徳庵", "住道", "四条畷", "松井山手", "大住", "京田辺", "JR三山木", "祝園",
    "嵯峨嵐山", "亀岡", "園部",
    "平野", "久宝寺", "柏原", "王寺", "奈良"];   // 大和路線 (平野・柏原は下りの待避線と上りの副本線、久宝寺は2面4線で緩急接続)
/* ★配線の上では待避できても、ふだんの運転では追い抜きをしない駅 (利用者の指摘)。
     学研都市線の快速は、徳庵・放出では普通を追い抜かない (実際のダイヤどおり)。
     放出の 2番・3番 は放出で始発・終着・折り返しをする列車だけが使う
     (通る列車は 1番・4番。 js/13-train-hold.js の「放出・徳庵の番線」)。
   OVERTAKE_STATIONS は折り返し・転線の判定にも使うので、そちらからは外さず、
   待避 (追い抜き) の判定だけ PASSING_STATIONS で見る。 */
const NO_PASSING_STATIONS = ["放出", "徳庵"];
const PASSING_STATIONS = OVERTAKE_STATIONS.filter(s => NO_PASSING_STATIONS.indexOf(s) < 0);
STATION_MAP = {};
STATIONS.forEach((s,i) => {
    STATION_MAP[s.name] = i;
});

// ★追加: 湖西線・福知山線・東西線の駅をSTATION_MAPにマッピング
(function () {
const BRANCH_IDX = {
    "新三田": 23, "三田": 24, "道場": 25, "武田尾": 26, "西宮名塩": 27, "生瀬": 28, "宝塚": 29, "中山寺": 30, "川西池田": 31, "北伊丹": 32, "伊丹": 33, "猪名寺": 34, "塚口": 35,
    "加島": 37, "御幣島": 38, "海老江": 39, "新福島": 40, "北新地": 41, "大阪天満宮": 42, "大阪城北詰": 43, "京橋": 44,
    "鴫野": 45, "放出": 46,
    "徳庵": 47, "鴻池新田": 48, "住道": 49, "野崎": 50, "四条畷": 51, "忍ケ丘": 52, "寝屋川公園": 53,
    "星田": 54, "河内磐船": 55, "津田": 56, "藤阪": 57, "長尾": 58, "松井山手": 59, "大住": 60,
    "京田辺": 61, "同志社前": 62, "JR三山木": 63, "下狛": 64, "祝園": 65, "西木津": 66, "木津": 67,
    "坂越": -8, "西相生": -7,
    // 嵯峨野線 (京都[55] から 姫路方へ。Super-TID では京都の下から右へ伸びる)
    "梅小路京都西": 54, "丹波口": 53, "二条": 52, "円町": 51, "花園": 50, "太秦": 49, "嵯峨嵐山": 48,
    "保津峡": 47, "馬堀": 46, "亀岡": 45, "並河": 44, "千代川": 43, "八木": 42, "吉富": 41, "園部": 40,
    "大津京": 57, "唐崎": 58, "比叡山坂本": 60, "おごと温泉": 61, "堅田": 63, "小野": 64, "和邇": 65, "蓬莱": 67, "志賀": 68, "比良": 70, "近江舞子": 71, "北小松": 72, "近江高島": 74, "安曇川": 75, "新旭": 77, "近江今津": 78, "近江中庄": 79, "マキノ": 81, "永原": 82,
    "宮原操": 39, "吹田貨": 41
};
for (const k in BRANCH_IDX) STATION_MAP[k] = W(BRANCH_IDX[k]);
})();
// 注: 篠山口・奈良などの「線内に描画していない駅」は
//     意図的に STATION_MAP へ入れていない (進行方向の判定に使われるため)。
//     編成の配置・返却先を求めるときの読み替えは js/06-fleet.js の
//     fleetHomeOf() / fleetIndexOf() が受け持つ。

const STARTERS = {
    "姫路": STATION_MAP["姫路"], "西明石": STATION_MAP["西明石"], "甲子園口": STATION_MAP["甲子園口"],
    "尼崎": STATION_MAP["尼崎"], "大阪": STATION_MAP["大阪"], "高槻": STATION_MAP["高槻"],
    "向日町操": STATION_MAP["向日町操"], "京都": STATION_MAP["京都"], 
    "神戸": STATION_MAP["神戸"], "三ノ宮": STATION_MAP["三ノ宮"], 
    "網干": STATION_MAP["網干"], "播州赤穂": STATION_MAP["播州赤穂"], "上郡": STATION_MAP["上郡"], "近江今津": STATION_MAP["敦賀"], 
    "吹田貨": STATION_MAP["吹田"], "宮原操": STATION_MAP["新大阪"], "野洲": STATION_MAP["野洲"], 
    "米原": STATION_MAP["米原"], "敦賀": STATION_MAP["敦賀"] 
};

const TRACKS = [
    { id: "Up_Hoppo", label: "北方貨物上", dir: 1, type: "freight_line" }, { id: "Up_Out", label: "上り外", dir: 1 }, { id: "Up_In", label: "上り内", dir: 1 }, 
    { id: "Down_In", label: "下り内", dir: -1 }, { id: "Down_Out", label: "下り外", dir: -1 }, { id: "Down_Hoppo", label: "北方貨物下", dir: -1, type: "freight_line" },{ id: "Kosei_Up", label: "湖西線上り", dir: 1 }, { id: "Kosei_Down", label: "湖西線下り", dir: -1 },
    { id: "Fukuchi_Up", label: "福知山線上り", dir: 1 }, { id: "Fukuchi_Down", label: "福知山線下り", dir: -1 },
    { id: "Tozai_Up", label: "東西線上り", dir: 1 }, { id: "Tozai_Down", label: "東西線下り", dir: -1 },
    { id: "Ako_Up", label: "赤穂線上り", dir: 1 }, { id: "Ako_Down", label: "赤穂線下り", dir: -1 },
    { id: "Sagano_Up", label: "嵯峨野線上り", dir: 1 }, { id: "Sagano_Down", label: "嵯峨野線下り", dir: -1 },
    // 貨物ターミナルの着発線 (FREIGHT_TERMINALS)。旅客駅とは別の場所にある
    { id: "Frt_Himeji_Up", label: "姫路タ 上り着発線", dir: 1, type: "freight_terminal", terminal: "姫路タ" },
    { id: "Frt_Himeji_Down", label: "姫路タ 下り着発線", dir: -1, type: "freight_terminal", terminal: "姫路タ" },
    { id: "Frt_Kobe_Up", label: "神戸タ 上り着発線", dir: 1, type: "freight_terminal", terminal: "神戸タ" },
    { id: "Frt_Kobe_Down", label: "神戸タ 下り着発線", dir: -1, type: "freight_terminal", terminal: "神戸タ" },
    { id: "Frt_Suita_Up", label: "吹田タ 上り着発線", dir: 1, type: "freight_terminal", terminal: "吹田タ" },
    { id: "Frt_Suita_Down", label: "吹田タ 下り着発線", dir: -1, type: "freight_terminal", terminal: "吹田タ" },
    { id: "Frt_Kyoto_Up", label: "京都タ 上り着発線", dir: 1, type: "freight_terminal", terminal: "京都タ" },
    { id: "Frt_Kyoto_Down", label: "京都タ 下り着発線", dir: -1, type: "freight_terminal", terminal: "京都タ" },
    { id: "Frt_Kudara_Up", label: "百済タ 上り着発線", dir: 1, type: "freight_terminal", terminal: "百済タ" },
    { id: "Frt_Kudara_Down", label: "百済タ 下り着発線", dir: -1, type: "freight_terminal", terminal: "百済タ" },
    { id: "Frt_Ajikawa_Up", label: "安治川口タ 下り着発線", dir: 1, type: "freight_terminal", terminal: "安治川タ" },
    { id: "Frt_Ajikawa_Down", label: "安治川口タ 上り着発線", dir: -1, type: "freight_terminal", terminal: "安治川タ" },
    // 駅の引上線 (SIDINGS)。折り返す列車が待ちのあいだ入る
    { id: "Sid_Kobe", label: "神戸 引上線", dir: 0, type: "siding", siding: "神戸" },
    { id: "Sid_Matsuiyamate", label: "松井山手 引上線", dir: 0, type: "siding", siding: "松井山手" },
    // ★2026-10: 配線略図で足した引上線も本物の線路にする (以前は折り返しの判定と描画だけだった)
    { id: "Sid_Kyobashi", label: "京橋 引上線", dir: 0, type: "siding", siding: "京橋" },
    { id: "Sid_Suita", label: "吹田 京都方引上線", dir: 0, type: "siding", siding: "吹田" },
    { id: "Sid_Osaka", label: "大阪 西引上線", dir: 0, type: "siding", siding: "大阪" },
    { id: "Sid_Kyoto", label: "京都 山科方引上線", dir: 0, type: "siding", siding: "京都" },
    { id: "Sid_Amagasaki", label: "尼崎 西引上線", dir: 0, type: "siding", siding: "尼崎" }
];

/* ------------------------------------------------------------------ 駅の引上線

   ■ なぜ持つか
     神戸の網干方・松井山手の大住 (木津) 方には引上線がある。折り返す列車は
     ホームで降車を済ませると引上線に入り、発車の少し前にホームへ戻って客扱いをする。
     以前は引上線を持っておらず、折り返しはホームでそのまま行っていたので、
     「いま引上線にどの列車がいるか」を出せなかった (利用者の指摘)。
   ■ 配線 (配線略図を拡大して読んだもの)
     神戸     (704) … 網干 (兵庫) 方、電車線の上下のあいだに引上線1線。電車線から出入りする
     松井山手 (727) … 大住 (木津) 方、上の線が駅の先で行き止まりになる引上線1線
     pos     … 引上線のブロック番号 (駅の外側の閉塞の位置)
     side    … Super-TID でどちら側に描くか ("L" 米原方 / "R" 姫路方)
     from    … 引上線へ入れる番線の線路 (折り返しの待ちに入ったときの線路)
     lanes   … 引上線の本数 */
const SIDINGS = {
    "神戸":     { id: "Kobe", name: "引上線 (網干方)", pos: STATION_MAP["神戸"] * UNITS_PER_STATION - 1, side: "R",
                  from: ["Up_In", "Down_In"], lanes: 1, ref: "(704)" },
    "松井山手": { id: "Matsuiyamate", name: "引上線 (大住方)", pos: STATION_MAP["松井山手"] * UNITS_PER_STATION + 1, side: "L",
                  from: ["Tozai_Up", "Tozai_Down"], lanes: 1, ref: "(727)" },
    /* ★2026-10: 配線略図 (高画質・PDF) で足した引上線。折り返す列車は必ずいったん引上線に入ってから向きを変える (mustUse)。
         引上線がふさがっているときだけホームで折り返す。夜間留置の編成も、空いていれば引上線で夜を明かす。
         labels … 引上線へ入れる番線 (STATION_ROUTES の drawUp と同じ) / rows … 線路図で引上線をはさむ線路
         drawUp … 同じ引上線を表す STATION_ROUTES の drawUp の名前 (線路図ではこちらを描くので、二重に描かない) */
    "京橋":     { id: "Kyobashi", name: "引上線 (大阪城北詰方)", pos: STATION_MAP["京橋"] * UNITS_PER_STATION - 1, side: "R",
                  from: ["Tozai_Up", "Tozai_Down"], lanes: 1, mustUse: true, rows: ["Tozai_Up", "Tozai_Down"],
                  drawUp: "京橋 引上線", ref: "touzaikatamachikougashitu" },
    "吹田":     { id: "Suita", name: "京都方引上線", pos: STATION_MAP["吹田"] * UNITS_PER_STATION + 1, side: "L",
                  from: ["Down_In", "Up_In"], labels: ["2", "3"], lanes: 1, mustUse: true, rows: ["Down_In", "Up_In"],
                  drawUp: "吹田 京都方引上線", ref: "配線略図 PDF" },
    "大阪":     { id: "Osaka", name: "西引上線", pos: STATION_MAP["大阪"] * UNITS_PER_STATION - 1, side: "R",
                  from: ["Down_In", "Up_In"], labels: ["6", "7"], lanes: 1, mustUse: true, rows: ["Down_In", "Up_In"],
                  drawUp: "西引上線", ref: "大阪高画質.png" },
    "京都":     { id: "Kyoto", name: "山科方引上線", pos: STATION_MAP["京都"] * UNITS_PER_STATION + 1, side: "L",
                  from: ["Up_Out", "Up_In", "Down_In", "Down_Out"], labels: ["2", "3", "4", "5"], lanes: 1, mustUse: true,
                  rows: ["Down_In", "Up_In"], drawUp: "京都 山科方引上線", ref: "(754)" },
    "尼崎":     { id: "Amagasaki", name: "西引上線", pos: STATION_MAP["尼崎"] * UNITS_PER_STATION - 1, side: "R",
                  from: ["Down_In", "Up_In"], labels: ["4", "5"], lanes: 1, mustUse: true, rows: ["Down_In", "Up_In"],
                  drawUp: "西引上線", ref: "(758)" }
};
function isSidingTrack(trackId) { return /^Sid_/.test(trackId || ""); }
function sidingOfTrack(trackId) {
    const trk = TRACKS.find(t => t.id === trackId);
    return trk && trk.siding ? trk.siding : null;
}
function sidingTrackId(stName) { return SIDINGS[stName] ? "Sid_" + SIDINGS[stName].id : null; }
/**
 * 駅 stName で、線路 trackId の列車が使う引上線の SIDINGS のキー (無ければ null)。
 * ★2026-12: 本線と同じ名前の駅にある新線の引上線 (大阪・京橋・天王寺の環状線ホームの引上線) は、
 *   キーを「大阪 環状線」のように別の名前にして、駅名を定義の station に持つ (番線の表の「京都 嵯峨野線」と同じやり方)。
 *   trackId を渡すと、その線路から入れる引上線 (from に trackId がある) だけを返す。
 */
function sidingKeyOf(stName, trackId) {
    if (!stName || typeof SIDINGS === "undefined") return null;
    const fits = (sd) => !trackId || sd.from.indexOf(trackId) >= 0;
    if (SIDINGS[stName] && fits(SIDINGS[stName])) return stName;
    for (const k in SIDINGS) if (SIDINGS[k].station === stName && fits(SIDINGS[k])) return k;
    return null;
}
/** 引上線のキーから、それがある駅の名前 */
function sidingStationOf(key) { return (SIDINGS[key] && SIDINGS[key].station) || key; }

/* ------------------------------------------------------------------ 単線区間

   赤穂線 (相生〜播州赤穂) と学研都市線の松井山手〜木津は単線。
   線路データは上下2本の線路 (Ako_Up/Ako_Down・Tozai_Up/Tozai_Down) のままだが、
   区間の中のブロックは上下でレーンを共有する (js/05-track-manager.js)。
   区間に入れるのは1本だけ (一閉塞一列車。js/13-train-hold.js の singleTrackBlocked)。
   区間の両端は交換のできる駅 (上下の線が分かれている駅・3線以上ある駅)。

     lo / hi   … 区間の両端の駅
     hiInside  … hi の駅も区間に含める (1線しかない終点の木津)
   交換駅 (配線略図 スクリーンショット(723)/(726)〜(728).png)
     赤穂線     … 相生・播州赤穂 (西相生・坂越は1線)
     学研都市線 … 松井山手 (ここから放出方は複線)・大住・京田辺・JR三山木・祝園
                  (同志社前・下狛・西木津・木津は1線) */
const SINGLE_TRACK_UNITS = [
    { id: "赤穂線 相生〜播州赤穂",       up: "Ako_Up",   down: "Ako_Down",   lo: "播州赤穂", hi: "相生" },
    { id: "学研都市線 松井山手〜大住",   up: "Tozai_Up", down: "Tozai_Down", lo: "松井山手", hi: "大住" },
    { id: "学研都市線 大住〜京田辺",     up: "Tozai_Up", down: "Tozai_Down", lo: "大住",     hi: "京田辺" },
    { id: "学研都市線 京田辺〜JR三山木", up: "Tozai_Up", down: "Tozai_Down", lo: "京田辺",   hi: "JR三山木" },
    { id: "学研都市線 JR三山木〜祝園",   up: "Tozai_Up", down: "Tozai_Down", lo: "JR三山木", hi: "祝園" },
    { id: "学研都市線 祝園〜木津",       up: "Tozai_Up", down: "Tozai_Down", lo: "祝園",     hi: "木津", hiInside: true }
];

/** 単線区間のブロック番号の範囲 [from, to] (両端を含む) */
function singleUnitBlockRange(u) {
    const lo = STATION_MAP[u.lo], hi = STATION_MAP[u.hi];
    const a = Math.min(lo, hi) * UNITS_PER_STATION, b = Math.max(lo, hi) * UNITS_PER_STATION;
    return [a + 1, u.hiInside ? b : b - 1];
}

/** そのブロックが属する単線区間 (無ければ null) */
function singleUnitAt(trackId, blockIndex) {
    for (const u of SINGLE_TRACK_UNITS) {
        if (trackId !== u.up && trackId !== u.down) continue;
        const r = singleUnitBlockRange(u);
        if (blockIndex >= r[0] && blockIndex <= r[1]) return u;
    }
    return null;
}
const TOTAL_WIDTH = (STATIONS.length * UNITS_PER_STATION * BLOCK_WIDTH) + 200;
const CANVAS_HEIGHT = 1540 + (NEW_LINES_ON ? 2230 : 0);   // 嵯峨野線の2段ぶん (240) 広げた。新しい線区の段 (js/05-track-manager.js の NEW_ROWS) のぶんも
const INTERVALS = { "普通": 650, "快速": 1250, "新快速": 1100, "特急": 5400, "貨物": 1600, "回送": 7200 };
/* ★回送は新快速と同じ格 (利用者の指摘 ⑤)。以前は 7 で何よりも先に通していたが、
     逆に新快速と同格にしておかないと「新快速が来るから回送が待避する」「回送が来るから新快速が待つ」の
     どちらかが起きる。同格どうしは譲り合わない (先に出られる方が出る)。 */
/* 「留置」は駅で夜を明かしている編成 (js/27-operations.js の駅泊)。動かないので誰にも譲らせない。 */
const PRIORITY = { "回送":5, "貨物":6, "特急":5, "臨時":4, "新快速":5, "快速":3, "普通":2, "留置":0 };

/**
 * お客様が乗っている列車か。貨物・回送・留置と、事業用列車 (工臨・単機・試運転・訓練) は乗っていない。
 * 急病人・車内トラブル・戸挟みなど旅客の事象は、乗っている列車にしか起こさない (利用者の指摘 2026-10)。
 */
function trainCarriesPassengers(t) {
    if (!t) return false;
    if (t.workPermit || t.workTrain || t.workRun || t.overnightStable) return false;
    return ["貨物", "回送", "留置"].indexOf(t.type) < 0;
}

/**
 * ブロックが表している駅の名前を返す。
 *
 * ★重要: 湖西線・JR宝塚線・JR東西線・北方貨物線のブロックは、
 *   本線と同じインデックス空間を共有している。そのため
 *   stationIdx から STATIONS[] を引くと本線の駅名になってしまう。
 *   分岐線の駅名は hoppoStationName に入っているので、必ずそちらを先に見る。
 *   (以前は逆の順で見ていたため、湖西線の列車が「能登川にいる」ことになり、
 *    そこから本線の行先が割り当てられて経路が破綻していた)
 */
function blockStationName(blk) {
    if (!blk) return "";
    if (blk.hoppoStationName) return blk.hoppoStationName;
    if (blk.stationIdx >= 0 && STATIONS[blk.stationIdx]) return STATIONS[blk.stationIdx].name;
    return "";
}

/** そのブロックが実在の停車できる駅か (湖西線通過などのダミーを除く) */
function isRealStationBlock(blk) {
    if (!blk || blk.x === -1000) return false;
    if (!blk.isStation && !blk.hoppoStationName) return false;
    const n = blockStationName(blk);
    return !!n && n.indexOf("通過") < 0;
}

/* 分岐線の駅を「本線のインデックス → 駅名」で持つ表。
   線路図の描画と当たり判定の両方で使う。
   (以前は js/17-renderer.js の中に同じ表が2つあった) */
const KOSEI_STATIONS_MAP = _shiftKeys({
    57: "大津京", 58: "唐崎", 60: "比叡山坂本", 61: "おごと温泉", 63: "堅田", 64: "小野",
    65: "和邇", 67: "蓬莱", 68: "志賀", 70: "比良", 71: "近江舞子", 72: "北小松",
    74: "近江高島", 75: "安曇川", 77: "新旭", 78: "近江今津", 79: "近江中庄", 81: "マキノ", 82: "永原"
});
const FUKUCHI_STATIONS_MAP = _shiftKeys({
    23: "新三田", 24: "三田", 25: "道場", 26: "武田尾",
    27: "西宮名塩", 28: "生瀬", 29: "宝塚", 30: "中山寺",
    31: "川西池田", 32: "北伊丹", 33: "伊丹", 34: "猪名寺", 35: "塚口"
});
const TOZAI_STATIONS_MAP = _shiftKeys({
    37: "加島", 38: "御幣島", 39: "海老江", 40: "新福島", 41: "北新地",
    42: "大阪天満宮", 43: "大阪城北詰", 44: "京橋", 45: "鴫野", 46: "放出",
    // 学研都市線 (片町線) 放出〜木津
    47: "徳庵", 48: "鴻池新田", 49: "住道", 50: "野崎", 51: "四条畷", 52: "忍ケ丘", 53: "寝屋川公園",
    54: "星田", 55: "河内磐船", 56: "津田", 57: "藤阪", 58: "長尾", 59: "松井山手", 60: "大住",
    61: "京田辺", 62: "同志社前", 63: "JR三山木", 64: "下狛", 65: "祝園", 66: "西木津", 67: "木津"
});
/* 赤穂線 (相生〜播州赤穂)。相生[3] は本線と共用の駅。 */
const AKO_STATIONS_MAP = _shiftKeys({ "-9": "播州赤穂", "-8": "坂越", "-7": "西相生" });
/* 赤穂線ブロックの範囲 (播州赤穂 〜 相生) */
const AKO_WEST_IDX = W(-9), AKO_JUNCTION_IDX = W(-6);
/* 嵯峨野線 (京都〜園部)。京都[55] は本線と同じ駅だが、嵯峨野線の線路は頭端式の 31〜33番に着く
   (本線の番線とは別のレーン。番線の札は platKey() で「京都 嵯峨野線」に読み替える)。 */
const SAGANO_STATIONS_MAP = _shiftKeys({
    54: "梅小路京都西", 53: "丹波口", 52: "二条", 51: "円町", 50: "花園", 49: "太秦", 48: "嵯峨嵐山",
    47: "保津峡", 46: "馬堀", 45: "亀岡", 44: "並河", 43: "千代川", 42: "八木", 41: "吉富", 40: "園部"
});
/* 嵯峨野線ブロックの範囲 (園部 〜 京都) */
const SAGANO_WEST_IDX = W(40), SAGANO_JUNCTION_IDX = W(55);
/* 京都駅の嵯峨野線ホームの札 (STATION_PLATFORM_RULES のキー) */
const SAGANO_KYOTO_KEY = "京都 嵯峨野線";
function isSaganoTrack(trackId) { return /^Sagano_/.test(trackId || ""); }
/** 番線の表を引くときの駅の名前。京都の嵯峨野線の線路は「京都 嵯峨野線」(31〜33番) を見る */
function platKey(stName, trackId) {
    if (stName === "京都" && isSaganoTrack(trackId)) return SAGANO_KYOTO_KEY;
    /* 新しい線区で、本線と同じ名前の別のホーム (奈良線の京都・おおさか東線の大阪 (うめきた) など)。
       BRANCH_LINES はこの関数より後で作るので、呼ばれた時点で引く */
    if (typeof branchLineOfTrack === "function") {
        const L = branchLineOfTrack(trackId);
        // 1つの駅にした乗り換え駅 (MERGED_STATIONS)。本線と同じ名前の駅 (大阪・新大阪・草津) は新線の線路の番線の表
        const mt = L && mergedTableOf(stName, L.key);
        if (mt) return mt;
        if (L && L.platKeys && L.platKeys[stName]) return L.platKeys[stName];
    }
    return stName;
}

/* ------------------------------------------------------------------ 新しく足す線区の駅 (2026-12)

   阪和線・大和路線・奈良線・大阪環状線・桜島線・おおさか東線・草津線。
   どれも本線と同じインデックスの目盛りに置く (1駅 = 1インデックス)。
   乗り換え駅は同じインデックスに置き、尼崎・相生と同じく「1つの駅」にする (MERGED_STATIONS)。
     天王寺[59] … 環状線・大和路線・阪和線     久宝寺[63] … 大和路線・おおさか東線
     新今宮[58]・今宮[57] … 環状線・大和路線  西九条[53] … 環状線・桜島線・梅田貨物線
     鴫野[54]・放出[55] … 学研都市線・おおさか東線   木津[76] … 学研都市線・大和路線・奈良線
     京橋[53] … JR東西線/学研都市線・環状線   日根野[84] … 阪和線・関西空港線   鳳[72] … 阪和線・羽衣線
     大阪[47] … 本線・環状線・梅田貨物線 (うめきた)   新大阪[48] … 本線・おおさか東線・梅田貨物線   草津[71] … 本線・草津線
   ★大阪環状線は長円に折りたたむ。左の端は福島[46]、右の端は寺田町[60] (利用者の案 2026-12)。
     大阪[47] は京橋方の段 (loop_e)、天王寺[59] は西九条方の段 (loop_w) の途中の駅になる。
   ★別の駅のままにするのは奈良線の京都[94] だけ (本線の京都[64] とはつながない。利用者と決めた)。
   ★STATION_MAP には、まだ入っていない駅名だけを入れる (京都は本線のまま)。
     奈良線の京都を引くときは lineStationIdx(線区, 駅名) を使う。 */
const LOOP_E_STATIONS_MAP = { 46: "福島", 47: "大阪", 49: "天満", 51: "桜ノ宮", 53: "京橋", 54: "大阪城公園",
    55: "森ノ宮", 56: "玉造", 57: "鶴橋", 58: "桃谷", 60: "寺田町" };
const LOOP_W_STATIONS_MAP = { 46: "福島", 51: "野田", 53: "西九条", 54: "弁天町", 55: "大正",
    56: "芦原橋", 57: "今宮", 58: "新今宮", 59: "天王寺" };
const YAMATOJI_STATIONS_MAP = { 56: "JR難波", 57: "今宮", 58: "新今宮", 59: "天王寺", 60: "東部市場前", 61: "平野",
    62: "加美", 63: "久宝寺", 64: "八尾", 65: "志紀", 66: "柏原", 67: "高井田", 68: "河内堅上", 69: "三郷",
    70: "王寺", 71: "法隆寺", 72: "大和小泉", 73: "郡山", 74: "奈良", 75: "平城山", 76: "木津" };
const NARA_STATIONS_MAP = { 76: "木津", 77: "上狛", 78: "棚倉", 79: "玉水", 80: "山城多賀", 81: "山城青谷",
    82: "長池", 83: "城陽", 84: "新田", 85: "JR小倉", 86: "宇治", 87: "黄檗", 88: "木幡", 89: "六地蔵",
    90: "桃山", 91: "JR藤森", 92: "稲荷", 93: "東福寺", 94: "京都" };
const HANWA_STATIONS_MAP = { 59: "天王寺", 60: "美章園", 61: "南田辺", 62: "鶴ケ丘", 63: "長居", 64: "我孫子町",
    65: "杉本町", 66: "浅香", 67: "堺市", 68: "三国ケ丘", 69: "百舌鳥", 70: "上野芝", 71: "津久野", 72: "鳳",
    73: "富木", 74: "北信太", 75: "信太山", 76: "和泉府中", 77: "久米田", 78: "下松", 79: "東岸和田",
    80: "東貝塚", 81: "和泉橋本", 82: "東佐野", 83: "熊取", 84: "日根野", 85: "長滝", 86: "新家",
    87: "和泉砂川", 88: "和泉鳥取", 89: "山中渓", 90: "紀伊", 91: "六十谷", 92: "紀伊中ノ島", 93: "和歌山" };
const KANKU_STATIONS_MAP = { 84: "日根野", 85: "りんくうタウン", 86: "関西空港" };
const HAGOROMO_STATIONS_MAP = { 72: "鳳", 73: "東羽衣" };
/* おおさか東線は新大阪[48] から久宝寺[63]。大阪 (うめきた地下ホーム 21〜24番) へは、新大阪から梅田貨物線 (UmedaN) で入る */
// JR野江は東西線の京橋[53] の真下に置く (JR野江〜城北公園通を長く。利用者の指摘 2026-12)
const HIGASHI_STATIONS_MAP = { 48: "新大阪", 49: "南吹田", 50: "JR淡路", 51: "城北公園通", 53: "JR野江",
    54: "鴫野", 55: "放出", 56: "高井田中央", 57: "JR河内永和", 58: "JR俊徳道", 59: "JR長瀬",
    60: "衣摺加美北", 62: "新加美", 63: "久宝寺" };
/* 梅田貨物線 (新大阪〜大阪 (うめきた)〜西九条)。環状線・本線の大阪のホームとは別の線路。
   インデックスでは 新大阪[48] → 大阪[47] が左向き、大阪[47] → 西九条[53] が右向きになるので、2本に分けて
   大阪 (うめきた) で向きの変わる乗り移り (LINE_TURNS) でつなぐ。
     umeda_n (UmedaN) … 大阪(うめきた)47・新大阪48   umeda_s (UmedaS) … 大阪(うめきた)47 〜 西九条53 (途中に駅は無い) */
const UMEDA_N_STATIONS_MAP = { 47: "大阪", 48: "新大阪" };
const UMEDA_S_STATIONS_MAP = { 47: "大阪", 53: "西九条" };
const SAKURAJIMA_STATIONS_MAP = { 53: "西九条", 54: "安治川口", 55: "ユニバーサルシティ", 56: "桜島" };
const KUSATSU_STATIONS_MAP = { 71: "草津", 72: "手原", 73: "石部", 74: "甲西", 75: "三雲", 76: "貴生川",
    77: "甲南", 78: "寺庄", 79: "甲賀", 80: "油日", 81: "柘植" };

/* ------------------------------------------------------------------ 分岐線の登録表

   ■ なぜ持つか
     分岐線 (湖西線・JR宝塚線 …) を1本足すたびに、線路の範囲・駅名・
     線路IDの読み替え (Kosei_Up ⇔ Kosei_Down) などを 25 ほどのファイルに
     書き足していた (嵯峨野線のときで 27 ファイル)。書き漏れると、その線区の列車が
     本線の列車として扱われ、内側線へ移されたり本線の駅名で経路を引かれたりする。
     線区ごとの値をここ1か所に集め、各ファイルはこの表を引く。
   ■ 項目
     key      … 線区の短い名前 (stationBranchLine・routeLineOf と同じ "kosei" など)
     prefix   … 線路IDの頭。<prefix>_Up は画面の右へ進む (dir 1)、<prefix>_Down は左へ (dir -1)。
                 実際の上り・下りとは限らない (upName / downName に書く)
     name     … 線名 (画面・記録に出す)
     lo, hi   … 線路のあるインデックスの範囲 (両端を含む)
     stations … インデックス → 駅名
     ends     … 本線と共用の駅で、その線区の線路に別のブロックを持つ駅 { idx: { name, lanes } }。
                 レーン数は番線の定義からではなく、ここに書いた数にする
     pass     … 駅の無いインデックスのブロックの名前 (「湖西線通過」)
     upName / downName … <prefix>_Up / _Down の実際の呼び方
     row      … 新しい線区の段 (js/05-track-manager.js の initLayout)。同じ row の線区は
                 横位置が重ならないので同じ高さに描く
     isNew    … 2026-12 に足した線区。番線の書き起こし・列車の運転はまだ無い (README の「新線の配置と残り作業」)
     tidGroup … Super-TID の線区のまとまり (js/40-tid-theme.js の TID_ROWS の group) */
const BRANCH_LINES = [
    { key: "kosei",   prefix: "Kosei",   name: "湖西線",   lo: W(56), hi: W(83), stations: KOSEI_STATIONS_MAP,
      ends: { [W(56)]: { name: "山科", lanes: 1 }, [W(83)]: { name: "近江塩津", lanes: 1 } }, pass: "湖西線通過",
      upName: "上り", downName: "下り", tidGroup: "湖西線" },
    { key: "fukuchi", prefix: "Fukuchi", name: "JR宝塚線", lo: W(23), hi: W(36), stations: FUKUCHI_STATIONS_MAP,
      ends: { [W(36)]: { name: "尼崎", lanes: 1 } }, pass: "福知山線通過",
      upName: "上り", downName: "下り", tidGroup: "JR宝塚線" },
    { key: "tozai",   prefix: "Tozai",   name: "JR東西線", lo: W(36), hi: TOZAI_EAST_IDX, stations: TOZAI_STATIONS_MAP,
      ends: { [W(36)]: { name: "尼崎", lanes: 1 } }, pass: "東西線通過",
      upName: "上り", downName: "下り", tidGroup: "JR東西線" },
    { key: "ako",     prefix: "Ako",     name: "赤穂線",   lo: AKO_WEST_IDX, hi: AKO_JUNCTION_IDX, stations: AKO_STATIONS_MAP,
      ends: { [AKO_JUNCTION_IDX]: { name: "相生", lanes: 1 } }, pass: "赤穂線通過",
      upName: "上り", downName: "下り", tidGroup: "赤穂線" },
    /* 京都は頭端式の 30〜33番 (本線の番線とは別のレーン。shareStationLanes で上下共有にする) */
    { key: "sagano",  prefix: "Sagano",  name: "嵯峨野線", lo: SAGANO_WEST_IDX, hi: SAGANO_JUNCTION_IDX, stations: SAGANO_STATIONS_MAP,
      ends: { [SAGANO_JUNCTION_IDX]: { name: "京都", lanes: 4 } }, pass: "嵯峨野線通過",
      upName: "上り", downName: "下り", tidGroup: "嵯峨野線" },

    /* ---- 2026-12 に足した線区。並びは段 (row) の上からの順 (Super-TID の段の並びもこの順になる)。
       段 (利用者が選んだ並び 2026-12。js/05-track-manager.js の NEW_ROWS):
         higashi  … おおさか東線 + 梅田貨物線 (新大阪〜うめきた)   (うめきた─新大阪─鴫野・放出─久宝寺 が一直線)
         yamatoji … 大和路線 + 奈良線                            (JR難波─天王寺─久宝寺─奈良─木津─京都)
         sakura   … 梅田貨物線 (うめきた〜西九条) + 桜島線        (うめきた─西九条─桜島 が一直線)
         loopW    … 環状線 西九条方 + 阪和線                      (福島─西九条─新今宮─天王寺─阪和線 が一直線。環状線のこの半分は天王寺で終わる)
         loopE    … 環状線 京橋方 + 羽衣線 + 関西空港線           (福島─大阪─京橋─鶴橋─寺田町。右の空きに 鳳─東羽衣・日根野─関西空港)
       環状線は loopW と loopE を上下に並べ、福島どうし・天王寺 (loopW の右の端) と寺田町 (loopE の右の端) を白い半円でつなぐ。
       乗り換え駅は1つの駅 (MERGED_STATIONS)。 */
    /* おおさか東線の上り・下りは要確認 (仮に新大阪→久宝寺を下りとしている)。鴫野は線路別、放出は方向別 (docs/research/osaka-higashi.md) */
    { key: "higashi", prefix: "Higashi", name: "おおさか東線", lo: 48, hi: 63, stations: HIGASHI_STATIONS_MAP, ends: {},
      pass: "おおさか東線通過", upName: "下り", downName: "上り", row: "higashi", isNew: true, tidGroup: "おおさか東線・梅田貨物線" },
    /* 梅田貨物線。新大阪方 (UmedaN: _Up が新大阪へ = 上り。おおさか東線と同じ段) と西九条方 (UmedaS: _Up が西九条へ = 下り。桜島線と同じ段)。
       うめきた (大阪 21〜24番) は大阪駅の1つの枠の中に描く */
    { key: "umeda_n", prefix: "UmedaN",  name: "梅田貨物線", lo: 47, hi: 48, stations: UMEDA_N_STATIONS_MAP, ends: {},
      pass: "梅田貨物線通過", upName: "上り", downName: "下り", row: "higashi", isNew: true, tidGroup: "おおさか東線・梅田貨物線" },
    /* 関西本線は加茂 (名古屋方) が起点なので、木津へ向かう _Up (右) が上り。
       奈良線は同じ段で木津[76] から右へ続く (木津で一本の線路。奈良→木津→京都) */
    { key: "yamatoji", prefix: "Yamatoji", name: "大和路線", lo: 56, hi: 76, stations: YAMATOJI_STATIONS_MAP, ends: {},
      pass: "大和路線通過", upName: "上り", downName: "下り", row: "yamatoji", isNew: true, tidGroup: "大和路線・奈良線" },
    /* 奈良線は京都が起点なので、京都[94] へ向かう _Up (右) が上り */
    { key: "nara",    prefix: "Nara",    name: "奈良線",   lo: 76, hi: 94, stations: NARA_STATIONS_MAP, ends: {},
      pass: "奈良線通過", upName: "上り", downName: "下り", row: "yamatoji", isNew: true, tidGroup: "大和路線・奈良線",
      platKeys: { "京都": "京都 奈良線" } },
    { key: "umeda_s", prefix: "UmedaS",  name: "梅田貨物線", lo: 47, hi: 53, stations: UMEDA_S_STATIONS_MAP, ends: {},
      pass: "梅田貨物線通過", upName: "下り", downName: "上り", row: "sakura", isNew: true, tidGroup: "梅田貨物線・桜島線" },
    { key: "sakurajima", prefix: "Sakurajima", name: "桜島線 (JRゆめ咲線)", lo: 53, hi: 56, stations: SAKURAJIMA_STATIONS_MAP, ends: {},
      pass: "桜島線通過", upName: "下り", downName: "上り", row: "sakura", isNew: true, tidGroup: "梅田貨物線・桜島線" },
    /* 大阪環状線は輪なので、2つの半分に折りたたむ。
         西九条方 (loop_w) … 福島[46]〜天王寺[59]。天王寺で終わり、同じ段の右に阪和線が続く
         京橋方 (loop_e)   … 福島[46]〜寺田町[60]
       福島で向きを変えてもう半分へ移る (LINE_TURNS)。天王寺 (loop_w の端) と寺田町 (loop_e の端) のあいだ (実物の 1.0km) は
       半円の上を走る乗り移り (LINE_TURNS の toAt)。
       外回り (時計回り: 大阪→京橋→天王寺→西九条→大阪) は 京橋方の _Up → 西九条方の _Down、内回り は 西九条方の _Up → 京橋方の _Down。 */
    { key: "loop_w",  prefix: "LoopW",   name: "大阪環状線", lo: 46, hi: 59, stations: LOOP_W_STATIONS_MAP, ends: {},
      pass: "環状線通過", upName: "内回り", downName: "外回り", row: "loopW", isNew: true, tidGroup: "大阪環状線 (西九条方)・阪和線" },
    { key: "hanwa",   prefix: "Hanwa",   name: "阪和線",   lo: 59, hi: 93, stations: HANWA_STATIONS_MAP, ends: {},
      pass: "阪和線通過", upName: "下り", downName: "上り", row: "loopW", isNew: true, tidGroup: "大阪環状線 (西九条方)・阪和線" },
    { key: "loop_e",  prefix: "LoopE",   name: "大阪環状線", lo: 46, hi: 60, stations: LOOP_E_STATIONS_MAP, ends: {},
      pass: "環状線通過", upName: "外回り", downName: "内回り", row: "loopE", isNew: true, tidGroup: "大阪環状線 (京橋方)・羽衣線・関西空港線" },
    { key: "hagoromo", prefix: "Hagoromo", name: "羽衣線", lo: 72, hi: 73, stations: HAGOROMO_STATIONS_MAP, ends: {},
      pass: "羽衣線通過", upName: "下り", downName: "上り", row: "loopE", isNew: true, tidGroup: "大阪環状線 (京橋方)・羽衣線・関西空港線" },
    { key: "kanku",   prefix: "Kanku",   name: "関西空港線", lo: 84, hi: 86, stations: KANKU_STATIONS_MAP, ends: {},
      pass: "関西空港線通過", upName: "下り", downName: "上り", row: "loopE", isNew: true, tidGroup: "大阪環状線 (京橋方)・羽衣線・関西空港線" },
    /* 草津線は柘植が起点なので、柘植[81] へ向かう _Up (右) が上り。段は嵯峨野線と共有 (嵯峨野線は 49〜64) */
    { key: "kusatsu", prefix: "Kusatsu", name: "草津線",   lo: 71, hi: 81, stations: KUSATSU_STATIONS_MAP,
      ends: { 71: { name: "草津", lanes: 2 } }, pass: "草津線通過",
      upName: "上り", downName: "下り", row: "sagano", isNew: true, tidGroup: "嵯峨野線",
      platKeys: {} }   // 草津線のホームは本線の草津の 1・2番 (MERGED_STATIONS の「草津」の mainKey)
].filter(L => NEW_LINES_ON || !L.isNew);
const BRANCH_LINE_BY_KEY = {}, BRANCH_LINE_BY_PREFIX = {};
BRANCH_LINES.forEach(L => { BRANCH_LINE_BY_KEY[L.key] = L; BRANCH_LINE_BY_PREFIX[L.prefix] = L; });
/* 線路IDの頭を見分ける正規表現 (/^(Kosei|Fukuchi|…)_/ を各所に書かない) */
const BRANCH_TRACK_RE = new RegExp("^(" + BRANCH_LINES.map(L => L.prefix).join("|") + ")_(Up|Down)$");

/** 分岐線の線路IDなら、その線区の登録 (BRANCH_LINES の要素)。本線・北方貨物線・引上線などは null */
function branchLineOfTrack(trackId) {
    const m = BRANCH_TRACK_RE.exec(trackId || "");
    return m ? BRANCH_LINE_BY_PREFIX[m[1]] : null;
}
/** 分岐線の線路か (本線・北方貨物線・貨物ターミナル・引上線は false) */
function isBranchTrack(trackId) { return BRANCH_TRACK_RE.test(trackId || ""); }
/** 線路の線区の短い名前 ("kosei" など)。本線などは null */
function lineOfTrack(trackId) { const L = branchLineOfTrack(trackId); return L ? L.key : null; }
/**
 * 同じ線区の、向き dir の線路ID。分岐線でなければ null。
 * lineOrTrack には線区の短い名前 ("tozai")・線路IDの頭 ("Tozai")・線路ID ("Tozai_Down") のどれでもよい。
 */
function lineTrackId(lineOrTrack, dir) {
    const L = BRANCH_LINE_BY_KEY[lineOrTrack] || BRANCH_LINE_BY_PREFIX[lineOrTrack] || branchLineOfTrack(lineOrTrack);
    return L ? L.prefix + (dir === 1 ? "_Up" : "_Down") : null;
}
/** 新しい線区 (isNew) の線路が、その線区の駅ではない駅 (本線・別の線区の駅) を通るか */
function newLineForeignStation(stName, trackId) {
    const L = branchLineOfTrack(trackId);
    // 1つの駅にした乗り換え駅 (MERGED_STATIONS) は、その駅の番線の表を使う
    if (L && mergedTableOf(stName, L.key)) return false;
    // 線区の行の platKeys に書いた番線の表 (奈良線の京都) があれば、その表を使う
    if (L && L.isNew && L.platKeys && L.platKeys[stName] && STATION_PLATFORM_RULES[L.platKeys[stName]]) return false;
    return !!(L && L.isNew && stationBranchLine(stName) !== L.key);
}
/** 分岐線の線路の向き (_Up は 1、_Down は -1) */
function trackDirOfBranch(trackId) { return /_Up$/.test(trackId) ? 1 : -1; }
/** その線区の、その駅のインデックス (STATION_MAP と違い、京橋・京都のような同じ名前の駅も線区ごとに引ける) */
function lineStationIdx(key, name) {
    const L = BRANCH_LINE_BY_KEY[key];
    if (!L) return undefined;
    for (const k in L.stations) if (L.stations[k] === name) return Number(k);
    for (const k in L.ends) if (L.ends[k].name === name) return Number(k);
    return undefined;
}
// 新しい線区の駅を STATION_MAP に入れる (すでにある駅名はそのまま。上の説明を参照)
BRANCH_LINES.forEach(L => {
    if (!L.isNew) return;
    for (const k in L.stations) if (STATION_MAP[L.stations[k]] === undefined) STATION_MAP[L.stations[k]] = Number(k);
});
// 羽衣線 (鳳〜東羽衣) は単線
if (BRANCH_LINE_BY_KEY.hagoromo) {
    SINGLE_TRACK_UNITS.push({ id: "羽衣線 鳳〜東羽衣", up: "Hagoromo_Up", down: "Hagoromo_Down", lo: "鳳", hi: "東羽衣", hiInside: true });
}
// 草津線 (草津〜柘植) は全線単線。交換駅のあいだを1区間にする (甲西・寺庄・油日は区間の中の1線の駅)
if (BRANCH_LINE_BY_KEY.kusatsu) {
    [["草津", "手原"], ["手原", "石部"], ["石部", "三雲"], ["三雲", "貴生川"], ["貴生川", "甲南"], ["甲南", "甲賀"], ["甲賀", "柘植"]]
        .forEach(([a, b]) => SINGLE_TRACK_UNITS.push({ id: "草津線 " + a + "〜" + b, up: "Kusatsu_Up", down: "Kusatsu_Down", lo: a, hi: b }));
}
// 新しい線区の線路 (TRACKS)。_Up が右 (dir 1)
BRANCH_LINES.forEach(L => {
    if (!L.isNew) return;
    TRACKS.push({ id: L.prefix + "_Up", label: L.name + " " + L.upName, dir: 1, line: L.key });
    TRACKS.push({ id: L.prefix + "_Down", label: L.name + " " + L.downName, dir: -1, line: L.key });
});

/* 線区と線区のあいだの直通 (尼崎の JR宝塚線・東西線のような分岐)。新しい線区のぶんだけ。
   at の駅へ from の線路で入る列車 (またはそこを from の線路で発車する列車) のうち、
   dests に行先が入っている列車を to の線路へ移す (js/12-train-move.js の lineJunctionTrack)。
   dests は駅名の配列。線路図の外の行先 (紀伊田辺・加茂など) は各線区の担当が足す。 */
const _stationsOf = (...maps) => {
    const out = [];
    maps.forEach(m => { for (const k in m) if (out.indexOf(m[k]) < 0) out.push(m[k]); });
    return out;
};
const _minus = (arr, ...names) => arr.filter(n => names.indexOf(n) < 0);
const LOOP_PLACES = _stationsOf(LOOP_E_STATIONS_MAP, LOOP_W_STATIONS_MAP);
const HANWA_PLACES = _minus(_stationsOf(HANWA_STATIONS_MAP, KANKU_STATIONS_MAP, HAGOROMO_STATIONS_MAP), "天王寺");
const YAMATOJI_EAST_PLACES = _minus(_stationsOf(YAMATOJI_STATIONS_MAP), "JR難波", "今宮", "新今宮", "天王寺");
const HIGASHI_PLACES = _stationsOf(HIGASHI_STATIONS_MAP);
const SAKURAJIMA_PLACES = _minus(_stationsOf(SAKURAJIMA_STATIONS_MAP), "西九条").concat(["安治川タ"]);   // 安治川口タ (貨物)
const NARA_PLACES = _minus(_stationsOf(NARA_STATIONS_MAP), "木津");
const KUSATSU_PLACES = _minus(_stationsOf(KUSATSU_STATIONS_MAP), "草津");
/* 梅田貨物線を通って本線 (京都方) へ出る行先 (はるか・くろしお) と、北方貨物線へ出る貨物の行先 */
const HARUKA_MAIN_DESTS = ["新大阪", "京都", "米原", "草津", "野洲", "高槻"];
const UMEDA_MAIN_DESTS = _minus(["京都", "米原", "草津", "野洲", "高槻"].concat(MAINLINE_EAST_OF_AMAGASAKI), "大阪", "新大阪", "尼崎")
    .filter((n, i, a) => a.indexOf(n) === i);
const UMEDA_FREIGHT_NORTH = ["吹田タ", "吹田貨", "大阪タ", "京都タ", "東京タ", "名古屋タ", "富山タ"];
/* 梅田貨物線から西九条・天王寺方へ出る行先 (はるか・くろしお 関西空港・和歌山方面、ゆめ咲線方面の貨物) */
const UMEDA_SOUTH_DESTS = HANWA_PLACES.concat(["天王寺", "西九条"], SAKURAJIMA_PLACES);
const LINE_JUNCTIONS = [
    /* 天王寺 (西九条方の段の途中の駅): 関空快速・紀州路快速 (内回りで西九条方から来て阪和線へ)・区間快速 (内回りから大和路線へ) */
    { at: 59, from: "LoopW_Up", to: "Hanwa_Up", dests: HANWA_PLACES },
    { at: 59, from: "LoopW_Up", to: "Yamatoji_Up", dests: YAMATOJI_EAST_PLACES },
    // 天王寺: 大和路線・阪和線から環状線へ (どちらも 新今宮・西九条方へ出る外回り。はるか・くろしおは西九条から梅田貨物線へ)
    { at: 59, from: "Yamatoji_Down", to: "LoopW_Down", dests: _minus(LOOP_PLACES, "今宮", "新今宮", "天王寺") },
    { at: 59, from: "Hanwa_Down", to: "LoopW_Down", dests: _minus(LOOP_PLACES, "天王寺").concat(HARUKA_MAIN_DESTS, UMEDA_MAIN_DESTS, HIGASHI_PLACES) },
    /* 新今宮: 外側 1・4番が環状線、内側 2・3番が大和路線で、あいだに渡り線がある (docs/research/loop-sakurajima.md)。
       天王寺の手前で環状線と大和路線を行き来できる */
    { at: 58, from: "Yamatoji_Down", to: "LoopW_Down", dests: _minus(LOOP_PLACES, "今宮", "新今宮", "天王寺") },
    { at: 58, from: "LoopW_Up", to: "Yamatoji_Up", dests: YAMATOJI_EAST_PLACES },
    // 西九条: 環状線 ⇔ 桜島線
    { at: 53, from: "LoopW_Up", to: "Sakurajima_Up", dests: SAKURAJIMA_PLACES },
    { at: 53, from: "Sakurajima_Down", to: "LoopW_Down", dests: _minus(LOOP_PLACES, "西九条") },
    /* 西九条: 梅田貨物線 ⇔ 環状線 (はるか・くろしお・らくラクやまと) / 桜島線 (安治川口の貨物)。
       梅田貨物線の線路は西九条の北側 (ホームの無い 貨1・貨2) で環状線・桜島線に入る */
    { at: 53, from: "UmedaS_Up", to: "Sakurajima_Up", dests: SAKURAJIMA_PLACES },
    { at: 53, from: "UmedaS_Up", to: "LoopW_Up", dests: _minus(LOOP_PLACES, "西九条", "福島", "野田").concat(HANWA_PLACES, YAMATOJI_EAST_PLACES) },
    { at: 53, from: "LoopW_Down", to: "UmedaS_Down", dests: HARUKA_MAIN_DESTS.concat(UMEDA_MAIN_DESTS, _minus(HIGASHI_PLACES, "新大阪")) },
    { at: 53, from: "Sakurajima_Down", to: "UmedaS_Down", dests: UMEDA_FREIGHT_NORTH.concat(HARUKA_MAIN_DESTS) },
    /* 新大阪: 本線 (京都方) ⇔ 梅田貨物線 (はるか・くろしお)、北方貨物線 ⇔ 梅田貨物線 (安治川口の貨物)、
       おおさか東線 ⇔ 梅田貨物線 (うめきたの大阪行き)。新大阪の 1〜3番は梅田貨物線・おおさか東線のホーム ("新大阪 梅田貨物線") */
    { at: 48, from: "Down_Out", to: "UmedaN_Down", dests: UMEDA_SOUTH_DESTS },
    { at: 48, from: "Down_In", to: "UmedaN_Down", dests: UMEDA_SOUTH_DESTS },
    { at: 48, from: "Down_Hoppo", to: "UmedaN_Down", dests: SAKURAJIMA_PLACES },
    { at: 48, from: "Higashi_Down", to: "UmedaN_Down", dests: ["大阪"].concat(UMEDA_SOUTH_DESTS) },
    { at: 48, from: "UmedaN_Up", to: "Higashi_Up", dests: _minus(HIGASHI_PLACES, "新大阪").concat(YAMATOJI_EAST_PLACES) },
    { at: 48, from: "UmedaN_Up", to: "Up_Out", dests: _minus(HARUKA_MAIN_DESTS, "新大阪").concat(UMEDA_MAIN_DESTS) },
    { at: 48, from: "UmedaN_Up", to: "Up_Hoppo", dests: UMEDA_FREIGHT_NORTH },
    // 久宝寺: おおさか東線 ⇔ 大和路線 (直通快速 新大阪〜奈良)
    { at: 63, from: "Higashi_Up", to: "Yamatoji_Up", dests: _minus(YAMATOJI_EAST_PLACES, "東部市場前", "平野", "加美", "久宝寺") },
    { at: 63, from: "Yamatoji_Down", to: "Higashi_Down", dests: _minus(HIGASHI_PLACES, "久宝寺").concat(["大阪"]) },
    // 放出: 学研都市線 ⇔ おおさか東線 (近畿車輛の甲種輸送と、その機関車。徳庵〜放出〜吹田)
    { at: 55, from: "Tozai_Down", to: "Higashi_Down", dests: ["吹田貨"] },
    { at: 55, from: "Higashi_Up", to: "Tozai_Up", dests: ["徳庵"] },
    // 木津: 奈良線 ⇔ 大和路線 (同じ段で一本の線路。みやこ路快速 京都〜奈良)
    { at: 76, from: "Nara_Down", to: "Yamatoji_Down", dests: _minus(_stationsOf(YAMATOJI_STATIONS_MAP), "木津") },
    { at: 76, from: "Yamatoji_Up", to: "Nara_Up", dests: NARA_PLACES },
    // 日根野: 阪和線 ⇔ 関西空港線
    { at: 84, from: "Hanwa_Up", to: "Kanku_Up", dests: ["りんくうタウン", "関西空港"] },
    { at: 84, from: "Kanku_Down", to: "Hanwa_Down", dests: _minus(HANWA_PLACES, "日根野", "りんくうタウン", "関西空港").concat(LOOP_PLACES, HARUKA_MAIN_DESTS, UMEDA_MAIN_DESTS) },
    // 鳳: 阪和線 ⇔ 羽衣線
    { at: 72, from: "Hanwa_Up", to: "Hagoromo_Up", dests: ["東羽衣"] },
    { at: 72, from: "Hagoromo_Down", to: "Hanwa_Down", dests: _minus(HANWA_PLACES, "鳳", "東羽衣").concat(LOOP_PLACES) },
    // 草津: 本線 (京都方から) ⇔ 草津線
    { at: 71, from: "Up_Out", to: "Kusatsu_Up", dests: KUSATSU_PLACES },
    { at: 71, from: "Up_In", to: "Kusatsu_Up", dests: KUSATSU_PLACES },
    // 草津線から京都方へ (草津止まりは草津線の線路のまま着く。野洲・米原は向きが逆なので入れない)
    { at: 71, from: "Kusatsu_Down", to: "Down_In",
      dests: _minus(MAINLINE_EAST_OF_AMAGASAKI, "草津", "野洲", "米原").concat(["尼崎", "神戸", "西明石", "姫路", "網干"]) }   // 網干 … 平日朝の柘植発網干行き
];
/** at の駅で from の線路にいる (入る) 列車が、行先 dest のとき移る線路。無ければ null */
function lineJunctionTrack(trackId, stIdx, dest) {
    const j = LINE_JUNCTIONS.find(x => x.at === stIdx && x.from === trackId && x.dests.indexOf(dest) >= 0);
    return j ? j.to : null;
}

/* ------------------------------------------------------------------ 向きの変わる乗り移り

   その駅に from の線路で着いた列車を、同じ駅の to の線路 (反対向き) に置く。
   向きは変わるが「折り返し」ではない (運転士は替わらず、そのまま先へ進む)。
     ・大阪環状線の長円の両端 (福島[46]・寺田町[60])。輪を2つに折りたたんでいるので、端で向きが変わる
       (dests 無し … その駅止まりでない列車はすべて)。線路図・Super-TID で半円に描くのはここだけ (arc)
     ・天王寺: 外回り (寺田町→天王寺 は画面の左向き) から大和路線・阪和線 (右向き) へ入る列車
     ・大阪 (うめきた): 梅田貨物線は 新大阪[48]→大阪[47] が左向き、大阪[47]→西九条[53] が右向きなので、
       うめきたで UmedaN ⇔ UmedaS に移る (環状線・本線の大阪のホームは通らない)
     (吹田タ ⇔ おおさか東線 の貨物は駅でない所でつながるので FREIGHT_LINKS に書く)
   半円 (arc) でないものは、尼崎と同じ斜めの線で描く。
   dests のある乗り移りが先。その駅止まり (行先がその駅) の列車は乗り移らずに着く
   (js/12-train-move.js の move)。 */
const LINE_TURNS = [
    /* 寺田町 (京橋方の右の端[60]) ⇔ 天王寺 (西九条方の右の端[59])。駅が違うので toAt (乗り移った先の駅) を書く。
       その駅を発車するときに半円の上を走って (runSec 秒)、toAt の駅に着く (js/12-train-move.js) */
    /* runSec: 寺田町〜天王寺 1.0km。時刻表の駅間 2分 (停車を含む) から停車 30秒を引いて 90秒
       (以前は 120秒。半円を走るあいだは寺田町のホームに居るので、寺田町の後続がそのぶん待っていた) */
    { at: 60, from: "LoopE_Up",   to: "LoopW_Down", toAt: 59, runSec: 90, arc: true },   // 外回り 寺田町 → 天王寺
    { at: 59, from: "LoopW_Up",   to: "LoopE_Down", toAt: 60, runSec: 90, arc: true },   // 内回り 天王寺 → 寺田町
    /* 木津[76]: 学研都市線 ⇔ 大和路線。学研都市線の編成が奈良支所 (平城山) へ出入りする回送が通る
       (学研都市線は木津が右の端、大和路線も木津が右の端なので向きが変わる。js/27-operations.js の KIZU_DEPOT) */
    { at: 76, from: "Yamatoji_Up", to: "Tozai_Down", dests: _minus(_stationsOf(TOZAI_STATIONS_MAP), "木津") },
    { at: 76, from: "Tozai_Up", to: "Yamatoji_Down", dests: ["平城山"] },
    { at: 46, from: "LoopW_Down", to: "LoopE_Up", arc: true },     // 福島: 外回り 野田方 → 大阪方
    { at: 46, from: "LoopE_Down", to: "LoopW_Up", arc: true },     // 福島: 内回り 大阪方 → 野田方
    { at: 59, from: "LoopW_Down", to: "Yamatoji_Up", dests: YAMATOJI_EAST_PLACES.concat(NARA_PLACES) },   // 天王寺: 外回り (寺田町方から) → 大和路線
    { at: 59, from: "LoopW_Down", to: "Hanwa_Up", dests: HANWA_PLACES },                                 // 天王寺: 外回り (寺田町方から) → 阪和線
    { at: 47, from: "UmedaN_Down", to: "UmedaS_Up" },               // 大阪 (うめきた): 新大阪方から → 西九条方へ
    { at: 47, from: "UmedaS_Down", to: "UmedaN_Up" }                // 大阪 (うめきた): 西九条方から → 新大阪方へ
];
function HIGASHI_TURN_DESTS() { return _minus(HIGASHI_PLACES, "新大阪").concat(YAMATOJI_EAST_PLACES); }
/**
 * trackId の線路の fromIdx の駅から、その線路の向きに進んで行先 dest に着けるか。
 * 途中の駅の直通 (LINE_JUNCTIONS) と乗り移り (LINE_TURNS) もたどる。行先の条件 (dests) は見ない
 * (つながっていれば行けるとみなす。どこで線路を移るかは move() が行先で決める)。
 * blocks は TrackManager の blocks。新しい線区の列車の「たどり着けるか」(js/27-operations.js の canReach) に使う。
 */
function lineReachable(blocks, trackId, fromIdx, dest) {
    if (typeof freightLinkReach === "function" && freightLinkReach(trackId, fromIdx, dest)) return true;   // 百済タ・安治川口タの貨物
    const seen = {};
    const q = [[trackId, fromIdx]];
    while (q.length) {
        const [tid, at] = q.shift();
        if (seen[tid + "@" + at]) continue;
        seen[tid + "@" + at] = true;
        const blks = blocks[tid];
        const dir = trackDirOf(tid);
        if (!blks || !dir) continue;
        for (let i = at; i >= 0 && i * UNITS_PER_STATION < blks.length; i += dir) {
            const b = blks[i * UNITS_PER_STATION];
            if (!b || b.x === -1000) break;
            if (isRealStationBlock(b) && blockStationName(b) === dest) return true;
            LINE_JUNCTIONS.forEach(j => { if (j.at === i && j.from === tid) q.push([j.to, i]); });
            LINE_TURNS.forEach(u => { if (u.at === i && u.from === tid) q.push([u.to, u.toAt !== undefined ? u.toAt : i]); });
        }
    }
    return false;
}
/** その駅に from の線路で着く、行先 dest の列車の乗り移り。無ければ null */
function lineTurnAt(trackId, stIdx, dest) {
    // 駅の違う乗り移り (toAt。寺田町 ⇔ 天王寺) は着くときではなく発車するときに使う (lineDepartTurnAt)
    return LINE_TURNS.find(u => u.toAt === undefined && u.from === trackId && u.at === stIdx && u.dests && u.dests.indexOf(dest) >= 0) ||
           LINE_TURNS.find(u => u.toAt === undefined && u.from === trackId && u.at === stIdx && !u.dests) || null;
}
/** その駅を from の線路で発車する列車の、駅の違う乗り移り (寺田町 ⇔ 天王寺)。無ければ null */
function lineDepartTurnAt(trackId, stIdx) {
    return LINE_TURNS.find(u => u.toAt !== undefined && u.from === trackId && u.at === stIdx) || null;
}

/* 貨物駅としての別名 (線路図の上下に出す)。
   ★旅客駅に貨物駅の名前を重ねるのはやめた (貨物ターミナルは FREIGHT_TERMINALS で別に持つ)。 */
const FREIGHT_STATION_LABEL = {};

/* ------------------------------------------------------------------ 貨物ターミナル

   ■ 以前の形と、何が問題だったか
     (1回目) 神戸タは鷹取、京都タは西大路、姫路タはひめじ別所という「旅客駅の一部」だった。
     (2回目) 旅客駅から切り離したが、着発線の本数を「上下3本ずつ・吹田タは5本ずつ」と
             決め打ちにしていた。吹田タも本線の構内のように描き、本線から直接出入りしていた。

   ■ いまの形 (★2026-09 の5回目)
     着発線の本数・並び・つながりは、配線略図をそのまま写す (yard)。
     本数を決め打ちにしない。上り・下りの本数は yard から数える。

       吹田タ (696 を拡大して読んだもの。左 = 千里丘方、右 = 吹田方)
         ・構内は本線の南で、つながっているのは本線ではなく貨物線 (北方貨物線と、
           千里丘方へ続く貨物線)。本線とは茨木の千里丘方・塚本 (北方貨物線の端) でしかつながらない。
         ・E&S 荷役ホームが2面。北側のホームの北に3線、2面のあいだに1線、
           南側のホームの南に3線 (計7線)。西 (吹田方) にコンテナホーム。
         ・東 (千里丘方) は貨物線から、はしご状に構内へ入る。
           西 (吹田方) は構内の線がまとまって上がり、北方貨物線 (宮原方へ本線を越える) と、
           吹田の先へ続く貨物線 (梅田貨物線) につながる。
       神戸タ (704。左 = 鷹取方、右 = 須磨海浜公園方)
         ・コンテナホーム1面。ホームに面した線が北と南に1線ずつ (E&S)、
           その外に両端でつながる留置線が1線ずつ、さらに外に着発線が1線ずつ (計6線)。
       姫路タ (706。左 = 曽根方、右 = 姫路方)
         ・本線の北。本線に近い側に着発線2線 (両端の両渡りでつながる)、
           荷役ホームに頭端式の荷役線5線 (曽根方から入る)、その外を回る線2線 (計9線)。
       京都タ (680。左 = 京都方、右 = 西大路方。★図は西大路方で切れている)
         ・本線の南。荷役ホームに頭端式の荷役線5線 (京都方から入る)、
           その南に西大路方へ続く着発線4線 (計9線)。図の範囲で読める線だけを持つ。

     ★上り・下りの割り当て … 配線略図には向きが書かれていない。構内は本線の片側にあるので、
       本線に近い側のまとまりを「その側の本線」の向き (Super-TID で本線の下に描く構内なら上り、
       上に描く構内なら下り) とし、ホームなどで区切られた反対側のまとまりを逆向きにした。
       同じ向きの線は必ず1つのまとまりに並べ、上りと下りを画面で分けて示す。

     yard の1行 = 1線。画面の上から下の順 (Super-TID に描く順)。
       n     … 線の番号 (構内の番線)
       dir   … 1 = 上り着発線 / -1 = 下り着発線
       kind  … "着発" (着いて・発車する線) / "E&S" (着発線荷役) / "荷役" (頭端式の荷役線) / "留置"
       stub  … 行き止まりの側 ("L" / "R")。無ければ両端がつながっている
     { dock: "..." } の行は、線と線のあいだのホーム (E&S 荷役ホーム・コンテナホーム)。

     pos       … 着発線のあるブロック番号 (駅と駅のあいだ)
     band      … Super-TID のどの帯に描くか ("main" 本線 / "hoppo" 北方貨物線)
     side      … その帯の上側 ("top") / 下側 ("bottom") のどちらに張り出すか
     links     … どの線路から入れるか (向きごと)
     exits     … 発車してどの線路へ出るか (向きごと。先に書いたほうから使う)
     dwell     … 着いてから次の列車として出るまで [秒] (荷役・機回し・入換)
     stopSec   … 通過する貨物列車の停車 (乗務員交代・待避) [秒]
     cargo     … 荷役の方式 */
const FREIGHT_TERMINALS = {
    "姫路タ": { id: "Himeji", name: "姫路貨物駅", plate: "姫路貨物",
               pos: STATION_MAP["ひめじ別所"] * UNITS_PER_STATION + 1, band: "main", side: "top", near: "ひめじ別所",
               yard: [
                   { n: 1, dir: 1, kind: "着発" },
                   { n: 2, dir: 1, kind: "着発" },
                   { dock: "荷役ホーム" },
                   { n: 3, dir: 1, kind: "荷役", stub: "R" },
                   { n: 4, dir: 1, kind: "荷役", stub: "R" },
                   { n: 5, dir: 1, kind: "荷役", stub: "R" },
                   { n: 6, dir: 1, kind: "荷役", stub: "R" },
                   { n: 7, dir: 1, kind: "荷役", stub: "R" },
                   { n: 8, dir: -1, kind: "着発" },
                   { n: 9, dir: -1, kind: "着発" }
               ],
               links: { up: ["Up_Out"], down: ["Down_Out"] },
               exits: { up: ["Up_Out"], down: ["Down_Out"] },
               dwell: [1800, 3600], stopSec: 420, cargo: "荷役ホーム", ref: "(706)" },
    "神戸タ": { id: "Kobe", name: "神戸貨物ターミナル", plate: "神戸(タ)",
               pos: STATION_MAP["須磨海浜公園"] * UNITS_PER_STATION + 2, band: "main", side: "bottom", near: "鷹取",
               yard: [
                   { n: 1, dir: 1, kind: "着発" },
                   { n: 2, dir: 1, kind: "留置" },
                   { n: 3, dir: 1, kind: "E&S" },
                   { dock: "コンテナホーム (E&S)" },
                   { n: 4, dir: -1, kind: "E&S" },
                   { n: 5, dir: -1, kind: "留置" },
                   { n: 6, dir: -1, kind: "着発" }
               ],
               links: { up: ["Up_Out", "Up_In"], down: ["Down_Out", "Down_In"] },
               exits: { up: ["Up_Out"], down: ["Down_Out"] },
               dwell: [1800, 3600], stopSec: 420, cargo: "E&S", ref: "(704)" },
    "吹田タ": { id: "Suita", name: "吹田貨物ターミナル", plate: "吹田(タ)",
               pos: STATION_MAP["吹田"] * UNITS_PER_STATION + 2, band: "hoppo", side: "top", near: "岸辺",
               // 北方貨物線の帯の上に、本線から遠い側 (南) を上にして描く
               yard: [
                   { n: 1, dir: -1, kind: "E&S" },
                   { n: 2, dir: -1, kind: "E&S" },
                   { n: 3, dir: -1, kind: "E&S" },
                   { dock: "E&S 荷役ホーム (南)" },
                   { n: 4, dir: 1, kind: "E&S" },
                   { dock: "E&S 荷役ホーム (北)" },
                   { n: 5, dir: 1, kind: "E&S" },
                   { n: 6, dir: 1, kind: "E&S" },
                   { n: 7, dir: 1, kind: "着発" }
               ],
               // 本線からは入れない。北方貨物線・千里丘方の貨物線 (シミュレーションでは北方貨物線の続き) だけ
               links: { up: ["Up_Hoppo"], down: ["Down_Hoppo"] },
               exits: { up: ["Up_Hoppo"], down: ["Down_Hoppo"] },
               dwell: [2400, 4800], stopSec: 780, cargo: "E&S", ref: "(696)" },
    "京都タ": { id: "Kyoto", name: "京都貨物駅", plate: "京都貨物",
               pos: STATION_MAP["西大路"] * UNITS_PER_STATION + 2, band: "main", side: "bottom", near: "京都",
               yard: [
                   { n: 1, dir: 1, kind: "荷役", stub: "R" },
                   { n: 2, dir: 1, kind: "荷役", stub: "R" },
                   { n: 3, dir: 1, kind: "荷役", stub: "R" },
                   { n: 4, dir: 1, kind: "荷役", stub: "R" },
                   { n: 5, dir: 1, kind: "荷役", stub: "R" },
                   { dock: "荷役ホーム" },
                   { n: 6, dir: 1, kind: "着発" },
                   { n: 7, dir: 1, kind: "着発" },
                   { n: 8, dir: -1, kind: "着発" },
                   { n: 9, dir: -1, kind: "着発" }
               ],
               links: { up: ["Up_Out", "Up_In"], down: ["Down_Out", "Down_In"] },
               exits: { up: ["Up_Out"], down: ["Down_Out"] },
               dwell: [1800, 3600], stopSec: 420, cargo: "荷役ホーム", ref: "(680)",
               /* 線路図に描く位置だけのずらし (閉塞の数。負 = 画面の右 = 西大路方)。
                  着発線の閉塞・つながり (pos) は変えない。京都駅の0番のりば・駅名札に
                  重なっていたので、構内の絵を少し西大路方へ寄せる (利用者の指摘)。 */
               drawShift: -0.55 },
    /* ★2026-12 (利用者の指摘): 百済タ・安治川口タ。帯は新しい線区の段 (line)。
       百済タ … 着発線6線 (うち荷役線2線)・荷役線6線・コンテナホーム3面 (LOGISTICS TODAY 2013年の開業時の記事)。
                関西本線の貨物支線で平野の東部市場前方につながる。並び順・上下の割り当ては資料が無く、推定。 */
    "百済タ": { id: "Kudara", name: "百済貨物ターミナル", plate: "百済(タ)",
               pos: 60 * UNITS_PER_STATION + 1, band: "line", line: "yamatoji", side: "top", near: "平野",
               yard: [
                   { n: 1, dir: 1, kind: "荷役", stub: "R" },
                   { n: 2, dir: 1, kind: "荷役", stub: "R" },
                   { dock: "コンテナホーム" },
                   { n: 3, dir: 1, kind: "荷役", stub: "R" },
                   { n: 4, dir: 1, kind: "E&S" },
                   { n: 5, dir: 1, kind: "着発" },
                   { n: 6, dir: 1, kind: "着発" },
                   { n: 7, dir: -1, kind: "着発" },
                   { n: 8, dir: -1, kind: "着発" },
                   { n: 9, dir: -1, kind: "E&S" },
                   { dock: "コンテナホーム" },
                   { n: 10, dir: -1, kind: "荷役", stub: "R" },
                   { n: 11, dir: -1, kind: "荷役", stub: "R" },
                   { dock: "コンテナホーム" },
                   { n: 12, dir: -1, kind: "荷役", stub: "R" }
               ],
               links: { up: [], down: ["Yamatoji_Down"] },
               exits: { up: ["Yamatoji_Up"], down: ["Yamatoji_Down"] },
               dwell: [2400, 4800], stopSec: 420, cargo: "E&S・荷役ホーム", ref: "資料: 開業時の線数の記事。並びは推定" },
    /* 安治川口タ … 桜島線 安治川口の北側。線数・並びを確かめられる資料が見つからず、推定の形 (着発4線・荷役4線)。 */
    "安治川タ": { id: "Ajikawa", name: "安治川口貨物駅", plate: "安治川口(タ)",
               pos: 53 * UNITS_PER_STATION + 2, band: "line", line: "sakurajima", flipName: true, side: "top", near: "安治川口",
               yard: [
                   { n: 1, dir: 1, kind: "荷役", stub: "L" },
                   { n: 2, dir: 1, kind: "荷役", stub: "L" },
                   { dock: "コンテナホーム" },
                   { n: 3, dir: 1, kind: "E&S" },
                   { n: 4, dir: 1, kind: "着発" },
                   { n: 5, dir: -1, kind: "着発" },
                   { n: 6, dir: -1, kind: "E&S" },
                   { dock: "コンテナホーム" },
                   { n: 7, dir: -1, kind: "荷役", stub: "L" },
                   { n: 8, dir: -1, kind: "荷役", stub: "L" }
               ],
               links: { up: ["Sakurajima_Up"], down: [] },
               exits: { up: ["Sakurajima_Up"], down: ["Sakurajima_Down"] },
               dwell: [2400, 4800], stopSec: 420, cargo: "E&S・荷役ホーム", ref: "線数・並びは推定" }
};
/* yard から、向きごとの線の並び (レーン番号の順) と本数を作る */
for (const k in FREIGHT_TERMINALS) {
    const ft = FREIGHT_TERMINALS[k];
    ft.upTracks = ft.yard.filter(r => r.n && r.dir === 1);
    ft.downTracks = ft.yard.filter(r => r.n && r.dir === -1);
    ft.lanes = { up: ft.upTracks.length, down: ft.downTracks.length };
}
/* 着発線のブロック番号 → ターミナル */
const FREIGHT_TERMINAL_AT = {};
for (const k in FREIGHT_TERMINALS) {
    FREIGHT_TERMINAL_AT[FREIGHT_TERMINALS[k].pos] = k;
    /* 行先・発駅としての位置 (向きの判定に使う)。いちばん近い駅の番号にする。
       ★ブロックの stationIdx には入れない (旅客駅のブロックとは別の場所なので)。 */
    STATION_MAP[k] = Math.round(FREIGHT_TERMINALS[k].pos / UNITS_PER_STATION);
}
/** 貨物ターミナルの着発線の線路IDか */
function isFreightTerminalTrack(trackId) { return /^Frt_/.test(trackId || ""); }
/** 着発線の線路ID → ターミナル (吹田タ など) */
function freightTerminalOfTrack(trackId) {
    if (!isFreightTerminalTrack(trackId)) return null;
    for (const k in FREIGHT_TERMINALS) if (trackId.indexOf("Frt_" + FREIGHT_TERMINALS[k].id + "_") === 0) return k;
    return null;
}
/** ターミナルの、その向きの着発線の線路ID */
function freightTerminalTrack(key, dir) {
    const ft = FREIGHT_TERMINALS[key];
    return ft ? "Frt_" + ft.id + (dir === 1 ? "_Up" : "_Down") : null;
}
/** 着発線の線路・レーン → yard の1行 (線の番号・種類) */
function freightTerminalYardRow(trackId, lane) {
    const key = freightTerminalOfTrack(trackId);
    const ft = key && FREIGHT_TERMINALS[key];
    if (!ft) return null;
    const list = /_Up$/.test(trackId) ? ft.upTracks : ft.downTracks;
    return list[lane] || null;
}
/** 着発線の向きの呼び名。桜島線は線路の _Up が下り (桜島方面) なので逆になる */
function freightTerminalDirName(key, dir) {
    const flip = FREIGHT_TERMINALS[key] && FREIGHT_TERMINALS[key].flipName;
    return (dir === 1) !== !!flip ? "上り" : "下り";
}
/** 着発線の番線名 (配線略図の並びどおりの番号と、上り・下り・線の種類) */
function freightTerminalLaneLabel(trackId, lane) {
    const r = freightTerminalYardRow(trackId, lane);
    if (!r) return null;
    const kindName = { "着発": "着発線", "E&S": "着発荷役線", "荷役": "荷役線", "留置": "留置線" }[r.kind] || "着発線";
    return r.n + "番 " + freightTerminalDirName(freightTerminalOfTrack(trackId), r.dir) + kindName;
}
/** 貨物列車の行先が線路図の中の貨物ターミナルなら、その名前 (着発線のブロックの名前と同じ) */
function freightTerminalStation(dest) {
    return FREIGHT_TERMINALS[dest] ? dest : null;
}
/** その場所が貨物ターミナルなら、その名前 */
function freightTerminalAt(stName) {
    return FREIGHT_TERMINALS[stName] ? stName : null;
}

const timeToSec = (h, m, s) => h*3600 + m*60 + s;
/* 臨時列車 (試運転・工臨・単機回送)。
   work … 機関車の列車。loco は機関車の形式 (js/24-service-rules.js の WORK_LOCO_FLEET。
          "freight" は JR貨物の機関車)、cars は工臨の貨車。単機回送は cars なし。
          機関車はその時刻に始発駅に居るときだけ走る (居場所は前の列車の終着で決まる)。
   ★以前は工臨・単機も電車の「臨時」として走らせ、通勤形の編成が充てられていた (利用者の指摘)。
     また 6割を乱数で運休にしていたので、機関車の行き来がつながらなかった。工臨・単機は毎日走らせる。 */
/* ★試6780M/6781M・試9161M/9160M は、決まった筋の組 (js/38b-night-work.js の WORK_PATTERNS) へ移した。 */
const EXTRA_TRAINS = [
    { name: "8862レ", start: "吹田貨", dest: "京都", time: timeToSec(5,8,0), type: "臨時", dir: 1, hoppo: true, work: { loco: "freight" } },
    /* ★工臨 (工9384レ〜工9897) と DD51 の単機 (単9401/9402) は消した。工臨は夜間作業の計画から毎日組む
         (js/38h-kourin.js。向日町操発・返空・宮原との単機回送)。 */
    // --- 単機回送
    { name: "単9160", start: "吹田貨", dest: "西大路", time: timeToSec(6,8,30), type: "臨時", dir: 1, hoppo: true, work: { loco: "freight" } },
    { name: "単9974レ", start: "吹田貨", dest: "西大路", time: timeToSec(6,15,0), type: "臨時", dir: 1, hoppo: true, work: { loco: "freight" } },
    // EF65 の下関との行き来 (線路図の西の端 上郡を通る)
    { name: "単9391", start: "上郡", dest: "網干", time: timeToSec(15,20,0), type: "臨時", dir: 1, hoppo: false, work: { loco: "ef65" } },
    { name: "単9390", start: "網干", dest: "上郡", time: timeToSec(21,10,0), type: "臨時", dir: -1, hoppo: false, work: { loco: "ef65" } },
    // --- 電車の回送・試運転
    { name: "回7781M", start: "西明石", dest: "姫路", time: timeToSec(4,57,0), type: "臨時", dir: -1, hoppo: false },
    { name: "試9230D", start: "宮原操", dest: "京都", time: timeToSec(11,18,0), type: "臨時", dir: 1, hoppo: true },
    { name: "回9331D", start: "向日町操", dest: "姫路", time: timeToSec(5,15,0), type: "臨時", dir: -1, hoppo: false },
    { name: "回9751M", start: "向日町操", dest: "吹田貨", time: timeToSec(6,45,0), type: "臨時", dir: -1, hoppo: false }
];

/**
 * 駅ごとに書き起こした「番線の縦位置」(素の配置)。
 *
 * 旅客向けの線路図 (js/17-renderer.js) と Super-TID の線路図
 * (js/41-tid-render.js) は、上下の並び順も間隔も違うが、
 * 「どの番線がどの線路の何番目にあるか」は同じ。
 * そこで、4本の基準線の縦位置を渡すと番線の縦位置の配列を返す形にした。
 *
 * ★ここが返すのは「書き起こしたぶんだけ」で、駅によっては
 *   線路が実際に持っているレーンの数と食い違う。
 *   その穴埋めは stationLaneSlots() が行う。
 *   画面から呼ぶときは stationLaneSlots() / stationLaneYPositions() を使うこと。
 */
function stationLaneBaseYs(stationName, upOutY, upInY, downInY, downOutY) {
    const rule = STATION_PLATFORM_RULES[stationName];
    if (!rule) return [];
    let yPositions = [];

    /* ---- 姫路より西 (スクリーンショット(725).png)
       竜野・網干は3本目の線が下り側 (南) にある。既定の並べ方 (中線を上り側) では
       線路と番線が食い違うので、ここで書く。 */
    /* ---- 1つの駅にした乗り換え駅 (MERGED_STATIONS)。線区ごとに段が違うので、ここでは番線の数だけ等間隔に並べる
       (レーンの数を数えるため。_Up の側の番線は上り外、_Down の側は下り外の位置。線路図・Super-TID は mergedLaneY で線区の段の上の位置を引く) */
    if (rule.merged) {
        const t = MERGED_TABLES[stationName];
        // 上り外・下り外から内側へ少しずつずらす (数えるときに上り外・下り外の線路に入る幅 … 全幅の 15% まで)
        const span = downOutY - upOutY, nUp = mergedSideCount(stationName).up, nDn = rule.labels.length - nUp;
        let ju = 0, jd = 0;
        yPositions = rule.labels.map(lb => (t && t.side[lb] === "down")
            ? downOutY - span * 0.15 * (nDn > 1 ? (jd++) / (nDn - 1) : 0)
            : upOutY + span * 0.15 * (nUp > 1 ? (ju++) / (nUp - 1) : 0));
    }
    else if (stationName === "竜野" || stationName === "網干") {
        yPositions = [upOutY, downOutY, downOutY + 30];
    }
    /* ---- 単線区間の駅・線区の端の駅 (上下で番線を共有する駅)
       1線しかない駅は、上り線の位置に1本だけ置く。 */
    else if (["同志社前", "下狛", "西木津", "木津", "坂越", "西相生"].includes(stationName)) {
        yPositions = [upOutY];
    }
    else if (stationName === "播州赤穂") {
        /* 上 (下り側) から 1番 (単式)・2番・3番 (島式)。
           分岐線の駅は上り線・下り線の2本の目印しか持たないので、
           2番 (真ん中の線) は上り線の側に寄せて置く (線路図で上下に広げて描く)。 */
        yPositions = [downOutY, upOutY + (downOutY - upOutY) * 0.15, upOutY];
    }
    /* ---- 嵯峨野線 (配線略図.net 山陰本線 図01〜04)。複々線の区間と横位置が重なるので、
       既定の並べ方 (内側線を使う) に落ちないようにここで書く。 */
    else if (stationName === SAGANO_KYOTO_KEY) {
        // 頭端式の4線。本線に近い側 (下り線の側) から 30番・31番・32番・33番。上下で番線を共有する
        yPositions = [upOutY, upOutY + (downOutY - upOutY) / 3, upOutY + (downOutY - upOutY) * 2 / 3, downOutY];
    }
    else if (stationName === "亀岡") {
        // 上り本線 (4番) / 下り本線から分かれる中線 (3番)・下り本線 (2番)・下りの着発線 (1番)
        yPositions = [upOutY, downOutY - 30, downOutY, downOutY + 30];
    }
    else if (stationName === "嵯峨嵐山" || stationName === "園部") {
        yPositions = [upOutY - 15, upOutY + 15, downOutY - 15, downOutY + 15];
    }
    else if (stationBranchLine(stationName) === "sagano") {
        yPositions = [upOutY, downOutY];
    }
    /* ---- 大阪環状線・桜島線の途中駅 (2線。_Up の線路に labels[0]・_Down の線路に labels[1]) */
    else if (LOOP_TWO_TRACK_STATIONS.indexOf(stationName) >= 0) {
        yPositions = [upOutY, downOutY];
    }
    /* ---- 草津線 (配線略図.net 草津線)。棒線の駅 (甲西・寺庄・油日) は1線、ほかは上り線・下り線の位置に1線ずつ */
    else if (stationBranchLine(stationName) === "kusatsu" || stationName === "草津 草津線") {
        yPositions = rule.labels.length === 1 ? [upOutY] : [upOutY, downOutY];
    }
    /* ---- 大和路線 (docs/data/yamatoji-haisen.md)。番線の並びは STATION_PLATFORM_RULES の大和路線の表と同じ */
    else if (stationBranchLine(stationName) === "yamatoji" && !STATION_PLATFORM_RULES[stationName].provisional) {
        const n = rule.labels.length;
        if (stationName === "王寺") yPositions = [upOutY, downOutY - 15, downOutY + 15, downOutY + 40, downOutY + 65];
        else if (stationName === "奈良") yPositions = [upOutY - 15, upOutY + 15, downOutY - 15, downOutY + 15, downOutY + 40];
        else if (stationName === "平野" || stationName === "柏原") yPositions = [upOutY - 15, upOutY + 15, downOutY - 15, downOutY + 15];
        else if (n === 4) yPositions = [upOutY - 15, upOutY + 15, downOutY - 15, downOutY + 15];
        else yPositions = [upOutY, downOutY];
    }
    /* ---- 線区のファイルで縦位置を書いた駅 (rule.ys(上り線の位置, 下り線の位置) が labels と同じ並びの縦位置を返す。
       2026-12 の新しい線区。js/38o-hanwa.js など) */
    else if (typeof STATION_PLATFORM_RULES[stationName].ys === "function") {
        yPositions = STATION_PLATFORM_RULES[stationName].ys(upOutY, downOutY);
    }
    /* ---- 2026-12 に足した線区の駅 (仮。配線図を取り込むまで上下1線ずつ。STATION_PLATFORM_RULES の provisional) */
    else if (STATION_PLATFORM_RULES[stationName].provisional) {
        yPositions = [upOutY, downOutY];
    }
    else if (stationName === "京田辺") {
        /* 画面の上 (下り側) から 1番 (待避線)・2番 (本線)・3番・4番 (木津方が行き止まり)。
           ラベルの並びは ["3","4","2","1"]。 */
        yPositions = [upOutY + 15, upOutY - 15, downOutY - 15, downOutY + 15];
    }
    else if (stationName === "徳庵") {
        // 上り (木津方面) 1番 / 下り本線 2番 / 下りの待避線 3番 (島式)
        yPositions = [upOutY, downOutY, downOutY + 30];
    }
    else if (stationName === "甲子園口") {
        /* 甲子園口 (配線略図 698 を拡大して読んだもの。左 = 立花方、右 = 西宮方)
             下り外 … ホームの無い通過線 (駅の外側を回る)          → 「下外」
             下り内 … 島式ホーム (折返線と共用)                      → 1番
             折返線 … 下り内と上り内のあいだ。西宮方が行き止まり。
                       立花方で下り内から入り、立花方で上り内へ出る    → 2番
             上り内 … 島式ホーム (上り外と共用)                      → 3番
             上り外 …                                                → 4番
           ラベルの並びは ["4","3","1","2","下外"] (下り内は本線の1番を先に。線路図が本線をつなぐ番線)。
           ★以前は4線だけの一般的な形で、「下外」が捨てられ、下り外にホームがある扱いになっていた。 */
        yPositions = [upOutY, upInY, downInY, downInY - (downInY - upInY) * 0.3, downOutY];
    }
    else if (stationName === "ひめじ別所") {
        /* 姫路口は複線。ホーム2面を上下線に割り当てる。
           ★以前は貨物の待避線2本もこの駅の番線として持っていたが、
             姫路貨物駅は独立した貨物ターミナル (FREIGHT_TERMINALS) にした。 */
        yPositions = [upOutY, downOutY];
    }
    /* 膳所・石山 — 配線略図どおり、外側線のさらに外側に待避線がある。
       (スクリーンショット(692).png の 石山: 本線4本＋待避線2本＋島式ホーム2面) */
    else if (["膳所", "石山"].includes(stationName)) {
        yPositions = [upOutY, upInY, downInY, downOutY, upOutY - 30, downOutY + 30];
    }
    else if (stationName === "向日町") {
        // ★待避線は上り外側線の外側 (配線略図 PDF。2026-10)。以前は下り側に置いていた
        yPositions = [upOutY, upInY, downInY, downOutY, upOutY - 35];
    }
    /* ★配線略図 PDF (配線図kougashitu pdf.pdf。2026-10) で読み直した駅。外側線の外側に待避線がある形。
         西宮・茨木 … 島式2面4線 (外側線・内側線ともホームあり) ＋ 上下の外側線の外側に待避線
         摩耶       … 島式1面2線 (内側線) ＋ 上り外側線の外側に待避線。下り外側線の外側の線は行き止まりの側線なので番線にしない
         神戸       … 島式2面4線 ＋ 上り外側線の外側に着発線 (北側の島式ホーム)
       以前は既定の並べ方で待避線が内側線に付き、内側線に実在しない待避線ができていた。 */
    else if (stationName === "西宮" || stationName === "茨木") {
        yPositions = [upOutY - 28, upOutY, upInY, downInY, downOutY, downOutY + 28];
    }
    /* ★芦屋 — 配線略図 (スクリーンショット(698).png) では、島式2面4線 (上から 4番・3番 | 2番・1番) と、
         その外側の通過線 (上通・下通) の6線。4番・1番は外側線の通過線から分かれる線で、
         内側線 (3番・2番) とも両端でつながっている。
         新快速は 4番・1番に停まり、停まらない特急・貨物は通過線を通る。内側線の快速は 4番・1番に入って
         3番・2番の普通を追い越せる (上り側・下り側で番線を共有する STATION_SHARED_LANES と STATION_ROUTES)。
         ★2026-12 に外側線へホームを付けたとき、内側線に実在しない2本目の線を足してしまい、ホームが3面に見えていた (利用者の指摘)。 */
    else if (stationName === "芦屋") {
        yPositions = [upOutY - 28, upOutY, upInY, downInY, downOutY, downOutY + 28];
    }
    else if (stationName === "摩耶") {
        yPositions = [upOutY - 28, upOutY, upInY, downInY, downOutY];
    }
    else if (stationName === "神戸") {
        yPositions = [upOutY - 28, upOutY, upInY, downInY, downOutY];
    }
    else if (stationName === "近江八幡") {
        /* 配線略図 PDF: 下り本線と下りの着発線に島式ホーム、上り本線に単式ホーム。
           上り本線の内側 (上下本線のあいだ) に待避線 (ホーム無し)。 */
        yPositions = [upOutY + (downOutY - upOutY) * 0.15, upOutY, downOutY, downOutY + 30];
    }
    else if (stationName === "向日町操") {
        /* ★向日町操は旅客駅ではない。吹田総合車両所京都支所 (向日町) の出入口で、
             本線4線のそばに、車両所へ入る・車両所から出る着発線が上り2線・下り2線並ぶ
             (配線略図 694 を拡大して読んだもの。向日町方で本線と着発線が渡り線でつながり、
             その先で車両所の留置線に分かれる)。ホームは無い。
           ラベルの並びは ["上外","上り着発1","上り着発2","上内","下内","下外","下り着発1","下り着発2"]。 */
        yPositions = [upOutY, upOutY - 30, upOutY - 60, upInY, downInY, downOutY, downOutY + 30, downOutY + 60];
    }
    else if (stationName === "山崎") {
        yPositions = [upOutY, upInY, downInY, downOutY, downOutY + 35];
    }
    else if (stationName === "大阪") {
        /* 3〜11番のりば (配線略図 スクリーンショット(697).png)。
           南 (画面の上) から 3・4 | 5・6 | 7・8 | 9・10 | 11 の順に並ぶ。
             5番 … 下り外側線 (列車線)。新快速・快速
             6番 … 下り内側線 (電車線)。普通
             7番 … 上り内側線 (電車線)。普通
             8番 … 上り外側線 (列車線)。新快速・快速
             3・4番 … 5番のさらに南。JR宝塚線(下り)・特急・朝夕の優等。
                       (下り外から入る。下り内からは5番へ渡れるが4番へは渡れない。大阪高画質.png)
             9・10・11番 … 8番のさらに北。JR宝塚線(上り)・特急・朝夕の優等。
                       (上り外から入る。上り内からは8番へ渡れる。大阪高画質.png)
           ★以前は 9番を7番と8番のあいだ、4番を5番と6番のあいだに描いていた
             (電車線の2本目のレーンとして持っていたため)。実物の並びと違い、
             番線の表示が食い違っていた。いまは実物どおりの位置に置き、
             どの線路からどの番線へ入れるかは進路の表 (STATION_ROUTES) で決める
             (上り側・下り側でレーンを共有する。尼崎と同じ形)。 */
        yPositions = [upOutY, upOutY - 18, upOutY - 36, upOutY - 54,
                      upInY,
                      downInY,
                      downOutY, downOutY + 18, downOutY + 36];
    }
    else if (stationName === "尼崎") {
        /* 上から 9番 (ホームの無い通過線) / 8番 … 1番。
           上り外 9,8 / 上り内 7,6,5 / 下り内 4,3 / 下り外 2,1 */
        yPositions = [upOutY - 22, upOutY + 8,
                      upInY - 22, upInY, upInY + 22,
                      downInY - 10, downInY + 20,
                      downOutY - 10, downOutY + 20];
    } 
    else if (stationName === "西明石") {
        yPositions.push(upOutY - 15);
        yPositions.push(upInY - 15);
        yPositions.push(upInY + 15);
        yPositions.push(downInY - 15);
        yPositions.push(downInY + 15);
        yPositions.push(downOutY + 15);
    } 
    else if (stationName === "京都") {
        yPositions = [upOutY-20, upOutY+10, upInY-10, upInY+20, downInY-20, downInY+10, downOutY-10, downOutY+20];
    }
    else if (stationName === "高槻") {
        /* ★高画質の配線略図 (スクリーンショット(755).png) で並べ直した (2026-10)。
             内側線のホームは上下1線ずつ (3番・4番)。外側線は本線と、本線から分かれて戻る着発線の2本ずつで、
             下り外 … 1番 (本線)・2番 (着発線) / 上り外 … 6番 (本線)・5番 (着発線)。
             以前は内側線に2本ずつ置き、下り側に実在しない「下待」が2本できていた。
           ラベルの並びは ["6","5","4","3","2","1"]。 */
        yPositions = [upOutY-15, upOutY+15, upInY, downInY, downOutY-15, downOutY+15];
    }
    else if (stationName === "草津") {
        /* 配線略図 (スクリーンショット(759).png。左 = 栗東方、上 = 下り側)。
             下り外 … 3番・下り通過線 (ホーム無し)・2番 (草津線と共用の島式の外側)
             下り内 … 4番 / 上り内 … 5番 / 上り外 … 6番・上り通過線 (ホーム無し)
           草津線の1番 (京都方が行き止まり) はこの線路図の範囲外 (草津線を持たない)。
           ラベルの並びは ["上通","6","5","4","3","下通","2"]。 */
        // ★1番 (草津線。京都方が行き止まり) を足した (草津線のホームを本線と共有。利用者の指摘 2026-12)
        yPositions = [upOutY-18, upOutY+8, upInY, downInY, downOutY-18, downOutY+8, downOutY+30, downOutY+52];
    }
    else if (stationName === "野洲") {
        /* 配線略図 (スクリーンショット(760).png。左 = 篠原方、上 = 下り側)。
             1番 … 下り本線 (単式) / 2番 … 中線 (両端で上下本線につながる。島式) /
             3番 … 上り本線 (島式) / 上待 … 上り本線の外側の待避線 (ホーム無し)。
           ★以前は待避線を下り側に置いていた。ラベルの並びは ["上待","3","2","1"]。 */
        yPositions = [upOutY - 30, upOutY, upOutY + (downOutY - upOutY) * 0.15, downOutY];
    }
    else if (stationName === "新大阪") {
        /* ★以前は「上り外の少し上から 35 ずつ下へ」という並べ方だった。
           この関数は 4本の線路の縦位置を引数で受け取る作りなので、
           35 という決め打ちの間隔では、11本ぜんぶが上り外に属する
           ことになってしまう (番線と線路の対応表 stationLaneMap も、
           線路図の取付線も、すべて上り外に集まっていた)。
           実際の新大阪は 上り2面4線＋下り2面4線＋おおさか東線 なので、
           4本の線路にそれぞれ割り当てる。
             上り外 … 上通 / 10 / 9
             上り内 … 8 / 7 / 6
             下り内 … 5 / 4 / 3
             下り外 … 2 / 1 (おおさか東線ホーム側) */
        /* ★2026-12 に実物の番号に直した (Wikipedia「新大阪駅」2023-03-18 改正以降ののりば。docs/research/osaka-higashi.md)。
             1 … おおさか東線 放出・久宝寺方面 / はるか・くろしお 京都方面 (梅田貨物線から上り線へ)
             2 … くろしお 白浜・新宮方面 (おおさか東線の一部)
             3 … はるか 関西空港方面 / おおさか東線 大阪方面 (梅田貨物線の下り)
             4 … サンダーバード・ひだ (上り特急) / 5・6 … JR京都線 茨木・高槻・京都方面
             7 … JR宝塚線方面 / 8 … JR神戸線方面 / 9 … スーパーはくと / 10 … こうのとり
           1〜3番は梅田貨物線・おおさか東線のホームで、上り線の外側 (画面の上) にある。
           線路図の上り外 … 1 / 2 / 3 / 4 / 上通、上り内 … 5 / 6、下り内 … 7 / 8、下り外 … 9 / 10。
           おおさか東線・梅田貨物線の線路 (Higashi_*・UmedaN_*) の新大阪のブロックは、上り外のブロックと同じレーンを使う
           (MERGED_STATIONS の mainKey) */
        yPositions = [upOutY - 66, upOutY - 44, upOutY - 22, upOutY, upOutY + 22,
                      upInY - 13, upInY + 13,
                      downInY - 13, downInY + 13,
                      downOutY - 13, downOutY + 13];
    }
    else if (["舞子","垂水","須磨","甲南山手","さくら夙川","西宮","摩耶","朝霧","須磨海浜公園","新長田","JR総持寺","島本","桂川","東姫路","御着","塩屋"].includes(stationName)) {
        if (rule.lanes.length === 6) { 
         yPositions = [upOutY, upInY-28, upInY, downInY, downInY+28, downOutY];
        } else if (rule.lanes.length === 4) {
         yPositions = [upOutY, upInY, downInY, downOutY];
        } else if (stationName === "東姫路" || stationName === "御着") {
         /* 姫路口は複線なので内側線が無い。上り線・下り線に割り当てる。
            (以前は内側線の座標を使っていて、存在しない線路に
             番線が付いていた) */
         yPositions = [upOutY, downOutY];
         if (rule.lanes.length > 2) yPositions.push(upOutY - 28);
        }
    } 
    else if (["大津京", "おごと温泉", "堅田", "近江舞子", "安曇川", "近江今津", "永原", "新三田", "放出", "住道", "四条畷"].includes(stationName)) {
        // ★湖西線・福知山線の待避可能駅 (2面4線)
        yPositions = [upOutY - 15, upOutY + 15, downOutY - 15, downOutY + 15];
    }
    else if (["塚口", "宝塚", "川西池田"].includes(stationName)) {
        /* ★福知山線の2面3線 (配線略図 PDF hukuchiyamatakaradukakougashitu.pdf。2026-10)
             下り本線 (単式) 1番 / 上り本線と、上り本線に両端でつながる中線・着発線 (島式) 2・3番。
             宝塚・川西池田は以前 2面4線、道場は 2面3線 にしていたが、図では 宝塚・川西池田 は3線、道場 は2線 */
        yPositions = [upOutY - 15, upOutY + 15, downOutY];
    }
    else if (["唐崎", "比叡山坂本", "小野", "和邇", "蓬莱", "志賀", "比良", "北小松", "近江高島", "新旭", "近江中庄", "マキノ", "三田", "道場", "武田尾", "西宮名塩", "生瀬", "中山寺", "北伊丹", "伊丹", "猪名寺", "加島", "御幣島", "海老江", "新福島", "北新地", "大阪天満宮", "大阪城北詰", "鴫野", "京橋",
              "鴻池新田", "野崎", "忍ケ丘", "寝屋川公園", "星田", "河内磐船", "津田", "藤阪", "長尾",
              "松井山手", "大住", "JR三山木", "祝園"].includes(stationName)) {
        // ★湖西線・福知山線・東西線の待避なし駅 (2面2線)
        yPositions = [upOutY, downOutY];
    }
    else {
        let stIdx = STATION_MAP[stationName];
        /* 複線区間 (草津から東 / 西明石から西) は内側線が無いので、
           番線はすべて上り線・下り線の2本に割り当てる。
           ★以前は西明石から西も複々線として扱っていたため、
             加古川・大久保などの番線が「存在しない内側線」に
             割り当てられていた。 */
        if (stIdx !== undefined &&
            (stIdx > STATION_MAP["草津"] || stIdx < STATION_MAP["西明石"])) {
        // 複線区間のホーム配置
        if (rule.lanes.length === 1) yPositions = [upOutY];
        else if (rule.lanes.length === 2) yPositions = [upOutY, downOutY];
        /* 中線 (上下どちらからも使える真ん中の線) は、上り線の2本目として持つ。
           ★以前は内側線の座標 (upInY) を借りていたが、複線区間に内側線は
             存在しないため、番線が「線路の無い所」に割り当てられていた。 */
        else if (rule.lanes.length === 3) yPositions = [upOutY, upOutY + 40, downOutY];
        else {
            // 米原・長浜・敦賀などの大規模駅
            let half = Math.ceil(rule.lanes.length / 2);
            for(let i=0; i<half; i++) yPositions.push(upOutY + (i*28) - 28);
            for(let i=half; i<rule.lanes.length; i++) yPositions.push(downOutY + ((i-half)*28) - 14);
        }
        } else {
        // 複々線区間のホーム配置
        if (rule.lanes.length >= 1) yPositions.push(upOutY);
        if (rule.lanes.length >= 2) yPositions.push(upInY);
        if (rule.lanes.length >= 3) yPositions.push(downInY);
        if (rule.lanes.length >= 4) yPositions.push(downOutY);
        }
    }


    return yPositions;
}

/* ------------------------------------------------------------------ 線路ごとのレーン数

   ■ なぜ1か所に出したか
     「この駅のこの線路は何本のレーンを持つか」は、これまで
     TrackManager.initBlocks() の中に if の連なりで書かれていた。
     いっぽう番線の縦位置 (stationLaneBaseYs) は別に書かれていて、
     両者が食い違っていた駅が 86駅中 23駅あった。

     食い違うと、次のような壊れ方をする。
       ・番線の定義のほうが多い (神戸・甲子園口・茨木・草津)
         → 縦位置の無い番線が黙って捨てられ、そのレーンに入った列車は
           「線路の描かれていない高さ」に描かれる。
       ・レーンのほうが多い (高槻・西明石・尼崎・米原など)
         → 余ったレーンが「上待」「下待」として自動で足されるが、
           そこにも線路が描かれないので、やはり列車だけが宙に浮く。
     どちらも、その列車の表示が別の番線の札や列車と重なる原因になる。
     (実測: 草津で列車表示どうしが 1248px² 重なっていた)

   ■ 直し方
     レーン数をここ1か所に置き、TrackManager も線路図も同じ値を見る。
     そのうえで stationLaneSlots() が「実際にあるレーンぜんぶ」の
     縦位置を返すようにして、線路の無い所に列車が出ないようにした。 */

const STATION_LANES_2 = ["京都", "尼崎", "西明石", "姫路", "高槻", "加古川", "宝殿",
    "草津", "野洲", "河瀬", "安土", "米原", "長浜", "近江塩津", "敦賀"];

/* ------------------------------------------------------------------ 駅が属する線区

   ■ 何を直すためのものか
     湖西線・JR宝塚線・JR東西線の駅は、本線と同じインデックス空間を
     共有している (js/03-stations.js の STATION_MAP を参照)。
     そのため、内側線 (電車線) があるかどうかを
     「インデックスが西明石〜草津のあいだか」だけで判定していた
     stationMainLaneCount() が、分岐線の駅にも内側線があると答えていた。

     結果、次の27駅に「実在しない番線」が2本ずつ生えていた。
       JR東西線   加島・御幣島・海老江・新福島・北新地・
                  大阪天満宮・大阪城北詰・京橋・鴫野・放出
       JR宝塚線   新三田・三田・道場・武田尾・西宮名塩・生瀬・宝塚・
                  中山寺・川西池田・北伊丹・伊丹・猪名寺・塚口
       湖西線     大津京・唐崎・比叡山坂本・おごと温泉
     stationLaneSlots() が余ったレーンを「上待」「下待」として
     自動で足すため、実際には1面2線しかない 大阪天満宮・大阪城北詰 が
     4番線あるように表示されていた。
     (配線略図 スクリーンショット(711).png のとおり、JR東西線の
      大阪城北詰〜海老江はいずれも島式1面2線)

     さらに TrackManager が持つレーン数 (上下1本ずつ) と食い違うので、
     「線路の無い番線」と「番線の無い線路」が同時に生まれていた。

   ■ 直し方
     駅がどの線区に属するかを1か所で引けるようにして、
     分岐線の駅は上り線・下り線の2本だけを持つようにする。
     レーン数は番線の書き起こし (stationLaneBaseYs) から数えるので、
     TrackManager・線路図・番線の対応表がすべて同じ値を見る。 */
const BRANCH_LINE_OF = {};
(function () {
    const add = (map, line) => {
        for (const k in map) {
            const n = map[k];
            // 尼崎・山科・近江塩津は本線と共用の駅なので本線として扱う
            if (n === "尼崎" || n === "山科" || n === "近江塩津") continue;
            BRANCH_LINE_OF[n] = line;
        }
    };
    BRANCH_LINES.forEach(L => { if (!L.isNew) add(L.stations, L.key); });
    /* 新しい線区の駅は、まだどの線区にも入っていない駅名だけを入れる。
       本線の駅 (大阪・新大阪・草津・京都) と、東西線・学研都市線の駅 (京橋・鴫野・放出・木津) はそのまま。
       2つ以上の新しい線区にある駅 (天王寺・新今宮・久宝寺・西九条 …) は、下の順の先の線区にする
       (BRANCH_LINES の並びは段の順なので、ここで決めた順で引く。車両の受け持ち (js/06-fleet.js) などがこの線区を見る) */
    const ORDER = ["loop_e", "loop_w", "hanwa", "sakurajima", "yamatoji", "kanku", "higashi", "nara", "hagoromo",
                   "umeda_n", "umeda_s", "kusatsu"];
    BRANCH_LINES.slice().sort((a, b) => (ORDER.indexOf(a.key) + 1 || 99) - (ORDER.indexOf(b.key) + 1 || 99)).forEach(L => {
        if (!L.isNew) return;
        for (const k in L.stations) {
            const n = L.stations[k];
            if (BRANCH_LINE_OF[n] || STATIONS.some(s => s.name === n && !s.branchOnly)) continue;
            BRANCH_LINE_OF[n] = L.key;
        }
    });
})();

/* 草津線のホームの札 (草津 1・2番)。草津線の線路の駅として扱う (番線の共有 STATION_SHARED_LANES を草津線の線路に効かせる) */
if (BRANCH_LINE_BY_KEY.kusatsu) BRANCH_LINE_OF["草津 草津線"] = "kusatsu";
/* 奈良線の京都のホームの札 (京都 8〜10番)。奈良線の線路の駅として扱う (Super-TID で奈良線の帯に番線と列車を描く) */
if (BRANCH_LINE_BY_KEY.nara) BRANCH_LINE_OF["京都 奈良線"] = "nara";

/* 2026-12 に足した線区の駅の番線 (仮)。その線区だけの駅に、上り線 (_Up)・下り線 (_Down) の2線を置く。
   ★provisional … 配線図を取り込んだら、ほかの駅と同じ書き方の表に置きかえる (README の「新線の配置と残り作業」) */
for (const n in BRANCH_LINE_OF) {
    const L = BRANCH_LINE_BY_KEY[BRANCH_LINE_OF[n]];
    if (!L || !L.isNew || STATION_PLATFORM_RULES[n]) continue;
    STATION_PLATFORM_RULES[n] = { labels: ["1", "2"], lanes: [true, true], provisional: true };
}

/** その駅が属する分岐線 ("kosei"/"fukuchi"/"tozai"/"ako")。本線の駅なら null。 */
function stationBranchLine(name) { return BRANCH_LINE_OF[name] || null; }

/**
 * 分岐線の駅の、上り線・下り線それぞれのレーン数。
 * 番線の書き起こし (stationLaneBaseYs) を数えて決めるので、
 * 「番線の数」と「線路の数」が必ず一致する。
 */
const _branchLaneCache = {};
function stationBranchLanes(name) {
    const hit = _branchLaneCache[name];
    if (hit) return hit;
    if (MERGED_TABLES[name]) return (_branchLaneCache[name] = mergedSideCount(name));
    const rule = STATION_PLATFORM_RULES[name];
    let up = 1, down = 1;
    if (rule) {
        const K = 1000;
        // 分岐線の駅は stationLaneBaseYs が上り線(0)・下り線(K) に割り当てる
        const base = stationLaneBaseYs(name, 0, K, 2 * K, 3 * K);
        let u = 0, d = 0;
        for (let i = 0; i < base.length && i < rule.labels.length; i++) {
            if (_trackOfVirtual(base[i]) <= 1) u++; else d++;
        }
        if (u + d > 0) { up = Math.max(1, u); down = Math.max(1, d); }
        /* 上下で番線を共有する駅 (単線区間の駅) は、実際の本数だけ持つ。
           共有しない駅は上下1本ずつが最低。 */
        if (STATION_SHARED_LANES[name] === "all" && u + d > 0) { up = u; down = d; }
    }
    const out = { up: up, down: down };
    _branchLaneCache[name] = out;
    return out;
}

/** その駅・その線路のレーン数 (本線のみ。0 ならその線路はその駅に無い) */
function stationMainLaneCount(stName, trackId) {
    // 1つの駅にした乗り換え駅の番線の表 (MERGED_TABLES) … _Up の側の番線は上り外、_Down の側は下り外
    if (MERGED_TABLES[stName]) {
        const c = mergedSideCount(stName);
        return trackId === "Up_Out" ? c.up : trackId === "Down_Out" ? c.down : 0;
    }
    const idx = STATION_MAP[stName];
    const isInner = (trackId === "Up_In" || trackId === "Down_In");

    /* ★分岐線 (湖西線・JR宝塚線・JR東西線) の駅は上下1線ずつの複線。
       本線とインデックスを共有しているので、インデックスだけで
       内側線の有無を決めるとここに内側線が生えてしまう。 */
    const branch = stationBranchLine(stName);
    if (branch) {
        if (isInner) return 0;
        const n = stationBranchLanes(stName);
        return (trackId === "Up_Out") ? n.up : n.down;
    }

    // 内側線 (電車線) があるのは複々線の西明石〜草津だけ
    if (isInner && (idx === undefined ||
        idx < STATION_MAP["西明石"] || idx > STATION_MAP["草津"])) return 0;

    if (stName === "大阪") {
        /* 3〜11番のりば。番線と線路の対応 (配線略図 スクリーンショット(697).png)
             上り外 (列車線) … 8・9・10・11番
             上り内 (電車線) … 7番
             下り内 (電車線) … 6番
             下り外 (列車線) … 5・4・3番
           ★上り側・下り側でレーンを共有する (STATION_SHARED_LANES)。
             電車線の列車も 9番・4番へ渡り線で入れる (STATION_ROUTES)。 */
        if (trackId === "Up_Out") return 4;     // 8・9・10・11番
        if (trackId === "Up_In") return 1;      // 7番
        if (trackId === "Down_In") return 1;    // 6番
        return 3;                               // Down_Out 5・4・3番
    }
    if (stName === "尼崎") {
        /* 島式4面8線 ＋ 北側の通過線 (9番)。
             上り外 … 9 (通過線) ・8
             上り内 … 7 (宝塚線・東西線) ・6・5
             下り内 … 4・3
             下り外 … 2・1 */
        if (trackId === "Up_In") return 3;
        return 2;
    }
    if (stName === "新大阪") {
        /* 11番線。上り外 = 1・2・3 (梅田貨物線・おおさか東線のホーム)・4・上通、上り内 = 5・6、下り内 = 7・8、下り外 = 9・10
           (stationLaneBaseYs の新大阪を参照) */
        return (trackId === "Up_Out") ? 5 : 2;
    }
    /* 向日町操は吹田総合車両所京都支所の出入口 (旅客駅ではない)。
       本線4線と、外側線のそばの着発線 上り2線・下り2線 (694)。
       (js/05-track-manager.js もこの値を使う) */
    if (stName === "向日町操") return (trackId === "Up_Out" || trackId === "Down_Out") ? 3 : 1;
    // 高画質の配線略図で読み直した駅 (2026-10)。内側線は1線ずつ、外側線は着発線・通過線を含めた本数
    if (stName === "高槻") return isInner ? 1 : 2;
    if (stName === "草津") return isInner ? 1 : (trackId === "Down_Out" ? 4 : 2);   // 下り外 … 3・下通・2・1 (1 は草津線)
    if (stName === "野洲") return trackId === "Up_Out" ? 3 : 1;
    if (stName === "西宮" || stName === "茨木") return isInner ? 1 : 2;
    if (stName === "摩耶") return isInner ? 1 : (trackId === "Up_Out" ? 2 : 1);
    if (stName === "神戸") return isInner ? 1 : (trackId === "Up_Out" ? 2 : 1);
    if (stName === "安土") return trackId === "Up_Out" ? 2 : 1;          // 中線 (2番) は上り側に置く。下り側の待避線は無い
    if (stName === "近江八幡") return 2;
    if (STATION_LANES_2.indexOf(stName) >= 0) return 2;
    if (stName === "能登川" && trackId.indexOf("Up") === 0) return 2;
    if (stName === "近江八幡" && trackId.indexOf("Down") === 0) return 2;
    if (stName === "芦屋") return isInner ? 1 : 2;                         // 外側線 = 通過線＋4番/1番、内側線 = 3番/2番
    if (stName === "須磨" && isInner) return 2;
    if (stName === "大久保") return 2;
    /* ★ひめじ別所・鷹取・西大路の外側線の2本目 (貨物の待避線) はやめた。
         姫路貨物駅・神戸貨物ターミナル・京都貨物駅は、旅客駅とは別の
         貨物ターミナル (FREIGHT_TERMINALS) として持つ。 */
    /* 配線略図 (スクリーンショット(692).png など) にある待避線。
       外側線の外側に、駅の前後で本線から分かれて戻る線がある。 */
    if (["膳所", "石山"].indexOf(stName) >= 0 && trackId.indexOf("Out") >= 0) return 2;
    if (["摩耶", "西宮", "茨木"].indexOf(stName) >= 0) return 2;
    return 1;
}

/**
 * その駅の、本線4線ぶんのレーン数。
 *
 * ★書き起こした番線 (stationLaneBaseYs) のほうが多い線路は、そちらに合わせる。
 *   例: 御着・東加古川・土山は「3番/2番/1番」の3面で、
 *       上り線に2本 (本線＋中線) が要る。レーンを1本しか作らないと、
 *       中線の番線が行き場を失い、線路の描かれていない高さに
 *       列車が出ることになる。番線の定義のほうが実物に近いので、
 *       線路の本数をそちらへ合わせる。
 */
function stationTrackLanes(stName) {
    const out = {};
    STATION_TRACK_ORDER.forEach(tid => { out[tid] = stationMainLaneCount(stName, tid); });
    const rule = STATION_PLATFORM_RULES[stName];
    if (!rule) return out;
    const K = 1000;
    const base = stationLaneBaseYs(stName, 0, K, 2 * K, 3 * K);
    const cnt = { Up_Out: 0, Up_In: 0, Down_In: 0, Down_Out: 0 };
    for (let i = 0; i < base.length && i < rule.labels.length; i++) {
        cnt[STATION_TRACK_ORDER[_trackOfVirtual(base[i])]]++;
    }
    STATION_TRACK_ORDER.forEach(tid => {
        // その駅に無い線路 (複線区間の内側線) は増やさない
        if (out[tid] === 0) return;
        if (cnt[tid] > out[tid]) out[tid] = cnt[tid];
    });
    return out;
}

/* ------------------------------------------------------------------ 番線のレーン

   実際にあるレーンぜんぶについて
     y        … 縦位置
     label    … 番線名
     platform … ホームがあるか
     track    … どの線路に属するか
   を返す。書き起こした番線 (stationLaneBaseYs) が足りないときは、
   残りの番線名を順に割り当て、それでも足りなければ待避線として足す。
   足す位置は「その線路の外側」で、線路図でもそこに線路を描く。 */

const _stationSlotShape = {};      // 駅名 -> [{track, base, order}] (縦位置以外)

/** 目印の座標 (0/1000/2000/3000) で1回だけ調べた、レーンの構成 */
function _stationSlotShapeOf(stationName) {
    const hit = _stationSlotShape[stationName];
    if (hit) return hit;
    const rule = STATION_PLATFORM_RULES[stationName];
    if (!rule) return [];
    const K = 1000;
    const base = stationLaneBaseYs(stationName, 0, K, 2 * K, 3 * K);
    const counts = stationTrackLanes(stationName);
    const used = { Up_Out: 0, Up_In: 0, Down_In: 0, Down_Out: 0 };
    const shape = [];

    // 1. 書き起こした番線を、属する線路に割り当てる
    for (let i = 0; i < base.length && i < rule.labels.length; i++) {
        const tid = STATION_TRACK_ORDER[_trackOfVirtual(base[i])];
        shape.push({ track: tid, label: rule.labels[i], platform: !!rule.lanes[i],
                     base: base[i], order: 0, defined: true });
        used[tid]++;
    }

    /* 2. 空いているレーンを埋める。
          まだ使っていない番線名があればそれを当て、無ければ待避線にする。
          ★ここで当てる番線名の割り当ては、配線略図をまだ写していない駅
            (tools/check_topology.js 参照) では並び順までは保証できない。
            それでも「番線名が消える」「線路の無い所に列車が出る」よりは
            実物に近い。写した駅から順に stationLaneBaseYs へ移していく。 */
    let next = base.length;
    STATION_TRACK_ORDER.forEach(tid => {
        let n = 0;
        while (used[tid] < (counts[tid] || 0)) {
            n++;
            let label, plat;
            if (next < rule.labels.length) {
                label = rule.labels[next]; plat = !!rule.lanes[next]; next++;
            } else {
                label = (tid.indexOf("Up") === 0 ? "上待" : "下待") + (n > 1 ? n : "");
                plat = false;
            }
            shape.push({ track: tid, label: label, platform: plat,
                         base: null, order: n, defined: false });
            used[tid]++;
        }
    });

    _stationSlotShape[stationName] = shape;
    return shape;
}

/**
 * その駅の、実際にあるレーンぜんぶの縦位置。
 * 4本の基準線の縦位置を渡すと [{y, label, platform, track, index}] を返す。
 * index は STATION_PLATFORM_RULES.labels の番号 (自動で足した待避線は -1)。
 */
function stationLaneSlots(stationName, upOutY, upInY, downInY, downOutY) {
    const rule = STATION_PLATFORM_RULES[stationName];
    if (!rule) return [];
    const shape = _stationSlotShapeOf(stationName);
    const base = stationLaneBaseYs(stationName, upOutY, upInY, downInY, downOutY);
    const anchor = { Up_Out: upOutY, Up_In: upInY, Down_In: downInY, Down_Out: downOutY };
    /* 外側へずらす幅。4本の線路の全幅に対する割合で決めるので、
       旅客向け画面 (間隔120px) でも Super-TID (間隔を縮めている) でも
       同じ見え方になる。 */
    const step = (Math.abs(downOutY - upOutY) || 120) / 12;
    const outward = (tid) => (tid === "Up_Out") ? -1 : 1;

    const out = [];
    let bi = 0;
    shape.forEach(sh => {
        let y;
        if (sh.defined) { y = base[bi]; bi++; }
        else y = anchor[sh.track] + outward(sh.track) * step * sh.order;
        const li = rule.labels.indexOf(sh.label);
        out.push({ y: y, label: sh.label, platform: sh.platform, track: sh.track,
                   index: sh.defined ? (out.length) : (li >= 0 ? li : -1) });
    });
    return out;
}

/**
 * その駅の「番線が並ぶ縦位置」。
 * 実際にあるレーンぜんぶぶんを、STATION_PLATFORM_RULES.labels と同じ並びで返す。
 * (labels より多い場合、余りは自動で足した待避線)
 */
function stationLaneYPositions(stationName, upOutY, upInY, downInY, downOutY) {
    return stationLaneSlots(stationName, upOutY, upInY, downInY, downOutY).map(s => s.y);
}

/* ------------------------------------------------------------------ 番線の対応表

   ■ 何を解決するか
     STATION_PLATFORM_RULES.labels は「駅全体で上から下へ並べた番線」で、
     並びは stationLaneYPositions() が返す位置と同じ順になっている。
     いっぽうシミュレーションの在線は「線路ID ごとのレーン」で持っている。

     画面側はこの2つを突き合わせずに rule.labels[レーン番号] と引いていたため、
     どの線路でも labels[0] になり、4本の線路すべてが「1番線」と表示されていた。
     発車標は (lane + 1) という、配線とまったく関係のない数字を出していた。

     ここで (駅, 線路ID, レーン番号) → 番線 の対応表を1か所で作り、
     Super-TID の線路図・駅の在線表・列車情報・発車標が
     すべて同じ配線データを見るようにする。

   ■ どうやって対応づけるか
     stationLaneYPositions() に、4本の線路の目印として
     離れた数値 (0 / 1000 / 2000 / 3000) を渡す。
     戻ってきた値を 1000 で割れば、その番線がどの線路に属するかが分かる。
     同じ線路に複数あるときは、labels の並び順がそのままレーン番号になる。
     (例: 石山の上り外は [0]="4"番線, [4]="上待"=待避線 の2レーン)
*/
const STATION_TRACK_ORDER = ["Up_Out", "Up_In", "Down_In", "Down_Out"];
const _stationLaneMapCache = {};

/** 仮想座標 (0/1000/2000/3000 を目印に渡したときの戻り値) から線路IDを引く */
function _trackOfVirtual(v) {
    let k = Math.round(v / 1000);
    if (k < 0) k = 0;
    if (k > 3) k = 3;
    return k;
}

/**
 * その駅の 線路ID → [{label, platform, virt}] (レーン番号順)。
 *
 *   label    … 番線名 ("4" / "上待" など)
 *   platform … ホームがあるか
 *   virt     … 縦位置の仮想座標 (上り外=0, 上り内=K, 下り内=2K, 下り外=3K)
 *   index    … STATION_PLATFORM_RULES[駅].labels の何番目か
 *               (自動で足した待避線は -1)。
 *               ★線路図はこの番号で縦位置を引く。以前は入れていなかったので、
 *                 Super-TID の laneY() が必ず「線路の定位置から18pxずつ」という
 *                 代替の計算に落ちていた。そのため大きな駅では
 *                 列車が番線と違う高さに描かれ、表示どうしも重なっていた。
 *
 * シミュレーションのレーン数のほうが多い駅では、余ったレーンを
 * 待避線 (副本線) として自動で足す。配線略図でも、これらの駅の
 * 外側線には駅の前後で分かれて戻る待避線が描かれている。
 * こうすることで「番線名の付いていないレーン」が無くなり、
 * 線路図・駅の在線表・列車情報・発車標がすべて同じ配線を見る。
 */
function stationLaneMap(stationName, trackMgr) {
    const cached = _stationLaneMapCache[stationName];
    if (cached) return cached;
    const out = { Up_Out: [], Up_In: [], Down_In: [], Down_Out: [] };
    if (!STATION_PLATFORM_RULES[stationName]) return out;

    /* ★レーンの構成は stationLaneSlots() が1か所で決める。
       以前はここで独自に待避線を足していたので、線路図が描く位置と
       この表が食い違うことがあった。 */
    const K = 1000;
    const slots = stationLaneSlots(stationName, 0, K, 2 * K, 3 * K);
    slots.forEach((sl, i) => {
        out[sl.track].push({
            label: sl.label, platform: sl.platform, virt: sl.y,
            index: i,                    // stationLaneSlots の並びでの番号
            side: !sl.platform           // ホームの無い側線か
        });
    });
    _stationLaneMapCache[stationName] = out;
    return out;
}

/**
 * その駅の番線が「どの線路に属するか」を、labels と同じ並びで返す。
 *
 * 線路図で番線を描くとき、その番線を本線のどの線につなげばよいかを
 * 知る必要がある。stationLaneMap() は線路IDごとに分けた表を作るが、
 * 「labels の i 番目はどの線路か」を直接引ける形が無かったので用意した。
 * (Super-TID の線路図が、待避線を「いちばん近い線路」につないでいたため、
 *  上り待避線が下り線につながって見えることがあった)
 *
 * 戻り値は STATION_PLATFORM_RULES[stationName].labels と同じ長さの配列で、
 * 中身は "Up_Out" / "Up_In" / "Down_In" / "Down_Out" のいずれか。
 */
const _stationLaneTrackCache = {};
function stationLaneTracks(stationName) {
    const cached = _stationLaneTrackCache[stationName];
    if (cached) return cached;
    if (!STATION_PLATFORM_RULES[stationName]) return [];
    const K = 1000;
    const out = stationLaneSlots(stationName, 0, K, 2 * K, 3 * K).map(sl => sl.track);
    _stationLaneTrackCache[stationName] = out;
    return out;
}

/* ------------------------------------------------------------------ 駅の進路

   ■ なぜ必要か
     これまでは「その駅のその線路のレーンなら、どれでも使える」という
     扱いだった。実際の駅は、番線と線路のつながりが決まっていて、
     どの番線からどの線へ出られるか・どの線からどの番線へ入れるかは
     転てつ器の配線で限られている。
     そこを見ていなかったため
       ・下り外側線から到着した列車が、つながっていない番線に入る
       ・その番線から出られない線へ発車する
       ・引上線につながっていない番線の列車が折り返す
     という、線路の上ではあり得ない動きが起きていた。

   ■ 書き方
     arrive … その線路から「入れる」番線 (到着)
     depart … その番線から「出られる」線路 (発車)
     drawUp … 引上線。from に書いた番線からしか入れない。

     番線は STATION_PLATFORM_RULES の labels と同じ文字で書く。
     ここに無い駅は、これまでどおり制限なし (その線路のレーンならどれでも)。

   ■ 元にした資料
     尼崎 … 配線略図 スクリーンショット(709).png / (711).png
     大阪 … 配線略図 スクリーンショット(697).png
     京都 … 配線略図 スクリーンショット(693).png / (680).png
*/
const STATION_ROUTES = {
    /* 甲子園口 (698)。折返線 (2番) は下り内から入り、上り内へ出る (西宮方は行き止まり)。
       下り外 (下外) はホームの無い通過線。 */
    "甲子園口": {
        arrive: { Down_Out: ["下外"], Down_In: ["1", "2"], Up_In: ["3"], Up_Out: ["4"] },
        depart: { Down_Out: ["下外"], Down_In: ["1"], Up_In: ["3", "2"], Up_Out: ["4"] }
    },

    /* 尼崎。島式4面8線 ＋ 北側の通過線 (9番)。
         外側線 … 1番 (下り) / 8番 (上り)
         内側線 … 4番 (下り) / 5番 (上り)
         JR宝塚線・JR東西線 … 2番 (下り) / 7番 (上り) */
    "尼崎": {
        arrive: {
            Down_Out:    ["1", "2"],
            Tozai_Down:  ["2", "3", "4"],
            Down_In:     ["3", "4"],
            Up_Out:      ["9", "8"],
            Fukuchi_Up:  ["9", "8", "7", "6"],
            Up_In:       ["7", "6", "5"]
        },
        depart: {
            Down_Out:      ["1", "2"],
            Fukuchi_Down:  ["2", "3"],
            Down_In:       ["2", "3", "4"],
            Up_Out:        ["9", "8", "7"],
            Tozai_Up:      ["7", "6", "5"],
            Up_In:         ["6", "5"]
        },
        /* 西側 (塚本方) の引上線。配線略図のとおり 4番・5番だけにつながる。 */
        drawUp: [{ label: "西引上線", from: ["4", "5"], side: "W" }]
    },

    /* 大阪。3〜11番のりば。
         5番 … 下り外側線 (列車線)  新快速・快速
         6番 … 下り内側線 (電車線)  普通
         7番 … 上り内側線 (電車線)  普通
         8番 … 上り外側線 (列車線)  新快速・快速
         3・4番 … 5番の南側 (JR宝塚線 下り・特急・朝夕の優等)
         9・10・11番 … 8番の北側 (JR宝塚線 上り・特急・朝夕の優等) */
    /* ★高画質の配線略図 (大阪高画質.png。左 = 新大阪方、上 = 南) で進路を引き直した (2026-10)。
         新大阪方ののど … 下り外 → 4番の線へ入り、3番・5番へ分かれる。下り内 → 6番、渡り線で5番。
                          (以前は「下り内から4番」としていたが、下り内から4番へ行く渡り線は無い)
                          上りの発車: 7番 → 上り内 / 8番 → 上り内・上り外 / 9〜11番 → 上り外
                          (9番の線から上り内へ渡る片渡りがあるので 9〜11番も上り内へ出られる)
         塚本方ののど   … 上り内 → 7番、8番 (8番⇔7番の渡り線) / 上り外 → 9番、8番・10番・11番。
                          上り内⇔上り外・下り内⇔下り外 はそれぞれ両渡りでつながる */
    /* 芦屋 (698)。4番・1番は外側線 (通過線) と内側線の両方につながる。内側線の快速は 4番・1番で普通を追い越す */
    "芦屋": {
        arrive: { Up_Out: ["4", "上通"], Up_In: ["3", "4"], Down_In: ["2", "1"], Down_Out: ["1", "下通"] },
        depart: { Up_Out: ["4", "上通"], Up_In: ["3", "4"], Down_In: ["2", "1"], Down_Out: ["1", "下通"] }
    },
    "大阪": {
        arrive: {
            Down_Out: ["5", "4", "3"],
            Down_In:  ["6", "5"],
            Up_In:    ["7", "8", "9"],
            Up_Out:   ["8", "9", "10", "11"]
        },
        depart: {
            Down_Out: ["5", "4", "3", "6"],
            Down_In:  ["6", "5", "4", "3"],
            Up_In:    ["7", "8", "9", "10", "11"],
            Up_Out:   ["8", "9", "10", "11"]
        },
        /* 引上線。東海道線のホームの東 (京都方) と西 (神戸方) に1本ずつ。
           大阪環状線のホームの西にも2本あるが、環状線はこの線路図の
           範囲外なので持たない。
           西引上線は、早朝のJR京都線の始発 (宮原から回送で入り、
           ここで方向を変える) と、1時ごろの最終列車の折り返しに使う。 */
        drawUp: [
            /* ★どちらの引上線も内側線 (電車線) 2本のあいだにあり、6番・7番の線とつながる
                 (大阪高画質.png)。以前は東を 8〜11番、西を 3〜7番につないでいた。
                 西引上線は図の右端で切れているが、6番・7番の線から分かれて内側線のあいだを延びる */
            { label: "東引上線", from: ["6", "7"], side: "E" },
            { label: "西引上線", from: ["6", "7"], side: "W" }
        ],
        /* 番線の使い分け (利用者の指摘 12-2)
             ふだん      新快速・快速 = 5番/8番、普通 = 6番/7番
             平日朝ラッシュ・平日17時以降 は 3・4・9・10番も使う */
        /* ★大阪では、JR宝塚線方向へ向きを変えられない。
           宝塚線の列車 (丹波路快速など) が大阪止まりになったときは、
           宮原まで回送して方向を変え、戻ってから宝塚線へ入る。
           詳しくは js/14-train-turnback.js の「大阪での方転」を参照。 */
        noReverseTo: ["Fukuchi_Down", "Fukuchi_Up"]
    },

    /* 相生 (配線略図 スクリーンショット(723)/(725).png)
         1番 … 下り本線 (単式)。赤穂線 播州赤穂方面・山陽本線 上郡方面
         2番 … 中線 (島式)。赤穂線からの上り (姫路方面) はここに入る
         3番 … 上り本線 (島式)。上郡方面からの上り
       赤穂線は1番の線 (下り本線) から竜野方の外で分かれ、上りは中線へ入る。
       赤穂線の上りが3番へ入る進路は無い。 */
    /* 相生の渡り線 (竜野方・有年方の両方)
         竜野方 … 1番↔2番、2番↔3番 がつながる (1番→3番は2番の線を経由)
         有年方 … 2番→1番の線、3番→2番、3番↔1番の線 (赤穂線の分岐より有年寄り)
       赤穂線は1番の線から分かれ、2番からも入れる。3番から赤穂線へは出られない。 */
    "相生": {
        arrive: { Up_Out: ["3", "2"], Ako_Up: ["2", "1"], Down_Out: ["1", "2", "3"], Ako_Down: ["1", "2"] },
        depart: { Up_Out: ["3", "2", "1"], Down_Out: ["1", "2", "3"], Ako_Down: ["1", "2"] }
    },
    /* 網干 (配線略図 スクリーンショット(725).png)
         1番 … 上り本線 (単式)
         2番 … 下り本線 (島式)
         3番 … 折返し線 (島式)。竜野方・姫路方の両方で上下本線につながり、
                網干総合車両所への出入区線もここから分かれる。
       網干止まりの列車・網干始発の列車は主に3番を使う。 */
    "網干": {
        arrive: { Up_Out: ["1", "3", "2"], Down_Out: ["2", "3", "1"] },
        depart: { Up_Out: ["1", "3", "2"], Down_Out: ["2", "3", "1"] }
    },
    /* 英賀保 … 中線 (2番) は両端で上下本線につながる。待避に使う。 */
    "英賀保": {
        arrive: { Up_Out: ["3", "2", "1"], Down_Out: ["1", "2", "3"] },
        depart: { Up_Out: ["3", "2", "1"], Down_Out: ["1", "2", "3"] }
    },
    /* 上郡 … 中線 (2番) が両端で上下本線につながる。山陽本線の西の端 (線路図の範囲)。 */
    "上郡": {
        arrive: { Up_Out: ["1", "2"], Down_Out: ["3", "2", "1"] },
        depart: { Up_Out: ["1", "2", "3"], Down_Out: ["3", "2"] }
    },
    /* 京田辺 (配線略図 スクリーンショット(728).png)
         1番 … 待避線 / 2番 … 本線 / 3番 / 4番 … 4番は木津方が行き止まり
       京田辺〜同志社前・京田辺〜大住はどちらも単線で、上下で番線を共有する。
       木津方 (同志社前) からは 1〜3番にしか入れず、4番から木津方へは出られない。 */
    "京田辺": {
        arrive: { Tozai_Down: ["2", "1", "3"] },
        depart: { Tozai_Up: ["2", "1", "3"] }
    },
    /* ★吹田 (配線略図 PDF。2026-10) … 岸辺方 (京都方) の内側線2本のあいだに引上線がある。岸辺方が行き止まりで、
         駅の側で下り内 (2番) と上り内 (3番) の両方につながる。これで上下どちらから来た列車も吹田で折り返せる。
         大阪方には内側線どうしの両渡り (TID_JUNCTIONS) もある */
    "吹田": {
        drawUp: [{ label: "吹田 京都方引上線", from: ["2", "3"], side: "E" }]
    },
    /* 京橋。大阪城北詰方の引上線は JR東西線/学研都市線の 1番・2番のどちらからも入れる
       (以前は 3番・4番と書いていた。実物は 1番 = JR東西線 尼崎方面・2番 = 学研都市線 木津方面、3・4番は環状線。MERGED_STATIONS) */
    "京橋": {
        drawUp: [{ label: "京橋 引上線", from: ["2", "1"], side: "W" }]
    },

    /* 京都。0番と2〜7番 (8〜10番は奈良線・特急で、この線路図の範囲外)。
         2・3番 … 琵琶湖線 上り (米原・草津方面)
         4・5番 … JR京都線 下り 内側線 (普通は4番、それ以外は5番)
         6・7番 … JR京都線 下り 外側線。朝と平日夕の新快速、
                   および琵琶湖線・湖西線・草津線からの当駅止まり */
    /* ★高画質の配線略図 (スクリーンショット(754).png。左 = 山科方、上 = 南) で進路を引き直した (2026-10)。
         西大路方ののど … 上り外 → 2番・3番、両渡りで下通・0番の線へ / 上り内 → 4番だけ
                          (4番からは 上り内→下り内 の片渡りでそのまま下り電車線へ出られる。京都止まりの普通の折り返し)
                          下りの発車: 4〜7番 → 下り内、5〜7番・4番 → 下り内から片渡りで下り外 (8番の線も下り外へ)
         山科方ののど   … 下り外 → 6番・7番 / 下り内 → 4番・5番 (両渡りで下り内⇔下り外)
                          上りの発車: 0番・下通 → 上り外 / 2番 → 上り内 (両渡りで上り外) /
                          3番 → 内側線のあいだの線を通って上り内 / 4番・5番 → 同じ線を通って上り内
         ★上り内から2番・3番へ入る進路は図の範囲 (西大路方ののど) には無い。図の右端より先にあるかは分からない */
    "京都": {
        arrive: {
            Up_Out:   ["2", "3", "0", "下通"],
            Up_In:    ["4"],
            Down_In:  ["4", "5"],
            Down_Out: ["6", "7"]
        },
        depart: {
            Up_Out:   ["下通", "0", "2", "3"],
            Up_In:    ["2", "3", "4", "5"],
            Down_In:  ["4", "5", "6", "7"],
            Down_Out: ["6", "7", "5", "4"]
        },
        /* 駅の南側 (下り線の外側) に、西向きの行き止まり線が4本並ぶ。
           配線略図 スクリーンショット(693).png / (680).png。
           当駅止まりの折り返しと日中の留置に使う
           (留置場としては js/04-depots.js の "京都")。 */
        drawUp: [{ label: "京都駅 引上線", from: ["4", "5", "6", "7"], side: "W" },
                 /* 山科方の内側線のあいだの引上線 (山科方が行き止まり)。2〜5番の線とつながる (754) */
                 { label: "京都 山科方引上線", from: ["2", "3", "4", "5"], side: "E" }]
    },
    /* 野洲 (スクリーンショット(760).png)。中線の2番は両端で上下本線につながり、野洲止まり・野洲始発と待避に使う。
         上待 (ホーム無し) は上り本線の外側の待避線で、両端で上り本線につながる。 */
    "野洲": {
        arrive: { Down_Out: ["1", "2"], Up_Out: ["2", "3", "上待"] },   // 京都方から来た上りは中線 (2番) を先に (野洲止まりはそこで折り返す)
        depart: { Down_Out: ["1", "2"], Up_Out: ["3", "2", "上待"] }
    },
    /* 大和路線 王寺 (docs/research/yamatoji.md・配線略図 953)。1番 上り本線・2番 下り本線・3番 上下副本線・
         4番 和歌山線副本線・5番 和歌山線着発線。JR難波から来た普通は 3番に着いて折り返す (上り本線から下り本線を横切って入る)。
         大和路線の下りは一部 4番から出る (Wikipedia 王寺駅)。5番は和歌山線の列車だけ (和歌山線は線路図の外なので使わない)。
         ★2026-12 総点検: 以前は 1〜3番だけだった。中線2本と王寺派出所の電留線は SIDINGS["王寺"] (列車が入って留置・折り返しに使う) */
    "王寺": {
        arrive: { Yamatoji_Up: ["1", "3"], Yamatoji_Down: ["2", "3", "4"] },
        depart: { Yamatoji_Up: ["1", "3"], Yamatoji_Down: ["2", "3", "4"] }
    },
    /* 大和路線 奈良。3・4番は3方向 (木津方・王寺方・桜井線) すべてに入って出られる。
         1・2番は木津方からの入線と王寺方への発車だけ、5番は王寺方からの入線と木津方への発車だけ */
    "奈良": {
        arrive: { Yamatoji_Up: ["5", "4", "3"], Yamatoji_Down: ["2", "3", "4", "1"] },
        depart: { Yamatoji_Up: ["5", "4", "3"], Yamatoji_Down: ["2", "3", "4", "1"] }
    }
};

/* ------------------------------------------------------------------ 番線の使い分け

   実際の運用では、同じ線路の中でも種別と時間帯で使う番線が決まっている。
     大阪 … 新快速・快速は 5番/8番、普通は 6番/7番。
             平日朝ラッシュは 3・4・9・10番も使い、
             平日17時以降は新快速が 3・4・9・10番も使う。
     京都 … JR京都線の普通は4番、それ以外は5番。
             朝と平日夕の新快速は6・7番。
   ここに書いた順に空いている番線を探す。
   書いていない駅・種別は、これまでどおり空いている番線から選ぶ。 */
const STATION_PLATFORM_USE = {
    "大阪": {
        "新快速": { normal: ["8", "5"], rush: ["8", "5", "10", "11", "3"],
                    evening: ["8", "5", "10", "11", "3"] },
        /* 快速は内側線のときは 7番/6番、外側線のときは 8番/5番。
           朝ラッシュ・夕方は 9・10・3・4番も使う。 */
        "快速":   { normal: ["8", "5", "7", "6"], rush: ["8", "5", "9", "10", "4", "3"],
                    evening: ["8", "5", "9", "10", "4", "3"] },
        "普通":   { normal: ["7", "6", "9", "4"], rush: ["7", "6", "9", "4"],
                    evening: ["7", "6", "9", "4"] },
        "特急":   { normal: ["10", "11", "3"] }
    },
    "京都": {
        "普通":   { normal: ["4", "2"] },
        "快速":   { normal: ["5", "3"] },
        "新快速": { normal: ["6", "7", "0"] }
    },
    /* 網干 … 網干止まり・網干始発は3番 (折返し線)、通過する列車は本線 */
    "網干": {
        "新快速": { normal: ["3", "2", "1"] },
        "快速":   { normal: ["3", "2", "1"] }
    },
    "尼崎": {
        "新快速": { normal: ["8", "1"] },
        "快速":   { normal: ["8", "1", "7", "2", "5", "4"] },
        "普通":   { normal: ["5", "4", "6", "3", "7", "2"] }
    }
};

/** いまの時間帯の区分 ("rush" 平日朝 / "evening" 平日17時以降 / "normal") */
function stationUseBand(hour) {
    if (typeof isWeekday === "function" && !isWeekday()) return "normal";
    if (hour >= 7.0 && hour < 9.0) return "rush";
    if (hour >= 17.0 && hour < 19.5) return "evening";
    return "normal";
}

/**
 * その駅・その線路で、到着 (mode="arrive") または発車 (mode="depart") に
 * 使える番線のレーン番号。制限が書かれていなければ null (= 制限なし)。
 */
function stationRouteLanes(stName, trackId, mode) {
    stName = platKey(stName, trackId);
    const def = STATION_ROUTES[stName];
    if (!def || !def[mode]) return null;
    const labels = def[mode][trackId];
    if (!labels) return null;
    const out = [];
    labels.forEach(lb => {
        const at = stationLaneIndexOf(stName, trackId, lb);
        if (at >= 0) out.push(at);
    });
    return out.length ? out : null;
}

/** (駅, 線路, 番線名) → レーン番号。無ければ -1 */
function stationLaneIndexOf(stName, trackId, label) {
    stName = platKey(stName, trackId);
    const map = stationLaneMap(stName);
    const key = _laneKeyOf(trackId, stName);
    const arr = _laneArrOf(stName, map, key) || [];
    for (let i = 0; i < arr.length; i++) if (arr[i].label === label) return i;
    return -1;
}

/** その番線から、その線路へ発車できるか (制限が無ければ true) */
function canDepartTo(stName, fromTrackId, lane, toTrackId) {
    const allowed = stationRouteLanes(stName, toTrackId, "depart");
    if (!allowed) return true;
    /* ★レーン番号ではなく番線名で比べる (利用者の指摘 2026-12)。
         線路ごとに番線の並びが違う駅 (甲子園口・芦屋・大阪・尼崎) では、いま居る線路のレーン番号と
         出ていく線路のレーン番号は別の並びなので、番号を比べると取り違える。
           甲子園口: 下り内の2番 (折返線) を「上り内へ出られない」としていた → 折り返せず、
                     前方 (行き止まりの方) の芦屋行きに延ばされて動けなくなった
           芦屋:     下り内の2番を「上り内へ出られない」、1番を「出られる」としていた → 2番の列車を
                     駅の中で1番へ瞬間移動させてから折り返していた */
    const k = platKey(stName, fromTrackId);
    const def = STATION_ROUTES[k];
    const labels = def && def.depart && def.depart[toTrackId];
    const e = stationLaneEntry(stName, fromTrackId, lane);
    if (!labels || !e || k !== platKey(stName, toTrackId)) return allowed.indexOf(lane) >= 0;
    if (labels.indexOf(e.label) >= 0) return true;
    /* 反対向きの線路へは、ホームで向きを変えて着いた側ののどへ戻り、上下の渡り線 (STATION_REVERSE_BY_CROSSOVER) で渡る。
       着いた線路から入れる番線 (進路の表の arrive) なら出られる (芦屋の2番・1番 → 大阪方の片渡りで上り内)。
       折返線の駅 (甲子園口) は折返線だけ・上下で番線を共有する駅は進路の表どおり (ここでは足さない) */
    const fd = trackDirOf(fromTrackId), td = trackDirOf(toTrackId);
    if (fd && td && fd !== td && !STATION_STUB_LANES[k] && STATION_SHARED_LANES[k] !== "all") {
        const arr = def.arrive && def.arrive[fromTrackId];
        const pairs = STATION_REVERSE_BY_CROSSOVER[k] || [];
        if (arr && arr.indexOf(e.label) >= 0 &&
            pairs.some(c => (c[0] === fromTrackId && c[1] === toTrackId) || (c[1] === fromTrackId && c[0] === toTrackId))) return true;
    }
    return false;
}

/** その線路から、その番線へ到着できるか (制限が無ければ true) */
function canArriveAt(stName, trackId, lane) {
    const allowed = stationRouteLanes(stName, trackId, "arrive");
    if (!allowed) return true;
    return allowed.indexOf(lane) >= 0;
}

/**
 * 到着に使う番線の希望順 (レーン番号の配列)。
 * 進路の制限と、種別・時間帯ごとの使い分けを合わせたもの。
 */
function stationPreferredLanes(stName, trackId, type, hour, mode) {
    stName = platKey(stName, trackId);
    const allowed = stationRouteLanes(stName, trackId, mode || "arrive");
    const use = (STATION_PLATFORM_USE[stName] || {})[type];
    if (!use) return allowed;          // 使い分けの定義が無ければ進路の制限だけ
    const band = stationUseBand(hour);
    const labels = use[band] || use.normal || [];
    const pref = [];
    labels.forEach(lb => {
        const at = stationLaneIndexOf(stName, trackId, lb);
        if (at < 0) return;
        if (allowed && allowed.indexOf(at) < 0) return;
        if (pref.indexOf(at) < 0) pref.push(at);
    });
    // 希望に無い番線も、進路がつながっていれば後ろに足す (満線のときの受け皿)
    (allowed || []).forEach(at => { if (pref.indexOf(at) < 0) pref.push(at); });
    return pref.length ? pref : allowed;
}

/** その駅に引上線があるか。あれば [{label, from, side}] */
function stationDrawUpTracks(stName) {
    const def = STATION_ROUTES[stName];
    return (def && def.drawUp) ? def.drawUp : [];
}

/* ------------------------------------------------------------------ 方転できない駅

   ■ 大阪・新大阪
     ホームで向きを変えて折り返すことはしない。
     実物では、東海道線のホームの東西にある引上線へ引き上げてから
     方向を変える。引き上げた列車はそのまま宮原 (網干総合車両所宮原支所)
     へ回送されるか、宮原から入ってきて折り返す。
       早朝のJR京都線の始発 … 宮原から回送 → 大阪の西引上線 → 方転 → 発車
       1時ごろの最終列車     … 大阪着 → 西引上線 → 宮原へ回送
     ★とくに丹波路快速のように JR宝塚線へ向かう列車は、大阪のホームで
       向きを変えて宝塚線へ入ることができない。宮原まで回送して方向を
       変え、戻ってから宝塚線へ入る。
     この線路図は引上線そのものを閉塞として持たないので、
     「大阪に着いた折り返し列車は宮原へ回送する」という形で表す。
     ホームを長くふさがないので、実物と同じく大阪の線路容量も保てる
     (ホーム折り返しにしたところ、大阪〜西明石の列車間隔が
      3.8駅 → 9.2駅 まで開いた)。

   ■ 尼崎
     西側の引上線は、配線略図のとおり 4番・5番だけにつながっている。
     折り返せるのはこの2つの番線に居る列車だけ。 */
const STATION_NO_PLATFORM_TURNBACK = ["大阪", "新大阪"];

/**
 * その駅・その番線で、ホーム (着発線) のまま折り返せるか。
 *
 *   toTrackId … 折り返したあとに走る線路 (分かれば渡り線の有無で判定する)
 *
 * 判定の順
 *   1. 大阪・新大阪 … 引上線へ引き上げないと方向を変えられない → false
 *   2. 到着した線路と発車する線路をつなぐ渡り線があるか
 *      (js/40-tid-theme.js の TID_JUNCTIONS。配線略図から書き起こしたもの)
 *   3. その番線から引上線へ入れるか
 *   4. 渡り線の定義が無い駅は、これまでどおり折り返せるものとする
 */
function canTurnBackOnPlatform(stName, trackId, lane, toTrackId) {
    stName = platKey(stName, trackId);
    if (STATION_NO_PLATFORM_TURNBACK.indexOf(stName) >= 0) return false;
    /* ★そもそも方転できない駅では、ホーム折り返しも構内折り返しもできない
       (js/03-stations.js の canReverseAt)。 */
    if (!canReverseAt(stName)) return false;
    /* ★上下で番線を共有する駅 (京都・野洲など) では、進路の表 (STATION_ROUTES) で
         その番線から折り返したあとの線路へ出られるときだけホームで折り返す (2026-10)。
         例) 野洲の3番 (上り本線) から京都方の下り本線へは出られない。京都の2・3番から下りへは出られない。
         出られなければ引上線 (あれば) を使い、無ければ折り返さない (入区・回送で抜ける) */
    if (toTrackId && STATION_SHARED_LANES[stName] === "all") {
        const allowed = stationRouteLanes(stName, toTrackId, "depart");
        if (allowed && allowed.indexOf(lane) < 0) {
            return stationDrawUpTracks(stName).length ? canUseDrawUp(stName, trackId, lane) : false;
        }
    }
    /* 着いたときに渡り線で反対側のホームへ入った列車 (吹田・近江今津など) は、
       もう発車する線路に居るので、ここでは渡り線を要らない */
    if (toTrackId && toTrackId === trackId) return true;
    /* 渡り線が片側ののどにしか無い駅では、着いた向きで決まる (canReverseAtDir) */
    if (!canReverseAtDir(stName, trackDirOf(trackId))) return false;
    /* 折返線でしか上下がつながらない駅 (甲子園口) は、その折返線に居る列車だけ */
    const stubDef = STATION_STUB_LANES[stName];
    if (stubDef && stubDef.exitTo && !isStubLane(stName, trackId, lane)) {
        if (!stationDrawUpTracks(stName).length) return false;
    }

    /* --- 渡り線で反対方向の線路につながっているか

       ★以前は線路図の描画データ (js/40-tid-theme.js の TID_JUNCTIONS) を
         見ていたが、あのファイルは Super-TID の画面 (tid.html) でしか
         読み込まれない。そのため旅客向けの画面 (index.html) と
         Super-TID で折り返しの可否が違うというおかしな状態になっていた
         (検証も --tid を付けるかで結果が変わっていた)。
         上下をつなぐ渡り線は配線の事実なので、このファイルの
         STATION_REVERSE_BY_CROSSOVER から見る。 */
    if (toTrackId) {
        const pairs = STATION_REVERSE_BY_CROSSOVER[stName] || [];
        const linked = pairs.some(c =>
            (c[0] === trackId && c[1] === toTrackId) ||
            (c[1] === trackId && c[0] === toTrackId));
        // ★渡り線が、ホームから来た方へ出る向きに渡れる形であること (灘の下り内 → 大阪方は渡れない)
        if (linked && crossoverThroatAllows(stName, trackId, "depart") && throatLaneOk(stName, trackId, lane)) return true;
    }

    // --- 引上線につながる番線か
    const drawUps = stationDrawUpTracks(stName);
    if (drawUps.length) return canUseDrawUp(stName, trackId, lane);
    /* ★のどの渡り線の向きまで分かっている駅で、ここまでにつながりが見つからなければ折り返せない
         (以前は下の「これまでどおり折り返せる」に落ちて、渡り線の無い所から発車していた) */
    if (toTrackId && STATION_CROSSOVER_THROAT[stName] &&
        (!crossoverThroatAllows(stName, trackId, "depart") || !throatLaneOk(stName, trackId, lane))) return false;

    /* 渡り線の書き起こしが無い駅は、これまでどおり折り返せるものとする。
       (tools/check_turnouts.js が「折り返す駅はすべて渡り線か引上線を持つ」
        ことを見張っているので、書き起こしの進んだ駅では上で決まる) */
    return true;
}


/**
 * その駅のその番線から、反対方向の線路 (toTrackId) へ配線の上で出られるか。
 * ★折り返しで列車を反対側の番線へ「瞬間移動」させないための判定 (利用者の指摘 2026-12)。
 *   以前は、ホームで向きを変えられないと決まった列車を、反対方向の線路の空いた番線へ
 *   その場で移していた。渡り線の無い駅で急に反対側のホームへ移る・発車の瞬間だけ
 *   反対側のホームに現れる、というありえない動きの元になっていた。
 *   出られるのは
 *     ・上下で番線を共有する駅 (単線の駅・線区の端) … 同じ番線のまま
 *     ・上下をつなぐ渡り線 (STATION_REVERSE_BY_CROSSOVER) が、その線路どうしをつないでいる
 *       (内側線⇔外側線の渡り線もある駅 = SWITCHABLE_STATIONS では、内外を問わず上下の渡り線でつながる)
 *     ・進路の表 (STATION_ROUTES) で、その番線から toTrackId へ出られる
 *   引上線・車両基地を通る折り返しは、それぞれの仕組み (js/35-sidings.js・入区) が線路をたどって行う。 */
function oppositeTrackLinked(stName, fromTrackId, lane, toTrackId, fromLanes, toLanes) {
    if (!stName || !fromTrackId || !toTrackId) return false;
    stName = platKey(stName, fromTrackId);
    if (fromTrackId === toTrackId) return true;
    if (fromLanes && toLanes && fromLanes === toLanes) return canDepartTo(stName, fromTrackId, lane, toTrackId);
    if (typeof STATION_REVERSE_SINGLE_LINE !== "undefined" && STATION_REVERSE_SINGLE_LINE[stName]) return true;
    if (!canDepartTo(stName, fromTrackId, lane, toTrackId)) return false;
    // 折返線でしか上下がつながらない駅 (甲子園口) は、その折返線に居るときだけ
    const stubDef = STATION_STUB_LANES[stName];
    if (stubDef && stubDef.exitTo && !isStubLane(stName, fromTrackId, lane)) return false;
    /* ★ホームで向きを変えて出るときに通るのど (着いた側) の渡り線が、その向きに渡れる形であること。
         灘の下り内から大阪方へは渡れない (STATION_CROSSOVER_THROAT) */
    if (trackDirOf(fromTrackId) && trackDirOf(fromTrackId) !== trackDirOf(toTrackId) &&
        (!crossoverThroatAllows(stName, fromTrackId, "depart") || !throatLaneOk(stName, fromTrackId, lane))) return false;
    const pairs = STATION_REVERSE_BY_CROSSOVER[stName] || [];
    const sideless = (tid) => tid.replace(/_(In|Out)$/, "");
    const sw = typeof SWITCHABLE_STATIONS !== "undefined" && SWITCHABLE_STATIONS.indexOf(stName) >= 0;
    return pairs.some(c => {
        if ((c[0] === fromTrackId && c[1] === toTrackId) || (c[1] === fromTrackId && c[0] === toTrackId)) return true;
        if (!sw) return false;
        const a = sideless(c[0]), b = sideless(c[1]), f = sideless(fromTrackId), t = sideless(toTrackId);
        return (a === f && b === t) || (a === t && b === f);
    });
}

/* ------------------------------------------------------------------ 方転できる駅

   「その駅で列車の向きを物理的に変えられるか」の表。
   根拠は同梱の配線略図 (スクリーンショット(690)〜(712).png) の読み取りで、
   README の「転てつ器（渡り線・分岐・側線）の総点検」と同じものである。

   方転できるのは、次のどれかを持つ駅だけ。
     1. 上り側の線路と下り側の線路をつなぐ渡り線
        複線区間なら上下本線をつなぐ渡り線。
        複々線区間なら「下り内側線と上り内側線をつなぐ渡り線」。
        ★同じ向きどうしの渡り線 (下り外↔下り内 など) では向きは変えられない。
     2. 引上線 … 行き止まりの線に引き上げてから反対方向へ出る
     3. 併設の車両基地 … 構内に入って方転する

   ■ なぜ表を分けたか
     以前は SWITCHABLE_STATIONS / OVERTAKE_STATIONS に入っているかどうかで
     折り返しを作っていた。しかしこの2つは
       SWITCHABLE_STATIONS … 内側線と外側線を行き来できる駅
       OVERTAKE_STATIONS  … 待避 (追い抜き) ができる駅
     の表であって、「向きを変えられる駅」ではない。
     そのため 長岡京 (下り外↔下り内 と 上り内↔上り外 の渡り線しか無い) で、
     遅れの回復のために自動で折り返しが発生していた。実物では不可能である。

   ■ 「できる駅」を止めてしまわないこと
     吹田は下り内側線と上り内側線をつなぐ両渡りを持つ (画像696)。
     芦屋・摩耶・灘・神戸・須磨・西明石・草津・尼崎も電車線どうしの渡り線を持つ。
     高槻は京都方の内側線のあいだに引上線2本を持つ (画像695)。
     これらは方転できる駅として扱う。
*/

/** 線路IDの向き (1=上り / -1=下り / 0=不明) */
function trackDirOf(trackId) {
    if (!trackId) return 0;
    if (/^Up_|_Up$/.test(trackId)) return 1;
    if (/^Down_|_Down$/.test(trackId)) return -1;
    return 0;
}

/* 上り側の線路と下り側の線路をつなぐ渡り線を持つ駅。
   これがあると、構内で向きを変えて折り返せる。
   配線略図 (スクリーンショット(690)〜(712).png) から読み取ったもので、
   Super-TID の描画データ (js/40-tid-theme.js の TID_JUNCTIONS) と
   同じ内容であることを tools/check_turnouts.js が照合している。

   ★同じ向きどうしの渡り線 (下り外↔下り内 など) はここに入らない。
     それでは向きを変えられないので、長岡京・向日町・茨木・兵庫・膳所などは
     この表に無い。 */
/* 行き止まりの番線 (折返線)。その駅で折り返す列車だけが入る。
   通過・途中停車の列車は入らない (入ると前へ出られない)。 */
const STATION_STUB_LANES = { "甲子園口": { Down_In: ["2"], deadEnd: -1, exitTo: "Up_In" } };   // exitTo … 折り返して出ていく本線   // deadEnd … 行き止まりの向き (-1 = 下り方 = 西宮方)
function isStubLane(stName, trackId, lane) {
    stName = platKey(stName, trackId);
    const def = STATION_STUB_LANES[stName];
    if (!def || !def[trackId]) return false;
    const e = stationLaneEntry(stName, trackId, lane);
    return !!e && def[trackId].indexOf(e.label) >= 0;
}

const STATION_REVERSE_BY_CROSSOVER = {
    // 甲子園口 … 折返線 (2番) で下り内から上り内へ折り返す (698)
    "甲子園口": [["Down_In", "Up_In"]],
    // ---- 山陽本線 姫路より西・赤穂線 (スクリーンショット(723)〜(725).png)
    "上郡":     [["Up_Out", "Down_Out"], ["Up_Out", "Down_Out"]],   // 中線が両端で上下本線につながる
    "相生":     [["Up_Out", "Down_Out"], ["Up_Out", "Down_Out"]],   // 竜野方・有年方の両方に渡り線
    "網干":     [["Up_Out", "Down_Out"], ["Up_Out", "Down_Out"]],   // 両端に渡り線。折返し線(3番)がある
    "英賀保":   [["Up_Out", "Down_Out"], ["Up_Out", "Down_Out"]],   // 中線が両端で上下本線につながる
    "播州赤穂": [["Ako_Up", "Ako_Down"]],        // 赤穂線の終点 (単線)。3線とも相生方につながる
    // ---- 山陽本線 (複線区間) … 上下本線をつなぐ渡り線
    "姫路":     [["Up_Out", "Down_Out"]],
    "御着":     [["Up_Out", "Down_Out"]],
    "宝殿":     [["Up_Out", "Down_Out"]],
    "加古川":   [["Up_Out", "Down_Out"]],
    "東加古川": [["Up_Out", "Down_Out"]],
    "土山":     [["Up_Out", "Down_Out"]],
    "大久保":   [["Up_Out", "Down_Out"]],
    // ---- 複々線区間 … 下り内側線 (電車線) と上り内側線をつなぐ渡り線
    "西明石":   [["Up_In", "Down_In"]],
    "須磨":     [["Down_In", "Up_In"]],
    "摩耶":     [["Down_In", "Up_In"]],
    "灘":       [["Down_In", "Up_In"], ["Down_In", "Up_In"]],
    "神戸":     [["Down_In", "Up_In"]],
    "芦屋":     [["Down_In", "Up_In"]],
    /* ★尼崎の下り内側線と上り内側線は、引上線 (4番・5番の線から入る) を通してしかつながらない
         (スクリーンショット(758).png)。直接の渡り線は無いので、ここから外した (方転は引上線で行う)。 */
    "吹田":     [["Down_In", "Up_In"]],
    // 京都 … 西大路方ののどに 上り内→下り内 の片渡りが2つ (向きが逆)。4番に着いた上り電車線の列車がそのまま下り電車線へ出る (754)
    "京都":     [["Down_In", "Up_In"], ["Sagano_Down", "Sagano_Up"]],   // 嵯峨野線ホーム (30〜33番) の梅小路京都西方の両渡り
    // 高槻 … 大阪方ののどに 下り内→上り内 の片渡り (755)
    "高槻":     [["Down_In", "Up_In"]],
    "草津":     [["Down_In", "Up_In"], ["Down_In", "Up_In"]],   // 米原方に両渡り・京都方に片渡り (759)
    // ---- 琵琶湖線・北陸本線 (複線区間)
    "野洲":     [["Up_Out", "Down_Out"]],
    "篠原":     [["Up_Out", "Down_Out"]],
    "近江八幡": [["Up_Out", "Down_Out"]],
    "安土":     [["Up_Out", "Down_Out"]],
    "能登川":   [["Up_Out", "Down_Out"]],
    "河瀬":     [["Up_Out", "Down_Out"]],
    "彦根":     [["Up_Out", "Down_Out"]],
    "米原":     [["Up_Out", "Down_Out"]],
    "長浜":     [["Up_Out", "Down_Out"]],
    "虎姫":     [["Up_Out", "Down_Out"]],
    "高月":     [["Up_Out", "Down_Out"]],
    "木ノ本":   [["Up_Out", "Down_Out"]],
    "新疋田":   [["Up_Out", "Down_Out"]],
    "近江塩津": [["Up_Out", "Down_Out"]],
    "敦賀":     [["Up_Out", "Down_Out"]],
    // ---- 湖西線
    "大津京":   [["Kosei_Up", "Kosei_Down"]],
    "堅田":     [["Kosei_Up", "Kosei_Down"]],
    "和邇":     [["Kosei_Up", "Kosei_Down"]],
    "近江舞子": [["Kosei_Up", "Kosei_Down"]],
    "安曇川":   [["Kosei_Up", "Kosei_Down"]],
    "近江今津": [["Kosei_Up", "Kosei_Down"]],
    "永原":     [["Kosei_Up", "Kosei_Down"]],
    // ---- JR宝塚線 (福知山線)
    "塚口":     [["Fukuchi_Up", "Fukuchi_Down"], ["Fukuchi_Up", "Fukuchi_Down"]],
    "宝塚":     [["Fukuchi_Up", "Fukuchi_Down"], ["Fukuchi_Up", "Fukuchi_Down"]],
    "道場":     [["Fukuchi_Up", "Fukuchi_Down"]],
    "新三田":   [["Fukuchi_Up", "Fukuchi_Down"]],
    // ---- JR東西線・片町線
    "京橋":     [["Tozai_Up", "Tozai_Down"],
                 ["LoopE_Up", "LoopE_Down"]],   // 環状線: 大阪城公園方の中の線 (引上線・森ノ宮支所の入出区線) で上下がつながる (941)
    "放出":     [["Tozai_Up", "Tozai_Down"]],
    // ---- 学研都市線 放出〜木津 (スクリーンショット(726)〜(728).png)
    "徳庵":     [["Tozai_Up", "Tozai_Down"]],    // 放出方に片渡り
    "四条畷":   [["Tozai_Up", "Tozai_Down"], ["Tozai_Up", "Tozai_Down"]],   // 木津方に片渡り・放出方に両渡り
    "長尾":     [["Tozai_Up", "Tozai_Down"], ["Tozai_Up", "Tozai_Down"]],   // 木津方に片渡り・放出方に両渡り
    "松井山手": [["Tozai_Up", "Tozai_Down"], ["Tozai_Up", "Tozai_Down"]],   // 放出方に両渡り。木津方は単線への分岐
    "大住":     [["Tozai_Up", "Tozai_Down"], ["Tozai_Up", "Tozai_Down"]],   // 単線の交換駅 (両端で1線にまとまる)
    "京田辺":   [["Tozai_Up", "Tozai_Down"], ["Tozai_Up", "Tozai_Down"]],   // 単線の交換駅 (4線)
    "JR三山木": [["Tozai_Up", "Tozai_Down"], ["Tozai_Up", "Tozai_Down"]],   // 単線の交換駅
    "祝園":     [["Tozai_Up", "Tozai_Down"], ["Tozai_Up", "Tozai_Down"]],   // 単線の交換駅。放出方に両渡り
    // ---- 嵯峨野線 (配線略図.net 山陰本線 図03・図04)
    "嵯峨嵐山": [["Sagano_Up", "Sagano_Down"]],                                 // 京都方に片渡り (上り本線→下り本線)
    "亀岡":     [["Sagano_Up", "Sagano_Down"]],                                 // 京都方に片渡り
    "園部":     [["Sagano_Up", "Sagano_Down"], ["Sagano_Up", "Sagano_Down"]],   // 京都方・船岡方の両方に両渡り
    // ---- 草津線 (定期列車が折り返すのは 草津・貴生川・柘植だけ。ほかの交換駅で折り返せるかは未確定なので入れない)
    "貴生川":   [["Kusatsu_Up", "Kusatsu_Down"], ["Kusatsu_Up", "Kusatsu_Down"]],   // 1・3番とも両方向に発着できる
    "柘植":     [["Kusatsu_Up", "Kusatsu_Down"]],                                     // 草津方に 3番↔2番 の両渡り
    // ---- 大和路線 (docs/data/yamatoji-haisen.md・docs/research/yamatoji.md)
    "JR難波":   [["Yamatoji_Up", "Yamatoji_Down"]],                              // 今宮方に両渡り (行き止まりの通過式)
    "久宝寺":   [["Yamatoji_Up", "Yamatoji_Down"]],                              // 八尾方の引上線 (3番の延長) を通して 2番 → 3番 (939・953)
    "柏原":     [["Yamatoji_Up", "Yamatoji_Down"]],                              // 3番 (上り待避線) から天王寺方へ出る
    "王寺":     [["Yamatoji_Up", "Yamatoji_Down"], ["Yamatoji_Up", "Yamatoji_Down"]],   // 3番 (上下副本線) が両端で上下本線につながる
    "奈良":     [["Yamatoji_Up", "Yamatoji_Down"], ["Yamatoji_Up", "Yamatoji_Down"]]    // 3・4番は両端で上下本線につながる
};

/* 単線上の1線しかない駅で、そのまま向きを変えて折り返す駅。
   線路が1本なので渡り線は要らない (上下で同じ番線を使う)。 */
const STATION_REVERSE_SINGLE_LINE = {
    "同志社前": "単線上の1線の駅。着いた線路のまま向きを変えて京田辺方へ折り返す (画像728)",
    "木津":     "学研都市線の終点。学研都市線のホームは1線で、そのまま折り返す (画像728)",
    "京都 嵯峨野線": "嵯峨野線の頭端式ホーム (3面4線の 30〜33番。30番ははるか、30・31番は本線とも渡り線でつながる)。着いた番線のまま向きを変えて梅小路京都西方へ出る (配線略図.net 山陰本線 図01)"
};

/* ------------------------------------------------------------------ 終着列車の着発番線

   ■ 何を直すためのものか (利用者の指摘)
     近江今津止まりの列車は上り列車なので、上りの着発線 (3・4番) にしか
     入れなかった。実物は駅の手前 (山科方のど) に両渡りがあるので、
     下りの着発線 (1・2番) にも入れて、そこからそのまま折り返せる。

   ■ どう決めるか
     上り線と下り線をつなぐ渡り線が「到着する側ののど」にある駅では、
     その駅止まりの列車は反対側の着発線にも入れる。
       up   … 上り列車 (インデックスの大きい方へ進む列車) が入ってくる側
              (画面の右 = 姫路・尼崎・山科方) に渡り線がある
       down … 下り列車が入ってくる側 (画面の左) に渡り線がある
     渡り線の場所は配線略図の書き起こし (js/40-tid-theme.js の TID_JUNCTIONS) と同じで、
     tools/check_turnouts.js が食い違いを見張る。
     番線の共有 (STATION_SHARED_LANES) や進路の表 (STATION_ROUTES) を持つ駅は
     そちらで決めるので、ここには書かない。 */
const STATION_ARRIVAL_CROSSOVER = {
    "姫路": { up: true, down: true },   "御着": { up: true, down: false },
    "宝殿": { up: true, down: true },   "加古川": { up: true, down: true },
    "東加古川": { up: true, down: false }, "土山": { up: false, down: true },
    "大久保": { up: true, down: true }, "西明石": { up: false, down: true },
    "須磨": { up: false, down: true },  "摩耶": { up: true, down: false },
    "灘": { up: true, down: true },     "神戸": { up: false, down: true },
    "芦屋": { up: false, down: true },  "吹田": { up: true, down: false },
    "草津": { up: true, down: true },   "野洲": { up: true, down: true },
    "篠原": { up: true, down: false },  "近江八幡": { up: false, down: true },
    "安土": { up: true, down: true },   "能登川": { up: false, down: true },
    "河瀬": { up: true, down: true },   "彦根": { up: true, down: true },
    "米原": { up: true, down: true },   "長浜": { up: true, down: true },
    "虎姫": { up: false, down: true },  "高月": { up: true, down: true },
    "木ノ本": { up: true, down: true }, "新疋田": { up: true, down: true },
    "近江塩津": { up: true, down: true }, "敦賀": { up: true, down: true },
    "大津京": { up: true, down: false }, "堅田": { up: true, down: true },
    "和邇": { up: true, down: false },  "近江舞子": { up: true, down: false },
    "安曇川": { up: true, down: false }, "近江今津": { up: true, down: true },
    "永原": { up: true, down: false },
    "塚口": { up: true, down: true },   "宝塚": { up: true, down: true },
    "道場": { up: false, down: true },  "新三田": { up: false, down: true },
    "放出": { up: true, down: true },
    // 姫路より西・学研都市線 (配線略図 (723)〜(728))
    "網干": { up: true, down: true },   "英賀保": { up: true, down: true },
    "徳庵": { up: true, down: false },  "四条畷": { up: true, down: true },
    "長尾": { up: true, down: true },   "松井山手": { up: true, down: false },
    "祝園": { up: true, down: false },
    /* 嵯峨野線 … 渡り線は京都方ののど (下り列車が入ってくる側) だけ。園部は両方 */
    "嵯峨嵐山": { up: false, down: true }, "亀岡": { up: false, down: true }, "園部": { up: true, down: true },
    /* 大和路線 … 久宝寺は八尾方の引上線 (3番の延長) を通す 2番 → 3番。八尾方は天王寺方から来た列車 (dir 1・Yamatoji_Up。
       大和路線では右向きが実際の下り) が進んでいく側で、折り返すのはその列車なので up (dir 1) の側。
       以前は「八尾方 = 下り列車が入ってくる側」として down にしていた (逆)。1つの駅で引上線もあるので
       実際は MERGED_STATIONS の進路と SIDINGS で決まり、この値は使われない (canReverseAtDir は引上線を先に見る)。
       柏原は天王寺方 (上り列車が入ってくる側) の 3番からの渡り線 */
    "JR難波": { up: false, down: true }, "久宝寺": { up: true, down: false }, "柏原": { up: true, down: false },
    "王寺": { up: true, down: true }, "奈良": { up: true, down: true }
};

/**
 * その駅止まりの列車が、反対方向の着発線にも入れるか。
 *   dir … 到着する列車の向き (1 = 上り / -1 = 下り)
 */
function canCrossArriveAt(stName, dir) {
    const c = STATION_ARRIVAL_CROSSOVER[stName];
    if (!c) return false;
    /* 複々線 (西明石〜草津) の駅は対象外。
       電車線 (内側線) で折り返す普通は、到着した側のホームで折り返し、
       発車のときに電車線どうしの渡り線を通る (実物もそう)。
       ここで反対側へ入れると、上り線のホームを長くふさいで
       JR神戸線・JR京都線の本数が落ちた (実測)。 */
    const rt = STATION_ROUTES[stName];
    if (STATION_SHARED_LANES[stName] || (rt && (rt.arrive || rt.depart))) return false;
    if (STATION_NO_PLATFORM_TURNBACK.indexOf(stName) >= 0) return false;
    // ★到着する側ののどの渡り線が、着く向きに渡れる形 (片渡りの向き) であること
    const own = dir === 1 ? "Up_In" : "Down_In";
    if (!crossoverThroatAllows(stName, own, "arrive")) return false;
    /* ★複々線の中の駅でも、ホームのまま向きを変えられない (発車の向きに渡れない) 向きなら、
         着くときに反対側のホームへ入るしかない (灘の下り。2026-12 利用者の指摘)。
         引上線のある駅 (神戸) は引上線を使う */
    if (!stationBranchLine(stName) && innerTrackExists(STATION_MAP[stName]) &&
        STATION_CROSS_ARRIVE_QUAD.indexOf(stName) < 0 &&
        !(mustCrossOnArrival(stName, dir))) return false;
    return dir === 1 ? !!c.up : !!c.down;
}

/* ------------------------------------------------------------------ のどの渡り線の向き (2026-12)

   ■ 何を直すためのものか (利用者の指摘 ⑦)
     人身事故で灘止まりになった下りの普通が、灘の2番 (下り内) に着いてすぐ大阪方へ発車していた。
     灘の渡り線は 大阪方 (摩耶方) に片渡り1つ・三ノ宮方に両渡り1組 (スクリーンショット(698).png)。
     大阪方の片渡りは「下り内を大阪方から来て上り内へ渡る」向きで、
     下り内のホームから大阪方へ出て上り内へ渡ることはできない。
     STATION_ARRIVAL_CROSSOVER / STATION_REVERSE_BY_CROSSOVER は
     「どちらののどに上下の渡り線があるか」しか持たず、片渡りの向きを見ていなかったため、
     ホームのまま向きを変えて渡り線の無い方向へ発車する (瞬間移動) ことを許していた。

   ■ 表の意味 (Super-TID の TID_JUNCTIONS の形 "l"/"r"/"x" と置く場所から求めたもの。
     tools/check_warp.js を --tid で走らせると食い違いを見張る)
       up   … 上り列車が入ってくる側 (画面の右) ののど
       down … 下り列車が入ってくる側 (画面の左) ののど
       "a"  … 着く列車が、そののどで反対方向の線路へ渡れる (反対側のホームへ入る)
       "d"  … 着いた線路のホームで向きを変えた列車が、そののどで反対方向の線路へ渡って出られる
     表に無い駅・上下で番線を共有する駅・進路の表を持つ駅は、別の決まりで決める (ここでは止めない)。
     甲子園口 (折返線) ・単線の交換駅 (大住・京田辺・JR三山木・祝園。両端で1線にまとまる)・
     播州赤穂 (3線とも相生方につながる) は入れない。 */
const STATION_CROSSOVER_THROAT = {
    "上郡": { up: "ad", down: "ad" }, "相生": { up: "ad", down: "ad" }, "網干": { up: "ad", down: "ad" },
    "英賀保": { up: "ad", down: "ad" }, "姫路": { up: "ad", down: "ad" },
    "御着": { up: "d", down: "" }, "宝殿": { up: "ad", down: "ad" }, "加古川": { up: "ad", down: "ad" },
    "東加古川": { up: "a", down: "" }, "土山": { up: "", down: "a" }, "大久保": { up: "ad", down: "ad" },
    "西明石": { up: "", down: "a" }, "須磨": { up: "", down: "ad" }, "摩耶": { up: "d", down: "" },
    "灘": { up: "ad", down: "a" }, "神戸": { up: "", down: "a" }, "芦屋": { up: "", down: "d" },
    "吹田": { up: "ad", down: "" }, "京都": { up: "ad", down: "" }, "高槻": { up: "a", down: "" },
    "草津": { up: "a", down: "ad" }, "野洲": { up: "ad", down: "ad" }, "篠原": { up: "ad", down: "" },
    "近江八幡": { up: "", down: "d" }, "安土": { up: "a", down: "a" }, "能登川": { up: "", down: "a" },
    "河瀬": { up: "ad", down: "ad" }, "彦根": { up: "ad", down: "ad" }, "米原": { up: "ad", down: "ad" },
    "長浜": { up: "ad", down: "ad" }, "虎姫": { up: "", down: "a" }, "高月": { up: "ad", down: "ad" },
    "木ノ本": { up: "ad", down: "ad" }, "新疋田": { up: "ad", down: "ad" }, "近江塩津": { up: "ad", down: "ad" },
    "敦賀": { up: "ad", down: "ad" }, "大津京": { up: "ad", down: "" }, "堅田": { up: "ad", down: "ad" },
    "和邇": { up: "a", down: "" }, "近江舞子": { up: "ad", down: "" }, "安曇川": { up: "ad", down: "" },
    "近江今津": { up: "ad", down: "ad" }, "永原": { up: "ad", down: "" }, "塚口": { up: "a", down: "ad" },
    /* ★宝塚は向きを取り違えていた (利用者の指摘 2026-12。配線略図 スクリーンショット(709).png を拡大して読み直した)。
         1番 (下り本線・単式) と 2番 (中線)・3番 (上り本線) の島式。上下の渡り線は 2番 (中線) にだけつながり、
           尼崎方ののど … 下り本線 → 2番 (下り列車が 2番へ着ける = "a")。1番から尼崎方の上りへは出られない
           生瀬方ののど … 2番 → 下り本線 (2番で向きを変えて新三田方へ出られる = "d")。上り列車は 1番へは入れない
         以前は { up: "a", down: "d" } (逆) で、宝塚止まりの下りが 1番 (下りの1線しかない本線) に着いて向きを変え、
         夜はそのまま 1番で駅泊して下りの後続 (新三田行き) を朝まで止めていた。
         via … 渡り線がつながる番線 (上り線側の 2番だけ。3番へは渡れない) */
    "宝塚": { up: "d", down: "a", via: ["2"] }, "道場": { up: "", down: "a" }, "新三田": { up: "", down: "ad" },
    "京橋": { up: "ad", down: "ad" }, "放出": { up: "ad", down: "ad" }, "徳庵": { up: "a", down: "" },
    "四条畷": { up: "ad", down: "d" }, "長尾": { up: "ad", down: "a" }, "松井山手": { up: "ad", down: "d" },
    /* 大和路線 … 柏原は 3番で向きを変えた列車が天王寺方へ渡って出る。
       久宝寺は1つの駅 (番線を共有) なので、この表は使われない (crossoverThroatAllows が先に true を返す)。
       実物は八尾方の引上線 (3番の延長) を通して 2番 → 3番 へ移る形 (939・953) */
    "久宝寺": { up: "", down: "a" }, "柏原": { up: "d", down: "" }
};

/**
 * 線路 trackId に居る列車が、駅 stName ののどで上下の渡り線を渡れるか。
 *   kind "arrive" … trackId の向きに進んで着くときに、反対方向の線路へ渡る
 *        "depart" … trackId のホームで向きを変えて、来た方へ出るときに反対方向の線路へ渡る
 * どちらも「trackId の列車が入ってくる側ののど」を通る。
 */
function crossoverThroatAllows(stName, trackId, kind) {
    const t = STATION_CROSSOVER_THROAT[stName];
    if (!t) return true;
    const rt = STATION_ROUTES[stName];
    if (STATION_SHARED_LANES[stName] || (rt && (rt.arrive || rt.depart))) return true;
    const d = trackDirOf(trackId);
    if (!d) return true;
    const s = d === 1 ? t.up : t.down;
    return s.indexOf(kind === "arrive" ? "a" : "d") >= 0;
}

/**
 * のどの渡り線が、その番線につながっているか (STATION_CROSSOVER_THROAT の via。書いていなければどの番線も)。
 * 宝塚は上下の渡り線が 2番 (中線) にだけつながる。3番 (上り本線) からは下りへ渡れず、下りの列車も 3番へは着けない。
 */
function throatLaneOk(stName, trackId, lane) {
    const t = STATION_CROSSOVER_THROAT[stName];
    if (!t || !t.via) return true;
    const e = stationLaneEntry(stName, trackId, lane);
    return !!(e && t.via.indexOf(e.label) >= 0);
}

/** dir の向きに着いて折り返す列車が、反対側のホームへ入るしかない駅か (ホームのままでは渡れない・引上線も無い) */
function mustCrossOnArrival(stName, dir) {
    const own = dir === 1 ? "Up_In" : "Down_In";
    if (!STATION_CROSSOVER_THROAT[stName] || crossoverThroatAllows(stName, own, "depart")) return false;
    if (!crossoverThroatAllows(stName, own, "arrive")) return false;
    if (typeof SIDINGS !== "undefined" && sidingKeyOf(stName)) return false;
    if (typeof stationDrawUpTracks === "function" && stationDrawUpTracks(stName).length) return false;
    return true;
}

/* 引上線・車両基地で方転できる駅。
   渡り線では上下がつながっていないが、引き上げれば向きを変えられる。 */
const STATION_REVERSE_BY_DRAWUP = {
    "大阪":     "環状線ホームの西2本・東海道ホームの東西各1本の引上線 (画像697)。" +
                "ホームでは方転できないので宮原まで引き上げる (STATION_NO_PLATFORM_TURNBACK)",
    "新大阪":   "駅に引上線が無く、宮原操へ引き上げて方転する (画像697/699)",
    "京都":     "駅の南側、4〜7番につながる引上線 (画像693/680)",
    "尼崎":     "西側の引上線 (4番・5番につながる)。渡り線もある (画像698/711)",
    "高槻":     "京都方、内側線のあいだの引上線2本。両渡りでつながる (画像695)",
    "京橋":     "大阪城北詰方の引上線。渡り線もある (画像711)",
    /* 鴫野 … 折り返しはできない (利用者の指摘 2026-12。以前は京橋方の引上線で方転できるとしていた) */
    "向日町操": "吹田総合車両所京都支所。構内で方転する (画像694/681)",
    "宮原操":   "網干総合車両所宮原支所。構内で方転する (画像699/683)"
};

/* 方転できない駅のうち、以前は折り返しに使っていたもの。
   「なぜ使えないか」を残しておく (README とも対応)。 */
const STATION_NO_REVERSE_NOTE = {
    "長岡京":     "下り外↔下り内 と 上り内↔上り外 の片渡りだけ。上下はつながらない (画像694)",
    "西宮":       "外側線の待避線への転てつ器だけ。上下をつなぐ渡り線が無い (画像698)",
    "川西池田":   "2面3線 (上り側に着発線)。上下をつなぐのは北伊丹方の片渡りだけで、着いた向きでは折り返せない (配線略図 PDF)",
    "おごと温泉": "相対式2面2線。渡り線も待避線も無い (画像703)",
    "向日町":     "島式2面4線。同じ向きどうしの渡り線だけ。折り返しは向日町操へ入る (画像694)",
    "茨木":       "島式2面4線＋上下の待避線。上下をつなぐ渡り線が無い (画像695)",
    "竜野":       "島式1面2線＋下りの待避線。上下をつなぐ渡り線が無い (画像725)",
    "住道":       "島式2面4線。待避線だけで上下をつなぐ渡り線が無い (画像727)",
    "平野":       "2面3線＋下りの通過線。1番 (下り副本線) と 3番 (上り副本線) は同じ向きの本線にしかつながらない。上下をつなぐ渡り線が無い (配線略図.net 関西本線 954)"
};

/**
 * その駅で列車の向きを物理的に変えられるか。
 * 遅れの回復・詰まりの緩和が目的でも、false の駅で折り返してはいけない。
 */
function canReverseAt(stName) {
    if (!stName) return false;
    // 上り側と下り側をつなぐ渡り線があるか
    if (STATION_REVERSE_BY_CROSSOVER[stName]) return true;
    // 単線上の1線の駅 (線路が1本なので、そのまま向きを変えられる)
    if (typeof STATION_REVERSE_SINGLE_LINE !== "undefined" && STATION_REVERSE_SINGLE_LINE[stName]) return true;
    // 引上線・車両基地で方転できるか
    if (STATION_REVERSE_BY_DRAWUP[stName]) return true;
    // 進路の表 (STATION_ROUTES) に引上線があるか
    if (typeof stationDrawUpTracks === "function" && stationDrawUpTracks(stName).length) return true;
    // 併設の車両基地 (構内で方転できる)
    if (typeof DEPOTS !== "undefined" && DEPOTS[stName]) return true;
    return false;
}

/* 渡り線でしか方転できない駅で、どちら向きに着いた列車が折り返せるか。
   STATION_ARRIVAL_CROSSOVER (渡り線がホームのどちら側ののどにあるか) から決まるが、
   そこに書けない駅 (複々線の中・折返線) はここに書く。
     up   … 上り列車 (dir=1) が着いて、来た方へ折り返せる
     down … 下り列車 (dir=-1) が着いて、来た方へ折り返せる
   甲子園口 … 折返線 (2番) は立花方でしか本線につながらない。下り (立花方から来た列車) だけ (698)
   吹田     … 東淀川方の下り内↔上り内の両渡り。上り (大阪方から来た列車) が大阪方へ折り返す。
              上りホーム・下りホームのどちらでも折り返せる (696) */
const STATION_REVERSE_SIDE = {
    "甲子園口": { up: false, down: true },
    // 吹田は京都方の引上線で上下どちらからも折り返せる (canReverseAtDir は引上線を先に見る)。渡り線だけで見たときの向き
    "吹田":     { up: true,  down: false }
};

/* 複々線の中の駅でも、終着の列車が渡り線で反対側のホームに入れる駅。
   吹田は大阪方ののどに内側線どうしの両渡りがあり、大阪方から来た当駅止まりは
   下り内側線のホームにも入ってそのまま大阪方へ折り返せる (696)。 */
/* 草津 … 京都方ののどに 下り内↔上り内 の片渡りがあり、京都方から来た当駅止まりは4番 (下り内) に入り、そのまま京都方へ出る (759) */
const STATION_CROSS_ARRIVE_QUAD = ["吹田", "草津"];

/**
 * その駅に dir の向きで着いた列車が、配線の上で来た方へ折り返せるか。
 * canReverseAt() は「その駅のどこかで向きを変えられるか」だけを見るので、
 * 渡り線がホームの片側にしか無い駅 (甲子園口・吹田・須磨など) では向きまで見る必要がある。
 *   引上線・車両基地・単線上の1線の駅 … どちら向きでも折り返せる
 *   渡り線だけの駅 … 渡り線が「着いた側ののど」にあるときだけ
 */
function canReverseAtDir(stName, dir) {
    if (!canReverseAt(stName)) return false;
    if (!dir) return true;
    if (STATION_REVERSE_SINGLE_LINE[stName] || STATION_REVERSE_BY_DRAWUP[stName]) return true;
    if (typeof stationDrawUpTracks === "function" && stationDrawUpTracks(stName).length) return true;
    if (typeof DEPOTS !== "undefined" && DEPOTS[stName]) return true;
    if (typeof SIDINGS !== "undefined" && sidingKeyOf(stName)) return true;
    // ★のどの渡り線が、着いても (反対側のホームへ入る) 発車でも (ホームで向きを変える) 渡れない形なら折り返せない
    const own = dir === 1 ? "Up_In" : "Down_In";
    if (STATION_CROSSOVER_THROAT[stName] && !crossoverThroatAllows(stName, own, "arrive") &&
        !crossoverThroatAllows(stName, own, "depart")) return false;
    const side = STATION_REVERSE_SIDE[stName] || STATION_ARRIVAL_CROSSOVER[stName];
    if (!side) return true;
    return dir === 1 ? !!side.up : !!side.down;
}

/**
 * 列車が終点として止まれる駅 (その向きに着いて折り返せる・入区できる・線区の端) の一覧。
 * 指令の行先変更の候補と、輸送障害のときの打ち切り駅を、決め打ちの表ではなく
 * 線路の定義 (渡り線・引上線・車両基地) から作る。
 *   dir を省くと、どちらかの向きで終点にできる駅すべて。
 */
function terminableStations(dir) {
    const out = [];
    const seen = {};
    const push = (n) => { if (n && !seen[n]) { seen[n] = true; out.push(n); } };
    const names = STATIONS.map(s => s.name)
        .concat(Object.values(KOSEI_STATIONS_MAP))
        .concat(Object.values(FUKUCHI_STATIONS_MAP))
        .concat(Object.values(TOZAI_STATIONS_MAP))
        .concat(Object.values(AKO_STATIONS_MAP))
        .concat(Object.values(SAGANO_STATIONS_MAP));
    names.forEach(n => {
        const st = STATIONS[STATION_MAP[n]];
        if (st && st.name === n && st.isSeparateLine) return;     // 向日町操は駅ではない (下で別に足す)
        if (dir ? canReverseAtDir(n, dir) : canReverseAt(n)) push(n);
    });
    return out;
}

/**
 * いまの位置から進行方向の前方で、いちばん近い「方転できる駅」。
 * 方転できない駅で折り返しを作らないための代わりの行先に使う。
 * 見つからなければ null。
 */
function nextReversibleAhead(stName, dir) {
    const here = STATION_MAP[stName];
    if (here === undefined) return null;
    for (let i = here + dir; i >= 0 && i < STATIONS.length; i += dir) {
        const n = STATIONS[i].name;
        if (STATIONS[i].isSeparateLine) continue;   // 向日町操などは本線の駅ではない
        if (STATIONS[i].branchOnly) continue;       // 播州赤穂は赤穂線だけの位置
        if (canReverseAtDir(n, dir)) return n;
    }
    return null;
}

/** その番線から引上線へ入れるか */
function canUseDrawUp(stName, trackId, lane) {
    const list = stationDrawUpTracks(stName);
    if (!list.length) return false;
    const map = stationLaneMap(stName);
    const e = stationLaneEntry(stName, trackId, lane);
    if (!e) return false;
    return list.some(d => d.from.indexOf(e.label) >= 0);
}

/* ------------------------------------------------------------------ 番線を共有する駅

   尼崎は、本線・JR宝塚線・JR東西線の列車が同じ番線に入る。
   TrackManager も、上り4本・下り4本のレーン配列を4つの線路で共有している
   (js/05-track-manager.js の amaUpLanes / amaDownLanes)。

   そのため番線は「線路IDごとの何番目か」ではなく
   「上り側の通し番号 / 下り側の通し番号」で決まる。
   ★ここを線路IDごとに引いていたため、レーン2・3の列車がどちらも
     「その線路の最後のレーン」に丸められ、まったく同じ高さに
     2本の列車が描かれていた (実測 1872px² の重なり)。 */
/* 番線を共有する駅。
     "side" … 上り側どうし・下り側どうしで共有する (尼崎・相生)。
              尼崎は本線・JR宝塚線・JR東西線、相生は本線 (上郡方) と赤穂線。
     "all"  … 上下すべての番線を共有する。単線区間の駅と線区の端の駅。
              どちら向きの列車も、配線でつながっている番線ならどれにでも入れる。
                上郡 … 山陽本線の西の端。中線をはさんで上下本線が両端でつながる
                播州赤穂 … 赤穂線 (相生〜播州赤穂は単線)
                坂越・西相生 … 赤穂線の単線の駅
                京田辺・同志社前・下狛・西木津・木津 … 学研都市線の単線区間の駅
   ★大住・JR三山木・祝園 (交換駅) は上下の線が分かれているので共有しない。 */
const STATION_SHARED_LANES = {
    "尼崎": "side", "大阪": "side",
    "芦屋": "side",     // 4番・1番は外側線からも内側線からも入れる (698)
    /* 京都・野洲 (2026-10、高画質の配線略図) … 上り側の線路と下り側の番線がつながる。
         京都: 西大路方から来た上り電車線の列車は4番 (下り側の島式) に入る。
         野洲: 中線 (2番) を上下どちらの列車も使う。どの線路からどの番線へ入れるかは STATION_ROUTES で決める */
    "京都": "all", "野洲": "all",
    /* 相生・網干・英賀保 … 中線 (網干は折返し線) が両端で上下本線につながり、
       上下どちらの列車も使う。どの線路からどの番線へ入れるかは STATION_ROUTES で決める。 */
    "相生": "all", "網干": "all", "英賀保": "all",
    "上郡": "all", "播州赤穂": "all", "坂越": "all", "西相生": "all",
    "京田辺": "all", "同志社前": "all", "下狛": "all", "西木津": "all", "木津": "all",
    /* 嵯峨野線 … 京都の 30〜33番は頭端式 (上下どちらの列車も使う)。園部は線区の端で、上下本線のあいだに両渡りがある */
    "京都 嵯峨野線": "all", "園部": "all",
    /* 草津線 … 棒線の駅 (甲西・寺庄・油日) と、両方向に発着できる貴生川 (1・3番)・柘植 (3・2番)・草津 (1・2番) */
    "甲西": "all", "寺庄": "all", "油日": "all", "貴生川": "all", "柘植": "all", "草津 草津線": "all",
    /* 大和路線 … JR難波は通過式の4線の終点 (今宮方の両渡りでどの番線にも入れる)。王寺は 3番が上下副本線、
       奈良は 3・4番が3方向に出られる中線。どの線路からどの番線へ入れるかは STATION_ROUTES */
    "JR難波": "all", "王寺": "all", "奈良": "all"
};

/* 1つの駅にした乗り換え駅 (MERGED_STATIONS) の番線の共有と進路。
   どの線区の線路のブロックも同じレーンの配列 ("all")。線区ごとに入れる番線・出られる番線を進路の表にする。
   ★すでに進路の表のある駅 (京橋の引上線) は、その表に足す */
(function () {
    for (const tn in MERGED_TABLES) {
        const t = MERGED_TABLES[tn];
        STATION_SHARED_LANES[tn] = "all";
        const def = STATION_ROUTES[tn] = STATION_ROUTES[tn] || {};
        def.arrive = def.arrive || {}; def.depart = def.depart || {};
        const m = MERGED_STATIONS[t.station];
        t.lines.forEach(key => {
            const L = BRANCH_LINE_BY_KEY[key], sp = m.lines[key];
            if (!L) return;
            const arrUp = sp.arrUp || sp.up, arrDown = sp.arrDown || sp.down;
            const dep = sp.depart || [];
            if (!sp.depart) [sp.up, sp.down, arrUp, arrDown].forEach(a => (a || []).forEach(lb => { if (dep.indexOf(lb) < 0) dep.push(lb); }));
            if (arrUp.length) def.arrive[L.prefix + "_Up"] = arrUp.slice();
            if (arrDown.length) def.arrive[L.prefix + "_Down"] = arrDown.slice();
            def.depart[L.prefix + "_Up"] = dep.slice();
            def.depart[L.prefix + "_Down"] = dep.slice();
        });
    }
})();

/* 大阪環状線・桜島線で向きを変えられる駅 (配線略図 940〜943)。ほかの環状線の駅は分岐器の無い停留所 */
STATION_SHARED_LANES["桜島"] = "all";
Object.assign(STATION_REVERSE_SINGLE_LINE, {
    "桜島": "ゆめ咲線の終点。島式1面2線の行き止まりで、どちらの番線からも西九条方へ出る"
});
Object.assign(STATION_REVERSE_BY_CROSSOVER, {
    // 西九条: 野田方に 内回り→外回り の片渡り。ゆめ咲線の中線 (2・3番) は1線で、着いた線のまま向きを変える (942)
    "西九条": [["LoopW_Up", "LoopW_Down"], ["Sakurajima_Up", "Sakurajima_Down"]]
});
Object.assign(STATION_REVERSE_BY_DRAWUP, {
    "天王寺":      "環状線ホームの西側 (新今宮方) に引上線2本。12・13番・14番からつながる (940)",
    "大阪 環状線": "環状線ホームの福島方に引上線2本。1番・2番の両方からつながる (942)"
});

/* 新大阪の進路 (2026-12。Wikipedia「新大阪駅」2023-03-18 改正以降ののりば)。
     本線の列車 … 上り外 4 (特急)・5 (上通は通過)、上り内 5・6、下り内 7・8、下り外 9・10 (8 へも渡れる)。
                  1〜3番 (梅田貨物線・おおさか東線のホーム) には入らない
     はるか・くろしお 京都方面 … 梅田貨物線 (UmedaN_Up) から 1番 (一部 2番) に着き、上り外へ出る
     はるか・くろしお 関西空港・和歌山方面 … 本線の下り外から渡って 3番 (くろしおは 2番) に着き、梅田貨物線 (UmedaN_Down) へ
     おおさか東線 … 放出・久宝寺方面は 1番 (一部 2番)、大阪方面は 3番 (一部 2番)。新大阪止まりは 2番で向きを変える
   本線とつながる線路 (下り外 → 梅田貨物線、梅田貨物線 → 上り外) は LINE_JUNCTIONS で移る (着く番線はこの表の arrive) */
Object.assign(STATION_ROUTES, {
    "新大阪": {
        arrive: {
            Up_Out: ["4", "上通", "5"], Up_In: ["5", "6"], Down_In: ["7", "8"], Down_Out: ["9", "10", "8"],
            UmedaN_Up: ["1", "2"], Higashi_Up: ["1", "2"], UmedaN_Down: ["3", "2"], Higashi_Down: ["3", "2"]
        },
        depart: {
            Up_Out: ["4", "上通", "5", "1", "2"], Up_In: ["5", "6"], Down_In: ["7", "8"], Down_Out: ["8", "9", "10"],
            UmedaN_Up: ["1", "2"], Higashi_Up: ["1", "2"], UmedaN_Down: ["3", "2"], Higashi_Down: ["3", "2"]
        }
    }
});
Object.assign(STATION_PLATFORM_USE, {
    "新大阪": { "特急": { normal: ["4", "9", "10", "1", "3", "2"] } }
});
/* 草津の進路 (草津線のホームを本線と共有。2026-12)。本線の列車は 1番に入らない。草津線の列車は 2・1番。
   2番は本線の下り外と同じホームで、京都・向日町からの営業回送は渡り線でここへ入って草津線と行き来する */
Object.assign(STATION_ROUTES, {
    "草津": {
        arrive: { Up_Out: ["上通", "6"], Up_In: ["5"], Down_In: ["4"], Down_Out: ["3", "下通", "2"],
                  Kusatsu_Up: ["2", "1"], Kusatsu_Down: ["1", "2"] },
        depart: { Up_Out: ["上通", "6"], Up_In: ["5"], Down_In: ["4"], Down_Out: ["3", "下通", "2"],
                  Kusatsu_Up: ["1", "2"], Kusatsu_Down: ["1", "2"] }
    }
});

/** 番線の対応表から、その線路の列車が使うレーンの並びを返す (共有の駅は共有のぶん) */
function _laneArrOf(stName, map, key) {
    const mode = STATION_SHARED_LANES[stName];
    if (mode === "all") return map.Up_Out.concat(map.Up_In, map.Down_In, map.Down_Out);
    if (mode) {
        const up = (key === "Up_Out" || key === "Up_In");
        return up ? map.Up_Out.concat(map.Up_In) : map.Down_In.concat(map.Down_Out);
    }
    return map[key];
}

/**
 * (駅, 線路ID, レーン番号) が指す番線のレーン情報を返す。無ければ null。
 * 番線を共有する駅では、上り側・下り側の通し番号で引く。
 */
function stationLaneEntry(stationName, trackId, lane) {
    /* 新しい線区の線路が、本線・別の線区の駅 (大阪・京橋・天王寺 …) を通るときは、その駅の番線の表を当てはめない
       (配線図を取り込むまで。本線の大阪の「通過線」を環状線の列車のホームの無い線と取り違えないように) */
    if (newLineForeignStation(stationName, trackId)) return null;
    stationName = platKey(stationName, trackId);
    const map = stationLaneMap(stationName);
    const key = _laneKeyOf(trackId, stationName);
    const arr = _laneArrOf(stationName, map, key);
    if (!arr || !arr.length) return null;
    return arr[Math.min(Math.max(lane, 0), arr.length - 1)] || null;
}

/**
 * レーンの配列から、その列車が入っている枠だけを空ける。
 * ★lanes[train.lane] を決め打ちで空けてはいけない。入区した列車や
 *   番線を移った列車は train.lane が古いままのことがあり、
 *   そこに入っている別の列車の在線を消してしまう (番線を共有する駅で目立った)。
 */
function freeOwnLane(lanes, train) {
    if (!lanes) return false;
    const at = lanes.indexOf(train);
    if (at < 0) return false;
    lanes[at] = null;
    return true;
}

/** 分岐線・北方貨物線の線路IDを、駅の配線での線路IDに読み替える */
function _laneKeyOf(trackId, stName) {
    if (isBranchTrack(trackId)) {
        // 本線の駅のレーンを使う線区 (新大阪のおおさか東線・梅田貨物線は上り外。MERGED_STATIONS の mainKey)
        const mk = stName && mergedMainKey(stName, trackId);
        if (mk) return mk;
        return trackDirOfBranch(trackId) === 1 ? "Up_Out" : "Down_Out";
    }
    if (trackId === "Up_Hoppo") return "Up_Out";
    if (trackId === "Down_Hoppo") return "Down_Out";
    return trackId;
}

/** (駅, 線路ID, レーン番号) の番線名。無ければ null */
function platformLabelOf(stationName, trackId, lane) {
    const e = stationLaneEntry(stationName, trackId, lane);
    return e ? e.label : null;
}

/** その番線にホームがあるか (側線・待避線なら false) */
function isPlatformLane(stationName, trackId, lane) {
    const e = stationLaneEntry(stationName, trackId, lane);
    return e ? e.platform : false;
}

/** (駅, 線路ID, レーン番号) の縦位置の仮想座標。無ければ null */
function laneVirtualY(stationName, trackId, lane) {
    const e = stationLaneEntry(stationName, trackId, lane);
    return e ? e.virt : null;
}

/**
 * (駅, 線路ID, レーン番号) の縦位置。
 * 4本の基準線の縦位置を渡すと、その番線の位置を返す。無ければ null。
 *
 * ★番線名と同じ対応表 (stationLaneEntry / stationLaneYPositions) から
 *   引くので、画面に描く位置と、駅の在線表・列車情報・発車標に出る
 *   番線名が必ず一致する。
 *   尼崎のように本線・JR宝塚線・JR東西線が着発線を共有する駅でも、
 *   どの線区の列車も「その番線の位置」に描かれる。
 */
function stationLaneY(stName, trackId, lane, upOutY, upInY, downInY, downOutY) {
    const e = stationLaneEntry(stName, trackId, lane);
    if (!e || !(e.index >= 0)) return null;
    stName = platKey(stName, trackId);
    const ys = stationLaneYPositions(stName, upOutY, upInY, downInY, downOutY);
    return (ys[e.index] !== undefined) ? ys[e.index] : null;
}

/* 分岐の駅で、分岐線の列車だけが使う着発線の番線名。
   山科・近江塩津の湖西線の線路は、本線と同じ駅名のブロックを別に持っている。
   番線の対応表 (stationLaneMap) は本線の4線ぶんしか持たないので、そのまま引くと
   湖西線の着発線が「上通」「下通」(本線の通過線) と同じ名前になってしまう。
   画面に出すときだけ、ここで正しい呼び方に直す。
     山科 … 湖西線の近江今津方面が1番、京都方面が4番 (README の山科の項) */
const JUNCTION_BRANCH_PLATFORMS = {
    "山科": { Kosei_Up: "1", Kosei_Down: "4" }
};

/** 画面に出す番線名 (分岐の駅の分岐線の着発線も正しく呼ぶ) */
function displayPlatformLabel(stName, trackId, lane) {
    const j = JUNCTION_BRANCH_PLATFORMS[stName];
    if (j && j[trackId]) return j[trackId];
    if (isSaganoTrack(trackId) && stName === "京都") return platformLabelOf(stName, trackId, lane);
    const bLine = branchLineOfTrack(trackId);
    if (bLine && !stationBranchLine(stName) && !STATION_SHARED_LANES[stName]) {
        // 線名は短い呼び方 (以前の書き方どおり「宝塚線」「東西線」)
        const line = { fukuchi: "宝塚線", tozai: "東西線" }[bLine.key] || bLine.name;
        if (bLine.isNew) return line + (trackDirOf(trackId) === 1 ? bLine.upName : bLine.downName) + "着発線";
        return line + (trackDirOf(trackId) === 1 ? "上り" : "下り") + "着発線";
    }
    return platformLabelOf(stName, trackId, lane);
}

/** 番線の呼び方。数字なら「4番線」、「上待」などはそのまま */
function platformText(label) {
    if (label === null || label === undefined || label === "") return "";
    return /^[0-9]+$/.test(String(label)) ? label + "番線" : String(label);
}

/**
 * その列車がいま「駅に居る」なら番線を返す。駅間なら null。
 * 画面に番線を出すときは必ずここを通す。
 */
function trainPlatformLabel(game, t) {
    if (!t || t.state === "in_depot" || t.state === "finished") return null;
    const blks = game.trackMgr.blocks[t.trackId];
    if (!blks) return null;
    const b = blks[t.currBlockIndex];
    if (!b || b.x === -1000) return null;
    if (!b.isStation && !b.hoppoStationName) return null;   // 駅間は出さない
    if (isFreightTerminalTrack(t.trackId)) return freightTerminalLaneLabel(t.trackId, t.lane);
    const st = blockStationName(b);
    if (!st) return null;
    return platformLabelOf(st, t.trackId, t.lane);
}
