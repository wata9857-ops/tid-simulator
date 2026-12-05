/* 留置場(車庫)の定義と、その構内配線。

   DEPOTS        … シミュレーター上の留置場。capacity は出区待ち列車を置ける数。
   DEPOT_LAYOUTS … 構内配線図の再現。同梱の配線略図(スクリーンショット)をもとに、
                   線群・留置線・収容両数を書き起こしたもの。
                   留置場をクリックしたときの構内図表示 (js/22-depot-view.js) で使う。

   tracks の各項目
     label … 線名 (画面に出す)
     cars  … その線に留置できる両数
     kind  … stabling(電留線) / shed(検修庫) / wash(洗浄線) / siding(待避・副本線)
*/
/* turnbackFirst … 折り返しの要になる駅の留置線。
     着いた列車をここへ入れるのは「運用の終わり」だけにする。
     いちいち入区させると出区待ちの列に並んで5〜10分止まり、
     線区の列車が薄くなって後続が詰まる
     (実測: 1分以上動けない列車が 7% → 19%)。 */
const DEPOTS = {
    "姫路": { capacity: 4, trains: [], drawOffset: { x: 0.5, y: 0 }, display: "姫路〜東姫路間" },
    /* ★網干総合車両所 (配線略図 スクリーンショット(725).png)。
       網干駅の竜野方、下り本線の南側に広がる大きな車両所で、
       網干駅の下り側 (2番・3番) から出入りする。
       姫路より西を線路図に入れたので、姫路電留線の別名ではなく実在の位置に置く。 */
    "網干": { capacity: 8, trains: [], drawOffset: { x: 0.5, y: 40 }, display: "網干〜竜野間 (網干総合車両所)" },
    "西明石": { capacity: 4, trains: [], drawOffset: { x: 0.5, y: -40 }, display: "西明石〜明石間" },
    "宮原操": { capacity: 6, trains: [], drawOffset: { x: 0, y: -120 }, display: "宮原操" },
    "高槻": { capacity: 4, trains: [], drawOffset: { x: 0.5, y: -40 }, display: "高槻〜島本間" },
    /* prep … 出区の準備。発車の lead 秒前 (範囲) に構内の着発線へ据え付け、
              車両の点検・ブレーキ試験をしてから本線へ出る。据え付けてから発車まで最低 min 秒。
              着発線は keepFree 本を入区・他の出区のために空けておく。
       ★以前は発車の15秒前に着発線へ現れ、すぐ本線へ出ていくので、
         着発線に列車がいるのが一瞬しか見えなかった (利用者の指摘)。 */
    "向日町操": { capacity: 6, trains: [], drawOffset: { x: 0, y: -120 }, display: "向日町操",
                  prep: { lead: [1200, 1800], min: 600, keepFree: 1, lanes: /着発/ } },
    /* ★京都駅の留置線・引上線。
       配線略図 (スクリーンショット(693).png / (680).png) のとおり、
       京都駅の南側 (下り線の外側) に、西へ向かって行き止まりの
       留置線・引上線が4本並び、その先に京都貨物・梅小路運転区がある。

       これを持っていなかったため、京都止まりの列車は折り返せないと
       必ず「向日町操行きの回送」になっていた。実際の運用では、
       京都止まりの列車の多くは駅の引上線で折り返すか、
       駅の留置線に入って次の運用に入る。 */
    "京都": { capacity: 6, trains: [], drawOffset: { x: 0.5, y: 40 },
              display: "京都駅 留置線・引上線", turnbackFirst: true },
    "草津": { capacity: 2, trains: [], drawOffset: { x: 0.5, y: 0 }, display: "草津〜栗東間" },
    "野洲": { capacity: 6, trains: [], drawOffset: { x: 0.5, y: 0 }, display: "野洲〜篠原間" },
    "米原": { capacity: 4, trains: [], drawOffset: { x: 0.5, y: 0 }, display: "米原〜坂田間" },
    /* ★尼崎駅の電留線・引上線。
       配線略図 (スクリーンショット(709).png / (711).png) のとおり、
       尼崎は本線・JR宝塚線・JR東西線が集まる駅で、
       西側 (塚本・立花方) に引上線と電留線がある。
       持っていなかったため、尼崎で運用を終えた列車は宮原操へ
       回送するしかなく、尼崎に滞泊する編成 (FLEET_BASES の16%) は
       出区する枠が無いので一日じゅう使われなかった。 */
    "尼崎": { capacity: 4, trains: [], drawOffset: { x: -0.5, y: 40 },
              display: "尼崎〜塚本間", turnbackFirst: true },
    /* ★JR東西線・片町線(学研都市線)の車両を受け持つ放出の電留線。
       電留線は放出駅の四条畷方 (放出〜徳庵間) にある。
       以前は線路図で放出の京橋方 (鴫野との間) に描いていて、実物と逆だった。
       出区した列車は放出駅の番線に据え付けられ、本線へ向かう列車は
       そこから尼崎方 (下り) へ出る。四条畷方へ出る線路はこの線路図に無い。 */
    "放出": { capacity: 6, trains: [], drawOffset: { x: 0.5, y: 0 }, display: "放出〜徳庵間", line: "Tozai" },
    /* ★祝園の留置線 (配線略図 スクリーンショット(728).png)。
       2番のりば (下の線) から京田辺方で分かれ、西木津方が行き止まりの留置線が2本。
       学研都市線の 207系・321系 (7両) を2本まで置き、朝の京橋方面の始発を受け持つ。
       ふだんの折り返し列車は入れず、運用を終えた列車だけが入る (turnbackFirst)。 */
    "祝園": { capacity: 2, trains: [], drawOffset: { x: 0, y: 0 }, display: "祝園 留置線", line: "Tozai",
              turnbackFirst: true, maxCars: 14, yardDraw: { ref: "(728)" } },
    /* ★奈良支所 (佐保) — 木津から関西本線を奈良方へ入った所にある車両基地。
       線路図の外なので、出入りは木津 (学研都市線の終点) で行う。奈良行きの列車は木津から
       線路図の外へ出て奈良支所に入り、朝は奈良支所を出た列車が木津から学研都市線へ入る。
       木津で折り返すふだんの列車は入れない (turnbackFirst)。 */
    "木津": { capacity: 4, trains: [], drawOffset: { x: 0.9, y: 0 }, display: "奈良支所 (佐保) ※木津から関西本線",
              plateName: "奈良支所 (佐保)",
              line: "Tozai", turnbackFirst: true, beyond: "奈良" },
    // ★追加: JR宝塚線の始発を受け持つ新三田の電留線
    "新三田": { capacity: 6, trains: [], drawOffset: { x: -0.5, y: 0 }, display: "新三田〜広野間", line: "Fukuchi" },
    /* ★湖西線の近江今津の電留線 (利用者の指摘 2026-12)。京都支所の 221系・223系が夜を明かし、
         朝の京都方面の始発を受け持つ。編成の在庫 (js/06-fleet.js の FLEET_BASES) はあったが、
         線路図の留置場が無かったので、出区・入区ができなかった。 */
    "近江今津": { capacity: 4, trains: [], drawOffset: { x: 0.5, y: 0 }, display: "近江今津 電留線", line: "Kosei" },
    /* ★北陸線の敦賀の留置線 (利用者の指摘 2026-12)。網干の 223系・225系 (新快速・普通) が夜を明かし、
         朝の米原・京都方面の始発を受け持つ。 */
    /* ★drawOffset.x は線路の端の内側 (新疋田方) に向ける (-0.5)。敦賀は線路図のいちばん端の駅で、
         +0.5 だと Super-TID では画面の左の外 (負の座標)、旅客向けの線路図では右端の外に描いていて、
         スクロールしても見えなかった (利用者の指摘 2026-12)。 */
    "敦賀": { capacity: 4, trains: [], drawOffset: { x: -0.5, y: 0 }, display: "敦賀 留置線" }
};

