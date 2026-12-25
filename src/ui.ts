import { BIOMES, BOSSES, LIVERIES, MODULES, ModuleId, TIERS, UPGRADES, UpgradeId, biomeOf, bossKind, fmt, isBoss, shotsPerSecond, tierOf, upgradeCost } from './core/data';
import type { Sim } from './core/sim';
import type { Save } from './save';

const P = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
export const ICON: Record<string, string> = {
  year: P('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1.5 10.4 4 2.4-1.5 2.5-5.5-3.3V6h3v6.4Z'), rate: P('M13.5 1 4 14h6.5L9 23l11-14h-7L13.5 1Z'), power: P('m12 1 2.6 5.8L21 4.5l-2.3 6.1L23 14l-6 1.6.4 6.4L12 18.6 6.6 22l.4-6.4L1 14l4.3-3.4L3 4.500l6.400 2.300L12 1Z'), income: P('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 4 4.500 10.500L12 14.200l-4.500 2.300L12 6Z'), range: P('M2 10.500h13V5l8 7-8 7v-5.500H2v-3Z'),
  hangar: P('M12 3 1 9v12h4v-9h14v9h4V9L12 3Zm-1 11 1-1 1 1v2l4 2v1.500l-4-.7V21h-2v-2.200l-4 .7V18l4-2v-2Z'), mods: P('M10 2h4v4h2a2 2 0 0 1 2 2v2h4v4h-4v2a2 2 0 0 1-2 2h-2v4h-4v-4H8a2 2 0 0 1-2-2v-2H2v-4h4V8a2 2 0 0 1 2-2h2V2Z'), gear: P('m13.800 2 .6 2.700 1.800.8 2.400-1.500 2.500 2.600-1.500 2.400.7 1.700 2.700.6v3.500l-2.700.6-.7 1.800 1.500 2.300-2.500 2.500-2.400-1.500-1.800.8-.6 2.700h-3.600l-.6-2.700-1.800-.8L5.400 22l-2.500-2.500 1.500-2.300-.7-1.800-2.700-.6v-3.500l2.700-.6.7-1.800-1.500-2.300L5.400 4l2.400 1.500 1.800-.8.6-2.700h3.600ZM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7Z'),
  close: P('m5.500 3 6.500 6.500L18.500 3 21 5.500 14.500 12l6.500 6.500-2.500 2.500-6.500-6.500L5.500 21 3 18.500 9.500 12 3 5.500 5.500 3Z'), pause: P('M5 3h5v18H5V3Zm9 0h5v18h-5V3Z'), heart: P('M12 21 3 12a5.700 5.700 0 0 1 9-7 5.700 5.700 0 0 1 9 7l-9 9Z'), hand: P('M9 2a2 2 0 0 1 2 2v6l1-.3a2 2 0 0 1 2.300.8 2 2 0 0 1 2.700.7 2 2 0 0 1 3 1.800V17a6 6 0 0 1-6 6h-2a6 6 0 0 1-4.600-2.200L3 15.500a1.800 1.800 0 0 1 2.600-2.500L7 14.300V4a2 2 0 0 1 2-2Z'), phone: P('M7 1h10a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2Zm4 5v6H8l4 4.500 4-4.500h-3V6h-2Z'), share: P('M12 1 7 6l1.500 1.500L11 5v10h2V5l2.500 2.500L17 6l-5-5ZM4 9h4v2H6v10h12V11h-2V9h4v14H4V9Z'),
  escort: P('m12 1 3 7 4 3v2l-4-1v3l2 2v1l-5-1-5 1v-1l2-2v-3l-4 1v-2l4-3 3-7ZM4 16l2 4H2l2-4Zm16 0 2 4h-4l2-4Z'), pierce: P('M1 10.500h14V7l8 5-8 5v-3.500H1v-3ZM6 4h2v4H6V4Zm0 12h2v4H6v-4Zm5-12h2v4h-2V4Zm0 12h2v4h-2v-4Z'), magnet: P('M3 3h6v9a3 3 0 0 0 6 0V3h6v9a9 9 0 0 1-18 0V3Zm0 4h6V5H3v2Zm12 0h6V5h-6v2Z'), crasher: P('M2 3h20v4h-2v14h-4V7H8v14H4V7H2V3Zm9 7h2v3h3v2h-3v3h-2v-3H8v-2h3v-3Z'), overcharge: P('M7 5h10a2 2 0 0 1 2 2v2h2v6h-2v2a2 2 0 0 1-2 2H7a5 5 0 0 1-5-5v-4a5 5 0 0 1 5-5Zm5 2-5 6h4l-1 4 5-6h-4l1-4Z'), armor: P('m12 1 9 3.500V12c0 5-4 9-9 11-5-2-9-6-9-11V4.500L12 1Zm0 4v13c3-1.500 5-3.500 5-6V7l-5-2Z'), bounty: P('M4 8h16v13H4V8Zm-1-4h18v3H3V4Zm8 6v2H9v5h4v1H9v1h2v1h2v-1h2v-4h-4v-1h4v-2h-2v-1h-2Z'), missile: P('M22 2c-5 0-9 2-12 6L5 9l-3 4 4 .5L10.500 18l.5 4 4-3 1-5c4-3 6-7 6-12Zm-7 5a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM5 16l3 3-5 2 2-5Z'),
};
const COIN = '<i class="coin"></i>';
export type Act = 'hangar' | 'modules' | 'settings' | 'close' | 'pause' | 'resume' | 'quit' | 'continue' | 'install' | 'sfx' | 'music' | 'haptics' | 'reset' | `up:${UpgradeId}` | `liv:${string}` | `pick:${ModuleId}`;
export type Screen = 'home' | 'hud' | 'sheet' | 'results';

