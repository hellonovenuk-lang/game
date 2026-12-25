import { BIOMES, EVOLVE_AT, LIVERIES, TIERS, UPGRADES, UpgradeId, biomeOf, bought, fmt, routeLength, tierFor, upgradeCost } from './core/data';
import type { Flight } from './core/sim';
import type { Save } from './save';

const P = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
export const ICON: Record<string, string> = {
  fuel: P('M4 2h10v20H4V2Zm2 3v5h6V5H6Zm9 4h2l3 3v6a2 2 0 0 1-4 0v-3h-1V9Zm1-6 5 5-1.500 1.500-5-5L16 3Z'), wings: P('M12 3c1.200 0 2 2 2 5l9 6v2l-9-2.500V18l3 2v1.500l-5-1-5 1V20l3-2v-4.500L1 16v-2l9-6c0-3 .8-5 2-5Z'), year: P('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1.5 10.4 4 2.4-1.5 2.5-5.5-3.3V6h3v6.4Z'), rate: P('M13.5 1 4 14h6.5L9 23l11-14h-7L13.5 1Z'), power: P('m12 1 2.6 5.8L21 4.5l-2.3 6.1L23 14l-6 1.6.4 6.4L12 18.6 6.6 22l.4-6.4L1 14l4.3-3.4L3 4.500l6.400 2.300L12 1Z'), income: P('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 4 4.500 10.500L12 14.200l-4.500 2.300L12 6Z'), range: P('M2 10.500h13V5l8 7-8 7v-5.500H2v-3Z'),
  hangar: P('M12 3 1 9v12h4v-9h14v9h4V9L12 3Zm-1 11 1-1 1 1v2l4 2v1.500l-4-.7V21h-2v-2.200l-4 .7V18l4-2v-2Z'), mods: P('M10 2h4v4h2a2 2 0 0 1 2 2v2h4v4h-4v2a2 2 0 0 1-2 2h-2v4h-4v-4H8a2 2 0 0 1-2-2v-2H2v-4h4V8a2 2 0 0 1 2-2h2V2Z'), gear: P('m13.800 2 .6 2.700 1.800.8 2.400-1.500 2.500 2.600-1.500 2.400.7 1.700 2.700.6v3.500l-2.700.6-.7 1.800 1.500 2.300-2.500 2.500-2.400-1.500-1.800.8-.6 2.700h-3.600l-.6-2.700-1.800-.8L5.400 22l-2.500-2.500 1.500-2.300-.7-1.800-2.700-.6v-3.500l2.700-.6.7-1.800-1.500-2.300L5.400 4l2.400 1.500 1.800-.8.6-2.700h3.600ZM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7Z'),
  close: P('m5.500 3 6.500 6.500L18.500 3 21 5.500 14.500 12l6.500 6.500-2.500 2.500-6.500-6.500L5.500 21 3 18.500 9.500 12 3 5.500 5.500 3Z'), pause: P('M5 3h5v18H5V3Zm9 0h5v18h-5V3Z'), heart: P('M12 21 3 12a5.700 5.700 0 0 1 9-7 5.700 5.700 0 0 1 9 7l-9 9Z'), hand: P('M9 2a2 2 0 0 1 2 2v6l1-.3a2 2 0 0 1 2.300.8 2 2 0 0 1 2.700.7 2 2 0 0 1 3 1.800V17a6 6 0 0 1-6 6h-2a6 6 0 0 1-4.600-2.200L3 15.500a1.800 1.800 0 0 1 2.600-2.500L7 14.300V4a2 2 0 0 1 2-2Z'), phone: P('M7 1h10a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2Zm4 5v6H8l4 4.500 4-4.500h-3V6h-2Z'), share: P('M12 1 7 6l1.500 1.500L11 5v10h2V5l2.500 2.500L17 6l-5-5ZM4 9h4v2H6v10h12V11h-2V9h4v14H4V9Z'),
};
const COIN = '<i class="coin"></i>';
ICON.engine = ICON.rate; ICON.pin = P('M12 1a8 8 0 0 1 8 8c0 6-8 14-8 14S4 15 4 9a8 8 0 0 1 8-8Zm0 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z');
export type Act = string;
export type Screen = 'home' | 'hud' | 'results';
const dist = (m: number) => (m >= 10000 ? (m / 1000).toFixed(1) + ' km' : Math.round(m) + ' m');

