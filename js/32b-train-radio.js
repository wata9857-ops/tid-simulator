/* 列車ごとの「指令との交信」(列車無線) の記録と、指令連絡の記録の整理。

   ■ なぜ要るか
     これまで指令の操作や自動の運転整理は、運転指令ログに1行
     (「【運転整理】… 1234M を高槻止まりに変更」) が出るだけで、
     その列車の乗務員や駅にどう伝わったのかが分からなかった。
     実際には、指令は列車無線で運転士 (必要なら車掌) を呼び出して指示を出し、
     運転士は指示を復唱し、指令は「復唱よし」で締める。行先が変われば駅にも連絡する。
     その交信を、列車ごとに残して編成検索・列車の詳細から読めるようにする。

   ■ 交信の言い回し (実際の列車無線の決まりに寄せたもの)
       指令     「大阪総合指令所から 1234M 運転士、応答願います。どうぞ。」
       運転士   「1234M 運転士です。どうぞ。」
       指令     「1234M は高槻駅止まりとし、その後回送扱いとします。… どうぞ。」
       運転士   「1234M 運転士、高槻駅止まり、到着後は回送、了解しました。」 (復唱)
       指令     「復唱よし。以上、大阪総合指令所。」
     ・列車番号は呼び出しのときだけ読み (ご、よん、いち、はち、えむ) を添える
       (福知山線の事故の交信記録で、指令が「5418M (ごー、よん、いち、はち、えむ) 運転士
        応答して下さい。どうぞ」と呼んでいる形)
     ・相手に話を渡すときは「どうぞ」、終わるときは「以上」。言葉は決まった形か、それに準じた丁寧語
     ・指令の指示は運転士が要点を復唱し、指令が確かめる
     ・現場 (運転士・車掌・駅長) からの連絡は「指令、こちら○○」から始める

   ■ いつ作るか
     ・指令の操作 (js/28-dispatch.js の applyCommand を通るもの。抑止・解除・強制発車・
       行先/種別の変更・着発番線の変更・出区)
     ・指令連絡 (js/31-comms.js) — 現場からの連絡、指令の答え、その答えで出した指示
     ・輸送障害 (js/26-incidents.js) — 当該列車の乗務員との交信 (障害の定型 crew)
     ・防護無線・運転見合わせで止められた列車の、指令への状況報告と指令の指示
     ・自動の運転整理 (js/16-train-adjust.js・js/38f-congestion-control.js・js/38c-dispatch-rules.js
       などが運転指令ログに出す【運転整理】【運休】【種別変更】【入区手配】)
     書いてある列車番号・駅・行先は、すべてその時点のシミュレーションの値。

   ■ 乱数を使わない
     言い回しの選び分けは、列車番号と時刻から決める (recHash01)。
     Math.random を使うと、同じ種 (seed) で走らせても結果が変わってしまう。
*/

const RADIO_CENTER = "大阪総合指令所";
const RADIO_MAX_PER_TRAIN = 40;     // 1列車あたりの交信の上限
const RADIO_MAX_TRAINS = 700;       // 覚えておく列車の数 (古いものから捨てる)
const RADIO_SCAN_SEC = 20;          // 止められた列車を見回る間隔 [秒]
const RADIO_DEDUPE_SEC = 900;       // 同じ列車・同じ用件の交信を重ねない間隔 [秒]

/** 列車番号の読み (呼び出しのときだけ添える)。例: 5418M → ご、よん、いち、はち、えむ */
function radioReadNo(no) {
    const d = { "0": "まる", "1": "いち", "2": "に", "3": "さん", "4": "よん", "5": "ご",
                "6": "ろく", "7": "なな", "8": "はち", "9": "きゅう" };
    const a = { M: "えむ", C: "しー", T: "てぃー", D: "でぃー", K: "けー", H: "えいち", Y: "わい", E: "いー", A: "えー", B: "びー" };
    const out = [];
    String(no || "").split("").forEach(c => {
        if (d[c]) out.push(d[c]);
        else if (a[c]) out.push(a[c]);
        else if (c === "回") out.push("かい");
        else if (c === "臨") out.push("りん");
        else if (c === "試") out.push("し");
    });
    return out.join("、");
}

/** 呼ぶ相手 (運転士 / 車掌 / 機関士) */
function radioCrewName(t, role) {
    const no = t ? (t.trainNo || "当該列車") : "当該列車";
    if (role === "conductor") return no + " 車掌";
    if (t && (t.type === "貨物" || t.isFreight)) return no + " 機関士";
    return no + " 運転士";
}

/** 列車番号と時刻から決まる言い回しの選び分け (乱数の代わり) */
function radioPick(seed, list) {
    const h = (typeof recHash01 === "function") ? recHash01(seed) : 0;
    return list[Math.floor(h * list.length) % list.length];
}

/** 駅の名前 (末尾の「駅」を付けない) */
function radioSt(s) { return String(s || "").replace(/駅$/, ""); }

class TrainRadio {
    constructor(game) {
        this.game = game;
        this.byTrain = {};      // 列車の id → { id, nos:[列車番号の移り変わり], ex:[交信] }
        this.order = [];        // 覚えている列車の id (古い順)
        this.noIdx = {};        // 列車番号 → 列車の id (いちばん新しいもの)
        this.recent = {};       // 同じ用件を重ねないための印
        this.queue = [];        // 後で処理する運転指令ログの行
        this.seq = 0;
        this.nextScan = 0;
        this.curComm = null;    // 指令連絡の答えを処理している最中ならその交信
        this.stats = { made: 0, skipped: 0 };
    }

    now() { return this.game.currentTime; }

