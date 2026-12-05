/* Super-TID の「編成検索・行路表」。

   ■ 何をする画面か
     編成を選ぶと、その編成の
       ・形式・両数・所属・備考         (js/02-fleet-data.js の在籍表)
       ・いまどこに居るか               (運用中の列車 / 留置場)
       ・その日の行路 (仕業のつながり)   (js/30-duty-log.js の記録)
     を出す。実際の行路表 (仕業表) と同じ読み方ができる。

   ■ 編成の選び方
     一覧 (プルダウン) から選びます。在籍は400本を超えるので、
       ・「所属 形式」ごとの見出し (optgroup) でまとめる
       ・編成番号は W1 → W2 → … → W10 の順に並べる (文字の順ではない)
       ・絞り込み欄に文字を入れると一覧がその場で短くなる
         (編成番号でも「223系」「網干」のような形式・所属でも引ける)
     一覧の中身は在籍表から作ります。画面側に編成番号を書き写すと、
     車両の増減に付いていけなくなるためです。

   ■ 作り話をしない
     列車番号・始発駅・終着駅・時刻は、すべてシミュレーションで
     実際に起きたことの記録から出しています。
     在籍表に無い編成番号は「該当なし」と出します。
     まだ動いていない編成は、行路の欄に「記録なし」と出します。

   ■ 記録が始まる前のこと
     このシミュレーターは 04:00 から始まるので、行路もそこからになります。
*/

class TidDuty {
    constructor(game) {
        this.game = game;
        this.filter = "";
        this.selected = null;     // いま開いている編成 (fullId)
        this.open = false;
        this.bind();
        this.fillSelect();
    }

    el(id) { return document.getElementById(id); }

    bind() {
        const on = (id, ev, fn) => {
            const e = this.el(id);
            if (e) e.addEventListener(ev, fn);
        };
        on("tid-duty-open", "click", () => this.toggle(true));
        on("tid-duty-close", "click", () => this.toggle(false));
        // 一覧から選ぶ
        on("tid-duty-sel", "change", () => {
            const v = this.el("tid-duty-sel").value;
            this.listing = false; this.trainNo = null;
            if (!v) { this.selected = null; this.render(); return; }
            this.selected = v;
            this.render();
        });
        // 絞り込み (入れたそばから一覧を短くする)
        on("tid-duty-q", "input", () => this.applyFilter());
        on("tid-duty-q", "keydown", (e) => { if (e.key === "Enter") this.pickFirst(); });
        on("tid-duty-go", "click", () => this.pickFirst());
        on("tid-duty-clear", "click", () => {
            const q = this.el("tid-duty-q");
            if (q) q.value = "";
            this.applyFilter();
        });
        // 線路図で選んでいる列車の編成をそのまま引く
        on("tid-duty-cur", "click", () => this.fromSelectedTrain());
        // 行路表の列車番号を押すと、その列車の運転の記録 (着発・経路・遅れ・抑止) を出す
        on("tid-duty-body", "click", (e) => {
            const pick = (sel) => (e.target.closest ? e.target.closest(sel) : null);
            const b = pick("[data-duty-train]");
            if (b) { this.showTrain(b.getAttribute("data-duty-train")); return; }
            // 一覧から編成を開く
            const f = pick("[data-duty-fleet]");
            if (f) { this.openFleet(f.getAttribute("data-duty-fleet")); return; }
            // 線路図でその列車を選んで、その場所まで動かす
            const j = pick("[data-duty-jump]");
            if (j) { this.jumpToTrain(j.getAttribute("data-duty-jump")); return; }
            const back = pick("[data-duty-back]");
            if (back) { this.trainNo = null; this.render(); return; }
            const bl = pick("[data-duty-tolist]");
            if (bl) { this.trainNo = null; this.listing = true; this.render(); }
        });
        // 検索の種類・状態の絞り込み・一覧・簡易表示・印刷
        on("tid-duty-list", "click", () => this.showList());
        on("tid-duty-state", "change", () => { if (this.listing || this.el("tid-duty-state").value) this.showList(); });
        on("tid-duty-mode", "change", () => {
            const m = this.el("tid-duty-mode").value, q = this.el("tid-duty-q");
            const ph = { fleet: "絞り込み (例 W / ホシ / 223系 / 網干)", train: "列車番号 (例 1234M / 回)",
                         station: "駅・留置場 (例 大阪 / 宮原操)", note: "車両番号・備考 (例 308 / 弱冷車)" };
            if (q) q.placeholder = ph[m] || ph.fleet;
        });
        on("tid-duty-compact", "click", () => {
            this.compact = !this.compact;
            const p = this.el("tid-duty");
            if (p) p.classList.toggle("is-compact", this.compact);
        });
        on("tid-duty-print", "click", () => {
            const p = this.el("tid-duty");
            if (p) p.classList.add("is-compact");
            try { if (typeof window !== "undefined" && window.print) window.print(); } catch (x) { /* 印刷できない環境 */ }
            if (p && !this.compact) p.classList.remove("is-compact");
        });
    }