export class UI {
  private $: Record<string, HTMLElement> = {}; private last: Record<string, string> = {}; portraits: string[] = []; screen: Screen = 'home'; sheetOpen = false;
  constructor(private root: HTMLElement, private act: (a: Act) => void) {
    root.innerHTML = `
    <section class="screen" data-r="hud"><div class="top"><span class="pill num" data-r="run">${COIN}<b data-r="runv" class="num">0</b></span><button class="ib" data-a="pause" aria-label="Pause">${ICON.pause}</button></div>
      <div class="prog"><div class="bar"><i data-r="lp"></i></div><div class="d" data-r="lvl"></div></div>
      <div class="evo"><div class="m"><div><span data-r="en"></span><span class="num" data-r="ey"></span></div><div class="bar"><i data-r="ep"></i></div></div><img data-r="ei" alt=""></div>
      <div class="hudboss"><div class="d" data-r="bn"></div><div class="bar"><i data-r="bp"></i></div><div class="hearts" data-r="hearts"></div></div>
      <div class="multi d" data-r="multi"></div><div class="ban" data-r="ban"></div><div class="tip" data-r="tip"></div>
      <div class="stats num"><div data-r="s-rate" title="Fire rate">${ICON.rate}<span></span></div><div data-r="s-range" title="Range">${ICON.range}<span></span></div><div data-r="s-power" title="Power">${ICON.power}<span></span></div></div></section>
    <section class="screen" data-r="home"><div class="top"><span class="pill">${COIN}<b class="num" data-r="bank"></b></span></div><div class="side"><button class="ib" data-a="modules" aria-label="Modules">${ICON.mods}</button><button class="ib" data-a="hangar" aria-label="Hangar">${ICON.hangar}</button><button class="ib" data-a="settings" aria-label="Settings">${ICON.gear}</button></div>
      <div class="logo"><h1><span>GATE</span><span class="r">CRASH</span></h1><div class="where" data-r="where"></div></div>
      <div class="drag"><div class="rail">${ICON.hand}</div><div class="d">Drag to fly</div></div><button class="install" data-a="install" data-r="inst">${ICON.phone}Install the app</button>
      <div class="tray"><div class="cards" data-r="cards"></div></div></section>
    <section class="screen veil res" data-r="results"><div class="letter" data-r="letter"></div></section>
    <section class="screen veil hit" data-r="sheet"><div class="sheet hit" data-r="body"></div></section><div id="hurt"></div><div id="white"></div>`;
    root.querySelectorAll<HTMLElement>('[data-r]').forEach(e => (this.$[e.dataset.r!] = e));
    root.addEventListener('click', e => { const t = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (t && !(t as HTMLButtonElement).disabled) this.act(t.dataset.a as Act); });
  }
  show(s: Screen) { this.screen = s; for (const k of ['home', 'hud', 'results']) this.$[k].classList.toggle('on', k === s); this.closeSheet(); }
  closeSheet() { this.sheetOpen = false; this.$.sheet.classList.remove('on'); }
  private open(html: string, cls = '') { this.sheetOpen = true; this.$.body.className = 'sheet hit ' + cls; this.$.body.innerHTML = html; this.$.sheet.classList.add('on'); }
  private set(k: string, v: string) { if (this.last[k] !== v) { this.last[k] = v; this.$[k].textContent = v; } }
  private scale(k: string, v: number) { const s = v.toFixed(3); if (this.last[k] !== s) { this.last[k] = s; this.$[k].style.transform = `scaleX(${s})`; } }
  private re(e: HTMLElement, c: string) { e.classList.remove('up', 'down', 'go', 'bump', 'got'); void e.offsetWidth; e.classList.add(c); }

