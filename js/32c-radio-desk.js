/* 全体連絡 (一斉の連絡) と、1つの事象についての一連の交信。

   ■ なぜ要るか
     これまでの交信は、輸送障害の定型 (crew) を数行流すだけで、どの人身事故も
     同じ言い回し・同じ往復の数だった。実際の列車無線では、1つの事象について
       運転士の第一報 → 指令の確認 (位置・上下線・防護無線・負傷者) → 隣の列車の抑止
       → 車掌と車内の様子 → 警察・消防の到着 → 検証・床下点検の結果
       → 再開の見込み → 再開の指示と復唱 → 後続列車の徐行の手配
     のように何往復もの会話が、事象の進み具合に合わせて続く。
     また、指令所は「全列車・各駅に連絡します」で始まる全体連絡を出し、状況が変わるたびに続報を入れる。
     他社線が止まれば JR線で振替輸送を受け、JR線が止まれば他社線に振替輸送を頼む。

   ■ 何をするか
     1. 事象ごとの一連の交信 (人身事故・車両故障・急病人/車内トラブル/不審物・動物との衝突・
        踏切支障・倒木/線路支障・強風規制・信号/転てつ器・架線/停電・ドア)。
        段階は輸送障害の進み具合 (残り時間の割合) と連動して1行ずつ出る。最後の段 (再開の指示・
        後続列車の徐行の手配) は、障害が実際に復旧したときに出す。
        言い回しは、時間帯 (ラッシュ・深夜)・場所 (駅構内/駅間・線区)・天候・混雑・負傷の程度で変える。
        聞き返し (「もう一度お願いします」「○○ですね」) や言いよどみ (「えー、」) も少し入れる。
     2. 全体連絡 … 輸送障害の第1報・続報・運転再開、防護無線の発報と解除、振替輸送 (依頼/受託/終了)、
        他社線の運転見合わせ、気象 (注意報・警報・雨量・風速)、地震 (緊急地震速報・震度情報)、
        業務開始の時刻合わせ、多客 (催し)、夜間の線路閉鎖の承認と解除 (保線区との交信)。
     3. 輸送障害にならない日常のやりとり (急病人の引き継ぎ・非常通報の扱い・戸挟み・遺失物・
        車内温度・踏切の障害物検知・ホームの非常停止ボタン・線路への落とし物・遅れの報告 など)。
        これも数分かけて何往復か続く。
     画面 (UI) からは radioBroadcasts(game, opt) で全体連絡・関係箇所の交信の一覧を読める。
     記録「指令連絡」(recCuratedComms) にも「全体連絡」として並ぶ。

   ■ 乱数を使わない
     起きる時刻・選ぶ列車・言い回しは、日付・時刻・列車番号・事象の番号から recHash01 で決める。
     Math.random を使うと、同じ種 (seed) で走らせたほかの検証の結果まで変わってしまう。 */

const DESK_TICK_SEC = 10;            // 見回りの間隔 [秒]
const DESK_BC_MAX = 400;             // 覚えておく全体連絡の数
const DESK_MINOR_GAP = [480, 1140];  // 日常のやりとりの間隔 [秒] (1日に 80件ほど)
const DESK_EXT_SLOT = 1800;          // 他社線の運転見合わせを抽選する枠 [秒]
const DESK_EXT_P = 0.055;            // 1枠あたりの起きやすさ (1日に 2件ほど)

// ------------------------------------------------------------------ 小道具
function deskH(s) { return (typeof recHash01 === "function") ? recHash01(s) : 0.5; }
function deskPick(seed, list) { return list[Math.floor(deskH(seed) * list.length) % list.length]; }
/** 10時05分 の形 */
function deskJp(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    return Math.floor(s / 3600) % 24 + "時" + String(Math.floor((s % 3600) / 60)).padStart(2, "0") + "分";
}
/** 5分単位に丸めた時刻 */
function deskJp5(sec) { return deskJp(Math.ceil(sec / 300) * 300); }

/** JR線が止まったときに振替輸送を頼む他社線 (線区と駅の位置で選ぶ) */
function deskTransferFor(line, stIdx) {
    const M = (typeof STATION_MAP !== "undefined") ? STATION_MAP : {};
    const i = stIdx === undefined ? -1 : stIdx;
    switch (line) {
    case "山陽本線 (JR神戸線)":
        if (i >= 0 && M["西明石"] !== undefined && i >= M["西明石"]) return ["山陽電車", "神戸市営地下鉄 西神・山手線"];
        if (i >= 0 && M["姫路"] !== undefined && i <= M["姫路"]) return ["山陽電車 (本線・網干線)"];
        return ["山陽電車"];
    case "東海道本線 (JR神戸線)": return ["阪急電車 (神戸線)", "阪神電車 (本線)"];
    case "東海道本線 (JR京都線)": return ["阪急電車 (京都線)", "京阪電車 (京阪本線)", "大阪メトロ (御堂筋線)"];
    case "東海道本線 (琵琶湖線)":
        if (i >= 0 && M["草津"] !== undefined && i > M["草津"]) return ["近江鉄道"];
        return ["京阪電車 (京津線・石山坂本線)", "京都市営地下鉄 (東西線)"];
    case "湖西線": return ["京阪電車 (石山坂本線)", "江若交通 (路線バス)"];
    case "福知山線 (JR宝塚線)": return ["阪急電車 (宝塚線・神戸線)", "神戸電鉄", "阪神電車 (本線)"];
    case "山陰本線 (嵯峨野線)": return ["京都市営地下鉄 (東西線)", "京福電車 (嵐電)", "阪急電車 (京都線・嵐山線)"];
    case "JR東西線・片町線": return ["大阪メトロ (四つ橋線・長堀鶴見緑地線・谷町線)", "京阪電車 (京阪本線・交野線)", "近鉄電車 (京都線)"];
    default: return [];
    }
}

/** 他社線の運転見合わせ (JR線で振替輸送を受ける)。w は起きやすさ */
const DESK_OTHERS = [
    { co: "阪急電鉄", line: "阪急京都線", secs: ["茨木市〜南茨木間", "高槻市〜上牧間", "長岡天神〜西山天王山間", "淡路〜相川間"],
      range: "大阪梅田〜京都河原町間", jr: "JR京都線 大阪〜京都間", sts: ["高槻", "茨木", "長岡京", "京都", "大阪"], w: 3 },
    { co: "阪急電鉄", line: "阪急神戸線", secs: ["塚口〜武庫之荘間", "西宮北口〜夙川間", "六甲〜王子公園間"],
      range: "大阪梅田〜神戸三宮間", jr: "JR神戸線 大阪〜三ノ宮間", sts: ["三ノ宮", "芦屋", "西宮", "尼崎", "大阪"], w: 3 },
    { co: "阪急電鉄", line: "阪急宝塚線", secs: ["曽根〜岡町間", "池田〜川西能勢口間", "雲雀丘花屋敷〜山本間"],
      range: "大阪梅田〜宝塚間", jr: "JR宝塚線 大阪〜宝塚間", sts: ["宝塚", "川西池田", "尼崎", "大阪"], w: 2 },
    { co: "阪神電気鉄道", line: "阪神本線", secs: ["大物〜尼崎間", "甲子園〜鳴尾・武庫川女子大前間", "御影〜住吉間", "青木〜魚崎間"],
      range: "大阪梅田〜神戸三宮間", jr: "JR神戸線 大阪〜三ノ宮間", sts: ["三ノ宮", "住吉", "甲子園口", "尼崎", "大阪"], w: 3 },
    { co: "京阪電気鉄道", line: "京阪本線", secs: ["枚方市〜御殿山間", "香里園〜寝屋川市間", "中書島〜丹波橋間", "樟葉〜橋本間"],
      range: "淀屋橋〜出町柳間", jr: "JR京都線 大阪〜京都間・JR東西線・学研都市線", sts: ["京都", "高槻", "京橋", "大阪"], w: 3 },
    { co: "Osaka Metro", line: "大阪メトロ御堂筋線", secs: ["梅田〜淀屋橋間", "新大阪〜西中島南方間", "天王寺〜動物園前間"],
      range: "江坂〜なかもず間", jr: "JR京都線 新大阪〜大阪間・大阪環状線", sts: ["新大阪", "大阪"], w: 1.5 },
    { co: "Osaka Metro", line: "大阪メトロ長堀鶴見緑地線", secs: ["京橋〜大阪ビジネスパーク間", "鶴見緑地〜横堤間"],
      range: "大正〜門真南間", jr: "JR東西線・学研都市線", sts: ["京橋", "放出"], w: 1 },
    { co: "山陽電気鉄道", line: "山陽電車本線", secs: ["西新町〜林崎松江海岸間", "霞ヶ丘〜舞子公園間", "高砂〜荒井間", "須磨浦公園〜山陽塩屋間"],
      range: "西代〜山陽姫路間", jr: "JR神戸線 神戸〜姫路間", sts: ["明石", "西明石", "加古川", "姫路", "垂水"], w: 2 },
    { co: "神戸市交通局", line: "神戸市営地下鉄 西神・山手線", secs: ["新長田〜板宿間", "三宮〜県庁前間", "名谷〜総合運動公園間"],
      range: "新神戸〜西神中央間", jr: "JR神戸線 三ノ宮〜西明石間", sts: ["三ノ宮", "新長田", "西明石"], w: 1 },
    { co: "京阪電気鉄道", line: "京阪京津線", secs: ["京阪山科〜四宮間", "追分〜大谷間"],
      range: "御陵〜びわ湖浜大津間", jr: "琵琶湖線 京都〜大津間", sts: ["山科", "大津", "京都"], w: 0.6 },
    { co: "京都市交通局", line: "京都市営地下鉄 東西線", secs: ["御陵〜蹴上間", "二条〜二条城前間"],
      range: "六地蔵〜太秦天神川間", jr: "琵琶湖線 山科〜京都間・嵯峨野線 京都〜二条間", sts: ["山科", "京都"], w: 0.6 },
    { co: "近江鉄道", line: "近江鉄道本線", secs: ["彦根〜ひこね芹川間", "八日市〜新八日市間"],
      range: "米原〜八日市間", jr: "琵琶湖線 近江八幡〜米原間", sts: ["彦根", "米原", "近江八幡"], w: 0.5 },
    { co: "神戸電鉄", line: "神戸電鉄三田線", secs: ["岡場〜田尾寺間", "横山〜三田本町間"],
      range: "有馬口〜三田間", jr: "JR宝塚線 三田〜尼崎間", sts: ["三田", "尼崎"], w: 0.5 },
    { co: "近畿日本鉄道", line: "近鉄京都線", secs: ["新田辺〜興戸間", "大久保〜伊勢田間"],
      range: "京都〜大和西大寺間", jr: "学研都市線・JR京都線", sts: ["京都", "京田辺"], w: 0.6 }
];
const DESK_EXT_CAUSES = [
    { c: "人身事故", w: 4, min: [50, 90] }, { c: "車両故障", w: 2, min: [30, 60] },
    { c: "信号設備の故障", w: 1.5, min: [30, 70] }, { c: "踏切内での安全確認", w: 1.5, min: [20, 40] },
    { c: "線路内への人の立ち入り", w: 1, min: [20, 35] }, { c: "沿線火災", w: 0.5, min: [40, 80] },
    { c: "停電", w: 0.5, min: [40, 80] }
];
function deskWeighted(seed, list) {
    const sum = list.reduce((a, x) => a + (x.w || 1), 0);
    let r = deskH(seed) * sum;
    for (const x of list) { r -= (x.w || 1); if (r <= 0) return x; }
    return list[list.length - 1];
}

/** その位置のまわりの駅 (手前・先) と距離の見当 */
function deskPos(game, trackId, index, dir) {
    const blks = game.trackMgr.blocks[trackId] || [];
    const d = dir || 1;
    const b = blks[index];
    const out = { atSt: "", prev: "", next: "", m: 0, side: /Up/.test(trackId) ? "上り線" : (/Down/.test(trackId) ? "下り線" : "") };
    if (b && isRealStationBlock(b)) out.atSt = blockStationName(b);
    for (let k = 1; k < UNITS_PER_STATION * 3 && !out.next; k++) {
        const x = blks[index + d * k];
        if (x && isRealStationBlock(x)) { out.next = blockStationName(x); out.m = Math.max(100, Math.round(k / UNITS_PER_STATION * 1800 / 100) * 100); }
    }
    for (let k = 1; k < UNITS_PER_STATION * 3 && !out.prev; k++) {
        const x = blks[index - d * k];
        if (x && isRealStationBlock(x)) out.prev = blockStationName(x);
    }
    let si;
    for (let k = 0; k < UNITS_PER_STATION * 2 && si === undefined; k++) {
        const x = blks[index - d * k] || blks[index + d * k];
        if (x && isRealStationBlock(x)) si = STATION_MAP[blockStationName(x)];
    }
    out.stIdx = si;
    out.line = (typeof recLineName === "function") ? recLineName(trackId, si) : "";
    out.short = out.atSt ? out.atSt + "駅構内" : (out.prev && out.next ? out.prev + "〜" + out.next + "間" : (out.next ? out.next + "駅付近" : "駅間"));
    out.text = out.atSt ? out.atSt + "駅構内" + (out.side ? "、" + out.side : "")
        : (out.next ? `${out.prev ? out.prev + "〜" + out.next + "間、" : ""}${out.next}駅の手前およそ${out.m}メートル` : "駅間");
    return out;
}

/** 列車の様子 (交信に当てはめる値) */
function deskTrainCtx(game, t, seed) {
    const p = deskPos(game, t.trackId, t.currBlockIndex, t.dir);
    const h = (game.currentTime / 3600) % 24;
    const cars = (t.vehicles || []).reduce((a, v) => a + (v.cars || 0), 0) || 8;
    const rush = (h >= 7 && h < 9.5) || (h >= 17 && h < 19.5);
    const night = h >= 22 || h < 5;
    const per = rush ? 120 : (night ? 35 : 55);
    const riders = trainCarriesPassengers(t) ? Math.max(20, Math.round(cars * per * (0.7 + deskH(seed + ":r") * 0.6) / 10) * 10) : 0;
    let ahead = [];
    try { ahead = (trainStationsAhead(game, t, 6) || []).filter(s => s && s !== p.atSt); } catch (e) { ahead = []; }
    const no = t.trainNo || "当該列車";
    return {
        t: t, no: no, read: radioReadNo(no), crew: radioCrewName(t), cond: radioCrewName(t, "conductor"),
        pax: trainCarriesPassengers(t), pos: p, where: commWhere(game, t), st: p.atSt, next: ahead[0] || p.next || t.dest || "",
        dest: t.dest || "", type: t.type, cars: cars, riders: riders, rush: rush, night: night, h: h,
        car: 1 + Math.floor(deskH(seed + ":car") * Math.max(1, cars)),
        delayMin: Math.max(0, Math.round((t.delayTime || 0) / 60)), line: p.line
    };
}

