/* ==================================================================
   検測・検査・工事・工臨・試運転・訓練の予定を1本にまとめる / 臨時列車の種類を足す / 混雑で発車が数秒延びる
   (利用者の依頼 2026-12)
   ==================================================================
   ■ 1. 予定表 (RINJI_PLAN)
     以前は毎日くじ引きで「今日走る臨時」を決めていて、工事とのつながりも、明日の予定も無かった。
       ・列車ごとに「何日おき」を持ち、期限の来たものから今日・明日・明後日に割り付ける (同じ検測が続けて走らない)。
         車両・線区・種類の重なりで入らなかった列車は、消えずに次の日へ送る。
       ・工事 → 確認の試運転: ATS-P 確認夜間試運転の前の晩に、同じ線区で地上子の更新の工事を入れる。
       ・検測 → 工事: 検測が終わると、見つかった狂い (軌道・架線) を直す作業を2晩あとの予定に入れる。
       ・夜の試運転・訓練が走る線区では、その夜の線路閉鎖を組まない。
       ・線区で輸送障害が起きているときは、試運転・訓練を取りやめて次の日へ送る。
       ・記録の「臨時」に、明日・明後日の予定も出る。工事の報告には「経緯」が出る。
   ■ 2. 足した列車 (RP_PATTERNS)
     走行区間は実例のある所を基にした (basis)。「実例」は記事で確かめたもの、「想定」は列車の種類だけを基に組んだもの。
     営業のラッシュ (7〜9時台・17〜20時台) は走らせない。ハンドル訓練のほかの訓練は終電のあと。
       実例: 323系の公式試運転 (京都〜永原で折り返し。railf.jp 2016/12/23)、225系100番台 12両の試運転 (網干〜近江今津。railf.jp 2020/11/17)、
             大阪環状線 外回り 大阪〜京橋の終電後の走行試験 (323系 8両。railf.jp 2020/2/20)、
             221系の高速試験 (湖西線 安曇川〜永原。輪重・横圧などの測定。1990年)、
             321系の大和路線の試運転 (宮原操〜東西線〜学研都市線〜木津〜王寺。2nd-train 2022/5/1)、207系・321系のおおさか東線の試運転 (開業の前。2019年)、
             223系の阪和線の試運転 (日根野〜天王寺〜周参見〜日根野。2024/2/17)、205系の乗務員訓練 (京都〜向日町操。2026/2/20)、
             205系の奈良〜天王寺の代走 (2025/8)、207系・321系の山陽本線 網干〜上郡の試運転 (2nd-train 2026年)、嵯峨野線の秋の臨時列車 (2026/8/21 の発表)、
             列車事故総合訓練 (放出派出所。JR西日本 2026/5/13)
   ■ 3. トラブルによる臨時回送: 事故・故障の編成を工場や車両所へ送る回送 (js/38b の修繕の手配) を、記録に「当該回送」として出す。
   ■ 4. 朝夕のラッシュと多客のとき、主要駅・待避駅の停車を数秒のばす (crowdDoorSec)。
        時間の刻み (CONFIG.TICK_SEC = 15秒) より細かいので、列車ごとに積み立て、1刻みぶん貯まった駅で足す。平均で1駅 数秒になる。 */

Object.assign(RINJI_KINDS, {
    kunren:  { label: "訓練",     bg: "#6D4C41", fg: "#fff", title: "乗務員訓練・列車停止訓練・非常時訓練" },
    sokutei: { label: "測定試運転", bg: "#7B1FA2", fg: "#fff", title: "性能確認・台車枠応力測定・加速度測定・ATS-P 確認の試運転" },
    togai:   { label: "当該回送", bg: "#B71C1C", fg: "#fff", title: "事故・故障の車両を工場や車両所へ送る臨時の回送" },
    takyaku: { label: "多客臨",   bg: "#EF6C00", fg: "#fff", title: "混雑をやわらげるための臨時列車" }
});
Object.assign(RV_CONFIG.perKind, { kunren: 2, sokutei: 2, takyaku: 1 });