export class UI {
  private $: Record<string, HTMLElement> = {}; private last: Record<string, string> = {}; portraits: string[] = []; screen: Screen = 'home'; sheetOpen = false;
  constructor(private root: HTMLElement, private act: (a: Act) => void) {
    root.innerHTML = `
    <section class="screen" data-r="hud"><div class="top"><span class="pill num" data-r="run">${COIN}<b data-r="runv" class="num">0</b></span><button class="ib" data-a="pause" aria-label="Pause">${ICON.pause}</button></div>
      <div class="route"><div class="bar"><i data-r="lp"></i><u data-r="bm"></u></div><span class="me" data-r="me">${ICON.wings}</span><span class="end">${ICON.pin}</span></div>
      <div class="far d" data-r="far"></div><div class="tip" data-r="tip"></div>
      <div class="gauge" data-r="gauge"><span>${ICON.fuel}</span><div class="bar"><i data-r="fu"></i></div><b class="num" data-r="spd"></b></div></section>
    <section class="screen" data-r="home"><div class="top"><span class="pill">${COIN}<b class="num" data-r="bank"></b></span></div><div class="side"><button class="ib" data-a="hangar" aria-label="Hangar">${ICON.hangar}</button><button class="ib" data-a="settings" aria-label="Settings">${ICON.gear}</button></div>
      <div class="logo"><h1>AIR<span class="r">MAIL</span></h1><div class="where" data-r="where"></div></div>
      <button class="install" data-a="install" data-r="inst">${ICON.phone}Install the app</button>
      <div class="meter"><div class="d">Tap to launch</div><div class="track"><i data-r="needle"></i></div></div>
      <div class="tray"><div class="evoline" data-r="evo"></div><div class="cards" data-r="cards"></div></div></section>
    <section class="screen veil res" data-r="results"><div class="letter" data-r="letter"></div></section>
    <section class="screen veil hit" data-r="sheet"><div class="sheet hit" data-r="body"></div></section><div class="ban" data-r="ban"></div><div id="stick"><i></i></div><div id="hurt"></div><div id="white"></div>`;
    root.querySelectorAll<HTMLElement>('[data-r]').forEach(e => (this.$[e.dataset.r!] = e));
    root.addEventListener('click', e => { const t = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (t && !(t as HTMLButtonElement).disabled) this.act(t.dataset.a!); });
  }
  show(s: Screen) { this.screen = s; for (const k of ['home', 'hud', 'results']) this.$[k].classList.toggle('on', k === s); this.closeSheet(); }
  closeSheet() { this.sheetOpen = false; this.$.sheet.classList.remove('on'); }
  private open(html: string) { this.sheetOpen = true; this.$.body.innerHTML = html; this.$.sheet.classList.add('on'); }
  private set(k: string, v: string) { if (this.last[k] !== v) { this.last[k] = v; this.$[k].textContent = v; } }
  private css(k: string, p: 'transform' | 'left', v: string) { if (this.last[k] !== v) { this.last[k] = v; this.$[k].style[p] = v; } }
  private re(e: HTMLElement, c: string) { e.classList.remove('go', 'bump', 'got'); void e.offsetWidth; e.classList.add(c); }