// ================================================================== 交信の係
class RadioDesk {
    constructor(game, rl) {
        this.game = game;
        this.rl = rl;
        this.dialogs = [];        // 進行中の一連の交信
        this.jobs = [];           // 時刻を決めて出す全体連絡 { at, fn }
        this.next = 0;
        this.nextMinor = 0;
        this.day = -1;
        this.plan = null;         // その日の天気・地震・他社線
        this.ext = null;          // いま止まっている他社線
        this.quakeOn = false;
        this.radioOn = false;
        this.incBc = {};          // 輸送障害ごとの全体連絡の控え
        this.bseq = 0;
        this.stats = { bc: 0, dlg: 0, lines: 0, minor: 0, ext: 0 };
    }
    now() { return this.game.currentTime; }
    host() { const g = this.game; return !(g.bus && !g.bus.isHost); }

    // -------------------------------------------------------------- 全体連絡を残す
    /** b = { kind, title, level, scope ("全体"|"関係箇所"|"作業"), group, line, lines, key, banner } */
    bc(b) {
        const rl = this.rl, now = this.now();
        if (!rl.broadcasts) rl.broadcasts = [];
        if (b.key) {
            rl._bcKeys = rl._bcKeys || {};
            if (rl._bcKeys[b.key] !== undefined && now - rl._bcKeys[b.key] < 600) return null;
            rl._bcKeys[b.key] = now;
        }
        const rec = { id: "B" + (++this.bseq), at: now, kind: b.kind, title: b.title || b.kind, level: b.level || "info",
                      src: b.src || (b.scope === "全体" ? "全体連絡" : "関係箇所"), scope: b.scope || "全体",
                      group: b.group || "", line: b.line || "", no: "", where: b.where || "",
                      lines: (b.lines || []).map(l => ({ at: now, role: l.role, who: l.who, text: l.text })) };
        rl.broadcasts.push(rec);
        if (rl.broadcasts.length > DESK_BC_MAX) rl.broadcasts.shift();
        this.stats.bc++;
        if (b.banner && this.game.ui && this.game.ui.updateBanner) {
            try { this.game.ui.updateBanner(`📢【全体連絡】${b.banner}`, b.level === "critical" ? "banner-red" : (b.level === "important" ? "banner-orange" : "banner-blue")); }
            catch (e) { /* 画面が無いときは出さない */ }
        }
        return rec;
    }
    /** 「全列車・各駅に連絡します」の形 */
    allCall(body, opt) {
        const o = opt || {};
        const head = o.area ? `${o.area}を走行中の列車、各駅に連絡します。` : "全列車・各駅に連絡します。";
        const lines = [{ role: "cmd", who: "指令", text: `${head}こちら${RADIO_CENTER}です。${body}` }];
        if (o.repeat) lines.push({ role: "cmd", who: "指令", text: `繰り返します。${o.repeat}` });
        lines.push({ role: "cmd", who: "指令", text: o.close || `以上、${RADIO_CENTER}。` });
        (o.acks || []).forEach(a => lines.push(a));
        return lines;
    }

    // -------------------------------------------------------------- 一連の交信
    /**
     * 一連の交信を始める。
     *   d = { t (主な列車。無ければ全体連絡の一覧に「関係箇所」として残す), kind, title, level, src, inc, steps }
     *   step = { s (始まりからの秒) | r (輸送障害の進み具合 0〜1) | end:true (復旧のとき),
     *            role, who, text (文字列か関数), to (別の列車へ: 列車か、列車を返す関数), toKind, toTitle }
     */
    start(d) {
        d.at0 = this.now();
        d.idx = 0;
        d.recs = {};
        d.main = null;
        this.dialogs.push(d);
        this.stats.dlg++;
        this.step(d);
        return d;
    }
    emitLine(d, st) {
        const rl = this.rl;
        const text = typeof st.text === "function" ? st.text() : st.text;
        if (!text) return;
        const line = { role: st.role, who: typeof st.who === "function" ? st.who() : st.who, text: text };
        let to = typeof st.to === "function" ? st.to() : st.to;
        if (st.to && !to) return;            // 相手の列車がいないなら、その行は出さない
        if (to && d.t && to.id === d.t.id) to = null;
        if (to) {
            const k = "t" + to.id;
            if (!d.recs[k]) d.recs[k] = rl.add(to, { kind: st.toKind || "指示", title: st.toTitle || d.title, level: d.level === "critical" ? "important" : d.level,
                                                     src: d.src || "現場", lines: [line] });
            else rl.append(d.recs[k], [line]);
            if (d.recs[k]) d.recs[k].dlg = true;
        } else if (d.t) {
            if (!d.main) { d.main = rl.add(d.t, { kind: d.kind, title: d.title, level: d.level, src: d.src || "現場", lines: [line] }); if (d.main) d.main.dlg = true; }
            else rl.append(d.main, [line]);
        } else {
            if (!d.main) d.main = this.bc({ kind: d.kind, title: d.title, level: d.level, scope: d.scope || "関係箇所", group: d.group, line: d.line, lines: [line] });
            else rl.append(d.main, [line]);
        }
        this.stats.lines++;
    }
    step(d) {
        const now = this.now();
        const inc = d.inc;
        const ratio = inc ? Math.max(0, 1 - (inc.timer || 0) / (inc.totalSec || 1)) : 0;
        let n = 0;
        while (d.idx < d.steps.length && n < 6) {
            const st = d.steps[d.idx];
            if (st.end) {
                if (!d.ended) break;
            } else if (d.ended) {
                // 先に復旧した: 途中の段は飛ばす (must の段だけは出す)
                if (!st.must) { d.idx++; continue; }
            } else {
                const okS = st.s === undefined || now - d.at0 >= st.s;
                const okR = st.r === undefined || ratio >= st.r;
                if (!(okS && okR)) break;
            }
            this.emitLine(d, st);
            d.idx++;
            n++;
            // 同じ時刻に出す行がつながっているなら続けて出す (相手の返事は同じ見回りで)
            const nx = d.steps[d.idx];
            if (nx && !nx.end && nx.s === undefined && nx.r === undefined && !d.ended) continue;
            if (nx && nx.end && d.ended) continue;
            if (nx && (nx.s !== undefined && now - d.at0 < nx.s)) break;
        }
        if (d.idx >= d.steps.length) d.done = true;
    }

    // -------------------------------------------------------------- 毎Tick
    tick() {
        const now = this.now();
        if (now < this.next) return;
        this.next = now + DESK_TICK_SEC;
        const g = this.game;
        const day = Math.floor(now / 86400);
        if (day !== this.day) this.planDay(day);
        // 進行中の交信
        this.dialogs.forEach(d => {
            if (d.inc && !d.ended && g.incidents && g.incidents.active.indexOf(d.inc) < 0) d.ended = true;
            if (!d.inc && d.dur !== undefined && now - d.at0 >= d.dur) d.ended = true;
            try { this.step(d); } catch (e) { console.error("交信の進行に失敗しました", e); d.done = true; }
        });
        this.dialogs = this.dialogs.filter(d => !d.done && now - d.at0 < 6 * 3600);
        // 時刻を決めた全体連絡
        const due = this.jobs.filter(j => j.at <= now);
        if (due.length) {
            this.jobs = this.jobs.filter(j => j.at > now);
            due.forEach(j => { try { j.fn(); } catch (e) { console.error("全体連絡に失敗しました", e); } });
        }
        // 輸送障害の続報
        (g.incidents ? g.incidents.active : []).forEach(inc => { try { this.incFollow(inc); } catch (e) { console.error(e); } });
        // 防護無線の解除・地震の点検終わり
        if (this.radioOn && !g.isEmergency) { this.radioOn = false; this.radioCleared(); }
        if (this.quakeOn && !g.isEmergency) { this.quakeOn = false; this.quakeCleared(); }
        this.daily(now);
        this.minor(now);
    }

    // ============================================================== その日の予定
    planDay(day) {
        this.day = day;
        const H = (k) => deskH("desk:" + day + ":" + k);
        const wx = H("wx");
        const p = { wx: "晴れ", wxAt: Infinity, wxWarnAt: Infinity, wxEndAt: Infinity, eqAt: Infinity, startDone: false, endDone: false, nwDone: false };
        if (wx < 0.16) { p.wx = "雨"; p.wxAt = day * 86400 + (6 + H("wxa") * 10) * 3600; if (H("wxw") < 0.45) p.wxWarnAt = p.wxAt + (1 + H("wxb") * 2) * 3600; p.wxEndAt = Math.max(p.wxAt, p.wxWarnAt === Infinity ? p.wxAt : p.wxWarnAt) + (2 + H("wxc") * 3) * 3600; }
        else if (wx < 0.27) { p.wx = "強風"; p.wxAt = day * 86400 + (7 + H("wxa") * 8) * 3600; p.wxEndAt = p.wxAt + (3 + H("wxc") * 4) * 3600; }
        else if (wx < 0.33) { p.wx = "雷"; p.wxAt = day * 86400 + (13 + H("wxa") * 5) * 3600; p.wxEndAt = p.wxAt + (1.5 + H("wxc") * 2) * 3600; }
        else if (wx < 0.37) { p.wx = "濃霧"; p.wxAt = day * 86400 + (5.2 + H("wxa") * 2) * 3600; p.wxEndAt = p.wxAt + (1.5 + H("wxc") * 1.5) * 3600; }
        if (H("eq") < 0.09) p.eqAt = day * 86400 + (5 + H("eqa") * 19) * 3600;
        this.plan = p;
    }
    wxNow() {
        const p = this.plan, now = this.now();
        return p && now >= p.wxAt && now < p.wxEndAt ? p.wx : "";
    }

    daily(now) {
        const p = this.plan;
        const h = (now / 3600) % 24;
        // 業務開始: 時刻合わせと本日の注意事項
        if (!p.startDone && h >= 4.6 && h < 6.5) { p.startDone = true; this.morning(); }
        if (!p.endDone && (h >= 0.4 && h < 1.5)) { p.endDone = true; this.nightEnd(); }
        // 気象
        if (now >= p.wxAt && !p.wxSaid) { p.wxSaid = true; this.weather("start"); }
        if (now >= p.wxWarnAt && !p.wxWarnSaid) { p.wxWarnSaid = true; this.weather("warn"); }
        if (now >= p.wxEndAt && p.wxSaid && !p.wxEndSaid) { p.wxEndSaid = true; this.weather("end"); }
        // 小さな地震 (震度情報だけ)
        if (now >= p.eqAt && !p.eqSaid) { p.eqSaid = true; this.smallQuake(); }
        // 他社線の運転見合わせ
        if (h >= 6 && h < 23) {
            const slot = Math.floor(now / DESK_EXT_SLOT);
            if (slot !== this.extSlot) {
                this.extSlot = slot;
                if (!this.ext && deskH("ext:" + slot) < DESK_EXT_P) this.extStart(slot);
            }
        }
        if (this.ext && now >= this.ext.endAt) this.extEnd();
        if (this.ext && !this.ext.midSaid && now >= this.ext.midAt) { this.ext.midSaid = true; this.extMid(); }
    }

    morning() {
        const now = this.now(), p = this.plan, g = this.game;
        const notes = [];
        const wxText = { "雨": "本日は昼前から雨の予報です。雨量計の値に注意し、駅のホームでは足元の注意喚起をお願いします。",
                         "強風": "本日は北西の風が強まる予報です。湖西線・琵琶湖線の風速計の値に注意してください。",
                         "雷": "本日は午後から大気が不安定となり、落雷のおそれがあります。",
                         "濃霧": "現在、琵琶湖線の一部で霧が出ています。信号の確認を確実に行ってください。" }[p.wx];
        if (wxText) notes.push(wxText);
        const ev = g.specialEvents && g.specialEvents.active ? g.specialEvents.active.filter(e => e.showFrom > now && e.showFrom - now < 20 * 3600) : [];
        ev.forEach(e => notes.push(`${e.def.name} の開催に伴い、${e.def.at}駅を中心に臨時列車の運転と増結を行います。`));
        const slow = (g.trackMgr.slowZones || []).length;
        if (slow) notes.push(`線区内に徐行区間が ${slow}か所あります。運転通告券の内容を確認してください。`);
        notes.push(deskPick("mor:" + this.day, [
            "乗務前の点呼で、運転通告と携帯時刻表の確認を確実にお願いします。",
            "始発列車は、出区点検と制動試験を確実に行ってください。",
            "朝ラッシュ時間帯は、駅のホームでの戸閉め確認を確実にお願いします。"]));
        const t0 = Math.floor(now / 60) * 60 + 60;
        this.bc({ kind: "業務開始", title: "業務開始の全体連絡 (時刻合わせ)", level: "info", scope: "全体",
            lines: this.allCall(`おはようございます。本日の業務を開始します。時刻を合わせます。${deskJp(t0)}ちょうどをお知らせします。…… 3、2、1、ただいま。` + notes.join(""),
                                { close: `本日もよろしくお願いします。以上、${RADIO_CENTER}。` }) });
    }
    nightEnd() {
        this.bc({ kind: "営業終了", title: "本日の営業列車の終了", level: "info", scope: "全体",
            lines: this.allCall("本日の営業列車は、まもなくすべて終着します。以後は回送列車・貨物列車・工事用列車の運転となります。" +
                                "夜間作業の線路閉鎖は、各区からの申し込みを受けて順次承認します。入区する列車は、留置線の転てつ器の開通を確認してください。") });
    }

