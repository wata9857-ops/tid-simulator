/* 夜間の留置 (電留線・駅泊・車両基地) の手前で止まったまま動かない列車を、駅ごとに数える。
   使い方: node tools/harness.js --seed=20260922 tools/check_night_stabling.js [--verbose]

   ■ なぜ見るか (利用者の指摘 2026-12)
     渡り線 (転てつ器) でつながる番線どうしでしか行き来できないように厳しくしたあと
     (canDepartTo・行き止まり・ワープの見張り)、夜に留置場・駅泊へ入るはずの列車が
     渡り線の無い番線に着いたり、留置先へ行けない番線から出ようとしたりして、留置の手前で詰まっていた
     (宝塚で目立った)。
   ■ 何を見るか (1日目の 21:00 〜 2日目の 3:30。全線: 本線・湖西・宝塚・東西・学研・赤穂・嵯峨野)
     1. 夜に 10分以上動けない (stuckTime) 列車を、止まっている駅 (駅間なら手前の駅) ごとに数える。
        留置・入区へ向かう列車 (入区の回送・nightReturn・駅泊の手配・行先が留置場/駅泊の駅) は別に数える
     2. 3:30 にまだ線路の上に居る旅客・回送の列車 (駅泊で留置しているもの・夜間作業の列車を除く)
     3. 駅泊の駅ごとの、3:30 の留置の本数 (設定の max と比べる)
*/
'use strict';
globalThis.__NO_EVENTS = true;
__boot();