/* 留置場の在線リスト (DEPOTS[x].trains) の管理。

   ★修正: これまで各所から直接 push していたため
            ・同じ列車が二重に登録される
            ・消滅した列車や、すでに出区した列車が残り続ける
          という状態になり、DEPOTS[x].trains.length が実際より多く見えていた。
          この数は入区の可否判定 (capacity) や指令パッドの表示に使われるため、
          入区できずに消滅する列車が増える原因にもなっていた。
          登録・削除・掃除をここに集約する。
*/

/**
 * その留置場から出区するときに乗る線路を決める。
 *
 * ★留置場は本線だけでなく、JR東西線(放出)や北方貨物線(宮原操)にも面している。
 *   以前は一律に本線(Up_In/Down_In)を返していたため、
 *   放出の電留線から出た列車が本線の摂津富田付近に置かれようとして失敗し、
 *   出区のたびに消滅していた。
 */
/**
 * 宮原から神戸・宝塚方 (尼崎より先) へ回送するとき、北方貨物線を通るか。
 *
 * ★実際の宮原支所は新大阪の西隣、北方貨物線 (吹田貨タ〜宮原操〜塚本信号場〜尼崎) の途中にある。
 *   JR宝塚線・JR神戸線・JR東西線 (いずれも尼崎で分かれる) への入出区の回送は
 *   北方貨物線を通って尼崎と行き来し、大阪駅は通らない
 *   (Wikipedia「北方貨物線」: 定期旅客列車は無いが宮原支所へ入出庫する回送列車が走る)。
 *   以前は宮原の回送がすべて新大阪から本線に出ていたので、
 *   宝塚線・神戸線への送り込みまで 新大阪→大阪→塚本→尼崎 と大阪を通っていた (利用者の指摘)。
 *   大阪・京都方 (新大阪より東) への回送は、いままでどおり新大阪の位置で本線に出入りする。
 */
function miyaharaViaHoppo(dest, type) {
    if (type !== "回送" && type !== "臨時") return false;   // 客扱いをする列車は新大阪から出る
    if (!dest || dest === "大阪" || dest === "宮原操") return false;
    const name = dest;
    if (Object.values(FUKUCHI_STATIONS_MAP).indexOf(name) >= 0) return true;
    if (Object.values(TOZAI_STATIONS_MAP).indexOf(name) >= 0) return true;
    const idx = (typeof fleetIndexOf === "function") ? fleetIndexOf(name) : STATION_MAP[name];
    return idx !== undefined && idx !== null && idx <= STATION_MAP["尼崎"];
}

/* ------------------------------------------------------------------ 宮原の連絡線の分岐

   ★宮原操から本線へ出る列車は、宮原〜新大阪の連絡線を通って新大阪の京都方 (北の端) で本線に出る。
     以前は新大阪の駅ブロックに直接置いていたので、宮原からの回送 (大阪始発の送り込みなど) が
     新大阪のホームにいきなり現れ、宮原操行きも新大阪のホームで消えていた (利用者の指摘 2026-12)。
     線路図の上では、新大阪の京都方の駅間ブロック (新大阪のすぐ隣) を連絡線の分岐とし、
       ・出区する列車はそこに現れて走り出す (下りは新大阪を通って大阪へ、上りは京都方へ)
       ・宮原操行きはそこまで走って連絡線へ入る (上りは新大阪を通り抜けてから)
     神戸・宝塚・東西線方は北方貨物線を通り、塚本〜尼崎の駅間 (塚本信号場の分岐) で本線に出入りする。 */
