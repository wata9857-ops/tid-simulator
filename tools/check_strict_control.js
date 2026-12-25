/* 厳しめの運転整理 (js/38zz-strict-control.js) の検査: 輸送障害を1件起こし、駅間停車・環状線の両数・終着駅での取り残しを数える。
   使い方: node tools/harness.js --seed=20260922 tools/check_strict_control.js --case=loop
     --case … loop (環状線の車両故障) / higashi (おおさか東線の人身事故 放出〜久宝寺) / higashi2 (新大阪〜放出) /
              yamatoji (信号故障) / hanwa (人身事故) / main (JR京都線の信号故障) / fukuchi / none (平常)
     --off  … 厳しめの運転整理を切って、以前の動きと比べる */
'use strict';
const arg = (k, d) => { const a = __argv.find(x => x.indexOf('--' + k + '=') === 0); return a ? a.split('=')[1] : d; };
if (__argv.indexOf('--off') >= 0) globalThis.__NO_STRICT = true;
__boot();
const CASES = {
    loop: ['LoopE_Up', '玉造', 'syaryo', 35], higashi: ['Higashi_Up', '高井田中央', 'jinshin', 35], higashi2: ['Higashi_Down', '城北公園通', 'jinshin', 35],
    yamatoji: ['Yamatoji_Up', '志紀', 'shingo', 35], hanwa: ['Hanwa_Up', '百舌鳥', 'jinshin', 35],
    loop2: ['LoopW_Down', '西九条', 'syaryo', 35], main: ['Up_In', '茨木', 'shingo', 35], fukuchi: ['Fukuchi_Up', '川西池田', 'syaryo', 35], none: null };
