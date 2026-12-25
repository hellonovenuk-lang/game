// Everything in Clear skies that is pure logic: dates, tasks, bank statements, sky.
// No page or network access here, so it can be tested with node (see test/).
(function (root) {
  'use strict';

  // ---------- dates (always local days, as YYYY-MM-DD) ----------
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const addDays = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
  const dayDiff = (a, b) => Math.round((day(b) - day(a)) / 864e5);
  const daysIn = (y, m) => new Date(y, m, 0).getDate();
  const addMonths = (s, n) => {
    const [y, m, d] = s.split('-').map(Number);
    const i = y * 12 + m - 1 + n, yy = Math.floor(i / 12), mm = i % 12 + 1;
    return `${yy}-${pad(mm)}-${pad(Math.min(d, daysIn(yy, mm)))}`;
  };
  const real = (y, m, d) => m >= 1 && m <= 12 && d >= 1 && d <= daysIn(y, m) ? `${y}-${pad(m)}-${pad(d)}` : null;

  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const MON = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  const LONGDAY = 'sunday|monday|tuesday|wednesday|thursday|friday|saturday';
  const ANYDAY = `(${LONGDAY}|sun|mon|tues?|wed|thu(?:rs?)?|fri|sat)`;

  // ---------- "ring the dentist tomorrow at 3pm" ----------
  function parseTask(text, now) {
    const raw = text.trim().replace(/\s+/g, ' ');
    const today = iso(now);
    let s = ` ${raw} `, due = null, time = null, repeat = null;
    const take = (re, fn) => {
      const m = s.match(re);
      if (!m) return false;
      const v = fn(m);
      if (v === false) return false;
      s = s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length);
      return true;
    };
    const nextDay = (name, strict) => {
      const want = DAYS.indexOf(name.slice(0, 3).toLowerCase());
      const diff = (want - day(today).getDay() + 7) % 7;
      return addDays(today, diff === 0 && strict ? 7 : diff);
    };
    // A day and month with no year means the next time that date comes round.
    const dated = (d, m, y) => {
      if (y) return real(y < 100 ? 2000 + y : y, m, d);
      const t = real(now.getFullYear(), m, d);
      return t && t < today ? real(now.getFullYear() + 1, m, d) : t;
    };

    // repeats
    take(new RegExp(`\\s(?:every|each)\\s+${ANYDAY}s?(?=\\s)`, 'i'), m => { repeat = 'weekly'; due = nextDay(m[1]); }) ||
      take(/\s(?:every\s+(weekday|day|week|month|year)|(daily|weekly|monthly|yearly|annually))(?=\s)/i, m => {
        const w = (m[1] || m[2]).toLowerCase();
        repeat = { weekday: 'weekdays', day: 'daily', week: 'weekly', month: 'monthly', year: 'yearly', annually: 'yearly' }[w] || w;
      });

    // times
    const clock = (h, m, ap) => {
      h = +h; m = +(m || 0);
      if (m > 59 || h > 23 || (ap && (h > 12 || h < 1))) return false;
      if (/p/i.test(ap || '') && h < 12) h += 12;
      if (/a/i.test(ap || '') && h === 12) h = 0;
      if (!ap && h >= 1 && h <= 6) h += 12; // "at 3" means the afternoon
      time = `${pad(h)}:${pad(m)}`;
    };
    take(/\s(?:at\s+)?(\d{1,2})(?:[:.](\d{2}))?\s?(am|pm)(?=[\s,])/i, m => clock(m[1], m[2], m[3])) ||
      take(/\s(?:at\s+)?(\d{1,2}):(\d{2})(?=[\s,])/i, m => clock(m[1], m[2])) ||
      take(/\sat\s+(noon|midday)(?=[\s,])/i, () => { time = '12:00'; }) ||
      take(/\sat\s+(\d{1,2})(?=\s+(?:on|today|tomorrow|next|this)\s|\s*$)/i, m => clock(m[1]));

    // days
    if (!due) {
      take(/\s(?:(?:by|on|due)\s+)?(today|tonight)(?=[\s,])/i, () => { due = today; }) ||
      take(/\s(?:(?:by|on|due)\s+)?(tomorrow|tmrw|tmr)(?=[\s,])/i, () => { due = addDays(today, 1); }) ||
      take(/\sin\s+(\d{1,3}|an?|two|three)\s+(day|week|month)s?(?=[\s,])/i, m => {
        const n = { a: 1, an: 1, two: 2, three: 3 }[m[1].toLowerCase()] || +m[1], u = m[2].toLowerCase();
        due = u === 'month' ? addMonths(today, n) : addDays(today, n * (u === 'week' ? 7 : 1));
      }) ||
      take(new RegExp(`\\s(?:(?:by|on|due)\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MON}(?:,?\\s+(\\d{4}))?(?=[\\s,])`, 'i'), m => {
        const v = dated(+m[1], MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1, +m[3] || 0);
        if (!v) return false; due = v;
      }) ||
      take(new RegExp(`\\s(?:(?:by|on|due)\\s+)?${MON}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?(?=[\\s,])`, 'i'), m => {
        const v = dated(+m[2], MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1, +m[3] || 0);
        if (!v) return false; due = v;
      }) ||
      take(/\s(?:(?:by|on|due)\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?=[\s,])/, m => {
        const v = dated(+m[1], +m[2], +m[3] || 0);
        if (!v) return false; due = v;
      }) ||
      take(/\s(?:(?:by|on)\s+)?the\s+(\d{1,2})(?:st|nd|rd|th)(?=[\s,])/i, m => {
        let v = real(now.getFullYear(), now.getMonth() + 1, +m[1]);
        if (!v || v < today) { const n = addMonths(today.slice(0, 8) + '01', 1).split('-'); v = real(+n[0], +n[1], +m[1]); }
        if (!v) return false; due = v;
      }) ||
      take(/\s(?:by\s+)?next\s+week(?=[\s,])/i, () => { due = nextDay('monday', true); }) ||
      take(new RegExp(`\\s(?:(?:by|on|this|next|due)\\s+){1,2}${ANYDAY}(?=[\\s,])`, 'i'), m => { due = nextDay(m[1], true); }) ||
      take(new RegExp(`\\s(${LONGDAY})(?=[\\s,])`, 'i'), m => { due = nextDay(m[1], true); }) ||
      take(new RegExp(`\\s${ANYDAY}\\s*$`, 'i'), m => { due = nextDay(m[1], true); s += ' '; });
    }
    if (repeat && !due) due = today;
    if (time && !due) due = today;

    let title = s.replace(/\s+/g, ' ').replace(/\s+([,.])/g, '$1').trim()
      .replace(/^(?:on|by|at|and)\s+/i, '').replace(/[\s,]+(?:on|by|at|due)?[\s,]*$/i, '').trim();
    if (!title) title = raw;
    return { title, due, time, repeat };
  }

  function nextRepeat(due, repeat, today) {
    let d = due || today;
    const from = d;
    for (let i = 1; i < 2000; i++) {
      if (repeat === 'monthly') d = addMonths(from, i);
      else if (repeat === 'yearly') d = addMonths(from, 12 * i);
      else d = addDays(d, repeat === 'weekly' ? 7 : 1);
      if (d > today && !(repeat === 'weekdays' && [0, 6].includes(day(d).getDay()))) break;
    }
    return d;
  }

  function groupTasks(tasks, today) {
    const g = { late: [], today: [], soon: [], someday: [], done: [] };
    for (const t of tasks) {
      if (t.done) { if (t.doneAt && iso(new Date(t.doneAt)) === today) g.done.push(t); }
      else if (!t.due) g.someday.push(t);
      else g[t.due < today ? 'late' : t.due === today ? 'today' : 'soon'].push(t);
    }
    const by = (a, b) => (a.due || '').localeCompare(b.due || '') || (a.time || '99').localeCompare(b.time || '99') || (a.at || 0) - (b.at || 0);
    for (const k of ['late', 'today', 'soon', 'someday']) g[k].sort(by);
    g.done.sort((a, b) => b.doneAt - a.doneAt);
    return g;
  }

  // ---------- bank statements ----------
  function parseCSV(text) {
    text = text.replace(/^\uFEFF/, '');
    const head = text.split('\n', 12).join('\n');
    const count = c => head.split(c).length;
    const sep = count(';') > count(',') ? ';' : count('\t') > count(',') ? '\t' : ',';
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === sep) { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  const amount = s => {
    if (s == null) return NaN;
    const t = String(s).trim().replace(/\u2212/g, '-');
    const n = parseFloat(t.replace(/[^0-9.\-]/g, ''));
    return /^\(.*\)$/.test(t) || /\bDR$/i.test(t) ? -Math.abs(n) : n;
  };

  // Rules run top to bottom; the first match wins.
  const RULES = [
    ['Transfers', /\b(transfer|to pot|from pot|pot|savings?|isa|round ?up|payment received|thank you|tfr|standing order to self|top.?up)\b/i],
    ['Income', /\b(salary|wages|payroll|hmrc|dwp|dividend|interest paid)\b/i],
    ['Subscriptions', /netflix|spotify|disney|prime video|amazon prime|apple\.com|itunes|youtube|now tv|nowtv|audible|patreon|playstation|xbox|adobe|microsoft|icloud|google (?:one|storage|play)|claude|anthropic|openai|subscription/i],
    ['Groceries', /tesco|sainsbury|\basda\b|\baldi\b|\blidl\b|morrison|waitrose|co-?op\b|ocado|iceland|\bm&s\b|marks ?& ?spencer|marks and spencer|\bspar\b|farmfoods|grocer/i],
    ['Eating out', /\bpret\b|costa|starbucks|greggs|mcdonald|burger|\bkfc\b|nando|domino|pizza|deliveroo|just ?eat|uber ?\*? ?eats|cafe|café|coffee|restaurant|\bpub\b|\bbar\b|wetherspoon|subway|wagamama|bakery|kitchen/i],
    ['Transport', /\btfl\b|uber|\bbolt\b|trainline|railway|\brail\b|northern trains|lner|avanti|\bbus\b|stagecoach|arriva|shell|\bbp\b|\besso\b|texaco|petrol|fuel|parking|ringgo|paybyphone|\bdvla\b|national express|merseyrail|metrolink/i],
    ['Bills', /octopus|british gas|\be\.?on\b|\bedf\b|\bovo\b|scottish ?power|bulb|water|united utilities|severn trent|council|\btv licen|virgin media|\bsky\b|\bbt\b|broadband|vodafone|\bee\b|\bo2\b|\bthree\b|giffgaff|talktalk|insurance|aviva|admiral|direct line|energy|electric|\bgas\b/i],
    ['Home', /\brent\b|mortgage|landlord|letting|ikea|\bb&q\b|b ?& ?q\b|screwfix|wickes|homebase|dunelm|argos|toolstation|the range|\bb&m\b/i],
    ['Health', /\bboots\b|superdrug|pharmacy|chemist|dentist|dental|\bgym\b|puregym|the gym|david lloyd|optician|specsavers|holland ?& ?barrett|\bnhs\b/i],
    ['Travel', /airbnb|booking\.com|hotel|easyjet|ryanair|jet2|\btui\b|british airways|premier inn|travelodge|expedia/i],
    ['Fun', /cinema|odeon|\bvue\b|cineworld|ticketmaster|steam(?:games| purchase|powered)|nintendo|theatre|museum|national trust|eventbrite/i],
    ['Shopping', /amazon|amzn|ebay|etsy|paypal|asos|\bnext\b|primark|matalan|h ?& ?m\b|zara|currys|john lewis|\btk ?maxx\b|vinted|shein|temu|very\.co|jd sports|decathlon|waterstones/i],
    ['Cash', /\batm\b|cash ?machine|cash withdrawal|cashpoint/i],
  ];
  const CATS = ['Groceries', 'Eating out', 'Transport', 'Bills', 'Home', 'Subscriptions', 'Shopping', 'Health', 'Fun', 'Travel', 'Cash', 'Other', 'Income', 'Transfers'];
  const BANKCATS = { 'eating out': 'Eating out', 'eating_out': 'Eating out', restaurants: 'Eating out', groceries: 'Groceries', transport: 'Transport', bills: 'Bills', 'bills_and_services': 'Bills', shopping: 'Shopping', entertainment: 'Fun', holidays: 'Travel', holiday: 'Travel', travel: 'Travel', 'personal care': 'Health', personal_care: 'Health', wellness: 'Health', health: 'Health', income: 'Income', savings: 'Transfers', transfers: 'Transfers', saving: 'Transfers', cash: 'Cash', home: 'Home', lifestyle: 'Fun' };

  function categorise(name, a, bankCat) {
    const b = BANKCATS[String(bankCat || '').trim().toLowerCase()];
    if (b) return b;
    for (const [c, re] of RULES) if (re.test(name) && !(c === 'Income' && a < 0)) return c;
    return a > 0 ? 'Income' : 'Other';
  }

  function dateReader(samples) {
    // Day first unless some row makes that impossible.
    const monthFirst = samples.some(s => { const m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-]\d{2,4}/.exec(s); return m && +m[2] > 12; });
    return s => {
      s = String(s || '').trim(); let m;
      if ((m = /^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/.exec(s))) return real(+m[1], +m[2], +m[3]);
      if ((m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})\b/.exec(s))) {
        const y = +m[3] < 100 ? 2000 + +m[3] : +m[3];
        return monthFirst ? real(y, +m[1], +m[2]) : real(y, +m[2], +m[1]);
      }
      if ((m = /^(\d{1,2})[\s\-]([a-z]{3})[a-z]*[\s\-,]+(\d{4}|\d{2})\b/i.exec(s))) return real(+m[3] < 100 ? 2000 + +m[3] : +m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, +m[1]);
      if ((m = /^([a-z]{3})[a-z]*\s+(\d{1,2}),?\s+(\d{4})/i.exec(s))) return real(+m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, +m[2]);
      return null;
    };
  }

  function readStatement(text) {
    if (!text || !text.trim()) throw new Error('That file is empty.');
    const all = parseCSV(text).map(r => r.map(c => c.trim()));
    const find = (h, ...res) => { for (const re of res) { const i = h.findIndex(c => re.test(c)); if (i >= 0) return i; } return -1; };
    let hi = -1, col = null;
    for (let i = 0; i < Math.min(all.length, 30); i++) {
      const h = all[i], date = find(h, /^(transaction |started |posting |booking )?date$/i, /^completed date$/i, /date/i);
      const amt = find(h, /^amount( \(.*\))?$/i, /^value$/i, /^(transaction |billing |local )?amount/i);
      const out = find(h, /paid out|money out|^debit|withdraw|^out$/i), inn = find(h, /paid in|money in|^credit|deposit|^in$/i);
      if (date >= 0 && (amt >= 0 || (out >= 0 && inn >= 0)) && h.length > 2) {
        hi = i;
        col = {
          date, amt, out, inn,
          name: find(h, /^(name|merchant|merchant name|counter ?party.*|payee|memo)$/i, /description|details|narrative|reference|memo/i, /type/i),
          alt: find(h, /^(transaction )?description$|details|reference|^type$|transaction type/i),
          cat: find(h, /^(spending )?category$/i),
        };
        break;
      }
    }
    let body;
    if (hi < 0) { // no heading row: date, words, amount
      body = all.filter(r => r.length >= 3);
      const read = dateReader(body.map(r => r[0]));
      if (!body.length || !read(body[0][0]) || isNaN(amount(body[0][2]))) throw new Error('That does not look like a bank statement. It needs a date, a description and an amount for each payment.');
      col = { date: 0, name: 1, alt: -1, amt: 2, out: -1, inn: -1, cat: -1 };
    } else body = all.slice(hi + 1);
    const read = dateReader(body.map(r => r[col.date] || ''));
    const rows = []; let skipped = 0;
    for (const r of body) {
      if (!r.some(Boolean)) continue;
      const d = read(r[col.date]);
      let a = col.amt >= 0 ? amount(r[col.amt]) : NaN;
      if (isNaN(a) && col.out >= 0) a = (Math.abs(amount(r[col.inn])) || 0) - (Math.abs(amount(r[col.out])) || 0);
      if (!d || isNaN(a) || a === 0) { skipped++; continue; }
      const n = (r[col.name] || r[col.alt] || 'Payment').replace(/\s+/g, ' ').slice(0, 80);
      rows.push({ d, n, a: Math.round(a * 100) / 100, bank: col.cat >= 0 ? r[col.cat] : '' });
    }
    if (!rows.length) throw new Error('No payments were found in that statement.');
    // Card statements list spending as positive numbers. One clue: "payment received" is negative.
    const pos = rows.filter(r => r.a > 0).length;
    const flipped = col.amt >= 0 && rows.length > 2 && pos / rows.length > 0.6 && !rows.some(r => r.a > 0 && /salary|wages|payroll/i.test(r.n));
    return {
      flipped, skipped,
      rows: rows.map(r => { const a = flipped ? -r.a : r.a; return { d: r.d, n: r.n, a, c: categorise(r.n, a, r.bank) }; }),
    };
  }

  const rowKey = r => `${r.d}|${r.a}|${r.n.toLowerCase()}`;
  function mergeRows(months, rows) {
    const out = { ...months }, changed = new Set(); let added = 0;
    const have = {};
    for (const m of Object.values(months)) for (const r of m) have[rowKey(r)] = (have[rowKey(r)] || 0) + 1;
    const seen = {};
    for (const r of rows) {
      const k = rowKey(r); seen[k] = (seen[k] || 0) + 1;
      if (seen[k] <= (have[k] || 0)) continue; // already stored, counting true repeats
      const m = r.d.slice(0, 7);
      if (!changed.has(m)) out[m] = [...(out[m] || [])];
      out[m].push(r); changed.add(m); added++;
    }
    for (const m of changed) out[m].sort((a, b) => b.d.localeCompare(a.d));
    return { months: out, added, changed: [...changed].sort() };
  }

  const round2 = n => Math.round(n * 100) / 100;
  function monthStats(rows, month) {
    const [y, m] = month.split('-').map(Number), n = daysIn(y, m);
    const per = Array(n).fill(0), cats = {}; let inn = 0, out = 0;
    for (const r of rows) {
      if (r.d.slice(0, 7) !== month || r.c === 'Transfers') continue;
      if (r.c === 'Income') { inn += r.a; continue; }
      out -= r.a; cats[r.c] = (cats[r.c] || 0) - r.a; per[+r.d.slice(8) - 1] -= r.a;
    }
    let t = 0;
    return {
      in: round2(inn), out: round2(out), run: per.map(v => (t = round2(t + v))),
      cats: Object.entries(cats).map(([c, v]) => ({ c, v: round2(v) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v),
    };
  }

  const merchant = n => n.toLowerCase().replace(/[*#]\S*/g, ' ').replace(/\b(?:card|payment|to|ref|dd|direct debit|on|gb|ltd|limited|london)\b/g, ' ').replace(/\b[a-z]*\d[\w\-]*\b/g, ' ').replace(/\s+/g, ' ').trim() || n.toLowerCase();

  function regulars(rows, today) {
    const by = {};
    for (const r of rows) if (r.a < 0 && r.c !== 'Transfers' && r.c !== 'Cash') (by[merchant(r.n)] ||= []).push(r);
    const out = [];
    for (const [key, list] of Object.entries(by)) {
      if (list.length < 2) continue;
      list.sort((a, b) => a.d.localeCompare(b.d));
      const gaps = list.slice(1).map((r, i) => dayDiff(list[i].d, r.d));
      const amts = list.map(r => -r.a), last = list[list.length - 1], mid = amts.slice().sort((a, b) => a - b)[amts.length >> 1];
      const every = gaps.every(g => g >= 26 && g <= 35) ? 'month' : gaps.length > 2 && gaps.every(g => g >= 6 && g <= 8) ? 'week' : gaps.every(g => g >= 358 && g <= 372) ? 'year' : null;
      // A weekly shop or a tank of petrol can fall into step by chance, so those must cost the same each time.
      const loose = !['Groceries', 'Eating out', 'Transport', 'Shopping', 'Fun'].includes(list[0].c);
      if (!every || amts.some(a => Math.abs(a - mid) > (loose ? Math.max(2, mid * 0.35) : 0.01))) continue;
      const step = d => every === 'month' ? addMonths(d, 1) : every === 'week' ? addDays(d, 7) : addMonths(d, 12);
      let next = step(last.d);
      if (dayDiff(next, today) > (every === 'week' ? 5 : 12)) continue; // it has stopped
      if (next < today) next = today;
      out.push({ key, name: last.n, amount: -last.a, next, every, c: last.c });
    }
    return out.sort((a, b) => a.next.localeCompare(b.next));
  }

  function money(v, cur, whole) {
    const s = new Intl.NumberFormat('en-GB', { style: 'currency', currency: cur || 'GBP', minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 }).format(Math.abs(v));
    return (v < 0 ? '\u2212' : '') + s;
  }

  // ---------- sky ----------
  // Close enough for a picture: day length from the time of year, solar noon just after 12.
  function skyAt(d, tz) {
    const start = new Date(d.getFullYear(), 0, 1), n = Math.floor((d - start) / 864e5);
    const north = !/Australia|Auckland|Sao_Paulo|Johannesburg|Buenos|Santiago/.test(tz || '');
    const amp = /Europe\/(London|Dublin|Belfast|Jersey|Guernsey|Isle_of_Man)|Amsterdam|Berlin|Copenhagen|Warsaw/.test(tz || '') ? 4.4 : 2.6;
    const len = 12.2 + (north ? 1 : -1) * amp * Math.sin(2 * Math.PI * (n - 80) / 365);
    const std = Math.max(new Date(d.getFullYear(), 0, 1).getTimezoneOffset(), new Date(d.getFullYear(), 6, 1).getTimezoneOffset());
    const noon = 12.1 + (std - d.getTimezoneOffset()) / 60;
    const h = d.getHours() + d.getMinutes() / 60, rise = noon - len / 2, set = noon + len / 2;
    const phase = h < rise - 0.7 || h >= set + 0.8 ? 'night' : h < rise + 0.9 ? 'dawn' : h < set - 0.7 ? 'day' : 'dusk';
    const up = h >= rise && h <= set;
    const t = up ? (h - rise) / len : ((h < rise ? h + 24 : h) - set) / (24 - len);
    return { phase, up, t: Math.min(1, Math.max(0, t)), rise, set };
  }
  // 0 new, 0.5 full
  const moonPhase = d => { const p = ((d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588853) % 1; return p < 0 ? p + 1 : p; };

  // ---------- text from outside ----------
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = u => { try { const x = new URL(String(u)); return x.protocol === 'https:' || x.protocol === 'http:' ? String(u) : ''; } catch { return ''; } };
  const unent = s => String(s ?? '').replace(/&(?:#(\d+)|#x([0-9a-f]+)|(amp|lt|gt|quot|apos|nbsp));/gi, (m, d, x, n) =>
    n ? { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[n.toLowerCase()] : (c => c > 0 && c < 0x110000 ? String.fromCodePoint(c) : m)(d ? +d : parseInt(x, 16)));
  // A mail's plain text, with its links made short. Everything else is escaped.
  function mailHtml(text) {
    const a = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`;
    const src = String(text ?? '').replace(/\r/g, '').replace(/[\u200b-\u200f\u034f\u00ad\ufeff]/g, '').replace(/!\[[^\]]*\]\([^)]*\)|\[cid:[^\]]*\]/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    let out = '', at = 0;
    for (const m of src.matchAll(/\[([^\]\n]*)\]\((\S+?)\)|https?:\/\/[^\s<>()\[\]"]+/g)) {
      out += esc(src.slice(at, m.index)); at = m.index + m[0].length;
      if (m[2] !== undefined) { const u = safeUrl(m[2]); out += u ? (m[1].trim() ? a(u, m[1].trim()) : '') : esc(m[1]); }
      else {
        const tail = /[.,;:!?'*_]+$/.exec(m[0]), raw = tail ? m[0].slice(0, -tail[0].length) : m[0], u = safeUrl(raw);
        out += u ? a(u, new URL(u).hostname.replace(/^www\./, '') + (raw.length > 45 ? '/…' : '')) : esc(raw);
        if (tail) out += esc(tail[0]);
      }
    }
    return out + esc(src.slice(at));
  }

  const L = { iso, day, addDays, addMonths, dayDiff, daysIn, parseTask, nextRepeat, groupTasks, parseCSV, readStatement, categorise, mergeRows, monthStats, merchant, regulars, money, skyAt, moonPhase, esc, safeUrl, unent, mailHtml, CATS };
  if (typeof module !== 'undefined' && module.exports) module.exports = L; else root.Logic = L;
})(typeof self !== 'undefined' ? self : this);