/** 宮原〜新大阪の連絡線が本線につながるブロックの番号 (新大阪の京都方の駅間) */
function miyaharaJunctionIndex() {
    return STATION_MAP["新大阪"] * UNITS_PER_STATION + 1;
}
/** そのブロックが宮原〜新大阪の連絡線の分岐か (本線の4線) */
function isMiyaharaJunction(trackId, blk) {
    return !!blk && /^(Up|Down)_(In|Out)$/.test(trackId || "") && blk.index === miyaharaJunctionIndex();
}
/** そのブロックが塚本〜尼崎の駅間 (北方貨物線が塚本信号場で本線と分かれる所) か */
function isTsukamotoAmagasakiGap(blk) {
    if (!blk || blk.isStation || blk.x === -1000) return false;
    const a = STATION_MAP["尼崎"] * UNITS_PER_STATION;
    return blk.index > a && blk.index < a + UNITS_PER_STATION;
}
/**
 * 宮原操から本線 (北方貨物線でない線路) へ出る列車の最初のブロック。
 * 新大阪始発の上りの営業列車だけは、連絡線から新大阪のホームに据え付けてから客扱いをして出る。
 */
function miyaharaMainStartBlock(blks, dir, type) {
    if (!blks) return null;
    if (dir === 1 && PASSENGER_TYPES.indexOf(type) >= 0) {
        return blks.find(b => b.isStation && b.stationIdx === STATION_MAP["新大阪"]) || null;
    }
    const b = blks[miyaharaJunctionIndex()];
    return (b && b.x !== -1000) ? b : null;
}

function depotTrackId(depotName, dir, type, dest) {
    const dep = DEPOTS[depotName];
    const line = dep && dep.line;
    if (line === "Tozai")   return (dir === 1) ? "Tozai_Up" : "Tozai_Down";
    if (line === "Fukuchi") return (dir === 1) ? "Fukuchi_Up" : "Fukuchi_Down";
    if (line === "Kosei")   return (dir === 1) ? "Kosei_Up" : "Kosei_Down";
    /* 宮原操は北方貨物線の途中にあり、新大阪の西で本線ともつながっている。
       ・大阪・京都方 (新大阪より東・大阪止まり) への出区 … 新大阪の位置で本線へ出る
       ・神戸・宝塚・東西線方 (尼崎より先) への回送   … 北方貨物線を下って尼崎へ (大阪を通らない)
       行先が分からないときは、いままでどおり本線から出す。 */
    if (depotName === "宮原操") {
        if (type === "貨物") return (dir === 1) ? "Up_Hoppo" : "Down_Hoppo";
        if (dir === -1 && miyaharaViaHoppo(dest, type)) return "Down_Hoppo";
        return (dir === 1) ? "Up_Out" : "Down_Out";
    }

    // --- 本線。優等・回送・貨物は外側線、普通・快速は内側線から出る。
    let tid = (dir === 1) ? "Up_In" : "Down_In";
    if (["貨物", "回送", "臨時", "特急", "新快速"].includes(type)) {
        tid = tid.replace("In", "Out");
    }
    // 複々線 (西明石〜草津) の外はすべて外側線扱い
    const idx = STATION_MAP[depotName];
    if (idx === undefined || idx < STATION_MAP["西明石"] || idx > STATION_MAP["草津"]) {
        tid = tid.replace("In", "Out");
    }
    if (depotName === "向日町操" && dir === -1) tid = "Down_Out";
    return tid;
}

/** 留置場へ列車を登録する。すでに入っている場合は何もしない。 */
function depotAdd(depotName, train) {
    const dep = DEPOTS[depotName];
    if (!dep) return false;
    depotRemove(train);                       // 別の留置場に残っていたら外す
    if (dep.trains.indexOf(train) < 0) dep.trains.push(train);
    return true;
}

/* 留置場の別名。
   (以前は網干総合車両所や松井山手の電留線が線路図の範囲の外にあったので、
   線路図の上では、いちばん近い駅の留置線から出入りするものとして扱う。
   出入区の処理がどちらの名前で呼ばれても同じ留置場を指すようにしていた) */
/* ★姫路より西 (網干・播州赤穂・上郡) と学研都市線 (松井山手・四条畷) は
   線路図に入れたので、別名はもう要らない。網干は実在の網干総合車両所。 */
const DEPOT_ALIAS = {};

/** 留置場の名前を、DEPOTS の見出しに直す。 */
function depotKeyOf(name) { return DEPOT_ALIAS[name] || name; }

/** すべての留置場の在線リストから、その列車を外す。 */
function depotRemove(train) {
    for (const name in DEPOTS) {
        const list = DEPOTS[name].trains;
        for (let i = list.length - 1; i >= 0; i--) {
            if (list[i] === train) list.splice(i, 1);
        }
    }
}

/**
 * その留置場に出区待ちの列車をもう1本置けるか。
 * ★入区した列車は、編成を在庫に返したあとも「空の予備の枠」(編成も出区予定も無い) として
 *   在線リストに残る。枠の少ない留置場 (祝園の2本) では、朝に入った空の枠が一日じゅう
 *   枠を埋め、出区計画が「満線」と見て祝園の編成を一度も出していなかった (利用者の指摘 1.)。
 *   満線のときは、空の枠を1つ片付けてから判定する。
 */
function depotHasRoom(name, limit) {
    const dep = DEPOTS[depotKeyOf(name)];
    if (!dep) return false;
    const cap = (limit === undefined) ? dep.capacity : limit;
    while (dep.trains.length >= cap) {
        const empty = dep.trains.find(t => t && t.state === "in_depot" && !t.depotOutConfig &&
                                           !t.forceDepotOut && !(t.vehicles && t.vehicles.length));
        if (!empty) break;
        empty.remove();
    }
    return dep.trains.length < cap;
}

