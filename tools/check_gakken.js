/* 学研都市線・JR東西線の本数と普通の行先を確かめる (利用者の指摘 2026-12)。
   使い方: node tools/harness.js --seed=20260922 tools/check_gakken.js [--hours=20]

   ■ 何を見るか
     1. 朝 (7〜9時) に JR東西線の北新地を京橋方面へ出る列車が 12本/時 以上あること (昼間は 8〜12本/時)
        (尼崎駅の JR東西線の時刻表: 朝のラッシュは 3〜5分おき)
     2. 京橋を放出・四条畷方面へ出る普通の行先は、四条畷・松井山手が中心 (7割以上) で、
        京田辺・同志社前・木津行きの普通は少ない (1割以下)。
        普通と快速の違いは四条畷〜京橋の各駅に停まるところ。京田辺〜木津は快速・区間快速が受け持つ。 */
'use strict';
globalThis.__NO_EVENTS = true;
__boot();
// 輸送障害は起こさない (見合わせで本数が落ちた時間を本数の判定に混ぜない)
game.incidents.clearAll('検証');
game.incidents.nextAt = Infinity;
const hArg = (__argv.find(a => a.indexOf('--hours=') === 0) || '').split('=')[1];
const HOURS = Number(hArg) || 20;
const fails = [];
function check(ok, msg) { console.log((ok ? '  OK   ' : '  NG   ') + msg); if (!ok) fails.push(msg); }

const kitaUp = {};          // 時 → 本数 (北新地 → 京橋方面)
const kyoDest = {};         // 普通の行先 (京橋 → 放出方面)
const kyoRapid = {};        // 快速の行先
const seen = new Map();
const blkOf = (tid, st) => (game.trackMgr.blocks[tid] || []).find(b => b.x !== -1000 && isRealStationBlock(b) && blockStationName(b) === st);
const kita = blkOf('Tozai_Up', '北新地'), kyo = blkOf('Tozai_Up', '京橋');
let err = null;
try {
    __run(HOURS * 3600, (g) => {
        for (const t of g.trains) {
            if (t.state === 'finished' || t.state === 'in_depot' || t.trackId !== 'Tozai_Up' || t.dir !== 1) continue;
            const k = t.id + '|' + t.trainNo;
            const prev = seen.get(k);
            seen.set(k, t.currBlockIndex);
            if (prev === undefined || prev === t.currBlockIndex) continue;
            const h = Math.floor((g.currentTime / 3600) % 24);
            if (prev === kita.index) kitaUp[h] = (kitaUp[h] || 0) + 1;
            if (prev === kyo.index && h >= 6 && h < 22) {
                const box = t.type === '普通' ? kyoDest : kyoRapid;
                box[t.dest] = (box[t.dest] || 0) + 1;
            }
        }
    });
} catch (e) { err = e; console.log(e && e.stack); }
check(!err, '走らせている間に例外が出ない');

console.log('--- 北新地 → 京橋方面 (時: 本数) ---');
console.log('  ' + Object.keys(kitaUp).sort((a, b) => a - b).map(h => `${h}時 ${kitaUp[h]}`).join(' / '));
const fmt = (o) => Object.keys(o).sort((a, b) => o[b] - o[a]).map(d => `${d} ${o[d]}`).join('・');
console.log('--- 京橋 → 放出方面 6〜22時 普通の行先: ' + fmt(kyoDest));
console.log('--- 同 快速の行先: ' + fmt(kyoRapid));

const morning = [7, 8].map(h => kitaUp[h] || 0);
check(Math.min.apply(null, morning) >= 12, `朝 7時台・8時台の北新地→京橋方面が 12本/時 以上 (${morning.join('・')})`);
const nL = Object.values(kyoDest).reduce((a, b) => a + b, 0);
const near = (kyoDest['四条畷'] || 0) + (kyoDest['松井山手'] || 0);
const far = (kyoDest['京田辺'] || 0) + (kyoDest['同志社前'] || 0) + (kyoDest['木津'] || 0);
check(nL > 0 && near / nL >= 0.7, `京橋から出る普通の 7割以上が四条畷・松井山手行き (${near}/${nL})`);
check(nL > 0 && far / nL <= 0.1, `京橋から出る普通のうち京田辺・同志社前・木津行きは 1割以下 (${far}/${nL})`);

console.log(fails.length ? `\nNG ${fails.length}件` : '\nすべて OK');

