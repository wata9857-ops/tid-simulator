/* このファイルは index.html から分割されたものです。
   UIManager: 発車標(電光掲示板)の描画

   ★中身 (並び・時刻・のりば・備考) は js/38m-eta.js の departureBoardData が作る (利用者の指摘 ④ 2026-12)。
     以前はここで「近い順に並べて2分ずつ空ける」見込みを出していたので、
       ・時刻が実際より早く (1日の実測で平均 +9分 遅れて着く)
       ・待避駅で新快速を待つ普通が「先発」に出て
       ・のりばは「いまの在線のまま」の番線
     だった。いまは Super-TID の駅情報・編成検索と同じ見込みを使う。
   ★描き直しは中身が変わったときだけ (停車駅の案内の流れ (CSS のアニメーション) が毎回最初に戻らないように)。 */
UIManager.prototype.showDepartureBoard = function (stName) {
    const modal = document.getElementById("dep-board-modal");
    this.currentBoardStation = stName;
    const ft = (typeof FREIGHT_TERMINALS !== "undefined") ? FREIGHT_TERMINALS[stName] : null;
    let displayName = stName.endsWith("タ") ? stName : `${stName}駅`;
    if (ft) displayName = ft.name;

    const panels = departureBoardData(this.game, stName, 4);
    // 運行情報 (輸送障害・見合わせ) と、ふだんのご案内
    let opInfo = "";
    if (this.game.isEmergency && this.game.emergencyState) {
        const m = Math.ceil(this.game.emergencyState.timer / 60);
        opInfo = this.game.emergencyState.type === "human"
            ? `【運転見合わせ】${this.game.emergencyState.location}駅での人身事故のため、運転を見合わせています。(再開見込み 約${m}分)　`
            : `【遅れ】${this.game.emergencyState.location}付近での異常検知のため、一部の列車に遅れや運転見合わせが出ています。　`;
    }
    const general = "在来線特急列車には車内販売の営業はございません。お弁当・お飲み物は、あらかじめお買い求めください。　" +
        "キャリーバッグをご利用の際には、周りのお客様の安全に十分ご注意ください。 While in station or train, with rolling luggage, please be mindful of other passengers.";

    const render = (id, panel) => {
        const box = document.getElementById(id);
        if (!box || !panel) return;
        const first = panel.rows[0];
        let extra = "";
        if (first) {
            const t = first.train;
            if (t.type === "新快速" && t.dest === "野洲") extra += "新快速野洲行きの足元△印4番は有料座席「Ａシート」です。ご利用には乗車券のほかに指定席券が必要です。　";
            if (t.type === "新快速" && t.dest === "敦賀") extra += `${depBoardClock(first.sched)}発 新快速 敦賀・米原行き (${first.platform || "−"}番のりば) は、前4両が湖西線経由敦賀行き、後8両が琵琶湖線経由米原行きです。　`;
            if (first.delayMin >= 1 && !this.game.isEmergency) extra += `この列車は約${first.delayMin}分遅れて運転しています。　`;
        }
        const info = opInfo + extra + general;
        const html = depBoardPanelHtml(panel, displayName) +
            `<div class="dbd-msg dbd-info"><span class="dbd-msg-tag">ご案内</span><span class="dbd-msg-view">` +
            `<span class="dbd-msg-text" style="animation-duration:${Math.max(20, info.length * 0.3).toFixed(0)}s">${escapeLogHtml(info)}</span></span></div>`;
        if (box._html !== html) { box._html = html; box.innerHTML = html; }
    };
    render("dep-board-rows-up", panels.find(p => p.dir === 1));
    render("dep-board-rows-down", panels.find(p => p.dir === -1));
    modal.style.display = "flex";
};