    /** 検索の種類 (編成番号・列車番号・現在駅・備考) と状態の絞り込み */
    searchMode() {
        const m = this.el("tid-duty-mode"), s = this.el("tid-duty-state");
        return { mode: (m && m.value) || "fleet", state: (s && s.value) || "" };
    }

    /** 当てはまる編成を、いまの状態つきで一覧にする */
    showList() {
        const q = this.el("tid-duty-q");
        this.filter = q ? q.value.trim() : "";
        this.trainNo = null;
        this.listing = true;
        this.render();
    }

    /** 一覧などから編成を開く */
    openFleet(id) {
        this.fromList = !!this.listing;
        this.trainNo = null;
        this.listing = false;
        this.selected = id;
        const sel = this.el("tid-duty-sel");
        if (sel) sel.value = id;
        this.render();
    }

    /** 線路図でその列車を選び、居る駅まで動かす */
    jumpToTrain(id) {
        const t = this.game.getTrain(id);
        if (!t) return;
        const ui = this.game.tidUI, r = this.game.tidRenderer;
        if (ui) ui.selectTrain(t.id);
        const st = dutyStationName(this.game, t).replace(/〜次駅間$/, "");
        if (r && r.scrollToStation && st) r.scrollToStation(st);
        if (ui && ui.notify) ui.notify(t.trainNo + " を線路図で選びました。");
    }

    /* ------------------------------------------------------------ 検索の結果の一覧 */
    renderList(e) {
        const esc = escapeLogHtml, sm = this.searchMode();
        const list = dutySearch(this.game, this.filter, sm.mode, sm.state, 150);
        const modeName = { fleet: "編成番号・形式・所属", train: "列車番号", station: "現在駅", note: "車両番号・備考" }[sm.mode];
        const head = '<div class="tid-duty-head"><b>検索の結果</b><span>' + esc(modeName) +
            (this.filter ? "「" + esc(this.filter) + "」" : "") + " / 状態: " + esc(DUTY_STATE_NAMES[sm.state] || "すべて") +
            " / " + list.length + (list.length >= 150 ? "本以上" : "本") + "</span></div>";
        if (!list.length) { e.innerHTML = head + '<p class="tid-empty">当てはまる編成はありません。</p>'; return; }
        const rows = list.map(x => {
            const t = x.st.train;
            const col = t ? (TID_TYPE_COLORS[trainColorKey(t)] || {}) : {};
            const now = t && t.state !== "in_depot"
                ? '<span class="tid-mini" style="background:' + (col.bg || "#666") + ";color:" + (col.text || "#fff") + '">' + esc(t.trainNo || "") + "</span> " +
                  esc(trainServiceLabel(t) + " " + (t.dest || "") + "行き")
                : (x.st.works ? esc((x.st.works.next || "")) : "");
            const delay = t && t.state !== "in_depot" && t.delayTime >= 60 ? Math.floor(t.delayTime / 60) + "分延" : "";
            return '<tr><td><button type="button" class="tid-btn tid-duty-fl" data-duty-fleet="' + esc(x.fullId) + '">' + esc(x.fullId) + "</button></td>" +
                "<td>" + esc(x.type) + " " + x.cars + "両</td>" +
                '<td><span class="tid-duty-st tid-duty-st-' + esc(x.st.state) + '">' + esc(x.st.label) + "</span></td>" +
                "<td>" + esc(x.st.where || "") + "</td><td>" + now + "</td><td>" + esc(delay) + "</td>" +
                "<td>" + (t && t.state !== "in_depot" ? '<button type="button" class="tid-btn" data-duty-jump="' + esc(t.id) + '">線路図</button>' : "") + "</td></tr>";
        }).join("");
        e.innerHTML = head + '<table class="tid-table tid-duty-table"><thead><tr><th>編成</th><th>形式</th><th>状態</th><th>場所</th>' +
            "<th>列車</th><th>遅れ</th><th></th></tr></thead><tbody>" + rows + "</tbody></table>";
    }

