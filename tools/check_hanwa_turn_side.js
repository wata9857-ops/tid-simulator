/* 阪和線で、配線の上でできない向きの折り返しをしていないか (利用者の指摘 2026-12「東貝塚折り返し熊取行き」)。
   使い方: node tools/harness.js --seed=20260922 tools/check_hanwa_turn_side.js [--hours=30]
   ・天王寺方にしか渡り線の無い 和泉府中・東岸和田・東貝塚・紀伊 で、上り (Hanwa_Down、和歌山方から来た列車) が向きを変えない
   ・和歌山方にしか渡り線の無い 杉本町 で、下り (Hanwa_Up、天王寺方から来た列車) が向きを変えない
   ・あわせて、天王寺方面が詰まっているときに天王寺行きにせず回送した本数を出す (g.hanwaJamAvoid) */
'use strict';
__boot();
const ONLY_FROM_TENNOJI = ["和泉府中", "東岸和田", "東貝塚", "紀伊"];
const ONLY_FROM_WAKAYAMA = ["杉本町"];
const last = new Map();
const bad = [];
let turns = 0;
const hours = Number((__argv.find(a => a.indexOf('--hours=') === 0) || '--hours=30').slice(8));
__run(hours * 3600, (g) => {
    for (const t of g.trains) {
        if (t.state === 'finished' || t.state === 'in_depot' || t.currBlockIndex < 0) { last.delete(t.id); continue; }
        if (!/^Hanwa_/.test(t.trackId || '')) { last.delete(t.id); continue; }
        const b = (g.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
        const st = b && isRealStationBlock(b) ? blockStationName(b) : null;
        const p = last.get(t.id);
        if (p && p.dir !== t.dir && st && p.st === st) {
            turns++;
            if ((p.dir === -1 && ONLY_FROM_TENNOJI.includes(st)) || (p.dir === 1 && ONLY_FROM_WAKAYAMA.includes(st)))
                bad.push(`${Math.round(g.currentTime / 60 % 1440)}分 ${p.no}→${t.trainNo} ${st} (${p.dir === 1 ? '下り' : '上り'}で着いて折り返し、${t.dest}行き)`);
        }
        last.set(t.id, { dir: t.dir, st: st, no: t.trainNo });
    }
});
const g = game;
console.log(`  阪和線の駅での折り返し ${turns}回`);
console.log(`  天王寺方面の詰まりで天王寺行きにせず回送 ${g.hanwaJamAvoid || 0}本 / 運転整理の折り返し ${(g.ops.stats.shortTurn || 0)}本`);
console.log((bad.length ? '  NG   ' : '  OK   ') + `配線の上でできない向きの折り返しが無い (${bad.length}件)`);
bad.slice(0, 15).forEach(x => console.log('       ' + x));

