import { SOLIDS } from './data';
import type { Flight } from './sim';

/** An average player: chases pickups, dodges what it sees, saves height for the glide. Used to tune progression. */
export function fly(s: Flight) {
  const S = s.spec, look = Math.max(26, s.v * 1.1); let tx = 0, ty = s.arrived ? 40 : s.fuel > S.fuel * 0.45 ? 18 : s.fuel > 0 ? 40 : -1, best = 0;
  if (!s.arrived) for (const e of s.route.items) {
    const dd = e.d - s.d; if (dd < 5) continue; if (dd > look * 2) break; if (e.dead || e.kind === 'storm') continue;
    const ang = Math.max(Math.abs(e.x - s.x), e.kind === 'thermal' ? 0 : Math.abs(e.y - s.y)) / dd; if (ang > 0.5) continue;
    const w = ({ coin: 1, fuel: 5, turbo: 3, balloon: 2, thermal: s.fuel <= 0 ? 5 : 0.4 } as Record<string, number>)[e.kind] / (dd + 15);
    if (w > best) { best = w; tx = e.x; if (e.kind !== 'thermal' && (s.fuel > 0 || e.y <= s.y)) ty = e.y; }
  }
  if (!best) tx = s.arrived ? 0 : s.x * 0.7;
  for (const p of s.route.props) { const dd = p.d - s.d; if (dd < -4) continue; if (dd > look) break; if (!p.solid) continue; for (const [ox, r, lo, hi] of SOLIDS[s.route.biome][p.type]) { const c = p.x + ox * p.s, R = r * p.s + 3; if (s.y < hi * p.s + 2.5 && s.y > lo * p.s - 2.5 && Math.abs(s.x + (tx - s.x) * 0.5 - c) < R) tx = c + (s.x >= c ? 1 : -1) * (R + 2); } }
  s.sx = Math.max(-1, Math.min(1, (tx - s.x) / 14));
  s.sy = ty < 0 || (s.fuel <= 0 && s.v < S.stall * 1.35) ? Math.max(-1, Math.min(0.4, (s.v - S.stall * 1.3) / 12)) : Math.max(-1, Math.min(1, (ty - s.y) / 9));
  if (s.y < 5 && s.v > S.stall) s.sy = Math.max(s.sy, 0.4);
}
