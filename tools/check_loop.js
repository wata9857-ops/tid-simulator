/* 大阪環状線・桜島線 (JRゆめ咲線) の確認。
   使い方: node tools/harness.js --seed=20260922 tools/check_loop.js   (--tid を付けると Super-TID の読み込みも)
   ・番線: 中間駅は 1 = 内回り・2 = 外回り (今宮 4/3)、天王寺 11/12・13/14、大阪 1/2、京橋 3/4、西九条 4/1 と中線 2・3、桜島 1・2
   ・天王寺・大阪・京橋・西九条 (中線)・桜島は番線を上下で共有し、そこで向きを変えられる。ほかの駅では折り返せない
   ・時刻表 (docs/data/loop-tt.md) の普通の枠: 天王寺の発車が時刻表どおりの本数で出る (毎時 ±1)、取り消した枠が少ない
   ・環状運転の列車が一周して天王寺に着き、次の枠を受け持つ (列車番号が変わる)
   ・ゆめ咲線: 直通 (天王寺・大阪 → 桜島) とシャトル (西九条 → 桜島) が走り、桜島へ着く。毎時の本数が目安 ±2
   ・西九条の中線は1線
   ・環状線・ゆめ咲線の上で 15分以上動けない列車が居ない
   ・夜中 1時に桜島で編成が夜を明かしている */
'use strict';
__boot();
const g = game, tm = g.trackMgr;
let fail = 0;
const ok = (label, cond, detail) => { console.log((cond ? '  OK   ' : '  NG   ') + label + (detail ? '  (' + detail + ')' : '')); if (!cond) fail++; };
const head = (s) => console.log('\n=== ' + s + ' ===');

// ------------------------------------------------------------------ 番線
head('番線 (配線略図 940〜943・各駅ののりば)');
const lab = (st, tid) => {
    const b = (tm.blocks[tid] || []).find(x => x.x !== -1000 && isRealStationBlock(x) && blockStationName(x) === st);
    return b ? b.lanes.map((_, l) => platformLabelOf(st, tid, l)).join('/') : '(駅なし)';
};
const EXPECT = [
    ['天満', 'LoopE_Up', '2'], ['天満', 'LoopE_Down', '1'], ['鶴橋', 'LoopE_Up', '2'], ['鶴橋', 'LoopE_Down', '1'],
    ['野田', 'LoopW_Up', '1'], ['野田', 'LoopW_Down', '2'], ['弁天町', 'LoopW_Up', '1'], ['弁天町', 'LoopW_Down', '2'],
    ['安治川口', 'Sakurajima_Up', '2'], ['安治川口', 'Sakurajima_Down', '1'],
    ['桜島', 'Sakurajima_Up', '1/2'], ['桜島', 'Sakurajima_Down', '1/2']
];
const bad = EXPECT.filter(([st, tid, want]) => lab(st, tid) !== want).map(([st, tid, want]) => st + ' ' + tid + ' ' + lab(st, tid) + ' (期待 ' + want + ')');
ok('途中駅の番線', bad.length === 0, bad.join(' / ') || EXPECT.length + '件');
// 1つの駅にした乗り換え駅・両端: その線路から入れる番線
const arr = (st, tid) => (stationRouteLanes(st, tid, 'arrive') || []).map(l => platformLabelOf(st, tid, l)).join('/');
const EXPECT_ARR = [
    ['天王寺', 'LoopW_Up', '11/12・13'], ['天王寺', 'LoopW_Down', '14/12・13'],
    ['大阪', 'LoopE_Up', '2'], ['大阪', 'LoopE_Down', '1'], ['京橋', 'LoopE_Up', '4'], ['京橋', 'LoopE_Down', '3'],
    ['西九条', 'LoopW_Up', '4'], ['西九条', 'LoopW_Down', '1'], ['西九条', 'Sakurajima_Down', '2・3'],
    ['新今宮', 'LoopW_Up', '1'], ['新今宮', 'LoopW_Down', '4'], ['今宮', 'LoopW_Up', '4'], ['今宮', 'LoopW_Down', '3'],
    ['福島', 'LoopE_Up', '2'], ['福島', 'LoopW_Up', '1'], ['寺田町', 'LoopE_Up', '2'], ['寺田町', 'LoopW_Down', '2']
];
const badA = EXPECT_ARR.filter(([st, tid, want]) => arr(st, tid) !== want).map(([st, tid, want]) => st + ' ' + tid + ' ' + arr(st, tid) + ' (期待 ' + want + ')');
ok('乗り換え駅・両端で入れる番線', badA.length === 0, badA.join(' / ') || EXPECT_ARR.length + '件');
const shared = (st, a, b) => {
    const x = (tm.blocks[a] || []).find(y => y.x !== -1000 && isRealStationBlock(y) && blockStationName(y) === st);
    const z = (tm.blocks[b] || []).find(y => y.x !== -1000 && isRealStationBlock(y) && blockStationName(y) === st);
    return !!x && !!z && x.lanes === z.lanes;
};
ok('天王寺は環状線の上下と大和路線で番線を共有 (1つの駅)', shared('天王寺', 'LoopW_Up', 'LoopW_Down') && shared('天王寺', 'LoopW_Up', 'Yamatoji_Up'));
ok('福島・寺田町は長円の両方の段で番線を共有', ['福島', '寺田町'].every(st => shared(st, 'LoopE_Up', 'LoopW_Down') && shared(st, 'LoopE_Down', 'LoopW_Up')));
ok('大阪の環状線ホームは本線の大阪と別', (() => {
    const a = tm.blocks.LoopE_Up.find(y => y.stationIdx === loopIdx("大阪") && y.x !== -1000);
    const m = tm.blocks.Up_In.find(y => y.stationIdx === loopIdx("大阪") && y.x !== -1000);
    return a && m && a.lanes !== m.lanes;
})());
ok('西九条のゆめ咲線の中線は1線 (2・3番)', stationLaneIndexOf('西九条', 'Sakurajima_Up', '2・3') >= 0 &&
   stationLaneIndexOf('西九条', 'Sakurajima_Up', '2・3') === stationLaneIndexOf('西九条', 'Sakurajima_Down', '2・3'));
