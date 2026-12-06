/* Super-TID の「指令連絡」の窓口 (記録の欄の上に、届いたときだけ出る)。

   ★以前は指令卓の左端に「指令連絡」の欄があったが、利用者の指摘 (2026-12) で欄はやめ、
     その場所を「記録」にした。応答待ちの連絡は記録の欄の上に出し、見出しの赤い数字で知らせる。
     連絡が無いときは何も出さない (記録の一覧を広く使う)。

   現場 (乗務員・駅・保線・信号通信区・車両所) から届いた連絡を並べ、
   指令 (画面の人) が答えを選べるようにする。
   仕組みそのものは js/31-comms.js にあり、ここはその窓口。

   ■ 見え方
     連絡ごとに
       [重要度] [発信元] 見出し
       本文 / 続報 / 催促
       「当該列車を抑止しています」の注意書き
       [答えのボタン]×2〜4      … それぞれの下に、その処置の意味を小さく書く
       残り時間のバー
     を出す。残り時間が 0 になると、別の指令員が引き取って処理し、
     連絡は一覧から消える (記録には残る)。

   ■ ここに出るのは「指令の判断が要るもの」だけ
     日常の照会 (minor) は当務の指令員が処理するので、ここには出ない。
     業務連絡の記録には残るので、あとから追える。

   ■ 2画面で開いているとき
     シミュレーション本体でない画面 (従) でも一覧は見える。
     答えは js/28-dispatch.js を通して本体へ転送される。
*/

class TidComms {
    constructor(game) {
        this.game = game;
        this.bind();
    }

    el(id) { return document.getElementById(id); }

    bind() {
        const box = this.el("tid-comm-list");
        if (!box) return;
        // ボタンは描き直すたびに作り直すので、まとめて受ける
        box.addEventListener("click", (e) => {
            const b = e.target.closest ? e.target.closest(".tid-comm-btn") : null;
            if (!b) return;
            this.respond(b.getAttribute("data-id"), b.getAttribute("data-key"));
        });
    }

    /** いま届いている連絡 (本体でも従でも同じ形で取れる) */
    list() {
        if (this.game.bus && !this.game.bus.isHost) return this.game.bus.commList();
        return this.game.comms ? this.game.comms.list() : [];
    }

    respond(id, key) {
        if (!id || !key) return;
        const r = this.game.dispatch({ name: "comm", commId: id, option: key });
        if (this.game.tidUI) {
            this.game.tidUI.notify((r && r.msg) || "指令を通達しました。");
        }
        this.render();
    }

    /** 1秒ごとに呼ばれる */
    render() {
        const box = this.el("tid-comm-list");
        if (!box) return;
        const rows = this.list();

        const badge = this.el("tid-comm-count");
        if (badge) {
            badge.textContent = rows.length ? String(rows.length) : "";
            badge.classList.toggle("is-on", rows.length > 0);
        }

        box.classList.toggle("is-empty", !rows.length);
        if (!rows.length) {
            // 連絡が無いときは欄ごと隠す (日常の照会は当務の指令員が処理し、記録は業務連絡に残る)
            box.innerHTML = "";
            return;
        }

        box.innerHTML = rows.map(p => {
            const src = LOG_SOURCES[p.cat] || LOG_SOURCES.unten;
            const pct = Math.max(0, Math.min(100, Math.round(p.remain * 100 / (p.limit || 1))));
            const urgent = p.level === "critical" || p.remain <= 30;
            return '<div class="tid-comm tid-comm-' + (p.level || "minor") +
                       (urgent ? " is-urgent" : "") + '">' +
                '<div class="tid-comm-head">' +
                    '<span class="tid-comm-lv tid-comm-lv-' + (p.level || "minor") + '">' +
                        escapeLogHtml(p.levelLabel || "") + "</span>" +
                    '<span class="tid-log-chip" style="background:' + src.hue + '">' +
                        src.tag + "</span>" +
                    '<span class="tid-comm-from">' + escapeLogHtml(p.from) + "</span>" +
                    '<span class="tid-comm-title">' + escapeLogHtml(p.title) + "</span>" +
                    '<span class="tid-comm-remain">残り ' + p.remain + "秒</span>" +
                "</div>" +
                '<div class="tid-comm-text">' + escapeLogHtml(p.text) + "</div>" +
                (p.follow ? '<div class="tid-comm-follow">' + escapeLogHtml(p.follow) + "</div>" : "") +
                (p.urge ? '<div class="tid-comm-urge">' + escapeLogHtml(p.urge) + "</div>" : "") +
                (p.held ? '<div class="tid-comm-held">当該列車 ' + p.held +
                          "本を現地に抑止しています。指令の指示があるまで発車しません。</div>" : "") +
                '<div class="tid-comm-opts">' +
                    p.options.map(o =>
                        '<button class="tid-comm-btn" data-id="' + escapeLogHtml(p.id) +
                        '" data-key="' + escapeLogHtml(o.key) + '">' +
                        "<b>" + escapeLogHtml(o.label) + "</b>" +
                        (o.hint ? "<i>" + escapeLogHtml(o.hint) + "</i>" : "") +
                        "</button>").join("") +
                "</div>" +
                '<div class="tid-comm-bar"><i style="width:' + pct + '%"></i></div>' +
                '<div class="tid-comm-note">応答がないときは、他の指令員が引き取って処理します。</div>' +
                "</div>";
        }).join("");
    }
}
