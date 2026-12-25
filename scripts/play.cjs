// node scripts/play.cjs <outDir> <query|js|time,time> ...  Fast-forwards with the bot, runs js, screenshots. One browser, pages in parallel.
const { chromium } = require('playwright');
(async () => { const [, , out, ...jobs] = process.argv; const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const one = async (j, i) => { const [q, js, ts] = j.split('|'); const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    p.on('console', m => m.type() === 'error' && console.log(i, 'ERR', m.text())); p.on('pageerror', e => console.log(i, 'PAGEERR', e.stack));
    await p.goto('http://127.0.0.1:5173/?' + q); await p.waitForFunction(() => window.G, null, { timeout: 12000 }); let k = 0;
    for (const t of (ts || '0').split(',')) { if (+t) await p.evaluate(t => G.ff(t), +t); if (js) await p.evaluate(js); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/s${i}-${k++}.png` }); } await p.close(); };
  const list = jobs.map((j, i) => [j, i]); await Promise.all([0, 1, 2].map(async () => { let n; while ((n = list.shift())) await one(...n); })); await b.close(); })();