    /** 列車の交信のまとまり (無ければ作る) */
    threadOf(t) {
        if (!t || t.id === undefined || t.id === null) return null;
        let th = this.byTrain[t.id];
        if (!th) {
            th = this.byTrain[t.id] = { id: t.id, nos: [], ex: [], fleet: [] };
            this.order.push(t.id);
            if (this.order.length > RADIO_MAX_TRAINS) {
                const old = this.order.shift();
                const o = this.byTrain[old];
                if (o) o.nos.forEach(n => { if (this.noIdx[n] === old) delete this.noIdx[n]; });
                delete this.byTrain[old];
            }
        }
        // 列車番号の移り変わり (種別変更で 回1234M になった、など) を残す
        const no = t.trainNo || "";
        if (no && th.nos[th.nos.length - 1] !== no) th.nos.push(no);
        if (no) this.noIdx[no] = t.id;
        (t.vehicles || []).forEach(v => { const f = v.fullId || v.id; if (f && th.fleet.indexOf(f) < 0) th.fleet.push(f); });
        return th;
    }

    /**
     * 交信を1件足す。
     *   ex = { kind, title, level ("info"|"important"|"critical"), src ("指令"|"自動"|"現場"),
     *          lines: [{ role: "cmd"|"crew"|"conductor"|"station"|"other", who, text }], key }
     */
    add(t, ex) {
        const th = this.threadOf(t);
        if (!th || !ex || !ex.lines || !ex.lines.length) return null;
        const now = this.now();
        if (ex.key) {
            const k = t.id + "|" + ex.key;
            if (this.recent[k] !== undefined && now - this.recent[k] < RADIO_DEDUPE_SEC) { this.stats.skipped++; return null; }
            this.recent[k] = now;
        }
        const rec = { id: "R" + (++this.seq), at: now, no: t.trainNo || "", trainId: t.id, kind: ex.kind || "指示",
                      title: ex.title || "", level: ex.level || "info", src: ex.src || "指令",
                      where: (typeof commWhere === "function") ? commWhere(this.game, t) : "",
                      line: radioLineOf(this.game, t),
                      lines: ex.lines.map(l => ({ at: now, role: l.role, who: l.who, text: l.text })) };
        th.ex.push(rec);
        if (th.ex.length > RADIO_MAX_PER_TRAIN) th.ex.shift();
        this.stats.made++;
        return rec;
    }

    /** 交信に行を足す (続報・答え) */
    append(rec, lines) {
        if (!rec) return;
        const now = this.now();
        lines.forEach(l => rec.lines.push({ at: now, role: l.role, who: l.who, text: l.text }));
    }

    /** 列車番号から交信を引く (運転を終えた列車も) */
    forNo(no) {
        const id = this.noIdx[no];
        return id !== undefined && this.byTrain[id] ? this.byTrain[id] : null;
    }
    forTrainId(id) { return this.byTrain[id] || null; }

    /** その編成が今日入った列車の交信をまとめて (新しい順) */
    forFleet(fullId) {
        const out = [];
        for (const id in this.byTrain) {
            const th = this.byTrain[id];
            if (th.fleet.indexOf(fullId) < 0) continue;
            th.ex.forEach(x => out.push(x));
        }
        return out.sort((a, b) => b.at - a.at);
    }

    /** 全列車の交信 (新しい順・上限つき) */
    all(n) {
        const out = [];
        for (const id in this.byTrain) this.byTrain[id].ex.forEach(x => out.push(x));
        return out.sort((a, b) => b.at - a.at).slice(0, n || 400);
    }

    // ============================================================ 定型の組み立て
    /** 指令からの呼び出し → 応答 → 指示 → 復唱 → 締め */
    order3(t, body, readback, opt) {
        const o = opt || {};
        const crew = radioCrewName(t, o.role);
        const no = t.trainNo || "";
        const seed = no + ":" + Math.floor(this.now() / 60);
        const lines = [
            { role: "cmd", who: "指令", text: `${RADIO_CENTER}から ${no ? no + " (" + radioReadNo(no) + ")" + crew.slice(no.length) : crew}、応答願います。どうぞ。` },
            { role: o.role || "crew", who: crew, text: `${crew}です。どうぞ。` },
            { role: "cmd", who: "指令", text: body + " どうぞ。" },
            { role: o.role || "crew", who: crew, text: `${crew}、${readback}、了解しました。` },
            { role: "cmd", who: "指令", text: radioPick(seed, ["復唱よし。以上、" + RADIO_CENTER + "。",
                                                              "指令了解。よろしくお願いします。以上。",
                                                              "復唱よし。お客様へのご案内をお願いします。以上。"]) }
        ];
        return lines;
    }

    /** 駅への連絡 (行先・番線・抑止が変わったとき) */
    stationCall(st, body, ack) {
        const s = radioSt(st);
        if (!s) return [];
        return [
            { role: "cmd", who: "指令", text: `${s}駅、こちら${RADIO_CENTER}です。${body}` },
            { role: "station", who: s + "駅", text: ack || `${s}駅、了解しました。放送と案内表示を変更します。` }
        ];
    }

    /** 車掌への放送の依頼 */
    conductorCall(t, body) {
        const c = radioCrewName(t, "conductor");
        return [
            { role: "cmd", who: "指令", text: `${c}、${body} どうぞ。` },
            { role: "conductor", who: c, text: `${c}、了解しました。車内放送でご案内します。` }
        ];
    }

    // ============================================================ 指令の操作
    /** 操作の前の列車の様子 (変更を言葉にするため) */
    before(cmd) {
        const t = cmd && cmd.trainId !== undefined ? this.game.getTrain(cmd.trainId) : null;
        if (!t) return null;
        let ahead = [];
        try { ahead = trainStationsAhead(this.game, t, 40) || []; } catch (e) { ahead = []; }
        return { t: t, no: t.trainNo, type: t.type, dest: t.dest, where: commWhere(this.game, t),
                 st: (typeof commStationName === "function") ? commStationName(this.game, t) : null,
                 ahead: ahead, action: t.nextAction, state: t.state };
    }

