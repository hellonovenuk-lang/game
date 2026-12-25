import type { ModuleId, UpgradeId } from './core/data';
export interface Save { v: 1; coins: number; level: number; attempt: number; upgrades: Record<UpgradeId, number>; modules: Partial<Record<ModuleId, number>>; livery: string; owned: string[]; seen: number; best: Record<string, number>; topYear: number; runs: number; sfx: boolean; music: boolean; haptics: boolean; pendingPick: boolean; hintInstall: boolean }
const KEY = 'gatecrash.save';
export const blank = (): Save => ({ v: 1, coins: 0, level: 1, attempt: 0, upgrades: { year: 0, rate: 0, power: 0, income: 0 }, modules: {}, livery: 'factory', owned: ['factory'], seen: 0, best: {}, topYear: 1900, runs: 0, sfx: true, music: true, haptics: true, pendingPick: false, hintInstall: false });
export function load(): Save {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.v === 1) { const b = blank(); return { ...b, ...s, upgrades: { ...b.upgrades, ...s.upgrades } }; } } catch { /* corrupt or blocked storage: start fresh */ }
  return blank();
}
export function store(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }
export function wipe() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
