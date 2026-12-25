// Run with: node --test clear-skies/test/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../logic.js');

// Friday 25 December 2026, 10:00 local time
const now = new Date(2026, 11, 25, 10, 0);
const today = '2026-12-25';

test('days are local, and arithmetic crosses months and years', () => {
  assert.equal(L.iso(new Date(2026, 11, 25, 23, 59)), '2026-12-25');
  assert.equal(L.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(L.dayDiff('2026-12-25', '2027-01-11'), 17);
  assert.equal(L.addMonths('2027-01-31', 1), '2027-02-28');
});

test('plain text becomes a task with no date', () => {
  assert.deepEqual(L.parseTask('Buy stamps', now), { title: 'Buy stamps', due: null, time: null, repeat: null });
});

test('dates and times are lifted out of the words', () => {
  const cases = [
    ['Ring the dentist tomorrow at 3pm', 'Ring the dentist', '2026-12-26', '15:00'],
    ['Pay council tax on 4 Jan', 'Pay council tax', '2027-01-04', null],
    ['Pay council tax 04/01/2027', 'Pay council tax', '2027-01-04', null],
    ['Return parcel by Tuesday', 'Return parcel', '2026-12-29', null],
    ['Bins out next friday', 'Bins out', '2027-01-01', null],
    ['Call mum today', 'Call mum', '2026-12-25', null],
    ['Renew passport in 3 weeks', 'Renew passport', '2027-01-15', null],
    ['Induction on 11 January at 8:45am', 'Induction', '2027-01-11', '08:45'],
    ['Lunch with Sam at noon tomorrow', 'Lunch with Sam', '2026-12-26', '12:00'],
    ['Train 18:20 on Monday', 'Train', '2026-12-28', '18:20'],
    ['Rent the 1st', 'Rent', '2027-01-01', null],
  ];
  for (const [text, title, due, time] of cases) {
    const t = L.parseTask(text, now);
    assert.deepEqual([t.title, t.due, t.time], [title, due, time], text);
  }
});

test('repeats are understood and land on their first date', () => {
  assert.deepEqual(L.parseTask('Put the bins out every Thursday', now),
    { title: 'Put the bins out', due: '2026-12-31', time: null, repeat: 'weekly' });
  assert.deepEqual(L.parseTask('Stretch every day', now),
    { title: 'Stretch', due: today, time: null, repeat: 'daily' });
  assert.equal(L.parseTask('Check savings monthly', now).repeat, 'monthly');
});

test('ordinary words that look like dates are left alone', () => {
  for (const s of ['Buy sun cream', 'I may need 2 more chairs', 'Sat nav update', 'Read chapter 4', 'Buy 12 eggs'])
    assert.deepEqual(L.parseTask(s, now), { title: s, due: null, time: null, repeat: null }, s);
});

test('a task that is only a date keeps its words', () => {
  assert.equal(L.parseTask('tomorrow', now).title, 'tomorrow');
});

test('impossible dates are not invented', () => {
  assert.equal(L.parseTask('Party 31 feb', now).due, null);
  assert.equal(L.parseTask('Ratio 45/88', now).due, null);
});

test('finishing a repeating task moves it past today', () => {
  assert.equal(L.nextRepeat('2026-12-10', 'weekly', today), '2026-12-31');
  assert.equal(L.nextRepeat('2026-12-25', 'daily', today), '2026-12-26');
  assert.equal(L.nextRepeat('2026-12-25', 'weekdays', today), '2026-12-28');
  assert.equal(L.nextRepeat('2026-10-31', 'monthly', today), '2026-12-31');
  assert.equal(L.nextRepeat(null, 'daily', today), '2026-12-26');
});

test('tasks are grouped by when they are due', () => {
  const g = L.groupTasks([
    { id: 'a', title: 'late', due: '2026-12-20' },
    { id: 'b', title: 'today', due: today, time: '15:00' },
    { id: 'b2', title: 'today first', due: today, time: '09:00' },
    { id: 'c', title: 'soon', due: '2026-12-28' },
    { id: 'd', title: 'whenever', due: null },
    { id: 'e', title: 'done', due: today, done: true, doneAt: now.getTime() },
    { id: 'f', title: 'done ages ago', done: true, doneAt: new Date(2026, 11, 1).getTime() },
  ], today);
  assert.deepEqual(g.late.map(t => t.id), ['a']);
  assert.deepEqual(g.today.map(t => t.id), ['b2', 'b']);
  assert.deepEqual(g.soon.map(t => t.id), ['c']);
  assert.deepEqual(g.someday.map(t => t.id), ['d']);
  assert.deepEqual(g.done.map(t => t.id), ['e']);
});

test('CSV reading copes with quotes, commas and line breaks in cells', () => {
  assert.deepEqual(L.parseCSV('a,"b, c","d ""e"""\r\n1,"two\nlines",3\n'),
    [['a', 'b, c', 'd "e"'], ['1', 'two\nlines', '3']]);
  assert.deepEqual(L.parseCSV('a;b\n1;2'), [['a', 'b'], ['1', '2']]);
});

test('Monzo style: one signed amount column and its own categories', () => {
  const r = L.readStatement([
    'Transaction ID,Date,Time,Type,Name,Emoji,Category,Amount,Currency,Money Out,Money In',
    'tx_1,03/12/2026,09:12:00,Card payment,Tesco,,Groceries,-24.10,GBP,-24.10,',
    'tx_2,01/12/2026,02:00:00,Faster payment,ACME LTD,,Income,2100.00,GBP,,2100.00'].join('\n'));
  assert.deepEqual(r.rows, [
    { d: '2026-12-03', n: 'Tesco', a: -24.1, c: 'Groceries' },
    { d: '2026-12-01', n: 'ACME LTD', a: 2100, c: 'Income' }]);
});

test('Barclays style: subcategory and memo', () => {
  const r = L.readStatement('Number,Date,Account,Amount,Subcategory,Memo\n ,24/12/2026,20-00-00 1234,-9.99,Card Purchase,NETFLIX.COM');
  assert.deepEqual(r.rows, [{ d: '2026-12-24', n: 'NETFLIX.COM', a: -9.99, c: 'Subscriptions' }]);
});

test('Nationwide style: preamble, paid out and paid in, pound signs', () => {
  const r = L.readStatement([
    '"Account Name:","FlexAccount ****12345"', '"Account Balance:","£1,204.10"', '',
    '"Date","Transaction type","Description","Paid out","Paid in","Balance"',
    '"02 Dec 2026","Direct debit","OCTOPUS ENERGY","£1,120.50","","£1,204.10"',
    '"01 Dec 2026","Bank credit","ACME LTD","","£2,100.00","£2,324.60"'].join('\n'));
  assert.deepEqual(r.rows.map(x => [x.d, x.a, x.c]), [['2026-12-02', -1120.5, 'Bills'], ['2026-12-01', 2100, 'Income']]);
});

test('Lloyds style: debit and credit columns', () => {
  const r = L.readStatement('Transaction Date,Transaction Type,Sort Code,Account Number,Transaction Description,Debit Amount,Credit Amount,Balance\n23/12/2026,DEB,30-00-00,1,PRET A MANGER,5.75,,100.00');
  assert.deepEqual(r.rows, [{ d: '2026-12-23', n: 'PRET A MANGER', a: -5.75, c: 'Eating out' }]);
});

test('HSBC style: no header at all', () => {
  const r = L.readStatement('24/12/2026,SAINSBURYS S/MKT,-31.20\n23/12/2026,SALARY ACME,"2,000.00"');
  assert.deepEqual(r.rows.map(x => [x.d, x.a]), [['2026-12-24', -31.2], ['2026-12-23', 2000]]);
});

test('Card statements where spending is positive are turned round', () => {
  const r = L.readStatement('Date,Description,Amount\n24/12/2026,TESCO,10.00\n23/12/2026,UBER TRIP,12.00\n22/12/2026,AMAZON,30.00\n20/12/2026,PAYMENT RECEIVED - THANK YOU,-52.00');
  assert.equal(r.flipped, true);
  assert.equal(r.rows[0].a, -10);
  assert.equal(r.rows[3].a, 52);
  assert.equal(r.rows[3].c, 'Transfers');
});

test('American dates are spotted when day first is impossible', () => {
  const r = L.readStatement('Date,Description,Amount\n12/24/2026,TESCO,-10.00\n12/03/2026,UBER,-4.00');
  assert.deepEqual(r.rows.map(x => x.d), ['2026-12-24', '2026-12-03']);
});

test('a file that is not a statement says so', () => {
  assert.throws(() => L.readStatement('hello\nworld'), /statement/i);
  assert.throws(() => L.readStatement(''), /empty/i);
});

test('importing an overlapping statement adds only what is new', () => {
  const a = [{ d: '2026-12-01', n: 'TFL', a: -2.8, c: 'Transport' }, { d: '2026-12-01', n: 'TFL', a: -2.8, c: 'Transport' }];
  const first = L.mergeRows({}, a);
  assert.equal(first.added, 2);
  const again = L.mergeRows(first.months, [...a, { d: '2027-01-02', n: 'TESCO', a: -5, c: 'Groceries' }]);
  assert.equal(again.added, 1);
  assert.equal(again.months['2026-12'].length, 2);
  assert.deepEqual(again.changed, ['2027-01']);
});

test('month figures leave out transfers and count refunds against spending', () => {
  const rows = [
    { d: '2026-12-01', n: 'ACME', a: 2000, c: 'Income' },
    { d: '2026-12-02', n: 'Tesco', a: -50, c: 'Groceries' },
    { d: '2026-12-10', n: 'Tesco refund', a: 10, c: 'Groceries' },
    { d: '2026-12-10', n: 'To savings', a: -500, c: 'Transfers' }];
  const m = L.monthStats(rows, '2026-12');
  assert.equal(m.in, 2000);
  assert.equal(m.out, 40);
  assert.deepEqual(m.cats, [{ c: 'Groceries', v: 40 }]);
  assert.equal(m.run.length, 31);
  assert.equal(m.run[1], 50);
  assert.equal(m.run[30], 40);
});

test('regular payments are found with their next date', () => {
  const rows = [
    ...['2026-10-14', '2026-11-14', '2026-12-14'].map(d => ({ d, n: 'NETFLIX.COM 4412', a: -12.99, c: 'Subscriptions' })),
    ...['2026-10-01', '2026-11-02', '2026-12-01'].map((d, i) => ({ d, n: 'OCTOPUS ENERGY', a: -(110 + i), c: 'Bills' })),
    ...['2026-12-01', '2026-12-04', '2026-12-05', '2026-12-19'].map((d, i) => ({ d, n: 'TESCO', a: -(10 + i * 22), c: 'Groceries' })),
    ...['2026-05-03', '2026-06-03', '2026-07-03'].map(d => ({ d, n: 'OLD GYM', a: -30, c: 'Health' }))];
  const r = L.regulars(rows, today);
  assert.deepEqual(r.map(x => [x.key, x.next, x.every]), [['octopus energy', '2027-01-01', 'month'], ['netflix.com', '2027-01-14', 'month']]);
  assert.equal(r[0].amount, 112);
});

test('a monthly shop that varies is not a bill, but a fixed fare is', () => {
  const three = (n, c, amounts) => ['2026-10-03', '2026-11-03', '2026-12-03'].map((d, i) => ({ d, n, a: -amounts[i], c }));
  const r = L.regulars([...three('TESCO', 'Groceries', [40, 41, 43]), ...three('RAILCARD PLAN', 'Transport', [9.5, 9.5, 9.5])], today);
  assert.deepEqual(r.map(x => x.key), ['railcard plan']);
});

test('money is shown in pounds and pence, or rounded', () => {
  assert.equal(L.money(1234.5, 'GBP'), '£1,234.50');
  assert.equal(L.money(1234.5, 'GBP', true), '£1,235');
  assert.equal(L.money(-9.99, 'GBP'), '−£9.99');
});

test('the sky follows the clock', () => {
  const at = (h, m = 0) => L.skyAt(new Date(2026, 11, 25, h, m), 'Europe/London').phase;
  assert.equal(at(3), 'night');
  assert.equal(at(8), 'dawn');
  assert.equal(at(12), 'day');
  assert.equal(at(15, 45), 'dusk');
  assert.equal(at(21), 'night');
  const noon = L.skyAt(new Date(2026, 11, 25, 12, 5), 'Europe/London');
  assert.ok(noon.t > 0.4 && noon.t < 0.6);
});

test('the moon is close to full on 24 December 2026', () => {
  const p = L.moonPhase(new Date(Date.UTC(2026, 11, 24, 1, 30)));
  assert.ok(Math.abs(p - 0.5) < 0.03, String(p));
});

test('text from outside cannot become markup, and only web links are linked', () => {
  assert.equal(L.esc('<img src=x onerror="a">&\''), '&lt;img src=x onerror=&quot;a&quot;&gt;&amp;&#39;');
  assert.equal(L.safeUrl('javascript:alert(1)'), '');
  assert.equal(L.safeUrl('https://example.com/a'), 'https://example.com/a');
  const h = L.mailHtml('Hi <b>\n[Book now](https://example.com/very/long) or [bad](javascript:x) https://a.co/x?y=1&z=2.');
  assert.ok(h.includes('&lt;b&gt;'));
  assert.ok(h.includes('<a href="https://example.com/very/long" target="_blank" rel="noopener">Book now</a>'));
  assert.ok(!/href="javascript/.test(h));
  assert.ok(h.includes('href="https://a.co/x?y=1&amp;z=2"'));
});

test('picture placeholders in mail are dropped', () => {
  assert.equal(L.mailHtml('[cid:image003.png@01DD]\nHello'), 'Hello');
});

test('HTML entities in mail previews are read as characters', () => {
  assert.equal(L.unent('I&#39;m &amp; you &lt;3'), "I'm & you <3");
});
