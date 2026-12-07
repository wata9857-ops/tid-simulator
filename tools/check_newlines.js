/* 2026-12 に足した線区 (阪和線・大和路線・奈良線・大阪環状線・桜島線・おおさか東線・草津線ほか) の
   骨組みを確かめる。
     ・どの駅も決めた位置 (インデックス) にある
     ・乗り換えの駅が線区どうしで同じ位置にそろっている (別の駅のままにすると決めた 奈良線の京都 を除く)
     ・乗り換えの駅は1つの駅 (MERGED_STATIONS): どの線区の線路のブロックも同じ番線の表・同じレーンの配列を使う
     ・同じ高さに描く線区どうしが横に重ならない (端の同じ駅1つだけは重なってよい … 木津の大和路線・奈良線)
     ・試しの列車が、環状線を両回りで一周でき、線区どうしの直通 (天王寺・久宝寺・木津・草津・日根野・
       西九条・梅田貨物線 (新大阪〜うめきた〜西九条)) を通って行先に着く
   使い方: node tools/harness.js tools/check_newlines.js
*/
'use strict';

// 線路のつながりだけを試すので、環状線の時刻表の列車 (js/38n-loop.js) は出さない
globalThis.__NO_LOOP_SPAWN = true;

__boot();

let failures = 0;
function ok(label, cond, detail) {
    console.log((cond ? '  OK   ' : '  NG   ') + label + (detail ? (cond ? '  (' : '  -> ') + detail : ''));
    if (!cond) failures++;
}
function head(s) { console.log('\n=== ' + s + ' ==='); }

const tm = game.trackMgr;
const U = UNITS_PER_STATION;

// ------------------------------------------------------------------ 駅の位置
head('駅の位置 (利用者と決めた配置)');
const PLAN = {
    loop_e:   '福島46 大阪47 天満49 桜ノ宮51 京橋53 大阪城公園54 森ノ宮55 玉造56 鶴橋57 桃谷58 寺田町60',
    loop_w:   '福島46 野田51 西九条53 弁天町54 大正55 芦原橋56 今宮57 新今宮58 天王寺59',
    umeda_n:  '大阪47 新大阪48',
    umeda_s:  '大阪47 西九条53',
    yamatoji: 'JR難波56 今宮57 新今宮58 天王寺59 東部市場前60 平野61 加美62 久宝寺63 八尾64 志紀65 柏原66 高井田67 河内堅上68 三郷69 王寺70 法隆寺71 大和小泉72 郡山73 奈良74 平城山75 木津76',
    nara:     '木津76 上狛77 棚倉78 玉水79 山城多賀80 山城青谷81 長池82 城陽83 新田84 JR小倉85 宇治86 黄檗87 木幡88 六地蔵89 桃山90 JR藤森91 稲荷92 東福寺93 京都94',
    hanwa:    '天王寺59 美章園60 南田辺61 鶴ケ丘62 長居63 我孫子町64 杉本町65 浅香66 堺市67 三国ケ丘68 百舌鳥69 上野芝70 津久野71 鳳72 富木73 北信太74 信太山75 和泉府中76 久米田77 下松78 東岸和田79 東貝塚80 和泉橋本81 東佐野82 熊取83 日根野84 長滝85 新家86 和泉砂川87 和泉鳥取88 山中渓89 紀伊90 六十谷91 紀伊中ノ島92 和歌山93',
    kanku:    '日根野84 りんくうタウン85 関西空港86',
    hagoromo: '鳳72 東羽衣73',
    higashi:  '新大阪48 南吹田49 JR淡路50 城北公園通51 JR野江53 鴫野54 放出55 高井田中央56 JR河内永和57 JR俊徳道58 JR長瀬59 衣摺加美北60 新加美62 久宝寺63',
    sakurajima: '西九条53 安治川口54 ユニバーサルシティ55 桜島56',
    kusatsu:  '草津71 手原72 石部73 甲西74 三雲75 貴生川76 甲南77 寺庄78 甲賀79 油日80 柘植81'
};
const posOf = {};   // 線区 → { 駅名: インデックス }
for (const key in PLAN) {
    const L = BRANCH_LINE_BY_KEY[key];
    ok(key + ' が登録されている', !!L);
    if (!L) continue;
    const want = PLAN[key].split(' ').map(t => { const m = /^(.+?)(\d+)$/.exec(t); return [m[1], Number(m[2])]; });
    const blks = tm.blocks[L.prefix + '_Up'];
    const bad = [];
    posOf[key] = {};
    want.forEach(([name, idx]) => {
        const b = blks && blks[idx * U];
        const got = b && b.x !== -1000 ? blockStationName(b) : null;
        if (got !== name) bad.push(name + '@' + idx + '=' + got);
        posOf[key][name] = idx;
    });
    // 表に無い駅が無いか (駅の無い所は「…通過」)
    let extra = 0;
    for (let i = L.lo; i <= L.hi; i++) {
        const b = blks[i * U];
        if (isRealStationBlock(b) && !want.some(w => w[1] === i)) extra++;
    }
    ok(L.name + ' (' + key + ') の駅の位置', bad.length === 0 && extra === 0, bad.join(' ') || (extra ? '表に無い駅 ' + extra : want.length + '駅'));
    const L2 = tm.blocks[L.prefix + '_Down'];
    ok(L.name + ' (' + key + ') の上下の線路が同じ範囲', blks.every((b, i) => (b.x === -1000) === (L2[i].x === -1000)));
}

