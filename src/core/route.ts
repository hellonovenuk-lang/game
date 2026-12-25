import { SOLIDS, biomeOf, rng, routeLength } from './data';

export type ItemKind = 'coin' | 'fuel' | 'turbo' | 'balloon' | 'thermal' | 'storm';
export interface Item { id: number; kind: ItemKind; x: number; y: number; d: number; r: number; dead?: boolean; ph: number }
/** solid=false props are distant decoration. */
export interface Prop { type: number; x: number; d: number; s: number; rot: number; solid: boolean; passed?: boolean }
export interface Route { n: number; biome: number; length: number; items: Item[]; props: Prop[] }

export const EDGE = 62, CEILING = 62, FLOOR = 1.5;
export const STRIP = 34, STRIPS = 9, RUNWAY_HALF = 10;
export const stripMult = (i: number) => 1 + i * 0.25;

export function buildRoute(n: number, attempt = 0): Route {
  const r = rng(n * 7919 + attempt * 104729 + 41), between = (a: number, b: number) => a + (b - a) * r(), length = routeLength(n), biome = biomeOf(n);
  const items: Item[] = [], props: Prop[] = []; let id = 1;
  const add = (kind: ItemKind, x: number, y: number, d: number, rad: number) => items.push({ id: id++, kind, x, y, d, r: rad, ph: r() * 6 });
  // Scenery you have to fly around.
  const gap = Math.max(34, 46 - n * 2) * (biome === 2 ? 1.6 : 1);
  for (let d = 230; d < length - 110; d += gap * between(0.7, 1.3)) {
    const type = Math.floor(r() * 4), arch = biome === 1 && type === 1;
    props.push({ type, x: between(-EDGE, EDGE), d, s: arch ? 1.7 : between(0.9, 1.5), rot: biome === 2 || arch || biome === 5 && type > 1 || biome === 4 && type === 3 ? 0 : r() * 6.28, solid: true });
  }
  for (let d = -60; d < length + 800; d += 21) for (const side of [-1, 1]) props.push({ type: Math.floor(r() * 4), x: side * between(92, 230), d: d + r() * 18, s: between(1.1, 2.3), rot: biome === 2 ? 0 : r() * 6.28, solid: false });
  props.sort((a, b) => a.d - b.d);
  /** Lift a point over any scenery it would otherwise sit inside. */
  const clear = (x: number, y: number, d: number) => {
    for (const p of props) if (p.solid && Math.abs(p.d - d) < 18) for (const [ox, rad, , top] of SOLIDS[biome][p.type]) if (Math.hypot(x - p.x - ox * p.s, d - p.d) < rad * p.s + 3) y = Math.max(y, top * p.s + 3);
    return y;
  };
  // Coin trails wander like a flight path worth following; other pickups hang off them.
  let x = 0, y = 14, d = 70, k = 0;
  while (d < length - 60) {
    const tx = Math.max(-EDGE + 14, Math.min(EDGE - 14, x + between(-26, 26))), ty = between(5, 34), len = between(60, 95), count = 9, dip = r() < 0.35 ? between(-7, 9) : 0;
    for (let i = 0; i < count; i++) { const f = i / count, e = f * f * (3 - 2 * f), cx = x + (tx - x) * e, cd = d + f * len; add('coin', cx, clear(cx, Math.max(3, y + (ty - y) * e + Math.sin(f * Math.PI) * dip), cd), cd, 3.4); }
    x = tx; y = ty; d += len + between(16, 42); k++;
    const roll = r(), ox = x + between(-9, 9), od = d - 14;
    if (k % 4 === 0) add('fuel', ox, clear(ox, y, od), od, 3.8);
    else if (roll < 0.14) add('turbo', ox, clear(ox, y, od), od, 3.8);
    else if (roll < 0.5) for (let i = 0; i < 3; i++) { const bx = x + between(-9, 9), bd = od + i * 7; add('balloon', bx, clear(bx, y + between(-3, 5), bd), bd, 2.9); }
    if (r() < 0.13) add('thermal', between(-EDGE + 12, EDGE - 12), 0, d + between(0, 40), 8);
    if (n >= 3 && r() < 0.3) add('storm', between(-EDGE + 10, EDGE - 10), between(18, 44), d + between(20, 60), 9);
  }
  items.sort((a, b) => a.d - b.d);
  return { n, biome, length, items, props };
}
