import './style.css';
import { LIVERIES, TIERS, UPGRADES, UpgradeId, biomeOf, tierFor, upgradeCost } from './core/data';
import { Flight } from './core/sim';
import { fly } from './core/bot';
import { View } from './view/view';
import { UI } from './ui';
import { Sound } from './audio';
import * as disk from './save';

const DEV = import.meta.env.DEV, Q = new URLSearchParams(DEV ? location.search : '');
let save = disk.load(); if (Q.has('route')) save.route = +Q.get('route')!; if (Q.has('up')) for (const u of UPGRADES) save.up[u.id] = +Q.get('up')!; if (Q.has('cash')) save.cash = +Q.get('cash')!; if (Q.has('best')) save.best = +Q.get('best')!;
const snd = new Sound(); snd.sfxOn = save.sfx; snd.musicOn = save.music;
let view: View, ui: UI, sim: Flight, mode: 'home' | 'run' | 'ending' | 'results' = 'home', paused = false, endWait = 0, tips: string[] = [], tipT = 0, needleT = 0, warp = 1, result: Parameters<UI['results']>[0];
const persist = () => { if (!DEV || !Q.size) disk.store(save); };
const buzz = (p: number | number[]) => { if (save.haptics) navigator.vibrate?.(p); };

// ---- Installing -----------------------------------------------------------
const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let prompt: any = null, installed = standalone;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; if (mode === 'home') refresh(); });
addEventListener('appinstalled', () => { installed = true; prompt = null; if (mode === 'home') refresh(); });
const canInstall = () => !installed && (!!prompt || navigator.maxTouchPoints > 0);

const refresh = (u?: UpgradeId) => ui.home(save, canInstall(), u);
const fresh = () => { sim = new Flight(save.route, { ...save.up }, save.best, save.attempt); };
function goHome() { mode = 'home'; paused = false; fresh(); view.begin(sim); ui.show('home'); refresh(); snd.mood(biomeOf(save.route), 0); }
const needle = () => Math.sin(needleT * 3.1);
function launch() {
  const q = 1 - Math.abs(needle()), good = q > 0.9; mode = 'run'; sim.launch(good ? 1 : q * 0.9); ui.startRun(sim); ui.show('hud'); snd.mood(biomeOf(save.route), 1); snd.launch(q); buzz(good ? [30, 30, 60] : 30);
  ui.banner('Launch', good ? 'Perfect!' : q > 0.65 ? 'Great!' : q > 0.35 ? 'Good' : 'Weak'); if (good) ui.white();
  tips = save.flights === 0 ? ['Drag to steer: up, down, left, right', 'Follow the coins and grab green fuel', 'Out of fuel? Glide, and dive to regain speed'] : save.flights === 2 ? ['Swipe fast sideways for a barrel roll'] : []; tipT = 1.4; tip = false;
}
let tip = false;
/** Bank the flight as soon as it ends, so closing the app on the results screen loses nothing. */
function settle() {
  const s = sim, len = s.route.length, d = Math.max(0, Math.min(s.d, len)), total = Math.round(s.total), prev = save.best, best = !s.arrived && d > prev && save.flights > 0; result = { arrived: s.arrived, route: save.route, d, len, base: Math.round(s.cash), mult: s.mult, total, best, prev, tier: s.tier };
  save.cash += total; save.flights++; save.attempt++; save.far = Math.max(save.far, d); if (s.arrived) { save.route++; save.best = 0; save.attempt = 0; } else save.best = Math.max(prev, d); persist();
}

