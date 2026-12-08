/* 新しい線区の快速の名前と色 (2026-12。利用者の指摘)。

   ■ 名前 (trainServiceName。列車情報・列車一覧・発車標・線路図の札が使う)
     大和路線     … 大和路快速 (時刻表の「大快」)。ほかは 快速・区間快速 のまま
     おおさか東線 … 直通快速 (新大阪・大阪〜久宝寺〜奈良。大和路線の上を走るときも)
     奈良線       … みやこ路快速 (区間快速はそのまま)
     阪和線       … 関空快速・紀州路快速 (併結した8両と、時刻表の「直」は「関空快速・紀州路快速」)
     それ以外の新しい線区の快速は 快速
   ■ 色 (trainColorKey → TID_TYPE_COLORS・CONFIG.colors)
     直通快速 … 紺色 / 関空快速 … 青 / 紀州路快速 … 橙 (ふつうの快速とは別の色) / 関空快速・紀州路快速 (8両) … 青 */

const NEWLINE_TYPE_COLORS = {
    "直通快速":            { bg: "#1B2A6B", text: "#FFFFFF" },   // 紺色
    "関空快速":            { bg: "#0B6FC4", text: "#FFFFFF" },   // 青
    "紀州路快速":          { bg: "#F2A900", text: "#101014" },   // 橙 (快速の #E57B1A より明るい)
    "関空快速・紀州路快速": { bg: "#0B6FC4", text: "#FFFFFF" }
};

/** 新しい線区の快速の名前。当てはまらなければ null */
function newLineRapidName(t) {
    if (!t || t.type !== "快速") return null;
    // おおさか東線の直通快速 (大和路線の上を走るときも)
    if (t.higashiRapid || /^21[01]\dM$/.test(t.trainNo || "")) return "直通快速";
    if (t.yjKind === "direct") return "直通快速";
    // 奈良線
    if (t.naraKind === "みやこ路快速") return "みやこ路快速";
    if (t.naraKind === "区間快速") return "区間快速";
    // 大和路線
    if (t.yjKind === "yamatoji") return "大和路快速";
    if (t.yjKind === "section") return "区間快速";
    if (t.yjKind === "rapid") return "快速";
    // 阪和線
    if (t.hanwaKind) {
        // 時刻表の「直」は、日根野で併結して環状線へ直通する関空快速・紀州路快速
        if (t.hanwaKind === "直通快速") return "関空快速・紀州路快速";
        if (t.hanwaKind === "関空快速" || t.hanwaKind === "紀州路快速" || t.hanwaKind === "関空快速・紀州路快速" || t.hanwaKind === "区間快速") return t.hanwaKind;
        return "快速";
    }
    // そのほかの新しい線区の快速
    const L = typeof branchLineOfTrack === "function" ? branchLineOfTrack(t.trackId) : null;
    if (L && L.isNew) return "快速";
    return null;
}

if (typeof trainServiceName === "function") {
    const prevName = trainServiceName;
    trainServiceName = function (t) {
        const n = newLineRapidName(t);
        if (n) {
            // 併結した8両 (関空快速 + 紀州路快速) は両方の名前
            if ((n === "関空快速" || n === "紀州路快速") && (t.vehicles || []).length >= 2 && t.hanwaKind && t.hanwaKind.indexOf("・") >= 0) return t.hanwaKind;
            return n;
        }
        return prevName(t);
    };
}
if (typeof trainColorKey === "function") {
    const prevColor = trainColorKey;
    trainColorKey = function (t) {
        const n = newLineRapidName(t);
        if (n && NEWLINE_TYPE_COLORS[n]) return n;
        return prevColor(t);
    };
}
// 色の表に足す (Super-TID の TID_TYPE_COLORS・線路図の CONFIG.colors)
if (typeof TID_TYPE_COLORS !== "undefined") Object.assign(TID_TYPE_COLORS, NEWLINE_TYPE_COLORS);
if (typeof CONFIG !== "undefined" && CONFIG.colors) {
    for (const k in NEWLINE_TYPE_COLORS) {
        if (!CONFIG.colors[k]) CONFIG.colors[k] = { bg: NEWLINE_TYPE_COLORS[k].bg, text: NEWLINE_TYPE_COLORS[k].text === "#FFFFFF" ? "#fff" : "#000" };
    }
}
