/* Super-TID の「総合指令」の画面 (仕組みは js/38y-command-center.js)。

   ■ 見え方
     ・見出しの「総合指令」ボタン … 未確認の緊急列車無線・緊急全体連絡の数 (赤)、判断待ちの数 (橙)
     ・線路図の上の帯 … 未確認の緊急 (緊急列車無線・緊急全体連絡) の最新1件。「確認」で消える
     ・線路図の右上のカード … 判断待ち (接続調整・旅客救済・急病人など)。答えるとその場で運行に効く。
                              期限までに答えなければ別の指令員が推奨どおりに処理する
     ・総合指令卓 (ボタンで開く) … 通信 (6系統) / 判断待ち / 未解決事項 / 事象・方針 / 予測 / 判断の記録
   ■ 通知音は鳴らさない (利用者の指示 2026-12)。重要度は色・点滅・並び順で分ける。
   ■ 確認済みの印は画面ごと (この画面の指令員のもの) に持ち、シミュレーションには送らない。 */

const TCC_TABS = [["comm", "通信"], ["dec", "判断待ち"], ["task", "未解決事項"], ["ev", "事象・方針"], ["cap", "運転本数"], ["fc", "予測"], ["log", "判断の記録"]];

class TidCenter {
    constructor(game) {
        this.game = game;
        this.tab = "comm";
        this.ch = "urgent";      // 通信の系統 (urgent = 緊急2系統)
        this.ackAt = {};         // 系統 → 確認した時刻
        this.ackItem = {};       // 通信の id → 確認した lastAt
        this.openItem = null;
        this.evSel = null;
        this.build();
    }
    esc(s) { return (typeof escapeLogHtml === "function") ? escapeLogHtml(s) : String(s == null ? "" : s); }
    view() { const c = this.game.center || (typeof centerOf === "function" ? centerOf(this.game) : null); return c ? c.view() : null; }

    build() {
        const ob = document.getElementById("tcc-open");
        if (ob) ob.addEventListener("click", () => this.toggle());
        const strip = document.getElementById("tcc-strip"), cards = document.getElementById("tcc-cards"), pane = document.getElementById("tcc-pane");
        if (!strip || !cards || !pane) return;
        const tabs = document.getElementById("tcc-tabs");
        if (tabs) tabs.innerHTML = TCC_TABS.map(([k, l]) => `<button class="tid-tab" data-tcc-tab="${k}">${l}<i data-tcc-n="${k}"></i></button>`).join("");
        // ボタンは描き直すたびに作り直すので、まとめて受ける
        const onClick = (e) => {
            const t = e.target.closest ? e.target.closest("[data-tcc-tab],[data-tcc-ch],[data-tcc-item],[data-tcc-ack],[data-tcc-ackall],[data-tcc-dec],[data-tcc-ev],[data-tcc-open]") : null;
            if (!t) { if (e.target.id === "tcc-close") this.toggle(false); return; }
            if (t.dataset.tccTab) { this.tab = t.dataset.tccTab; this.render(true); }
            else if (t.dataset.tccCh) { this.ch = t.dataset.tccCh; this.openItem = null; this.render(true); }
            else if (t.dataset.tccItem) { this.openItem = this.openItem === t.dataset.tccItem ? null : t.dataset.tccItem; this.ackOne(t.dataset.tccItem); this.render(true); }
            else if (t.dataset.tccAck) { this.ackOne(t.dataset.tccAck); this.render(true); }
            else if (t.dataset.tccAckall) { this.ackAll(t.dataset.tccAckall); this.render(true); }
            else if (t.dataset.tccDec) { this.decide(t.dataset.tccDec, t.dataset.key); }
            else if (t.dataset.tccEv) { this.evSel = t.dataset.tccEv; this.tab = "ev"; this.toggle(true); }
            else if (t.dataset.tccOpen) { this.tab = t.dataset.tccOpen; this.toggle(true); }
        };
        [strip, cards, pane].forEach(el => el.addEventListener("click", onClick));
    }
    toggle(on) {
        const p = document.getElementById("tcc-pane");
        if (!p) return;
        const show = on === undefined ? !p.classList.contains("is-open") : on;
        p.classList.toggle("is-open", show);
        this.render(true);
    }
    decide(id, key) {
        const r = this.game.dispatch({ name: "ccDecide", id: id, key: key, by: "指令" });
        if (this.game.tidUI && r) this.game.tidUI.notify(r.forwarded ? "指令を本体の画面へ送りました。" : (r.msg || ""));
        this._decSig = null;
        this.render(true);
    }
    ackOne(id) {
        const v = this.view(); if (!v) return;
        const it = v.feed.find(f => f.id === id);
        if (it) this.ackItem[id] = it.lastAt;
    }
    ackAll(ch) {
        const v = this.view(); if (!v) return;
        const keys = ch === "urgent" ? ["emg", "alert"] : (ch === "all" ? CC_CHANNELS.map(c => c.key) : [ch]);
        keys.forEach(k => { this.ackAt[k] = v.at; });
    }
    unread(it) {
        if (this.ackItem[it.id] !== undefined && this.ackItem[it.id] >= it.lastAt) return false;
        return it.lastAt > (this.ackAt[it.ch] || -1);
    }

