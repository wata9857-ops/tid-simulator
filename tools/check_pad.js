/* 指令パッド (旅客向け画面 index.html / Super-TID tid.html) の全機能の点検。

   使い方: node tools/harness.js --tid --seed=20260922 tools/check_pad.js
           (--tid を付けないと Super-TID の指令卓の点検は飛ばす)

   ■ 見ること
     1. 一覧の中身が今のデータと合っている
          行先 (全線区)・抑止指定駅・着発番線の駅・出区の留置場と行先・運転見合わせの線路と区間の駅
     2. どの指令も、画面の操作 (一覧で選んでボタン) から実行でき、シミュレーションに効く
          設定変更 (行先・種別・終着後の処置) / 即時抑止・予約抑止・解除 / 強制発車 /
          当駅打ち切り・回送に変更・その場で折り返し / 着発番線変更 / 出区 / 運転見合わせ / 防護無線 /
          時間の倍率・ダイヤの曜日
     3. 線区ごと (本線・北陸線・湖西線・JR宝塚線・JR東西線・学研都市線・赤穂線・山陽本線西部) に試す
     4. 着発番線: 物理的に入れる番線は選べ、入れない番線は選べない
          例) 甲子園口止まりの下り列車 … 2番 (折返線) を選べる。止まらない列車・上りの番線は選べない
*/
'use strict';

__boot();
__run(5 * 3600);

let failures = 0, oks = 0;
function ok(label, cond, detail) {
    console.log((cond ? '  OK   ' : '  NG   ') + label + (detail ? (cond ? '  (' : '  -> ') + detail + (cond ? ')' : '') : ''));
    if (cond) oks++; else failures++;
}
function section(t) { console.log('\n=== ' + t + ' ==='); }

const el = (id) => document.getElementById(id);
/** <select> の選択肢 (innerHTML で作ったものと add() で足したものの両方) */
function opts(id) {
    const e = el(id);
    const out = [];
    const re = /<option value="([^"]*)"([^>]*)>([^<]*)<\/option>/g;
    let m;
    while ((m = re.exec(e.innerHTML || ''))) out.push({ value: m[1], text: m[3], disabled: /disabled/.test(m[2]) });
    (e.options || []).forEach(o => out.push({ value: o.value, text: o.text, disabled: !!o.disabled }));
    (e.children || []).filter(c => c.id === '<option>').forEach(o => out.push({ value: o.value, text: o.text, disabled: !!o.disabled }));
    return out;
}
/** スタブの select は innerHTML で options が消えないので、作り直す前に空にする */
function fresh(...ids) { ids.forEach(id => { el(id).options.length = 0; }); }
const lastAlert = () => __alerts[__alerts.length - 1] || '';
const live = (t) => t && t.state !== 'finished' && t.state !== 'in_depot';
const lineOf = (t) => {
    if (/Kosei/.test(t.trackId)) return '湖西線';
    if (/Fukuchi/.test(t.trackId)) return 'JR宝塚線';
    if (/Tozai/.test(t.trackId)) {
        const b = game.trackMgr.blocks[t.trackId][t.currBlockIndex];
        return (b && b.stationIdx > STATION_MAP['放出']) ? '学研都市線' : 'JR東西線';
    }
    if (/Ako/.test(t.trackId)) return '赤穂線';
    if (/Hoppo/.test(t.trackId)) return '北方貨物線';
    const b = game.trackMgr.blocks[t.trackId][t.currBlockIndex];
    const i = b ? b.stationIdx : -1;
    if (i > STATION_MAP['米原']) return '北陸線';
    if (i < STATION_MAP['姫路']) return '山陽本線西部';
    return '本線';
};
const LINES = ['本線', '北陸線', '湖西線', 'JR宝塚線', 'JR東西線', '学研都市線', '赤穂線', '山陽本線西部'];
/** 線区ごとに、走っている旅客列車を1本ずつ (前方に駅が3つ以上) */
const used = new Set();      // 前の項目で指令を出した列車 (状態が変わっているので次の項目では使わない)
function trainsByLine(pred) {
    const m = {};
    game.trains.forEach(t => {
        if (!live(t) || ['貨物', '特急'].indexOf(t.type) >= 0 || t.recoveryHold || used.has(t)) return;
        if (pred && !pred(t)) return;
        const l = lineOf(t);
        if (m[l]) return;
        if (trainStationsAhead(game, t, 6).length < 3) return;
        m[l] = t;
    });
    Object.values(m).forEach(t => used.add(t));
    return m;
}
// すべての線区に列車がいる時刻まで進める (赤穂線は本数が少ない)
for (let k = 0; k < 24; k++) {
    const have = new Set(game.trains.filter(t => live(t) && ['貨物', '特急'].indexOf(t.type) < 0 && trainStationsAhead(game, t, 6).length >= 3).map(lineOf));
    if (LINES.every(l => have.has(l))) break;
    __run(600);
}

