/** Static game data: everything designers would tweak lives here. */
export type Stat = 'year' | 'rate' | 'range' | 'power';
export type UpgradeId = 'year' | 'rate' | 'power' | 'income';
export type ModuleId = 'escort' | 'pierce' | 'magnet' | 'crasher' | 'overcharge' | 'armor' | 'bounty' | 'missile';

export interface Tier { name: string; year: number; dmg: number; muzzles: number; bullet: string; blurb: string }
export const TIERS: Tier[] = [
  { name: 'Paper Dart', year: 1900, dmg: 1, muzzles: 1, bullet: '#ffffff', blurb: 'One sheet. No regrets.' },
  { name: 'Canvas Flyer', year: 1903, dmg: 1.3, muzzles: 1, bullet: '#ffe2a8', blurb: 'Twelve seconds of glory.' },
  { name: 'Biplane', year: 1917, dmg: 1.9, muzzles: 2, bullet: '#ffd23d', blurb: 'Two wings are better than one.' },
  { name: 'Air Racer', year: 1934, dmg: 2.9, muzzles: 2, bullet: '#ffb52e', blurb: 'Built for trophies and bad ideas.' },
  { name: 'Warbird', year: 1944, dmg: 4, muzzles: 2, bullet: '#ff9d2e', blurb: 'Twelve cylinders of opinion.' },
  { name: 'Sabre Jet', year: 1953, dmg: 5.6, muzzles: 3, bullet: '#ff7a3d', blurb: 'Propellers are over.' },
  { name: 'Interceptor', year: 1974, dmg: 8.6, muzzles: 3, bullet: '#ff5d5d', blurb: 'Arrives before its own noise.' },
  { name: 'Night Wing', year: 1999, dmg: 13, muzzles: 3, bullet: '#c77dff', blurb: 'You did not see this.' },
  { name: 'Scramjet', year: 2035, dmg: 21, muzzles: 4, bullet: '#6fd3ff', blurb: 'Breakfast here, lunch anywhere.' },
  { name: 'Starfighter', year: 2085, dmg: 35, muzzles: 4, bullet: '#5dff9e', blurb: 'The sky was only a suggestion.' },
  { name: 'Halo Drive', year: 2150, dmg: 60, muzzles: 4, bullet: '#57fff0', blurb: 'It does not fly. It decides.' },
  { name: 'Phoenix', year: 2250, dmg: 110, muzzles: 5, bullet: '#ffe45c', blurb: 'Born from one sheet of paper.' },
];
export function tierOf(year: number): number {
  let t = 0;
  for (let i = 0; i < TIERS.length; i++) if (year >= TIERS[i].year) t = i;
  return t;
}
export function volleyDamage(year: number): number {
  const t = TIERS[tierOf(year)];
  return t.dmg * (year > 2250 ? 1 + (year - 2250) / 140 : 1);
}
export const shotsPerSecond = (rate: number) => Math.min(13, 2.3 * Math.pow(rate / 10, 0.62));
export const rangeUnits = (range: number) => 30 + 30 * (1 - Math.exp(-Math.max(0, range - 10) / 28));

export interface Upgrade { id: UpgradeId; name: string; base: number; growth: number; desc: (n: number) => string }
export const UPGRADES: Upgrade[] = [
  { id: 'year', name: 'Start year', base: 30, growth: 1.2, desc: n => String(1900 + n * 2) },
  { id: 'rate', name: 'Fire rate', base: 30, growth: 1.2, desc: n => shotsPerSecond(10 + n).toFixed(1) + '/s' },
  { id: 'power', name: 'Power', base: 40, growth: 1.2, desc: n => (10 + n * 1.5).toFixed(n % 2 ? 1 : 0) },
  { id: 'income', name: 'Income', base: 50, growth: 1.24, desc: n => '+' + n * 8 + '%' },
];
export const upgradeCost = (u: Upgrade, n: number) => Math.round((u.base * Math.pow(u.growth, n)) / 5) * 5;

export interface Module { id: ModuleId; name: string; icon: string; max: number; desc: (n: number) => string }
export const MODULES: Module[] = [
  { id: 'escort', name: 'Escort', icon: 'escort', max: 3, desc: n => `Start every run with ${n} wingm${n > 1 ? 'e' : 'a'}n` },
  { id: 'pierce', name: 'Needle Rounds', icon: 'pierce', max: 3, desc: n => `Shots punch through ${n} extra target${n > 1 ? 's' : ''}` },
  { id: 'magnet', name: 'Coin Magnet', icon: 'magnet', max: 3, desc: n => `Pull in coins from ${['', 'nearby', 'half the lane', 'the whole lane'][n]}` },
  { id: 'crasher', name: 'Gate Tuner', icon: 'crasher', max: 4, desc: n => `Gates grow ${n * 25}% further when shot` },
  { id: 'overcharge', name: 'Overcharge', icon: 'overcharge', max: 4, desc: n => `Every 8th volley hits ${2 + n * 2}× harder` },
  { id: 'armor', name: 'Bumper', icon: 'armor', max: 3, desc: n => `Shrug off the first ${['', 'hit', 'two hits', 'three hits'][n]} each run` },
  { id: 'bounty', name: 'Bounty', icon: 'bounty', max: 4, desc: n => `Crates and drones pay ${n * 30}% more` },
  { id: 'missile', name: 'Seeker', icon: 'missile', max: 4, desc: n => `Launch a homing missile every ${(3.4 - n * 0.6).toFixed(1)}s` },
];

export interface Livery { id: string; name: string; body: string; accent: string; dark: string; cost: number }
export const LIVERIES: Livery[] = [
  { id: 'factory', name: 'Factory', body: '#f7f3e8', accent: '#ff4d3d', dark: '#38405c', cost: 0 },
  { id: 'lagoon', name: 'Lagoon', body: '#19b8c4', accent: '#fff3d6', dark: '#0d4a63', cost: 400 },
  { id: 'hornet', name: 'Hornet', body: '#ffc71f', accent: '#22222e', dark: '#22222e', cost: 1200 },
  { id: 'rosso', name: 'Rosso', body: '#e0263c', accent: '#ffd9a0', dark: '#4a1024', cost: 3500 },
  { id: 'orchid', name: 'Orchid', body: '#8a4dff', accent: '#ff8ad4', dark: '#2b1566', cost: 10000 },
  { id: 'midnight', name: 'Midnight', body: '#23263f', accent: '#4dffd2', dark: '#11121f', cost: 30000 },
  { id: 'jade', name: 'Jade', body: '#2fae6b', accent: '#ffe08a', dark: '#0f3d33', cost: 80000 },
  { id: 'gold', name: 'Solid Gold', body: '#ffbf2b', accent: '#fff2b8', dark: '#8a4b00', cost: 250000 },
];

export const BIOMES = ['Paper Coast', 'Copper Canyon', 'Neon Harbour', 'Candy Clouds', 'Aurora Ice', 'High Orbit'];
export const BOSSES = ['Iron Zeppelin', 'Dreadwing', 'The Overseer'];
export const isBoss = (level: number) => level % 5 === 0;
export const bossKind = (level: number) => (Math.floor(level / 5) - 1) % 3;
export const biomeOf = (level: number) => (level - 1) % BIOMES.length;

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
