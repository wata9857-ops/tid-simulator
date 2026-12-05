/* 山崎の下り待避線 (下待) の確認。
   使い方: node tools/harness.js --seed=20260922 tools/check_yamazaki.js
   ・下り外側線の 回送 (はまかぜ・こうのとり の送り込みを含む)・貨物 などが下待に入る
   ・下待に居るあいだに、快速・新快速・特急 が 1番 を通って追い抜く
   ・山崎に停まる旅客列車は下待に入らない
   ・山崎で10分を超えて動けない列車が無い */
'use strict';
__boot();
const fails = [];
function ok(c, msg, extra) { console.log((c ? '  OK   ' : '  NG   ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails.push(msg); }
const SEC = 24 * 3600;
const refugeUse = {};         // 下待に入った列車 (種別ごとの本数)
const refugeSeen = new Set();
const refugeNames = [];
const passengerInRefuge = [];
const overtaken = new Set();  // 下待で追い抜かれた列車
const overtakeLog = [];
const stay = {};              // 列車 → 山崎に居続けた秒数
let maxStay = 0, maxStayWho = '';
const maxByTrack = {};        // 線路 → { s: 最長の秒数, who }
__run(SEC, (g) => {
    const here = {};
    g.trains.forEach(t => {
        if (t.state === 'finished' || t.state === 'in_depot') return;
        const b = (g.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
        if (!b || !isRealStationBlock(b) || blockStationName(b) !== '山崎') return;
        const key = t.id + '|' + t.trainNo;
        here[key] = true;
        stay[key] = (stay[key] || 0) + CONFIG.TICK_SEC;
        const tk = t.trackId;
        if (!maxByTrack[tk] || stay[key] > maxByTrack[tk].s) maxByTrack[tk] = { s: stay[key], who: t.trainNo + ' ' + t.type + ' ' + (platformLabelOf('山崎', tk, t.lane) || '?') + ' ' + Math.floor(((g.currentTime / 3600) % 24) * 60) + '分' };
        if (stay[key] > maxStay) { maxStay = stay[key]; maxStayWho = t.trainNo + ' ' + t.type + ' ' + t.trackId + ' ' + (platformLabelOf('山崎', t.trackId, t.lane) || '?'); }
        if (t.trackId !== 'Down_Out') return;
        const lbl = platformLabelOf('山崎', t.trackId, t.lane);
        if (lbl !== '下待') return;
        if (!refugeSeen.has(key)) {
            refugeSeen.add(key);
            refugeUse[t.type] = (refugeUse[t.type] || 0) + 1;
            if (refugeNames.length < 15) refugeNames.push(t.trainNo + '(' + t.type + '→' + t.dest + ')');
        }
        if (t.passengerStopsAt('山崎')) passengerInRefuge.push(t.trainNo + ' ' + t.type);
        // 同じブロックの他の線に速い列車 (追い抜き)
        b.lanes.forEach(x => {
            if (x && x !== t && ['快速', '新快速', '特急'].indexOf(x.type) >= 0 && !overtaken.has(key)) {
                overtaken.add(key);
                if (overtakeLog.length < 10) overtakeLog.push(t.trainNo + '(' + t.type + ') ← ' + x.trainNo + '(' + x.type + ')');
            }
        });
    });
    for (const k in stay) if (!here[k]) delete stay[k];
});
console.log('  下待に入った列車: ' + JSON.stringify(refugeUse));
console.log('  例: ' + refugeNames.join(' '));
console.log('  追い抜きの例: ' + overtakeLog.join(' / '));
console.log('  山崎に居続けた最長: ' + maxStay + '秒 ' + maxStayWho);
for (const tk in maxByTrack) console.log('    ' + tk + ': ' + maxByTrack[tk].s + '秒 ' + maxByTrack[tk].who);
const total = Object.values(refugeUse).reduce((a, b) => a + b, 0);
ok(total >= 5, '下り外側線の回送・貨物などが下待に入る', total);
ok(Object.keys(refugeUse).every(ty => ['普通', '快速', '新快速', '特急'].indexOf(ty) < 0), '下待に入るのは旅客の定期列車以外だけ', Object.keys(refugeUse).join(','));
ok(overtaken.size >= 3, '下待に居る列車を快速・新快速・特急が追い抜く', overtaken.size);
ok(passengerInRefuge.length === 0, '山崎に停まる旅客列車が下待に入らない', passengerInRefuge.slice(0, 5).join(','));
ok(maxStay <= 600, '山崎で10分を超えて動けない列車が無い', maxStay + '秒');
console.log(fails.length ? '\n不合格 ' + fails.length + '件' : '\nすべて合格');