    // ------------------------------------------------------------ 1秒ごと
    render(force) {
        const v = this.view();
        if (!v) return;
        const unread = {};
        v.feed.forEach(f => { if (this.unread(f)) unread[f.ch] = (unread[f.ch] || 0) + 1; });
        const urg = (unread.emg || 0) + (unread.alert || 0);
        const setB = (id, n) => { const b = document.getElementById(id); if (b) { b.textContent = n ? String(n) : ""; b.classList.toggle("is-on", n > 0); } };
        setB("tcc-badge-emg", urg);
        setB("tcc-badge-dec", v.decisions.length);
        const ob = document.getElementById("tcc-open");
        if (ob) ob.classList.toggle("is-alarm", urg > 0);
        this.renderStrip(v);
        this.renderCards(v);
        const pane = document.getElementById("tcc-pane");
        if (!pane || !pane.classList.contains("is-open")) return;
        pane.querySelectorAll("[data-tcc-tab]").forEach(b => b.classList.toggle("is-active", b.dataset.tccTab === this.tab));
        const nset = { dec: v.decisions.length, task: v.tasks.length, fc: v.forecast.filter(f => f.level !== "info").length, comm: urg };
        pane.querySelectorAll("[data-tcc-n]").forEach(i => { const n = nset[i.dataset.tccN]; i.textContent = n ? " " + n : ""; });
        // 開いた通信を読んでいるときは、内容が変わらなければ描き直さない (スクロールを保つ)
        const sig = this.tab + "|" + this.ch + "|" + this.openItem + "|" + this.evSel + "|" + v.feed.length + "|" + (v.feed.length ? v.feed[v.feed.length - 1].lastAt : 0) +
                    "|" + v.decisions.map(d => d.id).join(",") + "|" + Math.floor(v.at / 30);
        if (!force && sig === this._sig) { if (this.tab === "dec") this.tickBars(v); return; }
        this._sig = sig;
        const body = document.getElementById("tcc-body");
        const html = { comm: () => this.commHtml(v, unread), dec: () => this.decHtml(v, false), task: () => this.taskHtml(v),
                       ev: () => this.evHtml(v), cap: () => this.capHtml(v), fc: () => this.fcHtml(v), log: () => this.logHtml(v) }[this.tab];
        const st = body.scrollTop;
        try { body.innerHTML = html ? html() : ""; } catch (e) { console.error(e); body.innerHTML = '<p class="tid-empty">表示できませんでした。</p>'; }
        body.scrollTop = st;
    }

    renderStrip(v) {
        const el = document.getElementById("tcc-strip");
        if (!el) return;
        const top = v.feed.filter(f => (f.ch === "emg" || f.ch === "alert") && this.unread(f)).sort((a, b) => b.lastAt - a.lastAt)[0];
        if (!top) { el.classList.remove("is-on"); el.innerHTML = ""; this._stripId = null; return; }
        const key = top.id + ":" + top.lastAt;
        if (this._stripId === key) return;
        this._stripId = key;
        const n = v.feed.filter(f => (f.ch === "emg" || f.ch === "alert") && this.unread(f)).length;
        const last = top.lines && top.lines.length ? top.lines[top.lines.length - 1] : null;
        el.className = "tcc-strip is-on tcc-ch-" + top.ch;
        el.innerHTML = `<span class="tcc-strip-ch">${this.esc(CC_CH[top.ch].label)}</span>` +
            `<span class="tcc-strip-time">${this.esc(recClock(top.lastAt))}</span>` +
            `<b class="tcc-strip-title">${this.esc(top.title)}</b>` +
            `<span class="tcc-strip-text">${this.esc(last ? last.who + ": " + last.text : top.text)}</span>` +
            (n > 1 ? `<span class="tcc-strip-more">ほか ${n - 1}件</span>` : "") +
            `<button class="tid-btn" data-tcc-open="comm">開く</button><button class="tid-btn tid-btn-exec" data-tcc-ack="${this.esc(top.id)}">確認</button>`;
    }