head('乗り換えの駅がそろっている');
const SAME = [
    ['天王寺', ['loop_w', 'yamatoji', 'hanwa']], ['新今宮', ['loop_w', 'yamatoji']], ['今宮', ['loop_w', 'yamatoji']],
    ['久宝寺', ['yamatoji', 'higashi']], ['西九条', ['loop_w', 'sakurajima', 'umeda_s']], ['木津', ['yamatoji', 'nara']],
    ['日根野', ['hanwa', 'kanku']], ['鳳', ['hanwa', 'hagoromo']], ['大阪', ['loop_e', 'umeda_n', 'umeda_s']],
    ['新大阪', ['higashi', 'umeda_n']], ['福島', ['loop_e', 'loop_w']]
];
SAME.forEach(([name, keys]) => {
    const ps = keys.map(k => posOf[k] && posOf[k][name]);
    ok(name + ' (' + keys.join('・') + ')', ps.every(p => p === ps[0]), ps.join(','));
});
// 既存の線区・本線の駅
[['大阪', 'loop_e'], ['新大阪', 'higashi'], ['草津', 'kusatsu']].forEach(([name, key]) =>
    ok(name + ' は本線の ' + name + ' と同じ位置', posOf[key][name] === STATION_MAP[name], posOf[key][name] + ' / ' + STATION_MAP[name]));
[['鴫野', 'higashi'], ['放出', 'higashi'], ['木津', 'yamatoji']].forEach(([name, key]) =>
    ok(name + ' は学研都市線の ' + name + ' と同じ位置', posOf[key][name] === lineStationIdx('tozai', name), posOf[key][name] + ' / ' + lineStationIdx('tozai', name)));
ok('環状線の長円の端は 福島[46] と 天王寺[59] (西九条方)・寺田町[60] (京橋方) (大阪は途中の駅)',
   LINE_TURNS.filter(u => u.arc).length === 4 &&
   LINE_TURNS.filter(u => u.arc).every(u => u.at === 46 || (u.at === 60 && u.toAt === 59) || (u.at === 59 && u.toAt === 60)));
ok('京橋は環状線 (高架 3・4) と東西線/学研都市線 (地平 1・2) を1つの駅にしない (番線の表が別)',
   platKey('京橋', 'LoopE_Up') === '京橋 環状線' && platKey('京橋', 'Tozai_Up') === '京橋' &&
   STATION_PLATFORM_RULES['京橋 環状線'].labels.join() === '4,3' && STATION_PLATFORM_RULES['京橋'].labels.join() === '2,1' &&
   tm.blocks['LoopE_Up'][53 * U].lanes !== tm.blocks['Tozai_Up'][53 * U].lanes);

