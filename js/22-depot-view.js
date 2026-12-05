/* 留置場の構内図表示。

   本線上の【留置】の枠をクリックすると開く。
   ★以前は線名と両数を櫛形に並べた表を描いていただけで、実物の配線とまったく違っていた
     (1本の線に8両まで・機関車の位置も適当。利用者の指摘 2026-12)。
     いまは配線略図 PDF から読み取った線 (js/04-depots.js の DEPOT_GEOM) をそのまま描き、
     その上に、構内の並び (DepotYard) のとおりに編成を描く。
       ・1本の線に何本もの編成が縦に並ぶ。行き止まりの線では奥 (車止めの側) から詰め、出口側がいちばん手前
       ・編成の長さは両数に比例する (配線略図の縮尺 39.3pt = 12両)
       ・特急編成は紫、機関車は茶色。機関車は機待線、特急は特急用の線群に置く
     図が大きい所 (向日町操・宮原操) は横・縦にスクロールし、拡大・縮小できる。
*/

const DEPOT_VIEW = {
    zoom: 3.6,           // 1pt あたりの画面の px
    zoomMin: 2.0,
    zoomMax: 8.0,
    pad: 6,              // 図のまわりの余白 (pt)
    unitH: 2.3,          // 編成の太さ (pt)
    current: null        // いま開いている留置場
};

/** 文字列から安定した整数を作る */
function depotHash(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return Math.abs(h);
}

/**
 * 留置場に居るものを集める (js/04-depots.js の depotYardItems)。
 * 戻り値の各要素: { key, cars, kind, type, label, sub, train, veh, extra }
 */
function collectDepotItems(depotName) {
    return depotYardItems(depotName, false);
}

/* 特急編成・機関車の在線の色 (通勤形の待機編成は #37474f) */
const DEPOT_EXTRA_COLORS = {
    express: { bg: "#AB83B2", fg: "#ffffff" },
    loco:    { bg: "#8D4A1F", fg: "#ffffff" },
    workcar: { bg: "#6D5D4B", fg: "#ffffff" },
    special: { bg: "#1F3A5F", fg: "#F2D68A" }      // 銀河・瑞風
};

/**
 * 各留置線へ在線を割り付ける。構内の並び (DepotYard) のとおりに、線ごとに出口側から並べて返す。
 * 戻り値: { tracks: [{ label, cars, kind, group, groupName, open, used, items, pos }], overflow }
 *   items は出口側から順。pos は図に描く位置 (両の単位、線の x1 側から)
 */
function assignDepotSlots(layout, items) {
    const name = layout.name;
    const P = (typeof DepotYard !== "undefined" && name && DepotYard.has(name)) ? DepotYard.positions(name) : null;
    const tracks = (layout.tracks || []).map(t => ({
        id: t.id, label: t.label, cars: t.cars, kind: t.kind, group: t.group, groupName: t.groupName,
        open: t.open, use: t.use, used: 0, items: [], pos: [], src: t
    }));
    if (!P) return { tracks: tracks, overflow: (items || []).slice(), staged: {}, moves: [] };
    // 表示用の文字 (sub) は items のほうにある
    const byKey = {};
    (items || []).forEach(it => { byKey[it.key] = it; });
    tracks.forEach(t => {
        const list = P.tracks[t.id] || [];
        // 出口側から順に並べる: 出口が x1 側なら from の小さい順、x2 側なら大きい順
        const ord = list.slice().sort((a, b) => t.open === "R" ? b.from - a.from : a.from - b.from);
        ord.forEach(p => {
            const it = byKey[p.key] || p.item;
            if (!it) return;
            t.items.push(it);
            t.pos.push({ item: it, from: p.from, to: p.to, blockers: p.blockers });
            t.used += it.cars;
        });
    });
    const overflow = P.overflow.map(u => byKey[u.key] || u);
    (P.moves || []).forEach(m => { if (byKey[m.key]) m.item = byKey[m.key]; });
    return { tracks: tracks, overflow: overflow, staged: P.staged || {}, moves: P.moves || [] };
}