    weather(stage) {
        const p = this.plan, d = this.day;
        const pk = (k, l) => deskPick("wx:" + d + ":" + stage + ":" + k, l);
        if (p.wx === "雨") {
            if (stage === "start") this.bc({ kind: "気象情報", title: "大雨注意報の発表", level: "info", scope: "全体", banner: "大雨注意報の発表 — 雨量計の監視を強化",
                lines: this.allCall(`気象情報です。${pk("a", ["大阪府", "兵庫県南部", "京都府南部", "滋賀県南部"])}に大雨注意報が発表されました。` +
                    "施設指令で雨量計の値を監視しています。現在の雨量は規制値未満です。各列車は前方の注視を確実に、線路冠水・土砂の流入などを認めた場合は直ちに停止し、報告してください。") });
            else if (stage === "warn") {
                const where = pk("w", [["湖西線", "比叡山坂本〜近江舞子間"], ["JR宝塚線", "三田〜新三田間"], ["琵琶湖線", "能登川〜彦根間"], ["JR神戸線", "相生〜上郡間"]]);
                this.bc({ kind: "気象情報", title: `大雨警報の発表・${where[0]} 雨量計 警戒値`, level: "important", scope: "全体", banner: `大雨警報 — ${where[0]} ${where[1]}の雨量計が警戒値に`,
                    lines: this.allCall(`気象情報の続報です。大雨警報が発表されました。${where[0]} ${where[1]}の雨量計が、1時間雨量で警戒値に達しています。` +
                        `${where[1]}を走行する列車は、見通しの悪い箇所では速度を落とし、注意して運転してください。規制値に達した場合は運転を見合わせます。`,
                        { area: where[0], repeat: `${where[0]} ${where[1]}、雨量計 警戒値。注意して運転してください。`,
                          acks: [{ role: "other", who: "施設指令", text: `施設指令です。${where[1]}の雨量計、引き続き10分ごとに監視します。` }] }) });
            } else this.bc({ kind: "気象情報", title: "大雨注意報・警報の解除", level: "info", scope: "全体",
                lines: this.allCall("気象情報です。大雨に関する注意報・警報は解除されました。雨量計の値は平常に戻っています。各列車は通常どおり運転してください。") });
        } else if (p.wx === "強風") {
            if (stage === "start") this.bc({ kind: "気象情報", title: "強風注意報 — 風速計の監視強化", level: "info", scope: "全体", banner: "強風注意報 — 湖西線・琵琶湖線の風速計を監視",
                lines: this.allCall("気象情報です。滋賀県・京都府南部に強風注意報が発表されました。湖西線 比良付近の風速計で、瞬間風速 " +
                    `${15 + Math.floor(deskH("wind:" + d) * 5)}メートルを観測しています。風速 20メートル以上で速度規制、25メートル以上で運転を見合わせます。` +
                    "各列車は横風に注意し、架線への飛来物を認めた場合は直ちに報告してください。",
                    { acks: [{ role: "other", who: "施設指令", text: "施設指令です。比良・近江舞子・須磨の風速計、監視を強化します。" }] }) });
            else if (stage === "end") this.bc({ kind: "気象情報", title: "強風注意報の解除", level: "info", scope: "全体",
                lines: this.allCall("気象情報です。強風注意報は解除されました。風速計の値は落ち着いています。速度規制はありません。") });
        } else if (p.wx === "雷") {
            if (stage === "start") this.bc({ kind: "気象情報", title: "雷注意報の発表", level: "info", scope: "全体",
                lines: this.allCall(`気象情報です。${pk("a", ["大阪府", "兵庫県", "京都府"])}に雷注意報が発表されました。落雷による停電・信号設備の故障のおそれがあります。` +
                    "き電が止まった場合はパンタグラフを上げたまま停車し、指令の指示を待ってください。") });
            else if (stage === "end") this.bc({ kind: "気象情報", title: "雷注意報の解除", level: "info", scope: "全体",
                lines: this.allCall("気象情報です。雷注意報は解除されました。") });
        } else if (p.wx === "濃霧") {
            if (stage === "start") this.bc({ kind: "気象情報", title: "濃霧注意報 — 信号の確認を確実に", level: "info", scope: "全体",
                lines: this.allCall("気象情報です。滋賀県南部に濃霧注意報が発表されています。琵琶湖線 草津〜近江八幡間で視程 200メートル程度です。" +
                    "信号の確認を確実に行い、見通しの悪い箇所では速度を控えてください。", { area: "琵琶湖線" }) });
            else if (stage === "end") this.bc({ kind: "気象情報", title: "濃霧注意報の解除", level: "info", scope: "全体",
                lines: this.allCall("気象情報です。濃霧注意報は解除されました。視程は回復しています。") });
        }
    }

    smallQuake() {
        const d = this.day;
        const reg = deskPick("eqr:" + d, ["京都府南部", "大阪府北部", "兵庫県南東部", "滋賀県北部", "滋賀県南部", "兵庫県南西部", "奈良県"]);
        const sh = 1 + Math.floor(deskH("eqs:" + d) * 3);
        const gal = 3 + Math.floor(deskH("eqg:" + d) * 18);
        this.bc({ kind: "地震情報", title: `地震情報 ${reg} 震度${sh} (運転規制なし)`, level: "info", scope: "全体", banner: `地震情報 — ${reg} 震度${sh}。規制値未満のため運転規制なし`,
            lines: this.allCall(`地震情報です。${deskJp(this.now() - 60)}ごろ、${reg}を震源とする地震がありました。最大震度は${sh}です。` +
                `当社線内の地震計の最大値は ${gal}ガルで、規制値未満です。運転規制は行いません。各列車は運転を続けてください。線路・架線などに異常を認めた場合は、直ちに停止して報告してください。`,
                { acks: [{ role: "other", who: "施設指令", text: "施設指令です。地震計の値、全箇所で規制値未満を確認しました。" }] }) });
    }

    // ============================================================== 他社線の運転見合わせ (振替輸送の受託)
    extStart(slot) {
        const o = deskWeighted("exto:" + slot, DESK_OTHERS);
        const cz = deskWeighted("extc:" + slot, DESK_EXT_CAUSES);
        const sec = deskPick("exts:" + slot, o.secs);
        const now = this.now();
        const dur = (cz.min[0] + deskH("extd:" + slot) * (cz.min[1] - cz.min[0])) * 60;
        const happened = now - 300 - Math.floor(deskH("exth:" + slot) * 4) * 60;
        const from = Math.ceil((now + 300) / 300) * 300;
        const st1 = deskPick("extst:" + slot, o.sts), st2 = o.sts.find(s => s !== st1) || st1;
        this.ext = { o: o, cz: cz.c, sec: sec, at: now, happened: happened, from: from, endAt: now + dur + 600, midAt: now + dur * 0.5, sts: [st1, st2],
                     eta: now + dur, group: "ext" + slot };
        this.stats.ext++;
        this.bc({ kind: "振替輸送", title: `振替輸送の実施 (${o.line} ${cz.c})`, level: "important", scope: "全体", group: this.ext.group,
            banner: `${o.line}で${cz.c}のため、${deskJp(from)}から ${o.jr}で振替輸送を実施します`,
            lines: this.allCall(`${o.co}から振替輸送の依頼がありました。${deskJp(happened)}ごろ、${o.line} ${sec}で発生した${cz.c}のため、${o.line}は${o.range}の上下線で運転を見合わせています。` +
                `${deskJp(from)}から、${o.jr}で振替輸送を実施します。各駅は振替乗車票による乗車の取り扱いと、ホームの混雑に注意してください。乗務員は車内放送でのご案内をお願いします。`,
                { repeat: `${o.line} 運転見合わせ。${deskJp(from)}から、${o.jr}で振替輸送を実施します。`,
                  acks: [{ role: "station", who: st1 + "駅", text: `${st1}駅、了解しました。振替乗車票の取り扱いを始めます。改札口に案内を掲出します。` },
                         { role: "station", who: st2 + "駅", text: `${st2}駅、了解。${o.line}からの乗り換えのお客様の誘導に、駅員を1名増やします。` }] }) });
    }
    extMid() {
        const x = this.ext;
        const late = deskH("extm:" + x.group) < 0.35;
        if (late) { x.eta += 900; x.endAt += 900; }
        const st = x.sts[0];
        this.bc({ kind: "振替輸送", title: `${x.o.line} 運転見合わせの続報`, level: "info", scope: "全体", group: x.group,
            lines: this.allCall(`${x.o.line}の運転見合わせの続報です。${x.o.co}によると、${late ? "現場の対応に時間を要しており、" : ""}運転再開の見込みは${deskJp5(x.eta)}ごろ${late ? "に変更となりました" : "とのことです"}。` +
                `${x.o.jr}での振替輸送は継続します。`,
                { acks: [{ role: "station", who: st + "駅", text: `${st}駅です。振替のお客様で、ホームが${deskPick("exc:" + x.group, ["かなり混み合っています", "混雑しています。階段付近に係員を立てています", "いつもより混んでいますが、整理はできています"])}。` +
                          "列車の停車時間が延びる見込みです。どうぞ。" },
                        { role: "cmd", who: "指令", text: `${st}駅、了解。停車時間の延びは指令で見ます。ホームの安全確認をお願いします。以上。` }] }) });
    }
    extEnd() {
        const x = this.ext;
        this.ext = null;
        const re = x.eta - 300;
        this.bc({ kind: "振替輸送", title: `振替輸送の終了 (${x.o.line} 運転再開)`, level: "info", scope: "全体", group: x.group,
            banner: `${x.o.line}は運転を再開しました。振替輸送は ${deskJp(this.now())}をもって終了`,
            lines: this.allCall(`${x.o.line}は、${deskJp(Math.min(re, this.now() - 300))}に運転を再開しました。${x.o.jr}での振替輸送は、${deskJp(this.now())}をもって終了します。` +
                "各駅は案内表示と放送を元に戻してください。振替乗車票をお持ちのお客様は、終了時刻までに乗車された方に限り有効です。") });
    }

    // ============================================================== 輸送障害 (JR線)
    onIncident(inc) {
        if (!inc || !inc.type) return;
        const g = this.game;
        const rec = g.records && g.records.incidents ? g.records.incidents.find(r => r.id === inc.id) : null;
        const pos = deskPos(g, inc.trackId, inc.index, inc.train ? inc.train.dir : 1);
        const line = (rec && rec.line) || pos.line || "";
        const lineShort = line.replace(/^.*\(|\)$/g, "") || line;
        const section = (rec && rec.section) || inc.place;
        const blocking = inc.suspensions && inc.suspensions.length > 0;
        const big = blocking || inc.type.radio || inc.totalSec >= 900;
        const fam = inc.type.family || inc.type.id;
        const c = { inc: inc, pos: pos, line: line, lineShort: lineShort, section: section, blocking: blocking,
                    name: inc.type.name, fam: fam, at: deskJp(inc.startedAt) };
        this.incBc[inc.id] = { c: c, said: 1, eta: inc.announcedAt, n: 1, transfer: false };
        // 事象ごとの一連の交信
        try {
            const d = this.incidentDialog(inc, c);
            if (d) { this.rl.muteInc = this.rl.muteInc || {}; this.rl.muteInc[inc.id] = true; this.start(d); }
        } catch (e) { console.error("事象の交信の組み立てに失敗しました", e); }
        if (!big) return;
        // 第1報
        const what = blocking ? `${section}の上下線で運転を見合わせています。` : `当該列車が${inc.place}に停車しています。後続列車に遅れが出ています。`;
        const radio = inc.type.radio ? "防護無線が発報されています。発報地点付近を走行中の列車は、直ちに停止してください。" : "";
        const eta = blocking ? `運転再開の見込みは、現在のところ${deskJp5(inc.announcedAt)}ごろです。` : "";
        const hold = blocking ? `${lineShort}を走行中の列車は、駅間での長時間の停車を避けるため、見合わせ区間の手前の駅で抑止します。駅に停車中の列車は、指令の指示があるまで発車を見合わせてください。` : "";
        this.bc({ kind: "輸送障害 第1報", title: `第1報 ${lineShort} ${inc.place} ${inc.type.name}`, level: blocking || inc.type.radio ? "critical" : "important",
            scope: "全体", group: inc.id, line: line,
            lines: this.allCall(`${lineShort}の輸送障害、第1報です。${c.at}ごろ、${inc.place}で${inc.type.name}が発生しました。${radio}${what}${hold}${eta}続報はあらためて連絡します。`,
                { area: blocking ? null : lineShort, repeat: blocking ? `${lineShort} ${section}、上下線 運転見合わせ。` : null }) });
        if (inc.type.radio) this.radioOn = true;
        // 振替輸送の依頼 (見合わせが長いとき)
        if (blocking && inc.totalSec >= 1500) {
            const cos = deskTransferFor(line, pos.stIdx);
            const at = this.now() + 300 + Math.floor(deskH("tr:" + inc.id) * 4) * 60;
            this.jobs.push({ at: at, fn: () => {
                if (g.incidents.active.indexOf(inc) < 0) return;
                this.incBc[inc.id].transfer = true;
                const from = Math.ceil((this.now() + 300) / 300) * 300;
                const sts = (pos.prev && pos.next) ? [pos.prev, pos.next] : [pos.next || pos.atSt || "大阪"];
                if (!cos.length) {
                    this.bc({ kind: "振替輸送", title: `${lineShort} 迂回乗車の案内 (振替輸送なし)`, level: "important", scope: "全体", group: inc.id, line: line,
                        lines: this.allCall(`${lineShort} ${section}の運転見合わせについて。この区間には振替輸送を行う他社線がありません。` +
                            `湖西線・琵琶湖線などJR線の迂回ルートでの乗車を案内してください。代行バスの手配は、見合わせが長引く場合に検討します。`) });
                    return;
                }
                this.bc({ kind: "振替輸送", title: `振替輸送の依頼 (${lineShort} ${inc.type.name})`, level: "important", scope: "全体", group: inc.id, line: line,
                    banner: `${lineShort} ${section}の運転見合わせのため、${deskJp(from)}から ${cos.join("・")}で振替輸送を実施します`,
                    lines: this.allCall(`${lineShort}の運転見合わせに伴い、${cos.join("・")}に振替輸送を依頼しました。${deskJp(from)}から振替輸送を実施します。` +
                        `各駅は振替乗車票の発行と、他社線への乗り換え経路のご案内をお願いします。見合わせ区間内の駅では、放送と案内表示で運転見合わせと振替輸送をお知らせしてください。`,
                        { repeat: `${deskJp(from)}から、${cos.join("・")}で振替輸送を実施します。`,
                          acks: [{ role: "other", who: cos[0].replace(/ \(.*\)$/, "") + " 運輸指令", text: `${cos[0].replace(/ \(.*\)$/, "")}運輸指令です。振替輸送の受託、了解しました。各駅に通知します。` },
                                 { role: "station", who: sts[0] + "駅", text: `${sts[0]}駅、了解しました。振替乗車票の発行を始めます。` }] }) });
            } });
        }
    }

