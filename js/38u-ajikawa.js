/* 安治川口タ (安治川口駅の北側の貨物駅。2026-12 利用者の指摘)。

   以前は 安治川タ (安治川口) 行きの貨物は、吹田タで機関車を付け替えて線路図の外へ出ていた (js/34-freight-terminals.js の
   FREIGHT_EXIT_VIA_SUITA)。梅田貨物線・桜島線を線路図に入れたので、線路図の中を走らせる:
     本線・北方貨物線 → 新大阪 → 梅田貨物線 (うめきた) → 西九条 → 桜島線 → 安治川口 (安治川口タ)
   着いた貨物は安治川口タで荷役をして (20分) 運用を終える。
   ★安治川口タの構内 (着発線・荷役線) は持たない。安治川口の駅の北側に貨物駅の札を描く (Super-TID の TID_JUNCTIONS の stubs) */

const AJIKAWA_ON = !!(typeof BRANCH_LINE_BY_KEY !== "undefined" && BRANCH_LINE_BY_KEY.sakurajima && BRANCH_LINE_BY_KEY.umeda_n);

if (AJIKAWA_ON) {
    // 吹田タで線路図の外へ出す行先から外す (線路図の中を安治川口まで走る)
    if (typeof FREIGHT_EXIT_VIA_SUITA !== "undefined") {
        const i = FREIGHT_EXIT_VIA_SUITA.indexOf("安治川タ");
        if (i >= 0) FREIGHT_EXIT_VIA_SUITA.splice(i, 1);
    }
    // 行先「安治川タ」「安治川口タ」は安治川口 (桜島線の駅) まで走る列車にする
    (function () {
        const prev = GameSystem.prototype.addTrain;
        GameSystem.prototype.addTrain = function (config) {
            let aji = false;
            if (config && config.type === "貨物" && (config.dest === "安治川タ" || config.dest === "安治川口タ")) {
                config.dest = "安治川口"; aji = true;
            }
            const r = prev.call(this, config);
            if (aji && config.name) {
                for (const t of this.trains) {
                    if (t && t.state !== "finished" && (t.trainNo === config.name ||
                        (t.depotOutConfig && t.depotOutConfig.trainNo === config.name))) t.ajikawaTa = true;
                }
            }
            return r;
        };
    })();
    // 安治川口に着いたら安治川口タで荷役 (20分) をして運用を終える
    (function () {
        const prev = Train.prototype.move;
        Train.prototype.move = function () {
            const r = prev.apply(this, arguments);
            if (this.ajikawaTa && this.state === "stopped" && this.isFinalStop && !this._ajiArrived) {
                this._ajiArrived = true;
                this.timer = Math.max(this.timer || 0, 1200);
                this.nextAction = "remove";
                this.game.ops.stats.ajikawaArrivals = (this.game.ops.stats.ajikawaArrivals || 0) + 1;
                this.game.ui.updateBanner(`【貨物】${this.trainNo} は梅田貨物線経由で安治川口タに到着しました (荷役)。`, "banner-blue");
            }
            return r;
        };
    })();
}
