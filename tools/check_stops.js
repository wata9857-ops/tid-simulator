/* 旅客列車が、停まるはずの駅を続けて通過しないかを見る (宝殿から先を全部通過した快速の再発防止)。
   使い方: node tools/harness.js --seed=20260922 tools/check_stops.js */
'use strict';
__boot();
const fails = [];
function ok(c, msg, extra) { console.log((c ? '  OK   ' : '  NG   ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails.push(msg); }
const T = ['普通', '快速', '新快速'];
const run = new Map(); const bad = [];
__run(20 * 3600, (g) => {
    for (const t of g.trains) {
        if (T.indexOf(t.type) < 0 || t.state === 'finished' || t.state === 'in_depot') continue;
        const b = (g.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
        if (!b || !isRealStationBlock(b)) continue;
        const st = blockStationName(b);
        const r = run.get(t) || { st: '', miss: 0, stopped: false, list: [] };
        if (r.st !== st) {
            // 前の駅の結果をまとめる
            if (r.st) {
                const S = STATIONS[STATION_MAP[r.st]];
                const should = S && S.name === r.st && r.type === t.type && t.passengerStopsAt(r.st) && r.st !== t.dest;
                if (should && !r.stopped && !t.skipStopAt) { r.miss++; r.list.push(r.st); } else if (r.stopped) { r.miss = 0; r.list = []; }
                if (r.miss >= 3) { bad.push(t.trainNo + ' ' + t.type + ' ' + r.list.join('→')); r.miss = 0; r.list = []; }
            }
            r.st = st; r.stopped = false; r.type = t.type;
        }
        if (t.state === 'stopped' || t.state === 'waiting_start') r.stopped = true;
        run.set(t, r);
    }
});
ok(bad.length === 0, '停まるはずの駅を3駅以上続けて通過する旅客列車が無い', bad.slice(0, 6).join(' / '));
console.log(fails.length ? '\n不合格 ' + fails.length + '件' : '\nすべて合格');