    toggle(v) {
        this.open = (v === undefined) ? !this.open : v;
        const p = this.el("tid-duty");
        if (p) p.classList.toggle("is-on", this.open);
        if (this.open) this.render();
    }

    // ============================================================ 編成の一覧
    /** 在籍表から一覧 (プルダウン) を作る */
    fillSelect() {
        const sel = this.el("tid-duty-sel");
        if (!sel) return;
        const groups = dutyFleetGroups(this.filter, this.game);
        const keep = this.selected;
        let n = 0;
        let html = '<option value="">' +
            (groups.length ? "編成を選んでください" : "該当する編成がありません") + "</option>";
        groups.forEach(g => {
            html += '<optgroup label="' + escapeLogHtml(g.label) + '">';
            g.items.forEach(v => {
                n++;
                html += '<option value="' + escapeLogHtml(v.fullId) + '">' +
                    escapeLogHtml(v.fullId) + "　" + v.cars + "両</option>";
            });
            html += "</optgroup>";
        });
        sel.innerHTML = html;
        // 絞り込みで消えていなければ、選んでいた編成をそのまま残す
        if (keep) sel.value = keep;

        const info = this.el("tid-duty-count");
        if (info) {
            info.textContent = this.filter
                ? n + " / " + dutyKnownFleets(this.game).length + " 本"
                : "在籍 " + dutyFleetCount() + " 本 ＋ 所属なし・専用編成など " + (dutyKnownFleets(this.game).length - dutyFleetCount()) + " 本";
        }
    }

    applyFilter() {
        const q = this.el("tid-duty-q");
        this.filter = q ? q.value.trim() : "";
        this.fillSelect();
    }

    /** 絞り込んだ一覧のいちばん上を選ぶ (検索ボタン / Enter) */
    pickFirst() {
        // 列車番号・現在駅・備考で探すとき、状態で絞るときは、当てはまる編成の一覧を出す
        const sm = this.searchMode();
        if (sm.mode !== "fleet" || sm.state) {
            const hit = dutySearch(this.game, this.el("tid-duty-q") ? this.el("tid-duty-q").value : "", sm.mode, sm.state, 2);
            if (hit.length === 1) { this.openFleet(hit[0].fullId); return; }
            this.showList();
            return;
        }
        this.listing = false;
        this.applyFilter();
        const groups = dutyFleetGroups(this.filter, this.game);
        if (!groups.length || !groups[0].items.length) {
            this.selected = null;
            this.setMessage("「" + this.filter + "」に当てはまる編成は在籍表にありません。" +
                "編成番号 (例: W1 / ホシW1 / S60) か、形式・所属 (例: 223系 / 網干) を入れてください。");
            return;
        }
        /* 絞り込みの文字とちょうど同じ編成があれば、それを優先する。
           (「W1」と入れたときに W1 ではなく W10 が選ばれないように) */
        const exact = dutyFindFleets(this.filter, 1, this.game)[0];
        this.selected = exact ? exact.fullId : groups[0].items[0].fullId;
        const sel = this.el("tid-duty-sel");
        if (sel) sel.value = this.selected;
        this.render();
    }

    /** 線路図で選んでいる列車の編成を引く */
    fromSelectedTrain() {
        const t = this.game.tidUI ? this.game.tidUI.selected() : null;
        if (!t) { this.setMessage("線路図で列車を選んでから押してください。"); return; }
        // 編成の付いていない列車も、列車の記録として出す
        if (!t.vehicles || !t.vehicles.length) { this.showTrain(t.trainNo); return; }
        this.trainNo = null;
        this.listing = false;
        const id = t.vehicles[0].fullId || t.vehicles[0].id;
        // 一覧から消えていると選べないので、絞り込みを解除してから合わせる
        const q = this.el("tid-duty-q");
        if (q) q.value = "";
        this.filter = "";
        this.fillSelect();
        this.selected = id;
        const sel = this.el("tid-duty-sel");
        if (sel) sel.value = id;
        this.render();
    }

