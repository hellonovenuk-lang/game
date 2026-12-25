import './style.css';
import { LIVERIES, MODULES, TIERS, UPGRADES, UpgradeId, biomeOf, isBoss, upgradeCost } from './core/data';
import { Sim, rollModules } from './core/sim';
import { steer } from './core/bot';
import { View } from './view/view';
import { Act, UI } from './ui';
import { Sound } from './audio';
import * as disk from './save';

const DEV = import.meta.env.DEV, Q = new URLSearchParams(DEV ? location.search : '');
let save = disk.load(); if (Q.has('level')) save.level = +Q.get('level')!; if (Q.has('up')) for (const u of UPGRADES) save.upgrades[u.id] = +Q.get('up')!; if (Q.has('coins')) save.coins = +Q.get('coins')!;
const snd = new Sound(); snd.sfxOn = save.sfx; snd.musicOn = save.music;
let view: View, ui: UI, sim: Sim, mode: 'home' | 'run' | 'ending' | 'results' = 'home', paused = false, slow = 0, endWait = 0, tipT = 0, settled = false;
const persist = () => { if (!DEV || !Q.size) disk.store(save); };
const buzz = (p: number | number[]) => { if (save.haptics) navigator.vibrate?.(p); };

// ---- Installing -----------------------------------------------------------
const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let prompt: any = null, installed = standalone;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; if (mode === 'home') refresh(); });
addEventListener('appinstalled', () => { installed = true; prompt = null; if (mode === 'home') refresh(); });
const canInstall = () => !installed && (!!prompt || navigator.maxTouchPoints > 0);

const fresh = () => new Sim(save.level, { upgrades: save.upgrades, modules: save.modules }, save.attempt);
const refresh = (u?: UpgradeId) => ui.home(save, canInstall(), u);
function goHome() {
  mode = 'home'; paused = false; slow = 0; sim = fresh(); view.begin(sim, save.level); ui.show('home'); refresh(); snd.mood(biomeOf(save.level), 0);
  if (save.pendingPick) { const ids = rollModules(save.modules); if (ids.length) ui.pick(save, ids); else { save.pendingPick = false; persist(); } }
}
function start() { sim = fresh(); view.begin(sim, save.level); mode = 'run'; settled = false; ui.startRun(sim); ui.show('hud'); snd.mood(biomeOf(save.level), 1); if (save.runs === 0 && save.level === 1) { ui.tip('Shoot a gate to grow its number'); tipT = 4.2; } }
/** Bank the run as soon as it ends, so closing the app on the results screen loses nothing. */
function settle() {
  if (settled) return; settled = true; const win = sim.win, boss = sim.level.boss, mult = win ? sim.mult : 1, total = Math.round(sim.coins * mult), level = save.level;
  const best = win && !boss && save.runs > 0 && mult > (save.best.mult ?? 0); if (win && !boss) save.best.mult = Math.max(save.best.mult ?? 0, mult);
  save.coins += total; save.runs++; save.topYear = Math.max(save.topYear, sim.year); save.seen = Math.max(save.seen, sim.tier);
  if (win) { save.level++; save.attempt = 0; if (boss) save.pendingPick = MODULES.some(m => (save.modules[m.id] ?? 0) < m.max); } else save.attempt++;
  persist(); result = { win, boss, level, base: Math.round(sim.coins), mult, total, year: sim.year, best, tier: sim.tier };
}
let result: Parameters<UI['results']>[0];