const RP_CONFIG = { ahead: 2, dayMax: 8, conditionOk: true };
/* 在庫の電車から取る編成。part … 7両 (4両+3両) の編成の4両だけを使う (3両は車両所に残す) */
const RP_PICK = {
    n207_4: { re: /^207系/, cars: 7, part: true, label: "207系 4両 (基本編成だけ)" },
    n207_7: { re: /^207系/, cars: 7, label: "207系 7両" },
    n321:   { re: /^321系/, cars: 7, label: "321系 7両" },
    n323:   { re: /^323系/, cars: 8, label: "323系 8両" },
    n221_4: { re: /^221系/, cars: 4, label: "221系 4両" },
    n221_6: { re: /^221系/, cars: 6, label: "221系 6両" },
    n205:   { re: /^205系/, cars: 4, label: "205系 4両" },
    n223_4: { re: /^223系/, cars: 4, label: "223系 4両" },
    n223_8: { re: /^22[35]系/, cars: 8, label: "223系・225系 8両" },
    n225_4: { re: /^225系/, cars: 4, label: "225系 4両" },
    n2255:  { re: /^225系5/, cars: 4, label: "225系5000番台 4両" },
    n2230:  { re: /^223系0/, cars: 4, label: "223系0番台 4両" }
};
/* legs は js/38k と同じ並び。9つ目は線路の指定。lines … 走る線区 (線路閉鎖・ほかの試運転と重ねない) */
const _rpWk = c => !c.holiday;
const RP_PATTERNS = [
    /* ---- ATS-P 確認夜間試運転 (前の晩に地上子の工事) */
    { id: "atsp_gakken", kind: "sokutei", name: "ATS-P 確認夜間試運転 (学研都市線 207系 4両)", p: 0.09, lines: ["学研都市線"], pre: "学研都市線", basis: "区間は実例・夜の時刻と列車の種類は想定",
      runs: [{ pick: "n207_4", work: "ATS-P確認試運転", legs: [["試", 9, [5], "M", "放出", "松井山手", 0, 50], ["試", 9, [5], "M", "松井山手", "放出", 2, 20]] }] },
    { id: "atsp_hanwa", kind: "sokutei", name: "ATS-P 確認夜間試運転 (阪和線 225系 4両)", p: 0.08, lines: ["阪和線"], pre: "阪和線", basis: "区間は実例・夜の時刻と列車の種類は想定",
      runs: [{ pick: "n2255", work: "ATS-P確認試運転", legs: [["試", 9, [5], "M", "日根野", "鳳", 1, 0], ["試", 9, [5], "M", "鳳", "日根野", 2, 20]] }] },
    { id: "atsp_yamato", kind: "sokutei", name: "ATS-P 確認夜間試運転 (大和路線 221系 4両)", p: 0.08, lines: ["大和路線"], pre: "大和路線", basis: "区間は実例・夜の時刻と列車の種類は想定",
      runs: [{ pick: "n221_4", work: "ATS-P確認試運転", legs: [["試", 9, [5], "M", "平城山", "王寺", 1, 0], ["試", 9, [5], "M", "王寺", "平城山", 2, 20]] }] },
    /* ---- 性能確認試運転 */
    { id: "seino_kosei_225", kind: "sokutei", name: "性能確認試運転 (湖西線 223系・225系 8両・永原折り返し)", p: 0.1, when: _rpWk, lines: ["湖西線"], basis: "実例",
      runs: [{ pick: "n223_8", work: "性能確認試運転", legs: [["試", 9, [5], "M", "向日町操", "永原", 10, 40], ["試", 9, [5], "M", "永原", "向日町操", 13, 0]] }] },
    { id: "seino_kosei_321", kind: "sokutei", name: "性能確認試運転 (湖西線に 321系が入線・明石から送り込み)", p: 0.07, when: _rpWk, lines: ["湖西線"], basis: "区間は実例・編成は想定",
      runs: [{ pick: "n321", work: "性能確認試運転", legs: [["回", 9, [6], "M", "西明石", "向日町操", 9, 45], ["試", 9, [5], "M", "向日町操", "永原", 11, 40],
                                                            ["試", 9, [5], "M", "永原", "向日町操", 13, 50], ["回", 9, [6], "M", "向日町操", "西明石", 20, 20]] }] },
    { id: "seino_aboshi", kind: "sokutei", name: "性能確認試運転 (網干〜近江今津 225系)", p: 0.07, when: _rpWk, lines: ["湖西線"], basis: "実例",
      runs: [{ pick: "n225_4", work: "性能確認試運転", legs: [["試", 9, [5], "M", "網干", "近江今津", 9, 40], ["試", 9, [5], "M", "近江今津", "網干", 20, 15]] }] },
    { id: "seino_loop", kind: "sokutei", name: "性能確認試運転 (大阪環状線 323系・終電後)", p: 0.08, lines: ["大阪環状線"], basis: "実例",
      runs: [{ pick: "n323", work: "性能確認試運転", legs: [["試", 9, [5], "M", "森ノ宮", "大阪", 1, 10, "LoopE_Up"], ["試", 9, [5], "M", "大阪", "森ノ宮", 2, 10, "LoopE_Down"]] }] },
    /* ---- 台車枠応力測定 */
    { id: "oryoku_kosei", kind: "sokutei", name: "台車枠応力測定試験 (湖西線 223系 4両)", p: 0.07, when: _rpWk, lines: ["湖西線"], basis: "区間は実例・編成は想定",
      runs: [{ pick: "n223_4", work: "台車枠応力測定", legs: [["試", 9, [5], "M", "向日町操", "近江今津", 10, 15], ["試", 9, [5], "M", "近江今津", "向日町操", 12, 40]] }] },
    { id: "oryoku_sanyo", kind: "sokutei", name: "台車枠応力測定試験 (山陽本線 網干〜上郡 223系 4両)", p: 0.06, when: _rpWk, lines: ["JR神戸線"], basis: "区間は実例・編成か列車の種類は想定",
      runs: [{ pick: "n223_4", work: "台車枠応力測定", legs: [["試", 9, [5], "M", "網干", "上郡", 11, 5], ["試", 9, [5], "M", "上郡", "網干", 12, 20]] }] },
    /* ---- 加速度測定 (終電後) */
    { id: "kasoku_gakken", kind: "sokutei", name: "加速度測定試運転 (学研都市線 321系・終電後)", p: 0.07, lines: ["学研都市線"], basis: "区間は実例・夜の時刻と列車の種類は想定",
      runs: [{ pick: "n321", work: "加速度測定", legs: [["試", 9, [5], "M", "放出", "四条畷", 1, 0], ["試", 9, [5], "M", "四条畷", "放出", 2, 0]] }] },
    { id: "kasoku_hanwa", kind: "sokutei", name: "加速度測定試運転 (阪和線 日根野〜鳳 223系0番台・終電後)", p: 0.07, lines: ["阪和線"], basis: "区間は実例・夜の時刻と列車の種類は想定",
      runs: [{ pick: "n2230", work: "加速度測定", legs: [["試", 9, [5], "M", "日根野", "鳳", 1, 5], ["試", 9, [5], "M", "鳳", "日根野", 2, 25]] }] },
    /* ---- 線内列車停止訓練 (終電後) */
    { id: "teishi_gakken", kind: "kunren", name: "学研都市線内列車停止訓練 (207系 7両)", p: 0.09, lines: ["学研都市線"], basis: "区間は実例・夜の時刻と列車の種類は想定",
      runs: [{ pick: "n207_7", work: "列車停止訓練", legs: [["試", 9, [5], "M", "放出", "四条畷", 0, 55], ["試", 9, [5], "M", "四条畷", "放出", 2, 30]] }] },
    { id: "teishi_hanwa", kind: "kunren", name: "阪和線内列車停止訓練 (225系5000番台)", p: 0.08, lines: ["阪和線"], basis: "区間は実例・夜の時刻と列車の種類は想定",
      runs: [{ pick: "n2255", work: "列車停止訓練", legs: [["試", 9, [5], "M", "日根野", "鳳", 1, 0], ["試", 9, [5], "M", "鳳", "日根野", 2, 40]] }] },
    { id: "teishi_loop", kind: "kunren", name: "大阪環状線内列車停止訓練 (323系・外回り)", p: 0.08, lines: ["大阪環状線"], basis: "区間は実例・訓練は想定",
      runs: [{ pick: "n323", work: "列車停止訓練", legs: [["試", 9, [5], "M", "森ノ宮", "大阪", 1, 10, "LoopE_Up"], ["試", 9, [5], "M", "大阪", "森ノ宮", 2, 30, "LoopE_Down"]] }] },
    /* ---- 列車区の非常時訓練 (終電後) */
    { id: "hijo_nara", kind: "kunren", name: "奈良列車区非常時訓練 (大和路線 221系 6両)", p: 0.08, lines: ["大和路線"], basis: "区間は実例・夜の時刻と列車の種類は想定",
      runs: [{ pick: "n221_6", work: "非常時訓練", legs: [["試", 9, [5], "M", "平城山", "王寺", 1, 0], ["試", 9, [5], "M", "王寺", "平城山", 2, 45]] }] },
    { id: "hijo_hanaten", kind: "kunren", name: "放出派出所 列車事故対応訓練の送り込み (207系 4両・おおさか東線)", p: 0.05, lines: ["おおさか東線"], basis: "区間は実例・夜の時刻と列車の種類は想定",
      runs: [{ pick: "n207_4", work: "非常時訓練", legs: [["試", 9, [5], "M", "放出", "久宝寺", 1, 10, "Higashi_Up"], ["試", 9, [5], "M", "久宝寺", "放出", 2, 20, "Higashi_Down"]] }] },
    /* ---- ハンドル訓練 (昼の閑散時) */
    { id: "handle_nara207", kind: "kunren", name: "ハンドル訓練 (207系 4両 学研都市線から奈良へ・帰りはおおさか東線)", p: 0.1, when: _rpWk, lines: ["学研都市線", "大和路線", "おおさか東線"], basis: "区間は実例・編成か列車の種類は想定",
      runs: [{ pick: "n207_4", work: "ハンドル訓練", legs: [["試", 9, [1], "M", "放出", "奈良", 10, 20], ["試", 9, [1], "M", "奈良", "久宝寺", 13, 10], ["試", 9, [1], "M", "久宝寺", "放出", 14, 30, "Higashi_Down"]] }] },
    { id: "handle_205", kind: "kunren", name: "乗務員訓練 (205系 4両 京都〜向日町操・奈良から送り込み)", p: 0.08, when: _rpWk, lines: ["奈良線"], basis: "実例",
      runs: [{ pick: "n205", work: "ハンドル訓練", legs: [["回", 9, [1], "M", "平城山", "京都", 9, 45], ["試", 9, [1], "M", "京都", "向日町操", 11, 20],
                                                        ["試", 9, [1], "M", "向日町操", "京都", 12, 30], ["回", 9, [1], "M", "京都", "平城山", 13, 40, "Nara_Down"]] }] },
    { id: "seino_yamato_321", kind: "sokutei", name: "性能確認試運転 (大和路線に 321系 7両が入線・木津経由)", p: 0.07, when: _rpWk, lines: ["学研都市線", "大和路線"], basis: "実例",
      runs: [{ pick: "n321", work: "性能確認試運転", legs: [["試", 9, [5], "M", "放出", "木津", 9, 50], ["試", 9, [5], "M", "木津", "王寺", 11, 30, "Yamatoji_Down"],
                                                           ["試", 9, [5], "M", "王寺", "木津", 12, 30, "Yamatoji_Up"], ["試", 9, [5], "M", "木津", "放出", 13, 40, "Tozai_Down"]] }] },
    { id: "seino_hanwa_223", kind: "sokutei", name: "性能確認試運転 (阪和線 日根野〜天王寺〜和歌山 223系0番台)", p: 0.07, when: _rpWk, lines: ["阪和線"], basis: "実例",
      runs: [{ pick: "n2230", work: "性能確認試運転", legs: [["試", 9, [5], "M", "日根野", "天王寺", 10, 0], ["試", 9, [5], "M", "天王寺", "和歌山", 11, 10, "Hanwa_Up"], ["試", 9, [5], "M", "和歌山", "日根野", 13, 10]] }] },
    { id: "handle_hanwa", kind: "kunren", name: "ハンドル訓練 (阪和線 223系0番台 日根野〜和歌山)", p: 0.09, when: _rpWk, lines: ["阪和線"], basis: "区間は実例・編成か列車の種類は想定",
      runs: [{ pick: "n2230", work: "ハンドル訓練", legs: [["試", 9, [1], "M", "日根野", "和歌山", 10, 50], ["試", 9, [1], "M", "和歌山", "日根野", 13, 20]] }] },
    /* ---- 多客臨 (送り込み・返却の回送つき) */
    { id: "takyaku_sagano", kind: "takyaku", name: "多客臨 (嵯峨野線 京都〜園部 221系 4両)", p: c => c.holiday ? 0.35 : 0.1, lines: ["嵯峨野線"], basis: "線区は実例・区間は想定",
      runs: [{ pick: "n221_4", work: "多客臨", inPlace: true, legs: [["", 9, [1], "M", "園部", "京都", 9, 50], ["", 9, [1], "M", "京都", "園部", 11, 0]] }] },
    { id: "takyaku_nara", kind: "takyaku", name: "多客臨 (大和路線 奈良〜天王寺 205系 4両が代走)", p: c => c.holiday ? 0.35 : 0.1, lines: ["大和路線"], basis: "実例",
      runs: [{ pick: "n205", work: "多客臨", legs: [["回", 9, [1], "M", "平城山", "奈良", 9, 50], ["", 9, [1], "M", "奈良", "天王寺", 10, 30],
                                                   ["", 9, [1], "M", "天王寺", "奈良", 12, 10], ["回", 9, [1], "M", "奈良", "平城山", 13, 40]] }] }
];
RP_PATTERNS.forEach(p => RV_PATTERNS.push(p));

