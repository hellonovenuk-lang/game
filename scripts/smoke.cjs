// Production smoke test: node scripts/smoke.cjs <url> [outDir]. Boot, launch, real touch steering, pause, save, offline relaunch.
const { chromium } = require('playwright'); const url = process.argv[2], out = process.argv[3];
(async () => { const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), errs = [];
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const ok = (n, v) => { console.log(v ? 'PASS' : 'FAIL', n); if (!v) process.exitCode = 1; };
  await p.goto(url); await p.waitForSelector('#boot.off', { state: 'attached', timeout: 12000 }); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(600);
  const m = await p.evaluate(async () => (await fetch('/manifest.webmanifest')).json()); ok('manifest standalone + icons', m.display === 'standalone' && m.icons.length === 3);
  for (const i of m.icons) ok('icon ' + i.src, await p.evaluate(async s => (await fetch(s)).headers.get('content-type') === 'image/png', i.src));
  const seen = t => p.waitForSelector(t, { state: 'visible', timeout: 5000 }).then(() => true, () => false);
  const cdp = await c.newCDPSession(p), touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y: 500 }] });
  await touch('touchStart', 195); await touch('touchMove', 240); await p.waitForTimeout(500); ok('one tap launches', await seen('.route')); ok('stick follows the thumb', await p.evaluate(() => /translate\((4[0-9]|5[0-9]|6[0-9])/.test(document.querySelector('#stick i').style.transform)));
  if (out) await p.screenshot({ path: out + '/touch.png' }); await touch('touchEnd');
  await p.tap('[data-a=pause]'); ok('pause sheet', await seen('text=Keep flying')); await p.tap('[data-a=quit]'); await p.waitForTimeout(300); ok('back home', await seen('text=Tap to launch'));
  await p.evaluate(() => { const k = 'airmail.save'; localStorage.setItem(k, JSON.stringify({ v: 1, cash: 500, route: 4, up: { wings: 2 } })); });
  await c.setOffline(true); await p.reload(); await p.waitForSelector('#boot.off', { state: 'attached', timeout: 12000 }); await p.waitForTimeout(400);
  ok('relaunches offline with save', (await p.textContent('.where')).includes('Route 4')); await p.tap('[data-a="up:engine"]'); await p.waitForTimeout(200);
  ok('upgrade persists', await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('airmail.save')); return s.up.engine === 1 && s.cash === 475; })); ok('no errors: ' + errs.filter(e => !/ERR_INTERNET/.test(e)).join('; '), !errs.filter(e => !/ERR_INTERNET/.test(e)).length);
  await b.close(); })();