  home(s: Save, installable: boolean, fresh?: UpgradeId) {
    this.set('bank', fmt(s.coins)); const boss = isBoss(s.level), pos = (s.level - 1) % 5;
    this.$.where.innerHTML = `<b>Level ${s.level}</b><span>${boss ? BOSSES[bossKind(s.level)] : BIOMES[biomeOf(s.level)]}</span><span class="pips">${[0, 1, 2, 3, 4].map(i => `<i class="${i < pos ? 'x' : i === pos ? 'now' : ''} ${i === 4 ? 'boss' : ''}"></i>`).join('')}</span>`;
    this.$.cards.innerHTML = UPGRADES.map(u => { const n = s.upgrades[u.id], c = upgradeCost(u, n); return `<button class="card" data-a="up:${u.id}" ${c > s.coins ? 'disabled' : ''} aria-label="Upgrade ${u.name}, cost ${c}">${ICON[u.id]}<span class="n">${u.name}</span><span class="v num">${u.desc(n)}</span><span class="cost num">${COIN}${fmt(c)}</span></button>`; }).join('');
    if (fresh) this.re(this.$.cards.children[UPGRADES.findIndex(u => u.id === fresh)] as HTMLElement, 'got');
    this.$.inst.style.display = installable ? '' : 'none';
  }
  startRun(sim: Sim) { this.last = {}; this.$.hud.classList.remove('isboss', 'gaunt'); this.set('lvl', 'Level ' + sim.level.n); this.$.ban.classList.remove('go'); this.tip(''); this.hud(sim); }
  hud(s: Sim) {
    this.set('runv', fmt(s.coins)); this.scale('lp', s.progress);
    const t = tierOf(s.year), nx = TIERS[t + 1]; this.set('en', TIERS[t].name); this.set('ey', nx ? String(nx.year) : 'MAX'); this.scale('ep', nx ? (s.year - TIERS[t].year) / (nx.year - TIERS[t].year) : 1);
    const src = this.portraits[Math.min(11, t + 1)]; if (src && this.last.ei !== src) { this.last.ei = src; (this.$.ei as HTMLImageElement).src = src; }
    for (const [k, v] of [['s-rate', shotsPerSecond(s.rate).toFixed(1)], ['s-range', String(Math.round(s.reach))], ['s-power', fmt(s.power)]]) { if (this.last[k] !== v) { const first = this.last[k] === undefined, up = parseFloat(v) > parseFloat(this.last[k]); this.last[k] = v; this.$[k].querySelector('span')!.textContent = v; if (!first) this.re(this.$[k], up ? 'up' : 'down'); } }
    if (s.boss) { this.scale('bp', Math.max(0, s.boss.hp / s.boss.max)); const h = String(s.hearts); if (this.last.hearts !== h) { this.last.hearts = h; this.$.hearts.innerHTML = [1, 2, 3].map(i => ICON.heart.replace('<svg', `<svg class="${i > s.hearts ? 'off' : ''}"`)).join(''); } }
  }
  bump() { this.re(this.$.run, 'bump'); }
  bossMode(level: number) { this.$.hud.classList.add('isboss'); this.set('bn', BOSSES[bossKind(level)]); }
  gauntlet() { this.$.hud.classList.add('gaunt'); this.set('multi', '×1'); }
  multi(m: number) { this.set('multi', '×' + m); this.re(this.$.multi, 'bump'); }
  banner(small: string, big: string, sub = '') { this.$.ban.innerHTML = `<span class="y d">${small}</span><div class="d t">${big}</div>${sub ? `<p>${sub}</p>` : ''}`; this.re(this.$.ban, 'go'); }
  tip(s: string) { if (s) this.$.tip.innerHTML = `<span>${s}</span>`; this.$.tip.classList.toggle('on', !!s); }
  hurt() { this.re(this.root.querySelector('#hurt')!, 'go'); } white() { this.re(this.root.querySelector('#white')!, 'go'); }