ok('桜島は上下で共有の2線', shared('桜島', 'Sakurajima_Up', 'Sakurajima_Down'));
ok('折り返せる駅 (天王寺・大阪・京橋・西九条・桜島)', canReverseAt('天王寺') && canReverseAt('大阪 環状線') &&
   canReverseAt('京橋') && canReverseAt('西九条') && canReverseAt('桜島'));
ok('停留所 (鶴橋・大阪城公園・弁天町・ユニバーサルシティ) では折り返せない (森ノ宮は支所があるので除く)',
   ['鶴橋', '大阪城公園', '弁天町', 'ユニバーサルシティ'].every(n => !canReverseAt(n)));

// ------------------------------------------------------------------ 時刻表の枠
head('時刻表の枠 (docs/data/loop-tt.md)');
const plan = loopSlotPlan();
const cnt = (f) => plan.filter(f).length;
const tuMine = loopParseTT(LOOP_TENNOJI_UCHI_TT).filter(e => e.kind === '').length;
const tsMine = loopParseTT(LOOP_TENNOJI_SOTO_TT).filter(e => e.kind === '').length;
ok('天王寺 内回りの普通の枠 = 時刻表の普通', cnt(p => p.at === '天王寺' && p.ring === 'uchi') === tuMine, tuMine + '本');
ok('天王寺 外回りの普通の枠 = 時刻表の普通', cnt(p => p.at === '天王寺' && p.ring === 'soto') === tsMine, tsMine + '本');
console.log('  大阪の枠 (天王寺から来る普通で説明できない発車): 内回り ' + cnt(p => p.at === '大阪' && p.ring === 'uchi') +
            '・外回り ' + cnt(p => p.at === '大阪' && p.ring === 'soto') + '、ゆめ咲線のシャトル ' + cnt(p => p.kind === 'shuttle'));

// ------------------------------------------------------------------ 1日走らせる
head('4:00 〜 翌1:00 を走らせる');
const S = { depTn: {}, ttTn: {}, yume: {}, arrSak: 0, loops: 0, stuck: new Map(), umekita: 0, delay: [], warps: [] };
loopParseTT(LOOP_TENNOJI_UCHI_TT).concat(loopParseTT(LOOP_TENNOJI_SOTO_TT)).filter(e => e.kind === '')
    .forEach(e => { const h = Math.floor(e.min / 60) % 24; S.ttTn[h] = (S.ttTn[h] || 0) + 1; });