    renderCards(v) {
        const el = document.getElementById("tcc-cards");
        if (!el) return;
        const pane = document.getElementById("tcc-pane");
        const paneDec = pane && pane.classList.contains("is-open") && this.tab === "dec";
        const ds = paneDec ? [] : v.decisions.slice(0, 2);
        const sig = ds.map(d => d.id).join(",");
        if (sig !== this._decSig) { this._decSig = sig; el.innerHTML = ds.map(d => this.decCard(d, v, true)).join(""); }
        this.tickBars(v);
    }
    tickBars(v) {
        document.querySelectorAll("[data-tcc-bar]").forEach(b => {
            const d = v.decisions.find(x => x.id === b.dataset.tccBar);
            if (!d) return;
            const rem = Math.max(0, d.deadline - v.at);
            b.style.width = Math.round(rem * 100 / (d.limit || 1)) + "%";
            const t = b.parentNode && b.parentNode.previousElementSibling;
            if (t && t.classList.contains("tcc-dec-remain")) t.textContent = `残り ${Math.round(rem)}秒 (応答が無ければ他の指令員が推奨どおり処理)`;
        });
    }

    decCard(d, v, compact) {
        const e = (s) => this.esc(s);
        return `<div class="tcc-dec${compact ? " is-compact" : ""}"><div class="tcc-dec-head"><span class="tcc-dec-kind">${e(d.kind)}</span><b>${e(d.title)}</b></div>` +
            `<div class="tcc-dec-text">${e(d.text)}</div>` +
            (d.facts && d.facts.length ? `<table class="tcc-facts">${d.facts.map(f => `<tr><th>${e(f[0])}</th><td>${e(f[1])}</td></tr>`).join("")}</table>` : "") +
            `<div class="tcc-dec-rec">推奨: <b>${e((d.options.find(o => o.key === d.rec) || {}).label || "")}</b> — ${e(d.reason)}</div>` +
            `<div class="tcc-dec-opts">${d.options.map(o => `<button class="tid-comm-btn${o.key === d.rec ? " is-rec" : ""}" data-tcc-dec="${e(d.id)}" data-key="${e(o.key)}"><b>${e(o.label)}</b><i>${e(o.hint)}</i></button>`).join("")}</div>` +
            `<div class="tcc-dec-remain"></div><div class="tid-comm-bar"><i data-tcc-bar="${e(d.id)}"></i></div></div>`;
    }