/** 線 (DEPOT_LAYOUTS の線) の上の位置 c (両。使える区間の始まりから) を図の座標に。
    使える区間 (転てつ器の前後を除いた所。js/04-depots.js の depotClearSections) の中に描く */
function depotPointOn(src, c) {
    const full = Math.max(1, src.full || src.cars || 1);
    const fr = ((src.off || 0) + c) / full;
    return { x: src.x1 + (src.x2 - src.x1) * fr, y: src.y1 + (src.y2 - src.y1) * fr };
}

/** 編成1本を描く (中心 cx,cy・長さ w・向き deg) */
function depotUnitSvg(it, cx, cy, w, deg, title, cls) {
    const f = (v) => (Math.round(v * 100) / 100);
    const esc = escapeLogHtml;
    const c = depotUnitColors(it);
    const h = DEPOT_VIEW.unitH;
    let svg = `<g class="dv-unit ${cls || ""}" data-key="${esc(it.key)}" transform="translate(${f(cx)} ${f(cy)}) rotate(${f(deg)})">`;
    svg += `<title>${esc(title)}</title>`;
    svg += `<rect x="${f(-w / 2)}" y="${-h / 2}" width="${f(w)}" height="${h}" rx="0.4" fill="${c.bg}"` +
           ` class="${it.kind === "train" ? "dv-unit-out" : "dv-unit-idle"}"` +
           (cls ? ` stroke="#FFD600" stroke-width="0.45" stroke-dasharray="${cls === "dv-moving" ? "0.9 0.5" : "none"}"` : "") + `/>`;
    if (w > 3.2) {
        const fs = Math.min(1.8, Math.max(1.1, w / Math.max(3, String(it.label).length) * 1.6));
        svg += `<text x="0" y="${f(fs * 0.36)}" class="dv-unit-text" fill="${c.fg}" style="font-size:${f(fs)}px">${esc(it.label)}</text>`;
    }
    return svg + `</g>`;
}

/** "x1,y1,x2,y2 x1,y1,..." を線分の配列に */
function depotSegs(str, n) {
    if (!str) return [];
    return str.split(" ").filter(Boolean).map(s => s.split(",").map(Number)).filter(a => a.length === n);
}

function depotUnitColors(it) {
    const ex = it.extra ? DEPOT_EXTRA_COLORS[it.extra] : null;
    if (ex) return ex;
    if (it.kind === "idle") return { bg: "#37474f", fg: "#ffffff" };
    const col = (typeof CONFIG !== "undefined" && CONFIG.colors && (CONFIG.colors[it.type] || CONFIG.colors["回送"])) || { bg: "#000", text: "#fff" };
    return { bg: col.bg, fg: col.text };
}