/* 検測の線区 (検測 → 工事)。kinds … 見つかった狂いを直す作業 */
const RP_KENSOKU = {
    ken_kobe: ["JR神戸線", "JR京都線"], ken_biwako: ["琵琶湖線"], ken_gakken: ["学研都市線"],
    ken_kosei: ["湖西線"], ken_fukuchi: ["JR宝塚線"], ken_ako: ["JR神戸線"]
};
const RP_FIX = [
    ["道床のつき固め (マルタイ)", "レールの高さに狂い (高低変位) が見つかった"],
    ["レール締結装置の点検・締め直し", "軌間が基準に近づいている所が見つかった"],
    ["架線・き電線の点検", "架線の高さに乱れが見つかった"]
];
const RP_ATSP_KIND = "ATS-P 地上子の更新";
NIGHT_WORK_KINDS.push({ kind: RP_ATSP_KIND, who: "信号通信区", w: 0.4, dur: [1.4, 2.2] });

/* ------------------------------------------------------------------ 仕業の形にする */
(function () {
    const base = rvBuildRun;
    rvBuildRun = function (sp, spec, r, i) {
        const x = base(sp, spec, r, i);
        if (!x) return null;
        r.legs.forEach(d => {
            if (!d[8]) return;
            const L = x.legs.find(l => l.from === d[4] && l.dest === d[5]);
            if (!L) return;
            const dir = trackDirOf(d[8]);
            if (L.dir !== dir) { L.dir = dir; L.no = sp.allocTrainNo(d[0], d[1], d[2], d[3], dir === -1 ? 1 : 0); }
            L.track = d[8];
        });
        x.rpPick = r.pick || null; x.rpInPlace = !!r.inPlace; x.rpLines = spec.lines || RP_KENSOKU[spec.id] || []; x.rpBasis = spec.basis || null; x.rpKind = spec.kind;
        return x;
    };
    const baseTake = Spawner.prototype.takeWorkSet;
    Spawner.prototype.takeWorkSet = function (pt, L) {
        if (!pt.rpPick) return baseTake.call(this, pt, L);
        const P = RP_PICK[pt.rpPick], pool = this.game.fleet.pools[L.from] || [];
        const i = pool.findIndex(v => P.re.test(v.type) && v.cars === P.cars && !v.repair && !v._workSrc && (!P.part || /\+S\d/.test(v.id)));
        if (i < 0) return null;
        const v = pool.splice(i, 1)[0];
        if (!P.part) { v._workSrc = "fleet"; return [v]; }
        const w = new Vehicle(v.type.split("＋")[0], v.id.split("+")[0], 4, v.note || "", v.base, v.group);
        w._workSrc = "rpPart"; w._rpWhole = v;
        return [w];
    };
    const baseGive = Spawner.prototype.giveBackWorkSet;
    Spawner.prototype.giveBackWorkSet = function (vs, at) {
        return baseGive.call(this, (vs || []).map(v => {
            if (v._workSrc !== "rpPart") return v;
            const o = v._rpWhole; v._workSrc = null; o._workSrc = "fleet";
            return o;
        }), at);
    };
    const baseVeh = rinjiPlanVeh;
    rinjiPlanVeh = function (pt) { return pt && pt.rpPick ? RP_PICK[pt.rpPick].label : baseVeh(pt); };
    const baseKind = rinjiKindOfLeg;
    rinjiKindOfLeg = function (run, L) {
        return run && run.pt && run.pt.rpPick && L && /^回/.test(L.no || "") ? "deadhead" : baseKind(run, L);
    };
    const basePurpose = rinjiPurposeOfLeg;
    rinjiPurposeOfLeg = function (run, L, i, now) {
        const s = basePurpose(run, L, i, now), pt = run.pt || {};
        if (!pt.rpPick) return s;
        if (/^回/.test(L.no || "")) return s + (i === 0 ? " … 送り込み" : " … 返却");
        return s + (pt.rpWhy ? ` (${pt.rpWhy})` : "");
    };
})();