/**
 * 留置場に置いてある特急編成・機関車 (通勤形の在庫 game.fleet.pools とは別の在庫)。表示用。
 * ★以前は構内図・在線の一覧に通勤形しか出ず、向日町操で夜を明かす 683系・281系や、
 *   宮原操の DD51 が見えなかった (利用者の指摘 2026-12)。
 *   特急編成は ExpressFleetPool、工臨の機関車・貨車は WorkLocoPool が「いまどこに居るか (at)」を持つ
 *   (js/24-service-rules.js)。列車に入っている間は在庫に居ないので、ここには出ない。
 */
function depotExtraStock(name) {
    const key = depotKeyOf(name), out = [];
    if (typeof ServiceRules === "undefined") return out;
    const ep = ServiceRules.expressPool;
    if (ep) {
        for (const k in ep.pools) {
            ep.pools[k].concat(ep.addons[k] || []).forEach(v => { if (v.at === key) out.push(v); });
        }
    }
    const wp = ServiceRules.workPool;
    if (wp) wp.locos.concat(wp.cars).forEach(v => { if (v.at === key) out.push(v); });
    return out;
}

/** 留置場の待機編成の数 (通勤形＋特急編成・機関車)。表示用。 */
function depotIdleCount(game, name) {
    return (game && game.fleet ? game.fleet.poolAt(name).length : 0) + depotExtraStock(name).length;
}

/** 消滅済み・すでに本線へ出た列車を在線リストから取り除く。毎Tick呼ぶ。 */
function depotPrune() {
    for (const name in DEPOTS) {
        const list = DEPOTS[name].trains;
        for (let i = list.length - 1; i >= 0; i--) {
            const t = list[i];
            if (!t || t.state !== "in_depot") list.splice(i, 1);
        }
    }
}

/**
 * 留置場の待機編成 (在庫) を1本、出区を待つ列車にする (指令の出区操作で待機編成を選んだとき)。
 * ★入区した列車は編成を在庫へ返して消えるようにしたので (js/15-train-depot.js の enterDepot)、
 *   指令卓の車両の一覧には待機編成を編成番号で並べ、選ばれたらここで列車にする。
 *   値は "pool:<編成番号>"。作れなければ null。
 */
function depotTrainFromPool(game, depotName, fullId) {
    const home = depotKeyOf(depotName);
    if (!DEPOTS[home] || !game.fleet) return null;
    const pool = game.fleet.poolAt(home);
    const i = pool.findIndex(v => v.fullId === fullId);
    if (i < 0) return null;
    const veh = pool.splice(i, 1)[0];
    const trackId = depotTrackId(home, 1, "回送");
    const t = new Train({ type: "回送", dir: 1, trackId: trackId, startName: home, name: "",
                          vehicles: [veh], nextAction: "depot" }, game);
    const blks = game.trackMgr.blocks[t.trackId];
    if (blks && blks[t.currBlockIndex]) freeOwnLane(blks[t.currBlockIndex].lanes, t);
    t.vehicles = [veh];
    t.state = "in_depot";
    t.timer = -1;
    t.startName = home;
    t.depotOutConfig = null;
    if (t.trainNo) game.spawner.activeTrainNos.delete(t.trainNo);
    t.trainNo = "";
    depotAdd(home, t);
    if (game.trains.indexOf(t) < 0) game.trains.push(t);
    return t;
}

