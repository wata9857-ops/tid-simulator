/* 工場検査 (js/38j-works.js) を確かめる。
   使い方: node tools/harness.js --tid --seed=20260922 tools/check_works.js [--hours=72]

   ■ 何を見るか
     1. 工場の枠が2つの線路図 (旅客向け・Super-TID) で例外なく描け、押すと一覧が出る
     2. 編成が工場に入場し (入場回送が着く)、検査を終えて出場する
     3. 検査の種類が形式・所属に合っている (221系 = 重要部・全般検査、207系以降 = 距離保全・期間保全。
        明石・京都 = 吹田、網干・宮原 = 網干)
     4. 出場試運転 (行きと帰り) と所属所回送が走り、着く
     5. 工場に関わっている編成が営業の列車に使われない・在庫に入っていない
     6. 人身事故の当該編成が工場へ臨時入場する
     7. 工場の列車が 15分以上動けなくならない
     8. 記録の「臨時」の表に 入場・試運転・所属所回送 が出る */
'use strict';
globalThis.__NO_EVENTS = true;
__boot();

const hArg = (__argv.find(a => a.indexOf('--hours=') === 0) || '').split('=')[1];
const HOURS = Number(hArg) || 72;
const fails = [];
function check(ok, msg) { console.log((ok ? '  OK   ' : '  NG   ') + msg); if (!ok) fails.push(msg); }
const clk = (t) => { const d = Math.floor(t / 86400), h = Math.floor((t / 3600) % 24), m = Math.floor((t % 3600) / 60); return d + '日目 ' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };

// 1. 描画 (起動直後と、走らせたあと)
function drawBoth(label) {
    let err = null, hitC = 0, hitT = 0;
    try {
        const r = new Renderer(game);
        r.draw();
        // 工場の枠のあたりまで動かして描く
        for (const key in WORKS_DEFS) {
            const p = worksClassicPos(key);
            game.scrollContainer.scrollLeft = Math.max(0, p.x - 500);
            r.drawDepots(r.ctx, p.x - 800, p.x + 800);
        }
        hitC = r.depotHitboxes.filter(h => /^工場:/.test(h.name)).length;
        game.scrollContainer.scrollLeft = 0;
    } catch (e) { err = e; console.log(e && e.stack); }
    check(!err && hitC === 2, `${label}: 旅客向けの線路図に工場の枠を2つ描ける (当たり判定 ${hitC})`);
    if (typeof TidRenderer === 'function') {
        let err2 = null;
        try {
            const R = new TidRenderer(game);
            R.draw();
            for (const key in WORKS_DEFS) {
                const x = tidStationX(STATION_MAP[WORKS_DEFS[key].station]);
                R.hitDepots = [];
                R.drawDepots(R.ctx, x - 1500, x + 1500);
                hitT += R.hitDepots.filter(h => h.name === '工場:' + key).length;
            }
        } catch (e) { err2 = e; console.log(e && e.stack); }
        check(!err2 && hitT === 2, `${label}: Super-TID の線路図に工場の枠を2つ描ける (当たり判定 ${hitT})`);
    } else console.log('  (--tid なしなので Super-TID は見ない)');
    let err3 = null;
    try {
        for (const key in WORKS_DEFS) showDepotModal('工場:' + key);
    } catch (e) { err3 = e; console.log(e && e.stack); }
    const html = __elements['depot-modal-content'] ? __elements['depot-modal-content'].innerHTML : '';
    check(!err3 && /工場検査|入場/.test(__elements['depot-modal-title'].innerHTML + html), `${label}: 工場の枠を押すと一覧が出る`);
}

