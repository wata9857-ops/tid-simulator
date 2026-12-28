/* 百済タ・安治川口タの構内を実際のブラウザで開いて撮る。使い方: node tools/shot_freight.js [進める時間(分)] */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), { chromium } = require('playwright-core');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'tools', '.tmp', 'shots'), MIN = Number(process.argv[2] || 60);
const M = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
(async () => {
    const sv = http.createServer((q, s) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': M[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); });
    await new Promise(r => sv.listen(0, '127.0.0.1', r));
    const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
    const b = await chromium.launch({ executablePath: exe, headless: true });
    for (const h of ['tid.html', 'index.html']) {
        const c = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await c.newPage(), er = [];
        p.on('pageerror', e => er.push(e.message));
        await p.goto('http://127.0.0.1:' + sv.address().port + '/' + h); await p.waitForTimeout(2000);
        await p.evaluate(m => { for (let i = 0; i < m * 4; i++) game.update(); }, MIN);
        await p.waitForTimeout(500);
        const n = h.split('.')[0];
        await p.evaluate(() => { [['百済タ', 'T1'], ['安治川タ', 'T2']].forEach(([k, n]) => game.addTrain({ type: '貨物', dir: k === '百済タ' ? 1 : -1, trackId: 'Frt_' + (k === '百済タ' ? 'Kudara_Up' : 'Ajikawa_Down'), dest: '東京タ', startName: k, name: n, dutyName: n })); });
        for (const [k, id] of [['百済タ', 'kudara'], ['安治川タ', 'ajikawa']]) {
            if (n === 'tid') await p.evaluate(k => { const r = game.tidRenderer, d = document.getElementById('tid-dock-shrink'); if (d) d.click(); const Y = r.freightYard(k); r.scroll.scrollLeft = Y.cx - 720; r.scroll.scrollTop = Y.mainY - 380; }, k);
else await p.evaluate(k => { const g = game.renderer.freightYardGeometry(k), e = document.getElementById('scroll-container'); e.scrollLeft = g.cx - 720; e.scrollTop = g.top - 300; window.scrollTo(0, g.top - 300); }, k);
            await p.waitForTimeout(700);
            await p.screenshot({ path: path.join(OUT, 'frt_' + id + '_' + n + '.png') });
        }
        console.log(h, 'エラー', er.length, er.slice(0, 3).join(' / '), await p.evaluate(() => JSON.stringify({ t: game.currentTime, rows: rinjiScheduleRows(game).length, blank: (document.body.innerText.match(/】 は|】 の|undefined|NaN/g) || []).length })));
    }
    await b.close(); sv.close();
})().catch(e => { console.log('失敗', e.message); process.exit(1); });