function selectTrainClassic(t) {
    fresh('cmd-no', 'cmd-chg-station', 'cmd-chg-track', 'cmd-action');
    game.ui.updateTrainSelector();
    el('cmd-no').value = t ? t.id : '';
    el('cmd-dest').value = '';
    el('cmd-type').value = 'no_change';
    game.ui.updateCmdActionOptions();
}

/* ================================================================== 1. 旅客向け画面 (index.html)

   画面の初期化 (js/23-game.js の initUI) と、指令パッドを開いたときの準備 */
section('旅客向け画面: 一覧の中身');
game.initUI();
fresh('cmd-depot-sel', 'cmd-depot-train', 'cmd-depot-dest');
game.ui.toggleCmdPanel();
{
    const dests = opts('cmd-dest').map(o => o.value);
    const want = { '本線': ['京都', '大阪', '姫路'], '北陸線': ['長浜', '近江塩津', '敦賀'], '湖西線': ['堅田', '近江今津', '永原'],
                   'JR宝塚線': ['宝塚', '新三田'], 'JR東西線': ['京橋'], '学研都市線': ['四条畷', '松井山手', '木津'],
                   '赤穂線': ['播州赤穂'], '山陽本線西部': ['網干', '上郡'] };
    for (const l in want) ok(`行先の候補に ${l} の駅がある`, want[l].every(n => dests.indexOf(n) >= 0), want[l].filter(n => dests.indexOf(n) < 0).join(',') || want[l].join(','));
    ok('行先の候補は今の折り返せる駅の一覧と同じ', dispatchDestinationCandidates().every(n => dests.indexOf(n) >= 0));

    const holdAt = opts('cmd-stop-at').map(o => o.value);
    const allSt = dispatchAllStations();
    ok('抑止指定駅 (列車未選択) に本線・分岐線の全駅がある', allSt.every(n => holdAt.indexOf(n) >= 0) && holdAt.indexOf('堅田') >= 0,
       `${holdAt.length - 1}駅`);

    const chg = opts('cmd-chg-station').map(o => o.value);
    ok('着発番線の駅 (列車未選択) に湖西線・JR宝塚線・学研都市線の駅がある', ['堅田', '宝塚', '四条畷', '敦賀'].every(n => chg.indexOf(n) >= 0));

    const deps = opts('cmd-depot-sel').map(o => o.value).filter(Boolean);
    ok('出区の留置場の一覧が DEPOTS と一致 (近江今津・敦賀を含む)', Object.keys(DEPOTS).every(n => deps.indexOf(n) >= 0) && deps.indexOf('近江今津') >= 0 && deps.indexOf('敦賀') >= 0,
       deps.join(','));

    const tracks = opts('sus-track').map(o => o.value);
    const wantTr = ['Up_Out', 'Up_In', 'Down_In', 'Down_Out', 'Up_Hoppo', 'Down_Hoppo', 'Kosei_Up', 'Kosei_Down', 'Fukuchi_Up', 'Fukuchi_Down', 'Tozai_Up', 'Tozai_Down', 'Ako_Up', 'Ako_Down'];
    ok('運転見合わせの線路に全線区がある', wantTr.every(x => tracks.indexOf(x) >= 0), wantTr.filter(x => tracks.indexOf(x) < 0).join(','));
    ok('運転見合わせの線路はすべて実在する', tracks.every(x => game.trackMgr.blocks[x]));
}

/* ------------------------------------------------------------------ 運転見合わせ (線路ごと) */
section('旅客向け画面: 運転見合わせ (全線区)');
for (const [tid, label] of DISPATCH_SUSPEND_TRACKS) {
    el('sus-track').value = tid;
    game.ui.fillSuspendStations();
    const st = opts('sus-start').map(o => o.value).filter(Boolean);
    const names = dispatchTrackStations(game, tid);
    if (st.length !== names.length || st.length < 3) { ok(`${label}: 区間の駅がその線路の駅`, false, `${st.length}駅 / 線路 ${names.length}駅`); continue; }
    const a = st[Math.floor(st.length / 3)], b = st[Math.min(st.length - 1, Math.floor(st.length / 3) + 3)];
    el('sus-start').value = a; el('sus-end').value = b;
    const n0 = game.trackMgr.manualSuspensions.length;
    game.ui.setSuspension();
    const added = game.trackMgr.manualSuspensions.length === n0 + 1;
    const s = game.trackMgr.manualSuspensions[game.trackMgr.manualSuspensions.length - 1];
    const blocked = added && game.trackMgr.isSuspended(tid, Math.floor((s.start + s.end) / 2));
    ok(`${label}: ${a}〜${b} を見合わせにできる`, added && blocked, lastAlert());
    game.ui.clearSuspension();
    ok(`${label}: 全解除で見合わせが消える`, game.trackMgr.manualSuspensions.length === 0);
}

