// node scripts/shot.cjs <url> <out.png> <w> <h> [waitMs]
const { chromium } = require('playwright');
(async () => { const [, , url, out, w, h, ms] = process.argv; const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h } }); p.on('console', m => m.type() === 'error' && console.log('ERR', m.text())); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto(url); await p.waitForTimeout(+(ms || 2500)); await p.screenshot({ path: out }); await b.close(); })();