    /** 指令の操作が通ったあと (applyCommand) */
    onCommand(cmd, r, b) {
        if (!cmd || !r || !r.ok || !b || !b.t) return;
        const t = b.t, g = this.game;
        if (!g.getTrain(t.id)) return;
        const no = t.trainNo || b.no || "";
        const by = cmd.by || "指令 (代行)";
        const src = by === "指令" ? "指令" : (this.curComm ? "指令連絡" : "指令 (代行)");
        const add = (kind, title, level, lines) => {
            // 指令連絡の答えで出した指示は、その連絡の交信の続きに (呼び出しは済んでいる)
            if (this.curComm && this.curComm.trainId === t.id) { this.append(this.curComm, lines.slice(2)); return; }
            this.add(t, { kind: kind, title: title, level: level, src: src, lines: lines });
        };
        const here = radioSt(b.st || b.where.replace(/〜次駅間$/, ""));
        switch (cmd.name) {
        case "hold": {
            if (cmd.at) {
                add("抑止", cmd.at + "駅で抑止", "important",
                    this.order3(t, `${no} は、${cmd.at}駅で抑止とします。${cmd.at}駅に停車後、指令の指示があるまで発車を見合わせてください。`,
                                `${cmd.at}駅で抑止、指示あるまで発車見合わせ`)
                        .concat(this.stationCall(cmd.at, `${no} を当駅で抑止します。到着後、お客様へのご案内をお願いします。`,
                                                 `${cmd.at}駅、了解しました。到着後に抑止の旨を放送します。`)));
            } else {
                const inSt = !!b.st;
                add("抑止", "即時抑止", "important",
                    this.order3(t, inSt
                        ? `${no} は、${here}駅で抑止とします。ドアを開けたまま、指令の指示があるまで発車を見合わせてください。`
                        : `${no} は、ただちに停止してください。その場で抑止とします。停止後、位置を知らせてください。`,
                        inSt ? `${here}駅で抑止、指示あるまで発車見合わせ` : "ただちに停止、その場で抑止"));
            }
            return;
        }
        case "release":
            add("抑止解除", "抑止解除", "info",
                this.order3(t, `${no} の抑止を解除します。信号の現示に従って運転してください。`, "抑止解除、信号確認のうえ発車"));
            return;
        case "force":
            if (b.state === "in_depot") {
                add("出区", "出区の指示", "info",
                    this.order3(t, `${no} は、${here || t.startName}の留置線から出区してください。入換信号機の現示を確認のうえ、本線に入ってください。`,
                                "出区、入換信号確認"));
            } else {
                add("発車指示", "強制発車", "important",
                    this.order3(t, `${no} は、${here ? here + "駅を" : "その場から"}発車してください。続行の間隔調整は行いません。信号の現示に従って運転してください。`,
                                `${here ? here + "駅" : ""}発車、信号の現示に従い運転`));
            }
            return;
        case "change": this.onChange(t, b, cmd, r, add); return;
        case "trackChange": {
            if (cmd.trackId === "cancel") {
                add("番線変更", "着発番線変更の取り消し", "info",
                    this.order3(t, `${no} の着発番線の変更は取り消します。所定の番線に入ってください。`, "番線変更取り消し、所定の番線"));
                return;
            }
            const st = cmd.station || cmd.at || "";
            const msg = String(r.msg || "").replace(/。$/, "");
            add("番線変更", (st ? st + "駅 " : "") + "着発番線の変更", "info",
                this.order3(t, `${no} は、${st ? st + "駅の" : ""}着発番線を変更します。${msg}。場内信号機の進路表示を確認してください。`,
                            `${st ? st + "駅" : ""}着発番線変更`)
                    .concat(st ? this.stationCall(st, `${no} の着発番線を変更しました。${msg}。のりばの案内をお願いします。`) : []));
            return;
        }
        case "depotOut":
            add("出区", "臨時の出区", "info",
                this.order3(t, `${no} は、${t.startName || here}を出区して ${t.dest || ""}行きとして運転してください。`, `出区、${t.dest || ""}行き`));
            return;
        default:
            return;
        }
    }

