// The sky: a landscape that follows the real time of day and season,
// with one cloud for each thing still to do. Uses Logic for the astronomy.
(function (root) {
  'use strict';
  const L = root.Logic;
  const NS = 'http://www.w3.org/2000/svg';
  const CLOUD = 'M40 106C14 106 3 91 6 75 8 58 22 49 37 50 37 25 62 9 86 17 99 0 133-1 147 22 171 13 195 30 193 55 210 57 219 69 216 83 214 98 200 106 184 106Z';
  let el, air, box, slots = new Map(), items = [], open = () => {};

  const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

  function init(section, onOpen) {
    el = section; open = onOpen;
    air = el.querySelector('.air'); box = el.querySelector('.clouds');
    el.querySelector('.stars').innerHTML = Array.from({ length: 70 }, (_, i) =>
      `<circle cx="${(rnd(i) * 100).toFixed(1)}%" cy="${(rnd(i + 200) * 72).toFixed(1)}%" r="${(0.6 + rnd(i + 400) * 1.3).toFixed(1)}" opacity="${(0.35 + rnd(i + 600) * 0.65).toFixed(2)}"/>`).join('');
    const sized = new ResizeObserver(() => { clouds(items); });
    sized.observe(air);
    paint(new Date());
  }

  function moon(p) {
    const wax = p <= 0.5, q = wax ? p : 1 - p, R = 40, rx = Math.abs(Math.cos(2 * Math.PI * q)) * R;
    return `<circle r="40" class="dim"/><g transform="scale(${wax ? 1 : -1} 1)"><path class="lit" d="M0-${R}A${R} ${R} 0 0 1 0 ${R}A${rx.toFixed(1)} ${R} 0 0 ${q < 0.25 ? 0 : 1} 0-${R}Z"/></g>
      <g class="sea"><circle cx="-12" cy="-10" r="8"/><circle cx="10" cy="8" r="11"/><circle cx="-10" cy="17" r="5"/><circle cx="16" cy="-16" r="4"/></g>`;
  }

  function paint(now) {
    let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* no zone: the default will do */ }
    const s = L.skyAt(now, tz), m = now.getMonth();
    document.documentElement.dataset.phase = s.phase;
    document.documentElement.dataset.season = m < 2 || m === 11 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn';
    const orb = el.querySelector('.orb');
    orb.innerHTML = s.up ? '<circle r="48" class="halo"/><circle r="38" class="sun"/>' : moon(L.moonPhase(now));
    orb.closest('.orbit').style.left = `${8 + s.t * 84}%`;
    orb.closest('.orbit').style.top = `${62 - Math.sin(Math.PI * s.t) * 50}%`;
  }

  // Each cloud keeps its place while it is there, so clearing one never moves the rest.
  function clouds(list) {
    items = list;
    const W = air.clientWidth, H = air.clientHeight;
    if (!W || !H) return;
    const cols = Math.max(2, Math.floor(W / 195)), cw = W / (cols + 0.3), ch = Math.max(84, cw * 0.56);
    const rows = Math.max(1, Math.floor(H / ch)), cap = cols * rows, gap = (H - rows * ch) / Math.max(1, rows);
    const shown = list.slice(0, cap), ids = new Set(shown.map(i => i.id));
    for (const [id, n] of slots) if (!ids.has(id) || n >= cap) slots.delete(id);
    // Fill places in a scattered order: neighbours in the list are not neighbours in the sky.
    const order = Array.from({ length: cap }, (_, i) => i).sort((a, b) => rnd(a + cap) - rnd(b + cap));
    const used = new Set(slots.values());
    for (const it of shown) if (!slots.has(it.id)) { const n = order.find(k => !used.has(k)); slots.set(it.id, n); used.add(n); }
    const have = new Map([...box.children].filter(c => !c.classList.contains('gone')).map(c => [c.dataset.id, c]));
    for (const it of shown) {
      let c = have.get(it.id);
      if (!c) {
        c = document.createElement('button');
        c.type = 'button'; c.dataset.id = it.id; c.className = 'cloud new';
        const svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('viewBox', '0 -2 220 134'); svg.setAttribute('aria-hidden', 'true');
        svg.innerHTML = `<g class="rain"><path d="M58 112l-5 14M94 112l-5 14M130 112l-5 14M166 112l-5 14"/></g><path class="under" d="${CLOUD}"/><path class="over" clip-path="url(#puff)" d="${CLOUD}" transform="translate(-5 -11)"/>`;
        const t = document.createElement('span');
        c.append(svg, t);
        c.onclick = () => open(it.id);
        c.style.setProperty('--d', `${-rnd(box.childElementCount + 3) * 9}s`);
        box.append(c);
        requestAnimationFrame(() => requestAnimationFrame(() => c.classList.remove('new')));
      }
      have.delete(it.id);
      const n = slots.get(it.id), col = n % cols, row = Math.floor(n / cols);
      c.style.width = `${cw * 0.97}px`;
      c.style.left = `${col * cw + (row % 2 ? 0.3 * cw : 0)}px`;
      c.style.top = `${row * (ch + gap) + gap * (0.2 + 0.6 * rnd(n + 50))}px`;
      c.classList.toggle('late', !!it.late);
      const label = c.lastElementChild;
      if (label.textContent !== it.label) label.textContent = it.label;
      c.setAttribute('aria-label', `${it.late ? 'Late: ' : ''}${it.label}`);
    }
    for (const c of have.values()) {
      c.classList.add('gone'); c.disabled = true;
      setTimeout(() => c.remove(), 1100);
    }
    return cap;
  }

  // Rainbow by day, shooting star by night, when the last cloud goes.
  function celebrate() {
    el.classList.remove('hooray'); void el.offsetWidth; el.classList.add('hooray');
  }

  root.Sky = { init, paint, clouds, celebrate };
})(self);
