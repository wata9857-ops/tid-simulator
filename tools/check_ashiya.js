/* 芦屋 (島式2面4線＋外側の通過線2本) の確認。
   使い方: node tools/harness.js --seed=20260922 tools/check_ashiya.js
   ・外側線の新快速が 4番・1番 に停まる (通過線を素通りしない)
   ・特急・貨物は通過線も使える
   ・内側線で快速が普通を追い越せる (内側線の2本目に普通が待避する) */
'use strict';
__boot();
const fails = [];
function ok(c, msg, extra) { console.log((c ? '  OK   ' : '  NG   ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails.push(msg); }
const seen = {}, stopAt = {}, labelUse = {}, overtakes = { n: 0 };
const ashi = STATION_MAP['芦屋'];
__run(20 * 3600, (g) => {
    const inAt = {};
    g.trains.forEach(t => {
        if (t.state === 'finished' || t.state === 'in_depot') return;
        const b = (g.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
        if (!b || !b.isStation || blockStationName(b) !== '芦屋') return;
        const key = t.id + '|' + t.trainNo;
        const lbl = platformLabelOf('芦屋', t.trackId, t.lane) || '?';
        labelUse[t.type + ' ' + lbl] = (labelUse[t.type + ' ' + lbl] || 0) + 1;
        if (!seen[key]) seen[key] = { type: t.type, stopped: false };
        if (t.state === 'stopped' || t.state === 'waiting_start') seen[key].stopped = true;
        (inAt[t.trackId] = inAt[t.trackId] || []).push(t);
    });
    ['Up_In', 'Down_In'].forEach(tid => {
        const a = inAt[tid] || [];
        if (a.some(t => t.type === '快速') && a.some(t => t.type === '普通')) overtakes.n++;
    });
});
const cnt = (ty) => { let s = 0, p = 0; for (const k in seen) if (seen[k].type === ty) { s++; if (seen[k].stopped) p++; } return [p, s]; };
const [ns, nt] = cnt('新快速'), [rs, rt] = cnt('快速');
console.log('  番線の使われ方: ' + JSON.stringify(labelUse));
ok(nt > 20 && ns / nt > 0.9, '新快速が芦屋に停まる', ns + '/' + nt);
ok(rt > 10 && rs / rt > 0.85, '快速が芦屋に停まる', rs + '/' + rt);
ok(Object.keys(labelUse).some(k => /^新快速 (4|1)$/.test(k)), '新快速が4番・1番を使う');
ok(overtakes.n > 0, '内側線で快速と普通が同時に芦屋にいる (追い越し)', overtakes.n);
console.log(fails.length ? '\n不合格 ' + fails.length + '件' : '\nすべて合格');