const DEPOT_LAYOUTS = {
    "祝園": {
        title: "祝園 留置線",
        owner: "網干総合車両所明石支所",
        leftLabel: "西木津・木津方 (行き止まり)",
        rightLabel: "京田辺・松井山手方",
        note: "配線略図 (スクリーンショット(728).png) のとおり、2番のりば (下の線) から京田辺方で分かれ、" +
              "西木津方が行き止まりになる留置線が2本ある。7両の編成を1本ずつ置ける。" +
              "2番のりばは京田辺方の両渡りの先で行き止まりの引上線につながる。",
        groups: [
            { name: "留置線", tracks: [
                { label: "留1", cars: 7, kind: "stabling" },
                { label: "留2", cars: 7, kind: "stabling" }
            ]}
        ]
    },
    "木津": {
        title: "奈良支所 (佐保)",
        owner: "吹田総合車両所奈良支所",
        leftLabel: "関西本線 平城山・奈良方",
        rightLabel: "木津駅 (学研都市線)",
        note: "木津から関西本線を奈良方へ入った所にある車両基地。線路図の範囲の外にあり、" +
              "学研都市線の奈良行きはここに入って夜を明かし、朝はここを出た列車が木津から学研都市線へ入る。",
        groups: [
            { name: "電留線", tracks: [
                { label: "電1", cars: 7, kind: "stabling" },
                { label: "電2", cars: 7, kind: "stabling" },
                { label: "電3", cars: 7, kind: "stabling" },
                { label: "電4", cars: 7, kind: "stabling" },
                { label: "電5", cars: 7, kind: "stabling" },
                { label: "電6", cars: 7, kind: "stabling" }
            ]}
        ]
    },
    "姫路": {
        title: "姫路駅 電留線",
        owner: "網干総合車両所",
        leftLabel: "播但線 京口方 / 英賀保・網干方",
        rightLabel: "山陽本線 御着・東姫路方",
        note: "上り本線の北側にある電留線群。播但線・姫新線と線路を共用する。" +
              "新快速の本拠の網干総合車両所は3駅西の網干にある (網干の構内図)。",
        groups: [
            { name: "姫路電留線", tracks: [
                { label: "電1", cars: 12, kind: "stabling" },
                { label: "電2", cars: 12, kind: "stabling" },
                { label: "電3", cars: 8, kind: "stabling" },
                { label: "電4", cars: 8, kind: "stabling" }
            ]},
            { name: "姫新線側 留置線", tracks: [
                { label: "姫1", cars: 4, kind: "stabling" },
                { label: "姫2", cars: 4, kind: "stabling" }
            ]},
            /* 網干総合車両所は姫路より西を線路図に入れたので、
               網干の構内図 (DEPOT_LAYOUTS["網干"]) に移した。 */        ]
    },

    "網干": {
        title: "網干総合車両所",
        owner: "網干総合車両所",
        leftLabel: "はりま勝原・姫路方 / 網干駅",
        rightLabel: "竜野・相生方",
        note: "配線略図 (スクリーンショット(725).png) のとおり、網干駅の竜野方、" +
              "下り本線の南側に電留線・検修庫・洗浄線が櫛状に並ぶ。" +
              "網干駅の2番・3番 (下り本線・折返し線) と出入区線でつながる。" +
              "新快速 (223系・225系 8両＋4両) の本拠。",
        groups: [
            { name: "網干駅 電留線 (駅南側)", tracks: [
                { label: "駅電1", cars: 12, kind: "stabling" },
                { label: "駅電2", cars: 12, kind: "stabling" },
                { label: "駅電3", cars: 8, kind: "stabling" },
                { label: "駅電4", cars: 8, kind: "stabling" }
            ]},
            /* ★網干総合車両所は新快速 (8両＋4両) の本拠。
               実際の網干は電留線20本以上の大規模な車両所なので、
               配線略図 (スクリーンショット(707)/(708).png の網干) に合わせて
               本数を増やした。ここが足りないと、在籍する編成の6割以上が
               「その他 / 構内留置」として図の外に出てしまう。 */
            { name: "網干総合車両所 電留線・検修庫", tracks: [
                { label: "網1", cars: 12, kind: "stabling" },
                { label: "網2", cars: 12, kind: "stabling" },
                { label: "網3", cars: 12, kind: "stabling" },
                { label: "網4", cars: 12, kind: "stabling" },
                { label: "網5", cars: 12, kind: "stabling" },
                { label: "網6", cars: 12, kind: "stabling" },
                { label: "網7", cars: 12, kind: "stabling" },
                { label: "網8", cars: 12, kind: "stabling" },
                { label: "網9", cars: 12, kind: "stabling" },
                { label: "網10", cars: 12, kind: "stabling" },
                { label: "網11", cars: 8, kind: "stabling" },
                { label: "網12", cars: 8, kind: "stabling" },
                { label: "網13", cars: 8, kind: "stabling" },
                { label: "網14", cars: 8, kind: "stabling" },
                { label: "網15", cars: 8, kind: "stabling" },
                { label: "網16", cars: 8, kind: "stabling" },
                { label: "網17", cars: 7, kind: "stabling" },
                { label: "網18", cars: 7, kind: "stabling" },
                { label: "網19", cars: 7, kind: "stabling" },
                { label: "網20", cars: 7, kind: "stabling" },
                { label: "網検1", cars: 12, kind: "shed" },
                { label: "網検2", cars: 12, kind: "shed" },
                { label: "網検3", cars: 8, kind: "shed" },
                { label: "網洗浄1", cars: 12, kind: "wash" },
                { label: "網洗浄2", cars: 12, kind: "wash" }
            ]}

        ]
    },

    "西明石": {
        title: "網干総合車両所 明石支所",
        owner: "網干総合車両所明石支所",
        leftLabel: "須磨海浜公園・神戸方",
        rightLabel: "西明石・大久保方",
        note: "207系・321系の本拠。出入区線から電留線群・検修庫へ分岐する。",
        groups: [
            { name: "出入区線", tracks: [
                { label: "出1", cars: 12, kind: "siding" },
                { label: "出2", cars: 12, kind: "siding" }
            ]},
            { name: "電留線", tracks: [
                { label: "電1", cars: 12, kind: "stabling" },
                { label: "電2", cars: 12, kind: "stabling" },
                { label: "電3", cars: 12, kind: "stabling" },
                { label: "電4", cars: 12, kind: "stabling" },
                { label: "電5", cars: 8, kind: "stabling" },
                { label: "電6", cars: 8, kind: "stabling" },
                { label: "電7", cars: 8, kind: "stabling" },
                { label: "電8", cars: 8, kind: "stabling" },
                { label: "電9", cars: 7, kind: "stabling" },
                { label: "電10", cars: 7, kind: "stabling" },
                { label: "電11", cars: 7, kind: "stabling" }
            ]},
            { name: "検修庫・洗浄線", tracks: [
                { label: "検1", cars: 8, kind: "shed" },
                { label: "検2", cars: 8, kind: "shed" },
                { label: "洗浄", cars: 12, kind: "wash" }
            ]}
        ]
    },

    "宮原操": {
        title: "網干総合車両所 宮原支所",
        owner: "網干総合車両所宮原支所",
        leftLabel: "塚本・大阪方 / 北方貨物線",
        rightLabel: "新大阪方",
        note: "JR宝塚線用の223系・225系6000番台の本拠。北方貨物線に面した大規模な操車場。",
        groups: [
            { name: "電留線 (北群)", tracks: [
                { label: "北1", cars: 12, kind: "stabling" },
                { label: "北2", cars: 12, kind: "stabling" },
                { label: "北3", cars: 12, kind: "stabling" },
                { label: "北4", cars: 12, kind: "stabling" },
                { label: "北5", cars: 8, kind: "stabling" },
                { label: "北6", cars: 8, kind: "stabling" },
                { label: "北7", cars: 8, kind: "stabling" },
                { label: "北8", cars: 8, kind: "stabling" }
            ]},
            { name: "仕業検査線", tracks: [
                { label: "仕1", cars: 12, kind: "shed" },
                { label: "仕2", cars: 12, kind: "shed" },
                { label: "仕3", cars: 8, kind: "shed" },
                { label: "仕4", cars: 8, kind: "shed" }
            ]},
            { name: "電留線 (南群)", tracks: [
                { label: "南1", cars: 12, kind: "stabling" },
                { label: "南2", cars: 12, kind: "stabling" },
                { label: "南3", cars: 8, kind: "stabling" },
                { label: "南4", cars: 8, kind: "stabling" },
                { label: "南5", cars: 6, kind: "stabling" }
            ]},
            { name: "電留線 (中央群)", tracks: [
                { label: "中1", cars: 12, kind: "stabling" },
                { label: "中2", cars: 12, kind: "stabling" },
                { label: "中3", cars: 8, kind: "stabling" },
                { label: "中4", cars: 8, kind: "stabling" },
                { label: "中5", cars: 7, kind: "stabling" }
            ]},
            { name: "洗浄線", tracks: [
                { label: "洗浄", cars: 12, kind: "wash" }
            ]}
        ]
    },

    "高槻": {
        title: "網干総合車両所 明石支所 高槻派出所",
        owner: "網干総合車両所明石支所高槻派出所",
        leftLabel: "摂津富田・茨木方",
        rightLabel: "島本・山崎方",
        note: "高槻駅の西側、下り外側線の南に広がる電留線群。京都線の始発列車を受け持つ。",
        groups: [
            { name: "電留線", tracks: [
                { label: "電1", cars: 12, kind: "stabling" },
                { label: "電2", cars: 12, kind: "stabling" },
                { label: "電3", cars: 12, kind: "stabling" },
                { label: "電4", cars: 12, kind: "stabling" },
                { label: "電5", cars: 8, kind: "stabling" },
                { label: "電6", cars: 8, kind: "stabling" }
            ]},
            { name: "短編成留置線", tracks: [
                { label: "短1", cars: 7, kind: "stabling" },
                { label: "短2", cars: 7, kind: "stabling" },
                { label: "短3", cars: 7, kind: "stabling" },
                { label: "短4", cars: 7, kind: "stabling" },
                { label: "短5", cars: 4, kind: "stabling" }
            ]}
        ]
    },

    "向日町操": {
        title: "吹田総合車両所 京都支所 (向日町操車場)",
        owner: "吹田総合車両所京都支所",
        leftLabel: "長岡京・山崎方",
        rightLabel: "向日町・京都方",
        note: "221系・223系の京都車の本拠。特急用の客車留置線と検修庫を併設する。",
        groups: [
            { name: "特急・気動車留置線", tracks: [
                { label: "特1", cars: 12, kind: "stabling" },
                { label: "特2", cars: 12, kind: "stabling" },
                { label: "特3", cars: 9, kind: "stabling" },
                { label: "特4", cars: 9, kind: "stabling" }
            ]},
            { name: "電留線", tracks: [
                { label: "電1", cars: 12, kind: "stabling" },
                { label: "電2", cars: 12, kind: "stabling" },
                { label: "電3", cars: 12, kind: "stabling" },
                { label: "電4", cars: 12, kind: "stabling" },
                { label: "電5", cars: 8, kind: "stabling" },
                { label: "電6", cars: 8, kind: "stabling" },
                { label: "電7", cars: 8, kind: "stabling" },
                { label: "電8", cars: 8, kind: "stabling" },
                { label: "電9", cars: 6, kind: "stabling" },
                { label: "電10", cars: 6, kind: "stabling" },
                { label: "電11", cars: 6, kind: "stabling" }
            ]},
            { name: "検修庫・入出場線", tracks: [
                { label: "検1", cars: 8, kind: "shed" },
                { label: "検2", cars: 8, kind: "shed" },
                { label: "入出場", cars: 12, kind: "siding" }
            ]},
            { name: "洗浄線", tracks: [
                { label: "洗浄", cars: 12, kind: "wash" }
            ]}
        ]
    },

    "尼崎": {
        title: "尼崎駅 電留線・引上線",
        owner: "網干総合車両所明石支所 / 宮原支所",
        leftLabel: "立花・西宮方 / JR宝塚線 塚口方",
        rightLabel: "塚本・大阪方 / JR東西線 加島方",
        note: "配線略図 (スクリーンショット(709).png・(711).png) のとおり、" +
              "本線・JR宝塚線・JR東西線が集まる駅で、" +
              "西側に引上線と電留線が並ぶ。" +
              "東西線・宝塚線・神戸線の折り返しと日中の留置に使う。",
        groups: [
            { name: "引上線", tracks: [
                { label: "引1", cars: 8, kind: "siding" },
                { label: "引2", cars: 8, kind: "siding" }
            ]},
            { name: "電留線", tracks: [
                { label: "電1", cars: 8, kind: "stabling" },
                { label: "電2", cars: 8, kind: "stabling" },
                { label: "電3", cars: 7, kind: "stabling" },
                { label: "電4", cars: 7, kind: "stabling" }
            ]}
        ]
    },

    "京都": {
        title: "京都駅 留置線・引上線 (梅小路)",
        owner: "吹田総合車両所京都支所 (京都駅派出)",
        leftLabel: "西大路・向日町方 / 山陰本線 梅小路京都西方",
        rightLabel: "山科・大津方 / 奈良線 東福寺方",
        note: "配線略図 (スクリーンショット(693).png・(680).png) のとおり、" +
              "京都駅の南側に西向きの行き止まり線が4本並び、" +
              "駅止まりの列車の折り返しと日中の留置に使う。" +
              "その西に京都貨物 (旧梅小路駅) の側線群と梅小路運転区がある。" +
              "本拠の吹田総合車両所京都支所 (向日町操) は3駅西にあり、" +
              "運用の終わりにそこへ回送する。",
        groups: [
            { name: "京都駅 引上線 (下り方)", tracks: [
                { label: "引1", cars: 12, kind: "siding" },
                { label: "引2", cars: 12, kind: "siding" }
            ]},
            { name: "京都駅 留置線", tracks: [
                { label: "留1", cars: 12, kind: "stabling" },
                { label: "留2", cars: 8, kind: "stabling" }
            ]},
            { name: "京都貨物・梅小路 側線", tracks: [
                { label: "梅1", cars: 12, kind: "stabling" },
                { label: "梅2", cars: 8, kind: "stabling" },
                { label: "梅洗浄", cars: 8, kind: "wash" }
            ]}
        ]
    },

    "草津": {
        title: "草津駅 電留線",
        owner: "網干総合車両所宮原支所",
        leftLabel: "南草津・石山方",
        rightLabel: "栗東・守山方 / 草津線 手原方",
        note: "草津線と分岐する構内の待避線を夜間留置に使う。収容は少ない。",
        groups: [
            { name: "草津電留線", tracks: [
                { label: "電1", cars: 8, kind: "stabling" },
                { label: "電2", cars: 8, kind: "stabling" }
            ]},
            { name: "草津線 待避線", tracks: [
                { label: "待1", cars: 8, kind: "siding" },
                { label: "待2", cars: 8, kind: "siding" }
            ]},
            /* ★配線略図 (スクリーンショット(679).png / (692).png) のとおり、
               草津は草津線が分かれる2面4線の駅で、下り線の南側に
               側線が並ぶ。明石の207系・321系も琵琶湖線の普通で
               草津まで来るため (js/06-fleet.js の FLEET_BASES)、
               図の留置線に入りきらない編成が6割を超えていた。 */
            { name: "駅構内 側線", tracks: [
                { label: "構1", cars: 12, kind: "siding" },
                { label: "構2", cars: 8, kind: "siding" },
                { label: "構3", cars: 8, kind: "siding" },
                { label: "構4", cars: 7, kind: "siding" }
            ]}
        ]
    },

    "野洲": {
        title: "網干総合車両所 宮原支所 野洲派出所",
        owner: "網干総合車両所宮原支所野洲派出所",
        leftLabel: "守山・草津方",
        rightLabel: "篠原・近江八幡方",
        note: "琵琶湖線の始発・終着を受け持つ電留線群。新快速の12両を丸ごと収容できる。",
        groups: [
            { name: "電留線 (上群)", tracks: [
                { label: "上1", cars: 12, kind: "stabling" },
                { label: "上2", cars: 12, kind: "stabling" },
                { label: "上3", cars: 12, kind: "stabling" },
                { label: "上4", cars: 12, kind: "stabling" },
                { label: "上5", cars: 12, kind: "stabling" }
            ]},
            { name: "電留線 (下群)", tracks: [
                { label: "下1", cars: 12, kind: "stabling" },
                { label: "下2", cars: 12, kind: "stabling" },
                { label: "下3", cars: 8, kind: "stabling" },
                { label: "下4", cars: 8, kind: "stabling" }
            ]},
            { name: "入出区線", tracks: [
                { label: "入出区1", cars: 12, kind: "siding" },
                { label: "入出区2", cars: 12, kind: "siding" }
            ]},
            /* ★配線略図 (スクリーンショット(691).png) のとおり、野洲は
               琵琶湖線でいちばん大きな電留線群を持ち、櫛状に多くの線が並ぶ。
               明石の207系・321系も琵琶湖線の普通で野洲まで来るため
               (js/06-fleet.js の FLEET_BASES)、図の留置線に入りきらない
               編成が半分近くになっていた。図にある線を書き起こして足す。 */
            { name: "電留線 (中群)", tracks: [
                { label: "中1", cars: 12, kind: "stabling" },
                { label: "中2", cars: 12, kind: "stabling" },
                { label: "中3", cars: 12, kind: "stabling" },
                { label: "中4", cars: 8, kind: "stabling" },
                { label: "中5", cars: 8, kind: "stabling" },
                { label: "中6", cars: 7, kind: "stabling" }
            ]},
            { name: "検修庫・洗浄線", tracks: [
                { label: "検1", cars: 8, kind: "shed" },
                { label: "検2", cars: 8, kind: "shed" },
                { label: "洗浄", cars: 12, kind: "wash" }
            ]}
        ]
    },

    "放出": {
        title: "放出 電留線 (網干総合車両所明石支所 放出派出)",
        owner: "網干総合車両所明石支所",
        leftLabel: "放出駅 (京橋・JR東西線方) / おおさか東線",
        rightLabel: "徳庵・四条畷方 / 近畿車輛専用線",
        note: "放出駅の東方 (四条畷方)、徳庵との間に広がる電留線群。" +
              "JR東西線・片町線(学研都市線)の207系・321系が夜間滞泊する。" +
              "配線略図のとおり、本線南側に14本の留置線が櫛状に並び、" +
              "西端で放出駅の1〜4番のりばへつながる。" +
              "尼崎・JR東西線方面へ出区する列車は放出駅を京橋方へ抜ける。",
        groups: [
            { name: "出入区線", tracks: [
                { label: "出入1", cars: 8, kind: "siding" },
                { label: "出入2", cars: 8, kind: "siding" }
            ]},
            { name: "電留線 (北群)", tracks: [
                { label: "北1", cars: 8, kind: "stabling" },
                { label: "北2", cars: 8, kind: "stabling" },
                { label: "北3", cars: 8, kind: "stabling" },
                { label: "北4", cars: 7, kind: "stabling" },
                { label: "北5", cars: 7, kind: "stabling" },
                { label: "北6", cars: 7, kind: "stabling" },
                { label: "北7", cars: 7, kind: "stabling" }
            ]},
            { name: "電留線 (南群)", tracks: [
                { label: "南1", cars: 7, kind: "stabling" },
                { label: "南2", cars: 7, kind: "stabling" },
                { label: "南3", cars: 7, kind: "stabling" },
                { label: "南4", cars: 4, kind: "stabling" },
                { label: "南5", cars: 4, kind: "stabling" }
            ]},
            { name: "洗浄線", tracks: [
                { label: "洗浄", cars: 8, kind: "wash" }
            ]}
        ]
    },

    "新三田": {
        title: "新三田 電留線 (網干総合車両所宮原支所 新三田派出)",
        owner: "網干総合車両所宮原支所",
        leftLabel: "三田・宝塚・尼崎方",
        rightLabel: "広野・篠山口方",
        note: "新三田駅の北側に広がる電留線群。JR宝塚線の朝の始発列車を受け持つ。" +
              "配線略図のとおり、下り本線の東側に櫛状の留置線が並び、" +
              "新三田駅の1〜4番のりばへつながる。",
        groups: [
            { name: "出入区線", tracks: [
                { label: "出入1", cars: 8, kind: "siding" }
            ]},
            { name: "電留線", tracks: [
                { label: "電1", cars: 8, kind: "stabling" },
                { label: "電2", cars: 8, kind: "stabling" },
                { label: "電3", cars: 8, kind: "stabling" },
                { label: "電4", cars: 8, kind: "stabling" },
                { label: "電5", cars: 7, kind: "stabling" },
                { label: "電6", cars: 7, kind: "stabling" },
                { label: "電7", cars: 6, kind: "stabling" },
                { label: "電8", cars: 6, kind: "stabling" }
            ]},
            { name: "洗浄線", tracks: [
                { label: "洗浄", cars: 8, kind: "wash" }
            ]}
        ]
    },

    "近江今津": {
        title: "近江今津 電留線 (吹田総合車両所京都支所)",
        owner: "吹田総合車両所京都支所",
        leftLabel: "近江高島・京都方",
        rightLabel: "近江中庄・永原方",
        note: "近江今津駅の構内に並ぶ電留線。湖西線の普通 (京都支所の221系・223系) が夜を明かし、朝の京都方面の始発になる。",
        groups: [
            { name: "電留線", tracks: [
                { label: "電1", cars: 8, kind: "stabling" },
                { label: "電2", cars: 8, kind: "stabling" },
                { label: "電3", cars: 4, kind: "stabling" },
                { label: "電4", cars: 4, kind: "stabling" }
            ]}
        ]
    },

    "敦賀": {
        title: "敦賀 留置線",
        owner: "網干総合車両所",
        leftLabel: "新疋田・近江塩津方",
        rightLabel: "南今庄方 (線路図の外)",
        note: "敦賀駅の構内の留置線。琵琶湖線・北陸線の新快速・普通 (網干の223系・225系) が夜を明かし、朝の米原・京都方面の始発になる。",
        groups: [
            { name: "留置線", tracks: [
                { label: "留1", cars: 12, kind: "stabling" },
                { label: "留2", cars: 12, kind: "stabling" },
                { label: "留3", cars: 8, kind: "stabling" },
                { label: "留4", cars: 4, kind: "stabling" }
            ]}
        ]
    },

    "米原": {
        title: "網干総合車両所 宮原支所 米原派出所",
        owner: "網干総合車両所宮原支所米原派出所",
        leftLabel: "彦根・南彦根方",
        rightLabel: "坂田方 / 北陸本線 田村方",
        note: "米原駅の北、北陸本線との分岐部に並ぶ電留線群。敦賀方面の折り返しを受け持つ。",
        groups: [
            { name: "電留線", tracks: [
                { label: "電1", cars: 12, kind: "stabling" },
                { label: "電2", cars: 12, kind: "stabling" },
                { label: "電3", cars: 8, kind: "stabling" },
                { label: "電4", cars: 8, kind: "stabling" },
                { label: "電5", cars: 8, kind: "stabling" },
                { label: "電6", cars: 4, kind: "stabling" }
            ]},
            { name: "北陸線側 留置線", tracks: [
                { label: "北1", cars: 12, kind: "stabling" },
                { label: "北2", cars: 8, kind: "stabling" },
                { label: "北3", cars: 8, kind: "stabling" },
                { label: "北4", cars: 4, kind: "stabling" }
            ]},
            /* ★配線略図 (スクリーンショット(690).png) のとおり、米原は
               東海道線・北陸線・新幹線に囲まれた広い構内で、
               駅の北側にも側線が並ぶ。
               明石の207系・321系も琵琶湖線の普通で米原まで来るため
               (js/06-fleet.js の FLEET_BASES)、図の留置線に入りきらない
               編成が6割を超えていた。図にある側線を書き起こして足す。 */
            { name: "駅構内 側線", tracks: [
                { label: "構1", cars: 12, kind: "siding" },
                { label: "構2", cars: 12, kind: "siding" },
                { label: "構3", cars: 8, kind: "siding" },
                { label: "構4", cars: 8, kind: "siding" },
                { label: "洗浄", cars: 8, kind: "wash" }
            ]}
        ]
    }
};