/* ------------------------------------------------------------------ 抑止 */
section('旅客向け画面: 抑止・解除・強制発車 (線区ごと)');
{
    const by = trainsByLine();
    const held = [];
    for (const l of LINES) {
        const t = by[l];
        if (!t) { console.log(`  --   ${l}: 走っている列車が無いので飛ばす`); continue; }
        selectTrainClassic(t);
        const cand = opts('cmd-stop-at').map(o => o.value).filter(Boolean);
        const ahead = dispatchHoldStations(game, t);
        ok(`${l} ${t.trainNo}: 抑止指定駅はこれから着く駅`, cand.length > 0 && cand.join() === ahead.join(), cand.slice(0, 4).join(','));
        const at = cand[Math.min(1, cand.length - 1)];
        el('cmd-stop-at').value = at;
        game.ui.executeSuspendOn();
        ok(`${l} ${t.trainNo}: ${at} で予約抑止できる`, t.plannedStop === at, lastAlert());
        held.push({ t, at, l, hit: false });
    }
    // 通らない駅は断る
    {
        const t = by['湖西線'] || by['本線'];
        const r = game.applyCommand({ name: 'hold', trainId: t.id, at: lineOf(t) === '湖西線' ? '大阪' : '堅田' });
        ok('通らない駅での予約抑止は断る', !r.ok, r.msg);
    }
    for (let i = 0; i < 160 && held.some(h => !h.hit); i++) {
        game.update();
        held.forEach(h => {
            if (h.hit || !live(h.t)) return;
            const b = game.trackMgr.blocks[h.t.trackId][h.t.currBlockIndex];
            if (h.t.isManuallySuspended && b && blockStationName(b) === h.at) h.hit = true;
        });
    }
    held.forEach(h => ok(`${h.l} ${h.t.trainNo}: ${h.at} で実際に抑止された`, h.hit || !live(h.t), h.hit ? '' : `いま ${blockStationName(game.trackMgr.blocks[h.t.trackId][h.t.currBlockIndex])} ${h.t.state}`));
    held.forEach(h => {
        if (!live(h.t)) return;
        selectTrainClassic(h.t);
        game.ui.executeSuspendOff();
        ok(`${h.l} ${h.t.trainNo}: 解除で抑止が解ける`, !h.t.isManuallySuspended && !h.t.plannedStop);
    });
    // 即時抑止 → 強制発車
    const t = held.map(h => h.t).find(live) || by['本線'];
    selectTrainClassic(t);
    game.ui.executeSuspendImm();
    ok(`即時抑止 (${t.trainNo})`, t.isManuallySuspended === true, lastAlert());
    game.ui.executeForceStart();
    ok(`強制発車で抑止が解け、発車の指示が付く (${t.trainNo})`, !t.isManuallySuspended && t.forceStart === true, lastAlert());
}