head('乗り換えの駅は1つの駅 (同じ番線の表・同じレーン)');
for (const st in MERGED_STATIONS) {
    const m = MERGED_STATIONS[st];
    if (m.mainShared) continue;        // 本線の駅の番線を使う駅 (新大阪) は下で見る
    const byTable = {};
    for (const key in m.lines) {
        const L = BRANCH_LINE_BY_KEY[key];
        ['_Up', '_Down'].forEach(sfx => {
            const tid = L.prefix + sfx;
            const b = tm.blocks[tid][m.idx * U];
            const tn = platKey(blockStationName(b), tid);
            (byTable[tn] = byTable[tn] || []).push({ tid: tid, b: b });
        });
    }
    for (const tn in byTable) {
        const hs = byTable[tn];
        const okName = hs.every(h => h.b.x !== -1000 && blockStationName(h.b) === st);
        const shared = hs.every(h => h.b.lanes === hs[0].b.lanes);
        const rule = STATION_PLATFORM_RULES[tn];
        const n = rule ? rule.labels.length : 0;
        const noForeign = hs.every(h => !newLineForeignStation(st, h.tid));
        ok(st + (tn !== st ? ' (' + tn + ')' : '') + ' … ' + hs.map(h => h.tid).join('・'),
           okName && shared && hs[0].b.lanes.length === n && noForeign && STATION_SHARED_LANES[tn] === 'all',
           (rule ? rule.labels.join(',') : '表なし') + ' / レーン ' + hs[0].b.lanes.length + (shared ? '' : ' 共有していない') + (okName ? '' : ' 駅名が違う'));
    }
}
{
    /* 新大阪: おおさか東線・梅田貨物線のホームは本線の新大阪の 1〜3番 (1つの表)。番号の重なりが無く、
       おおさか東線・梅田貨物線の線路の新大阪のブロックは本線の上り外と同じレーン */
    const rule = STATION_PLATFORM_RULES['新大阪'];
    const dup = rule.labels.filter((l, i) => rule.labels.indexOf(l) !== i);
    const host = tm.blocks['Up_Out'][48 * U];
    const tids = ['Higashi_Up', 'Higashi_Down', 'UmedaN_Up', 'UmedaN_Down'];
    const shared = tids.every(t => tm.blocks[t][48 * U].lanes === host.lanes);
    const lb = (tid, l) => stationLaneIndexOf('新大阪', tid, l) >= 0;
    ok('新大阪は本線と1つの駅 (1つの表 ' + rule.labels.join(',') + '・番号の重なりなし・おおさか東線/梅田貨物線は本線の上り外のレーン)',
       !dup.length && shared && !STATION_PLATFORM_RULES['新大阪 梅田貨物線'] &&
       lb('UmedaN_Down', '3') && lb('Higashi_Up', '1') && lb('UmedaN_Up', '1') && platKey('新大阪', 'Higashi_Up') === '新大阪',
       (dup.length ? '重なり ' + dup.join(',') : '') + (shared ? '' : ' 共有していない'));
    const arr = (tid) => (STATION_ROUTES['新大阪'].arrive[tid] || []).join('/');
    ok('新大阪: 本線の列車は 1〜3番に入らない・梅田貨物線の下りは 3番 (一部 2番)・上りは 1番 (一部 2番)',
       ['Up_Out', 'Up_In', 'Down_In', 'Down_Out'].every(t => !/(^|\/)(1|2|3)(\/|$)/.test(arr(t))) &&
       arr('UmedaN_Down') === '3/2' && arr('UmedaN_Up') === '1/2',
       ['Up_Out', 'Down_Out', 'UmedaN_Down', 'UmedaN_Up'].map(t => t + ':' + arr(t)).join(' '));
}
head('複々線の区間を となりの線区の段に寄せて描く (TRACK_OVERLAYS)');
{
    const tYm = tm.trackY;
    const between = (v, a, b) => v >= Math.min(a, b) - 1 && v <= Math.max(a, b) + 1;
    // 放出: 学研都市線の上下のあいだにおおさか東線 (方向別)、鴫野: おおさか東線は学研都市線の外側 (線路別)
    const hu55 = overlayY('Higashi_Up', 55, tYm), hd55 = overlayY('Higashi_Down', 55, tYm);
    ok('放出 (55) でおおさか東線の2線が学研都市線の上下のあいだ', between(hu55, tYm.Tozai_Up, tYm.Tozai_Down) && between(hd55, tYm.Tozai_Up, tYm.Tozai_Down), hu55 + ',' + hd55);
    const hu54 = overlayY('Higashi_Up', 54, tYm);
    ok('鴫野 (54) でおおさか東線は学研都市線の外側', !between(hu54, tYm.Tozai_Up, tYm.Tozai_Down), String(hu54));
    ok('JR野江 (53)・高井田中央 (56) はおおさか東線の段', overlayY('Higashi_Up', 53, tYm) === tYm.Higashi_Up && overlayY('Higashi_Up', 56, tYm) === tYm.Higashi_Up);
    // 新今宮・今宮: 環状・関西・関西・環状 (大和路線が環状線の2線のあいだ)
    [57, 58].forEach(i => {
        const yu = overlayY('Yamatoji_Up', i, tYm), yd = overlayY('Yamatoji_Down', i, tYm);
        ok(STATIONS_NAME_AT(i) + ' (' + i + ') で大和路線の2線が環状線の2線のあいだ', between(yu, tYm.LoopW_Up, tYm.LoopW_Down) && between(yd, tYm.LoopW_Up, tYm.LoopW_Down), yu + ',' + yd);
    });
    ok('JR難波 (56)・東部市場前 (60) は大和路線の段', overlayY('Yamatoji_Up', 56, tYm) === tYm.Yamatoji_Up && overlayY('Yamatoji_Down', 60, tYm) === tYm.Yamatoji_Down);
    ok('新大阪 (48) でおおさか東線・梅田貨物線は本線の上り外の外側 (1〜3番)', overlayY('Higashi_Up', 48, tYm) !== null &&
       !between(overlayY('UmedaN_Down', 48, tYm), tYm.Up_Out, tYm.Down_Out));
}
function STATIONS_NAME_AT(i) { return LOOP_W_STATIONS_MAP[i] || String(i); }
ok('奈良線の京都 (94) は本線の京都 (64) とつながない', posOf.nara['京都'] === 94 && STATION_MAP['京都'] === 64 &&
   !LINE_JUNCTIONS.some(j => j.at === 94) && !LINE_TURNS.some(j => j.at === 94));