    // ------------------------------------------------------------ 通信
    commHtml(v, unread) {
        const e = (s) => this.esc(s);
        const chs = [{ key: "urgent", label: "緊急 (2系統)", n: (unread.emg || 0) + (unread.alert || 0) }]
            .concat(CC_CHANNELS.map(c => ({ key: c.key, label: c.label, n: unread[c.key] || 0, desc: c.desc })))
            .concat([{ key: "all", label: "すべて", n: 0 }]);
        const side = `<div class="tcc-chs">${chs.map(c => `<button class="tcc-chbtn tcc-ch-${c.key}${this.ch === c.key ? " is-active" : ""}" data-tcc-ch="${c.key}" title="${e(c.desc || "")}">` +
            `${e(c.label)}${c.n ? `<i>${c.n}</i>` : ""}</button>`).join("")}</div>`;
        const keys = this.ch === "urgent" ? ["emg", "alert"] : (this.ch === "all" ? null : [this.ch]);
        let items = v.feed.filter(f => !keys || keys.indexOf(f.ch) >= 0);
        // 緊急ほど上、同じ重さなら新しい順。通常申告は件数が多いので新しい80件
        items = items.slice().sort((a, b) => (this.ch === "all" ? (CC_CH[b.ch].rank - CC_CH[a.ch].rank) : 0) || (b.lastAt - a.lastAt)).slice(0, this.ch === "routine" ? 80 : 120);
        const desc = CC_CH[this.ch] ? `<p class="tcc-desc">${e(CC_CH[this.ch].desc)}${this.ch === "routine" ? "。同じ用件はまとめて件数を数えます。" : ""}</p>` : "";
        const list = items.length ? items.map(f => {
            const op = this.openItem === f.id;
            const un = this.unread(f);
            return `<div class="tcc-item tcc-ch-${f.ch}${un ? " is-unread" : ""}${op ? " is-open" : ""}">` +
                `<button class="tcc-row" data-tcc-item="${e(f.id)}"><span class="tcc-time">${e(recClock(f.at))}${f.lastAt - f.at >= 60 ? "〜" + e(recClock(f.lastAt)) : ""}</span>` +
                `<span class="tcc-chip">${e(CC_CH[f.ch].short)}</span><span class="tcc-kind">${e(f.kind)}</span>` +
                `<span class="tcc-title">${e(f.title)}${f.trainNos.length ? " <b>" + e(f.trainNos.slice(0, 5).join("・")) + (f.trainNos.length > 5 ? "…" : "") + "</b>" : ""}</span>` +
                (f.count > 1 ? `<span class="tcc-n">×${f.count}</span>` : "") + `<span class="tcc-line">${e(f.line || "")}</span></button>` +
                (op ? `<div class="tcc-lines">${(f.lines || []).map(l => `<div class="rd-line rd-${e(l.role)}">` +
                        (l.at !== undefined && l.at - f.at >= 60 ? `<span class="rd-lt">${e(recClock(l.at))}</span>` : "") +
                        `<span class="rd-who">${e(l.who)}</span><span class="rd-text">${e(l.text)}</span></div>`).join("") || `<div class="rd-line">${e(f.text)}</div>`}` +
                      (f.ev ? `<button class="tid-btn" data-tcc-ev="${e(f.ev)}">この事象の方針を見る</button>` : "") + `</div>` : "") + `</div>`;
        }).join("") : '<p class="tid-empty">この系統の通信はありません。</p>';
        return `<div class="tcc-comm">${side}<div class="tcc-list"><div class="tcc-listhead">${desc}<button class="tid-btn" data-tcc-ackall="${this.ch}">この系統をすべて確認</button></div>${list}</div></div>`;
    }

    decHtml(v) {
        const cur = v.decisions.length ? v.decisions.map(d => this.decCard(d, v, false)).join("") : '<p class="tid-empty">判断待ちはありません。</p>';
        return `<p class="tcc-desc">答えると、その場で実際の運行 (接続待ちの抑止・降車誘導の見合わせ・急病人の引き継ぎ など) に反映します。</p>${cur}`;
    }

    taskHtml(v) {
        const e = (s) => this.esc(s);
        if (!v.tasks.length) return '<p class="tid-empty">未解決の事項はありません。</p>';
        return `<table class="tcc-table"><tr><th>経過</th><th>分類</th><th>内容</th><th></th></tr>${v.tasks.map(t =>
            `<tr class="tcc-pri-${t.pri}"><td>${Math.round((v.at - t.since) / 60)}分</td><td>${e(t.cat)}</td><td>${e(t.text)}</td>` +
            `<td>${t.ev ? `<button class="tid-btn" data-tcc-ev="${e(t.ev)}">事象</button>` : (t.cat === "判断待ち" ? `<button class="tid-btn" data-tcc-tab="dec">答える</button>` : "")}</td></tr>`).join("")}</table>`;
    }