    /** 行先・種別の変更 */
    onChange(t, b, cmd, r, add) {
        const no = t.trainNo || "", oldNo = b.no || no;
        const parts = [], rb = [];
        let level = "important", title = "", calls = [];
        const toDeadhead = t.type === "回送" && b.type !== "回送";
        const destChanged = cmd.dest && cmd.dest !== b.dest;
        // 行先が手前になった (打ち切り) か、先へ延びたか
        const iNew = b.ahead.indexOf(cmd.dest), iOld = b.ahead.indexOf(b.dest);
        const shortened = destChanged && iNew >= 0 && (iOld < 0 || iNew < iOld);
        const turned = /折り返/.test(r.msg || "");
        if (destChanged && toDeadhead) {
            parts.push(`${oldNo} は ${cmd.dest}駅止まりとし、その後回送扱いとします。${cmd.dest}駅でお客様をすべて降ろしたのち、列車番号を ${no} に変更してください。`);
            rb.push(`${cmd.dest}駅止まり、以降 ${no} 回送`);
            title = cmd.dest + "駅止まり・回送";
        } else if (toDeadhead) {
            parts.push(`${oldNo} は、${b.st ? radioSt(b.st) + "駅" : "次の停車駅"}で運転を打ち切り、回送扱いとします。お客様を降ろしたのち、列車番号を ${no} に変更してください。`);
            rb.push("運転打ち切り、以降回送");
            title = "運転打ち切り・回送";
        } else if (destChanged) {
            if (turned) {
                parts.push(`${oldNo} は運転整理のため、行先を ${cmd.dest} に変更します。${String(r.msg || "").split(" / ").find(s => /折り返/.test(s)) || "折り返し駅で折り返し"}。`);
                rb.push(`${cmd.dest}行きに変更、折り返し`);
                title = "行先変更 (折り返し)";
            } else if (shortened) {
                parts.push(`${oldNo} は運転整理のため、${cmd.dest}駅で運転を打ち切ります。${b.dest}行きを ${cmd.dest}行きに変更してください。${cmd.dest}〜${b.dest}間は区間運休とします。`);
                rb.push(`${cmd.dest}駅で打ち切り、${cmd.dest}行きに変更`);
                title = cmd.dest + "駅で打ち切り";
            } else {
                parts.push(`${oldNo} は運転整理のため、${b.dest}行きを ${cmd.dest}行きに変更します。`);
                rb.push(`${cmd.dest}行きに変更`);
                title = "行先変更 " + b.dest + "→" + cmd.dest;
            }
            calls = calls.concat(this.stationCall(cmd.dest,
                `${no} は ${b.dest}行きを${shortened ? "当駅止まり" : " " + cmd.dest + "行き"}に変更しました。お客様のご案内と乗り換えの案内をお願いします。`));
        }
        if (cmd.type && cmd.type !== "no_change" && !toDeadhead && cmd.type !== b.type) {
            parts.push(`${here2(b)}から種別を ${b.type} から ${cmd.type} に変更します。停車駅に注意してください。`);
            rb.push(`種別 ${cmd.type} に変更`);
            title = title ? title + "・種別変更" : "種別変更 " + b.type + "→" + cmd.type;
        }
        if (cmd.action && cmd.action !== b.action) {
            const act = { turnback: "折り返し", depot: "入区", wait_instruction: "指令の指示を待つ" }[cmd.action] || "所定の処置";
            parts.push(`終着後の処置は「${act}」とします。`);
            rb.push("終着後 " + act);
            if (!title) { title = "終着後の処置"; level = "info"; }
        }
        if (/運転再開/.test(r.msg || "")) { parts.push("点検の結果を受けて、運転を再開してください。"); rb.push("運転再開"); }
        if (!parts.length) return;
        let lines = this.order3(t, parts.join(""), rb.join("、"));
        // 旅客列車の行先・種別の変更は、車掌に車内放送を頼む
        if (t.type !== "回送" || toDeadhead) {
            lines = lines.concat(this.conductorCall(t, toDeadhead
                ? `${cmd.dest || "次の停車駅"}でお客様にお降りいただくよう、車内放送をお願いします。`
                : "行先・種別の変更について、車内放送をお願いします。"));
        }
        add(toDeadhead ? "回送" : (shortened ? "打ち切り" : (destChanged ? "行先変更" : "種別変更")), title, level, lines.concat(calls));
        function here2(x) { return x.st ? radioSt(x.st) + "駅" : "次の停車駅"; }
    }

    // ============================================================ 自動の運転整理 (運転指令ログから)
    onBanner(msg) {
        if (!msg || !/【(運転整理|運休|種別変更|入区手配|返却回送|工場|自動再開)】/.test(msg)) return;
        if (this.queue.length > 60) return;
        this.queue.push({ msg: msg, at: this.now() });
    }

    /** 運転指令ログの行から、その列車を探す */
    trainsIn(msg) {
        const g = this.game, out = [];
        const re = /([回臨試]?\d{2,5}[A-Z]{0,2})/g;
        let m;
        while ((m = re.exec(msg))) {
            const tok = m[1];
            if (!/[A-Z]$/.test(tok) && !/^[回臨試]/.test(tok)) continue;    // 時刻・駅数などの数字は除く
            const digits = tok.replace(/\D/g, "");
            const t = g.trains.find(x => x.state !== "finished" && x.trainNo &&
                                         (x.trainNo === tok || x.trainNo.replace(/\D/g, "") === digits && x.trainNo.slice(-1) === tok.slice(-1)));
            if (t && out.indexOf(t) < 0) out.push(t);
        }
        return out;
    }

    /** 溜めた運転指令ログの行を交信にする (行先などが書き換わったあとで読む) */
    drain() {
        const q = this.queue;
        this.queue = [];
        q.forEach(item => {
            const msg = item.msg;
            const kind = (msg.match(/【([^】]+)】/) || [])[1] || "運転整理";
            const body = msg.replace(/^.*?【[^】]+】\s*/, "");
            const why = (body.match(/([^、。]{2,40}?)のため/) || [])[1] || "";
            this.trainsIn(msg).slice(0, 2).forEach(t => this.fromAdjust(t, kind, body, why));
        });
    }

