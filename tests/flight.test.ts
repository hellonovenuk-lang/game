import { describe, expect, it } from 'vitest';
import { EVOLVE_AT, Levels, UPGRADES, bought, fmt, tierFor, upgradeCost } from '../src/core/data';
import { Flight } from '../src/core/sim';
import { buildRoute } from '../src/core/route';
import { fly } from '../src/core/bot';

const zero = (): Levels => ({ engine: 0, fuel: 0, wings: 0, income: 0 });
function run(n: number, u: Levels, pilot = true, q = 0.6, att = 0) { const s = new Flight(n, u, 0, att); s.launch(q); let k = 0; while (s.phase !== 'done' && s.t < 300) { if (pilot && k++ % 8 === 0) fly(s); s.step(1 / 60); } return s; }
describe('flight model', () => {
  const bare = () => { const s = new Flight(1, { engine: 5, fuel: 30, wings: 5, income: 0 }); s.route.props = []; s.route.items = []; s.launch(0.5); return s; };
  it('climbing costs speed and diving earns it', () => { const s = bare(); s.y = 30; s.v = 40; s.sy = 1; for (let i = 0; i < 60; i++) s.step(1 / 60); const up = s.v; s.sy = -1; for (let i = 0; i < 70; i++) s.step(1 / 60); expect(up).toBeLessThan(40); expect(s.v).toBeGreaterThan(up + 5); });
  it('steers the way you drag', () => { for (const k of [-1, 1]) { const s = bare(); s.sx = k; s.step(1); expect(Math.sign(s.x)).toBe(k); } });
  it('stays inside the sky even with the stick jammed', () => { for (const [a, b] of [[1, 1], [-1, 1]]) { const s = bare(); s.sx = a; s.sy = b; for (let i = 0; i < 900; i++) { s.step(1 / 60); expect(Math.abs(s.x)).toBeLessThan(90); expect(s.y).toBeLessThan(75); } } });
  it('every flight ends, hands-on or hands-off', () => { for (let n = 1; n < 9; n++) for (const p of [true, false]) expect(run(n, zero(), p).phase).toBe('done'); });
  it('a better launch flies further', () => { expect(run(1, zero(), false, 1).d).toBeGreaterThan(run(1, zero(), false, 0).d); });
  it('scenery is solid', () => { const s = bare(); s.y = 5; s.v = 40; s.pitch = 0; s.route.props = [{ type: 1, x: 0, d: 60, s: 1.2, rot: 0, solid: true }]; for (let i = 0; i < 90; i++) s.step(1 / 60); expect(s.events.some(e => e.t === 'bump')).toBe(true); });
  it('routes are deterministic', () => { expect(buildRoute(4)).toEqual(buildRoute(4)); });
});
describe('progression', () => {
  it('evolution thresholds climb', () => { EVOLVE_AT.forEach((e, i) => expect(tierFor({ ...zero(), fuel: e })).toBe(i)); });
  it('an average pilot keeps moving through the routes', () => {
    const u = zero(); let bank = 0, total = 0; const tries: number[] = [];
    for (let n = 1; n <= 12; n++) for (let k = 1; ; k++) {
      const s = run(n, u, true, 0.35 + 0.5 * ((total * 7) % 10) / 10, k); total++; bank += s.total; let b = 0;
      for (;;) { const c = [...UPGRADES].sort((x, y) => upgradeCost(x, u[x.id]) - upgradeCost(y, u[y.id]))[0], p = upgradeCost(c, u[c.id]); if (p > bank) break; bank -= p; u[c.id]++; b++; }
      if (process.env.LOG) console.log(`R${n}.${k} ${s.arrived ? 'ARRIVED x' + s.mult : 'fell   '} ${Math.round(s.d)}/${s.route.length}m ${s.t.toFixed(0)}s coins=${s.coins} cash=${fmt(s.total)} buys=${b} tier=${tierFor(u)} n=${bought(u)}`);
      if (s.arrived) { tries.push(k); break; } expect(k).toBeLessThan(16);
    }
    expect(tries[0]).toBeGreaterThan(1); expect(total).toBeGreaterThan(18); expect(total).toBeLessThan(90);
  }, 60000);
});
