/* 芦屋 (島式2面4線＋外側の通過線2本。配線略図 698) の確認。
   使い方: node tools/harness.js --seed=20260922 tools/check_ashiya.js
   ・番線は 上通・4・3・2・1・下通 の6線で、ホームは2面 (4|3 と 2|1)
   ・外側線の新快速が 4番・1番 に停まる
   ・停まらない特急・貨物は通過線を通る
   ・内側線の快速が 4番・1番を使って普通を追い越せる */
'use strict';
__boot();
const fails = [];
function ok(c, msg, extra) { console.log((c ? '  OK   ' : '  NG   ') + msg + (extra !== undefined ? '  (' + extra + ')' : '')); if (!c) fails.push(msg); }
const rule = STATION_PLATFORM_RULES['芦屋'];
ok(rule.labels.join(',') === '上通,4,3,2,1,下通', '番線は6線', rule.labels.join(','));
const seen = {}, labelUse = {};
let overtakes = 0;
__run(20 * 3600, (g) => {
    const at = {};
    g.trains.forEach(t => {
        if (t.state === 'finished' || t.state === 'in_depot') return;
        const b = (g.trackMgr.blocks[t.trackId] || [])[t.currBlockIndex];
        if (!b || !b.isStation || blockStationName(b) !== '芦屋') return;
        const lbl = platformLabelOf('芦屋', t.trackId, t.lane) || '?';
        labelUse[t.type + ' ' + lbl] = (labelUse[t.type + ' ' + lbl] || 0) + 1;
        const key = t.id + '|' + t.trainNo;
        if (!seen[key]) seen[key] = { type: t.type, stopped: false };
        if (t.state === 'stopped' || t.state === 'waiting_start') seen[key].stopped = true;
        (at[t.dir] = at[t.dir] || []).push({ t, lbl });
    });
    for (const d in at) {
        const a = at[d];
        if (a.some(x => x.t.type === '快速' && /^(4|1)$/.test(x.lbl)) && a.some(x => x.t.type === '普通' && /^(3|2)$/.test(x.lbl))) overtakes++;
    }
});
const cnt = (ty) => { let s = 0, p = 0; for (const k in seen) if (seen[k].type === ty) { s++; if (seen[k].stopped) p++; } return [p, s]; };
const [ns, nt] = cnt('新快速'), [rs, rt] = cnt('快速');
console.log('  番線の使われ方: ' + JSON.stringify(labelUse));
ok(nt > 20 && ns / nt > 0.9, '新快速が芦屋に停まる', ns + '/' + nt);
ok(rt > 10 && rs / rt > 0.85, '快速が芦屋に停まる', rs + '/' + rt);
ok(Object.keys(labelUse).some(k => /^新快速 (4|1)$/.test(k)), '新快速が4番・1番を使う');
ok(!Object.keys(labelUse).some(k => /^(新快速|快速|普通) (上通|下通)$/.test(k)), '旅客列車は通過線に入らない');
ok(Object.keys(labelUse).some(k => /^(特急|貨物) (上通|下通)$/.test(k)), '特急・貨物は通過線を通る');
ok(overtakes > 0, '快速が4番・1番で普通 (3番・2番) を追い越す', overtakes);
console.log(fails.length ? '\n不合格 ' + fails.length + '件' : '\nすべて合格');
