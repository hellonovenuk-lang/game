import { Stat, isBoss, rng } from './data';

export type Entity = Gate | Crate | Drone | Blade | Coin | Pod | Mine;
interface Base { id: number; d: number; x: number; dead?: boolean }
export interface Gate extends Base { kind: 'gate'; w: number; stat: Stat; op: '+' | '×'; value: number; gained: number; cap: number; step: number; lock: number; lockMax: number; group: number; amp: number; freq: number; x0: number }
export interface Crate extends Base { kind: 'crate'; hp: number; max: number; coins: number; w: number; row: number; mult: number }
export interface Drone extends Base { kind: 'drone'; hp: number; max: number; coins: number; amp: number; freq: number; x0: number; phase: number }
export interface Blade extends Base { kind: 'blade'; r: number; amp: number; freq: number; x0: number; phase: number }
export interface Coin extends Base { kind: 'coin'; v: number; y: number }
export interface Pod extends Base { kind: 'pod'; hp: number; max: number }
export interface Mine extends Base { kind: 'mine'; vx: number; vd: number }

/** Chosen so the opening five levels ramp smoothly (see tests). */
const SEED = 83;
export const HALF = 4.4;
export const ROW_GAP = 13;
export const GAUNTLET_ROWS = 24;
export interface Level { n: number; entities: Entity[]; end: number; boss: boolean; bossHp: number; rows: number }

/** Design curve: the firepower a sensibly-upgraded player brings to the start of level n. */
export const targetDps = (n: number) => 2.3 * Math.pow(n, 0.85) * Math.pow(1.096, n - 1);
export const coinValue = (n: number) => Math.max(1, Math.round(1.6 * Math.pow(1.17, n - 1)));
export const rowMult = (row: number) => 1 + row * 0.25;