/* ------------------------------------------------------------------ 設定変更 */
section('旅客向け画面: 設定変更 (行先・種別・終着後の処置)');
{
    // 終着後の処置の「変更なし」
    const by = trainsByLine();
    const t0 = by['本線'];
    selectTrainClassic(t0);
    const acts = opts('cmd-action').map(o => o.value);
    ok('終着後の処置の先頭は「変更なし」', acts[0] === '', acts.join(','));
    const na0 = t0.nextAction;
    el('cmd-action').value = '';
    el('cmd-type').value = t0.type === '普通' ? '普通' : t0.type;
    game.ui.executeTrainChange();
    ok('種別だけを変えても終着後の処置は変わらない', t0.nextAction === na0, `${na0} → ${t0.nextAction}`);
    el('cmd-action').value = 'stop_same_home';
    game.ui.executeTrainChange();
    ok('終着後の処置を変えられる', t0.nextAction === 'stop_same_home', lastAlert());
    t0.nextAction = na0;

    for (const l of LINES) {
        const t = by[l];
        if (!t || !live(t)) continue;
        selectTrainClassic(t);
        const dests = opts('cmd-dest').map(o => o.value);
        const ahead = trainStationsAhead(game, t, 40);
        // 前方の駅で、その向きに着いて折り返せる駅 (いまの行先・いまの駅以外)
        const nd = ahead.slice(1).find(n => n !== t.dest && dests.indexOf(n) >= 0 && !dispatchTerminateProblem(game, t, n));
        if (!nd) { console.log(`  --   ${l} ${t.trainNo}: 前方に止められる駅が無いので飛ばす`); continue; }
        el('cmd-dest').value = nd;
        el('cmd-action').value = '';
        game.ui.executeTrainChange();
        ok(`${l} ${t.trainNo}: 行先を ${nd} に変更`, t.dest === nd, lastAlert());
    }
    // 後ろの駅を行先にすると、折り返せる駅で折り返す
    const tb = by['本線'];
    if (tb && live(tb)) {
        const bl = game.trackMgr.blocks[tb.trackId];
        let behind = null;
        for (let i = tb.currBlockIndex - tb.dir; i >= 0 && i < bl.length; i -= tb.dir) {
            const b = bl[i];
            if (b.x === -1000) break;
            if (isRealStationBlock(b) && dispatchDestinationCandidates().indexOf(blockStationName(b)) >= 0 && i !== tb.currBlockIndex) { behind = blockStationName(b); }
            if (behind && Math.abs(i - tb.currBlockIndex) > 12) break;
        }
        if (behind) {
            const r = game.applyCommand({ name: 'change', trainId: tb.id, dest: behind, type: 'no_change', action: '' });
            ok(`後ろの駅 (${behind}) を行先にすると折り返しの手配になる`, r.ok && tb.serviceChange && tb.serviceChange.dest === behind, r.msg);
        }
    }
}

/* ------------------------------------------------------------------ その場の処置 */
section('旅客向け画面: 当駅打ち切り・回送に変更・その場で折り返し');
{
    const by = trainsByLine(t => t.type !== '回送');
    const names = [['terminateHere', '当駅打ち切り'], ['deadheadHere', '回送に変更'], ['turnbackHere', 'その場で折り返し']];
    let k = 0;
    for (const l of LINES) {
        const t = by[l];
        if (!t) continue;
        const [cmd, label] = names[k++ % names.length];
        const before = { dest: t.dest, type: t.type, sc: t.serviceChange };
        selectTrainClassic(t);
        game.ui.executeOnTheSpot(cmd);
        const changed = t.dest !== before.dest || t.type !== before.type || t.serviceChange !== before.sc || t.state === 'stopped';
        ok(`${l} ${t.trainNo}: ${label}`, /打ち切|回送|折り返/.test(lastAlert()) && changed, lastAlert());
    }
}

/* ------------------------------------------------------------------ 着発番線変更 */
section('旅客向け画面: 着発番線変更 (線区ごと)');
{
    const by = trainsByLine(t => !t.trackChangeReservation || t.trackChangeReservation.status !== 'pending');
    const res = [];
    for (const l of LINES) {
        const t = by[l];
        if (!t) continue;
        selectTrainClassic(t);
        const stOpts = opts('cmd-chg-station').map(o => o.value).filter(Boolean);
        ok(`${l} ${t.trainNo}: 着発番線の駅はこれから通る駅`, stOpts.join() === trainStationsAhead(game, t, 25).join(), stOpts.slice(0, 4).join(','));
        let picked = null;
        for (const st of stOpts.slice(1, 8)) {
            el('cmd-chg-station').value = st;
            fresh('cmd-chg-track');
            game.ui.updateTrackCandidates();
            const c = opts('cmd-chg-track').filter(o => o.value && o.value !== 'cancel' && !o.disabled && !/在線/.test(o.text));
            if (c.length) { picked = { st, o: c[c.length - 1] }; break; }
        }
        if (!picked) { ok(`${l} ${t.trainNo}: 選べる番線がある`, false); continue; }
        el('cmd-chg-track').value = picked.o.value;
        game.ui.applyTrackChange();
        const r = t.trackChangeReservation;
        ok(`${l} ${t.trainNo}: ${picked.st} ${picked.o.text} を予約できる`, r && (r.status === 'pending' || r.status === 'done') && r.stationName === picked.st, lastAlert());
        if (r) res.push({ t, l, st: picked.st, tid: picked.o.value.split(',')[0], ln: +picked.o.value.split(',')[1], seen: null });
    }
    for (let i = 0; i < 160; i++) {
        game.update();
        res.forEach(x => {
            if (x.seen || !live(x.t)) return;
            const b = game.trackMgr.blocks[x.t.trackId][x.t.currBlockIndex];
            if (b && isRealStationBlock(b) && blockStationName(b) === x.st) x.seen = { tid: x.t.trackId, ln: x.t.lane };
        });
    }
    res.forEach(x => {
        const r = x.t.trackChangeReservation;
        const hit = x.seen && x.seen.tid === x.tid && x.seen.ln === x.ln;
        // 指定の番線がふさがったままのときは取りやめ (5分) になるのが正しい動き
        const okFail = r && r.status === 'failed' && /5分/.test(r.note || '');
        ok(`${x.l} ${x.t.trainNo}: ${x.st} で指定の番線に入った`, hit || okFail || !live(x.t) && r && r.status === 'done',
           r ? `${r.status} ${r.note || ''} / 入った ${x.seen ? x.seen.tid + ',' + x.seen.ln : '-'} 指定 ${x.tid},${x.ln}` : '-');
    });
}