head('同じ高さの線区が横に重ならない');
{
    const byY = {};
    BRANCH_LINES.forEach(L => ['_Up', '_Down'].forEach(s => {
        const y = tm.trackY[L.prefix + s];
        (byY[y] = byY[y] || []).push(L);
    }));
    const clash = [];
    for (const y in byY) {
        const ls = byY[y];
        for (let a = 0; a < ls.length; a++) for (let b = a + 1; b < ls.length; b++) {
            if (ls[a] === ls[b]) continue;
            // 湖西線と東西線は以前から同じ高さで 65〜76 が重なっている (このチェックの対象外)
            if (!ls[a].isNew && !ls[b].isNew) continue;
            if (ls[a].lo <= ls[b].hi && ls[b].lo <= ls[a].hi) {
                // 端の同じ駅1つだけが重なる (大和路線と奈良線の木津) のはよい … 一本の線路
                const lo = Math.max(ls[a].lo, ls[b].lo), hi = Math.min(ls[a].hi, ls[b].hi);
                if (lo === hi && ls[a].stations[lo] && ls[a].stations[lo] === ls[b].stations[lo]) continue;
                clash.push(ls[a].key + '/' + ls[b].key + '@' + y);
            }
        }
    }
    ok('新しい線区は同じ高さのほかの線区と横に重ならない', clash.length === 0, clash.join(' '));
    const maxY = Math.max(...Object.values(tm.trackY));
    ok('線路図の高さに収まる', maxY + 100 < CANVAS_HEIGHT, maxY + ' / ' + CANVAS_HEIGHT);
    const order = ['LoopW_Down', 'LoopW_Up', 'LoopE_Down', 'LoopE_Up'].map(id => tm.trackY[id]);
    ok('環状線は 外回り(西九条方)・内回り(西九条方)・内回り(京橋方)・外回り(京橋方) の順に上から (外回りが長円の外)',
       order.every((y, i) => i === 0 || y > order[i - 1]), order.join(','));
}