function depotSvg(layout, placed, zoom) {
    const D = DEPOT_VIEW, G = layout.geom;
    const k = zoom || D.zoom;
    if (!G) return "";
    const pad = D.pad;
    const W = G.w + pad * 2, H = G.h + pad * 2 + 8;
    const esc = escapeLogHtml;
    const f = (v) => (Math.round(v * 100) / 100);
    let svg = `<svg class="depot-svg" viewBox="${-pad} ${-pad - 8} ${W} ${H}" width="${f(W * k)}" height="${f(H * k)}"` +
              ` preserveAspectRatio="xMinYMin meet">`;
    svg += `<rect x="${-pad}" y="${-pad - 8}" width="${W}" height="${H}" class="dv-bg"/>`;
    // 方向
    svg += `<text x="${-pad + 1}" y="${-pad - 3}" class="dv-dir">◀ ${esc(layout.leftLabel || "")}</text>`;
    svg += `<text x="${G.w + pad - 1}" y="${-pad - 3}" class="dv-dir" text-anchor="end">${esc(layout.rightLabel || "")} ▶</text>`;

    // 建屋・ホーム・転車台・細い線 (専用線・車止め・建物の枠)
    depotSegs(G.rects, 4).forEach(r => {
        svg += `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" class="dv-bldg"/>`;
    });
    depotSegs(G.plats, 4).forEach(r => {
        svg += `<rect x="${r[0]}" y="${r[1] - 0.6}" width="${r[2]}" height="${Math.max(1.6, r[3] + 1.2)}" class="dv-plat"/>`;
    });
    depotSegs(G.circles, 3).forEach(c => {
        svg += `<circle cx="${c[0]}" cy="${c[1]}" r="${c[2]}" class="dv-turntable"/>`;
    });
    let thin = "";
    depotSegs(G.thin, 4).forEach(s => { thin += `M${s[0]} ${s[1]}L${s[2]} ${s[3]}`; });
    if (thin) svg += `<path d="${thin}" class="dv-thin"/>`;
    let rail = "";
    depotSegs(G.rail, 4).forEach(s => { rail += `M${s[0]} ${s[1]}L${s[2]} ${s[3]}`; });
    if (rail) svg += `<path d="${rail}" class="dv-rail"/>`;
    let main = "";
    depotSegs(G.main, 4).forEach(s => { main += `M${s[0]} ${s[1]}L${s[2]} ${s[3]}`; });
    if (main) svg += `<path d="${main}" class="dv-main"/>`;

    // 留置線
    const groupBox = {};
    placed.tracks.forEach(t => {
        const s = t.src;
        svg += `<line x1="${s.x1}" y1="${s.y1}" x2="${s.x2}" y2="${s.y2}" class="dv-track dv-track-${t.kind}"/>`;
        // 線名: 車止めの側の外に (通り抜けられる線は左の端の上に)
        const ang = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
        if (t.open === "L") {
            svg += `<text x="${f(s.x2 + 0.8 * Math.cos(ang))}" y="${f(s.y2 + 0.8 * Math.sin(ang) + 0.7)}" class="dv-label">${esc(t.label)}</text>`;
        } else if (t.open === "R") {
            svg += `<text x="${f(s.x1 - 0.8 * Math.cos(ang))}" y="${f(s.y1 - 0.8 * Math.sin(ang) + 0.7)}" class="dv-label" text-anchor="end">${esc(t.label)}</text>`;
        } else {
            svg += `<text x="${f(s.x1 + 0.5)}" y="${f(s.y1 - 0.5)}" class="dv-label">${esc(t.label)}</text>`;
        }
        const b = groupBox[t.groupName] || (groupBox[t.groupName] = { x: Infinity, y: Infinity });
        b.x = Math.min(b.x, s.x1, s.x2); b.y = Math.min(b.y, s.y1, s.y2);
    });
    // 線群の名前 (線群のいちばん上の線の上)
    Object.keys(groupBox).forEach(n => {
        const b = groupBox[n];
        svg += `<text x="${f(b.x)}" y="${f(b.y - 2.2)}" class="dv-group">${esc(n)}</text>`;
    });

    /* 在線している編成 (線の向きに沿って、両数に比例した長さで)。
       ★転てつ器・はしごの上には描かない (線の使える区間 = 転てつ器の前後を除いた所に並べる)。
       出発準備線へ移った編成はそこに、入換で動いている編成は動きの途中の位置に描く */
    const trackSrc = {};
    placed.tracks.forEach(t => { trackSrc[t.id] = t.src; });
    const moving = {};
    (placed.moves || []).forEach(m => { moving[m.key] = m; });
    const staged = placed.staged || {};
    const geomOf = (pos) => {
        const src = trackSrc[pos.track];
        if (!src) return null;
        const a = depotPointOn(src, pos.from), b = depotPointOn(src, pos.to);
        return { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, w: Math.max(0.6, Math.hypot(b.x - a.x, b.y - a.y) - 0.3),
                 deg: Math.atan2(src.y2 - src.y1, src.x2 - src.x1) * 180 / Math.PI };
    };
    placed.tracks.forEach(t => {
        t.pos.forEach((p, i) => {
            const it = p.item;
            if (moving[it.key] && !moving[it.key].waiting) return;
            const st = staged[it.key];          // 出発準備線へ移った編成 (自分の線のまま出る編成は入らない)
            const g = geomOf(st && !moving[it.key] ? st : { track: t.id, from: p.from, to: p.to });
            if (!g) return;
            const title = st && !moving[it.key]
                ? `${st.track} (出発準備線) ／ ${it.label} ／ ${it.sub || ""} ／ ${it.cars}両 ／ 出区の準備ができている`
                : `${t.label} 前から${i + 1}番目 ／ ${it.label} ／ ${it.sub || ""} ／ ${it.cars}両` +
                  (p.blockers ? ` ／ 手前に${p.blockers}本 (出すには入換)` : " ／ 出口側に出られる");
            svg += depotUnitSvg(it, g.cx, g.cy, g.w, g.deg, title, st && !moving[it.key] ? "dv-staged" : "");
        });
    });
    (placed.moves || []).forEach(m => {
        if (m.waiting) return;
        const a = geomOf(m.fromPos), b = geomOf(m.toPos);
        if (!a || !b) return;
        const q = m.toPos.back ? (m.progress < 0.5 ? m.progress * 2 : (1 - m.progress) * 2) : m.progress;
        const cx = a.cx + (b.cx - a.cx) * q, cy = a.cy + (b.cy - a.cy) * q;
        const title = `入換中 (${m.kind}) ／ ${m.item.label} ／ ${m.from}` + (m.kind === "入換" ? " → 引き出して戻す" : " → " + m.to) +
                      ` ／ ${Math.round(m.progress * 100)}% ／ あと${Math.ceil(m.remain / 60)}分`;
        svg += depotUnitSvg(m.item, cx, cy, a.w, a.deg, title, "dv-moving");
    });

    svg += `</svg>`;
    return svg;
}

