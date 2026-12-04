/* 留置場に特急編成・機関車が出るかを確かめる。
   使い方: node tools/harness.js --seed=20260922 tools/check_depot_extra.js
           node tools/harness.js --tid --seed=20260922 tools/check_depot_extra.js

   ■ 何を見るか
     1. 朝 (起動直後) と夜 (0〜4時) に、向日町操などの留置場の在線の一覧 (collectDepotItems) に
        特急編成 (683系・281系・キハ189系 など) と機関車 (DD51・DE10・EF65) が出る
     2. 昼のあいだに特急編成が留置場から出て行き、戻ってくる (在線が入れ替わる)
     3. 留置場に出ている特急編成・機関車が、同時に走っている列車に入っていない (二重に居ない)
     4. 構内図 (showDepotModal)・Super-TID の線路図の描画で例外が出ない
*/
'use strict';
globalThis.__NO_EVENTS = true;
__boot();

const fails = [];
function check(ok, msg) { console.log((ok ? '  OK   ' : '  NG   ') + msg); if (!ok) fails.push(msg); }
const hhmm = (s) => { const h = Math.floor(s / 3600) % 24, m = Math.floor((s % 3600) / 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };

function snapshot() {
    const out = {};
    for (const name in DEPOTS) {
        const items = collectDepotItems(name).filter(i => i.extra);
        out[name] = {
            express: items.filter(i => i.extra === 'express').map(i => i.label),
            loco: items.filter(i => i.extra === 'loco').map(i => i.label)
        };
    }
    return out;
}
function show(tag, snap) {
    console.log('--- ' + tag);
    for (const name in snap) {
        const s = snap[name];
        if (!s.express.length && !s.loco.length) continue;
        console.log('   ' + name + ': 特急 ' + s.express.length + '本 [' + s.express.slice(0, 8).join(' ') + (s.express.length > 8 ? ' …' : '') +
                    ']  機関車 ' + s.loco.length + '両 [' + s.loco.join(' ') + ']');
    }
}
const total = (snap, k) => Object.keys(snap).reduce((n, d) => n + snap[d][k].length, 0);

const g = game;
const morning = snapshot();
show('起動直後 ' + hhmm(g.currentTime), morning);

let night = null, nightAt = '', errors = 0, dup = 0, dupSample = '';
let left = 0, entered = 0;
let prev = new Set();
Object.keys(morning).forEach(d => morning[d].express.forEach(id => prev.add(d + '|' + id)));
let modalTried = 0;

function probe(gm) {
    const now = gm.currentTime;
    if (Math.round(now) % 600 !== 0) return;
    let snap;
    try { snap = snapshot(); } catch (e) { errors++; console.log('  例外 ' + e.message); return; }
    // 2. 出入り
    const cur = new Set();
    Object.keys(snap).forEach(d => snap[d].express.forEach(id => cur.add(d + '|' + id)));
    prev.forEach(k => { if (!cur.has(k)) left++; });
    cur.forEach(k => { if (!prev.has(k)) entered++; });
    prev = cur;
    // 3. 走っている列車と重なっていないか
    const running = new Set();
    gm.trains.forEach(t => { if (t.state !== 'finished') (t.vehicles || []).forEach(v => running.add(v)); });
    for (const d in DEPOTS) {
        depotExtraStock(d).forEach(v => { if (running.has(v)) { dup++; if (!dupSample) dupSample = d + ' ' + (v.fullId || v.id); } });
    }
    // 4. 構内図
    if (Math.round(now) % 3600 === 0) {
        ['向日町操', '宮原操', '網干', '敦賀'].forEach(d => {
            try { showDepotModal(d); modalTried++; } catch (e) { errors++; console.log('  構内図の例外 ' + d + ' ' + e.message); }
        });
    }
    const h = (now / 3600) % 24;
    if (!night && now > 24 * 3600 && h >= 2 && h < 3) { night = snap; nightAt = hhmm(now); }
}

// 4:00 → 翌 6:00
__run(26 * 3600, probe);
if (night) show('夜 ' + nightAt, night);
const late = snapshot();
show('翌朝 ' + hhmm(g.currentTime), late);

console.log('\n=== 判定 ===');
check(morning['向日町操'] && morning['向日町操'].express.length > 0, '起動直後: 向日町操に特急編成が居る (' + (morning['向日町操'] ? morning['向日町操'].express.length : 0) + '本)');
check(morning['宮原操'] && morning['宮原操'].loco.length > 0, '起動直後: 宮原操に機関車 (DD51) が居る (' + (morning['宮原操'] ? morning['宮原操'].loco.length : 0) + '両)');
check(total(morning, 'loco') >= 4, '起動直後: 留置場の機関車が 4両以上 (' + total(morning, 'loco') + '両)');
check(!!night, '夜 (2時台) の見本が取れた');
check(night && total(night, 'express') > 0, '夜: 留置場に特急編成が居る (' + (night ? total(night, 'express') : 0) + '本)');
check(night && total(night, 'loco') > 0, '夜: 留置場に機関車が居る (' + (night ? total(night, 'loco') : 0) + '両)');
check(total(late, 'express') > 0, '翌朝: 留置場に特急編成が居る (' + total(late, 'express') + '本)');
check(left > 0 && entered > 0, '特急編成が留置場から出て行き・入ってくる (出 ' + left + ' / 入 ' + entered + ')');
check(dup === 0, '留置場の特急編成・機関車が走っている列車と重ならない (' + dup + '件 ' + dupSample + ')');
check(errors === 0 && modalTried > 0, '一覧・構内図で例外が出ない (構内図 ' + modalTried + '回)');
console.log(fails.length ? ('\n不合格 ' + fails.length + '件') : '\nすべて合格');
