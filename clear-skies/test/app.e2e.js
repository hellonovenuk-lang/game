// Drives the whole page in a browser with fake-claude.js standing in for Claude.
// Run with: node clear-skies/test/app.e2e.js [folder for screenshots]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const dir = path.join(__dirname, '..'), shots = process.argv[2];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((q, r) => { const f = path.join(dir, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(b); }); });
const fake = fs.readFileSync(path.join(__dirname, 'fake-claude.js'), 'utf8');
const P = 'data/users/u1/lists/';

(async () => {
  await new Promise(r => server.listen(0, r));
  const url = `http://localhost:${server.address().port}/`, browser = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost' } } : {});
  const errors = [];
  async function open({ width = 1280, height = 900, seed = {}, without = [], at, scheme = 'light', hash = '' } = {}) {
    const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, timezoneId: 'Europe/London', locale: 'en-GB', ignoreHTTPSErrors: true });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) errors.push(m.text()); });
    if (at) await page.clock.install({ time: new Date(at) });
    await page.addInitScript(`window.__seed=${JSON.stringify(seed)};window.__without=${JSON.stringify(without)};`);
    await page.addInitScript(fake);
    await page.goto(url + hash); if (at) await page.clock.runFor(1500); else await page.waitForTimeout(700);
    return page;
  }
  const shot = async (page, name, full) => { if (shots) await page.screenshot({ path: path.join(shots, name + '.png'), fullPage: !!full }); };
  const docs = page => page.evaluate(() => [...window.__docs]);
  const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };

  const page = await open();
  await step('a new person starts with three set-up clouds', async () => {
    assert.equal(await page.locator('.cloud').count(), 3);
    assert.equal(await page.textContent('#head'), 'Three clouds to clear');
    await shot(page, '01-first-open');
  });
  await step('typing a task adds a line and a cloud, and a later one is filed', async () => {
    await page.fill('#addin', 'Ring the plumber at 3pm'); assert.equal(await page.textContent('#hint'), 'Today, 3pm');
    await page.press('#addin', 'Enter');
    await page.fill('#addin', 'Pay rent every month on 1 March'); await page.press('#addin', 'Enter');
    await page.fill('#addin', 'Learn the ukulele someday'); await page.press('#addin', 'Enter');
    await page.waitForTimeout(200);
    assert.equal(await page.locator('.cloud:not(.gone)').count(), 4);
    assert.match(await page.textContent('#list'), /Coming up.*Pay rent.*Whenever.*Learn the ukulele/s);
  });
  await step('ticking it off clears the cloud, and undo brings it back', async () => {
    await page.click('.tick[aria-label="Done: Ring the plumber"]'); await page.waitForTimeout(200);
    assert.equal(await page.locator('.cloud:not(.gone)').count(), 3);
    assert.match(await page.textContent('#list'), /Done today.*Ring the plumber/s);
    await page.click('#toast button:has-text("Undo")'); await page.waitForTimeout(200);
    assert.equal(await page.locator('.cloud:not(.gone)').count(), 4);
  });
  await step('a cloud opens its task, and edits are saved', async () => {
    await page.click('.cloud:has-text("Ring the plumber")', { force: true });
    await page.fill('#ed-title', 'Ring the plumber about the tap'); await page.click('#editform button[type=submit]'); await page.waitForTimeout(150);
    assert.match(await page.textContent('#list'), /about the tap/);
  });
  await step('sorting the inbox groups it and suggests to-dos', async () => {
    await page.click('#side button:has-text("Sort my inbox")'); await page.waitForTimeout(500);
    assert.equal(await page.locator('.sugg .add').count(), 3);
    await page.locator('.sugg .add').first().click(); await page.waitForTimeout(150);
    assert.equal(await page.locator('.sugg .add').count(), 2);
    await page.click('nav [data-tab=inbox]'); await page.waitForTimeout(150);
    assert.match(await page.textContent('#mail'), /Needs you.*3.*Good to know.*1.*Can go.*4/s);
    await shot(page, '02-inbox');
  });
  await step('nothing in an email can run in the page', async () => {
    await page.click('#noise summary'); await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => window.hacked), undefined);
    assert.equal(await page.locator('#mail img, #mail script').count(), 0);
  });
  await step('archiving the rest asks first and can be undone', async () => {
    await page.click('button:has-text("Archive all 4")'); await page.click('button.big:has-text("Archive 4")'); await page.waitForTimeout(400);
    assert.equal((await page.evaluate(() => window.__calls.filter(c => c[0] === 'unlabel_thread').length)), 4);
    await page.click('#toast button:has-text("Undo")'); await page.waitForTimeout(400);
    assert.match(await page.textContent('#mail'), /Can go.*4/s);
  });
  await step('an email opens, gives up its to-dos and takes a draft reply', async () => {
    await page.click('#mail .what:has-text("check-up")'); await page.waitForTimeout(200);
    assert.match(await page.innerHTML('#rd'), /&lt;b&gt;bold/);
    await page.click('button:has-text("Pull out the to-dos")'); await page.waitForTimeout(350);
    await page.click('[data-act=addpulled] >> nth=0'); await page.waitForTimeout(150);
    await page.click('button:has-text("Draft a reply")'); await page.waitForTimeout(400);
    await page.fill('#reply', 'Yes please.'); await shot(page, '03-reader');
    await page.click('button:has-text("Save to Gmail drafts")'); await page.waitForTimeout(200);
    const d = await page.evaluate(() => window.__calls.find(c => c[0] === 'create_draft')[1]);
    assert.deepEqual([d.to, d.subject, d.body, d.replyToMessageId], [['reception@harbourdental.example'], 'Re: Please confirm your check-up', 'Yes please.', 'xm1']);
    await page.click('[data-act=closemail]');
    assert.ok((await docs(page)).some(([, x]) => x.title === 'Confirm the check-up' && x.time === '09:30'));
  });
  await step('money shows marked examples until a statement goes in', async () => {
    await page.click('nav [data-tab=money]'); await page.waitForTimeout(200);
    assert.match(await page.textContent('#m-strip'), /made up/);
    await shot(page, '04-money', true);
    const now = new Date(), rows = ['Date,Description,Amount'];
    for (let k = 0; k < 3; k++) for (const [d, n, a] of [[1, 'SALARY ACME', 2000], [2, 'NETFLIX.COM', -12.99], [3, 'TESCO <b>STORES</b>', -40 - k], [4, 'SHELL', -30]]) { const x = new Date(now.getFullYear(), now.getMonth() - k, d); if (x <= now) rows.push(`${String(d).padStart(2, '0')}/${String(x.getMonth() + 1).padStart(2, '0')}/${x.getFullYear()},${n},${a}`); }
    await page.setInputFiles('#file', { name: 'statement.csv', mimeType: 'text/csv', buffer: Buffer.from(rows.join('\n')) }); await page.waitForTimeout(300);
    assert.equal(await page.textContent('#m-strip'), '');
    assert.match(await page.textContent('#toast'), new RegExp(`Added ${rows.length - 1} payments`));
    assert.match(await page.textContent('#m-reg'), /NETFLIX/);
    assert.equal(await page.locator('#m-list b >> text=STORES').count(), 0);
  });
  await step('changing a category sticks to that shop', async () => {
    await page.locator('#m-list select').first().selectOption('Travel'); await page.waitForTimeout(200);
    assert.match(await page.textContent('#m-cats'), /Travel/);
  });
  await step('bills are found in email', async () => {
    await page.click('button:has-text("Look for bills")'); await page.waitForTimeout(500);
    assert.match(await page.textContent('#m-mail'), /Northgate Council.*£45.00/s);
  });
  await step('news arrives by topic, without unsafe links, and saves to the list', async () => {
    await page.click('nav [data-tab=news]'); await page.click('.chip:has-text("Science")'); await page.waitForTimeout(400);
    await page.fill('#topicin', 'Everton'); await page.press('#topicin', 'Enter'); await page.waitForTimeout(400);
    assert.equal(await page.locator('.story').count(), 8); assert.equal(await page.locator('a[href^=javascript]').count(), 0);
    const c = await page.evaluate(() => window.__calls.filter(x => x[0] === 'json' && x[2]?.webSearch).map(x => x[1]).join());
    assert.ok(!/Priya|plumber|Harbour/.test(c), 'nothing private goes into a web search');
    await page.click('[data-act=savestory] >> nth=0'); await page.click('[data-act=hidestory] >> nth=1'); await page.waitForTimeout(150);
    assert.equal(await page.locator('.story').count(), 7);
    await shot(page, '05-news', true);
  });
  await step('the briefing is written, kept and read aloud', async () => {
    await page.click('nav [data-tab=today]'); await page.click('button:has-text("Brief me")'); await page.waitForTimeout(900);
    assert.match(await page.textContent('#brief'), /dentist needs an answer/);
    await page.click('button:has-text("Listen")'); await page.waitForTimeout(50);
    assert.ok(await page.evaluate(() => window.__calls.some(c => c[0] === 'speak')));
    await page.waitForTimeout(900); await shot(page, '06-today', true);
  });
  const saved = Object.fromEntries(await docs(page));
  await step('everything is private to the person', async () => { assert.ok(Object.keys(saved).every(k => k.startsWith(P))); });
  await step('it all comes back next time', async () => {
    const p2 = await open({ seed: saved }); assert.match(await p2.textContent('#list'), /about the tap/); assert.match(await p2.textContent('#brief'), /dentist/); await p2.close();
  });
  await step('it still works with no Claude, Gmail or storage', async () => {
    const p3 = await open({ without: ['db', 'mcp', 'sample', 'tts', 'user'] });
    assert.match(await p3.textContent('#notice'), /Nothing can be saved/); await p3.fill('#addin', 'Water plants'); await p3.press('#addin', 'Enter'); await p3.waitForTimeout(200);
    assert.match(await p3.textContent('#list'), /Water plants/); await p3.close();
  });

  const T = (id, title, due, o = {}) => [P + 'tasks/' + id, { title, due, time: null, repeat: null, src: 'me', ref: '', link: '', note: '', done: false, doneAt: null, at: 1, ...o }];
  const list = Object.fromEntries([T('a', 'Book boiler service', '2026-12-22'), T('b', 'Ring the dentist', '2026-12-25', { time: '15:00' }), T('c', 'Wrap presents for the twins', '2026-12-25'), T('d', 'Confirm Saturday’s dinner', '2026-12-25', { src: 'email', note: 'Priya Nair' }), T('e', 'Council tax payment, about £142.00', '2026-12-25', { src: 'money' }), T('f', 'Put the bins out', '2026-12-30', { repeat: 'weekly' }), T('g', 'Renew passport', null),
    [P + 'cfg/main', { skip: ['setup:mail', 'setup:bank'], budget: 1400 }], [P + 'cfg/news', { chosen: true, topics: ['UK news'], by: {} }]]);
  await step('no width scrolls sideways, at any time of day', async () => {
    const jobs = [];
    for (const [w, h, at, scheme] of [[1280, 860, '2026-12-25T12:00:00Z', 'light'], [1280, 860, '2026-12-25T08:15:00Z', 'light'], [1280, 860, '2026-12-25T15:45:00Z', 'light'], [1920, 1000, '2026-06-25T20:30:00Z', 'dark'], [1280, 860, '2026-12-25T20:30:00Z', 'dark'], [720, 900, '2026-12-25T20:30:00Z', 'light'], [390, 844, '2026-12-25T12:00:00Z', 'light'], [360, 740, '2026-12-25T20:30:00Z', 'dark']]) for (const hash of ['', '#inbox', '#money', '#news']) jobs.push([w, h, at, scheme, hash]);
    await Promise.all([0, 1, 2, 3].map(async () => {
      while (jobs.length) {
        const [w, h, at, scheme, hash] = jobs.shift(), p = await open({ width: w, height: h, seed: JSON.parse(JSON.stringify(list).replaceAll('2026-12-', at.slice(0, 8))), at, scheme, hash });
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w}px ${hash} scrolls sideways`);
        if (!hash) {
          await new Promise(r => setTimeout(r, 1100)); // real time, for the fade
          const c = await p.evaluate(() => [...document.querySelectorAll('.cloud')].map(x => { const r = x.getBoundingClientRect(), s = x.firstChild.getBoundingClientRect(), t = x.lastChild; return { b: [r.left + 20, r.top + 20, r.right - 20, r.bottom - 26], big: s.height > 60, fits: t.scrollHeight <= t.clientHeight + 1 }; }));
          assert.ok(c.length >= 4 && c.every(x => x.big), `clouds are drawn at ${w}px, ${at}: ${JSON.stringify(c)}`);
          assert.ok(!c.some(({ b: a }, i) => c.slice(i + 1).some(({ b }) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3])), `clouds overlap at ${w}px`);
        }
        await shot(p, `t-${w}-${at.slice(5, 7)}-${at.slice(11, 13)}-${hash.slice(1) || 'today'}`); await p.context().close();
      }
    }));
  });
  assert.deepEqual(errors, []);
  console.log('ok  no errors in the console');
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