// ------------------------------------------------------------------ 試しの列車
head('試しの列車 (行先まで線路をたどれるか)');
const TRIAL_TYPE = (__argv.find(a => a.indexOf('--type=') === 0) || '--type=回送').slice(7);   // 回送なら編成の運用範囲の見直し (fixIllegalStock) を受けない
function trial(label, trackId, dir, startName, dest, expect) {
    /* 編成は京都の留置場から借りる (新しい線区にはまだ留置場・編成が無い)。時刻は昼にそろえる */
    game.currentTime = Math.floor(game.currentTime / 86400) * 86400 + 11 * 3600;
    const veh = game.spawner.assignVehicles('京都', '普通', 'Up_Out', '京都');
    let t = new Train({ type: TRIAL_TYPE, dir: dir, trackId: trackId, startName: startName, dest: dest,
                        name: '試' + label.slice(0, 6), nextAction: 'turnback', vehicles: veh }, game);
    /* 線区の列車が走っている (環状線の普通など) ので、始発の番線がふさがっていたら空くまで少し待って置き直す */
    for (let k = 0; k < 30 && t.state !== 'in_depot' && (t.state === 'finished' || t.currBlockIndex < 0); k++) {
        __run(60);
        t = new Train({ type: TRIAL_TYPE, dir: dir, trackId: trackId, startName: startName, dest: dest,
                        name: '試' + label.slice(0, 6), nextAction: 'turnback', vehicles: veh }, game);
    }
    /* 始発が車両所の駅 (奈良・日根野・森ノ宮。js/04-depots.js) なら留置場の出区待ちで作られる。すぐ出区させる */
    const fromDepot = t.state === 'in_depot';
    if (fromDepot) t.timer = 1;
    if (!fromDepot && (t.state === 'finished' || t.currBlockIndex < 0)) {
        const sb = (tm.blocks[trackId] || []).find(b => blockStationName(b) === startName && b.x !== -1000);
        ok(label, false, '始発の駅に置けない (' + t.state + ' ' + t.currBlockIndex + ' ' + (sb ? sb.lanes.map(x => x ? x.trainNo + ':' + x.state : '-').join(',') : '駅なし') + ')');
        return;
    }
    t.dest = dest;
    game.trains.push(t);
    const seen = [];
    let reached = null, lastTrack = t.trackId;
    for (let k = 0; k < (3 * 3600) / CONFIG.TICK_SEC && reached === null; k++) {
        game.update();
        if (game.trains.indexOf(t) < 0) break;
        const b = tm.blocks[t.trackId] && tm.blocks[t.trackId][t.currBlockIndex];
        const n = b && isRealStationBlock(b) ? blockStationName(b) : null;
        if (n && seen[seen.length - 1] !== n) seen.push(n);
        if (t.dest !== dest && !t.__destLog) { t.__destLog = true; seen.push('[行先が ' + t.dest + ' に]'); }
        lastTrack = t.trackId;
        // 出発した駅に一周して戻る試しは、ほかの駅を通ってから
        if (n === dest && t.trackId.indexOf(expect.track) === 0 && (n !== startName || seen.length > 2)) reached = k;
    }
    const via = (expect.via || []).every(v => seen.indexOf(v) >= 0);
    ok(label, reached !== null && via,
       (reached !== null ? '着 ' + Math.round(reached * CONFIG.TICK_SEC / 60) + '分 ' : '着かない (いま ' + lastTrack + ' ' + t.state + ') ') + seen.join('→'));
    // 試しの列車は片づける
    const i = game.trains.indexOf(t);
    if (i >= 0) {
        const bb = tm.blocks[t.trackId] && tm.blocks[t.trackId][t.currBlockIndex];
        if (bb && bb.lanes[t.lane] === t) bb.lanes[t.lane] = null;
        game.trains.splice(i, 1);
    }
    if (t.vehicles && t.vehicles.length) game.fleet.release('京都', t.vehicles);
}
// 一周 (始発の駅を行先にすると始発のときに別の行先に替わるので、1つ手前の駅まで)
trial('環状線 外回り ほぼ一周 (大阪→京橋→寺田町→(半円)→天王寺→西九条→福島)', 'LoopE_Up', 1, '大阪', '福島', { track: 'LoopW_Down', via: ['京橋', '寺田町', '天王寺', '西九条'] });
trial('環状線 内回り ほぼ一周 (大阪→福島→西九条→天王寺→(半円)→寺田町→京橋→天満)', 'LoopE_Down', -1, '大阪', '天満', { track: 'LoopE_Down', via: ['福島', '西九条', '天王寺', '寺田町', '京橋'] });
trial('関空快速の道 (大阪→西九条→天王寺→阪和線→日根野→関西空港)', 'LoopE_Down', -1, '大阪', '関西空港', { track: 'Kanku', via: ['西九条', '天王寺', '日根野'] });
trial('大和路快速の道 (奈良→天王寺→西九条→大阪→京橋)', 'Yamatoji_Down', -1, '奈良', '京橋', { track: 'LoopE', via: ['天王寺', '西九条', '大阪'] });
trial('大和路快速の帰り (大阪→京橋→寺田町→天王寺→奈良)', 'LoopE_Up', 1, '大阪', '奈良', { track: 'Yamatoji', via: ['京橋', '寺田町', '天王寺'] });
trial('直通快速の道 (新大阪→放出→久宝寺→奈良)', 'Higashi_Up', 1, '新大阪', '奈良', { track: 'Yamatoji', via: ['放出', '久宝寺'] });
trial('はるかの道 (新大阪→大阪 (うめきた)→西九条→天王寺→関西空港)', 'UmedaN_Down', -1, '新大阪', '関西空港', { track: 'Kanku', via: ['大阪', '西九条', '天王寺', '日根野'] });
trial('はるか 京都発 (京都→新大阪→うめきた→西九条→天王寺→関西空港)', 'Down_Out', -1, '京都', '関西空港', { track: 'Kanku', via: ['新大阪', '大阪', '西九条', '天王寺', '日根野'] });
trial('はるか 京都行き (関西空港→天王寺→西九条→うめきた→新大阪→京都)', 'Kanku_Down', -1, '関西空港', '京都', { track: 'Up_', via: ['日根野', '天王寺', '西九条', '大阪', '新大阪'] });
trial('貨物 (吹田貨→新大阪→うめきた→西九条→安治川口)', 'Down_Hoppo', -1, '吹田貨', '安治川口', { track: 'Sakurajima', via: ['新大阪', '大阪', '西九条'] });
trial('おおさか東線 大阪行き (久宝寺→放出→新大阪→大阪 (うめきた))', 'Higashi_Down', -1, '久宝寺', '大阪', { track: 'UmedaN', via: ['放出', '新大阪'] });
trial('ゆめ咲線 (大阪→福島→西九条→桜島)', 'LoopE_Down', -1, '大阪', '桜島', { track: 'Sakurajima', via: ['福島', '西九条'] });
trial('みやこ路快速の道 (京都→宇治→木津→奈良)', 'Nara_Down', -1, '京都', '奈良', { track: 'Yamatoji', via: ['宇治', '木津'] });
trial('草津線へ (京都→草津→柘植)', 'Up_Out', 1, '京都', '柘植', { track: 'Kusatsu', via: ['草津'] });
trial('草津線から (柘植→草津→京都)', 'Kusatsu_Down', -1, '柘植', '京都', { track: 'Down', via: ['草津'] });
trial('羽衣線 (天王寺→鳳→東羽衣)', 'Hanwa_Up', 1, '天王寺', '東羽衣', { track: 'Hagoromo', via: ['鳳'] });

console.log('\n' + (failures ? '>>> ' + failures + ' 件 不合格' : '>>> すべて合格'));