    fromAdjust(t, kind, body, why) {
        const no = t.trainNo || "";
        const st = (typeof commStationName === "function") ? commStationName(this.game, t) : null;
        const reason = why ? why + "のため" : "運転整理のため";
        let k = "運転整理", title = "", text = "", rb = "", level = "important", extra = [];
        if (kind === "運休" || /運休/.test(body)) {
            k = "運休"; title = "運休";
            text = `${no} は、${reason}${st ? st + "駅" : "次の停車駅"}で運転を打ち切り、以降は運休とします。お客様を降ろしたのち、回送扱いとします。`;
            rb = `${st ? st + "駅" : "次の停車駅"}で打ち切り、以降運休、回送扱い`;
        } else if (t.type === "回送" || /回送/.test(body)) {
            k = "回送"; title = (t.dest ? t.dest + "駅止まり・" : "") + "回送";
            text = `${no} は、${reason}${t.dest || "次の停車駅"}駅止まりとし、その後回送扱いとします。`;
            rb = `${t.dest || ""}駅止まり、その後回送`;
        } else if (kind === "種別変更" || /種別|普通に|快速に|各駅停車/.test(body)) {
            k = "種別変更"; title = "種別変更 → " + t.type;
            text = `${no} は、${reason}${st ? st + "駅" : "次の停車駅"}から ${t.type} に種別を変更します。${t.dest}行き、停車駅に注意してください。`;
            rb = `${t.type} に種別変更、${t.dest}行き`;
            extra = this.conductorCall(t, "種別変更の車内放送をお願いします。");
        } else if (/折り返|止まり|行先|打ち切|延長|入区/.test(body)) {
            k = /打ち切/.test(body) ? "打ち切り" : "行先変更";
            title = (t.dest || "") + "行きに変更";
            text = `${no} は、${reason}${t.dest}駅止まりとします。${/折り返/.test(body) ? t.dest + "駅で折り返し運転となります。" : ""}${/入区/.test(body) ? "到着後は入区とします。" : ""}`;
            rb = `${t.dest}駅止まり${/折り返/.test(body) ? "、折り返し" : ""}`;
            extra = this.conductorCall(t, `行先が ${t.dest} に変わりました。車内放送をお願いします。`)
                .concat(this.stationCall(t.dest, `${no} は運転整理で当駅止まりになりました。乗り換えのご案内をお願いします。`));
        } else if (kind === "自動再開") {
            k = "運転再開"; title = "運転再開"; level = "info";
            text = `${no} は、点検の結果、運転に支障がないため運転を再開してください。`;
            rb = "運転再開";
        } else {
            title = kind; level = "info";
            text = `${no} は、${body.replace(/^.*?(のため、?)/, "").slice(0, 80)}`;
            rb = "了解、指示どおり運転";
        }
        this.add(t, { kind: k, title: title, level: level, src: "自動 (運転整理)", key: "adj:" + k + ":" + (t.dest || ""),
                      lines: this.order3(t, text, rb).concat(extra) });
    }

    // ============================================================ 止められた列車の状況報告
    scan() {
        const g = this.game, now = this.now();
        if (now < this.nextScan) return;
        this.nextScan = now + RADIO_SCAN_SEC;
        if (this.queue.length) this.drain();
        for (const t of g.trains) {
            if (t.state !== "holding" || !t.trainNo) continue;
            let why = "";
            try { why = (typeof dutyHoldReason === "function") ? dutyHoldReason(g, t) : ""; } catch (e) { why = ""; }
            const radio = /防護無線/.test(why), susp = /見合わせ/.test(why);
            if (!radio && !susp) continue;
            const where = commWhere(g, t);
            const inc = (g.incidents && g.incidents.active || [])[0];
            const place = inc ? inc.place : "";
            const name = inc && inc.type ? inc.type.name : "輸送障害";
            const crew = radioCrewName(t);
            const lines = radio ? [
                { role: "crew", who: crew, text: `指令、こちら ${crew}です。防護無線を受信し、${where}に停車しました。どうぞ。` },
                { role: "cmd", who: "指令", text: `${crew}、${RADIO_CENTER}です。${place ? place + "で" + name + "が発生し、" : ""}防護無線が発報されています。指令の指示があるまで、その場で待機してください。お客様へのご案内をお願いします。どうぞ。` },
                { role: "crew", who: crew, text: `${crew}、${where}で待機、指示あるまで発車見合わせ、了解しました。` }
            ] : [
                { role: "crew", who: crew, text: `指令、こちら ${crew}です。${where}で、前方の運転見合わせのため停車しています。どうぞ。` },
                { role: "cmd", who: "指令", text: `${crew}、${RADIO_CENTER}です。${place ? place + "の" + name + "のため、" : ""}前方区間は運転を見合わせています。再開の見込みが立ちしだい連絡します。そのまま待機してください。どうぞ。` },
                { role: "crew", who: crew, text: `${crew}、${where}で待機、了解しました。車内に案内します。` }
            ];
            this.add(t, { kind: radio ? "防護無線" : "見合わせ", title: radio ? "防護無線による停車" : "運転見合わせで停車",
                          level: radio ? "critical" : "important", src: "現場", key: (radio ? "radio:" : "susp:") + (inc ? inc.id : ""),
                          lines: lines });
        }
    }

    // ============================================================ 共有 (従側の画面)
    snapshot() {
        const out = {};
        // 新しく交信のあった列車から順に、上限つきで写す
        const ids = this.order.slice(-200);
        ids.forEach(id => {
            const th = this.byTrain[id];
            if (th && th.ex.length) out[id] = { id: th.id, nos: th.nos.slice(), fleet: th.fleet.slice(), ex: th.ex.slice(-20) };
        });
        return { byTrain: out, noIdx: Object.assign({}, this.noIdx) };
    }
    load(s) {
        if (!s || !s.byTrain) return;
        this.byTrain = s.byTrain;
        this.order = Object.keys(s.byTrain);
        this.noIdx = s.noIdx || {};
    }
}

/** その列車がいま走っている線区名 */
function radioLineOf(game, t) {
    try {
        const idx = (typeof commStationIdx === "function") ? commStationIdx(game, t) : undefined;
        return recLineName(t.trackId || "", idx);
    } catch (e) { return ""; }
}

/** その画面の交信の記録 (無ければ作る) */
function radioOf(game) {
    if (!game) return null;
    if (!game.radioLog) game.radioLog = new TrainRadio(game);
    return game.radioLog;
}