    evHtml(v) {
        const e = (s) => this.esc(s);
        const evs = v.events.slice().reverse();
        if (!evs.length) return '<p class="tid-empty">事象はありません。</p>';
        if (!this.evSel || !evs.some(x => x.id === this.evSel)) this.evSel = (evs.find(x => x.phase !== "終結") || evs[0]).id;
        const tabs = `<div class="tcc-evtabs">${evs.map(x => `<button class="tcc-evbtn${x.id === this.evSel ? " is-active" : ""}${x.phase === "終結" ? " is-done" : ""}" data-tcc-ev="${e(x.id)}">` +
            `${e(recClock(x.startedAt))} ${e(x.name)}<small>${e(x.place)} / ${e(x.phase)}</small></button>`).join("")}</div>`;
        const ev = evs.find(x => x.id === this.evSel);
        const pol = ev.policy.map(p => `<tr class="tcc-st-${e(p.status)}"><th>${e(p.name)}</th><td class="tcc-st">${e(p.status)}</td><td>${e(p.text)}` +
            `<div class="tcc-why">理由: ${e(p.reason)}${p.by ? " / " + e(p.by) : ""}${p.executed ? " / 運行に反映済み" : ""}</div></td><td>${e(recClock(p.at))}</td></tr>`).join("");
        const hist = ev.policyLog.slice().reverse().map(p => `<div class="tcc-hist${p.auto ? " is-auto" : ""}"><span class="tcc-time">${e(recClock(p.at))}</span>` +
            `<b>${e(p.name)}</b> ${e(p.status)}: ${e(p.text)}${p.prev ? `<div class="tcc-why">変更前: ${e(p.prev)}</div>` : ""}<div class="tcc-why">理由: ${e(p.reason)} (${e(p.by || "")})</div></div>`).join("");
        const rel = ev.related.length ? `<table class="tcc-table"><tr><th>列車</th><th>役割</th><th>状況</th><th>指令の判断</th><th>乗車率</th></tr>${ev.related.map(r =>
            `<tr class="${r.safe ? "is-safe" : ""}"><td><b>${e(r.no)}</b> ${e(r.type)} ${e(r.dest)}行き${r.delay ? " (" + r.delay + "分遅れ)" : ""}</td><td>${e(r.role)}</td><td>${e(r.state)}</td><td>${e(r.act)}</td><td>${r.pas ? r.load + "%" : "—"}</td></tr>`).join("")}</table>` : '<p class="tid-empty">関係列車はいません。</p>';
        const est = ev.est.history.length ? ev.est.history.map(h => `<div class="tcc-hist"><span class="tcc-time">${e(recClock(h.at))}</span>${e(h.text)} — ${e(h.basis || "")}</div>`).join("") : "";
        const tl = ev.timeline.slice().reverse().slice(0, 60).map(x => `<div class="tcc-hist"><span class="tcc-time">${e(recClock(x.at))}</span>${e(x.text)}</div>`).join("");
        const fc = v.forecast.filter(f => f.ev === ev.id);
        return tabs + `<div class="tcc-evhead"><b>${e(ev.name)}${ev.scenario ? " (" + e(ev.scenario) + ")" : ""}</b> ${e(ev.posText)} / ${e(ev.lineName)} / 担当 ${e(ev.desk)}` +
            `<span class="tcc-phase">${e(ev.phase)}</span><span>復旧見込み: <b>${e(ev.est.text)}</b></span></div>` +
            (ev.interact.length ? `<div class="tcc-interact">${ev.interact.map(x => "⚠ " + e(x.text)).join("<br>")}</div>` : "") +
            (ev.partners.length ? `<div class="tcc-why">直通運転の関係: ${e(ev.partners.join(" / "))}</div>` : "") +
            (ev.recovery ? `<div class="tcc-why">ダイヤ回復: 遅れ5分以上 ${ev.recovery.late}本 (最大${ev.recovery.maxDelay}分)・折返し中 ${ev.recovery.turning}本・抑止中の貨物 ${ev.recovery.freight}本</div>` : "") +
            `<h4>運転整理方針 (いまの方針と理由)</h4><table class="tcc-table tcc-pol">${pol}</table>` +
            (fc.length ? `<h4>この事象の予測</h4>${fc.map(f => this.fcRow(f)).join("")}` : "") +
            `<h4>関係列車 (周辺列車の抽出)</h4>${rel}<div class="tcc-cols"><div><h4>方針の履歴 (変更と理由)</h4>${hist}</div>` +
            `<div><h4>復旧見込みの移り変わり</h4>${est || '<p class="tid-empty">まだ見込みは立っていません。</p>'}<h4>経過</h4>${tl}</div></div>`;
    }