const DEPOT_KIND_LABEL = { stabling: "電留線", shed: "検修庫", wash: "洗浄線", arrival: "着発線", siding: "入出区・引上線", loco: "機待線" };

function depotDetailTable(placed, overflow) {
    let html = '<table class="depot-table"><thead><tr>' +
        '<th>留置線</th><th>並び</th><th>編成番号</th><th>形式</th><th>両数</th><th>状態 / 運用</th>' +
        '</tr></thead><tbody>';
    let any = false;
    let lastGroup = null;
    placed.tracks.forEach(t => {
        if (!t.items.length) return;
        if (t.groupName !== lastGroup) {
            html += `<tr class="dt-group"><td colspan="6">${escapeLogHtml(t.groupName || "")}</td></tr>`;
            lastGroup = t.groupName;
        }
        t.items.forEach((it, i) => {
            any = true;
            const veh = it.veh;
            const form = veh ? veh.type : "―";
            const p = t.pos[i];
            const badge = it.kind === "train" ? '<span class="dt-badge dt-badge-out">出区待ち</span> '
                : '<span class="dt-badge">' + (it.extra === "express" ? "特急留置" : it.extra === "loco" ? "機関車留置" :
                   it.extra === "special" ? "臨時列車の編成" : it.extra ? "事業用車" : "留置") + '</span> ';
            html += '<tr class="' + (it.kind === "train" ? "is-train" : "is-idle") + '">' +
                `<td class="dt-track">${escapeLogHtml(t.label)}<small> ${t.used}/${t.cars}両</small></td>` +
                `<td class="dt-pos">${t.open === "LR" ? "通り抜け" : "前から"}${i + 1}` +
                    (p && p.blockers ? ` <small class="dt-blk">手前${p.blockers}本</small>` : "") + `</td>` +
                `<td class="dt-no">${escapeLogHtml(it.label)}</td>` +
                `<td>${escapeLogHtml(form)}</td>` +
                `<td class="dt-cars">${it.cars}両</td>` +
                `<td class="dt-state">${badge}${escapeLogHtml(it.sub || "")}</td>` +
                '</tr>';
        });
    });
    (overflow || []).forEach(it => {
        any = true;
        // 図の留置線に収まりきらなかった編成 (シミュレーターは実物より多く詰め込むことがある)
        html += '<tr class="is-over">' +
            '<td class="dt-track">その他</td><td></td>' +
            `<td class="dt-no">${escapeLogHtml(it.label)}</td>` +
            `<td>${escapeLogHtml(it.veh ? it.veh.type : "―")}</td>` +
            `<td class="dt-cars">${it.cars}両</td>` +
            '<td class="dt-state"><span class="dt-badge">構内留置</span> 図に記載のない留置線</td></tr>';
    });
    if (!any) {
        html += '<tr><td colspan="6" class="dt-none">在線している編成はありません。（全て運用中）</td></tr>';
    }
    return html + '</tbody></table>';
}

