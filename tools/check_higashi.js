/* おおさか東線 (大阪 (うめきた)〜新大阪〜放出〜久宝寺) と直通快速 (大阪〜久宝寺〜奈良) の確認。
   使い方: node tools/harness.js --seed=20260922 tools/check_higashi.js        (--h=時間 で走らせる長さ。既定 25)
   ・途中の駅の番線は 1番 = 大阪方面・2番 = 久宝寺方面。鴫野は 1・2番、放出は 2・3番 (上下どちらも)、久宝寺は 2番着・3番発、
     大阪 (うめきた) は 21〜24番で、おおさか東線の折り返しは 22・23番
   ・大阪発の普通・直通快速が時刻表 (HIGASHI_OSAKA_TT) の時刻に出る (毎時の本数・遅れ・出せなかった枠)
   ・久宝寺発の枠・放出始発も出る。久宝寺止まりは 2番 → 引上線 → 3番 で折り返す
   ・直通快速は 奈良〜大阪 を走り、HIGASHI_RAPID_STOPS だけに停まる (南吹田・鴫野・JR俊徳道・JR長瀬・衣摺加美北・新加美・八尾〜三郷は通過)
   ・夜中 (1時) に 大阪 (うめきた) に1本・放出に2本が夜を明かしている
   ・おおさか東線の列車が 学研都市線の放出の電留線に入らない・221系以外が入らない・20分以上動けない列車が無い
   奈良支所の編成がまだ無いときは、仮の編成 (HIGASHI_STUB_STOCK) を使う。 */
'use strict';
// 奈良支所の編成が入ったので仮の編成は使わない (HIGASHI_STUB_STOCK)
__boot();
if (__argv.indexOf('--calm') >= 0) { CONFIG.majorIncidentChance = 0; game.recovery.majorAt = Infinity; game.incidents.nextAt = Infinity; game.nextMinorTroubleTime = Infinity; game.incidents.trigger = () => null; game.incidents.triggerArea = () => null; }   // 輸送障害の無い日で比べる
const G = game, tm = G.trackMgr;
let fail = 0;
const ok = (label, cond, detail) => { console.log((cond ? '  OK   ' : '  NG   ') + label + (detail ? '  (' + detail + ')' : '')); if (!cond) fail++; };
const head = (s) => console.log('\n=== ' + s + ' ===');

// ------------------------------------------------------------------ 番線
head('番線');
const labs = (st, tid) => { const b = stationBlockOn(G, tid, st); return b ? b.lanes.map((x, i) => platformLabelOf(st, tid, i)).join('/') : '(なし)'; };
HIGASHI_MID_STATIONS.forEach(n => ok(n + ' は 2番 = 久宝寺方面・1番 = 大阪方面', labs(n, 'Higashi_Up') === '2' && labs(n, 'Higashi_Down') === '1',
                                     labs(n, 'Higashi_Up') + ' | ' + labs(n, 'Higashi_Down')));
/* 乗り換えの駅は1つの駅の共通の番線の表 (MERGED_STATIONS)。おおさか東線の線路から入れる番線 (進路の表) を見る */
const arr = (st, tid) => { const k = platKey(st, tid); const d = STATION_ROUTES[k]; return d && d.arrive && d.arrive[tid] ? d.arrive[tid].join('/') : '(なし)'; };
ok('鴫野 は 1番 = 久宝寺方面・2番 = 大阪方面', arr('鴫野', 'Higashi_Up') === '1' && arr('鴫野', 'Higashi_Down') === '2', arr('鴫野', 'Higashi_Up') + ' | ' + arr('鴫野', 'Higashi_Down'));
ok('放出 は 1番 = 久宝寺方面・3番 = 大阪方面 (学研都市線と1つの駅。2026-12 利用者の指摘で実物どおりに)', arr('放出', 'Higashi_Up') === '1' && arr('放出', 'Higashi_Down') === '3' &&
   stationBlockOn(G, 'Higashi_Up', '放出').lanes === stationBlockOn(G, 'Tozai_Up', '放出').lanes);
ok('久宝寺 は 2番着・3番発 (大和路線と1つの駅)', arr('久宝寺', 'Higashi_Up') === '2' && arr('久宝寺', 'Higashi_Down') === '3');
ok('大阪 (うめきた) は 新大阪方から 23・22番に着く', arr('大阪', 'UmedaN_Down') === '23/22', arr('大阪', 'UmedaN_Down'));
ok('時刻表の大阪発 普通 67本・直通快速 4本 (平日)', higashiTimetable(false).filter(e => e.st === '大阪' && !e.rapid).length === 67 &&
   higashiTimetable(false).filter(e => e.st === '大阪' && e.rapid).length === 4);