function act(a: string) {
  snd.unlock(); const [k, id] = a.split(':'); if (k !== 'up' && k !== 'liv') snd.ui();
  switch (k) {
    case 'up': {
      if (mode !== 'home') return; const u = UPGRADES.find(x => x.id === id)!, c = upgradeCost(u, save.up[u.id]); if (c > save.cash) return; const t0 = tierFor(save.up); save.cash -= c; save.up[u.id]++; persist(); buzz(12); fresh(); const t1 = tierFor(save.up);
      if (t1 > t0) { view.evolve(t1); ui.white(); ui.banner('New aircraft!', TIERS[t1].name, TIERS[t1].blurb); snd.evolve(); buzz([20, 40, 60]); } else { snd.buy(); view.sparkle(); } refresh(u.id); break;
    }
    case 'liv': { const l = LIVERIES.find(x => x.id === id)!; if (!save.owned.includes(l.id)) { if (l.cost > save.cash) return; save.cash -= l.cost; save.owned.push(l.id); snd.buy(); } else snd.ui(); save.livery = l.id; persist(); view.setLivery(l); ui.portraits = view.portraits(); refresh(); const top = document.querySelector('.scroll')?.scrollTop ?? 0; ui.hangar(save); document.querySelector('.scroll')!.scrollTop = top; break; }
    case 'hangar': ui.hangar(save); break; case 'settings': ui.settings(save, !!navigator.vibrate && !ios, canInstall()); break;
    case 'close': ui.closeSheet(); break; case 'pause': pause(); break; case 'resume': paused = false; ui.closeSheet(); break; case 'quit': case 'continue': goHome(); break;
    case 'music': case 'sfx': case 'haptics': save[k] = !save[k]; snd.musicOn = save.music; snd.sfxOn = save.sfx; snd.apply(); persist(); document.querySelector(`[data-a=${k}]`)!.setAttribute('aria-checked', String(save[k])); break;
    case 'reset': if (document.querySelector('.lnk')?.textContent === 'Erase all progress') ui.confirmReset(); else { disk.wipe(); save = disk.blank(); view.setLivery(LIVERIES[0]); ui.portraits = view.portraits(); goHome(); } break;
    case 'install': if (prompt) { prompt.prompt(); prompt.userChoice.finally(() => { prompt = null; refresh(); }); } else ui.install(ios); break;
  }
}
function pause() { if (mode !== 'run' || paused) return; paused = true; letGo(); snd.flight(0, 0, 0, false); ui.paused(); }

function events() {
  for (const e of sim.events) {
    view.react(e, sim);
    switch (e.t) {
      case 'item': { const k = e.i.kind; if (k === 'coin') { snd.coin(); ui.bump(); buzz(8); } else if (k === 'fuel') { snd.unlockGate(); buzz(25); } else if (k === 'turbo') { snd.turbo(); buzz([20, 20, 60]); } else { snd.pop(); ui.bump(); buzz(20); } break; }
      case 'low': snd.warn(); break; case 'empty': if (save.flights > 0) ui.tip('Out of fuel. Glide!'); tipT = 1.6; tip = true; break;
      case 'skip': snd.splash(); buzz(35); break; case 'bump': snd.boom(e.hard); buzz(60); if (e.hard > 0.5) ui.hurt(); break; case 'near': snd.whoosh(); buzz(15); break; case 'roll': snd.whoosh(); break; case 'skim': snd.coin(); break;
      case 'arrive': snd.mood(biomeOf(save.route), 2); ui.banner('Final approach', 'Land it!', 'Touch down as far along the runway as you can'); snd.win(); break; case 'touchdown': snd.splash(); buzz(40); break; case 'strip': snd.row(e.i * 2); break; case 'best': snd.unlockGate(); break;
      case 'end': mode = 'ending'; endWait = e.arrived ? 1.9 : 1.3; warp = 0.45; letGo(); settle(); ui.tip(''); snd.mood(biomeOf(result.route), 0); if (e.arrived) snd.win(); else { snd.splash(); snd.lose(); } break;
    }
  }
  sim.events.length = 0;
}

let last = 0;
function loop(now: number) {
  requestAnimationFrame(loop); const real = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; if (paused) return; warp += (1 - warp) * Math.min(1, real * 1.6); const dt = real * warp;
  if (mode === 'home') { needleT += real; ui.needle(needle()); }
  else if (mode === 'run') { if (Q.has('bot')) fly(sim); else keyboard(); sim.step(dt); events(); if ((mode as string) === 'run') ui.hud(sim); if ((tipT -= real) <= 0) { if (tip) { ui.tip(''); tip = false; tipT = 0.7; } else if (tips.length) { ui.tip(tips.shift()!); tip = true; tipT = 3.4; } } }
  else if (mode === 'ending' && (endWait -= real) <= 0) { mode = 'results'; ui.results(result); }
  snd.flight(sim.v, sim.burning ? 1 : 0, sim.tier, mode === 'run'); view.frame(sim, dt, real, mode === 'home');
}