/** 構内の入換・入出庫の動き (動いているもの・これから動くもの) の表 */
function depotMovesTable(moves) {
    if (!moves || !moves.length) return '<p class="depot-note"><small>いま構内で動いている編成はありません。</small></p>';
    const esc = escapeLogHtml;
    let html = '<table class="depot-table depot-moves"><thead><tr><th>動き</th><th>編成</th><th>どこから → どこへ</th><th>進み</th><th>残り</th></tr></thead><tbody>';
    moves.forEach(m => {
        const what = m.kind === "入換" ? "入換 (手前の編成を引き出して戻す)" : m.kind === "出庫" ? "出庫準備 (出発準備線へ)" : "入庫 (着発線から留置線へ)";
        const to = m.kind === "入換" ? m.from + " (元の位置へ戻す)" : m.to;
        html += '<tr class="is-moving">' +
            `<td>${esc(what)}</td><td class="dt-no">${esc(m.item.label)}</td>` +
            `<td>${esc(m.from)} → ${esc(to)}</td>` +
            `<td>${m.waiting ? "順番待ち" : Math.round(m.progress * 100) + "%"}</td>` +
            `<td>${m.progress >= 1 ? "済み" : Math.ceil(m.remain / 60) + "分"}</td></tr>`;
    });
    return html + '</tbody></table>';
}

function closeDepotModal() {
    document.getElementById('depot-modal').style.display = 'none';
    DEPOT_VIEW.current = null;
}

/** 構内図の拡大・縮小 (ボタンから) */
function depotZoom(step, ev) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    if (step === 0) DEPOT_VIEW.zoom = 3.6;
    else DEPOT_VIEW.zoom = Math.max(DEPOT_VIEW.zoomMin, Math.min(DEPOT_VIEW.zoomMax, DEPOT_VIEW.zoom * (step > 0 ? 1.25 : 0.8)));
    if (DEPOT_VIEW.current) showDepotModal(DEPOT_VIEW.current);
}