/* ------------------------------------------------------------------ 予定表 */
function rpLinesOf(spec) { return spec.lines || RP_KENSOKU[spec.id] || []; }
function rpIsNight(pt) { return pt.legs.some(L => L.at < 5 * 3600 || L.at >= 23 * 3600); }
function rpState(sp) { return sp.rpPlan || (sp.rpPlan = { days: {}, due: {}, last: {} }); }
/** その日の予定を決める (決めてあれば何もしない) */
function rpEnsure(sp, day) {
    const S = rpState(sp);
    if (S.days[day]) return S.days[day];
    // 今日から順に決める (夜の作業の計画が明日の分を先に聞いてくると、今日の分が空になっていた)
    for (let d = Math.floor(sp.game.currentTime / 86400); d < day; d++) if (!S.days[d]) rpEnsure(sp, d);
    const ctx = rvContext(), out = [];
    const flag = globalThis.__NO_RINJI_VARIETY;
    globalThis.__NO_RINJI_VARIETY = true;
    try { sp.rpBasePick().forEach(p => out.push(p)); } finally { globalThis.__NO_RINJI_VARIETY = flag; }
    const used = new Set(out.map(p => p.uses).filter(Boolean)), per = {}, lines = new Set(), ids = [];
    if (!flag) {
        const list = [];
        RV_PATTERNS.forEach(spec => {
            const p = (typeof spec.p === "function" ? spec.p(ctx) : spec.p) * RV_CONFIG.scale;
            if (!(p > 0) || (spec.when && !spec.when(ctx))) return;
            const every = Math.max(1, 1 / p);
            if (S.due[spec.id] === undefined) S.due[spec.id] = day + Math.random() * every;      // 起動の日は周期のどこかから
            if (S.due[spec.id] < day + 1) list.push({ spec: spec, every: every, late: day - S.due[spec.id] });
        });
        list.sort((a, b) => b.late - a.late);
        for (const { spec, every } of list) {
            const mine = rpLinesOf(spec);
            const exclusive = spec.kind === "kensoku" || spec.kind === "kunren" || spec.kind === "sokutei";
            if (ids.length >= RP_CONFIG.dayMax || (spec.uses && used.has(spec.uses)) || (per[spec.kind] || 0) >= (RV_CONFIG.perKind[spec.kind] || 1)) continue;
            if (exclusive && mine.some(l => lines.has(l))) continue;          // 同じ線区の試運転・訓練・検測は日を分ける
            const pts = spec.runs.map((r, i) => rvBuildRun(sp, spec, r, i));
            if (pts.some(x => !x)) { S.due[spec.id] = day + every; continue; }
            if (spec.uses) used.add(spec.uses);
            if (exclusive) mine.forEach(l => lines.add(l));
            per[spec.kind] = (per[spec.kind] || 0) + 1;
            S.due[spec.id] = day + every * (0.8 + Math.random() * 0.4);
            pts.forEach(x => { if (spec.pre) x.rpWhy = "前の晩に更新した地上子の確認"; out.push(x); });
            ids.push(spec.id);
        }
    }
    return S.days[day] = { pts: out, ids: ids };
}
/** 線区で輸送障害が起きているか */
function rpDisrupted(g, pt) {
    const act = (g.incidents && g.incidents.active) || [];
    if (!act.length) return false;
    const fams = new Set();
    pt.legs.forEach(L => fams.add(String(L.track || "Up_Out").split("_")[0].replace(/^(Up|Down)$/, "main")));
    return act.some(inc => !inc.nightWork && fams.has(String(inc.trackId || "").split("_")[0].replace(/^(Up|Down)$/, "main")));
}
(function () {
    const prevPick = Spawner.prototype.pickWorkPatterns;
    Spawner.prototype.rpBasePick = prevPick;
    Spawner.prototype.pickWorkPatterns = function () {
        const day = Math.floor(this.game.currentTime / 86400), S = rpState(this);
        const D = rpEnsure(this, day);
        for (const k in S.days) if (Number(k) < day - 1) delete S.days[k];
        for (let i = 1; i <= RP_CONFIG.ahead; i++) rpEnsure(this, day + i);
        D.used = true;
        this.rvPicked = D.ids.slice();
        return D.pts;
    };
    /* 輸送障害のとき、これから出る試運転・訓練を次の日へ送る */
    const prevCheck = Spawner.prototype.checkWorkPatterns;
    Spawner.prototype.checkWorkPatterns = function (ct) {
        const hr = (ct / 3600) % 24;
        for (const run of (this.workRuns || [])) {
            if (run.state !== "wait" || !run.pt.rpPick) continue;
            // 昼に走る編成は、朝の出区で出払う前に取り置く (残りが少なければ取らない)
            if (run.idx === 0 && !run.vehicles && hr >= 0.5 && hr < 5 && run.times[0] > ct) {
                const P = RP_PICK[run.pt.rpPick], L = run.pt.legs[0];
                const n = (this.game.fleet.pools[L.from] || []).filter(v => P.re.test(v.type) && v.cars === P.cars && !v.repair).length;
                if (n >= 2) run.vehicles = this.takeWorkSet(run.pt, L);
            }
            // 遅れて着いたときも、朝夕のラッシュには出さない
            const due = Math.max(run.times[run.idx], run.readyAt || 0), dh = (due / 3600) % 24;
            if (run.idx > 0 && ((dh >= 7 && dh < 9.5) || (dh >= 17 && dh < 20))) {
                const at = due - dh * 3600 + (dh < 12 ? 9.75 : 20.1) * 3600;
                for (let i = run.idx, t = at; i < run.times.length; i++) { run.times[i] = Math.max(run.times[i], t); t = run.times[i] + rinjiRunSec(run.pt.legs[i].from, run.pt.legs[i].dest) + 900; }
            }
        }
        for (const run of (this.workRuns || [])) {
            if (run.state !== "wait" || run.idx !== 0 || ct < run.times[0]) continue;
            const k = run.pt.rpKind;
            if (k !== "kunren" && k !== "sokutei") continue;
            if (!rpDisrupted(this.game, run.pt)) continue;
            run.state = "done"; run.rjCancelled = ct;
            if (run.vehicles) { this.giveBackWorkSet(run.vehicles, run.at); run.vehicles = null; }
            const S = rpState(this), day = Math.floor(ct / 86400);
            S.due[run.pt.rvId] = day + RP_CONFIG.ahead + 1;
            this.game.ui.updateBanner(`【臨時の予定】${run.pt.name} は、線区で輸送障害が続いているため今日は出しません。日を改めます。`, "banner-blue");
        }
        return prevCheck.call(this, ct);
    };
    /* 検測が終わったら、直す作業を2晩あとに入れる */
    const prevArrive = Spawner.prototype.workRunArrive;
    Spawner.prototype.workRunArrive = function (t) {
        const run = t.workRun, id = run && run.pt.rvId;
        const lastLeg = run && run.idx === run.pt.legs.length - 1;
        // 着いた番線でそのまま折り返す仕業 (線路の指定があると、いったん構内へ引き上げてしまう)
        const nx = run && run.pt.rpInPlace ? run.pt.legs[run.idx + 1] : null, keep = nx && nx.track;
        if (nx) nx.track = null;
        let r;
        try { r = prevArrive.call(this, t); } finally { if (nx) nx.track = keep; }
        if (r && lastLeg && RP_KENSOKU[id]) rpFollowUp(this.game, id, run);
        return r;
    };

    /* 夜の作業を、試運転・訓練に合わせる */
    const prevPlan = OperationsManager.prototype.planNightWorks;
    OperationsManager.prototype.planNightWorks = function (ct) {
        const out = prevPlan.apply(this, arguments);
        const sp = this.game.spawner;
        if (!sp || globalThis.__NO_RINJI_VARIETY || globalThis.__NO_WORK_PATTERNS) return out;
        const day = Math.floor(ct / 86400);
        const busy = new Set();
        rpEnsure(sp, day).pts.forEach(p => { if (p.rpKind && rpIsNight(p)) p.rpLines.forEach(l => busy.add(l)); });
        for (let i = out.length - 1; i >= 0; i--) if (busy.has(out[i].site.line) && out[i].state === "plan") out.splice(i, 1);
        rpEnsure(sp, day + 1).ids.forEach(id => {
            const spec = RV_PATTERNS.find(p => p.id === id);
            if (!spec || !spec.pre || busy.has(spec.pre) || out.some(w => w.rpFor === id)) return;
            const w = rpMakeWork(this.game, out, [spec.pre], RP_ATSP_KIND, day * 86400);
            if (w) { w.rpFor = id; w.rpWhy = `次の夜の「${spec.name}」で動きを確かめる`; }
        });
        return out;
    };
    const prevRows = nwReportRows;
    nwReportRows = function (g, w) {
        const rows = prevRows(g, w);
        if (w.rpWhy) rows.splice(1, 0, ["経緯", w.rpWhy]);
        return rows;
    };
})();
/* 今夜の作業は前もって決めてあるので、昼のうちから「今夜の予定保守工事」に出す (22時に本番の一覧へ替わる) */
(function () {
    const prev = OperationsManager.prototype.checkNightWorks;
    OperationsManager.prototype.checkNightWorks = function (ct) {
        const r = prev.apply(this, arguments);
        const tm = this.game.trackMgr, h = (ct / 3600) % 24, n = Math.floor(ct / 86400) + 1;
        const plan = this.nwFuture && this.nwFuture[n];
        if (h < 5 || !plan || this.nwDay === n || (tm.nwReports || []).some(x => x.active)) return r;
        if (tm._rpWorks === n && tm._rpCount === plan.length && (tm.nwReports || []).some(x => x.future)) return r;
        tm._rpWorks = n; tm._rpCount = plan.length;
        tm.nwReports = plan.filter(w => w.detail).map(w => ({ id: w.detail.id, kind: w.kind.kind, place: `${w.site.line} ${w.site.from}〜${w.site.to}`, no: null,
            status: `今夜 ${stabledClock((w.from / 3600) % 24)}ごろから (計画)`, active: false, future: true, rows: nwReportRows(this.game, w) }));
        return r;
    };
})();
/** 夜の作業を1件作って list に足す (場所・種類が重なれば null) */
function rpMakeWork(g, list, lines, kindName, base) {
    const taken = new Set(list.map(w => w.site.line + w.site.from + w.site.to));
    const sites = NIGHT_WORK_SITES.filter(s => lines.indexOf(s.line) >= 0 && !taken.has(s.line + s.from + s.to));
    const kind = NIGHT_WORK_KINDS.find(k => k.kind === kindName);
    if (!sites.length || !kind) return null;
    const s = sites[Math.floor(Math.random() * sites.length)];
    const freight = nwFreightSite(s);
    let dur = kind.dur[0] + Math.random() * (kind.dur[1] - kind.dur[0]);
    if (freight) dur = Math.max(NW_FREIGHT_DUR[0], Math.min(NW_FREIGHT_DUR[1], dur * 0.5));
    const w = { site: s, kind: kind, state: "plan", from: base + (freight ? 1.0 + Math.random() * 1.6 : 0.75 + Math.random() * 0.6) * 3600,
                dur: dur * 3600, freight: freight, detour: nwDetourOk(s), base: base, giveUp: base + (freight ? 3.17 : 2.5) * 3600 };
    nwPrepareWork(g, w);
    list.push(w);
    return w;
}
function rpFollowUp(g, id, run) {
    const day = Math.floor(g.currentTime / 86400), ops = g.ops, n = day + 2;
    if (!ops.nwFuture || !ops.nwFuture[n]) return;
    const fix = RP_FIX[/DEC741/.test(run.pt.name) ? Math.floor(Math.random() * 3) : Math.floor(Math.random() * 2)];
    const busy = new Set();
    rpEnsure(g.spawner, n).pts.forEach(p => { if (p.rpKind && rpIsNight(p)) p.rpLines.forEach(l => busy.add(l)); });
    const w = rpMakeWork(g, ops.nwFuture[n], RP_KENSOKU[id].filter(l => !busy.has(l)), fix[0], n * 86400);
    if (!w) return;
    const no = run.pt.legs[run.pt.legs.length - 1].no;
    w.rpWhy = `${no} の検測で${fix[1]}ため`;
    (ops.rpStats = ops.rpStats || { follow: 0 }).follow++;
    g.ui.updateBanner(`【検測】${no} の検測が終わりました。${w.site.line} ${w.site.from}〜${w.site.to}で${fix[1]}ので、明日の夜に直します (${fix[0]})。`, "banner-blue");
}