/** 交信の行を、画面で読む形にする (チャット風の吹き出し) */
function radioExchangeHtml(ex, opt) {
    const esc = (typeof escapeLogHtml === "function") ? escapeLogHtml : recEsc;
    const o = opt || {};
    const lv = { critical: "緊急", important: "重要", info: "通常" }[ex.level] || "通常";
    return `<div class="rd-ex rd-${esc(ex.level)}">` +
        `<div class="rd-ex-head"><span class="rd-time">${esc(recClock(ex.at))}</span>` +
        `<span class="rd-kind">${esc(ex.kind)}</span>` +
        (o.showNo && ex.no ? `<b class="rd-no">${esc(ex.no)}</b>` : "") +
        `<span class="rd-title">${esc(ex.title || "")}</span>` +
        `<span class="rd-src">${esc(ex.src || "")}・${lv}</span>` +
        (ex.where ? `<span class="rd-where">${esc(ex.where)}</span>` : "") + `</div>` +
        ex.lines.map(l =>
            `<div class="rd-line rd-${esc(l.role)}">` +
            // 一連の交信 (時間をかけて続くもの) は、行ごとの時刻も添える
            (l.at !== undefined && l.at - ex.at >= 60 ? `<span class="rd-lt">${esc(recClock(l.at))}</span>` : "") +
            `<span class="rd-who">${esc(l.who)}</span>` +
            `<span class="rd-text">${esc(l.text)}</span></div>`).join("") +
        `</div>`;
}

/* ================================================================== 指令連絡の記録の整理

   ■ 何が困っていたか
     記録の「指令連絡」には、当務の指令員がその場で裁いた細かい連絡 (続行間隔の照会・
     出区の可否など) も全部並び、同じ列車・同じ用件の連絡が何度も出て、
     判断の要った連絡や輸送障害に関わる連絡が埋もれていた。
   ■ いまの形
     ・重要度で絞る (既定は「要判断」以上。細かい連絡は「すべて」で見られる)
     ・同じ列車 (列車が無ければ同じ発信元) の同じ用件が 15分以内に続いたら1件にまとめる (×回数)
     ・輸送障害の対応中に、その障害の列車から来た連絡は障害ごとにまとめる
     ・指令が自分で出した指示の列車無線 (指令の操作) も、種類「列車無線」として並べる
     ・線区・種類・重要度で絞り込める */
const REC_MERGE_SEC = 900;

function recCommLineOf(r) { return r.line || ""; }

/**
 * 整理した指令連絡の一覧。
 *   opt.level … "critical" / "important" (既定) / "all"
 *   opt.line  … 線区名 ("" ですべて)
 *   opt.type  … 種類 (LOG_SOURCES のキー、"radio" で列車無線、"" ですべて)
 * 戻り値: { groups:[{ key, kind:"incident"|"train"|"single"|"radio", title, at, last, level, items, count, trainNos, line, cat }],
 *           raw, shown, lines:[線区名], types:[種類] }
 */
function recCuratedComms(game, opt) {
    const o = opt || {};
    const R = game.records;
    const raw = R ? R.comms : [];
    const rank = { minor: 0, important: 1, critical: 2 };
    const minRank = o.level === "all" ? 0 : (o.level === "critical" ? 2 : 1);
    const lines = {}, types = {};
    const incs = R ? R.incidents : [];
    const groups = [], byKey = {};
    // 古い順に見て、まとめていく
    raw.slice().reverse().forEach(r => {
        if (r.line) lines[r.line] = true;
        if (r.cat) types[r.cat] = true;
        if ((rank[r.level] || 0) < minRank) return;
        if (o.line && recCommLineOf(r) !== o.line) return;
        if (o.type && o.type !== r.cat) return;
        // 輸送障害の対応中に、その障害の列車から来た連絡
        const inc = r.trainNo ? incs.find(i => r.at >= i.startedAt && r.at <= (i.endedAt || 1e12) &&
                                             i.trainNos && i.trainNos.indexOf(r.trainNo) >= 0) : null;
        let key, kind, title;
        if (inc) { key = "inc:" + inc.id; kind = "incident"; title = `${inc.no} ${inc.name} ${inc.place}`; }
        else { key = "c:" + (r.trainNo || r.from) + "|" + r.title; kind = "train"; title = r.title; }
        let gp = byKey[key];
        if (gp && kind !== "incident" && r.at - gp.last > REC_MERGE_SEC) gp = null;     // 間が空いたら別件
        if (!gp) {
            gp = { key: key + "|" + r.at, kind: kind, title: title, at: r.at, last: r.at, level: r.level,
                   items: [], count: 0, trainNos: [], line: recCommLineOf(r), cat: r.cat };
            byKey[key] = gp;
            groups.push(gp);
        }
        gp.items.push(r);
        gp.count++;
        gp.last = r.at;
        if ((rank[r.level] || 0) > (rank[gp.level] || 0)) gp.level = r.level;
        if (r.trainNo && gp.trainNos.indexOf(r.trainNo) < 0) gp.trainNos.push(r.trainNo);
    });
    groups.forEach(gp => { if (gp.kind === "train" && gp.count === 1) gp.kind = "single"; });
    // 指令が自分で出した指示の列車無線
    const rl = game.radioLog;
    if (rl && (!o.type || o.type === "radio")) {
        rl.all(300).forEach(x => {
            if (x.line) lines[x.line] = true;
            if (x.src !== "指令" && !x.dlg) return;     // dlg … 事象ごとの一連の交信 (js/32c-radio-desk.js)
            if (o.line && x.line !== o.line) return;
            const lvRank = x.level === "critical" ? 2 : (x.level === "important" ? 1 : 0);
            if (lvRank < minRank && o.level !== "all") return;
            groups.push({ key: "radio:" + x.id, kind: "radio", title: x.title || x.kind, at: x.at, last: x.at,
                          level: x.level === "info" ? "minor" : x.level, items: [], radio: x, count: 1,
                          trainNos: x.no ? [x.no] : [], line: x.line, cat: "radio" });
        });
    }
    types.radio = true;
    // 全体連絡と関係箇所 (保線区・施設指令など) との交信 (js/32c-radio-desk.js)
    if (rl && rl.broadcasts && (!o.type || o.type === "broadcast")) {
        rl.broadcasts.forEach(b => {
            if (b.line) lines[b.line] = true;
            if (o.line && b.line && b.line !== o.line) return;
            if (minRank === 2 && b.level !== "critical") return;
            // 既定 (要判断以上) では、全体連絡は全部、関係箇所・作業との交信は要判断以上だけ
            if (minRank === 1 && b.scope !== "全体" && b.level === "info") return;
            groups.push({ key: "bc:" + b.id, kind: b.scope === "全体" ? "broadcast" : "field", title: b.title || b.kind, at: b.at,
                          last: b.lines.length ? b.lines[b.lines.length - 1].at : b.at,
                          level: b.level === "info" ? "minor" : b.level, items: [], radio: b, count: 1,
                          trainNos: [], line: b.line || "", cat: "broadcast" });
        });
    }
    types.broadcast = true;
    groups.sort((a, b) => b.last - a.last);
    return { groups: groups, raw: raw.length, shown: groups.length,
             lines: Object.keys(lines).sort(), types: Object.keys(types) };
}

