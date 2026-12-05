/* 留置場の構内の入換・転てつ器の上の留置・事業用車の置き場を確かめる (2026-12 利用者の指摘 ⑤)。
   使い方: node tools/harness.js --seed=20260922 tools/check_depot_shunt.js

   1. 転てつ器・はしごの上に置かない
      構内図の線 (DEPOT_GEOM) の上で斜めの線が交わる所 (転てつ器) の前後 DEPOT_FOUL_PT を除いた区間 (使える区間) に、
      どの編成も収まっていること (留置線・出発準備線・入換の止まっている位置)。
      駅の留置 (夜の駅泊・引上線) は、駅の中のブロック (渡り線のあるのどの外) か引上線の上だけ。
   2. 入換を表示する
      出区待ちの編成を発車の前に出発準備線 (着発線・入出区線) へ移す「出庫」、着いた編成を留置線へ移す「入庫」、
      手前の編成を引き出して戻す「入換」が、時間をかけて (進み具合 0→1) 動くこと。
      出庫の入換は発車の前に終わっていること (発車を遅らせない)。
   3. 事業用車を居場所の構内に置く
      向日町操 … DD51・DE10・チキ・DEC741・キヤ141・配給車・117系 銀河 / 宮原操 … DD51・瑞風 /
      網干 … クモヤ145・EF65 / 敦賀 … キヤ143 / 放出 … DD200
      機関車は機待線、銀河・瑞風は特急用の線、事業用車は留置線・入出区線 (電留線の通勤形のあいだではない)。 */
'use strict';
globalThis.__NO_EVENTS = true;
__boot();
const fails = [];
function check(ok, msg) { console.log((ok ? '  OK   ' : '  NG   ') + msg); if (!ok) fails.push(msg); }
const head = (s) => console.log('\n== ' + s);

/* ---- 1a. 使える区間に転てつ器が無いこと (図の上) */
head('転てつ器・はしご (図の上の使える区間)');
let nTr = 0, badSec = [];
for (const name in DEPOT_LAYOUTS) {
    (DEPOT_LAYOUTS[name].tracks || []).forEach(t => {
        nTr++;
        if (t.cars > t.full) badSec.push(name + ' ' + t.id + ' 両数が全長を超える');
        (t.cuts || []).forEach(c => { if (c > t.cx1 - DEPOT_FOUL_PT + 0.01 && c < t.cx2 + DEPOT_FOUL_PT - 0.01) badSec.push(name + ' ' + t.id + ' x=' + c.toFixed(1)); });
    });
}
const cutTracks = Object.values(DEPOT_LAYOUTS).reduce((n, L) => n + (L.tracks || []).filter(t => (t.cuts || []).length).length, 0);
check(!badSec.length, `使える区間の中に転てつ器が無い (線 ${nTr}本・途中に転てつ器のある線 ${cutTracks}本)` + (badSec.length ? ' ' + badSec.slice(0, 5).join(' / ') : ''));

/** 位置 (両) を x に */
const xOf = (t, c) => t.x1 + (t.x2 - t.x1) * ((t.off || 0) + c) / Math.max(1, t.full);
const onTurnout = [];
function probeYard(name) {
    const P = DepotYard.positions(name);
    if (!P) return;
    const L = DEPOT_LAYOUTS[name];
    const test = (tid, from, to, what) => {
        const t = L.tracks.find(x => x.id === tid);
        if (!t) return;
        const a = Math.min(xOf(t, from), xOf(t, to)), b = Math.max(xOf(t, from), xOf(t, to));
        const bad = a < t.cx1 - 0.05 || b > t.cx2 + 0.05 || (t.cuts || []).some(c => c > a - DEPOT_FOUL_PT + 0.05 && c < b + DEPOT_FOUL_PT - 0.05);
        if (bad && onTurnout.length < 2000) onTurnout.push(name + ' ' + tid + ' ' + what);
    };
    for (const tid in P.tracks) P.tracks[tid].forEach(p => test(tid, p.from, p.to, p.key));
    for (const k in P.staged) test(P.staged[k].track, P.staged[k].from, P.staged[k].to, k + ' (出発準備線)');
}

/* ---- 3. 事業用車の置き場 (起動のすぐあと) */
head('事業用車の置き場');
__run(60);
const WANT = {
    '向日町操': [/DD51/, /DE10/, /チキ/, /DEC741/, /キヤ141/, /配給/, /117系/],
    '宮原操': [/DD51/, /瑞風/],
    '網干': [/クモヤ145/, /EF65/],
    '敦賀': [/キヤ143/],
    '放出': [/DD200/]
};
for (const name in WANT) {
    const items = depotYardItems(name, true);
    const s = DepotYard.sync(name);
    WANT[name].forEach(re => {
        const its = items.filter(it => it.veh && re.test(it.veh.type || ''));
        const where = its.map(it => {
            const id = s && s.where[it.key];
            const t = id ? DEPOT_LAYOUTS[name].tracks.find(x => x.id === id) : null;
            return it.label + '@' + (t ? t.id + '(' + (t.groupName || t.kind) + ')' : 'その他');
        });
        let ok = its.length > 0;
        its.forEach(it => {
            const id = s && s.where[it.key];
            const t = id ? DEPOT_LAYOUTS[name].tracks.find(x => x.id === id) : null;
            if (!t) { ok = false; return; }
            if (it.extra === 'loco' && L_hasLoco(name) && t.use !== 'loco' && t.kind !== 'siding') ok = false;
            if (it.extra === 'special' && L_hasExpress(name) && t.use !== 'express') ok = false;
            if (it.extra === 'workcar' && t.kind === 'stabling' && t.use !== 'express' && t.groupName !== '留置線' && !/側線|留置/.test(t.groupName || '')) ok = false;
        });
        check(ok, name + ' ' + re.source + ' … ' + (where.join(' ') || '居ない'));
    });
}
function L_hasLoco(name) { return DEPOT_LAYOUTS[name].tracks.some(t => t.use === 'loco'); }
function L_hasExpress(name) { return DEPOT_LAYOUTS[name].tracks.some(t => t.use === 'express'); }