/* ------------------------------------------------------------------ 記録の「臨時」に、明日・明後日の予定と当該回送を出す */
(function () {
    const prevBuild = rinjiBuildRows;
    rinjiBuildRows = function (g, now) {
        const rows = prevBuild(g, now);
        const S = g.spawner && g.spawner.rpPlan;
        if (!S) return rows;
        const day = Math.floor(now / 86400);
        for (const k in S.days) {
            const D = S.days[k];
            if (Number(k) <= day || D.used) continue;
            D.pts.forEach(pt => {
                let prev = -Infinity;
                const fake = { pt: pt, idx: 0 };
                pt.legs.forEach((L, i) => {
                    let t = Number(k) * 86400 + L.at;
                    while (t < prev) t += 86400;
                    prev = t;
                    const gr = rinjiGroupOf(t, now);
                    rows.push({ kind: rinjiKindOfLeg(fake, L), no: L.no, from: L.from, dep: t, to: L.dest, arr: t + rinjiRunSec(L.from, L.dest), arrEst: true,
                                veh: rinjiPlanVeh(pt), purpose: rinjiPurposeOfLeg(fake, L, i, now), status: "予定", t: t, group: gr.name, gorder: gr.order });
                });
            });
        }
        rows.sort((a, b) => a.gorder - b.gorder || a.t - b.t || String(a.no).localeCompare(String(b.no)));
        return rows;
    };
    /* 事故・故障の編成を送る回送 */
    const isTogai = (t) => !!t && t.type === "回送" && !t.workRun && (t.vehicles || []).some(v => v.repair && v.repair.state === "transfer");
    const prevAdhoc = rinjiIsAdhocDeadhead;
    rinjiIsAdhocDeadhead = function (t) { return (isTogai(t) && !!t.trainNo && t.state !== "in_depot") || prevAdhoc(t); };
    const prevWatch = rinjiWatchDeadheads;
    rinjiWatchDeadheads = function (g, ct) {
        prevWatch(g, ct);
        for (const t of g.trains) {
            if (!isTogai(t)) continue;
            const r = g.spawner.rjDh[t.id + "|" + t.trainNo], v = (t.vehicles || []).find(x => x.repair);
            if (!r || !v) continue;
            const c = v.repair.cause || "車両故障";
            r.why = (/人身/.test(c) ? "人身事故当該回送" : "故障当該回送") + ` … ${c}の編成を${v.repair.to || t.dest}へ送る`;
        }
    };
    const prevRows = rinjiBuildRows;
    rinjiBuildRows = function (g, now) {
        const rows = prevRows(g, now);
        rows.forEach(r => { if (r.adhoc && /当該回送/.test(r.purpose || "")) r.kind = "togai"; });
        return rows;
    };
    const prevKind = rinjiKindOfTrain;
    rinjiKindOfTrain = function (t) { return isTogai(t) ? "togai" : prevKind(t); };
})();