const key = arg('case', 'loop'), C = CASES[key], start = Number(arg('at', '6.5'));
let failures = 0;
const ok = (l, c, d) => { console.log((c ? '  OK   ' : '  NG   ') + l + (d ? '  (' + d + ')' : '')); if (!c) failures++; };
CONFIG.majorIncidentChance = 0; game.recovery.majorAt = Infinity; game.incidents.nextAt = Infinity; game.nextMinorTroubleTime = Infinity;
const REV = (t) => ['普通', '快速', '新快速', '特急'].indexOf(t.type) >= 0 && t.trainNo;
const live = (t) => t.state !== 'finished' && t.state !== 'in_depot' && t.currBlockIndex >= 0 && !t.overnightStable;
const bOf = (t) => (game.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
const between = (t) => { const b = bOf(t); return !!b && b.x !== -1000 && !isRealStationBlock(b); };
const nameAt = (t) => { try { return commWhere(game, t); } catch (e) { return t.trackId + '#' + t.currBlockIndex; } };
const bad8 = new Map(), errs = [];
const ce = console.error; console.error = (...a) => { if (errs.length < 5) errs.push(a.map(x => x && x.stack ? x.stack.split('\n').slice(0, 4).join('/') : String(x)).join(' ')); };
function look8() {
    for (const t of game.trains) {
        if (!live(t) || !/^Loop/.test(t.trackId || '') || !REV(t) || t.type === '特急') continue;
        const n = (t.vehicles || []).reduce((s, v) => s + v.cars, 0);
        if (n !== 8) bad8.set(t.trainNo, `${t.trainNo} ${t.type} ${n}両 ${t.dest}行 ${t.vehicles.map(v => v.type + v.cars).join('+')}`);
    }
}
while (game.currentTime % 86400 < start * 3600) { __run(60); look8(); }
let inc = null;
if (C) {
    const [track, st, id, min] = C, blks = game.trackMgr.blocks[track], sb = blks.find(b => b && b.x !== -1000 && isRealStationBlock(b) && blockStationName(b) === st);
    const base = game.incidents.pickLocation;
    game.incidents.pickLocation = function () {
        const c = game.trains.filter(t => live(t) && REV(t) && t.type !== '特急' && t.trackId === track && between(t)).sort((a, b) => Math.abs(a.currBlockIndex - sb.index) - Math.abs(b.currBlockIndex - sb.index))[0];
        return id === 'shingo' ? { train: null, trackId: track, index: sb.index + 1 } : (c ? { train: c, trackId: track, index: c.currBlockIndex } : null);
    };
    const T = INCIDENT_TYPES.find(t => t.id === id);
    for (let k = 0; k < 40 && !inc; k++) { inc = game.incidents.trigger(id); if (!inc) __run(30); }
    game.incidents.pickLocation = base;
    if (!inc) { console.log('事象を起こせません', id, !!T); }
    else { inc.timer = inc.totalSec = min * 60; inc.announcedAt = game.currentTime + min * 60; if (inc.type.maxBlockSec === undefined || inc.type.maxBlockSec < min * 60) inc.type = Object.assign({}, inc.type, { maxBlockSec: min * 60 + 60 });
        if (inc.train) { inc.train.minorTroubleTimer = inc.timer; }
        console.log('  事象: ' + inc.type.name + ' ' + inc.place + ' ' + (inc.train ? inc.train.trainNo : '')); }
}
const t0 = game.currentTime, seen = new Map(), where = {}, stay = new Map(), idle = [];
const grpOf = (tid) => strictGroup(game, tid, undefined), myG = inc ? grpOf(inc.trackId) : null, isMine = (t) => { const k = strictGroup(game, t.trackId, t.currBlockIndex); return !!k && (k === myG || (/^main/.test(k) && /^main/.test(String(myG)))); };
const mineP = { min: 0, max: 0 }, others = { min: 0 };
const phase = { during: { min: 0, max: 0, n: 0 }, after: { min: 0, max: 0, n: 0 } };
let maxAt = '', dep = 0, prevDep = new Set(), worstList = [];
const total = (C ? C[3] + 35 : 60);
for (let m = 0; m < total; m++) {
    __run(60); look8();
    const on = inc && game.incidents.active.indexOf(inc) >= 0, P = on ? phase.during : phase.after;
    const L = game.trains.filter(t => live(t) && REV(t) && (!inc || t !== inc.train) && between(t) && (t.stuckTime || 0) >= 180);
    P.min += L.length; P.n++;
    /* 起きてから10分 (安全の確認・最寄りの駅へ) を過ぎたあとの、その線区の駅間停車 */
    const M = L.filter(isMine);
    if (on && m >= 10) { mineP.min += M.length; others.min += L.length - M.length; if (M.length > mineP.max) { mineP.max = M.length; worstList = M.map(t => `${m + 1}分後 ${t.trainNo} ${nameAt(t)} ${t.trackId} ${Math.round(t.stuckTime / 60)}分 ${t.state} ${t._holdWhy || ''}`); } }
    if (L.length > P.max) { P.max = L.length; if (on) { maxAt = Math.round((game.currentTime - t0) / 60) + '分後'; } }
    for (const t of game.trains) {
        if (!live(t) || (!REV(t) && t.type !== '回送')) continue;
        const p = t.trackId + '#' + t.currBlockIndex, s = stay.get(t.id);
        if (!s || s.p !== p) stay.set(t.id, { p: p, at: game.currentTime, t: t });
    }
}
const long = [...stay.values()].filter(s => live(s.t) && (REV(s.t) || s.t.type === '回送') && game.currentTime - s.at >= 30 * 60 && !(s.t.timer > 0 && s.t.state === 'waiting_start'))
    .map(s => `${s.t.trainNo} ${s.t.type} ${nameAt(s.t)} ${s.t.state} ${s.t.dest}行 [${s.t._holdWhy || ''}] ${Math.round((game.currentTime - s.at) / 60)}分`);
console.log(`  ${key}: 駅間停車 3分以上 (当該を除く) 支障中 延べ${phase.during.min}本分・最大${phase.during.max}本 ${maxAt} / 再開後 延べ${phase.after.min}本分・最大${phase.after.max}本`);
if (worstList.length) console.log('    最大のとき: ' + worstList.slice(0, 12).join(' | '));
if (game.strictCtl) console.log('    ' + JSON.stringify(game.strictCtl.stats));
ok('例外が出ない', !errs.length, errs.join(' || '));
ok('その線区の駅間に3分以上止まる列車が、発生10分後から同時に1本以下', mineP.max <= 1, `最大${mineP.max}本 延べ${mineP.min}本分 (ほかの線区 延べ${others.min}本分)`);
ok('環状線の営業列車は8両だけ', !bad8.size, [...bad8.values()].slice(0, 8).join(' | '));
ok('終わりに30分以上動かない列車が無い', !long.length, long.length + '本 ' + long.slice(0, 8).join(' | '));
if (inc && /Higashi/.test(inc.trackId)) {
    const H = game.trains.filter(t => live(t) && higashiOnLine(t) && !t.higashiStable);
    console.log('    おおさか東線の在線: ' + H.map(t => `${t.trainNo} ${t.type} ${nameAt(t)} ${t.dest}行`).join(' | '));
}
console.log(failures ? `>>> ${failures} 件 不合格` : '>>> すべて合格');