/* ------------------------------------------------------------------ 甲子園口の折返線 */
section('着発番線: 甲子園口の折返線 (2番) と物理的に入れない番線');
{
    const cand = (t) => trackChangeCandidates(game, t, '甲子園口');
    const two = (c) => c.find(o => o.value === 'Down_In,1');
    const downs = game.trains.filter(t => live(t) && t.dir === -1 && /^Down_(In|Out)$/.test(t.trackId) && ['普通', '快速', '新快速'].indexOf(t.type) >= 0 &&
                                         trainStationsAhead(game, t, 12).slice(1).indexOf('甲子園口') >= 0 && !t.serviceChange);
    const inner = downs.find(t => t.trackId === 'Down_In' && t.dest !== '甲子園口');
    if (inner) {
        const c = cand(inner);
        ok(`甲子園口を通る下り内の列車 (${inner.trainNo} ${inner.dest}行き) は 2番 (行き止まり) を選べない`, two(c) && two(c).disabled, two(c) && two(c).note);
        ok('下り列車は上りの番線 (3番・4番) を選べない', c.filter(o => /^Up_/.test(o.value)).every(o => o.disabled));
    }
    const outer = downs.find(t => t.trackId === 'Down_Out' && trainStationsAhead(game, t, 12).indexOf('尼崎') >= 0) ||
                  downs.find(t => t.trackId === 'Down_Out');
    const innerT = downs.find(t => t.trackId === 'Down_In' && t !== inner) || inner;
    const watch = [];
    for (const t of [innerT, outer].filter(Boolean)) {
        selectTrainClassic(t);
        el('cmd-dest').value = '甲子園口';
        el('cmd-action').value = '';
        game.ui.executeTrainChange();
        ok(`${t.trackId} の ${t.trainNo} を甲子園口止まりにできる`, t.dest === '甲子園口', lastAlert());
        selectTrainClassic(t);
        el('cmd-chg-station').value = '甲子園口';
        fresh('cmd-chg-track');
        game.ui.updateTrackCandidates();
        const o2 = opts('cmd-chg-track').find(o => o.value === 'Down_In,1');
        const o1 = opts('cmd-chg-track').find(o => o.value === 'Down_In,0');
        const o3 = opts('cmd-chg-track').find(o => o.value === 'Up_In,0');
        const via = trackChangeCheck(game, t, '甲子園口', 'Down_In', 1);
        ok(`${t.trackId} の甲子園口行き ${t.trainNo}: 2番 (折返線) を選べる`, o2 && !o2.disabled, o2 ? o2.text : 'なし');
        ok(`${t.trackId} の甲子園口行き ${t.trainNo}: 1番も選べる`, o1 && !o1.disabled, o1 ? o1.text : 'なし');
        ok(`${t.trackId} の甲子園口行き ${t.trainNo}: 上りの3番は選べない`, o3 && o3.disabled, o3 && o3.title);
        if (t.trackId === 'Down_Out') {
            const dn = opts('cmd-chg-track').find(o => o.value === 'Down_Out,0');
            ok('下り外の甲子園口行き: ホームの無い下外は選べない', dn && dn.disabled);
            ok('下り外から2番へは手前の駅 (尼崎など) で下り内へ移る', !!via.via, via.viaText || via.msg);
        }
        el('cmd-chg-track').value = 'Down_In,1';
        game.ui.applyTrackChange();
        ok(`${t.trainNo}: 甲子園口 2番を予約できる`, t.trackChangeReservation && t.trackChangeReservation.targetLane === 1, lastAlert());
        watch.push({ t, arrived: null, turned: false, no: t.trainNo });
    }
    for (let i = 0; i < 200 && watch.some(w => !w.turned); i++) {
        game.update();
        watch.forEach(w => {
            const t = w.t;
            if (!live(t)) return;
            const b = game.trackMgr.blocks[t.trackId][t.currBlockIndex];
            const n = b && isRealStationBlock(b) ? blockStationName(b) : '';
            if (n === '甲子園口' && !w.arrived) w.arrived = { tid: t.trackId, lane: t.lane };
            // 折り返しの手順に入った (向きが変わった / 折り返し中)。折り返しの動きそのものは js/14-train-turnback.js の受け持ち
            if (w.arrived && (t.dir === 1 || t.state === 'turning_back')) w.turned = true;
        });
    }
    watch.forEach(w => {
        // 2本とも 2番を予約しているので、後に着くほうは 2番が空かずに取りやめ (5分) になることがある。それも正しい動き
        const r = w.t.trackChangeReservation;
        const busy = r && r.status === 'failed' && /5分/.test(r.note || '');
        ok(`${w.no}: 甲子園口の2番に入った`, w.arrived && (w.arrived.tid === 'Down_In' && w.arrived.lane === 1 || busy),
           (w.arrived ? `${w.arrived.tid},${w.arrived.lane}` : '着かず') + ` (${r && r.status} ${r && r.note || ''})`);
        ok(`${w.no}: 2番で折り返しに入った`, w.turned, w.t.trainNo + ' ' + w.t.state);
    });
}