  home(s: Save, installable: boolean, fresh?: UpgradeId) {
    this.set('bank', fmt(s.cash)); const len = routeLength(s.route), n = bought(s.up), t = tierFor(s.up), lo = EVOLVE_AT[t], hi = EVOLVE_AT[t + 1];
    this.$.where.innerHTML = `<b>Route ${s.route}</b><span>${BIOMES[biomeOf(s.route)]}</span><span class="trip"><i style="width:${Math.min(100, s.best / len * 100)}%"></i></span><span>${dist(len)}</span>`;
    this.$.evo.innerHTML = hi ? `<img src="${this.portraits[t]}" alt="${TIERS[t].name}"><div><div class="lab"><span>${TIERS[t].name}</span><span>${hi - n} upgrade${hi - n > 1 ? 's' : ''} to evolve</span></div><div class="segs">${Array.from({ length: hi - lo }, (_, i) => `<i class="${i < n - lo ? 'x' : ''}"></i>`).join('')}</div></div><img class="nx" src="${this.portraits[t + 1]}" alt="">` : `<img src="${this.portraits[t]}" alt=""><div><div class="lab"><span>${TIERS[t].name}</span><span>Fully evolved</span></div><div class="segs"><i class="x"></i></div></div>`;
    this.$.cards.innerHTML = UPGRADES.map(u => { const c = upgradeCost(u, s.up[u.id]); return `<button class="card" data-a="up:${u.id}" ${c > s.cash ? 'disabled' : ''} aria-label="Upgrade ${u.name}, cost ${c}">${ICON[u.id]}<span class="n">${u.name}</span><span class="v num">${u.desc(s.up)}</span><span class="cost num">${COIN}${fmt(c)}</span></button>`; }).join('');
    if (fresh) this.re(this.$.cards.children[UPGRADES.findIndex(u => u.id === fresh)] as HTMLElement, 'got'); this.$.inst.style.display = installable ? '' : 'none';
  }
  /** v: -1..1, 0 is a perfect launch */
  needle(v: number) { this.$.needle.style.left = 50 + v * 48 + '%'; }
  startRun(s: Flight) { this.last = {}; this.$.bm.style.left = Math.min(100, s.best / s.route.length * 100) + '%'; this.$.bm.style.display = s.best > 60 ? '' : 'none'; this.tip(''); this.hud(s); }
  hud(s: Flight) {
    const p = Math.max(0, Math.min(1, s.d / s.route.length)); this.set('runv', fmt(s.cash)); this.css('lp', 'transform', `scaleX(${p.toFixed(3)})`); this.css('me', 'left', (p * 100).toFixed(1) + '%');
    this.set('far', s.arrived ? '×' + s.mult : dist(Math.max(0, s.d))); this.css('fu', 'transform', `scaleX(${Math.min(1, s.fuel / s.spec.fuel).toFixed(3)})`); this.set('spd', Math.round(s.v * 3.6 / 5) * 5 + ' km/h'); this.$.gauge.classList.toggle('low', s.fuel < s.spec.fuel * 0.25);
  }
  bump() { this.re(this.$.run, 'bump'); }
  stick(x: number, y: number, dx: number, dy: number) { const e = this.root.querySelector<HTMLElement>('#stick')!, r = this.root.getBoundingClientRect(); e.classList.add('on'); e.style.transform = `translate(${x - r.left}px,${y}px)`; (e.firstChild as HTMLElement).style.transform = `translate(${dx}px,${dy}px)`; }
  unstick() { this.root.querySelector('#stick')!.classList.remove('on'); }
  banner(small: string, big: string, sub = '') { this.$.ban.innerHTML = `<span class="y d">${small}</span><div class="d t">${big}</div>${sub ? `<p>${sub}</p>` : ''}`; this.re(this.$.ban, 'go'); }
  tip(s: string) { if (s) this.$.tip.innerHTML = `<span>${s}</span>`; this.$.tip.classList.toggle('on', !!s); }
  hurt() { this.re(this.root.querySelector('#hurt')!, 'go'); } white() { this.re(this.root.querySelector('#white')!, 'go'); }

