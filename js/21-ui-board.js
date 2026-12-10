/* このファイルは index.html から分割されたものです。
   UIManager: 発車標(電光掲示板)の描画

   ★中身 (並び・時刻・のりば・備考) は js/38m-eta.js の departureBoardData が作る (利用者の指摘 ④ 2026-12)。
     以前はここで「近い順に並べて2分ずつ空ける」見込みを出していたので、
       ・時刻が実際より早く (1日の実測で平均 +9分 遅れて着く)
       ・待避駅で新快速を待つ普通が「先発」に出て
       ・のりばは「いまの在線のまま」の番線
     だった。いまは Super-TID の駅情報・編成検索と同じ見込みを使う。
   ★線区・方面ごとに1面ずつ出す (大阪・京都・尼崎 などは3〜4面)。列車の無い面も空の発車標を出す。
     停車駅の案内の流れる行は出さない (利用者の指摘 2026-12)。ご案内の流れる行は全体の下に1つだけ。
   ★描き直しは中身が変わったときだけ (ご案内の流れ (CSS のアニメーション) が毎回最初に戻らないように)。 */
UIManager.prototype.showDepartureBoard = function (stName, auto) {
    const modal = document.getElementById("dep-board-modal");
    /* ★自動更新は実時間で3秒に1回まで (2026-12 利用者の指摘「乗り入れの多い駅で発車標が更新されすぎてかくかく・見られない」。
         以前はシミュレーターの1分ごとで、速くしていると1秒に何度も書き換えていた) */
    const nowMs = (typeof performance !== "undefined" ? performance.now() : Date.now());
    if (auto && stName === this._boardSt && nowMs - (this._boardAt || 0) < 3000) return;
    // スクロール・クリックの最中 (1.5秒以内) は自動では描き直さない
    const wrap = modal && modal.querySelector(".dep-board-wrap");
    if (wrap && !wrap._watch) {
        wrap._watch = true;
        const touch = () => { wrap._touchAt = (typeof performance !== "undefined" ? performance.now() : Date.now()); };
        ["scroll", "wheel", "pointerdown", "touchstart"].forEach(ev => wrap.addEventListener(ev, touch, { passive: true }));
    }
    if (auto && wrap && nowMs - (wrap._touchAt || 0) < 1500) return;
    this._boardSt = stName; this._boardAt = nowMs;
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
    // 各面の先発の列車についてのご案内 (Aシート・敦賀/米原行きの分割・遅れ)
    let extra = "";
    panels.forEach(panel => {
        const first = panel.rows[0];
        if (!first) return;
        const t = first.train;
        if (t.type === "新快速" && t.dest === "野洲") extra += "新快速野洲行きの足元△印4番は有料座席「Ａシート」です。ご利用には乗車券のほかに指定席券が必要です。　";
        if (t.type === "新快速" && t.dest === "敦賀") extra += `${depBoardClock(first.sched)}発 新快速 敦賀・米原行き (${first.platform || "−"}番のりば) は、前4両が湖西線経由敦賀行き、後8両が琵琶湖線経由米原行きです。　`;
    });
    // 遅れている列車 (全部の面の全部の行)
    if (!this.game.isEmergency) panels.forEach(panel => panel.rows.forEach(r => {
        if (r.delayMin >= 1) extra += `${depBoardClock(r.sched)}発の${r.typeLabel} ${r.dest}行きは約${r.delayMin}分遅れて運転しています。　`;
    }));
    const info = opInfo + extra + general;

    const box = document.getElementById("dep-board-panels");
    if (box) {
        const html = panels.map(p => depBoardPanelHtml(p, displayName)).join("");
        if (box._html !== html) {
            // 描き直してもスクロール位置を保つ
            const tops = [box, wrap].map(x => x ? x.scrollTop : 0);
            box._html = html; box.innerHTML = html;
            if (auto) { box.scrollTop = tops[0]; if (wrap) wrap.scrollTop = tops[1]; }
        }
        box.classList.toggle("is-multi", panels.length >= 3);     // 面が多い駅は2列に並べて画面に収める
    }
    const infoBox = document.getElementById("dep-board-info");
    /* ご案内の流れる文字は、遅れの一覧が変わるたびに最初から流し直すと読めないので、運行情報が変わったとき・駅を変えたとき・
       1分 (実時間) たったときだけ書き換える */
    const infoKey = stName + "|" + opInfo;
    const infoStale = !infoBox || infoBox._key !== infoKey || nowMs - (infoBox._at || 0) > 60000;
    if (infoBox && infoStale) {
        infoBox._key = infoKey; infoBox._at = nowMs;
        const html = `<div class="dbd-msg dbd-info"><span class="dbd-msg-tag">ご案内</span><span class="dbd-msg-view">` +
            `<span class="dbd-msg-text" style="animation-duration:${Math.max(20, info.length * 0.3).toFixed(0)}s">${escapeLogHtml(info)}</span></span></div>`;
        if (infoBox._html !== html) { infoBox._html = html; infoBox.innerHTML = html; }
    }
    modal.style.display = "flex";
};