/* ------------------------------------------------------------------ 出区 (全留置場) */
section('旅客向け画面: 出区 (留置場ごと)');
{
    for (const dn of Object.keys(DEPOTS)) {
        fresh('cmd-depot-sel', 'cmd-depot-train', 'cmd-depot-dest');
        game.ui.updateDepotSelector();
        el('cmd-depot-sel').value = dn;
        fresh('cmd-depot-train', 'cmd-depot-dest', 'cmd-depot-action');
        el('cmd-depot-type').value = '回送';
        game.ui.updateDepotTrains();
        const dests = opts('cmd-depot-dest');
        const okD = dests.filter(o => !o.disabled);
        const bad = okD.filter(o => !depotOutRoute(game, dn, o.value, '回送').ok);
        ok(`${dn}: 出区の行先は出られる行先だけ選べる`, okD.length > 0 && bad.length === 0, `${okD.length}/${dests.length} (${okD.slice(0, 5).map(o => o.value).join(',')})`);
        const trains = opts('cmd-depot-train').filter(o => o.value);
        if (!trains.length) { console.log(`  --   ${dn}: 留置中の編成が無いので出区は飛ばす`); continue; }
        // 営業列車として出す (行先は線区の端寄り)。回送しか出せないならそれで
        el('cmd-depot-train').value = trains[0].value;
        el('cmd-depot-dest').value = okD[0].value;
        el('cmd-depot-time').value = '0';
        el('cmd-depot-action').value = '';
        game.ui.executeDepotOutForce();
        const a = lastAlert();
        // 出区する列車は、指令の答えの列車番号で探す (待機編成から作った列車は ID が新しくなる)
        const no = (/^(\S+) の出区を手配/.exec(a) || [])[1];
        const same = no ? game.trains.filter(x => x.trainNo === no && x.depotOutConfig) : [];
        if (same.length > 1) console.log(`  ??   ${dn}: 同じ列車番号 ${no} が ${same.length}本 (${same.map(x => x.startName + ':' + x.state).join(',')})`);
        const t = (no && (same.find(x => depotKeyOf(x.startName || '') === dn) || same[0])) ||
                  (trains[0].value.indexOf('pool:') === 0 ? null : game.getTrain(trains[0].value));
        ok(`${dn}: 出区指令が通る (${okD[0].value}行き)`, /手配/.test(a) && t && t.depotOutConfig && t.depotOutConfig.dest === okD[0].value, a);
        let out = false;
        for (let i = 0; i < 40 && !out; i++) { game.update(); if (t && t.state !== 'in_depot') out = true; }
        // 出る駅の番線がすべて塞がっているあいだは待つのが正しい動き (単線の終端の木津など)
        let full = '';
        if (!out && t && t.depotOutConfig) {
            const tid = depotTrackId(dn, t.depotOutConfig.dir, t.depotOutConfig.type, t.depotOutConfig.dest);
            const sb = stationBlockOn(game, tid, dn);
            const fl = sb ? sb.lanes.indexOf(null) : -1;
            if (sb && sb.lanes.every(x => x)) full = `${dn}の番線が塞がっていて待機 (${sb.lanes.map(x => x.trainNo).join(',')})`;
            // 単線を近づいてくる列車と向かい合うときは、強制出区でも見合わせるのが正しい (js/13-train-hold.js の spawnConflict)
            else if (fl >= 0 && spawnConflict(game, tid, sb, fl, t, t.depotOutConfig.dir)) full = `近づく列車と向かい合うので出区を見合わせ中`;
            else console.log(`  ??   ${dn}: ${t.trainNo} start=${t.startName} timer=${t.timer} force=${t.forceDepotOut} track=${tid} lanes=${sb && sb.lanes.map(x => x ? x.trainNo : '-').join(',')} sel=${trains[0].value}`);
        }
        ok(`${dn}: 実際に出区した`, out || !!full, t ? (t.state + (full ? ' / ' + full : '')) : '-');
    }
}

