import { Sim } from './sim';
import { Gate } from './level';

/** A competent-but-human autopilot used for balance tests and the attract mode. skill 0..1 */
export function steer(s: Sim, skill = 0.8) {
  const cand: { x: number; score: number }[] = [];
  for (let x = -3.6; x <= 3.6; x += 0.45) cand.push({ x, score: -Math.abs(x - s.x) * 0.15 });
  let rowD = -1;
  for (const e of s.alive) {
    const dd = e.d - s.d;
    if (e.dead || dd < -0.5) continue;
    if (dd > 34) break;
    const near = 1 + 14 / (dd + 4);
    for (const c of cand) {
      const dx = Math.abs(c.x - e.x);
      if (e.kind === 'gate') { if (dx < e.w / 2) c.score += worth(e) * skill * near; }
      else if (e.kind === 'coin') { if (dx < 1.2) c.score += 0.5 * near * skill; }
      else if (e.kind === 'crate' && e.row >= 0) { if (rowD < 0) rowD = e.d; if (e.d - rowD < 1 && dx < 1.4) c.score -= (e.hp / e.max) * 3 + e.hp / (s.dps + 1); }
      else if (e.kind === 'crate') { if (dx < e.w / 2 + 0.4) c.score += dd < 11 ? -12 : e.hp < s.dps * dd / 25 ? 2.5 : -2; }
      else if (e.kind === 'pod') { if (dx < 1) c.score += dd < 7 ? -4 : 7; }
      else if (e.kind === 'drone') { if (dx < 1.5) c.score += dd < 8 ? -7 : 1.5; }
      else if (dx < (e.kind === 'blade' ? e.r : 1.1) + 0.7 && dd < 15) c.score -= 12;
    }
  }
  if (s.boss) for (const c of cand) {
    if (Math.abs(c.x - s.boss.x) < 3) c.score += 2;
    for (const b of s.boss.beams) if (Math.abs(c.x - b.x) < b.w / 2 + 0.6) c.score -= 25;
  }
  s.tx = cand.reduce((a, c) => c.score > a.score ? c : a).x;
}
function worth(g: Gate) {
  if (g.op === '×') return g.lock <= 0 ? 14 : 5;
  const v = g.value / Math.max(1, g.cap) * 11;
  return (v + (g.cap - g.gained) / g.cap * 3) * (g.stat === 'range' ? 0.5 : 1);
}