// 走らせながら見る
const worksOf = () => game.works;
let errRun = null;
const leaked = [];          // 工場の編成が営業列車に使われた
const inPool = [];          // 工場の編成が在庫にいた
const stuck = {};           // 工場の列車の止まっている時間
let maxStuck = 0, maxStuckTxt = '';
let incidentTriggered = 0, incidentTrain = null, incidentVeh = [];
const lastPos = new Map();
let minute = 0;
const rjSeen = {};
function watch(g) {
    minute++;
    const w = g.works;
    if (!w) return;
    const held = new Set();
    w.entries.forEach(e => { if (e.state !== '出場') e.vehicles.forEach(v => held.add(v)); });
    // 5. 営業列車・在庫
    for (const t of g.trains) {
        if (t.state === 'finished') continue;
        if (t.workRun && t.workRun.wk) continue;
        for (const v of (t.vehicles || [])) if (held.has(v)) {
            const e = v._wkEntry;
            // 入場待ちの編成はまだ在庫から外したばかり (仕業に乗る前)。それ以外が列車に乗っていたら NG
            leaked.push(`${clk(g.currentTime)} ${v.fullId || v.id} (${e && e.state}) が ${t.trainNo} ${t.type} に`);
        }
    }
    for (const k in g.fleet.pools) for (const v of g.fleet.pools[k]) if (held.has(v)) inPool.push(`${clk(g.currentTime)} ${v.fullId || v.id} @${k}`);
    // 7. 止まっている時間
    for (const t of g.trains) {
        if (t.state === 'finished' || !t.workRun || !t.workRun.wk) continue;
        const pos = t.trackId + ':' + t.currBlockIndex + ':' + t.state;
        const p = lastPos.get(t);
        const moving = !p || p.pos !== pos;
        if (moving) lastPos.set(t, { pos: pos, since: g.currentTime });
        else if (t.state !== 'waiting_start' && t.state !== 'in_depot') {
            // 輸送障害・見合わせのあいだは数えない
            const dis = __disrupted(1800);
            const s = dis ? 0 : g.currentTime - p.since;
            if (dis) p.since = g.currentTime;
            if (s > maxStuck) { maxStuck = s; maxStuckTxt = `${t.trainNo} ${t.trackId}#${t.currBlockIndex} ${t.state} ${clk(g.currentTime)}`; }
        }
    }
}

worksInstallTidDraw();
drawBoth('起動直後');
try {
    const total = HOURS * 3600;
    let done = 0;
    while (done < total) {
        __run(60);
        done += 60;
        watch(game);
        if (Math.floor(game.currentTime / 60) % 60 === 0) {
            try { rinjiScheduleRows(game).forEach(r => { if (['nyujo', 'test', 'shozoku'].indexOf(r.kind) >= 0) rjSeen[r.kind + ' ' + r.no + ' ' + r.from + '→' + r.to] = r; }); } catch (e) { console.log(e && e.stack); }
        }
        // 6. 1日目の 8時に人身事故を起こす (当該の編成を控える)
        const h = (game.currentTime / 3600) % 24;
        if (!incidentTriggered && game.currentTime > 86400 + 8 * 3600) {
            game.incidents.clearAll('検証');
            const inc = game.incidents.trigger('jinshin');
            if (inc && inc.train) {
                incidentTriggered = 1;
                incidentTrain = inc.train.trainNo;
                incidentVeh = (inc.train.vehicles || []).slice();
                console.log(`  人身事故: ${incidentTrain} (${incidentVeh.map(v => v.fullId || v.id).join('+')}) ${clk(game.currentTime)}`);
            }
        }
    }
} catch (e) { errRun = e; console.log(e && e.stack); }
check(!errRun, '走らせている間に例外が出ない');
drawBoth(`${HOURS}時間後`);

const w = worksOf();
check(!!w, '工場の仕組みが動いている');
const s = w ? w.stats : {};
console.log('\n--- 工場の控え ---');
(w ? w.log : []).forEach(x => console.log(`  ${clk(x.t)} [${x.works}] ${x.kind.padEnd(8)} ${x.ids} ${x.text}`));
console.log('--- いまの一覧 ---');
(w ? w.rows() : []).forEach(r => console.log(`  [${r.works}] ${r.ids} ${r.type} ${r.kind} ${r.state} ${r.prog}% ${r.next}`));
console.log('  stats ' + JSON.stringify(s));