const VERBOSE = __argv.indexOf('--verbose') >= 0;
const fails = [];
function check(ok, msg) { console.log((ok ? '  OK   ' : '  NG   ') + msg); if (!ok) fails.push(msg); }
const hhmm = (s) => { const h = Math.floor(s / 3600) % 24, m = Math.floor((s % 3600) / 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };

function lineOf(t) {
    const tid = t.trackId || '';
    if (/^Kosei/.test(tid)) return '湖西';
    if (/^Fukuchi/.test(tid)) return '宝塚';
    if (/^Ako/.test(tid)) return '赤穂';
    if (/^Sagano/.test(tid)) return '嵯峨野';
    if (/^Tozai/.test(tid) || /^Sid_(Matsuiyamate|Hosono)/.test(tid))
        return (t.currBlockIndex > STATION_MAP['放出'] * UNITS_PER_STATION) ? '学研' : '東西';
    return '本線';
}
/** 止まっている駅 (駅間なら進行方向の手前の駅 = 次に着く駅) */
function whereOf(g, t) {
    const blks = g.trackMgr.blocks[t.trackId] || [];
    const b = blks[t.currBlockIndex];
    if (b && (b.isStation || b.hoppoStationName)) return blockStationName(b);
    for (let i = t.currBlockIndex; i >= 0 && i < blks.length; i += t.dir) {
        const x = blks[i];
        if (x && (x.isStation || x.hoppoStationName) && x.x !== -1000) return blockStationName(x) + '手前';
    }
    return (b ? blockStationName(b) : '?') + '付近';
}
/** 留置・入区へ向かっている列車か */
function toStabling(t) {
    if (t.nightReturn || t.stableTarget) return true;
    if (t.nextAction === 'depot' && t.type !== '貨物' && !t.workRun && !t.kourin) return true;
    if (t.type === '回送' && (DEPOTS[t.dest] || STATION_STABLING[t.dest])) return true;
    return false;
}

const H0 = 21.0, H1 = 27.5;           // 21:00 〜 翌 3:30
const stuckSeen = new Map();          // train id -> {...} (いちばん長く止まったとき)
function probe(g) {
    const now = g.currentTime;
    if (Math.round(now) % 60 !== 0) return;
    const a = ttAbsHour((now / 3600) % 24);
    if (now < 6 * 3600 || a < H0 || a >= H1) return;
    for (const t of g.trains) {
        if (t.state === 'finished' || t.state === 'in_depot' || t.overnightStable) continue;
        if (t.type === '貨物' || t.workRun || t.kourin) continue;
        if ((t.stuckTime || 0) < 600) continue;
        const k = t.id;
        const rec = stuckSeen.get(k);
        if (rec && rec.stuck >= t.stuckTime) continue;
        stuckSeen.set(k, { id: t.id, no: t.trainNo, type: t.type, dest: t.dest, line: lineOf(t), at: whereOf(g, t),
            track: t.trackId, lane: t.lane, stuck: t.stuckTime, when: hhmm(now), state: t.state, next: t.nextAction,
            stab: toStabling(t), nr: !!t.nightReturn, st: t.stableTarget || '' });
    }
}

__run((27.5 - 4) * 3600, probe);      // 4:00 → 翌 3:30

const g = game;
console.log('=== 夜 (21:00〜3:30) に10分以上動けなかった列車 (貨物・事業用を除く) ===');
const byAt = {};
stuckSeen.forEach(r => { const k = r.line + ' ' + r.at; (byAt[k] = byAt[k] || []).push(r); });
Object.keys(byAt).sort((a, b) => byAt[b].length - byAt[a].length).forEach(k => {
    const rs = byAt[k];
    console.log(`  ${k.padEnd(16)} ${rs.length}本 (留置・入区へ ${rs.filter(r => r.stab).length})`);
    if (VERBOSE || rs.some(r => r.stab)) rs.forEach(r => console.log(`      ${r.when} ${r.no} ${r.type} ${r.dest}行き ${r.track}#${r.lane} ${r.state}/${r.next}` +
        `${r.nr ? ' 入区' : ''}${r.st ? ' 駅泊→' + r.st : ''} ${Math.round(r.stuck / 60)}分`));
});
const stuckAll = stuckSeen.size;
const stuckStab = [...stuckSeen.values()].filter(r => r.stab).length;
const longStab = [...stuckSeen.values()].filter(r => r.stab && r.stuck >= 1800).length;

console.log('\n=== 3:30 に線路の上に残っている旅客・回送の列車 (駅泊の留置を除く) ===');
const left = g.trains.filter(t => t.state !== 'finished' && t.state !== 'in_depot' && !t.overnightStable &&
    t.type !== '貨物' && !t.workRun && !t.kourin && !/^(Sid_|Yard_)/.test(t.trackId));
const leftBy = {};
left.forEach(t => { const k = lineOf(t) + ' ' + whereOf(g, t); (leftBy[k] = leftBy[k] || []).push(t); });
Object.keys(leftBy).forEach(k => console.log(`  ${k.padEnd(16)} ${leftBy[k].map(t => `${t.trainNo || '(番号なし)'} ${t.type} ${t.dest}行き ${t.state} 止まって${Math.round((t.stuckTime || 0) / 60)}分`).join(' / ')}`));
const leftStuck = left.filter(t => (t.stuckTime || 0) >= 600);

console.log('\n=== 3:30 の駅泊 ===');
const stab = {};
g.trains.filter(t => t.state !== 'finished' && t.overnightStable).forEach(t => { stab[t.overnightStable.st] = (stab[t.overnightStable.st] || 0) + 1; });
Object.keys(STATION_STABLING).forEach(st => console.log(`  ${st.padEnd(6)} ${stab[st] || 0} / ${STATION_STABLING[st].max}`));
/* ★入区した列車は編成を留置場の在庫 (待機編成。game.fleet.pools) に返して列車としては消える (js/15-train-depot.js の enterDepot)。
     DEPOTS[x].trains は出区を待つ列車 (朝の手配が済んだもの) だけなので、3:30 にはどこも 0 になる。
     夜を明かした編成の数は待機編成で見る (以前はここで DEPOTS[x].trains だけを出していて、王寺派出所が 0本に見えた) */
console.log('\n=== 3:30 の留置場 (待機編成 / 出区待ちの列車) ===');
console.log('  ' + Object.keys(DEPOTS).map(k => k + ' ' + (g.fleet.poolAt(k) || []).length + '/' + DEPOTS[k].trains.length).join(' / '));

console.log('\n=== 判定 ===');
console.log(`  夜に10分以上止まった列車 ${stuckAll}本 / うち留置・入区へ向かう列車 ${stuckStab}本 (30分以上 ${longStab}本)`);
check(longStab === 0, `留置・入区へ向かう列車が30分以上止まったままにならない (${longStab}本)`);
check(stuckStab <= 3, `留置・入区へ向かう列車で10分以上止まったものが 3本以下 (${stuckStab}本)`);
check(leftStuck.length === 0, `3:30 に線路の上で止まったままの列車が無い (${leftStuck.length}本)`);
const nStab = Object.values(stab).reduce((a, b) => a + b, 0);
check(nStab >= 10, `駅泊の留置が入っている (${nStab}本)`);
if (DEPOTS['王寺']) {
    const oji = (g.fleet.poolAt('王寺') || []).length;
    check(oji >= 10, `王寺派出所の電留線で夜を明かす編成がある (${oji}本)`);
}
console.log(fails.length ? `\n不合格 ${fails.length}件` : '\nすべて合格');
if (fails.length && typeof process !== 'undefined') process.exitCode = 1;