function act(a: Act) {
  snd.unlock(); const [k, id] = a.split(':'); if (k !== 'up' && k !== 'liv') snd.ui();
  switch (k) {
    case 'up': { const u = UPGRADES.find(x => x.id === id)!, c = upgradeCost(u, save.upgrades[u.id]); if (c > save.coins) return; save.coins -= c; save.upgrades[u.id]++; persist(); snd.buy(); buzz(12); sim = fresh(); view.begin(sim, save.level); view.fx.ring(0, 0, 0, 4, '#ffe14d', 0.5); view.fx.burst(0, 0, 0, ['#ffe14d', '#ffffff'], 14, 7, 0.3, 0.6); refresh(u.id); break; }
    case 'liv': { const l = LIVERIES.find(x => x.id === id)!; if (!save.owned.includes(l.id)) { if (l.cost > save.coins) return; save.coins -= l.cost; save.owned.push(l.id); snd.buy(); } else snd.ui(); save.livery = l.id; persist(); view.setLivery(l); ui.portraits = view.portraits(); refresh(); const sc = document.querySelector('.scroll')?.scrollTop ?? 0; ui.hangar(save); document.querySelector('.scroll')!.scrollTop = sc; break; }
    case 'pick': { const m = id as (typeof MODULES)[number]['id']; if (!save.pendingPick) return; save.pendingPick = false; save.modules[m] = (save.modules[m] ?? 0) + 1; persist(); snd.evolve(); ui.closeSheet(); sim = fresh(); view.begin(sim, save.level); refresh(); break; }
    case 'hangar': ui.hangar(save); break; case 'modules': ui.modules(save); break; case 'settings': ui.settings(save, !!navigator.vibrate && !ios, canInstall()); break;
    case 'close': ui.closeSheet(); break; case 'pause': if (mode === 'run') { paused = true; ui.paused(); } break; case 'resume': paused = false; ui.closeSheet(); break; case 'quit': goHome(); break;
    case 'continue': goHome(); break;
    case 'music': case 'sfx': case 'haptics': save[k] = !save[k]; snd.musicOn = save.music; snd.sfxOn = save.sfx; snd.apply(); persist(); document.querySelector(`[data-a=${k}]`)!.setAttribute('aria-checked', String(save[k])); break;
    case 'reset': if (document.querySelector('.lnk')?.textContent === 'Erase all progress') ui.confirmReset(); else { disk.wipe(); save = disk.blank(); view.setLivery(LIVERIES[0]); ui.portraits = view.portraits(); goHome(); } break;
    case 'install': if (prompt) { prompt.prompt(); prompt.userChoice.finally(() => { prompt = null; refresh(); }); } else ui.install(ios); break;
  }
}

function events() {
  let shots = 0, hits = 0;
  for (const e of sim.events) {
    view.react(e, sim);
    switch (e.t) {
      case 'shoot': if (!shots++) snd.shoot(sim.tier, e.big); break; case 'hit': if (!hits++) snd.hit(); break;
      case 'gateHit': snd.tick(e.g.gained / e.g.cap); if (e.flipped) { snd.unlockGate(); buzz(15); } break; case 'unlock': snd.unlockGate(); buzz(25); break;
      case 'gate': snd.gate(e.good, e.streak); buzz(e.good ? 18 : [30, 30, 40]); if (!e.good) ui.hurt(); if (save.runs === 0 && tipT <= 0 && sim.d < 75) { ui.tip('Red gates hurt. Shoot them until they turn blue'); tipT = 4; } break;
      case 'evolve': if (e.to > e.from) { const T = TIERS[e.to], isNew = e.to > save.seen; save.seen = Math.max(save.seen, e.to); ui.banner(isNew ? 'New aircraft!' : String(T.year), T.name, T.blurb); ui.white(); snd.evolve(); buzz([20, 40, 60]); slow = 0.42; } else snd.lose(); break;
      case 'break': snd.boom(e.e.kind === 'crate' ? 0.5 : 0.3); buzz(10); break; case 'crash': snd.boom(1); buzz(70); if (!e.blocked) ui.hurt(); break;
      case 'coin': snd.coin(); ui.bump(); break; case 'wing': snd.unlockGate(); buzz(30); break;
      case 'gauntlet': ui.gauntlet(); ui.banner('Final run', 'Smash through!', 'The further you get, the bigger the multiplier'); snd.mood(biomeOf(save.level), 2); break;
      case 'row': ui.multi(e.mult); snd.row(e.row); break;
      case 'boss': ui.bossMode(save.level); ui.banner('Warning', 'Boss fight', 'Dodge the red lanes. Three hits and you’re down'); snd.mood(biomeOf(save.level), 2); snd.warn(); break;
      case 'warn': snd.warn(); break; case 'beam': snd.beam(); buzz(40); break; case 'rage': snd.beam(); break; case 'bossDead': slow = 1; snd.boom(1.6); buzz([60, 40, 60, 40, 200]); break;
      case 'end': mode = 'ending'; endWait = !e.win ? 1.5 : sim.level.boss ? 2.9 : 1.25; if (!sim.level.boss) slow = 0.35; settle(); ui.tip(''); snd.mood(biomeOf(result.level), 0); if (e.win) snd.win(); else snd.lose(); break;
    }
  }
  sim.events.length = 0;
}

