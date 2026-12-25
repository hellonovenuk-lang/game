import type { Levels } from './core/data';
export interface Save { v: 1; cash: number; route: number; attempt: number; up: Levels; livery: string; owned: string[]; best: number; far: number; flights: number; sfx: boolean; music: boolean; haptics: boolean }
const KEY = 'airmail.save';
export const blank = (): Save => ({ v: 1, cash: 0, route: 1, attempt: 0, up: { engine: 0, fuel: 0, wings: 0, income: 0 }, livery: 'factory', owned: ['factory'], best: 0, far: 0, flights: 0, sfx: true, music: true, haptics: true });
export function load(): Save {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.v === 1) { const b = blank(); return { ...b, ...s, up: { ...b.up, ...s.up } }; } } catch { /* corrupt or blocked storage: start fresh */ }
  return blank();
}
export function store(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }
export function wipe() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