/* ---- 2. 入換の動き (1日) */
const seenMoves = { 入庫: 0, 出庫: 0, 入換: 0 };
const moveSeen = new Map();          // depot|kind|key|start -> 最初に見た進み
let progressed = 0;
const lastStage = new Map();         // key -> { depot, prog }
let leftStaged = 0, leftBefore = 0, extraOut = 0, extraIn = 0;
const extraPrev = {};
const stationStab = { n: 0, bad: [] };
__run(24 * 3600 - 60, (g, i) => {
    const now = g.currentTime;
    if (i % 4 !== 0) return;          // 1分ごと
    for (const name in DEPOTS) {
        if (!DepotYard.has(name) || !DepotYard.st[name]) continue;
        const s = DepotYard.st[name];
        const P = DepotYard.positions(name);
        (P.moves || []).forEach(m => {
            const id = name + '|' + m.kind + '|' + m.key + '|' + Math.round(m.start);
            if (!moveSeen.has(id)) { moveSeen.set(id, m.progress); seenMoves[m.kind]++; }
            else if (m.progress > moveSeen.get(id) + 1e-6 && moveSeen.get(id) < 1) { progressed++; moveSeen.set(id, m.progress); }
            if (m.kind === '出庫') lastStage.set(m.key, { depot: name, prog: m.progress });
        });
        // 出発準備線に居た編成が出て行ったとき、入換は済んでいたか
        lastStage.forEach((v, k) => {
            if (v.depot !== name || s.units[k]) return;
            leftStaged++; if (v.prog >= 1) leftBefore++;
            lastStage.delete(k);
        });
        if (i % 20 === 0) probeYard(name);
        // 事業用車の出入り
        const ex = depotExtraStock(name).filter(v => v.isLoco || v.isWorkCar || v.rvKey || v.workStock).map(v => v.fullId || v.id);
        const prevEx = extraPrev[name] || ex;
        extraOut += prevEx.filter(k => ex.indexOf(k) < 0).length;
        extraIn += ex.filter(k => prevEx.indexOf(k) < 0).length;
        extraPrev[name] = ex;
    }
    // 1b. 駅の留置 (夜) は駅の中か引上線
    const h = (now / 3600) % 24;
    if (h >= 1 && h < 4 && i % 40 === 0) {
        for (const t of g.trains) {
            if (t.state === 'finished' || t.state === 'in_depot') continue;
            if (!(t.overnightStable || t.state === 'stabled' || isSidingTrack(t.trackId))) continue;
            const b = (g.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
            stationStab.n++;
            if (!isSidingTrack(t.trackId) && !(b && isRealStationBlock(b)) && !(b && b.freightTerminal) && stationStab.bad.length < 20)
                stationStab.bad.push((t.trainNo || t.id) + ' ' + t.trackId + ' idx' + t.currBlockIndex);
        }
    }
});

head('転てつ器・はしごの上に置かない (1日の在線)');
check(!onTurnout.length, '留置線・出発準備線の編成が使える区間に収まる' + (onTurnout.length ? ' NG ' + onTurnout.length + '件: ' + onTurnout.slice(0, 6).join(' / ') : ''));
check(!stationStab.bad.length, `夜の駅留置・引上線の編成は駅の中か引上線の上 (${stationStab.n}件を見た)` + (stationStab.bad.length ? ' ' + stationStab.bad.join(' / ') : ''));

head('入換の表示');
console.log(`  見た動き: 出庫 (出発準備線へ) ${seenMoves['出庫']} / 入庫 (留置線へ) ${seenMoves['入庫']} / 入換 (手前の編成を引き出す) ${seenMoves['入換']} ・進んだのを見た ${progressed}回`);
console.log(`  入換の記録: ${DepotYard.stats.shunts}回 (${Math.round(DepotYard.stats.shuntSec / 60)}分) / 出発準備線へ移した ${DepotYard.stats.staged || 0}本`);
check(seenMoves['出庫'] > 0 && seenMoves['入庫'] > 0, '出庫・入庫の入換が構内図に出る');
check(progressed > 0, '入換が時間をかけて動く (進み具合が増えていく)');
const ratio = leftStaged ? leftBefore / leftStaged : 1;
check(ratio >= 0.8, `出庫の入換が発車の前に済んでいる ${leftBefore}/${leftStaged} (${Math.round(ratio * 100)}%)`);
head('事業用車の出入り (1日)');
console.log(`  構内から出た ${extraOut} / 構内へ入った ${extraIn}`);

console.log(fails.length ? '\n不合格 ' + fails.length + '件' : '\nすべて合格');
