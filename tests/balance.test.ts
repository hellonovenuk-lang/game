import { describe, expect, it } from 'vitest';
import { MODULES, TIERS, UPGRADES, fmt, isBoss, tierOf, upgradeCost } from '../src/core/data';
import { Loadout, Sim, rollModules } from '../src/core/sim';
import { buildLevel } from '../src/core/level';
import { steer } from '../src/core/bot';

const fresh = (): Loadout => ({ upgrades: { year: 0, rate: 0, power: 0, income: 0 }, modules: {} });
export function play(n: number, load: Loadout, skill = 0.8, attempt = 0) {
  const s = new Sim(n, load, attempt); let k = 0;
  while (s.phase !== 'done' && s.t < 240) { if (k++ % 6 === 0) steer(s, skill); s.step(1 / 60); s.events.length = 0; }
  return s;
}
function career(levels: number, skill: number, log = false) {
  const load = fresh(); let bank = 0, bossFails = 0; const rows: any[] = [];
  for (let n = 1; n <= levels;) {
    const s = play(n, load, skill, bossFails);
    bank += s.coins * (s.win ? s.mult : 1);
    let bought = 0;
    for (;;) {
      const u = [...UPGRADES].sort((a, b) => upgradeCost(a, load.upgrades[a.id]) - upgradeCost(b, load.upgrades[b.id]))[0];
      const c = upgradeCost(u, load.upgrades[u.id]); if (c > bank) break;
      bank -= c; load.upgrades[u.id]++; bought++;
    }
    if (log) console.log(`L${n} t=${s.t.toFixed(0)}s yr=${s.year} tier=${s.tier} dps=${s.dps.toFixed(0)} wing=${s.wing} row=${s.row} hearts=${s.hearts} win=${s.win} coins=${fmt(s.coins * s.mult)} buys=${bought}`);
    rows.push({ n, s, bought });
    if (s.win) { if (isBoss(n)) { const m = rollModules(load.modules)[0]; if (m) load.modules[m] = (load.modules[m] ?? 0) + 1; } n++; }
    else if (++bossFails > 60) break;
  }
  return { rows, bossFails };
}
describe('rules', () => {
  it('evolves on the exact threshold year', () => { TIERS.forEach((t, i) => { expect(tierOf(t.year)).toBe(i); if (i) expect(tierOf(t.year - 1)).toBe(i - 1); }); });
  it('formats numbers', () => { expect([0, 999, 1000, 1250, 999999, 1.5e6].map(fmt)).toEqual(['0', '999', '1K', '1.3K', '1M', '1.5M']); });
  it('levels are deterministic, sorted and inside the lane', () => {
    for (let n = 1; n < 80; n++) {
      const a = buildLevel(n), b = buildLevel(n); expect(a).toEqual(b);
      a.entities.forEach((e, i) => { expect(Math.abs(e.x)).toBeLessThan(4.4); if (i) expect(e.d).toBeGreaterThanOrEqual(a.entities[i - 1].d); });
    }
  });
  it('taking one gate of a pair removes the other', () => {
    const s = new Sim(1, fresh()); s.tx = -2.2; while (s.d < 63) s.step(1 / 60);
    const g = s.events.filter(e => e.t === 'gate'); expect(g.length).toBe(1); expect(s.year).toBeGreaterThan(1903);
  });
  it('module rolls never offer maxed modules', () => {
    const o: any = {}; MODULES.forEach(m => (o[m.id] = m.max)); o.pierce = 0; expect(rollModules(o)).toEqual(['pierce']);
  });
});
it('mines never lose collision after others are destroyed', () => {
  const s = new Sim(5, fresh()); (s as any).phase = 'boss'; (s as any).startBoss(); s.boss!.t = 5; s.boss!.next = 99; s.boss!.supply = 99;
  const mine = (id: number, d: number, dead = false) => ({ kind: 'mine', id, d: s.d + d, x: 0, vx: 0, vd: 0, dead });
  s.entities.length = 0; s.entities.push(mine(1, 20, true) as any); s.step(1 / 60); s.entities.push(mine(2, 8) as any);
  for (let i = 0; i < 60; i++) s.step(1 / 60); expect(s.hearts).toBe(2);
});
describe('opening ramp', () => {
  it('never hands a new player a dud early level', () => {
    for (const skill of [0.55, 0.8]) { const { rows } = career(4, skill); const [a, b, c, d] = rows.map(r => r.s); expect(a.row).toBeGreaterThanOrEqual(3); expect(Math.min(b.row, c.row, d.row)).toBeGreaterThanOrEqual(4); expect(b.coins * b.mult).toBeGreaterThan(a.coins * a.mult * 0.8); }
  });
});
describe('balance (bot careers)', () => {
  it('keeps a decent player progressing for 60 levels', () => {
    const { rows, bossFails } = career(60, 0.8, !!process.env.LOG);
    expect(rows[rows.length - 1].n).toBe(60);
    expect(bossFails).toBeLessThan(25);
    const norm = rows.filter(r => !isBoss(r.n));
    for (const r of norm) expect(r.s.row).toBeGreaterThanOrEqual(1);
    const avg = norm.reduce((a, r) => a + r.s.row, 0) / norm.length;
    expect(avg).toBeGreaterThan(5); expect(avg).toBeLessThan(19);
  }, 60000);
});
