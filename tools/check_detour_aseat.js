/* 湖西線の強風によるサンダーバードの米原経由の迂回と、新快速の Aシート (js/38l-aseat-detour.js) を確かめる。
   使い方: node tools/harness.js --seed=20260922 tools/check_detour_aseat.js
   ・10時に湖西線の強風 (kaze) を起こし、規制中のサンダーバードが湖西線に入らず米原を通って
     敦賀 (下り)・京都 (上り) まで走ること、線路の上で飛ばない (同じ線路で1刻みに大きく進まない) こと
   ・規制が解けたあとに走り出したサンダーバードは湖西線経由に戻ること
   ・Aシート付きの新快速が走り、Aシート編成 (V3・V4・U10・U11) で組まれ、種別の表示が「A新快速」になること
   ・Aシート編成が新快速・回送以外に入らないこと */
'use strict';
__boot();
const g = game;
let fails = [];
const fail = (m) => { if (fails.length < 30) fails.push(m); };

// 10時まで進める
const startAt = g.currentTime;
__run(Math.max(0, 10 * 3600 - (startAt % 86400)));
if (!g.disruptionPlus) __run(60);
const inc = g.incidents.triggerArea(DPLUS_WIND_TYPE, DPLUS_WIND_AREAS[1]);
if (!inc) fail("強風の障害を起こせなかった");
const windFrom = g.currentTime;
let windEnd = null;

const tbs = new Map();         // Train -> { detour, stations:Set, onKosei, last, tid, idx, dir, dest }
const aseatBad = new Set();
let labelChecked = 0, labelBad = 0;

__run(16 * 3600, (gg, i) => {
    if (windEnd === null && !koseiWindActive(gg)) windEnd = gg.currentTime;
    for (const t of gg.trains) {
        if (isThunderbird(t)) {
            let r = tbs.get(t);
            if (!r) { r = { stations: new Set(), detour: false, onKosei: false, born: gg.currentTime, dir: t.dir, dest: t.dest, tid: null, idx: -1 }; tbs.set(t, r); }
            if (t.state === "finished" || t.state === "in_depot" || t.currBlockIndex < 0) continue;
            if (t.tbDetour) r.detour = true;
            if (String(t.trackId).indexOf("Kosei") === 0) {
                r.onKosei = true;
                if (t.tbDetour) fail(`${t.trainNo} は迂回中なのに湖西線にいる`);
            }
            const b = (gg.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
            if (b && isRealStationBlock(b)) r.stations.add(blockStationName(b));
            if (r.tid === t.trackId && r.idx >= 0 && Math.abs(t.currBlockIndex - r.idx) > 20) fail(`${t.trainNo} が ${t.trackId} で ${r.idx}→${t.currBlockIndex} に飛んだ`);
            r.tid = t.trackId; r.idx = t.currBlockIndex;
        }
        if (i % 60 === 0 && t.vehicles && t.vehicles.some(v => v && v.aSeat) &&
            t.state !== "finished" && t.state !== "in_depot" && ["新快速", "回送", "臨時"].indexOf(t.type) < 0) {
            aseatBad.add(`${t.trainNo} ${t.type} ${t.vehicles.map(v => v.id).join("+")}`);
        }
        if (i % 60 === 0 && isAseatRun(t)) {
            labelChecked++;
            if (trainTypeLabel(t).indexOf("A新快速") !== 0 || trainServiceLabel(t).indexOf("Aシート") < 0) labelBad++;
        }
    }
});

// ---- 迂回の集計
let det = 0, detDone = 0, detMaibara = 0, afterKosei = 0, afterTotal = 0;
const hh = (s) => { const d = s % 86400; return `${Math.floor(d / 3600)}:${String(Math.floor(d % 3600 / 60)).padStart(2, "0")}`; };
for (const [t, r] of tbs) {
    if (r.detour) {
        det++;
        if (r.stations.has("米原")) detMaibara++;
        const goal = r.dir === 1 ? "敦賀" : "京都";
        const done = t.state === "finished" || t.state === "in_depot" || g.trains.indexOf(t) < 0;
        if (r.stations.has(goal)) detDone++;
        else if (done) fail(`迂回の ${t.trainNo} (${r.dir === 1 ? "大阪→敦賀" : "敦賀→大阪"}) が${goal}に着かないまま終わった`);
    } else if (windEnd !== null && r.born > windEnd + 600 && r.stations.size > 0) {
        afterTotal++;
        if (r.onKosei) afterKosei++;
    }
}
console.log(`強風: ${hh(windFrom)}〜${windEnd === null ? "(続いている)" : hh(windEnd)}  迂回したサンダーバード ${det}本 (米原を通過 ${detMaibara}・行先側に到達 ${detDone})`);
console.log(`規制解除のあとに出たサンダーバード ${afterTotal}本のうち湖西線経由 ${afterKosei}本`);
if (det === 0) fail("強風のあいだに迂回したサンダーバードが無い");
if (detMaibara < det - 2) fail("米原を通らない迂回列車がある");
if (windEnd === null) fail("強風の規制が解けなかった");
else if (afterTotal > 0 && afterKosei < afterTotal * 0.8) fail("規制解除のあとも湖西線経由に戻らない");

// ---- Aシート
const units = __api.game.fleet.all.filter(v => v.aSeat).map(v => v.id).sort();
console.log(`Aシート編成: ${units.join("・")}`);
if (units.join(",") !== "U10,U11,V3,V4") fail("Aシート編成の印が V3・V4・U10・U11 になっていない: " + units.join(","));
const s = g.aSeat || { runs: [], total: 0 };
console.log(`Aシート付きの新快速 (累計 ${s.total}本、きょう ${s.runs.length}本):`);
s.runs.forEach(r => console.log(`  ${hh(r.at)} ${r.trainNo} ${r.from}→${r.dest} ${r.unit}`));
if (s.total < 2) fail(`Aシート付きの新快速が少ない (${s.total}本 / 設定 12本)`);
if (s.total > 12 * 2) fail("Aシート付きの新快速が設定より多い");
console.log(`表示の確認 ${labelChecked}回 (不一致 ${labelBad})`);
if (labelBad) fail("Aシートの表示 (A新快速 / Aシート 9号車) が出ていない列車がある");
if (aseatBad.size) fail("Aシート編成が新快速以外に入った: " + [...aseatBad].slice(0, 5).join(" / "));

if (fails.length) { console.log("NG"); fails.forEach(f => console.log("  - " + f)); }
else console.log("OK");