const last = new Map();
let stable1 = null;
const t0 = g.currentTime;
const END = Math.floor(t0 / 86400) * 86400 + 25.5 * 3600;
let k = 0;
while (g.currentTime < END) {
    g.update();
    k++;
    const now = g.currentTime, h = Math.floor((now / 3600) % 24);
    for (const t of g.trains) {
        if (t.state === 'finished' || !(isLoopTrack(t.trackId) || isYumeTrack(t.trackId))) continue;
        const b = tm.blocks[t.trackId][t.currBlockIndex];
        const st = b && isRealStationBlock(b) ? blockStationName(b) : null;
        const p = last.get(t);
        // 天王寺の発車 (この線区の枠の列車)
        if (p && p.st === '天王寺' && st !== '天王寺' && t.loopSvc && t.type === '普通' && p.tid !== t.trackId + 'x') {
            if (p.slot && p.slot.station === '天王寺') {
                if (t.dest === '天王寺') { t.__loopDep = now; t.__loopRing = p.slot.ring; }
                S.depTn[h] = (S.depTn[h] || 0) + 1;
                S.delay.push((now - p.slot.at) / 60);
            }
        }
        // 西九条 → 安治川口 (ゆめ咲線の下り)
        if (p && p.st === '西九条' && t.trackId === 'Sakurajima_Up' && st !== '西九条') S.yume[h] = (S.yume[h] || 0) + 1;
        if (p && p.st !== '桜島' && st === '桜島') S.arrSak++;
        if (p && p.st !== '天王寺' && st === '天王寺' && t.loopSvc && t.dest === '天王寺' && t.trackId === 'LoopW_Up') S.loops++;
        if (p && p.st !== '天王寺' && st === '天王寺' && t.__loopDep) {
            (S.loopMin = S.loopMin || { uchi: [], soto: [] })[t.__loopRing].push((now - t.__loopDep) / 60);
            t.__loopDep = null;
        }
        if (t.stuckTime > 900 && !__disrupted()) {
            const key = t.trainNo + '@' + (st || t.trackId + ':' + t.currBlockIndex);
            if (!S.stuck.has(key) && S.stuck.size < 8) {
                // 前方の駅のブロックに居る列車 (何が詰まらせているか)
                const blks = tm.blocks[t.trackId];
                let nb = null;
                for (let i = t.currBlockIndex + t.dir; i >= 0 && i < blks.length; i += t.dir) { if (isRealStationBlock(blks[i])) { nb = blks[i]; break; } }
                console.log('  (詰まり ' + Math.floor((now / 3600) % 24) + '時 ' + key + ' ' + t.state + ' 行先 ' + t.dest + ' / 前の駅 ' +
                            (nb ? blockStationName(nb) + ': ' + nb.lanes.map((o, l) => platformLabelOf(blockStationName(nb), t.trackId, l) + '=' +
                            (o ? o.trainNo + '[' + o.trackId + ' ' + o.state + ' ' + o.dest + ' ' + Math.round(o.timer) + ']' : '-')).join(' ') : '-') + ')');
            }
            S.stuck.set(key, t.stuckTime);
        }
        if (p && p.idx >= 0 && t.currBlockIndex >= 0 && p.tid === t.trackId && Math.abs(t.currBlockIndex - p.idx) > 2) S.warps.push(t.trainNo + ' ' + t.trackId + ' ' + p.idx + '→' + t.currBlockIndex);
        last.set(t, { st: st, tid: t.trackId, idx: t.currBlockIndex, slot: t.loopSlot });
    }
    if (!S.snap21 && (now / 3600) % 24 >= 21.5 && now < t0 + 20 * 3600) {
        S.snap21 = true;
        console.log('  (21:30 のゆめ咲線: ' + g.trains.filter(t => t.state !== 'finished' && isYumeTrack(t.trackId)).map(t => {
            const b = tm.blocks[t.trackId][t.currBlockIndex];
            return t.trainNo + '[' + t.type + ' ' + t.dest + ' ' + t.trackId + ' ' + (isRealStationBlock(b) ? blockStationName(b) : t.currBlockIndex) + ' ' + t.state + ' ' + Math.round(t.timer) + ']';
        }).join(' ') + ')');
    }
    if (stable1 === null && (now / 3600) % 24 >= 1.0 && (now / 3600) % 24 < 2.0 && now > t0 + 3600 * 12)
        stable1 = g.trains.filter(t => t.state !== 'finished' && t.loopStable && isYumeTrack(t.trackId)).length;
}
const hours = []; for (let h = 5; h <= 23; h++) hours.push(h);
console.log('  時  天王寺の普通 (時刻表→実際)  西九条→桜島 (目安→実際)');
let off = 0, yoff = 0;
hours.forEach(h => {
    const a = S.ttTn[h] || 0, b = S.depTn[h] || 0, y = YUME_PER_HOUR[h] || 0, yb = S.yume[h] || 0;
    if (Math.abs(a - b) > 1) off++;
    if (Math.abs(y - yb) > 2) yoff++;
    console.log('  ' + String(h).padStart(2) + '時   ' + String(a).padStart(3) + ' → ' + String(b).padStart(3) + '          ' + String(y).padStart(3) + ' → ' + String(yb).padStart(3));
});
const sp = g.spawner;
const all = Object.values(sp.loopSlotDays || {}).reduce((a, l) => a.concat(l), []).filter(s => s.at >= t0 && s.at < END - 1800);
const missed = all.filter(s => s.missed);
const dl = S.delay.slice().sort((a, b) => a - b);
const med = dl.length ? dl[Math.floor(dl.length / 2)] : 0;
ok('天王寺の普通の発車が時刻表の毎時の本数 ±1 (5〜23時)', off <= 1, off + '時間が外れる');
ok('取り消した枠 (受け持つ列車も出せる編成も無かった) が 5% 以下', missed.length <= all.length * 0.05, missed.length + ' / ' + all.length +
   (missed.length ? ' 例: ' + missed.slice(0, 4).map(s => s.station + ' ' + Math.floor((s.at % 86400) / 3600) + ':' + String(Math.floor((s.at % 3600) / 60)).padStart(2, '0') + ' ' + s.ring).join(', ') : ''));