    /** 輸送障害の続報 (見込みが変わった・段階が進んだ) */
    incFollow(inc) {
        const b = this.incBc[inc.id];
        if (!b || !b.c.blocking) return;
        const ratio = 1 - (inc.timer || 0) / (inc.totalSec || 1);
        const now = this.now();
        const ph = inc.type.phases && inc.phase >= 0 ? inc.type.phases[inc.phase] : null;
        const changed = inc.announcedAt && b.eta && Math.abs(inc.announcedAt - b.eta) >= 300;
        const stageDue = (b.said === 1 && ratio >= 0.35) || (b.said === 2 && ratio >= 0.75);
        if (!changed && !stageDue) return;
        if (b.lastAt && now - b.lastAt < 600) return;
        b.lastAt = now;
        if (stageDue) b.said++;
        b.n++;
        const lineShort = b.c.lineShort;
        const status = ph ? ph[2] : "現場の対応を続けています。";
        const etaText = changed ? `運転再開の見込みは、${deskJp5(b.eta)}ごろから${deskJp5(inc.announcedAt)}ごろに変更します。`
                                : `運転再開の見込みは、${deskJp5(inc.announcedAt)}ごろ${b.n > 2 ? "で変更ありません" : "です"}。`;
        b.eta = inc.announcedAt;
        const tr = b.transfer ? "他社線での振替輸送は継続しています。" : "";
        const extra = b.said >= 3 ? "再開後は見合わせ区間を徐行で運転し、抑止している列車を順に発車させます。各列車は続行運転となるため、信号の現示に注意してください。" : "";
        this.bc({ kind: "輸送障害 続報", title: `第${b.n}報 ${lineShort} ${inc.place} ${inc.type.name}${changed ? " (見込み変更)" : ""}`, level: "important",
            scope: "全体", group: inc.id, line: b.c.line,
            lines: this.allCall(`${lineShort} ${inc.place}の${inc.type.name}、第${b.n}報です。${status}${etaText}${tr}${extra}`, { area: lineShort }) });
    }

    onIncidentEnd(inc, reason) {
        const b = this.incBc[inc.id];
        this.dialogs.forEach(d => { if (d.inc === inc) { d.ended = true; this.step(d); } });
        if (!b) return;
        delete this.incBc[inc.id];
        const lineShort = b.c.lineShort;
        if (!b.c.blocking && !inc.type.radio && inc.totalSec < 900) return;
        const slow = inc.type.slow ? `${b.c.section}付近は ${recSlowSpeed(inc.type.slow.factor)}以下の徐行とします。` : "";
        this.bc({ kind: "運転再開", title: `${lineShort} 運転再開 (${inc.type.name})`, level: "important", scope: "全体", group: inc.id, line: b.c.line,
            lines: this.allCall(`${lineShort} ${inc.place}の${inc.type.name}について。${deskJp(this.now())}、${/上限/.test(reason || "") ? "設備を応急復旧し、" : "現場の安全を確認し、"}運転を再開しました。` +
                `${slow}ダイヤが乱れています。各列車は続行運転に注意し、駅での乗降の確認を確実に行ってください。遅れの大きい列車は、指令から順次運転整理を連絡します。`,
                { area: b.c.blocking ? null : lineShort }) });
        if (b.transfer) {
            const at = this.now() + 900 + Math.floor(deskH("tre:" + inc.id) * 15) * 60;
            this.jobs.push({ at: at, fn: () => this.bc({ kind: "振替輸送", title: `振替輸送の終了 (${lineShort})`, level: "info", scope: "全体", group: inc.id, line: b.c.line,
                lines: this.allCall(`${lineShort}の運転再開に伴い、他社線での振替輸送は ${deskJp(this.now())}をもって終了します。各駅は振替乗車票の発行を終了し、案内を元に戻してください。`,
                    { acks: [{ role: "other", who: "他社線 運輸指令", text: "振替輸送の終了、了解しました。" }] }) }) });
        }
    }

    radioCleared() {
        this.bc({ kind: "防護無線 解除", title: "防護無線の発報停止", level: "info", scope: "全体",
            lines: this.allCall("防護無線の発報は停止しました。発報により停止した列車は、指令の指示を確認のうえ、信号の現示に従って運転を再開してください。" +
                "支障箇所の付近では、前方を注視して運転してください。") });
    }