// ------------------------------------------------------------------ 走らせる
const HOURS = Number((__argv.find(a => a.indexOf('--h=') === 0) || '--h=25').slice(4));
const day0 = Math.floor(G.currentTime / 86400);
const stops = {};          // 直通快速の列車番号 → 停まった駅
const stuck = {};          // 列車番号 → いちばん長く動けなかった秒
const stuckWhere = {};
const feedWhere = {};     // 直通快速の枠 → 送り込みの回送の最後の居場所     // 列車番号 → 20分動けなくなったときの場所
const badStock = new Set(), inTozaiDepot = new Set();
let night = null;
const seenRapid = new Set(), rapidNara = new Set(), rapidOsaka = new Set();
for (let k = 0; k < HOURS * 3600 / CONFIG.TICK_SEC; k++) {
    G.update();
    const h = (G.currentTime / 3600) % 24;
    for (const t of G.trains) {
        if (t.state === 'finished') continue;
        const own = isHigashiTrack(t.trackId) || t.higashi || HIGASHI_NOS.has(t.trainNo);
        if (!own) continue;
        if (isHigashiTrack(t.trackId) && ['特急', '貨物'].indexOf(t.type) < 0 && (t.vehicles || []).some(v => !VEH.is221(v))) badStock.add(t.trainNo + ' ' + t.vehicles.map(v => v.id).join('+'));
        if (t.state === 'in_depot' && DEPOTS['放出'] && DEPOTS['放出'].trains.indexOf(t) >= 0) inTozaiDepot.add(t.trainNo);
        if (t.higashiRapid && HIGASHI_NOS.has(t.trainNo) && /^21\d\dM$/.test(t.trainNo)) {
            seenRapid.add(t.trainNo);
            const n = higashiHere(t);
            if (n && t.state === 'stopped') (stops[t.trainNo] = stops[t.trainNo] || new Set()).add(n);
            if (n === '奈良' && t.dest === '奈良') rapidNara.add(t.trainNo);
            if (n === '大阪' && t.dest === '大阪' && higashiOnLine(t)) rapidOsaka.add(t.trainNo);
        }
        if (t.state !== 'waiting_start' && t.state !== 'turning_back' && !t.higashiStable) {
            const key = t.trainNo || '(番号なし)';
            stuck[key] = Math.max(stuck[key] || 0, t.stuckTime || 0);
            if ((t.stuckTime || 0) >= 1200 && !stuckWhere[key]) {
                const b = tm.blocks[t.trackId][t.currBlockIndex], nb = tm.blocks[t.trackId][t.currBlockIndex + t.dir];
                stuckWhere[key] = stabledClock(h) + ' ' + t.type + '>' + t.dest + ' ' + t.state + ' ' + t.trackId + '@' + t.currBlockIndex +
                    (blockStationName(b) ? '(' + blockStationName(b) + ')' : '') + ' 前: ' +
                    (nb ? nb.lanes.map(x => x ? x.trainNo + '/' + x.state + '>' + x.dest : '空').join(',') : '?');
            }
        }
    }
    // 直通快速 (大阪発) の送り込みの回送の居場所 (出せなかったときの手がかり)
    if (k % 40 === 0) (G.spawner.higashiSlotDays && G.spawner.higashiSlotDays[day0] || []).forEach(s => {
        if (!s.rapid || s.done || !s.feed) return;
        const f = G.trains.find(o => o.trainNo === s.feed && o.state !== 'finished');
        feedWhere[s.name] = stabledClock(h) + ' ' + (f ? f.state + ' ' + f.trackId + '@' + f.currBlockIndex + '(' + (higashiHere(f) || '駅間') + ') 行先 ' + f.dest + ' stuck ' + Math.round(f.stuckTime || 0) : '(居ない)');
    });
    if (!night && h >= 1.0 && h < 1.1 && Math.floor(G.currentTime / 86400) > day0) {
        night = { 大阪: higashiStabledAt(G, '大阪').length, 放出: higashiStabledAt(G, '放出').length };
    }
}

// ------------------------------------------------------------------ 時刻表どおりか
head('時刻表 (平日) と実際の発車 (' + HOURS + '時間)');
const slots = G.spawner.higashiSlotsOf(day0);
const byHour = {};
slots.forEach(s => {
    const hh = Math.floor((s.at / 3600) % 24);
    const k = s.st + (s.rapid ? '(直快)' : '');
    const r = (byHour[k] = byHour[k] || {})[hh] = (byHour[k][hh] || { tt: 0, go: 0 });
    r.tt++;
    if (s.done && !s.missed) r.go++;
});
for (const k in byHour) {
    const hs = Object.keys(byHour[k]).map(Number).sort((a, b) => a - b);
    console.log('  ' + k.padEnd(10) + hs.map(h => h + '時 ' + byHour[k][h].go + '/' + byHour[k][h].tt).join('  '));
}
const done = slots.filter(s => s.done && !s.missed);
const missed = slots.filter(s => s.missed);
const late = done.map(s => s.late || 0).sort((a, b) => a - b);
const med = late.length ? late[Math.floor(late.length / 2)] : 0;
const p90 = late.length ? late[Math.floor(late.length * 0.9)] : 0;
ok('出せなかった枠が 3本以下', missed.length <= 3, missed.length + '本 ' + missed.slice(0, 6).map(s => s.st + ' ' + stabledClock((s.at / 3600) % 24) + ' ' + s.name).join(', '));
ok('発車の遅れ 中央値 2分以内・9割が 6分以内', med <= 120 && p90 <= 360, '中央値 ' + Math.round(med / 6) / 10 + '分 9割 ' + Math.round(p90 / 6) / 10 + '分');
const spawned = slots.filter(s => s.spawned);
console.log('  その駅で新しく出した枠 ' + spawned.length + '本 (大阪 ' + spawned.filter(s => s.st === '大阪').length +
            '・久宝寺 ' + spawned.filter(s => s.st === '久宝寺').length + '・放出 ' + spawned.filter(s => s.st === '放出').length + ')' +
            '  奈良へ回送 ' + (G.ops.stats.higashiToNara || 0) + '本 ' + JSON.stringify(G.ops.stats.higashiToNaraWhy || {}) + '  久宝寺の引上線 ' + (G.ops.stats.higashiPullout || 0) + '回');