ok('天王寺の発車の遅れの中央値が 3分以下', med <= 3, med.toFixed(1) + '分 (' + dl.length + '本)');
ok('環状運転の列車が一周して天王寺に着く', S.loops >= 50, S.loops + '本');
{
    const md = (a) => { const x = (a || []).slice().sort((p, q) => p - q); return x.length ? x[Math.floor(x.length / 2)] : 0; };
    const lm = S.loopMin || { uchi: [], soto: [] };
    const mu = md(lm.uchi), ms = md(lm.soto);
    ok('一周の時間 (天王寺発 → 天王寺着) の中央値が 36〜48分 (実物 約40分)', mu >= 36 && mu <= 48 && ms >= 36 && ms <= 48,
       '内回り ' + mu.toFixed(1) + '分 (' + lm.uchi.length + '本)・外回り ' + ms.toFixed(1) + '分 (' + lm.soto.length + '本)');
}
ok('ゆめ咲線の毎時の本数が目安 ±2 (外れる時間が3つ以下)', yoff <= 3, yoff + '時間');
ok('桜島へ列車が着く', S.arrSak >= 80, S.arrSak + '本');
ok('環状線・ゆめ咲線で 15分以上動けない列車が居ない', S.stuck.size === 0, [...S.stuck.keys()].slice(0, 6).join(', '));
ok('線路の上で2ブロック以上飛ばない', S.warps.length === 0, S.warps.slice(0, 5).join(', '));
ok('夜中1時に桜島で編成が夜を明かしている', stable1 >= 1, stable1 + '本');
console.log('  ゆめ咲線で行先を直した列車: ' + ((sp.loopDestFixed || []).length) + ' ' + (sp.loopDestFixed || []).slice(0, 5).join(', '));
console.log('  生成 (枠に受け持つ列車が居なかった): ' + (sp.loopSpawned || 0) + '本・森ノ宮からの送り込み ' + (sp.loopFed || 0) + '本  出せなかった理由: ' + JSON.stringify(sp.loopSpawnFail || {}));

console.log('\n' + (fail ? '>>> ' + fail + ' 件 不合格' : '>>> すべて合格'));