let last = 0, bossBooms = 0;
function loop(now: number) {
  requestAnimationFrame(loop); const real = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
  if (paused) return;
  slow = Math.max(0, slow - real); const dt = real * (slow > 0 ? 0.3 : 1);
  if (mode === 'run') { if (Q.has('bot')) steer(sim); sim.step(dt); events(); if ((mode as string) === 'run') ui.hud(sim); }
  else if (mode === 'ending') { endWait -= dt; if (sim.level.boss && sim.win && (bossBooms -= dt) < 0 && endWait > 1.2) { bossBooms = 0.16; snd.boom(0.7); } ui.hud(sim); if (endWait <= 0) { mode = 'results'; ui.results(result); } }
  if (tipT > 0 && (tipT -= dt) <= 0) ui.tip('');
  view.frame(sim, dt, real, mode === 'home');
}

// ---- Input: relative drag anywhere, so thumbs never cover the plane --------
let px = 0, drag = -1; const stage = document.getElementById('stage') as HTMLCanvasElement;
stage.addEventListener('pointerdown', e => { snd.unlock(); if (ui.sheetOpen) return; if (mode === 'home') start(); if (mode !== 'run') return; drag = e.pointerId; px = e.clientX; stage.setPointerCapture?.(e.pointerId); });
stage.addEventListener('pointermove', e => { if (e.pointerId !== drag || mode !== 'run') return; sim.tx = Math.max(-3.7, Math.min(3.7, sim.tx + (e.clientX - px) * (10.5 / Math.min(innerWidth, 520)))); px = e.clientX; });
for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, e => { if ((e as PointerEvent).pointerId === drag) drag = -1; });
const keys = new Set<string>(); addEventListener('keydown', e => { keys.add(e.key); if (e.key === ' ' && mode === 'home' && !ui.sheetOpen && document.activeElement === document.body) start(); if (e.key === 'Escape' && mode === 'run') act(paused ? 'resume' : 'pause'); }); addEventListener('keyup', e => keys.delete(e.key));
setInterval(() => { if (mode !== 'run' || paused) return; const v = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0); if (v) sim.tx = Math.max(-3.7, Math.min(3.7, sim.tx + v * 0.2)); }, 16);
for (const n of ['touchmove', 'gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(n, e => { if (!(e.target as HTMLElement).closest?.('.scroll')) e.preventDefault(); }, { passive: false });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'run' && !paused) { paused = true; ui.paused(); } snd.suspend(); } else if (snd.ctx) snd.unlock(); });
document.addEventListener('pointerup', () => snd.unlock());

async function boot() {
  await Promise.all([document.fonts.load('60px "Lilita One"', 'A0'), document.fonts.load('600 14px Rubik')]).catch(() => {});
  ui = new UI(document.getElementById('ui')!, act);
  try { view = new View(stage); } catch { document.querySelector('#boot b')!.textContent = 'This device can’t show 3D graphics'; return; }
  view.setLivery(LIVERIES.find(l => l.id === save.livery) ?? LIVERIES[0]); ui.portraits = view.portraits(); goHome(); if (Q.has('go')) start();
  if (DEV) Object.assign(window, { G: { get sim() { return sim; }, get save() { return save; }, view, ui, act, ff: (t: number) => { while (mode === 'run' && sim.t < t) { steer(sim); sim.step(1 / 30); events(); } slow = 0; }, get mode() { return mode; } } });
  requestAnimationFrame(loop); setTimeout(() => document.getElementById('boot')!.classList.add('off'), 120);
  navigator.storage?.persist?.().catch(() => {}); if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js');
}
void isBoss; boot();