/* ------------------------------------------------------------------ 混雑で発車が数秒延びる */
const CROWD_STATIONS = new Set(Object.keys(CC_HUBS).concat(["三ノ宮", "神戸", "姫路", "明石", "西明石", "芦屋", "高槻", "大津", "鶴橋", "北新地", "王寺", "奈良", "宝塚", "三田", "山科", "加古川", "四条畷", "宇治"],
    typeof PASSING_STATIONS !== "undefined" ? PASSING_STATIONS : []));
/** その駅で延びる秒数 (0〜8)。朝夕のラッシュと、催しの多客のとき */
function crowdDoorSec(g, t, st) {
    if (!CROWD_STATIONS.has(st) || !ccCarries(t)) return 0;
    const h = (g.currentTime / 3600) % 24;
    const holiday = typeof isWeekday === "function" && !isWeekday();
    const rush = !holiday && ((h >= 7 && h < 9.5) || (h >= 17 && h < 20));
    const crowd = !!(g.events && g.events.active && g.events.active.some(e => { const p = g.events.phaseOf(e, g.currentTime); return p && p !== "show" && (e.def.at === st || (e.def.also || []).indexOf(st) >= 0); }));
    if (!rush && !crowd) return 0;
    const s = Math.max(3, Math.min(8, Math.round(ccLoad(g, t) * 5)));
    return isLoopTrack(t.trackId) ? Math.min(4, s) : s;          // 環状線は停車が短いので4秒まで
}
(function () {
    const prev = Train.prototype.move;
    Train.prototype.move = function () {
        const before = this.state;
        const r = prev.apply(this, arguments);
        if (before === "stopped" || this.state !== "stopped" || this.isFinalStop || !this.hasStoppedAtCurrent || this.workRun) return r;
        const B = this.game.trackMgr.blocks[this.trackId], b = B && B[this.currBlockIndex];
        if (!b || !isRealStationBlock(b)) return r;
        const add = crowdDoorSec(this.game, this, blockStationName(b));
        if (!add) return r;
        const box = (this.crowdSec || 0) + add, tick = CONFIG.TICK_SEC || 15;
        const n = Math.floor(box / tick) * tick;
        this.crowdSec = box - n;
        this.timer += n;
        const s = this.game.spawner.crowdStats || (this.game.spawner.crowdStats = { stops: 0, sec: 0 });
        s.stops++; s.sec += add;
        return r;
    };
})();