    setMessage(m) {
        const e = this.el("tid-duty-body");
        if (e) e.innerHTML = '<p class="tid-empty">' + escapeLogHtml(m) + "</p>";
    }

    /** 1秒ごとに呼ばれる (開いているときだけ描き直す) */
    tick() { if (this.open && (this.selected || this.trainNo || this.listing)) this.render(); }

    /** 列車の運転の記録を出す */
    showTrain(no) {
        this.trainNo = no;
        this.render();
    }

    /* ------------------------------------------------------------ 列車の詳細
       js/30-duty-log.js の trackTrains が書き留めた記録から作る (作り話はしない)。 */
    renderTrain(e) {
        const game = this.game, esc = escapeLogHtml;
        const no = this.trainNo;
        const L = game.duty && game.duty.trainRecord ? game.duty.trainRecord(no) : null;
        const t = game.trains.find(x => x.trainNo === no && x.state !== "finished");
        const back = '<button class="tid-btn" data-duty-back="1" type="button">← 編成の行路へ戻る</button>';
        if (!L && !t) { e.innerHTML = back + '<p class="tid-empty">列車 ' + esc(no) + ' の記録はありません。</p>'; return; }
        const col = TID_TYPE_COLORS[t ? trainColorKey(t) : L.type] || {};
        const now = game.currentTime;
        let status = "運転を終えています";
        if (t) {
            const blk = (game.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
            const where = blk ? (blockStationName(blk) || commWhere(game, t)) : "—";
            const names = { running: "走行中", stopped: "停車中", holding: "停止 (" + dutyHoldReason(game, t) + ")",
                            waiting_start: "発車待ち", turning_back: "折り返し中", in_depot: "留置中" };
            const pl = trainPlatformLabel(game, t);
            status = esc(where) + " / " + esc(trainPrepText(t, now) || names[t.state] || t.state) + (pl ? " / " + esc(pl) : "");
        }
        const delayMin = Math.floor(((t ? t.delayTime : L.delay) || 0) / 60);
        const evs = L ? L.events : [];
        const rows = evs.map(ev => "<tr" + (ev.stop ? "" : ' class="is-pass"') + ">" +
            "<td>" + esc(ev.st) + "</td>" +
            "<td>" + (ev.stop ? esc(dutyTime(ev.arr)) : "") + "</td>" +
            "<td>" + (ev.stop ? (ev.dep === null ? "停車中" : esc(dutyTime(ev.dep))) : esc(dutyTime(ev.arr)) + " 通過") + "</td>" +
            "<td>" + esc(ev.plat || "") + "</td>" +
            "<td>" + (ev.delayMin ? ev.delayMin + "分延" : "") + "</td></tr>").join("");
        let ahead = "";
        if (t && t.state !== "in_depot") {
            const last = evs.length ? evs[evs.length - 1].st : null;
            /* ★着く見込みは js/38m-eta.js (実測の所要・待避・続行・抑止を見込む。利用者の指摘 ④ 2026-12)。無ければ aheadList */
            const eRows = (typeof etaTrainRows === "function") ? etaTrainRows(game, t).filter(r => r.name !== last) : null;
            if (eRows) ahead = eRows.map(r =>
                "<tr" + (r.stops ? "" : ' class="is-pass"') + "><td>" + esc(r.name) + "</td><td>" +
                (r.stops ? esc(dutyTime(r.at)) + "頃" + (r.platform ? " " + esc(platformText(r.platform)) : "") : "通過") + "</td><td>" +
                (r.term ? "終着" : esc(r.note)) + "</td></tr>").join("");
            else ahead = this.aheadList(t, last).map(r =>
                "<tr" + (r.stops ? "" : ' class="is-pass"') + "><td>" + esc(r.name) + "</td><td>" +
                (r.stops ? esc(dutyTime(r.at)) + "頃" : "通過") + "</td><td>" + (r.name === t.dest ? "終着" : "") + "</td></tr>").join("");
        }
        // 運転整理 (行先変更・種別変更・運休・打ち切り・回送) と、指令との交信 (js/32b-train-radio.js)
        const rl = game.radioLog;
        const th = rl ? (t ? rl.forTrainId(t.id) : null) || rl.forNo(no) || (L && rl.forTrainId(L.trainId)) : null;
        const exs = th ? th.ex.slice().reverse() : [];
        const ADJ = ["行先変更", "種別変更", "運休", "打ち切り", "回送", "抑止", "抑止解除", "発車指示", "番線変更", "運転再開", "防護無線", "見合わせ", "輸送障害"];
        const adj = exs.filter(x => ADJ.indexOf(x.kind) >= 0).map(x =>
            "<tr><td>" + esc(dutyTime(x.at)) + "</td><td>" + esc(x.kind) + "</td><td>" + esc(x.title || "") + "</td><td>" + esc(x.where || "") + "</td><td>" + esc(x.src || "") + "</td></tr>").join("");
        const nos = th && th.nos.length > 1 ? th.nos.join(" → ") : "";
        const jump = t && t.state !== "in_depot"
            ? '<button class="tid-btn" data-duty-jump="' + esc(t.id) + '" type="button">線路図でこの列車を表示</button>' : "";
        const holds = (L ? L.holds : []).slice().reverse().slice(0, 15).map(h =>
            "<tr><td>" + esc(dutyTime(h.at)) + "</td><td>" + esc(h.where || "") + "</td><td>" + esc(h.reason) + "</td><td>" +
            (h.until === null ? "継続中 " + Math.round((now - h.at) / 60) + "分" : Math.max(1, Math.round((h.until - h.at) / 60)) + "分") +
            "</td></tr>").join("");
        const route = L ? esc(L.start || "—") + " → " + esc((t ? t.dest : L.dest) || "—") : "—";
        const kv = (k, v) => '<div class="tid-kv"><span>' + k + "</span><b>" + v + "</b></div>";
        // 催しの臨時列車 (js/36-special-events.js)
        const special = (t && typeof isEventSpecialTrain === "function" && isEventSpecialTrain(t))
            ? (eventSpecialName(t) || "催し") : (L && L.special) || "";
        e.innerHTML = back + jump +
            '<div class="tid-duty-head"><span class="tid-mini" style="background:' + (col.bg || "#666") + ";color:" + (col.text || "#fff") + '">' +
            esc(no) + "</span><span>" + esc((special ? "臨時" : "") + (t ? trainServiceLabel(t) : L.type)) + "</span><span>" + route + "</span></div>" +
            (special ? kv("列車の種類", esc("臨時 (" + special + ") … 催しの臨時列車 (臨時列車番号 " + no + ")")) : "") +
            kv("現在", status) +
            kv("遅れ", delayMin ? delayMin + "分" : "定時") +
            (L && L.vehicles.length ? kv("編成", esc(L.vehicles.join("+"))) : "") +
            (t && t.serviceChange ? kv("運用の変更", esc(t.serviceChange.at + "で " + t.serviceChange.name + " " + t.serviceChange.dest + "行きに")) : "") +
            '<div class="tid-station-sub">着発の記録</div>' +
            (rows ? '<table class="tid-table tid-duty-table"><thead><tr><th>駅</th><th>着</th><th>発</th><th>番線</th><th>遅れ</th></tr></thead><tbody>' + rows + "</tbody></table>"
                  : '<p class="tid-empty">まだ駅に着いていません。</p>') +
            (ahead ? '<div class="tid-station-sub">これから (経路と着く見込み)</div><table class="tid-table tid-duty-table"><thead><tr><th>駅</th><th>着く見込み</th><th></th></tr></thead><tbody>' + ahead + "</tbody></table>" : "") +
            '<div class="tid-station-sub">止められた場所と理由 (抑止・信号・見合わせ)</div>' +
            (holds ? '<table class="tid-table tid-duty-table"><thead><tr><th>時刻</th><th>場所</th><th>理由</th><th>長さ</th></tr></thead><tbody>' + holds + "</tbody></table>"
                   : '<p class="tid-empty">止められたことはありません。</p>') +
            (nos ? kv("列車番号の移り変わり", esc(nos)) : "") +
            '<div class="tid-station-sub">運転整理・指令の措置</div>' +
            (adj ? '<table class="tid-table tid-duty-table"><thead><tr><th>時刻</th><th>内容</th><th></th><th>場所</th><th>出どころ</th></tr></thead><tbody>' + adj + "</tbody></table>"
                 : '<p class="tid-empty">運転整理・指令の措置はありません。</p>') +
            '<div class="tid-station-sub">指令との交信 (列車無線)</div>' +
            (exs.length ? '<div class="rd-list">' + exs.slice(0, 12).map(x => radioExchangeHtml(x)).join("") + "</div>" +
                          (exs.length > 12 ? '<p class="tid-empty">ほか ' + (exs.length - 12) + "件 (古いもの)</p>" : "")
                        : '<p class="tid-empty">この列車と指令との交信はありません。</p>');
    }

    /**
     * これから通る駅と着く見込み (停車・通過)。
     * ★線区・線路の境目を越えて、列車が実際に走る道筋でたどる (js/13-train-hold.js の trainRouteAhead。2026-10)
     * 戻り値: [{ name, at, stops }]
     */
    aheadList(t, last) {
        const game = this.game, now = game.currentTime;
        const list = trainRouteAhead(game, t, 40).filter(r => r.name !== last);
        const per = (typeof BLOCK_RUN_SEC !== "undefined" && BLOCK_RUN_SEC[t.type]) || 48;
        let sec = Math.max(0, t.timer || 0), prevBlocks = 0;
        return list.map(r => {
            const n = r.name;
            sec += (r.blocks - prevBlocks) * per; prevBlocks = r.blocks;
            let stops = false;
            try {
                const stObj = (STATION_MAP[n] !== undefined && STATIONS[STATION_MAP[n]] && STATIONS[STATION_MAP[n]].name === n)
                    ? STATIONS[STATION_MAP[n]] : { name: n };
                // その駅を走る線路で停車を判定する (宝塚線・東西線・湖西線で停車駅が違う)
                const v = Object.create(t); v.trackId = r.trackId;
                stops = n === t.dest || t.shouldStop.call(v, stObj);
            } catch (x) { stops = false; }
            const at = now + sec;
            if (stops) sec += 40;
            return { name: n, at: at, stops: stops };
        });
    }

    // ============================================================ 行路表
    render() {
        const e = this.el("tid-duty-body");
        if (!e) return;
        if (this.trainNo) { this.renderTrain(e); return; }
        if (this.listing) { this.renderList(e); return; }
        if (!this.selected) {
            e.innerHTML = '<p class="tid-empty">上の一覧から編成を選んでください。' +
                "（絞り込み欄に W / 223系 / 網干 などを入れると一覧が短くなります）</p>";
            return;
        }
        const info = dutyFindFleets(this.selected, 1, this.game)[0];
        if (!info) { this.setMessage("編成が見つかりません。"); return; }

        const game = this.game;
        const t = dutyTrainOf(game, info.fullId);
        const depot = t ? null : dutyDepotOf(game, info.fullId);
        const rows = game.duty ? game.duty.rowsOf(info.fullId) : [];

        // --- いまの状態
        let now;
        if (t && t.state === "in_depot") {
            now = "留置中（" + escapeLogHtml(t.startName || "") + "）" +
                  (t.trainNo ? " 次運用 " + escapeLogHtml(t.trainNo) : "");
        } else if (t) {
            const blks = game.trackMgr.blocks[t.trackId];
            const blk = blks ? blks[t.currBlockIndex] : null;
            const where = blk ? (blockStationName(blk) || "駅間") : "—";
            now = '<span class="tid-mini" style="background:' +
                  ((TID_TYPE_COLORS[trainColorKey(t)] || {}).bg) + ";color:" +
                  ((TID_TYPE_COLORS[trainColorKey(t)] || {}).text) + '">' +
                  escapeLogHtml(t.trainNo) + "</span> " +
                  escapeLogHtml(trainServiceLabel(t) + " " + (t.dest || "")) +
                  " / " + escapeLogHtml(where);
        } else if (depot) {
            now = "留置中（" + escapeLogHtml(depot) + "）運用に入っていません";
        } else {
            now = "在線していません";
        }

        // --- 状態・留置の場所・工場と検査 (js/04-depots.js の DepotYard / js/38j-works.js)
        const esc = escapeLogHtml;
        const st = dutyFleetIndex(game)[info.fullId] || { state: "none", label: "在線なし" };
        const yardName = (t && t.state === "in_depot") ? t.startName : depot;
        const spot = yardName ? dutyYardSpot(yardName, info.fullId) : null;
        const ins = dutyInspection(game, info.fullId);
        let extra = '<div class="tid-kv"><span>状態</span><b><span class="tid-duty-st tid-duty-st-' + esc(st.state) + '">' + esc(st.label) + "</span>" +
            (t && t.state !== "in_depot" && t.delayTime >= 60 ? " " + Math.floor(t.delayTime / 60) + "分延" : "") + "</b></div>";
        if (yardName) {
            extra += '<div class="tid-kv"><span>留置の場所</span><b>' + esc(yardName) +
                (spot ? " " + esc(spot.track) + "番 (" + (spot.of > 1 ? "前から" + spot.pos + "番目 / " + spot.of + "本" : "1本") + ")" : " (線の割り当ては構内図で確認)") + "</b></div>";
        }
        if (ins.works) {
            const w = ins.works;
            extra += '<div class="tid-kv"><span>工場</span><b>' + esc(((typeof WORKS_DEFS !== "undefined" && WORKS_DEFS[w.works]) ? WORKS_DEFS[w.works].name : w.works) + " " + w.kind + " " + w.state) +
                (w.prog ? " " + w.prog + "%" : "") + (w.next ? " / " + esc(w.next) : "") + (w.cause ? " / " + esc(w.cause) : "") + "</b></div>";
        }
        if (ins.insp) {
            const C = (typeof WORKS_CYCLE !== "undefined") ? WORKS_CYCLE[ins.insp.sys] : null;
            const left = C ? Math.max(0, Math.round(Math.min(C.major[1] - ins.insp.sinceMajor, C.full[1] - ins.insp.sinceFull))) : null;
            extra += '<div class="tid-kv"><span>検査</span><b>前回 ' + esc(ins.insp.lastKind || "") + " から " + Math.round(Math.min(ins.insp.sinceMajor, ins.insp.sinceFull)) + "日" +
                (left !== null ? " / 次の検査まで約" + left + "日" : "") + (ins.repair ? " / 修繕の手配あり" : "") + "</b></div>";
        } else if (ins.repair) {
            extra += '<div class="tid-kv"><span>検査</span><b>修繕の手配あり</b></div>';
        }

        // --- これからの予定 (いまの列車の終着の見込み・終着後・出区の予定。わかっているものだけ)
        let plan = "";
        const pr = (time, no, type, from, to, link) => '<tr class="is-plan"><td>' + esc(time) + "</td><td>" + esc(no) + "</td><td>" + esc(type) +
            "</td><td>" + esc(from) + "</td><td>" + esc(to) + '</td><td class="tid-duty-link">' + esc(link) + "</td></tr>";
        if (t && t.state !== "in_depot") {
            const ah = this.aheadList(t, null);
            const end = ah.find(r => r.name === t.dest);
            if (end) plan += pr(dutyTime(end.at) + "頃 着", t.trainNo || "", "(見込み)", "", t.dest, "終着の見込み");
            const act = { turnback: "折り返し", depot: "入区", remove: "線路図の外へ", in_depot_remove: "入区", wait_instruction: "指令の指示待ち",
                          stop_same_home: "同じホームで折り返し", stop_opposite_home: "反対のホームで折り返し", freight_turn: "機回し" }[t.nextAction];
            if (act) plan += pr("終着後", "", "(予定)", t.dest, "", act);
        } else if (t && t.state === "in_depot" && t.depotOutConfig) {
            const c = t.depotOutConfig;
            plan += pr((t.timer > 0 ? dutyTime(game.currentTime + t.timer) + "頃 " : "") + "出区", c.trainNo || t.trainNo || "", c.type || "", t.startName || "", c.dest || "", "出区の予定");
        }
        if (ins.works && ins.works.next && ["出場"].indexOf(ins.works.state) < 0) plan += pr("工場", "", "(予定)", "", "", ins.works.next);

        // --- 指令との交信 (この編成が入った列車のぶん。js/32b-train-radio.js)
        const fx = game.radioLog ? game.radioLog.forFleet(info.fullId) : [];

        // --- 行路表
        let table;
        if (!rows.length) {
            table = '<p class="tid-empty">この編成の行路はまだ記録されていません。' +
                    "（記録はシミュレーション開始の 04:00 からです）</p>";
        } else {
            const body = rows.map(r => {
                const no = r.kind === "depot" ? "（留置）" : (r.no || "—");
                const col = TID_TYPE_COLORS[r.type] || { bg: "#8A93A8", text: "#fff" };
                // 列車番号は押せる (その列車の着発・経路・遅れ・抑止を出す)
                const chip = r.kind === "depot"
                    ? '<span class="tid-mini tid-duty-rest">留置</span>'
                    : '<button type="button" class="tid-mini tid-duty-train" data-duty-train="' + escapeLogHtml(r.no || "") +
                      '" title="この列車の着発・経路・遅れ・抑止を見る" style="background:' + col.bg + ";color:" + col.text +
                      '">' + escapeLogHtml(no) + "</button>";
                const time = dutyTime(r.dep) + " – " + (r.arr === null ? "運転中" : dutyTime(r.arr));
                return "<tr>" +
                    "<td>" + escapeLogHtml(time) + "</td>" +
                    "<td>" + chip + "</td>" +
                    "<td>" + escapeLogHtml(r.type || "") + "</td>" +
                    "<td>" + escapeLogHtml(r.from || "—") + "</td>" +
                    "<td>" + escapeLogHtml(r.to || "—") + "</td>" +
                    '<td class="tid-duty-link">' + escapeLogHtml(r.link || "") + "</td>" +
                    "</tr>";
            }).join("");
            table =
                '<table class="tid-table tid-duty-table">' +
                "<thead><tr><th>時刻</th><th>列車番号</th><th>種別</th>" +
                "<th>始発</th><th>終着</th><th>つながり</th></tr></thead>" +
                "<tbody>" + body + plan + "</tbody></table>";
        }

        // --- 流れ (行路のつながりをひと目で)
        const flow = rows.filter(r => r.kind === "run").map(r =>
            "<li>" + escapeLogHtml(r.no || "—") + "： " +
            escapeLogHtml(r.from || "—") + " → " + escapeLogHtml(r.to || "—") +
            '<span class="tid-duty-t">' + dutyTime(r.dep) +
            (r.arr === null ? "〜運転中" : "〜" + dutyTime(r.arr)) + "</span></li>").join("");

        e.innerHTML =
            (this.fromList ? '<button class="tid-btn" data-duty-tolist="1" type="button">← 検索の結果へ</button>' : "") +
            (t && t.state !== "in_depot" ? '<button class="tid-btn" data-duty-jump="' + esc(t.id) + '" type="button">線路図でこの列車を表示</button>' : "") +
            '<div class="tid-duty-head">' +
                '<b class="tid-duty-id">' + escapeLogHtml(info.fullId) + "</b>" +
                "<span>" + escapeLogHtml(info.type) + " " + info.cars + "両</span>" +
                "<span>" + escapeLogHtml(info.base || "所属なし") + "</span>" +
            "</div>" +
            '<div class="tid-kv"><span>現在</span><b>' + now + "</b></div>" + extra +
            (info.notes ? '<div class="tid-note">' + escapeLogHtml(info.notes) + "</div>" : "") +
            '<div class="tid-station-sub">行路 (本日の運用・灰色の行はこれからの見込み)</div>' +
            table +
            (flow ? '<div class="tid-station-sub">運用のつながり</div>' +
                    '<ol class="tid-duty-flow">' + flow + "</ol>" : "") +
            '<div class="tid-station-sub">指令との交信 (この編成の列車)</div>' +
            (fx.length ? '<div class="rd-list">' + fx.slice(0, 8).map(x => radioExchangeHtml(x, { showNo: true })).join("") + "</div>" +
                         (fx.length > 8 ? '<p class="tid-empty">ほか ' + (fx.length - 8) + "件。列車番号を押すと列車ごとに見られます。</p>" : "")
                       : '<p class="tid-empty">この編成の列車と指令との交信はありません。</p>');
    }
}