ok('昼 (9〜17時) は大阪・久宝寺に着いた列車の折り返しで回る (その駅で新しく出す枠が昼に 4本以下)',
   spawned.filter(s => { const h = (s.at / 3600) % 24; return h >= 9 && h < 17; }).length <= 4);
ok('久宝寺止まりは 2番 → 引上線 → 3番 で折り返す', (G.ops.stats.higashiPullout || 0) >= 30, (G.ops.stats.higashiPullout || 0) + '回');

// ------------------------------------------------------------------ 直通快速
head('直通快速');
const rapidSlots = slots.filter(s => s.rapid);
ok('大阪発 奈良行きの直通快速 4本が出る', rapidSlots.filter(s => s.done && !s.missed).length === 4,
   rapidSlots.map(s => stabledClock((s.at / 3600) % 24) + (s.done && !s.missed ? '○' : '×')).join(' '));
rapidSlots.filter(s => s.missed).forEach(s => console.log('      ' + s.name + ' 送り込み ' + (s.feed || 'なし') + ' ' + (feedWhere[s.name] || '')));
const downs = HIGASHI_RAPID.weekday.down.map(r => r[2]);
ok('奈良発 大阪行きの直通快速 4本が大阪に着く', downs.every(n => rapidOsaka.has(n)), downs.map(n => n + (rapidOsaka.has(n) ? '○' : '×')).join(' '));
ok('大阪発の直通快速が奈良に着く', HIGASHI_RAPID.weekday.up.map(r => r[2]).filter(n => rapidNara.has(n)).length >= 3,
   HIGASHI_RAPID.weekday.up.map(r => r[2] + (rapidNara.has(r[2]) ? '○' : '×')).join(' '));
const PASS = ['南吹田', '鴫野', 'JR俊徳道', 'JR長瀬', '衣摺加美北', '新加美', '八尾', '志紀', '柏原', '高井田', '河内堅上', '三郷'];
const badStops = [];
Object.keys(stops).forEach(no => stops[no].forEach(n => { if (PASS.indexOf(n) >= 0) badStops.push(no + ':' + n); }));
ok('直通快速は通過駅に停まらない', badStops.length === 0, badStops.slice(0, 6).join(' ') || Object.keys(stops).length + '本を見た');
const want = ['新大阪', 'JR淡路', '城北公園通', 'JR野江', '放出', '高井田中央', 'JR河内永和', '久宝寺'];
const miss = [];
Object.keys(stops).forEach(no => { if (rapidOsaka.has(no) || rapidNara.has(no)) want.forEach(n => { if (!stops[no].has(n)) miss.push(no + ':' + n); }); });
ok('直通快速は停車駅に停まる (おおさか東線の中)', miss.length === 0, miss.slice(0, 6).join(' '));

// ------------------------------------------------------------------ 夜・編成・立ち往生
head('夜を明かす列車・編成・立ち往生');
// 放出の2本目は、通る列車がもう無いときだけ夜を明かす (遅れて通る列車があれば奈良へ帰る) ので 1〜2本
ok('夜中 1時に 大阪 (うめきた) 1本・放出 1〜2本が夜を明かしている', !!night && night['大阪'] === 1 && night['放出'] >= 1 && night['放出'] <= 2, JSON.stringify(night));
ok('おおさか東線に 221系以外の編成が入らない', badStock.size === 0, [...badStock].slice(0, 4).join(', '));
ok('おおさか東線の列車が学研都市線の放出の電留線に入らない', inTozaiDepot.size === 0, [...inTozaiDepot].join(', '));
const longStuck = Object.keys(stuck).filter(k => stuck[k] >= 1200);
ok('20分以上動けなかった列車が無い', longStuck.length === 0, longStuck.slice(0, 6).map(k => k + ' ' + Math.round(stuck[k] / 60) + '分').join(', '));
longStuck.slice(0, 8).forEach(k => console.log('      ' + k + ' ' + (stuckWhere[k] || '')));

console.log('\n' + (fail ? '>>> ' + fail + ' 件 不合格' : '>>> すべて合格'));