// 2. 入場・出場
check(s.enterArrive >= 1, `入場回送が工場に着いて検査に入った (${s.enterArrive}本)`);
check(s.inspDone >= 2, `検査を終えた編成がある (${s.inspDone}本)`);
check(s.out >= 2, `出場して運用に戻った編成がある (${s.out}本)`);
const entered = (w ? w.log : []).filter(x => x.kind === 'enter').map(x => x.works);
check(new Set(entered).size >= 1, `入場した工場 (${[...new Set(entered)].join('・')})`);
// 3. 検査の種類
const allE = w ? w.entries.concat() : [];
let kindBad = [];
(w ? w.rows() : []).concat([]).forEach(() => {});
const seenVeh = (game.fleet.all || []).filter(v => v._insp);
for (const e of allE) {
    const v = e.vehicles[0];
    const okWorks = WORKS_DEFS[e.works].groups.indexOf(v.group) >= 0;
    const sys = /221系/.test(v.type) ? 'old' : 'neu';
    const okKind = e.repair ? /臨時入場/.test(e.kind) : (sys === 'old' ? /重要部検査|全般検査/.test(e.kind) : /距離保全|期間保全/.test(e.kind));
    if (!okWorks || !okKind) kindBad.push(`${v.fullId} ${v.type} ${v.group} → ${e.works} ${e.kind}`);
}
check(allE.length > 0 && kindBad.length === 0, `検査の種類・工場が形式・所属に合っている (${allE.length}件${kindBad.length ? ': ' + kindBad.join(' / ') : ''})`);
check(seenVeh.length === (game.fleet.all || []).length, `全編成に前回の検査の控えがある (${seenVeh.length}/${(game.fleet.all || []).length})`);
// 4. 試運転・所属所回送
check(s.testDep >= 2 && s.testDone >= 2, `出場試運転が走り、工場の駅へ帰り着いた (発 ${s.testDep} / 着 ${s.testDone})`);
check(s.homeDep >= 1 && s.homeDone >= 1, `所属所回送が走り、所属の留置場に着いた (発 ${s.homeDep} / 着 ${s.homeDone})`);
const tests = (w ? w.log : []).filter(x => x.kind === 'dep' && /^試9/.test(x.text));
check(tests.every(x => { const h = (x.t / 3600) % 24; return h >= 9.5 && h < 17; }), `試運転は昼の閑散時に出る (${tests.map(x => clk(x.t)).join('・')})`);
check(tests.some(x => /吹田→向日町操|向日町操→吹田/.test(x.text)) || tests.some(x => /網干→東加古川|東加古川→網干/.test(x.text)),
      '試運転は 吹田〜向日町操 / 網干〜東加古川');
// 5. 運用に入らない
check(leaked.length === 0, `工場の編成が営業の列車に使われない (${leaked.length}件 ${leaked.slice(0, 3).join(' / ')})`);
check(inPool.length === 0, `工場の編成が在庫に入っていない (${inPool.length}件 ${inPool.slice(0, 3).join(' / ')})`);
check(w && w.active('吹田').length >= 1 && w.active('網干').length >= 1, `いつも工場に編成がいる (吹田 ${w && w.active('吹田').length} / 網干 ${w && w.active('網干').length})`);
check(w && w.active().length <= 10, `入場している編成は数本 (${w && w.active().length}本)`);
// 6. 人身事故
const incE = allE.filter(e => e.repair && /人身/.test(e.cause || ''));
check(incidentTriggered && (incE.length >= 1 || (s.incident >= 1)), `人身事故の当該編成が工場へ臨時入場した (${incE.map(e => worksIds(e.vehicles) + '→' + e.works + ' ' + e.state).join('・') || 'なし'} / 当該 ${incidentVeh.map(v => v.fullId || v.id).join('+')}` +
      ` repair=${incidentVeh.map(v => v.repair ? v.repair.level + ':' + v.repair.state + '@' + v.repair.at : '-').join(',')})`);
// 7. 詰まり
check(maxStuck <= 900, `工場の列車が15分以上動けなくならない (最長 ${Math.round(maxStuck / 60)}分 ${maxStuckTxt})`);
// 8. 臨時の表
const rows = Object.values(rjSeen);
const kinds = new Set(rows.map(r => r.kind));
check(kinds.has('nyujo') && kinds.has('test'), `記録の「臨時」に 入場・試運転 が出る (${[...kinds].join(',')})`);
rows.filter(r => ['nyujo', 'test', 'shozoku'].indexOf(r.kind) >= 0).slice(0, 20)
    .forEach(r => console.log(`  ${RINJI_KINDS[r.kind].label} ${r.no} ${r.from}→${r.to} ${r.status} ${r.veh} … ${r.purpose}`));

console.log(fails.length ? `\nNG ${fails.length}件` : '\nすべて OK');
if (fails.length && typeof process !== 'undefined') process.exitCode = 1;