  results(o: { arrived: boolean; route: number; d: number; len: number; base: number; mult: number; total: number; best: boolean; prev: number; tier: number }) {
    const pc = (v: number) => Math.min(100, v / o.len * 100);
    this.$.letter.innerHTML = `${o.arrived ? '<div class="mark d">AIR<br>MAIL</div>' : o.best ? '<div class="mark d">NEW<br>BEST</div>' : ''}<h2>${o.arrived ? 'Delivered!' : dist(o.d)}</h2><img class="plane" src="${this.portraits[o.tier] ?? ''}" alt="${TIERS[o.tier].name}">
      <div class="long"><div class="bar"><i style="width:${pc(o.d)}%"></i>${o.prev > 60 && !o.arrived ? `<u style="left:${pc(o.prev)}%"></u>` : ''}</div><div><span>${BIOMES[biomeOf(o.route)]}</span><span>${o.arrived ? 'Route ' + o.route + ' complete' : dist(o.len - o.d) + ' to go'}</span></div></div>
      ${o.arrived ? `<div class="line"><span>Flight pay</span><b>${fmt(o.base)}</b></div><div class="line"><span>Landing bonus</span><b>×${o.mult}</b></div>` : ''}
      <div class="tot num">${COIN}<span data-c>0</span></div><button class="big" data-a="continue">${o.arrived ? 'Next route' : 'Collect'}</button>`;
    this.show('results'); const el = this.$.letter.querySelector<HTMLElement>('[data-c]')!, t0 = performance.now(); let k = 0;
    const tick = () => { k = Math.min(1, (performance.now() - t0 - 250) / 900); el.textContent = fmt(o.total * Math.max(0, 1 - (1 - k) ** 3)); if (k < 1 && el.isConnected) requestAnimationFrame(tick); }; tick();
  }
  private head(t: string) { return `<header><h2>${t}</h2><button class="ib" data-a="close" aria-label="Close">${ICON.close}</button></header>`; }
  hangar(s: Save) {
    const top = tierFor(s.up);
    this.open(`${this.head('Hangar')}<div class="scroll"><div class="stamps">${TIERS.map((t, i) => `<div class="stamp ${i > top ? 'no' : ''}"><div class="pic"><img src="${this.portraits[i]}" alt=""></div><div class="d">${i > top ? '? ? ?' : t.name}</div><small>${i > top ? EVOLVE_AT[i] + ' upgrades' : i === top ? 'Flying now' : 'Collected'}</small></div>`).join('')}</div>
      <h2 class="sub">Paint shop</h2><div class="liv">${LIVERIES.map(l => { const own = s.owned.includes(l.id); return `<button data-a="liv:${l.id}" class="${s.livery === l.id ? 'sel' : ''}" ${!own && l.cost > s.cash ? 'disabled style="opacity:.55"' : ''}><i style="background:linear-gradient(115deg,${l.body} 58%,${l.accent} 58% 80%,${l.dark} 80%)"></i>${l.name}<small>${own ? (s.livery === l.id ? 'Flying' : 'Owned') : COIN + fmt(l.cost)}</small></button>`; }).join('')}</div></div>`);
  }
  settings(s: Save, vib: boolean, installable: boolean) {
    const r = (a: string, l: string, on: boolean) => `<div class="row"><span>${l}</span><button class="sw" role="switch" aria-checked="${on}" aria-label="${l}" data-a="${a}"></button></div>`;
    this.open(`${this.head('Settings')}${r('music', 'Music', s.music)}${r('sfx', 'Sound effects', s.sfx)}${vib ? r('haptics', 'Vibration', s.haptics) : ''}<div class="row"><span>Flights</span><b class="num">${s.flights}</b></div><div class="row"><span>Longest flight</span><b class="num">${dist(s.far)}</b></div>${installable ? `<div class="row"><span>Play full screen, offline</span><button data-a="install" style="color:var(--blue);font-weight:700">Install</button></div>` : ''}<button class="lnk" data-a="reset">Erase all progress</button>`);
  }
  confirmReset() { this.$.body.querySelector('.lnk')!.outerHTML = '<div class="row" style="border:0"><span>Erase cash, planes and routes?</span><button class="lnk" style="padding:0" data-a="reset">Yes, erase</button></div>'; }
  paused() { this.open(`<header><h2>Paused</h2></header><button class="big" data-a="resume">Keep flying</button><button class="lnk" style="text-align:center" data-a="quit">End flight (lose its pay)</button>`); }
  install(ios: boolean) {
    this.open(`${this.head('Install Airmail')}<p class="lead">It gets its own icon, runs full screen and works with no signal.</p><ol class="steps">${ios ? `<li><span>In Safari, tap Share ${ICON.share} (on newer iPhones it’s inside the ••• button)</span></li><li><span>Scroll down and tap <b>Add to Home Screen</b></span></li><li><span>Keep <b>Open as Web App</b> on, then tap <b>Add</b></span></li>` : `<li><span>Open your browser menu (⋮)</span></li><li><span>Tap <b>Install app</b> or <b>Add to Home screen</b></span></li>`}</ol>${ios ? '<p class="lead" style="margin:0">Do this before you get far: the installed app keeps its own save.</p>' : ''}`);
  }
}
