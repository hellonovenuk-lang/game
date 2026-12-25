/** Static game data: everything designers would tweak lives here. */
export type UpgradeId = 'engine' | 'fuel' | 'wings' | 'income';
export interface Tier { name: string; blurb: string; trail: string }
export const TIERS: Tier[] = [
  { name: 'Paper Dart', blurb: 'One sheet. No regrets.', trail: '#ffffff' },
  { name: 'Canvas Flyer', blurb: 'Twelve seconds of glory.', trail: '#ffe2a8' },
  { name: 'Biplane', blurb: 'Two wings are better than one.', trail: '#ffd23d' },
  { name: 'Air Racer', blurb: 'Built for trophies and bad ideas.', trail: '#ffb52e' },
  { name: 'Warbird', blurb: 'Twelve cylinders of opinion.', trail: '#ff9d2e' },
  { name: 'Sabre Jet', blurb: 'Propellers are over.', trail: '#ff7a3d' },
  { name: 'Interceptor', blurb: 'Arrives before its own noise.', trail: '#ff5d5d' },
  { name: 'Night Wing', blurb: 'You did not see this.', trail: '#c77dff' },
  { name: 'Scramjet', blurb: 'Breakfast here, lunch anywhere.', trail: '#6fd3ff' },
  { name: 'Starfighter', blurb: 'The sky was only a suggestion.', trail: '#5dff9e' },
  { name: 'Halo Drive', blurb: 'It does not fly. It decides.', trail: '#57fff0' },
  { name: 'Phoenix', blurb: 'Born from one sheet of paper.', trail: '#ffe45c' },
];
export type Levels = Record<UpgradeId, number>;
export const bought = (u: Levels) => u.engine + u.fuel + u.wings + u.income;
/** Total upgrades needed to reach each aircraft: quick early evolutions, longer ones later. */
export const EVOLVE_AT = [0, 2, 5, 9, 14, 20, 27, 35, 44, 54, 65, 77];
export const tierFor = (u: Levels) => { const n = bought(u); let t = 0; EVOLVE_AT.forEach((e, i) => { if (n >= e) t = i; }); return t; };

export interface Specs { thrust: number; cruise: number; drag: number; fuel: number; stall: number; handling: number; income: number }
export const G = 14;
export function specs(u: Levels): Specs {
  const t = tierFor(u), cruise = 30 * Math.pow(1.115, t) * (1 + u.engine * 0.014), glide = 3 + 11 * (1 - Math.exp(-(u.wings + t) / 34));
  const drag = G / (900 * glide) * Math.pow(30 / cruise, 1.1), stall = 13 + cruise * 0.12;
  return { cruise, drag, thrust: drag * cruise * cruise, fuel: 5 + u.fuel * 0.5 + t * 0.4, stall, handling: 3.4 + Math.min(2.4, u.wings * 0.08), income: 1 + u.income * 0.1 };
}
export interface Upgrade { id: UpgradeId; name: string; base: number; growth: number; desc: (u: Levels) => string }
export const UPGRADES: Upgrade[] = [
  { id: 'engine', name: 'Engine', base: 25, growth: 1.33, desc: u => Math.round(specs(u).cruise * 3.6) + ' km/h' },
  { id: 'fuel', name: 'Fuel', base: 25, growth: 1.33, desc: u => specs(u).fuel.toFixed(1) + 's' },
  { id: 'wings', name: 'Wings', base: 30, growth: 1.33, desc: u => 'Lv ' + (u.wings + 1) },
  { id: 'income', name: 'Income', base: 40, growth: 1.36, desc: u => '+' + u.income * 10 + '%' },
];
export const upgradeCost = (u: Upgrade, n: number) => Math.round((u.base * Math.pow(u.growth, n)) / 5) * 5;

export const BIOMES = ['Paper Coast', 'Copper Canyon', 'Neon Harbour', 'Candy Clouds', 'Aurora Ice', 'Lunar Run'];
export const biomeOf = (route: number) => (route - 1) % BIOMES.length;
export const routeLength = (route: number) => [800, 1300, 2100, 3200, 4500, 5800][route - 1] ?? 5800 + (route - 6) * 350;
/** What one coin is worth on a route. */
export const pay = (route: number) => Math.pow(1.6, route - 1);