/** 種類の呼び名 */
function recCommTypeName(k) {
    if (k === "radio") return "列車無線 (指令の指示)";
    if (k === "broadcast") return "全体連絡・関係箇所";
    return (typeof LOG_SOURCES !== "undefined" && LOG_SOURCES[k]) ? LOG_SOURCES[k].tag : k;
}

/** 絞り込みの欄 (両方の画面で使う)。attr は select に付ける属性の頭 */
function recCommFilterHtml(cur, list, attr) {
    const esc = (typeof escapeLogHtml === "function") ? escapeLogHtml : recEsc;
    const c = cur || {};
    const sel = (name, opts) => `<select ${attr}="${name}">` + opts.map(([v, l]) =>
        `<option value="${esc(v)}"${(c[name] || "") === v ? " selected" : ""}>${esc(l)}</option>`).join("") + `</select>`;
    return `<div class="rec-filter">` +
        sel("level", [["important", "要判断以上"], ["critical", "緊急のみ"], ["all", "すべて (細かい連絡も)"]]) +
        sel("line", [["", "全線区"]].concat(list.lines.map(l => [l, l]))) +
        sel("type", [["", "全種類"]].concat(list.types.map(t => [t, recCommTypeName(t)]))) +
        `<span class="rec-filter-n">${list.shown}件 (記録 ${list.raw}件から整理)</span></div>`;
}

/** 整理した1件を HTML に (open なら中身も) */
function recCommGroupHtml(gp, open, dataAttr) {
    const esc = (typeof escapeLogHtml === "function") ? escapeLogHtml : recEsc;
    const lvLabel = { critical: "緊急", important: "要判断", minor: "連絡" }[gp.level] || "連絡";
    const kindLabel = { incident: "輸送障害", train: "同じ用件", single: "", radio: "列車無線", broadcast: "全体連絡", field: "関係箇所" }[gp.kind];
    const first = gp.items[0];
    const lastItem = gp.items[gp.items.length - 1];
    const ans = lastItem && lastItem.answer ? "→ " + lastItem.answer : (gp.radio ? "" : "応答待ち");
    const head = `<button class="rec-g-row" ${dataAttr}="${esc(gp.key)}">` +
        `<span class="rec-g-time">${esc(recClock(gp.at))}${gp.last - gp.at >= 60 ? "〜" + esc(recClock(gp.last)) : ""}</span>` +
        `<span class="rec-g-lv rec-g-lv-${esc(gp.level)}">${lvLabel}</span>` +
        (kindLabel ? `<span class="rec-g-kind">${kindLabel}</span>` : "") +
        `<span class="rec-g-title">${esc(gp.title)}${gp.trainNos.length ? " <b>" + esc(gp.trainNos.slice(0, 4).join("・")) + (gp.trainNos.length > 4 ? "…" : "") + "</b>" : ""}</span>` +
        (gp.count > 1 ? `<span class="rec-g-n">×${gp.count}</span>` : "") +
        `<span class="rec-g-ans">${esc(ans)}</span>` +
        `<span class="rec-g-line">${esc(gp.line || "")}</span></button>`;
    if (!open) return `<div class="rec-g rec-g-${esc(gp.level)}">${head}</div>`;
    let body;
    if (gp.radio) {
        body = radioExchangeHtml(gp.radio, { showNo: true });
    } else {
        body = gp.items.map(r =>
            `<div class="rec-g-item"><div class="rec-g-meta">${esc(recClock(r.at, true))} ${esc(r.from)}` +
            `${r.where ? " / " + esc(r.where) : ""}${r.trainNo ? " / " + esc(r.trainNo + " " + (r.trainType || "") + " " + (r.trainDest || "") + "行き") : ""}` +
            ` / ${esc(r.answeredBy || r.status)}${r.responseSec !== null && r.responseSec !== undefined ? " " + Math.round(r.responseSec) + "秒" : ""}</div>` +
            (r.timeline || []).map(x => `<div class="rd-line rd-${/指令/.test(x.who || "") ? "cmd" : "crew"}">` +
                `<span class="rd-who">${esc(x.who || "")}</span><span class="rd-text">${esc(x.text)}</span></div>`).join("") +
            `</div>`).join("");
    }
    return `<div class="rec-g rec-g-${esc(gp.level)} is-open">${head}<div class="rec-g-body">${body}</div></div>`;
}