function showDepotModal(stationName) {
    const layout = DEPOT_LAYOUTS[stationName];
    const title = document.getElementById('depot-modal-title');
    const content = document.getElementById('depot-modal-content');
    if (!title || !content) return;
    DEPOT_VIEW.current = stationName;

    const items = collectDepotItems(stationName);
    const trainCount = items.filter(i => i.kind === "train").length;
    const idleCount = items.filter(i => i.kind === "idle").length;

    if (!layout || !layout.tracks || !layout.tracks.length) {
        const disp = DEPOTS[stationName] ? DEPOTS[stationName].display : stationName;
        title.innerHTML = `${escapeLogHtml(disp)} <span class="depot-sub">留置車両</span>`;
        content.innerHTML = '<p class="dt-none">この留置場の構内配線図は未登録です。</p>' +
            depotDetailTable({ tracks: [] }, items);
        document.getElementById('depot-modal').style.display = 'flex';
        return;
    }

    const placed = assignDepotSlots(layout, items);
    const capCars = placed.tracks.reduce((s, t) => s + t.cars, 0);
    const onTrack = placed.tracks.reduce((s, t) => s + t.used, 0);
    const st = (typeof DepotYard !== "undefined") ? DepotYard.state(stationName) : null;

    title.innerHTML =
        `${escapeLogHtml(layout.title)}` +
        `<span class="depot-sub">${escapeLogHtml(layout.owner)}</span>`;

    content.innerHTML =
        '<div class="depot-stats">' +
            `<span class="ds-item"><b>${placed.tracks.length}</b> 線 <small>(${capCars}両収容)</small></span>` +
            `<span class="ds-item">在線 <b>${trainCount + idleCount}</b> 編成 <small>(出区待ち ${trainCount} / 留置 ${idleCount})</small></span>` +
            `<span class="ds-item">図上 <b>${onTrack}</b> 両` +
                (placed.overflow.length ? ` <small>＋その他の留置線 ${placed.overflow.length}編成</small>` : '') +
            '</span>' +
            (st ? `<span class="ds-item">入換 <b>${st.shunts}</b> 回 <small>(${Math.round(st.shuntSec / 60)}分)</small>` +
                  ` ／ 入換中 <b>${placed.moves.filter(m => !m.waiting && m.progress < 1).length}</b> 本</span>` : '') +
            '<span class="ds-zoom" onclick="event.stopPropagation()">' +
                '<button type="button" onclick="depotZoom(-1, event)">縮小</button>' +
                '<button type="button" onclick="depotZoom(0, event)">標準</button>' +
                '<button type="button" onclick="depotZoom(1, event)">拡大</button>' +
            '</span>' +
        '</div>' +
        `<p class="depot-note">${escapeLogHtml(layout.note)}<br><small>元にした図: ${escapeLogHtml(layout.src || "")}。` +
            '行き止まりの線では奥 (車止めの側) から詰めて並べ、出区は出口側の編成から出す。</small></p>' +
        '<div class="depot-legend">' +
            '<span><i class="dl-box" style="background:#20F80D"></i>普通</span>' +
            '<span><i class="dl-box" style="background:#FF883B"></i>快速</span>' +
            '<span><i class="dl-box" style="background:#0044FF"></i>新快速</span>' +
            '<span><i class="dl-box" style="background:#000"></i>回送</span>' +
            '<span><i class="dl-box" style="background:#37474f"></i>留置(待機編成)</span>' +
            '<span><i class="dl-box" style="background:#AB83B2"></i>特急編成</span>' +
            '<span><i class="dl-box" style="background:#8D4A1F"></i>機関車</span>' +
            '<span><i class="dl-box" style="background:#6D5D4B"></i>事業用車 (検測車・除雪車・クモヤ・工臨の貨車)</span>' +
            '<span><i class="dl-box" style="background:#1F3A5F"></i>銀河・瑞風</span>' +
            '<span><i class="dl-box" style="background:#fff;border:1px dashed #FFD600"></i>入換中</span>' +
            '<span><i class="dl-line dl-stab"></i>電留線</span>' +
            '<span><i class="dl-line dl-arr"></i>着発線</span>' +
            '<span><i class="dl-line dl-shed"></i>検修庫</span>' +
            '<span><i class="dl-line dl-wash"></i>洗浄線</span>' +
            '<span><i class="dl-line dl-siding"></i>入出区・引上線</span>' +
            '<span><i class="dl-line dl-loco"></i>機待線</span>' +
        '</div>' +
        '<div class="depot-diagram" onclick="event.stopPropagation()">' + depotSvg(layout, placed, DEPOT_VIEW.zoom) + '</div>' +
        depotMovesTable(placed.moves) +
        depotDetailTable(placed, placed.overflow);

    document.getElementById('depot-modal').style.display = 'flex';
}