  results(o: { win: boolean; boss: boolean; level: number; base: number; mult: number; total: number; year: number; best: boolean; tier: number }) {
    this.$.letter.innerHTML = `${o.best ? '<div class="mark d">NEW<br>BEST</div>' : ''}<h2>${!o.win ? 'Shot down' : o.boss ? 'Boss beaten!' : `Level ${o.level} clear`}</h2><img class="plane" src="${this.portraits[o.tier] ?? ''}" alt="${TIERS[o.tier].name}">
      <div class="line"><span>Reached</span><b>${o.year} · ${TIERS[o.tier].name}</b></div><div class="line"><span>Coins collected</span><b>${fmt(o.base)}</b></div>${o.win ? `<div class="line"><span>${o.boss ? 'Boss bonus' : 'Crash multiplier'}</span><b>×${o.mult}</b></div>` : '<p class="again">Spend these on upgrades and come back stronger.</p>'}
      <div class="tot num">${COIN}<span data-c>0</span></div><button class="big" data-a="continue">${o.win ? 'Collect' : 'Try again'}</button>`;
    this.show('results'); const el = this.$.letter.querySelector<HTMLElement>('[data-c]')!, t0 = performance.now(); let k = 0;
    const tick = () => { k = Math.min(1, (performance.now() - t0 - 250) / 900); el.textContent = fmt(o.total * Math.max(0, 1 - (1 - k) ** 3)); if (k < 1 && el.isConnected) requestAnimationFrame(tick); }; tick();
  }
  private head(t: string) { return `<header><h2>${t}</h2><button class="ib" data-a="close" aria-label="Close">${ICON.close}</button></header>`; }
  hangar(s: Save) {
    this.open(`${this.head('Hangar')}<div class="scroll"><div class="stamps">${TIERS.map((t, i) => `<div class="stamp ${i > s.seen ? 'no' : ''}"><div class="pic"><img src="${this.portraits[i]}" alt=""></div><div class="d">${i > s.seen ? '? ? ?' : t.name}</div><small>${t.year}</small></div>`).join('')}</div>
      <h2 class="sub">Paint shop</h2><div class="liv">${LIVERIES.map(l => { const own = s.owned.includes(l.id); return `<button data-a="liv:${l.id}" class="${s.livery === l.id ? 'sel' : ''}" ${!own && l.cost > s.coins ? 'disabled style="opacity:.55"' : ''}><i style="background:linear-gradient(115deg,${l.body} 58%,${l.accent} 58% 80%,${l.dark} 80%)"></i>${l.name}<small>${own ? (s.livery === l.id ? 'Flying' : 'Owned') : COIN + fmt(l.cost)}</small></button>`; }).join('')}</div></div>`);
  }
  private mod(id: ModuleId, n: number, next = false) { const m = MODULES.find(x => x.id === id)!, show = next ? n + 1 : Math.max(1, n); return `<span class="ic">${ICON[m.icon]}</span><span><span class="d">${m.name}</span><p>${m.desc(show)}</p><span class="lvl">${Array.from({ length: m.max }, (_, i) => `<i class="${i < n ? 'x' : next && i === n ? 'new' : ''}"></i>`).join('')}</span></span>`; }
  modules(s: Save) { this.open(`${this.head('Modules')}<p class="lead">Permanent upgrades. Beat a boss every 5 levels to choose one.</p><div class="scroll"><div class="mods">${MODULES.map(m => `<div class="mod ${s.modules[m.id] ? '' : 'no'}">${this.mod(m.id, s.modules[m.id] ?? 0)}</div>`).join('')}</div></div>`); }
  pick(s: Save, ids: ModuleId[]) { this.open(`<header><h2>Choose a module</h2></header><p class="lead">Yours to keep on every run.</p><div class="mods">${ids.map(id => `<button class="mod" data-a="pick:${id}">${this.mod(id, s.modules[id] ?? 0, true)}</button>`).join('')}</div>`, 'pick'); }
  settings(s: Save, vib: boolean, installable: boolean) {
    const r = (a: string, l: string, on: boolean) => `<div class="row"><span>${l}</span><button class="sw" role="switch" aria-checked="${on}" aria-label="${l}" data-a="${a}"></button></div>`;
    this.open(`${this.head('Settings')}${r('music', 'Music', s.music)}${r('sfx', 'Sound effects', s.sfx)}${vib ? r('haptics', 'Vibration', s.haptics) : ''}<div class="row"><span>Runs flown</span><b class="num">${s.runs}</b></div><div class="row"><span>Latest year reached</span><b class="num">${s.topYear}</b></div>${installable ? `<div class="row"><span>Play full screen, offline</span><button data-a="install" style="color:var(--blue);font-weight:700">Install</button></div>` : ''}<button class="lnk" data-a="reset">Erase all progress</button>`);
  }
  confirmReset() { this.$.body.querySelector('.lnk')!.outerHTML = '<div class="row" style="border:0"><span>Erase coins, upgrades and levels?</span><button class="lnk" style="padding:0" data-a="reset">Yes, erase</button></div>'; }
  paused() { this.open(`<header><h2>Paused</h2></header><button class="big" data-a="resume">Keep flying</button><button class="lnk" style="text-align:center" data-a="quit">Leave run (lose its coins)</button>`); }
  install(ios: boolean) {
    this.open(`${this.head('Install Gatecrash')}<p class="lead">It gets its own icon, runs full screen and works with no signal.</p><ol class="steps">${ios ? `<li><span>In Safari, tap Share ${ICON.share} (on newer iPhones it’s inside the ••• button)</span></li><li><span>Scroll down and tap <b>Add to Home Screen</b></span></li><li><span>Keep <b>Open as Web App</b> on, then tap <b>Add</b></span></li>` : `<li><span>Open your browser menu (⋮)</span></li><li><span>Tap <b>Install app</b> or <b>Add to Home screen</b></span></li>`}</ol>${ios ? '<p class="lead" style="margin:0">Do this before you get far: the installed app keeps its own save.</p>' : ''}`);
  }
}