    capHtml(v) {
        const e = (s) => this.esc(s);
        const c = v.capacity;
        if (!c) return '<p class="tid-empty">運転本数の調整の情報がありません。</p>';
        const rows = c.lines.map(l => `<tr class="${l.f < 0.99 ? "tcc-pri-1" : ""}"><td><b>${e(l.name)}</b></td><td>${Math.round(l.f * 100)}%${l.fTarget < l.f - 0.02 || l.fTarget > l.f + 0.02 ? " → " + Math.round(l.fTarget * 100) + "%" : ""}</td>` +
            `<td>${l.n}本${l.limit ? " / 上限 " + l.limit : ""} (ふだん ${l.base})</td><td>${l.stuck} / ${l.between}${l.trouble ? " / 故障 " + l.trouble : ""}${l.susp ? " / 見合わせ" : ""}</td>` +
            `<td>${e(l.level)}<div class="tcc-why">${e(l.reason)}</div></td><td>運休 ${l.cancels}・出区見合わせ ${l.holds}・打ち切り ${l.thins}・臨時 ${l.rinji}</td></tr>`).join("");
        const log = c.log.length ? c.log.map(x => `<div class="tcc-hist"><span class="tcc-time">${e(recClock(x.at))}</span><b>${e(x.kind)}</b> [${e(capGroupName(x.g))}] ${e(x.text)}</div>`).join("") : '<p class="tid-empty">まだありません。</p>';
        return `<p class="tcc-desc">線区ごとに、受け持てる本数の割合 (平常 = 100%) を詰まり・故障・見合わせから決め、始発駅の運休・出区見合わせ・途中駅での打ち切りで在線を抑える。回復は詰まりが解けてから 5分ごとに +10%。間隔の開いた所には待機編成で臨時列車を出す。</p>` +
            `<table class="tcc-table"><tr><th>線区</th><th>本数の割合</th><th>在線</th><th>動けない / 駅間停車</th><th>段階と理由</th><th>実施</th></tr>${rows}</table><h4>実施の記録</h4>${log}`;
    }
    fcRow(f) {
        const e = (s) => this.esc(s);
        return `<div class="tcc-fc tcc-fc-${e(f.level)}"><span class="tcc-fc-h">${f.h}分後</span><span class="tcc-chip">${e(f.cat)}</span>${e(f.text)}<div class="tcc-why">対応: ${e(f.why)}</div></div>`;
    }
    fcHtml(v) {
        if (!v.forecast.length) return '<p class="tid-empty">いまの方針を続けた場合、15・30・60分後に予想される問題はありません。</p>';
        return `<p class="tcc-desc">いまの運転整理方針を続けた場合に、15・30・60分後に起きそうな問題 (折返し駅の処理能力・駅の滞留・旅客救済・車両・乗務員・貨物の滞留・終電)。</p>` +
            [15, 30, 60].map(h => { const r = v.forecast.filter(f => f.h === h); return r.length ? `<h4>${h}分後</h4>${r.map(f => this.fcRow(f)).join("")}` : ""; }).join("");
    }
    logHtml(v) {
        const e = (s) => this.esc(s);
        const dec = v.decided.length ? `<table class="tcc-table"><tr><th>時刻</th><th>判断</th><th>選んだ答え</th><th>判断した人</th><th>根拠</th></tr>${v.decided.map(d =>
            `<tr><td>${e(recClock(d.doneAt))}</td><td>${e(d.title)}</td><td>${e(d.choice)}${d.recommended ? "" : " (推奨と違う)"}</td><td>${e(d.by)}</td>` +
            `<td>${e(d.reason)}${d.facts && d.facts.length ? `<div class="tcc-why">${d.facts.map(f => e(f[0] + ": " + f[1])).join(" / ")}</div>` : ""}</td></tr>`).join("")}</table>` : '<p class="tid-empty">まだ判断はありません。</p>';
        const conn = v.conns.length ? `<table class="tcc-table"><tr><th>時刻</th><th>駅</th><th>接続</th><th>結果</th><th>理由</th></tr>${v.conns.slice().reverse().map(c =>
            `<tr><td>${e(recClock(c.at))}</td><td>${e(c.st)}</td><td>${e(c.aNo)} → ${e(c.bNo)}${c.last ? " (最終)" : ""}</td><td>${e({ wait: "接続待ち中", done: "接続した", skipped: "見送り", lost: "打ち切り", timeout: "上限で発車" }[c.state] || c.state)} (${e(c.by || "")})</td><td>${e(c.reason)}</td></tr>`).join("")}</table>` : '<p class="tid-empty">接続の調整はまだありません。</p>';
        const ex = v.explain.length ? v.explain.slice().reverse().slice(0, 40).map(x => `<div class="tcc-hist"><span class="tcc-time">${e(recClock(x.at))}</span><b>${e(x.kind)}</b> ${e(x.text)}<div class="tcc-why">理由: ${e(x.why)}</div></div>`).join("") : '<p class="tid-empty">まだありません。</p>';
        return `<h4>指令員の判断 (判断待ちへの答え)</h4>${dec}<h4>乗換接続の調整</h4>${conn}<h4>自動の運転整理の判断と理由</h4>${ex}`;
    }
}