    onBanner(msg) {
        if (!msg || /【全体連絡】/.test(msg)) return;
        let m;
        if (/【地震】緊急地震速報/.test(msg)) {
            this.quakeOn = true;
            this.bc({ kind: "地震 (緊急地震速報)", title: "緊急地震速報 — 全列車停止", level: "critical", scope: "全体",
                lines: this.allCall("緊急地震速報を受信しました。全列車、直ちに停止してください。全列車、直ちに停止。停止後はパンタグラフを上げたまま、指令の指示を待ってください。" +
                    "駅はホームのお客様の安全確保をお願いします。", { repeat: "全列車、直ちに停止。" }) });
            return;
        }
        if ((m = msg.match(/【線路閉鎖 承認】第(\d+)号 ([^。]+)。(\S+?)の(.+?)を承認/))) {
            const no = m[1], label = m[2], who = m[3], kind = m[4];
            if (!this.plan.nwDone) {
                this.plan.nwDone = true;
                this.bc({ kind: "夜間作業", title: "夜間作業の開始 (線路閉鎖の承認を開始)", level: "info", scope: "全体",
                    lines: this.allCall("これより夜間作業の線路閉鎖を順次承認します。線路閉鎖区間に入る列車はありません。工事用列車・確認車は、作業責任者と打ち合わせのうえ運転してください。") });
            }
            this.bc({ kind: "線路閉鎖 承認", title: `第${no}号 ${label} 線路閉鎖の承認`, level: "info", scope: "作業",
                lines: [{ role: "other", who: who, text: `指令、こちら${who}の作業責任者です。第${no}号、${label}の${kind}について、線路閉鎖の着手を申し込みます。どうぞ。` },
                        { role: "cmd", who: "指令", text: `${who}、${RADIO_CENTER}です。第${no}号、${label}、最終列車の通過を確認しました。線路閉鎖を承認します。承認時刻 ${deskJp(this.now())}。どうぞ。` },
                        { role: "other", who: who, text: `第${no}号、${label}、線路閉鎖承認、承認時刻 ${deskJp(this.now())}、了解しました。これより着手します。` },
                        { role: "cmd", who: "指令", text: "復唱よし。作業の安全に注意してください。以上。" }] });
            return;
        }
        if ((m = msg.match(/【線路閉鎖 解除】第(\d+)号 (.+?) の(.+?)が終わり.*\((\S+) 作業終了/))) {
            const no = m[1], label = m[2], kind = m[3], who = m[4];
            this.bc({ kind: "線路閉鎖 解除", title: `第${no}号 ${label} 線路閉鎖の解除`, level: "info", scope: "作業",
                lines: [{ role: "other", who: who, text: `指令、こちら${who}です。第${no}号、${label}の${kind}、終了しました。作業員・機械の線路外への退避よし、建築限界の支障なし。線路閉鎖の解除を申し込みます。どうぞ。` },
                        { role: "cmd", who: "指令", text: `第${no}号、退避よし、支障なしですね。線路閉鎖を解除します。解除時刻 ${deskJp(this.now())}。お疲れさまでした。以上。` }] });
            return;
        }
        if ((m = msg.match(/【臨時輸送】(.+?) \((.+?)\) … 開演 (\S+)・終演 (\S+)。/))) {
            const name = m[1], at = m[2];
            this.bc({ kind: "多客の周知", title: `${name} — ${at}駅 多客の周知`, level: "info", scope: "全体",
                lines: this.allCall(`本日は${name}の開催のため、${at}駅とその周辺の駅で多客が見込まれます。開演 ${m[3]}、終演 ${m[4]}の予定です。` +
                    `${at}駅に停車する列車は、乗降に時間を要する見込みです。車掌は戸閉め時のホームの安全確認を確実に。駅は分散乗車の放送と、ホームの整理をお願いします。臨時列車の運転・増結は運転指令ログで確認してください。`,
                    { acks: [{ role: "station", who: at + "駅", text: `${at}駅、了解しました。臨時改札を開け、ホームに警備員を配置します。` }] }) });
        }
    }
    quakeCleared() {
        this.bc({ kind: "地震 (運転再開)", title: "地震後の点検終了・運転再開", level: "important", scope: "全体",
            lines: this.allCall("地震による運転見合わせについて。各線区の線路・設備の点検の結果、異常は認められませんでした。運転を再開します。" +
                "当面は 45km/h以下で注意して運転し、線路の異常を認めた場合は直ちに報告してください。",
                { acks: [{ role: "other", who: "施設指令", text: "施設指令です。地震計の値は規制値未満、点検終了を確認しています。" }] }) });
    }

    // ============================================================== 日常のやりとり
    minor(now) {
        const h = (now / 3600) % 24;
        if (now < this.nextMinor) return;
        const slot = Math.floor(now / 60);
        this.nextMinor = now + DESK_MINOR_GAP[0] + deskH("mg:" + slot) * (DESK_MINOR_GAP[1] - DESK_MINOR_GAP[0]);
        if (h > 0.6 && h < 5.4) return;
        const g = this.game;
        const pool = g.trains.filter(t => t.trainNo && trainCarriesPassengers(t) && (t.state === "running" || t.state === "stopped") &&
            t.currBlockIndex >= 0 && !t.minorTrouble && !/^Frt_/.test(t.trackId || ""));
        if (!pool.length) return;
        pool.sort((a, b) => (a.id > b.id ? 1 : -1));
        const t = pool[Math.floor(deskH("mt:" + slot) * pool.length) % pool.length];
        const seed = "m:" + t.trainNo + ":" + slot;
        const c = deskTrainCtx(g, t, seed);
        const list = DESK_MINOR.filter(s => !s.when || s.when(c, this));
        const sc = deskWeighted(seed + ":k", list);
        if (!sc) return;
        const built = sc.make(c, (k, l) => deskPick(seed + ":" + k, l), this);
        if (!built) return;
        this.stats.minor++;
        this.start({ t: t, kind: sc.kind, title: built.title || sc.kind, level: built.level || "info", src: "現場 (列車無線)",
                     steps: built.steps, dur: 3600 });
    }

    // ============================================================== 事象ごとの一連の交信
    incidentDialog(inc, c) {
        const g = this.game, t = inc.train;
        const seed = "inc:" + inc.id + ":" + (inc.trainNo || inc.place);
        const P = (k, l) => deskPick(seed + ":" + k, l);
        const tc = t ? deskTrainCtx(g, t, seed) : null;
        const id = inc.type.id, fam = c.fam;
        const wx = this.wxNow();
        // 隣の線の列車 (対向) と、後ろから来る列車 (後続)
        const tracks = (typeof parallelTracks === "function") ? parallelTracks(inc.trackId) : [inc.trackId];
        const f0 = t || this.finderOf(inc);
        const near = (pred) => g.trains.filter(x => x !== f0 && x.trainNo && x.state !== "finished" && x.state !== "in_depot" &&
            tracks.indexOf(x.trackId) >= 0 && Math.abs(x.currBlockIndex - inc.index) <= UNITS_PER_STATION * 3 && pred(x))
            .sort((a, b) => Math.abs(a.currBlockIndex - inc.index) - Math.abs(b.currBlockIndex - inc.index))[0] || null;
        const opp = near(x => !t || x.trackId !== t.trackId);
        const follower = () => g.trains.filter(x => x !== f0 && x.trainNo && x.state !== "finished" && x.state !== "in_depot" &&
            tracks.indexOf(x.trackId) >= 0 && (inc.index - x.currBlockIndex) * x.dir > 0 && (inc.index - x.currBlockIndex) * x.dir <= UNITS_PER_STATION * 6)
            .sort((a, b) => (inc.index - a.currBlockIndex) * a.dir - (inc.index - b.currBlockIndex) * b.dir)[0] || null;
        const slowTxt = inc.type.slow ? recSlowSpeed(inc.type.slow.factor) : "45km/h";
        const sec = c.section;
        const stName = c.pos.atSt || c.pos.next || c.pos.prev || "最寄り";
        const builders = DESK_INC;
        const b = builders[id] || builders[fam] || builders.generic;
        const ctx = { inc: inc, c: c, t: t, tc: tc, P: P, opp: opp, follower: follower, slowTxt: slowTxt, sec: sec, stName: stName, wx: wx, desk: this, g: g };
        const steps = b(ctx);
        if (!steps || !steps.length) return null;
        // 共通の締め: 後続列車の徐行の手配
        const f = follower;
        if (inc.type.slow) {
            steps.push({ end: true, to: f, toKind: "徐行の手配", toTitle: `${sec} 徐行`, role: "cmd", who: "指令",
                text: () => { const x = f(); return x ? `${x.trainNo} (${radioReadNo(x.trainNo)}) 運転士、こちら${RADIO_CENTER}。${sec}に臨時の徐行区間を設けます。${slowTxt}以下で運転してください。徐行の解除は追って連絡します。どうぞ。` : ""; } });
            steps.push({ end: true, to: f, role: "crew", who: () => { const x = f(); return x ? radioCrewName(x) : ""; },
                text: () => { const x = f(); return x ? `${x.trainNo} 運転士、${sec}、${slowTxt}以下で徐行、了解しました。` : ""; } });
            steps.push({ end: true, to: f, role: "cmd", who: "指令", text: "復唱よし。以上。" });
        }
        return { t: f0, inc: inc, kind: "輸送障害", title: `${inc.type.name} ${inc.place}`,
                 level: "critical", src: "現場 (列車無線)", steps: steps, group: inc.id, line: c.line };
    }
    finderOf(inc) {
        const g = this.game;
        const rec = g.records && g.records.incidents ? g.records.incidents.find(r => r.id === inc.id) : null;
        if (rec && rec.finder) return g.trains.find(x => x.trainNo === rec.finder.trainNo && x.state !== "finished") || null;
        return null;
    }
}

/* ------------------------------------------------------------------ 事象ごとの台本
   ctx = { inc, c (場所など), t (当該列車), tc (当該列車の様子), P (言い回しの選び分け), opp (対向列車),
           follower() (後続列車), slowTxt, sec (区間), stName (最寄り駅), wx (天気), g }
   1行 = { s 秒 | r 進み具合 | end, role, who, text, to (別の列車), must (先に復旧しても出す) } */
function deskCmdTo(x, body) { return `${x.trainNo} (${radioReadNo(x.trainNo)}) 運転士、こちら${RADIO_CENTER}。${body} どうぞ。`; }
function deskOppSteps(ctx, s, why) {
    const x = ctx.opp;
    if (!x) return [];
    const p = deskPos(ctx.g, x.trackId, x.currBlockIndex, x.dir);
    return [
        { s: s, to: x, toKind: "抑止", toTitle: "併発事故防止の停止", role: "cmd", who: "指令", text: deskCmdTo(x, `${ctx.inc.place}で${why}。併発事故防止のため、その場で停止してください。`) },
        { s: s + 8, to: x, role: "crew", who: radioCrewName(x), text: ctx.P("oppA", [
            `${x.trainNo} 運転士、その場で停止、了解。現在、${p.short}で停止しました。`,
            `えー、${x.trainNo} 運転士です。停止、了解しました。${p.short}、${p.side}で停車中です。`,
            `${x.trainNo} 運転士、停止します。…停止しました。位置は${p.short}です。`]) },
        { s: s + 15, to: x, role: "cmd", who: "指令", text: `${p.short}で停止、了解。指示があるまで待機。車内へのご案内をお願いします。以上。` }
    ];
}
function deskEndSteps(ctx, body, rb) {
    const tc = ctx.tc;
    if (!tc) return [];
    return [
        { end: true, role: "cmd", who: "指令", text: () => `${tc.no} 運転士、こちら${RADIO_CENTER}。${body} どうぞ。` },
        { end: true, role: "crew", who: tc.crew, text: () => `${tc.crew}、${rb}、了解しました。` },
        { end: true, role: "cmd", who: "指令", text: ctx.P("endC", ["復唱よし。以上、大阪総合指令所。", "復唱よし。お疲れさまです。以上。", "復唱よし。遅れていますが、焦らずに。以上。"]) }
    ];
}
function deskCondStatus(ctx, s, r) {
    const tc = ctx.tc;
    if (!tc || !tc.pax) return [];
    const crowd = tc.rush ? ctx.P("cr1", ["車内はかなり混雑しています", "車内は満員に近い状態です", "立ち客が多く、車内は混み合っています"])
                          : (tc.night ? ctx.P("cr2", ["車内は空いていますが、酒に酔ったお客様が数名おられます", "車内は比較的空いています"])
                                      : ctx.P("cr3", ["車内は座席がほぼ埋まる程度です", "車内は比較的空いています", "車内は立ち客が少しおられる程度です"]));
    return [
        { s: s, r: r, role: "conductor", who: tc.cond, text: `指令、こちら ${tc.cond}です。車内のお客様にけがはありません。${crowd}。停車の理由は車内放送でご案内しました。どうぞ。` },
        { role: "cmd", who: "指令", text: ctx.P("cq", [`${tc.cond}、了解。乗車されているお客様は、およそ何名ですか。どうぞ。`,
                                                         `${tc.cond}、けが人なし、了解。乗車人員はおおよそで結構です、何名ほどですか。どうぞ。`]) },
        { role: "conductor", who: tc.cond, text: `えー、${tc.cars}両で、${tc.riders}名ほどです。${tc.rush || tc.riders > 600 ? "体調の悪いお客様が出たら、すぐ連絡します。" : ""}` },
        { role: "cmd", who: "指令", text: `${tc.riders}名ですね、了解。長くなる見込みです。空調と照明を保ち、5分おきに状況の放送をお願いします。以上。` }
    ];
}

const DESK_INC = {
    // ---------------------------------------------------------- 人身事故
    jinshin(ctx) {
        const { tc, P, c, inc } = ctx;
        if (!tc) return DESK_INC.generic(ctx);
        const home = /home/.test(inc.type.id) || !!c.pos.atSt;
        const sev = deskH("sev:" + inc.id);
        const injured = sev < 0.35 ? P("inj1", ["接触した方は線路脇に倒れておられますが、呼びかけに応答があります", "接触した方は線路の外側におられ、意識はある模様です"])
                      : (sev < 0.75 ? P("inj2", ["接触した方は先頭車の下に入っている模様で、こちらからは状態が確認できません", "接触した方は2両目付近の床下におられる模様です。呼びかけに応答はありません"])
                                    : P("inj3", ["接触した方は線路内に倒れておられ、意識がありません", "接触した方は先頭車の前方、線路の中におられ、呼びかけに応答がありません"]));
        const steps = [
            { s: 0, must: true, role: "crew", who: tc.crew, text: P("f1", [
                `指令、指令、こちら ${tc.no} 運転士です。至急、至急。${home ? (c.pos.atSt || ctx.stName) + "駅に進入中、ホームから転落した人と" : c.pos.short + "で、線路内の人と"}接触した模様、非常停止しました。どうぞ。`,
                `至急、至急、${tc.no} 運転士です。${c.pos.short}で人身事故です。人と接触しました。非常ブレーキで停車しています。どうぞ。`,
                `指令、${tc.no} 運転士です。えー、${home ? "ホームの端から人が" : "前方に人影が見えて、"}…接触しました。非常停止しています。至急お願いします。どうぞ。`]) },
            { s: 4, role: "cmd", who: "指令", text: P("f2", [
                `${tc.no} 運転士、こちら${RADIO_CENTER}。人と接触、了解。落ち着いてください。停止位置をもう一度お願いします。どうぞ。`,
                `${tc.no} 運転士、${RADIO_CENTER}です。人身事故、了解。まず位置を確認します。どの駅の、どちら寄りですか。どうぞ。`]) },
            { s: 14, role: "crew", who: tc.crew, text: `えー、${c.pos.text}、${c.pos.side || "本線"}です。防護無線は発報しました。どうぞ。` },
            { s: 22, role: "cmd", who: "指令", text: `${c.pos.short}、${c.pos.side || "本線"}、防護無線発報済みですね。了解。併発事故の防止のため、隣接線の列車を止めます。降車する前に、隣の線の列車の停止を必ず確認してください。お客様の負傷の有無を車掌と確認してください。どうぞ。` },
            { s: 30, role: "crew", who: tc.crew, text: `${tc.no} 運転士、隣接線の停止を確認してから降車、負傷の確認、了解しました。` }
        ].concat(deskOppSteps(ctx, 36, "人身事故が発生"))
         .concat(deskCondStatus(ctx, 60))
         .concat([
            { s: 150, r: 0.07, role: "crew", who: tc.crew, text: `指令、${tc.no} 運転士です。降車して確認しました。${injured}。どうぞ。` },
            { role: "cmd", who: "指令", text: sev < 0.35 ? "了解。救急車と警察は手配済みです。到着まで、むやみに動かさないように。二次災害に十分注意してください。どうぞ。"
                                                          : P("q3", ["…了解。救急・消防・警察は手配済みです。車両の下には絶対に入らないでください。レスキューの到着を待ちます。どうぞ。",
                                                                     "車両の下、ですね。了解しました。消防のレスキューを要請しています。車両は動かしません。ブレーキをかけたまま待機してください。どうぞ。"]) },
            { role: "crew", who: tc.crew, text: P("a3", ["了解しました。ブレーキ扱いのまま、車両の前で待機します。", "了解。車両は動かしません。"]) },
            { r: 0.18, role: "station", who: ctx.stName + "駅長", text: P("pol", [
                `指令、こちら${ctx.stName}駅長です。警察官2名と救急隊が到着し、現場へ向かいました。ホームは駅員3名で整理しています。どうぞ。`,
                `${ctx.stName}駅です。えー、消防のレスキュー隊と警察が到着しました。駅員1名を現場の誘導に付けています。どうぞ。`]) },
            { role: "cmd", who: "指令", text: `${ctx.stName}駅、了解。現場への立ち入りは、上下線の抑止を確認してからにしてください。抑止は継続中です。以上。` },
            { r: 0.32, role: "cmd", who: "指令", text: `${tc.no} 運転士、${RADIO_CENTER}です。救護の状況はどうですか。どうぞ。` },
            { role: "crew", who: tc.crew, text: sev < 0.75 ? "救急隊により救護され、先ほど搬送されました。現在、警察による現場検証中です。どうぞ。"
                                                             : "えー、レスキュー隊による救出が終わり、搬送されました。現在、警察が現場検証をしています。どうぞ。" },
            { role: "cmd", who: "指令", text: "搬送済み、検証中ですね。了解。検証が終わりしだい、床下の点検をお願いします。どうぞ。" },
            { role: "crew", who: tc.crew, text: "了解しました。" },
            { r: 0.5, role: "conductor", who: tc.cond, text: tc.pax ? P("c5", [`指令、${tc.cond}です。車内のお客様から、降ろしてほしいとの申し出が数件あります。どうぞ。`,
                                                                              `${tc.cond}です。車内で気分が悪いと申し出たお客様が1名おられます。座席を空けていただき、様子を見ています。どうぞ。`]) : "" },
            { role: "cmd", who: "指令", text: tc.pax ? "了解。線路への降車はできません。もうしばらくお待ちいただくよう、放送をお願いします。体調の悪い方がいれば、すぐ連絡を。以上。" : "" },
            { r: 0.6, role: "crew", who: tc.crew, text: `指令、${tc.no} 運転士です。警察の現場検証、終わりました。床下点検に入ります。どうぞ。` },
            { role: "cmd", who: "指令", text: "了解。線路内に入るので、隣の線の抑止は継続しています。足元に注意して。どうぞ。" },
            { r: 0.74, role: "crew", who: tc.crew, text: P("chk", [
                "点検、終わりました。前頭部のスカートに接触痕がありますが、ブレーキ管・床下機器に損傷はありません。走行に支障なし。どうぞ。",
                "床下点検、異常なしです。排障器に擦過痕あり、変形はありません。自力で走行できます。どうぞ。"]) },
            { role: "cmd", who: "指令", text: inc.type.after === "deadhead" && tc.pax
                ? `床下点検、走行に支障なし、了解。${tc.no} は運転再開後、次の${tc.next || "停車"}駅でお客様を降ろし、回送扱いとします。車両所で詳しく点検します。どうぞ。`
                : (inc.type.after === "deadhead" ? `床下点検、走行に支障なし、了解。${tc.no} は運転再開後、そのまま車両所へ入区して詳しく点検します。どうぞ。`
                                                 : "床下点検、走行に支障なし、了解。運転再開の指示まで、そのまま待機してください。どうぞ。") },
            { role: "crew", who: tc.crew, text: inc.type.after === "deadhead" ? (tc.pax ? `${tc.next || "次の停車"}駅でお客様を降ろし、以降回送、了解しました。` : "運転再開後、入区して点検、了解しました。") : "待機、了解。" },
            { r: 0.88, role: "station", who: ctx.stName + "駅長", text: `${ctx.stName}駅長です。警察から現場の引き渡しを受けました。線路内に支障物はありません。どうぞ。` },
            { role: "cmd", who: "指令", text: "現場の引き渡し、支障物なし、了解。まもなく運転を再開します。以上。" }
        ]).concat(deskEndSteps(ctx, `現場の安全を確認しました。運転を再開します。${ctx.sec}は ${ctx.slowTxt}以下で徐行、その先は信号の現示に従って運転してください。`,
                               `運転再開、${ctx.sec} ${ctx.slowTxt}以下で徐行、以降信号の現示に従い運転`))
         .concat(tc.pax ? [{ end: true, role: "cmd", who: "指令", text: () => `${tc.cond}、運転再開です。お客様へ、遅れのお詫びと、乗り換えのご案内をお願いします。以上。` },
                           { end: true, role: "conductor", who: tc.cond, text: `${tc.cond}、了解しました。` }] : []);
        return steps;
    },
    jinshin_home(ctx) { return DESK_INC.jinshin(ctx); },

    // ---------------------------------------------------------- 車両故障
    syaryo(ctx) {
        const { tc, P, inc } = ctx;
        if (!tc) return DESK_INC.generic(ctx);
        const sym = {
            syaryo: ["モニタ装置に「主回路 故障」の表示が出て、力行できなくなりました", "主回路故障", "故障した号車の主回路を開放 (カット) して、残りの車両で力行できるか試してください", "主回路開放"],
            brake: ["ブレーキの不緩解の表示が出ています。ブレーキが緩みません", "ブレーキ不緩解", "当該号車のブレーキを締切り扱いにしてください。締切りのあとは 45km/h 以下で運転", "ブレーキ締切り"],
            ibuon: [`${tc.car}両目付近の床下から、ガタンという異音がしました`, "床下異音", "降車して、異音のした号車の床下を目視で点検してください", "床下点検"],
            daisha: ["空気ばねの異常の表示が出て、車体が傾いている感じがします", "空気ばね異常", "当該号車の空気ばねの空気を抜いて、パンクの状態で走行してください。速度は 45km/h 以下", "空気ばねパンク扱い"],
            pantograph: ["屋根の上で異音がして、パンタグラフの表示が下降になりました", "パンタグラフの異常", "当該のパンタグラフを下げたまま、他のパンタグラフで走行できるか確認してください", "パンタ下げ"]
        }[inc.type.id] || ["モニタ装置に故障の表示が出ました", "車両故障", "マニュアルの手順で故障箇所を開放してください", "故障箇所の開放"];
        const recover = deskH("rcv:" + inc.id) < 0.6;
        return [
            { s: 0, must: true, role: "crew", who: tc.crew, text: P("f", [
                `指令、こちら ${tc.no} 運転士です。${tc.pos.short}を走行中、${sym[0]}。${tc.pos.atSt ? "駅に停車しています" : "停車しました"}。どうぞ。`,
                `指令、${tc.no} 運転士です。えー、${sym[0]}。現在、${tc.pos.short}で停止中です。どうぞ。`]) },
            { s: 5, role: "cmd", who: "指令", text: P("q", [`${tc.no} 運転士、${RADIO_CENTER}です。${sym[1]}ですね。位置は${tc.pos.short}、${tc.pos.side || "本線"}で間違いないですか。どうぞ。`,
                                                         `${tc.no} 運転士、すみません、もう一度お願いします。どの表示が出ていますか。どうぞ。`]) },
            { s: 15, role: "crew", who: tc.crew, text: `はい、${sym[1]}です。${tc.pos.short}、${tc.pos.side || "本線"}です。${tc.pax ? "お客様は" + tc.riders + "名ほど乗車しています。" : ""}どうぞ。` },
            { s: 22, role: "cmd", who: "指令", text: "了解。まず、故障表示のリセット扱いをお願いします。手順は応急処置の手引きのとおりです。どうぞ。" },
            { s: 28, role: "crew", who: tc.crew, text: "リセット扱い、了解。" },
            { s: 100, role: "crew", who: tc.crew, text: P("rs", ["指令、" + tc.no + " 運転士です。リセット扱いしましたが、復帰しません。どうぞ。",
                                                                "リセットしました。一度は復帰しましたが、すぐに同じ表示が出ます。どうぞ。"]) },
            { s: 108, role: "cmd", who: "指令", text: "了解。車両所の検修係と相談します。そのまま待機してください。どうぞ。" },
            { s: 112, role: "crew", who: tc.crew, text: "待機、了解。" }
        ].concat(tc.pax ? [
            { s: 125, role: "cmd", who: "指令", text: `${tc.cond}、こちら${RADIO_CENTER}。車両の故障で、しばらく停車します。車内放送と、体調の悪いお客様がいないかの巡回をお願いします。どうぞ。` },
            { s: 132, role: "conductor", who: tc.cond, text: `${tc.cond}、了解しました。${tc.rush ? "車内が混雑していますので、" : ""}前から巡回します。` }
        ] : []).concat([
            { r: 0.3, role: "cmd", who: "指令", text: `${tc.no} 運転士、車両所からの指示です。${sym[2]}。どうぞ。` },
            { role: "crew", who: tc.crew, text: `${sym[3]}、了解しました。扱います。` },
            { r: 0.45, role: "crew", who: tc.crew, text: recover ? `指令、${tc.no} 運転士です。${sym[3]}、完了しました。走行できます。どうぞ。`
                                                                 : `指令、${tc.no} 運転士です。${sym[3]}をしましたが、えー、まだ表示が消えません。自力での走行は難しいと思います。どうぞ。` },
            { role: "cmd", who: "指令", text: recover
                ? (inc.type.after === "deadhead" && tc.pax ? `了解。${tc.no} は次の${tc.next || "停車"}駅まで慎重に運転し、${tc.next || "次の停車"}駅で運転を打ち切ります。お客様を降ろしたのち、回送で入区してください。どうぞ。`
                                                 : `了解。${tc.no} は速度を控えて運転を続け、終着後に入区して点検とします。どうぞ。`)
                : "了解。救援の手配を検討します。救援列車の連結になる場合は、また連絡します。そのまま待機してください。どうぞ。" },
            { role: "crew", who: tc.crew, text: recover ? (inc.type.after === "deadhead" && tc.pax ? `${tc.next || "次の停車"}駅で打ち切り、お客様を降ろして回送、了解しました。` : "速度を控えて運転継続、終着後入区、了解しました。") : "待機、了解。" },
            { r: 0.7, role: "crew", who: tc.crew, text: recover ? "指令、" + tc.no + " 運転士です。再度、各部を確認しました。異常ありません。発車の指示をお願いします。どうぞ。"
                                                                 : `指令、${tc.no} 運転士です。もう一度リセットしたところ、${sym[1]}の表示が消えました。走行できそうです。どうぞ。` },
            { role: "cmd", who: "指令", text: "了解。前方の列車の位置を確認しますので、少し待ってください。" }
        ]).concat(deskEndSteps(ctx, "前方の支障なし。発車してください。速度を控え、異常を感じたらすぐに停車して連絡してください。",
                               "発車、速度を控えて運転、異常時は直ちに停車して連絡"));
    },

    // ---------------------------------------------------------- 急病人・車内トラブル・不審物
    kyubyonin(ctx) {
        const { tc, P, inc } = ctx;
        if (!tc) return DESK_INC.generic(ctx);
        const st = tc.st || tc.next;
        const id = inc.type.id;
        if (id === "shanai_trouble") return [
            { s: 0, must: true, role: "conductor", who: tc.cond, text: P("f", [
                `指令、こちら ${tc.cond}です。${tc.car}両目で、お客様どうしの口論があり、つかみ合いになっていると、非常通報で申告がありました。どうぞ。`,
                `指令、${tc.cond}です。えー、${tc.car}両目で${tc.night ? "酒に酔った" : ""}お客様が大声を出しており、ほかのお客様から通報がありました。どうぞ。`]) },
            { s: 6, role: "cmd", who: "指令", text: `${tc.cond}、${RADIO_CENTER}です。${tc.car}両目でお客様のトラブルですね。けが人はいますか。どうぞ。` },
            { s: 40, role: "conductor", who: tc.cond, text: P("a", ["現場に着きました。けが人はいません。当事者を引き離して、デッキでお話を伺っています。どうぞ。",
                                                                    "えー、けが人はいない模様です。ただ、片方のお客様がまだ興奮されています。どうぞ。"]) },
            { s: 48, role: "cmd", who: "指令", text: `了解。${st}駅に警察官の手配をします。${st}駅で当事者のお客様に降りていただき、警察官に引き継いでください。どうぞ。` },
            { s: 54, role: "conductor", who: tc.cond, text: `${st}駅で警察官に引き継ぎ、了解しました。` },
            { s: 60, role: "cmd", who: "指令", text: `${st}駅、こちら${RADIO_CENTER}。${tc.no} の${tc.car}両目でお客様どうしのトラブル。警察に連絡済みです。到着後、引き継ぎの対応をお願いします。` },
            { s: 66, role: "station", who: st + "駅", text: `${st}駅、了解しました。駅員2名で${tc.car}両目の停車位置に向かいます。` },
            { r: 0.5, role: "station", who: st + "駅", text: `${st}駅です。警察官が到着し、当事者のお客様2名を引き継ぎました。${tc.no} は発車できます。どうぞ。` },
            { role: "cmd", who: "指令", text: "了解。ご苦労さまでした。以上。" }
        ].concat(deskEndSteps(ctx, `お客様の引き継ぎが終わりました。${st}駅を発車してください。`, `${st}駅 発車`));
        if (id === "fushinbutsu") return [
            { s: 0, must: true, role: "conductor", who: tc.cond, text: `指令、こちら ${tc.cond}です。${tc.car}両目の網棚に、持ち主の分からない紙袋があると、お客様から申告がありました。どうぞ。` },
            { s: 6, role: "cmd", who: "指令", text: `${tc.cond}、了解。中は確認しないでください。周りのお客様には、ほかの車両に移っていただくよう案内してください。どうぞ。` },
            { s: 12, role: "conductor", who: tc.cond, text: "中は確認しない、お客様の移動を案内、了解しました。" },
            { s: 20, role: "cmd", who: "指令", text: `${st}駅、こちら${RADIO_CENTER}。${tc.no} の${tc.car}両目に不審な荷物。警察を手配します。到着したら荷物の確認に立ち会ってください。` },
            { s: 26, role: "station", who: st + "駅", text: `${st}駅、了解。ホームの${tc.car}両目付近から、お客様を離します。` },
            { r: 0.55, role: "station", who: st + "駅", text: P("res", [`${st}駅です。警察官が確認しました。中身は衣類と弁当箱で、お忘れ物と判明しました。駅で保管します。どうぞ。`,
                                                                       `${st}駅です。警察による確認の結果、危険物ではありませんでした。遺失物として扱います。どうぞ。`]) },
            { role: "cmd", who: "指令", text: "危険物ではない、了解。ご協力ありがとうございました。以上。" }
        ].concat(deskEndSteps(ctx, `荷物の確認が終わりました。${st}駅を発車してください。`, `${st}駅 発車`));
        // 急病人
        const sev = deskH("kb:" + inc.id);
        const pt = sev < 0.5 ? P("p1", ["お客様が座り込んでおられます。意識はありますが、気分が悪いとのことです", "お客様が倒れられました。意識はあり、会話もできます"])
                             : P("p2", ["お客様が倒れられ、呼びかけへの反応が弱い状態です", "お客様が床に倒れておられ、呼吸が荒い状態です"]);
        return [
            { s: 0, must: true, role: "conductor", who: tc.cond, text: P("f", [`指令、こちら ${tc.cond}です。${tc.car}両目で急病人です。${pt}。どうぞ。`,
                                                                              `指令、${tc.cond}です。えー、${tc.car}両目の非常通報で、${pt}。どうぞ。`]) },
            { s: 5, role: "cmd", who: "指令", text: `${tc.cond}、${RADIO_CENTER}です。${tc.car}両目、急病人ですね。現在の位置はどこですか。どうぞ。` },
            { s: 12, role: "conductor", who: tc.cond, text: `${tc.where}です。次は${st}に停車します。どうぞ。` },
            { s: 18, role: "cmd", who: "指令", text: `了解。${st}駅で救護します。救急車と駅員を手配します。${sev >= 0.5 ? "車内にAEDがあれば準備を。" : ""}周りのお客様にもご協力をお願いしてください。どうぞ。` },
            { s: 24, role: "conductor", who: tc.cond, text: `${st}駅で救護、了解しました。${sev >= 0.5 ? "車内放送で、お医者様や看護師の方がおられないか呼びかけます。" : ""}` },
            { s: 30, role: "cmd", who: "指令", text: `${st}駅、こちら${RADIO_CENTER}。${tc.no} の${tc.car}両目に急病人。到着後の救護をお願いします。救急車は手配済みです。` },
            { s: 36, role: "station", who: st + "駅", text: P("sa", [`${st}駅、了解しました。担架とAEDを持って、${tc.car}両目の停車位置で待機します。`,
                                                                    `${st}駅、${tc.car}両目ですね。了解。車いすと担架を用意します。`]) }
        ].concat(sev >= 0.5 ? [{ s: 70, role: "conductor", who: tc.cond, text: P("doc", ["車内に看護師のお客様がおられ、付き添っていただいています。呼吸は落ち着いてきました。どうぞ。",
                                                                                         "お医者様はおられませんでしたが、周りのお客様が横にするのを手伝ってくださいました。どうぞ。"]) },
                               { s: 76, role: "cmd", who: "指令", text: "了解。そのまま様子を見てください。以上。" }] : [])
         .concat([
            { r: 0.3, role: "conductor", who: tc.cond, text: `指令、${tc.cond}です。${st}駅で、駅員にお客様を引き継ぎました。救急隊の到着待ちです。どうぞ。` },
            { role: "cmd", who: "指令", text: "引き継ぎ、了解。救急隊が車内に入る場合に備えて、ドアは開けたままで待機してください。どうぞ。" },
            { r: 0.7, role: "station", who: st + "駅", text: `${st}駅です。救急隊が到着し、お客様を搬送しました。${tc.no} は発車できます。どうぞ。` },
            { role: "cmd", who: "指令", text: "搬送済み、了解。ご協力ありがとうございました。以上。" }
        ]).concat(deskEndSteps(ctx, `急病人の救護が終わりました。${st}駅を発車してください。`, `${st}駅 発車`));
    },

    // ---------------------------------------------------------- 動物との衝突
    doubutsu(ctx) {
        const { tc, P, inc, c } = ctx;
        if (!tc) return DESK_INC.generic(ctx);
        const rural = /湖西|北陸|福知山|嵯峨野/.test(c.line) || (c.pos.stIdx !== undefined && STATION_MAP["草津"] !== undefined && c.pos.stIdx > STATION_MAP["草津"]) ||
                      (c.pos.stIdx !== undefined && STATION_MAP["姫路"] !== undefined && c.pos.stIdx < STATION_MAP["姫路"]);
        const animal = rural ? P("an1", ["シカ", "シカ", "イノシシ"]) : P("an2", ["イヌくらいの大きさの動物", "タヌキと思われる動物", "小動物"]);
        return [
            { s: 0, must: true, role: "crew", who: tc.crew, text: P("f", [`指令、こちら ${tc.no} 運転士です。${tc.pos.short}で${animal}と衝突しました。非常停止しています。どうぞ。`,
                                                                          `指令、${tc.no} 運転士です。えー、${tc.pos.short}で線路に飛び出してきた${animal}とぶつかりました。停車しています。どうぞ。`]) },
            { s: 6, role: "cmd", who: "指令", text: `${tc.no} 運転士、${RADIO_CENTER}です。${animal}と衝突ですね。けがをしたお客様はいませんか。車両の状態も確認してください。どうぞ。` },
            { s: 14, role: "crew", who: tc.crew, text: `車内は${tc.pax ? "車掌が確認中です" : "回送のためお客様なし"}。これから降車して床下を点検します。隣の線の列車の状況を確認したいです。どうぞ。` },
            { s: 22, role: "cmd", who: "指令", text: ctx.opp ? `隣の線は${ctx.opp.trainNo}を止めました。降車して点検してください。どうぞ。` : "隣の線に接近する列車はありません。降車して点検してください。どうぞ。" },
            { s: 26, role: "crew", who: tc.crew, text: "降車して点検、了解。" }
        ].concat(deskOppSteps(ctx, 18, `${animal}との衝突`))
         .concat(tc.pax ? [{ s: 40, role: "conductor", who: tc.cond, text: `指令、${tc.cond}です。急停車でしたが、車内で転倒されたお客様はいません。どうぞ。` },
                           { s: 46, role: "cmd", who: "指令", text: "了解。点検のため、もうしばらく停車します。ご案内をお願いします。以上。" }] : [])
         .concat([
            { r: 0.45, role: "crew", who: tc.crew, text: P("chk", [`指令、${tc.no} 運転士です。点検の結果、スカートに血痕と体毛が付着していますが、ブレーキ管・床下機器に損傷なし。${animal}は線路の外に移しました。どうぞ。`,
                                                                   `点検終わりました。${animal}は線路脇で死んでいます。床下は、えー、排障器にへこみが少しありますが、走行に支障はありません。どうぞ。`]) },
            { role: "cmd", who: "指令", text: `了解。${animal}の処理は保線区に依頼します。後続の列車には、現場付近での注意運転を連絡します。どうぞ。` },
            { role: "crew", who: tc.crew, text: "了解しました。" }
        ]).concat(deskEndSteps(ctx, "点検の結果を受けて、運転を再開してください。次の駅まで、異音・異臭に注意して運転してください。", "運転再開、次駅まで異音・異臭に注意"));
    },

    // ---------------------------------------------------------- 踏切支障
    fumikiri(ctx) {
        const { tc, P, inc } = ctx;
        if (!tc) return DESK_INC.generic(ctx);
        const id = inc.type.id;
        const xing = `${tc.pos.short.replace(/間$/, "")}間の踏切`;
        const what = id === "fumikiri_car" ? P("w1", ["踏切の中に乗用車が立ち往生しています", "踏切内で軽トラックが動けなくなっています"])
                   : id === "shadankan" ? "踏切のしゃ断かんが折れて、線路内に落ちています"
                   : id === "chokuzen" ? "踏切を自転車が直前横断しました。接触はしていません"
                   : P("w2", ["踏切の特殊信号発光機が停止信号を現示しました", "踏切で非常ボタンが押され、特殊信号発光機が明滅しています"]);
        return [
            { s: 0, must: true, role: "crew", who: tc.crew, text: `指令、こちら ${tc.no} 運転士です。${xing}で、${what}。非常停止しました。どうぞ。` },
            { s: 6, role: "cmd", who: "指令", text: P("q", [`${tc.no} 運転士、${RADIO_CENTER}です。${xing}ですね。接触はありましたか。どうぞ。`,
                                                         `${tc.no} 運転士、すみません、踏切の位置をもう一度お願いします。どうぞ。`]) },
            { s: 14, role: "crew", who: tc.crew, text: id === "fumikiri_car" ? "踏切の手前、約50メートルで停止できました。接触はありません。車の運転手は車外に出ています。どうぞ。"
                                                                            : `${tc.pos.short}、踏切の手前で停止しています。接触はありません。どうぞ。` },
            { s: 22, role: "cmd", who: "指令", text: id === "fumikiri_car" ? "了解。警察に連絡します。車が踏切から出るまで、その場で待機してください。対向の列車も止めます。どうぞ。"
                                                                          : "了解。電気区に連絡して踏切の係員を向かわせます。踏切の状態を見に行けますか。どうぞ。" },
            { s: 28, role: "crew", who: tc.crew, text: "了解しました。" }
        ].concat(deskOppSteps(ctx, 32, "踏切の支障"))
         .concat([
            { r: 0.35, role: "other", who: "電気区 係員", text: id === "fumikiri_car" ? `指令、電気区です。${xing}に到着。警察が交通整理をしています。レッカー車の到着待ちです。どうぞ。`
                : id === "shadankan" ? `指令、電気区です。${xing}に到着しました。折れたしゃ断かんを線路外に撤去しました。予備のしゃ断かんに取り替えます。どうぞ。`
                : `指令、電気区です。${xing}に到着しました。踏切の非常ボタンを、${P("who", ["通行人が誤って押した", "車の通過を待っていた歩行者が押した"])}とのことです。設備に異常はありません。どうぞ。` },
            { role: "cmd", who: "指令", text: "了解。復旧したら連絡をお願いします。以上。" },
            { r: 0.7, role: "other", who: "電気区 係員", text: id === "fumikiri_car" ? "指令、電気区です。立ち往生していた車は、踏切の外に移動しました。しゃ断機・警報機に損傷なし。列車を通してください。どうぞ。"
                                                                                      : "指令、電気区です。踏切の動作を確認しました。正常です。どうぞ。" },
            { role: "cmd", who: "指令", text: id === "shadankan" ? "了解。取り替えが終わるまで、踏切に警備員を付けてください。列車は踏切の手前で一旦停止させます。以上。" : "踏切の正常を確認、了解。以上。" }
        ]).concat(deskEndSteps(ctx, `${xing}の支障は解除しました。運転を再開してください。踏切の通過は注意して、${id === "shadankan" ? "踏切の警備員の合図を確認してから" : "前方を注視して"}運転してください。`,
                               `運転再開、${xing}は注意して通過`));
    },

    // ---------------------------------------------------------- 倒木・線路支障・立ち入り
    shishobutsu(ctx) {
        const { P, inc, c } = ctx;
        const tc = ctx.tc || (ctx.finder ? deskTrainCtx(ctx.g, ctx.finder, "f:" + inc.id) : null) || (ctx.desk.finderOf(inc) ? deskTrainCtx(ctx.g, ctx.desk.finderOf(inc), "f:" + inc.id) : null);
        if (!tc) return DESK_INC.generic(ctx);
        ctx.tc = tc;
        const id = inc.type.id;
        const wind = ctx.wx === "強風" || ctx.wx === "雨";
        const obj = id === "toboku" ? (wind ? "強風で倒れた木" : "沿線の倒木") : id === "tachiiri" ? "線路内を歩いている人" : P("ob", ["線路上の置き石のような物", "線路内に落ちている看板", "線路上のビニールシート"]);
        return [
            { s: 0, must: true, role: "crew", who: tc.crew, text: `指令、こちら ${tc.no} 運転士です。${c.pos.short}、前方の線路上に${obj}を発見し、非常停止しました。どうぞ。` },
            { s: 6, role: "cmd", who: "指令", text: `${tc.no} 運転士、${RADIO_CENTER}です。${obj}ですね。${id === "toboku" ? "架線にかかっていますか。" : ""}支障物との距離はどれくらいですか。どうぞ。` },
            { s: 15, role: "crew", who: tc.crew, text: id === "toboku" ? P("tb", ["えー、手前およそ30メートルで止まりました。木の枝が架線にかかっているように見えます。どうぞ。",
                                                                             "支障物の手前で止まりました。架線にはかかっていない模様ですが、線路をふさいでいます。どうぞ。"])
                                                            : id === "tachiiri" ? "人は線路の外へ出ていきました。こちらの手前、およそ100メートルでした。どうぞ。" : "手前で停止しました。接触はありません。どうぞ。" },
            { s: 23, role: "cmd", who: "指令", text: id === "toboku" ? "了解。架線にかかっている場合はパンタグラフを下げてください。保線区と電力区を向かわせます。お客様は降ろせません。そのまま待機してください。どうぞ。"
                                                                    : id === "tachiiri" ? "了解。警察に連絡します。付近の線路を確認するまで、その場で待機してください。どうぞ。"
                                                                    : "了解。降車して、支障物を線路外に除去できるか確認してください。無理はしないように。どうぞ。" },
            { s: 30, role: "crew", who: tc.crew, text: "了解しました。" }
        ].concat(deskOppSteps(ctx, 34, `線路の支障 (${obj})`))
         .concat(deskCondStatus(ctx, 70))
         .concat([
            { r: 0.3, role: "other", who: "保線区 係員", text: id === "toboku" ? `指令、保線区です。現場に到着しました。倒木は直径20センチほど、チェーンソーで切断して撤去します。所要およそ${Math.max(10, Math.round(inc.totalSec * 0.5 / 600) * 10)}分。どうぞ。`
                                                                               : `指令、保線区です。現場に到着しました。これから付近の線路を確認します。どうぞ。` },
            { role: "cmd", who: "指令", text: "了解。作業中は上下線とも抑止しています。作業の終わりを連絡してください。以上。" },
            { r: 0.6, role: "other", who: id === "toboku" ? "電力区 係員" : "保線区 係員", text: id === "toboku" ? "指令、電力区です。架線を確認しました。断線・損傷はありません。き電に支障なし。どうぞ。" : "指令、保線区です。線路に異常なし。支障物は撤去しました。どうぞ。" },
            { role: "cmd", who: "指令", text: "了解。" },
            { r: 0.85, role: "other", who: "保線区 係員", text: "指令、保線区です。撤去作業、終わりました。作業員の線路外への退避よし。列車を通してください。どうぞ。" },
            { role: "cmd", who: "指令", text: "撤去完了、退避よし、了解。運転を再開します。以上。" }
        ]).concat(deskEndSteps(ctx, `${c.pos.short}の支障物は撤去しました。運転を再開してください。現場付近は ${ctx.slowTxt}以下で注意して運転してください。`,
                               `運転再開、現場付近 ${ctx.slowTxt}以下で注意運転`));
    },
    toboku(ctx) { return DESK_INC.shishobutsu(ctx); },
    tachiiri(ctx) { return DESK_INC.shishobutsu(ctx); },

    // ---------------------------------------------------------- 強風規制 (列車はいない。施設指令と輸送指令)
    kaze(ctx) {
        const { inc, P } = ctx;
        const area = inc.area || { from: "近江舞子", to: "近江今津", line: "湖西線" };
        const v0 = 26 + Math.floor(deskH("kz:" + inc.id) * 6);
        const steps = [
            { s: 0, must: true, role: "other", who: "施設指令", text: `輸送指令、施設指令です。${area.line} 比良の風速計、瞬間 ${v0}メートルを観測。規制値を超えました。${area.from}〜${area.to}間、運転中止の規制を発令します。どうぞ。` },
            { s: 6, role: "cmd", who: "指令", text: `施設指令、${area.from}〜${area.to}間、運転中止、了解。区間内の列車の位置を確認します。` },
            { s: 15, role: "cmd", who: "指令", text: P("q", [`区間内に入っている列車はありません。手前の駅で折り返しの手配をします。`, `えー、区間の手前の駅に停車中の列車は、そのまま抑止とします。`]) },
            { s: 40, role: "station", who: area.from + "駅", text: `指令、${area.from}駅です。ホームでも風が強く、お客様に柱の陰で待つよう案内しています。どうぞ。` },
            { s: 46, role: "cmd", who: "指令", text: `${area.from}駅、了解。運転再開の見込みはまだ立っていません。特急の迂回と、バスでの代替は検討中です。以上。` },
            { r: 0.3, role: "other", who: "施設指令", text: `施設指令です。比良の風速計、瞬間 ${v0 - 3}メートル、平均 ${v0 - 10}メートル。まだ規制値を上回っています。` },
            { role: "cmd", who: "指令", text: "了解。引き続き監視をお願いします。" },
            { r: 0.6, role: "other", who: "施設指令", text: `施設指令です。風速、${v0 - 9}メートルまで下がりました。規制値を下回っています。このまま 30分、規制値を下回れば解除とします。` },
            { role: "cmd", who: "指令", text: "了解、30分の監視ですね。解除の時刻を連絡してください。" },
            { r: 0.9, role: "other", who: "施設指令", text: `施設指令です。規制値を下回って 30分が経過しました。${area.from}〜${area.to}間の運転中止の規制を解除します。当面 ${ctx.slowTxt}の速度規制を付けます。どうぞ。` },
            { role: "cmd", who: "指令", text: `規制解除、${ctx.slowTxt}の速度規制、了解。抑止している列車を順に発車させます。` }
        ];
        return steps;
    },

    // ---------------------------------------------------------- そのほか (信号・転てつ器・架線・ドア・車内設備)
    generic(ctx) {
        const { inc, P, c } = ctx;
        const tc = ctx.tc || (ctx.desk.finderOf(inc) ? deskTrainCtx(ctx.g, ctx.desk.finderOf(inc), "f:" + inc.id) : null);
        ctx.tc = tc;
        const fam = c.fam;
        const dept = { shingo: "電気区", tentetsu: "電気区", kasen: "電力区", door: "車両所", kikikosho: "車両所", fumikiri: "電気区" }[fam] || "保線区";
        const sym = {
            shingo: [`${c.pos.short}の出発信号機が停止の現示のまま変わりません`, "信号の現示不良", "指令の指示による閉そく指示運転とします。15km/h以下で、次の信号機まで進んでください"],
            tentetsu: [`${c.pos.atSt || ctx.stName}駅構内の転てつ器が転換せず、進路が構成されません`, "転てつ器の不転換", "電気区が手回しで転換し、鎖錠を確認しました。誘導信号機の現示に従って進んでください"],
            kasen: ["架線の電圧がなくなりました。パンタグラフは上がったままです", "き電の停止", "き電が回復しました。電圧を確認のうえ、運転を再開してください"],
            door: [`${tc ? tc.car : 3}両目のドアの1か所が閉まらず、戸閉め表示灯が点灯しません`, "ドアの故障", "当該のドアを締切り扱いとし、張り紙をして運転を続けてください"],
            kikikosho: [`${tc ? tc.car : 3}両目で、${P("eq", ["冷房が止まった", "車内の照明が消えた", "車内の案内表示器が消えた"])}とお客様から申告がありました`, "車内設備の故障", "当該車両のお客様には隣の車両への移動をお願いし、終着後に入区して点検とします"]
        }[fam] || [`${c.pos.short}で${inc.type.name}が発生しました`, inc.type.name, "現場の確認が終わりました。運転を再開してください"];
        if (!tc) {
            return [
                { s: 0, must: true, role: "other", who: dept, text: `輸送指令、${dept}です。${c.pos.short}で${inc.type.name}。原因を調査します。どうぞ。` },
                { s: 6, role: "cmd", who: "指令", text: `${dept}、${c.pos.short}、${inc.type.name}、了解。現場への到着時刻を連絡してください。` },
                { r: 0.4, role: "other", who: dept, text: `${dept}です。現場に到着しました。${P("cz", ["機器の一部に不具合が見つかりました。取り替えます", "原因を特定しました。応急の処置をします"])}。どうぞ。` },
                { role: "cmd", who: "指令", text: "了解。処置が終わったら連絡を。" },
                { r: 0.85, role: "other", who: dept, text: `${dept}です。処置が終わりました。動作を確認しています。異常なし。どうぞ。` },
                { role: "cmd", who: "指令", text: "了解。運転を再開します。ご苦労さまでした。以上。" }
            ];
        }
        const isCond = fam === "kikikosho";
        const who = isCond ? tc.cond : tc.crew;
        const role = isCond ? "conductor" : "crew";
        return [
            { s: 0, must: true, role: role, who: who, text: `指令、こちら ${who}です。${sym[0]}。どうぞ。` },
            { s: 6, role: "cmd", who: "指令", text: P("q", [`${who}、${RADIO_CENTER}です。${sym[1]}ですね。了解。現在位置は${tc.pos.short}ですか。どうぞ。`,
                                                         `${who}、すみません、もう一度お願いします。どの設備ですか。どうぞ。`]) },
            { s: 14, role: role, who: who, text: `はい、${tc.pos.short}です。${sym[1]}です。どうぞ。` },
            { s: 20, role: "cmd", who: "指令", text: `了解。${dept}に連絡して確認させます。そのまま待機してください。どうぞ。` },
            { s: 24, role: role, who: who, text: "待機、了解。" },
            { r: 0.4, role: "other", who: dept + " 係員", text: `指令、${dept}です。${P("cz", ["原因が分かりました。部品の接触不良です", "現場で確認中です。もう少し時間をください", "応急の処置をしています"])}。どうぞ。` },
            { role: "cmd", who: "指令", text: "了解。" },
            { r: 0.75, role: "cmd", who: "指令", text: `${who}、${RADIO_CENTER}です。${sym[2]}。どうぞ。` },
            { role: role, who: who, text: `${sym[2].replace(/。.*$/, "")}、了解しました。` }
        ].concat(deskEndSteps(ctx, "支障は解除されました。信号の現示に従って運転してください。", "支障解除、信号の現示に従い運転"));
    }
};
DESK_INC.brake = DESK_INC.ibuon = DESK_INC.daisha = DESK_INC.pantograph = DESK_INC.syaryo;
DESK_INC.shanai_trouble = DESK_INC.fushinbutsu = DESK_INC.kyubyonin;
DESK_INC.fumikiri_car = DESK_INC.shadankan = DESK_INC.chokuzen = DESK_INC.fumikiri;

/* ------------------------------------------------------------------ 日常のやりとり (輸送障害にはしない)
   make(c, P, desk) → { title, level, steps } 。c は deskTrainCtx の値 */
const DESK_MINOR = [
    { kind: "急病人 (軽症)", w: 3, make(c, P) {
        const st = c.st || c.next;
        return { title: `${c.car}両目 気分の悪いお客様`, steps: [
            { s: 0, role: "conductor", who: c.cond, text: `指令、こちら ${c.cond}です。${c.car}両目で、気分が悪いと申し出たお客様がおられます。${P("a", ["意識ははっきりしています", "座席で休んでいただいています"])}。次の${st}駅で降りて休みたいとのことです。どうぞ。` },
            { s: 6, role: "cmd", who: "指令", text: `${c.cond}、了解。${st}駅に駅員を手配します。${st}駅で引き継いでください。救急車は要りますか。どうぞ。` },
            { s: 12, role: "conductor", who: c.cond, text: P("b", ["ご本人は要らないとおっしゃっています。", "えー、確認します。……要らないとのことです。"]) },
            { s: 18, role: "cmd", who: "指令", text: `${st}駅、こちら${RADIO_CENTER}。${c.no} の${c.car}両目、気分の悪いお客様1名。到着後、車いすでの対応をお願いします。` },
            { s: 22, role: "station", who: st + "駅", text: `${st}駅、了解しました。` },
            { s: 180, role: "station", who: st + "駅", text: `${st}駅です。お客様を引き継ぎ、駅の救護室で休んでいただいています。${c.no} は約1分遅れで発車しました。` },
            { s: 186, role: "cmd", who: "指令", text: "了解。ありがとうございます。以上。" }] };
    } },
    { kind: "非常通報", w: 2, make(c, P) {
        return { title: `${c.car}両目 非常通報装置の扱い`, steps: [
            { s: 0, role: "conductor", who: c.cond, text: `指令、こちら ${c.cond}です。${c.car}両目の非常通報装置が扱われました。これから確認します。どうぞ。` },
            { s: 5, role: "cmd", who: "指令", text: `${c.cond}、了解。確認したら知らせてください。運転士、${c.st ? "駅に停車したまま" : "次の駅に停車して"}待機してください。` },
            { s: 50, role: "conductor", who: c.cond, text: P("r", [`${c.cond}です。お子様が誤って押したものでした。異常ありません。どうぞ。`,
                                                                  `${c.cond}です。お客様が、荷物を置いた際に誤って押してしまったとのことです。異常なし、復位しました。どうぞ。`,
                                                                  `${c.cond}です。隣のお客様の体調が悪そうだったので押したとのこと。ご本人は大丈夫とおっしゃっています。どうぞ。`]) },
            { s: 56, role: "cmd", who: "指令", text: "異常なし、復位済み、了解。発車してください。以上。" },
            { s: 60, role: "crew", who: c.crew, text: `${c.crew}、発車します。` }] };
    } },
    { kind: "戸挟み", w: 2, make(c, P) {
        const st = c.st || c.next;
        return { title: `${st}駅 戸挟み (荷物)`, steps: [
            { s: 0, role: "conductor", who: c.cond, text: `指令、${c.cond}です。${st}駅で、${c.car}両目のドアに${P("a", ["ベビーカーの車輪", "お客様のかばんの持ち手", "傘"])}が挟まり、再開閉しました。けがはありません。約1分の遅れです。どうぞ。` },
            { s: 6, role: "cmd", who: "指令", text: P("b", [`${c.cond}、了解。駆け込み乗車への注意の放送をお願いします。以上。`, `了解。けががなくて何よりです。戸閉めの確認を確実に。以上。`]) }] };
    } },
    { kind: "遺失物の照会", w: 2, make(c, P) {
        const from = P("st", ["大阪", "京都", "三ノ宮", "高槻", "草津", "姫路", "尼崎"]);
        const item = P("it", ["黒いリュックサック", "青い紙袋", "折りたたみ傘", "スマートフォン", "紺色の帽子"]);
        return { title: `遺失物の照会 (${item})`, steps: [
            { s: 0, role: "station", who: from + "駅", text: `指令、${from}駅です。${c.no} の${c.car}両目付近に、${item}を忘れたとお客様から申し出がありました。車内の確認をお願いできますか。どうぞ。` },
            { s: 8, role: "cmd", who: "指令", text: `${c.cond}、こちら${RADIO_CENTER}。${c.car}両目付近の網棚と座席に、${item}がないか確認をお願いします。どうぞ。` },
            { s: 14, role: "conductor", who: c.cond, text: `${c.car}両目、${item}、確認します。` },
            { s: 150, role: "conductor", who: c.cond, text: deskH(c.no + item) < 0.6 ? `指令、${c.cond}です。${c.car}両目の網棚に${item}がありました。終着の${c.dest}駅で駅に引き渡します。どうぞ。`
                                                                                     : `指令、${c.cond}です。えー、${c.car}両目とその前後の車両を見ましたが、見当たりません。どうぞ。` },
            { s: 156, role: "cmd", who: "指令", text: `了解。${from}駅に伝えます。以上。` }] };
    } },
    { kind: "車内温度", w: 1.5, make(c, P) {
        return { title: `${c.car}両目 車内温度の申告`, steps: [
            { s: 0, role: "conductor", who: c.cond, text: `指令、${c.cond}です。${c.car}両目のお客様から、${P("a", ["暑い", "寒い", "冷房が効きすぎている"])}との申告がありました。空調の設定を1段階変えます。どうぞ。` },
            { s: 6, role: "cmd", who: "指令", text: `了解。${c.rush ? "混雑しているので、" : ""}ほかの車両の様子も見て調整してください。弱冷房車のご案内もお願いします。以上。` }] };
    } },
    { kind: "踏切の障害物検知", w: 1.5, when: (c) => !c.st, make(c, P) {
        return { title: "踏切の障害物検知 (異常なし)", steps: [
            { s: 0, role: "crew", who: c.crew, text: `指令、${c.crew}です。${c.pos.short}の踏切で、特殊信号発光機の停止信号を確認し、停止しました。どうぞ。` },
            { s: 6, role: "cmd", who: "指令", text: `${c.crew}、了解。踏切の様子は見えますか。どうぞ。` },
            { s: 20, role: "crew", who: c.crew, text: P("a", ["踏切内に支障物はありません。自転車が遅れて渡り終えたところのようです。どうぞ。", "えー、踏切内に異常はありません。障害物検知装置が雨で反応したものと思われます。どうぞ。"]) },
            { s: 26, role: "cmd", who: "指令", text: "了解。踏切の手前から注意して進行してください。電気区に点検を頼みます。以上。" },
            { s: 30, role: "crew", who: c.crew, text: `${c.crew}、注意して進行します。` }] };
    } },
    { kind: "遅れの報告", w: 1.5, when: (c) => c.delayMin >= 3, make(c, P) {
        return { title: `約${c.delayMin}分の遅れ`, steps: [
            { s: 0, role: "crew", who: c.crew, text: `指令、${c.crew}です。現在 約${c.delayMin}分遅れで${c.where}を運転中です。${P("a", ["各駅で乗降に時間がかかっています", "先行列車の詰まりで、信号の注意現示が続いています"])}。どうぞ。` },
            { s: 6, role: "cmd", who: "指令", text: `${c.crew}、約${c.delayMin}分遅れ、了解。${c.dest}での折り返しは指令で調整します。回復運転は制限速度の範囲で。無理はしないように。以上。` }] };
    } },
    { kind: "ホームの混雑", w: 1.2, when: (c) => c.rush && !!c.st, make(c) {
        return { title: `${c.st}駅 ホームの混雑`, steps: [
            { s: 0, role: "station", who: c.st + "駅", text: `指令、${c.st}駅です。ホームが混雑しており、${c.no} の乗降に時間がかかっています。約1分の遅れで発車させます。どうぞ。` },
            { s: 6, role: "cmd", who: "指令", text: `${c.st}駅、了解。ホームの整理と、戸閉め時の安全確認をお願いします。後続の列車は間隔を見て調整します。以上。` }] };
    } },
    { kind: "線路への落とし物", w: 1.2, when: (c) => !!c.st, make(c, P) {
        const it = P("it", ["スマートフォン", "定期入れ", "イヤホン", "帽子"]);
        return { title: `${c.st}駅 線路への落とし物`, steps: [
            { s: 0, role: "station", who: c.st + "駅", text: `指令、${c.st}駅です。お客様がホームから線路に${it}を落とされました。${c.no} の発車後、次の列車が来るまでの間に拾います。どうぞ。` },
            { s: 8, role: "cmd", who: "指令", text: `${c.st}駅、了解。拾う前に、隣の線も含めて列車の接近がないことを確認してください。拾い終えたら連絡を。どうぞ。` },
            { s: 14, role: "station", who: c.st + "駅", text: "列車の接近なしを確認してから拾う、了解しました。" },
            { s: 240, role: "station", who: c.st + "駅", text: `${c.st}駅です。${it}を拾い、お客様にお返ししました。線路内に係員なし。どうぞ。` },
            { s: 246, role: "cmd", who: "指令", text: "了解。以上。" }] };
    } },
    { kind: "ホームの非常停止ボタン", w: 1, when: (c) => !!c.st, make(c, P) {
        return { title: `${c.st}駅 非常停止ボタンの扱い`, steps: [
            { s: 0, role: "crew", who: c.crew, text: `指令、${c.crew}です。${c.st}駅で、ホームの非常停止ボタンの扱いを確認し、停止しました。どうぞ。` },
            { s: 6, role: "station", who: c.st + "駅", text: `指令、${c.st}駅です。${P("a", ["お客様が、ホームの端を歩いていた人を見て押したとのことです", "酒に酔ったお客様が誤って押したとのことです", "ベビーカーが線路側に動いたため、お客様が押したとのことです"])}。ホーム・線路に異常ありません。どうぞ。` },
            { s: 14, role: "cmd", who: "指令", text: `${c.st}駅、異常なし、了解。${c.crew}、ボタンの復位を確認のうえ、発車してください。どうぞ。` },
            { s: 20, role: "crew", who: c.crew, text: `${c.crew}、復位を確認、発車します。` }] };
    } },
    { kind: "架線の飛来物", w: 0.8, when: (c, d) => !c.st && (d.wxNow() === "強風" || deskH(c.no) < 0.3), make(c, P) {
        return { title: "架線への飛来物", steps: [
            { s: 0, role: "crew", who: c.crew, text: `指令、${c.crew}です。${c.pos.short}で、架線に${P("a", ["ビニール袋", "ビニールシート", "風船"])}が引っかかっているのを見ました。通過はできました。どうぞ。` },
            { s: 6, role: "cmd", who: "指令", text: `${c.crew}、了解。場所は${c.pos.short}、${c.pos.side || "本線"}の架線ですね。電力区に除去を頼みます。後続の列車には注意運転を連絡します。以上。` }] };
    } },
    { kind: "車内の迷惑行為", w: 0.8, when: (c) => c.night || c.rush, make(c, P) {
        const st = c.st || c.next;
        return { title: `${c.car}両目 車内の迷惑行為`, steps: [
            { s: 0, role: "conductor", who: c.cond, text: `指令、${c.cond}です。${c.car}両目で、${c.night ? "酒に酔ったお客様が座席に横になり、ほかのお客様が困っておられます" : "大声で通話を続けるお客様がおり、ほかのお客様から申し出がありました"}。声をかけてきます。どうぞ。` },
            { s: 6, role: "cmd", who: "指令", text: `了解。一人で対応せず、必要なら${st}駅で駅員の応援を頼みます。どうぞ。` },
            { s: 90, role: "conductor", who: c.cond, text: P("r", ["お声がけしたところ、ご理解いただけました。異常なしです。どうぞ。", `${st}駅で降りていただくことになりました。駅員の応援をお願いします。どうぞ。`]) },
            { s: 96, role: "cmd", who: "指令", text: "了解。以上。" }] };
    } }
];

// ================================================================== 画面から読むための関数
/**
 * 全体連絡・関係箇所の交信の一覧 (新しい順)。
 *   opt.scope … "全体" | "関係箇所" | "作業" | "" (すべて)
 *   opt.n     … 件数の上限 (既定 100)
 *   opt.since … この時刻より後のものだけ
 *   opt.group … 同じ事象 (輸送障害の id など) のものだけ
 */
function radioBroadcasts(game, opt) {
    const o = opt || {};
    const rl = game && game.radioLog;
    const list = rl && rl.broadcasts ? rl.broadcasts : [];
    return list.filter(b => (!o.scope || b.scope === o.scope) && (!o.since || b.at > o.since) && (!o.group || b.group === o.group))
               .slice().reverse().slice(0, o.n || 100);
}
/** いちばん新しい全体連絡 (帯に出すなど) */
function radioLatestBroadcast(game) { return radioBroadcasts(game, { scope: "全体", n: 1 })[0] || null; }
/** 交信の係 (無ければ作る) */
function radioDeskOf(game) {
    const rl = radioOf(game);
    if (!rl) return null;
    if (!rl.desk) rl.desk = new RadioDesk(game, rl);
    return rl.desk;
}

/* ================================================================== 既存の仕組みに重ねる */
(function () {
    // 共有 (従側の画面): 全体連絡も写す
    const TS = TrainRadio.prototype;
    const baseSnap = TS.snapshot, baseLoad = TS.load;
    TS.snapshot = function () {
        const s = baseSnap.call(this);
        s.broadcasts = (this.broadcasts || []).slice(-80);
        return s;
    };
    TS.load = function (s) {
        baseLoad.call(this, s);
        if (s && s.broadcasts) this.broadcasts = s.broadcasts;
    };

    // 毎Tick (32b の見回りと同じところ)
    const baseDuty = DutyLog.prototype.update;
    DutyLog.prototype.update = function () {
        const r = baseDuty.call(this);
        const g = this.game;
        if (!(g.bus && !g.bus.isHost)) { try { const d = radioDeskOf(g); if (d) d.tick(); } catch (e) { console.error(e); } }
        return r;
    };

    if (typeof OpsRecords !== "function") return;
    const R = OpsRecords.prototype;
    const baseStart = R.incidentStarted;
    R.incidentStarted = function (inc) {
        const r = baseStart.apply(this, arguments);
        try { const d = radioDeskOf(this.game); if (d) d.onIncident(inc); } catch (e) { console.error("全体連絡の作成に失敗しました", e); }
        return r;
    };
    const baseEnd = R.incidentFinished;
    R.incidentFinished = function (inc, reason, silent) {
        const r = baseEnd.apply(this, arguments);
        try { const d = radioDeskOf(this.game); if (d) d.onIncidentEnd(inc, reason); } catch (e) { console.error("全体連絡の作成に失敗しました", e); }
        return r;
    };
    const baseBanner = R.onBanner;
    R.onBanner = function (msg, cls) {
        const r = baseBanner.apply(this, arguments);
        try { const d = radioDeskOf(this.game); if (d) d.onBanner(msg); } catch (e) { console.error(e); }
        return r;
    };
})();