/** Solid parts of each scenery model, in model units: [offset x, radius, bottom, top]. */
export type Solid = [number, number, number, number];
export interface Tower { x: number; w: number; h: number; d: number }
export const TOWERS: Tower[][] = [[{ x: 0, w: 8, h: 27, d: 8 }], [{ x: -4, w: 7, h: 17, d: 7 }, { x: 4.5, w: 6, h: 25, d: 7 }], [{ x: 0, w: 10, h: 13, d: 9 }], [{ x: -7, w: 6, h: 15, d: 6 }, { x: 0, w: 7, h: 32, d: 7 }, { x: 7, w: 6, h: 20, d: 6 }]];
export const SOLIDS: Solid[][][] = [
  [[[0, 6, 0, 2.6], [0, 2.2, 0, 7]], [[0, 8, 0, 8.5], [0, 4, 0, 12]], [[0, 4.6, 0, 2], [0, 1.6, 0, 13]], [[0, 1.4, 0, 5.5]]],
  [[[0, 6, 0, 16.4]], [[-5, 2.2, 0, 13], [5, 2.2, 0, 13], [-4, 3, 12.3, 15.7], [0, 3, 12.3, 15.7], [4, 3, 12.3, 15.7]], [[0, 1.3, 0, 5]], [[0, 5.4, 0, 3.8]]],
  TOWERS.map(b => b.map(t => [t.x, t.w * 0.56, 0, t.h] as Solid)),
  [[[0, 5.4, 0, 8.6], [0, 2.6, 0, 12.5]], [[0, 0.5, 0, 8], [0, 2.5, 7.8, 13]], [], [[0, 2.5, 6.4, 14.5]]],
  [[[0, 7, 0, 8.4]], [[0, 4.8, 0, 9]], [[0, 6, 0, 2], [0, 3, 0, 7.5]], [[0, 3.6, 0, 10]]],
  [[[0, 3.8, 4.2, 12]], [[0, 5.8, 0, 7]], [[0, 1.6, 7.6, 10.5], [-5.4, 3.3, 8.6, 9.5], [5.4, 3.3, 8.6, 9.5]], [[0, 5.4, 3.5, 14.5]]],
];

export interface Livery { id: string; name: string; body: string; accent: string; dark: string; cost: number }
export const LIVERIES: Livery[] = [
  { id: 'factory', name: 'Factory', body: '#f7f3e8', accent: '#ff4d3d', dark: '#38405c', cost: 0 },
  { id: 'lagoon', name: 'Lagoon', body: '#19b8c4', accent: '#fff3d6', dark: '#0d4a63', cost: 300 },
  { id: 'hornet', name: 'Hornet', body: '#ffc71f', accent: '#22222e', dark: '#22222e', cost: 1200 },
  { id: 'rosso', name: 'Rosso', body: '#e0263c', accent: '#ffd9a0', dark: '#4a1024', cost: 3500 },
  { id: 'orchid', name: 'Orchid', body: '#8a4dff', accent: '#ff8ad4', dark: '#2b1566', cost: 10000 },
  { id: 'midnight', name: 'Midnight', body: '#23263f', accent: '#4dffd2', dark: '#11121f', cost: 30000 },
  { id: 'jade', name: 'Jade', body: '#2fae6b', accent: '#ffe08a', dark: '#0f3d33', cost: 80000 },
  { id: 'gold', name: 'Solid Gold', body: '#ffbf2b', accent: '#fff2b8', dark: '#8a4b00', cost: 250000 },
];

export function fmt(n: number): string {
  n = Math.round(n);
  const neg = n < 0 ? '-' : ''; n = Math.abs(n);
  if (n < 1000) return neg + n;
  const u = ['K', 'M', 'B', 'T', 'Q'];
  let i = -1, v = n;
  while (v >= 999.5 && i < u.length - 1) { v /= 1000; i++; }
  return neg + (v < 10 ? v.toFixed(1).replace('.0', '') : Math.round(v)) + u[i];
}
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