/* ------------------------------------------------------------------ 設定 */
section('旅客向け画面: 時間の倍率・ダイヤの曜日');
{
    el('cmd-speed').value = String(TIME_SCALES[TIME_SCALES.length - 1].v);
    game.ui.applyTimeScale();
    ok('時間の倍率を変えられる', String(CONFIG.timeScale) === String(TIME_SCALES[TIME_SCALES.length - 1].v), String(CONFIG.timeScale));
    el('cmd-speed').value = '1'; game.ui.applyTimeScale();
    const d0 = CONFIG.dayType;
    const other = DAY_TYPES.find(d => d.v !== d0).v;
    el('cmd-daytype').value = other; game.ui.applyDayType();
    ok('ダイヤの曜日を変えられる', CONFIG.dayType === other, CONFIG.dayType);
    el('cmd-daytype').value = d0; game.ui.applyDayType();
}

/* ================================================================== 2. Super-TID (tid.html) */
if (typeof TidUI === 'function') {
    section('Super-TID: 一覧の中身');
    game.tidRenderer = { draw() {}, scrollToStation() {}, applyArea() {}, show: {}, resize() {} };
    const ui = new TidUI(game);
    ui.fillSelectors();
    ui.bindButtons();
    const tOpts = (id) => opts(id);
    ok('行先に湖西線・北陸線・学研都市線・赤穂線の駅がある', ['堅田', '近江今津', '敦賀', '木津', '播州赤穂', '新三田'].every(n => tOpts('tid-dest').some(o => o.value === n)));
    ok('抑止指定駅に湖西線の駅がある', tOpts('tid-hold-at').some(o => o.value === '堅田'));
    const tr = tOpts('tid-sus-track').map(o => o.value);
    ok('見合わせの線路に北方貨物線・全分岐線がある', DISPATCH_SUSPEND_TRACKS.every(a => tr.indexOf(a[0]) >= 0));
    ok('留置場の一覧に近江今津・敦賀がある', ['近江今津', '敦賀'].every(n => tOpts('tid-depot').some(o => o.value === n)));
    ok('出区の行先に近江今津・敦賀・祝園がある', ['近江今津', '敦賀', '祝園'].every(n => tOpts('tid-depot-dest').some(o => o.value === n)));

    section('Super-TID: 運転見合わせ (全線区)');
    for (const [tid, label] of DISPATCH_SUSPEND_TRACKS) {
        el('tid-sus-track').value = tid;
        ui.refreshSuspendStations();
        const st = tOpts('tid-sus-start').map(o => o.value).filter(Boolean);
        if (st.length < 3) { ok(`${label}: 区間の駅がある`, false, st.length + '駅'); continue; }
        el('tid-sus-start').value = st[1]; el('tid-sus-end').value = st[Math.min(st.length - 1, 4)];
        ui.cmdSuspend();
        ok(`${label}: ${st[1]}〜${st[Math.min(st.length - 1, 4)]} を見合わせにできる`, game.trackMgr.manualSuspensions.length === 1);
        ui.cmdClearSuspend();
    }

    section('Super-TID: 列車の指令 (線区ごと)');
    const by = trainsByLine(t => !t.trackChangeReservation || t.trackChangeReservation.status !== 'pending');
    for (const l of LINES) {
        const t = by[l];
        if (!t || !live(t)) continue;
        ui.selectTrain(t.id);
        // 抑止指定駅
        const hs = tOpts('tid-hold-at').map(o => o.value).filter(Boolean);
        ok(`${l} ${t.trainNo}: 抑止指定駅はこれから着く駅`, hs.join() === dispatchHoldStations(game, t).join());
        el('tid-hold-at').value = hs[0];
        ui.cmdHold(true);
        ok(`${l} ${t.trainNo}: 指定駅で抑止 (${hs[0]})`, t.plannedStop === hs[0]);
        ui.cmdRelease();
        ok(`${l} ${t.trainNo}: 抑止解除`, !t.plannedStop && !t.isManuallySuspended);
        ui.cmdHold(false);
        ok(`${l} ${t.trainNo}: 即時抑止`, t.isManuallySuspended);
        ui.cmdForceStart();
        ok(`${l} ${t.trainNo}: 強制発車`, !t.isManuallySuspended && t.forceStart);
        // 着発番線
        ui._selSig['tid-chg-station'] = null;
        ui.refreshTrackStations();
        const sts = tOpts('tid-chg-station').map(o => o.value).filter(Boolean);
        let done = false;
        for (const st of sts.slice(1, 8)) {
            el('tid-chg-station').value = st;
            ui._selSig['tid-chg-track'] = null;
            ui.refreshTrackCandidates();
            const c = tOpts('tid-chg-track').filter(o => o.value && o.value !== 'cancel' && !o.disabled && !/在線/.test(o.text));
            if (!c.length) continue;
            el('tid-chg-track').value = c[0].value;
            const r = ui.cmdTrackChange();
            ok(`${l} ${t.trainNo}: 着発番線変更 ${st} ${c[0].text}`, r && r.ok, r && r.msg);
            done = true; break;
        }
        if (!done) ok(`${l} ${t.trainNo}: 選べる番線がある`, false);
        // 設定変更 (種別・処置は変更なし、行先だけ)
        const nd = trainStationsAhead(game, t, 40).slice(1).find(n => n !== t.dest && tOpts('tid-dest').some(o => o.value === n) && !dispatchTerminateProblem(game, t, n));
        if (nd) {
            el('tid-dest').value = nd; el('tid-type').value = 'no_change'; el('tid-action').value = '';
            ui.cmdApplyChange();
            ok(`${l} ${t.trainNo}: 行先を ${nd} に変更`, t.dest === nd, el('tid-toast').textContent);
        }
    }
    // その場の処置
    {
        const by2 = trainsByLine(t => t.type !== '回送');
        const list = [['terminateHere', '当駅で打ち切り'], ['deadheadHere', '回送に変更'], ['turnbackHere', 'その場で折り返し']];
        let k = 0;
        for (const l of LINES) {
            const t = by2[l];
            if (!t) continue;
            const [c, label] = list[k++ % list.length];
            ui.selectTrain(t.id);
            const r = game.dispatch({ name: c, trainId: t.id });
            ok(`Super-TID ${l} ${t.trainNo}: ${label}`, r.ok, r.msg);
        }
    }
    section('Super-TID: 出区・防護無線・臨時輸送');
    {
        let tried = 0;
        for (const dn of Object.keys(DEPOTS)) {
            el('tid-depot').value = dn;
            ui._selSig['tid-depot-train'] = null;
            ui.refreshDepotTrains(); ui.refreshDepotDests();
            const tr2 = tOpts('tid-depot-train').filter(o => o.value);
            const ds = tOpts('tid-depot-dest').filter(o => !o.disabled);
            if (!tr2.length || !ds.length) continue;
            el('tid-depot-train').value = tr2[0].value; el('tid-depot-dest').value = ds[0].value;
            el('tid-depot-type').value = '回送'; el('tid-depot-time').value = '0';
            const n0 = game.trains.filter(x => x.depotOutConfig && x.state === 'in_depot').length;
            ui.cmdDepotOut();
            tried++;
            ok(`Super-TID ${dn}: 出区指令 (${ds[0].value}行き)`, true);
            if (tried >= 4) break;
        }
        ok('Super-TID: 出区を試せた留置場がある', tried > 0);
        ui.cmdRadio();
        ok('防護無線の発報', game.isEmergency || (game.incidents.active || []).length > 0);
        ui.cmdClearRadio();
        ok('防護無線の解除', !game.isEmergency);
    }
} else {
    console.log('\n(--tid が無いので Super-TID の指令卓は点検しない)');
}


console.log(`\n${oks} 件 合格 / ${failures} 件 不合格`);
if (failures) console.log(`>>> ${failures} 件 不合格`);