/* ================================================================== 既存の仕組みに重ねる */
(function () {
    // 指令の操作 (どの画面から出しても、指令連絡の答えでも、ここを通る)
    const baseApply = GameSystem.prototype.applyCommand;
    GameSystem.prototype.applyCommand = function (cmd) {
        const rl = radioOf(this);
        let b = null;
        try { b = rl ? rl.before(cmd) : null; } catch (e) { b = null; }
        const r = baseApply.call(this, cmd);
        try { if (rl && b) rl.onCommand(cmd, r, b); } catch (e) { console.error("列車無線の記録に失敗しました", e); }
        return r;
    };

    // 毎Tick (編成の行路の記録と同じところ)。止められた列車の見回りと、溜めた運転整理の処理
    const baseDuty = DutyLog.prototype.update;
    DutyLog.prototype.update = function () {
        const r = baseDuty.call(this);
        const g = this.game;
        if (!(g.bus && !g.bus.isHost)) { try { radioOf(g).scan(); } catch (e) { console.error(e); } }
        return r;
    };

    if (typeof OpsRecords !== "function") return;
    const R = OpsRecords.prototype;

    // 運転指令ログの自動の運転整理
    const baseBanner = R.onBanner;
    R.onBanner = function (msg, cls) {
        const r = baseBanner.call(this, msg, cls);
        const rl = radioOf(this.game);
        if (rl) rl.onBanner(msg);
        return r;
    };

    // 指令連絡: 現場からの連絡 (線区も控える)
    const baseRaised = R.commRaised;
    R.commRaised = function (p, scene, lvInfo) {
        const rec = baseRaised.call(this, p, scene, lvInfo);
        const t = p._ctx && p._ctx.train;
        if (rec && t) rec.line = radioLineOf(this.game, t);
        const rl = radioOf(this.game);
        if (rl && t && p.level !== "minor") {
            const role = /車掌/.test(p.from) ? "conductor" : (/運転士|機関士/.test(p.from) ? "crew" : "station");
            const lead = role === "station" ? `指令、こちら${p.from}です。` : `指令、こちら ${p.from}です。`;
            p._radio = rl.add(t, { kind: "指令連絡", title: p.title, level: p.level === "critical" ? "critical" : "important",
                                   src: "現場", lines: [{ role: role, who: p.from, text: lead + p.text + " どうぞ。" }] });
        } else if (rl && t) {
            // 細かい連絡は1行だけ (当務の指令員が裁いたもの)
            p._radio = rl.add(t, { kind: "照会", title: p.title, level: "info", src: "現場", key: "minor:" + p.title,
                                   lines: [{ role: /車掌/.test(p.from) ? "conductor" : "crew", who: p.from, text: p.text }] });
        }
        return rec;
    };
    const baseFollow = R.commFollow;
    R.commFollow = function (p, kind, text) {
        baseFollow.call(this, p, kind, text);
        const rl = radioOf(this.game);
        if (rl && p._radio && text) rl.append(p._radio, [{ role: /車掌/.test(p.from) ? "conductor" : "crew", who: p.from,
                                                          text: (kind === "催促" ? "指令、応答願います。" : "") + text + " どうぞ。" }]);
    };
    const baseResolved = R.commResolved;
    R.commResolved = function (p, opt, byOther, quiet) {
        baseResolved.call(this, p, opt, byOther, quiet);
        const rl = radioOf(this.game);
        if (!rl || !p._radio || !opt) return;
        rl.append(p._radio, quiet
            ? [{ role: "cmd", who: "指令", text: `了解。${opt.reply || ""}` }]
            : [{ role: "cmd", who: "指令", text: `${p.from}、${RADIO_CENTER}です。${opt.reply || opt.label}。どうぞ。` },
               { role: /車掌/.test(p.from) ? "conductor" : "crew", who: p.from, text: `${p.from}、${opt.label}、了解しました。` },
               { role: "cmd", who: "指令", text: "復唱よし。以上。" }]);
    };

    // 輸送障害: 当該列車 (無ければ発見した列車) の乗務員との交信
    const baseCrew = R.emitCrew;
    R.emitCrew = function (inc, rec, ratio) {
        const n0 = rec.crewLog.length;
        baseCrew.call(this, inc, rec, ratio);
        const fresh = rec.crewLog.slice(n0);
        const t = inc.train || (rec.finder ? this.game.trains.find(x => x.trainNo === rec.finder.trainNo && x.state !== "finished") : null);
        const rl = radioOf(this.game);
        // 事象ごとの一連の交信 (js/32c-radio-desk.js) を流している障害は、定型を重ねない
        if (!rl || !t || !fresh.length || (rl.muteInc && rl.muteInc[inc.id])) return;
        const lines = fresh.map(c => ({ role: /指令/.test(c.who) ? "cmd" : /車掌/.test(c.who) ? "conductor" : /運転士|機関士/.test(c.who) ? "crew" : "station",
                                        who: c.who, text: c.text }));
        if (!rec._radio) {
            rec._radio = rl.add(t, { kind: "輸送障害", title: `${rec.no} ${rec.name}`, level: "critical", src: "現場", lines: lines });
        } else rl.append(rec._radio, lines);
    };

    // 従側の画面へ写す
    const baseSnap = R.snapshot;
    R.snapshot = function () {
        const s = baseSnap.call(this);
        try { s.radio = this.game.radioLog ? this.game.radioLog.snapshot() : null; } catch (e) { s.radio = null; }
        return s;
    };
    const baseLoad = R.load;
    R.load = function (snap) {
        baseLoad.call(this, snap);
        if (snap && snap.radio) radioOf(this.game).load(snap.radio);
    };
})();

/* 指令連絡の答えで出した指示は、その連絡の交信の続きに書く (呼び出しを二重にしない) */
(function () {
    if (typeof CommSystem !== "function") return;
    const baseResolve = CommSystem.prototype.resolve;
    CommSystem.prototype.resolve = function (p, key, byOther, quiet) {
        const rl = radioOf(this.game);
        const prev = rl ? rl.curComm : null;
        if (rl) rl.curComm = (p && p._radio) ? p._radio : null;
        try { return baseResolve.call(this, p, key, byOther, quiet); }
        finally { if (rl) rl.curComm = prev; }
    };
})();