// ---- Input: a floating stick appears wherever the thumb lands --------------
const REACH = 62; let ox = 0, oy = 0, drag = -1, hist: { x: number; t: number }[] = []; const stage = document.getElementById('stage') as HTMLCanvasElement;
function letGo() { drag = -1; sim.sx = sim.sy = 0; ui.unstick(); }
const shape = (v: number) => Math.sign(v) * Math.pow(Math.min(1, Math.abs(v)), 1.25);
stage.addEventListener('pointerdown', e => { snd.unlock(); if (ui.sheetOpen) return; if (mode === 'home') { launch(); } if (mode !== 'run' || drag >= 0) return; drag = e.pointerId; ox = e.clientX; oy = e.clientY; hist = [{ x: ox, t: e.timeStamp }]; stage.setPointerCapture?.(e.pointerId); ui.stick(ox, oy, 0, 0); });
stage.addEventListener('pointermove', e => {
  if (e.pointerId !== drag || mode !== 'run' || paused) return; let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy);
  if (l > REACH) { ox += dx * (1 - REACH / l); oy += dy * (1 - REACH / l); dx *= REACH / l; dy *= REACH / l; } // the stick follows a wandering thumb
  sim.sx = shape(dx / REACH); sim.sy = shape(-dy / REACH); ui.stick(ox, oy, dx, dy);
  hist.push({ x: e.clientX, t: e.timeStamp }); while (hist.length > 1 && e.timeStamp - hist[0].t > 110) hist.shift(); const sweep = e.clientX - hist[0].x; if (Math.abs(sweep) > 85) { sim.barrel(Math.sign(sweep)); hist = [{ x: e.clientX, t: e.timeStamp }]; }
});
for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, e => { if ((e as PointerEvent).pointerId === drag) letGo(); });
const keys = new Set<string>(); let keyed = false; addEventListener('keydown', e => { keys.add(e.key); if (e.key === ' ' && mode === 'home' && !ui.sheetOpen && document.activeElement === document.body) launch(); if (e.key === 'Escape') act(paused ? 'resume' : 'pause'); if (e.key === 'q' || e.key === 'e') sim.barrel(e.key === 'e' ? 1 : -1); }); addEventListener('keyup', e => keys.delete(e.key));
function keyboard() { const h = (a: string, b: string) => (keys.has(a) || keys.has(b) ? 1 : 0), x = h('ArrowRight', 'd') - h('ArrowLeft', 'a'), y = h('ArrowUp', 'w') - h('ArrowDown', 's'); if (x || y || keyed) { sim.sx = x; sim.sy = y; keyed = !!(x || y); } }
for (const n of ['touchmove', 'gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(n, e => { if (!(e.target as HTMLElement).closest?.('.scroll')) e.preventDefault(); }, { passive: false });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); snd.suspend(); } else if (snd.ctx) snd.unlock(); });
document.addEventListener('pointerup', () => snd.unlock());

async function boot() {
  await Promise.all([document.fonts.load('60px "Lilita One"', 'A0'), document.fonts.load('600 14px Rubik')]).catch(() => {});
  ui = new UI(document.getElementById('ui')!, act);
  try { view = new View(stage); } catch { document.querySelector('#boot b')!.textContent = 'This device can’t show 3D graphics'; return; }
  view.setLivery(LIVERIES.find(l => l.id === save.livery) ?? LIVERIES[0]); ui.portraits = view.portraits(); goHome();
  if (DEV) { Object.assign(window, { G: { get sim() { return sim; }, get save() { return save; }, view, ui, act, launch, ff: (t: number) => { while (mode === 'run' && sim.t < t) { fly(sim); sim.step(1 / 30); events(); } warp = 1; }, get mode() { return mode; } } }); if (Q.has('go')) launch(); }
  requestAnimationFrame(loop); setTimeout(() => document.getElementById('boot')!.classList.add('off'), 120);
  navigator.storage?.persist?.().catch(() => {}); if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js');
}
boot();
