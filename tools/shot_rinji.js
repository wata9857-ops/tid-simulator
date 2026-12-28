/* 「臨時」の表・総合指令・列車情報を実際のブラウザで開いて撮る。使い方: node tools/shot_rinji.js [進める時間(分)] */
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
        if (n === 'tid') {
            await p.click('#tid-log-rinji'); await p.click('#tid-dock-grow'); await p.waitForTimeout(800);
            await p.screenshot({ path: path.join(OUT, 'rinji_tid.png') });
            await p.click('#tcc-open'); await p.waitForTimeout(800);
            await p.screenshot({ path: path.join(OUT, 'rinji_center.png') });
        } else {
            const t = await p.evaluate(() => { const e = [...document.querySelectorAll('button,option,a,span')].filter(x => /臨時/.test(x.textContent) && x.textContent.length < 20); return e.map(x => x.tagName + '#' + x.id + '.' + x.className + ':' + x.textContent + ':' + (x.getAttribute('onclick') || '')); });
            console.log(t.slice(0, 8).join('\n'));
            await p.screenshot({ path: path.join(OUT, 'rinji_index.png') });
        }
        console.log(h, 'エラー', er.length, er.slice(0, 3).join(' / '), await p.evaluate(() => JSON.stringify({ t: game.currentTime, rows: rinjiScheduleRows(game).length, blank: (document.body.innerText.match(/】 は|】 の|undefined|NaN/g) || []).length })));
    }
    await b.close(); sv.close();
})().catch(e => { console.log('失敗', e.message); process.exit(1); });