export function buildLevel(n: number, attempt = 0): Level {
  const r = rng(n * 7919 + attempt * 104729 + SEED);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const between = (a: number, b: number) => a + (b - a) * r();
  const out: Entity[] = [];
  let id = 1, group = 1;
  const base = targetDps(n), cv = coinValue(n);
  const yearK = 1 + n * 0.13, statK = 1 + n * 0.05;

  const val = (s: Stat) => s === 'year' ? between(3, 6) * yearK : s === 'range' ? between(3, 6) : between(1.5, 3.2) * statK;
  const gate = (d: number, x: number, stat: Stat, value: number, o: Partial<Gate> = {}): Gate => {
    const g: Gate = { kind: 'gate', id: id++, d, x, x0: x, w: 4.1, stat, op: '+', value: Math.round(value), gained: 0, step: stat === 'year' ? 0.8 * Math.sqrt(yearK) : 0.4, cap: (stat === 'year' ? 11 * yearK : 5.5 * statK), lock: 0, lockMax: 0, group: 0, amp: 0, freq: 0, ...o };
    out.push(g); return g;
  };
  const coin = (d: number, x: number, y = 0) => out.push({ kind: 'coin', id: id++, d, x, y, v: cv });
  const crate = (d: number, x: number, secs: number, coins: number, w = 2.6) => {
    const hp = Math.max(2, Math.round(base * secs));
    out.push({ kind: 'crate', id: id++, d, x, hp, max: hp, coins, w, row: -1, mult: 0 });
  };

  const segs: Record<string, (d: number, p: number) => void> = {
    pair(d) {
      const side = r() < 0.5 ? -1 : 1, g = group++;
      const good = pick<Stat>(['year', 'year', 'rate', 'power', 'range']);
      gate(d, 2.2 * side, good, val(good), { group: g });
      if (r() < 0.55) {
        const bad = pick<Stat>(['year', 'rate', 'power']);
        gate(d, -2.2 * side, bad, -val(bad) * 1.1, { group: g });
      } else {
        const other = pick((['year', 'rate', 'power', 'range'] as Stat[]).filter(s => s !== good));
        gate(d, -2.2 * side, other, val(other), { group: g });
      }
    },
    /** A nasty-looking gate with fast growth next to a safe small one: is it worth flipping? */
    gamble(d) {
      const side = r() < 0.5 ? -1 : 1, g = group++, s = pick<Stat>(['year', 'power']);
      const v = val(s);
      gate(d, 2.2 * side, s, -v * 1.2, { group: g, step: (s === 'year' ? 2 * Math.sqrt(yearK) : 1), cap: (s === 'year' ? 27 * yearK : 13 * statK) });
      gate(d, -2.2 * side, s, v * 0.6, { group: g });
    },
    mover(d) {
      const s = pick<Stat>(['year', 'rate', 'power']);
      gate(d, 0, s, val(s) * 1.5, { w: 3.1, amp: HALF - 1.6, freq: between(1.1, 1.7) });
    },
    lock(d, p) {
      const side = r() < 0.5 ? -1 : 1, g = group++, s = pick<Stat>(['rate', 'power', 'power']);
      const hp = Math.round(base * (0.9 + p * 2.2));
      gate(d, 2.2 * side, s, r() < 0.3 ? 1.5 : 1.3, { group: g, op: '×', lock: hp, lockMax: hp });
      gate(d, -2.2 * side, 'year', val('year') * 0.7, { group: g });
    },
    crates(d, p) {
      const gap = Math.floor(r() * 3);
      for (let i = 0; i < 3; i++) if (i !== gap) crate(d, (i - 1) * 2.9, between(0.3, 0.6) + p * 0.9, 3);
      for (let i = 0; i < 4; i++) coin(d - 6 + i * 3.4, (gap - 1) * 2.9);
    },
    guarded(d, p) {
      const side = r() < 0.5 ? -1 : 1, g = group++;
      gate(d, 2.2 * side, 'year', val('year') * 1.9, { group: g });
      gate(d, -2.2 * side, pick<Stat>(['rate', 'range']), val('rate') * 0.6, { group: g });
      crate(d - 9, 2.2 * side, 0.5 + p * 1.3, 4, 3.6);
    },
    drones(d, p) {
      const k = 3 + Math.min(3, Math.floor(n / 4));
      for (let i = 0; i < k; i++) {
        const hp = Math.max(1, Math.round(base * (0.15 + p * 0.4)));
        out.push({ kind: 'drone', id: id++, d: d - 6 + i * 5, x: 0, x0: 0, hp, max: hp, coins: 2, amp: HALF - 0.9, freq: 1.25, phase: i * 0.75 });
      }
    },
    slalom(d) {
      let s = r() < 0.5 ? -1 : 1;
      for (let i = 0; i < 3; i++, s = -s) {
        const x = s * 2.5, dd = d - 11 + i * 11;
        out.push({ kind: 'blade', id: id++, d: dd, x, x0: x, r: 1.7, amp: n > 3 ? 0.7 : 0, freq: 1.4, phase: i });
        for (let c = 0; c < 3; c++) coin(dd - 2 + c * 2, -s * 2.5);
      }
    },
    coins(d) {
      const a = between(1.5, 3.4) * (r() < 0.5 ? -1 : 1);
      for (let i = 0; i < 9; i++) coin(d - 10 + i * 2.5, Math.sin(i / 8 * Math.PI * 1.5) * a);
    },
    wing(d, p) {
      const side = r() < 0.5 ? -1 : 1, hp = Math.max(3, Math.round(base * (0.6 + p * 1.6)));
      out.push({ kind: 'pod', id: id++, d, x: side * 2.4, hp, max: hp });
      for (let i = 0; i < 4; i++) coin(d - 3 + i * 2.4, -side * 2.4);
    },
  };

  const count = Math.min(13, 9 + Math.floor(n / 4));
  let plan: string[];
  if (n === 1) plan = ['pair', 'coins', 'pair', 'crates', 'gamble', 'wing', 'pair', 'drones', 'guarded'];
  else {
    plan = ['pair'];
    const bag = ['pair', 'gamble', 'mover', 'lock', 'crates', 'guarded', 'drones', 'slalom', 'coins', 'pair', 'mover', 'crates'];
    while (plan.length < count) {
      const last = plan[plan.length - 1], c = pick(bag);
      const gates = plan.filter(s => ['pair', 'gamble', 'mover', 'lock', 'guarded'].includes(s)).length;
      const g = ['pair', 'gamble', 'mover', 'lock', 'guarded'].includes(c);
      // keep roughly 60% gates: they are the point of the game
      if (c === last || (!g && plan.length - gates > plan.length * 0.4)) { if (r() < 0.9) continue; }
      plan.push(c);
    }
    plan[2 + Math.floor(r() * (plan.length - 4))] = 'wing';
    if (n >= 3 && !plan.includes('lock')) plan[plan.length - 2] = 'lock';
    if (n >= 6) plan.splice(plan.length - 1, 0, "wing");
  }
  if (n === 1) {
    // First gate a player ever sees: obviously good vs obviously bad.
    gate(62, -2.2, 'year', 4, { group: group }); gate(62, 2.2, 'year', -5, { group: group++ });
    plan.shift();
  }
  let d = n === 1 ? 97 : 62;
  plan.forEach((s, i) => { segs[s](d, i / plan.length); d += 35; });
  const end = d + 8, boss = isBoss(n);
  if (!boss) {
    for (let k = 0; k < GAUNTLET_ROWS; k++) for (let c = 0; c < 3; c++) {
      const hp = Math.max(2, Math.round(base * 1.0 * Math.pow(1.215, k) * (0.85 + r() * 0.3)));
      out.push({ kind: 'crate', id: id++, d: end + 26 + k * ROW_GAP, x: (c - 1) * 2.95, hp, max: hp, coins: 2, w: 2.8, row: k, mult: rowMult(k) });
    }
  }
  out.sort((a, b) => a.d - b.d);
  return { n, entities: out, end, boss, bossHp: Math.round(base * 170), rows: GAUNTLET_ROWS };
}
