import { G, Levels, SOLIDS, Specs, pay, specs, tierFor } from './data';
import { CEILING, EDGE, FLOOR, Item, Prop, RUNWAY_HALF, Route, STRIP, STRIPS, buildRoute, stripMult } from './route';

export type Phase = 'ready' | 'fly' | 'land' | 'done';
export type Ev =
  | { t: 'launch'; q: number } | { t: 'item'; i: Item; cash: number }
  | { t: 'empty' } | { t: 'low' } | { t: 'skip'; n: number } | { t: 'bump'; hard: number } | { t: 'near'; cash: number }
  | { t: 'roll'; dir: number; cash: number } | { t: 'skim'; cash: number } | { t: 'arrive' } | { t: 'touchdown' } | { t: 'strip'; i: number }
  | { t: 'best' } | { t: 'end'; arrived: boolean };

/**
 * An energy-based flight model. Speed is life: the engine adds it while fuel lasts, climbing spends it,
 * diving earns it back, and hitting things throws it away. Below stall speed the nose drops.
 */
export class Flight {
  route: Route; spec: Specs; tier: number; phase: Phase = 'ready'; t = 0;
  x = 0; y = 9; d = 0; v = 0; yaw = 0; pitch = 0;
  /** Stick: right and up are positive, each -1..1. */
  sx = 0; sy = 0;
  fuel: number; turbo = 0; kx = 0; ky = 0; invuln = 0; rollT = 0; rollDir = 1; skimT = 0; inThermal = false; inStorm = false; stalled = false;
  coins = 0; extra = 0; skips = 0; mult = 1; strip = -1; arrived = false; events: Ev[] = [];
  private c0 = 0; private p0 = 0; private lowSaid = false; private bestSaid = false; private skimPaid = 0; private stuck = 0;

  constructor(n: number, public levels: Levels, public best = 0, attempt = 0) { this.route = buildRoute(n, attempt); this.spec = specs(levels); this.tier = tierFor(levels); this.fuel = this.spec.fuel; }
  /** Cash for the run so far, before the landing multiplier. */
  get cash() { return (Math.max(0, Math.min(this.d, this.route.length)) * 0.035 + this.coins + this.extra) * pay(this.route.n) * this.spec.income; }
  get total() { return this.cash * this.mult; }
  get burning() { return this.phase === 'fly' && !this.arrived && (this.fuel > 0 || this.turbo > 0); }
  private worth(c: number) { return c * pay(this.route.n) * this.spec.income; }

  /** q = launch quality 0..1 */
  launch(q: number) { if (this.phase !== 'ready') return; this.phase = 'fly'; this.v = this.spec.cruise * (0.85 + q * 0.6); this.pitch = 0.22 + q * 0.12; this.events.push({ t: 'launch', q }); }
  barrel(dir: number) {
    if (this.phase !== 'fly' || this.rollT > 0) return;
    this.rollT = 0.95; this.rollDir = dir; this.kx += dir * 16; this.extra += 1; this.events.push({ t: 'roll', dir, cash: this.worth(1) });
  }
  step(dt: number) { while (dt > 1e-6 && this.phase !== 'done') { const s = Math.min(dt, 1 / 60); this.tick(s); dt -= s; } }

  private tick(dt: number) {
    if (this.phase === 'ready') return;
    this.t += dt; this.invuln = Math.max(0, this.invuln - dt); this.rollT = Math.max(0, this.rollT - dt); this.turbo = Math.max(0, this.turbo - dt);
    if (this.phase === 'land') { this.rollout(dt); return; }
    const S = this.spec, burn = this.burning;
    if (!this.arrived && this.fuel > 0) {
      this.fuel = Math.max(0, this.fuel - dt); if (!this.lowSaid && this.fuel < S.fuel * 0.25) { this.lowSaid = true; this.events.push({ t: 'low' }); }
      if (this.fuel === 0) this.events.push({ t: 'empty' });
    }
    // Attitude follows the stick; a stall overrides it.
    this.stalled = this.v < S.stall; let want = this.sy >= 0 ? this.sy * 0.62 : this.sy * 0.85; if (!burn && this.sy === 0) want = -0.07;
    if (this.stalled) want = Math.min(want, -0.5 * Math.min(1, (S.stall - this.v) / S.stall * 3 + 0.25));
    if (this.y > CEILING - 12) want = Math.min(want, (CEILING - this.y) / 12 * 0.6);
    const h = 1 - Math.exp(-dt * S.handling); this.pitch += (want - this.pitch) * h;
    let turn = this.sx * 0.66; if (Math.abs(this.x) > EDGE && Math.sign(turn) !== -Math.sign(this.x)) turn = -Math.sign(this.x) * 0.3;
    if (this.arrived) turn = turn * 0.5 + Math.max(-0.35, Math.min(0.35, -this.x * 0.03));
    this.yaw += (turn - this.yaw) * h;
    // Energy
    const drag = this.arrived ? 0.011 : S.drag * (this.inStorm ? 2.6 : 1);
    this.v += ((burn && this.fuel > 0 ? S.thrust : 0) + (this.turbo > 0 ? 13 : 0) - drag * this.v * this.v - G * Math.sin(this.pitch)) * dt;
    this.v = Math.max(8, Math.min(this.v, S.cruise * 1.75 + 10));
    const fwd = this.v * Math.cos(this.pitch), d0 = this.d; this.kx *= Math.exp(-dt * 4); this.ky *= Math.exp(-dt * 4);
    this.x += (fwd * Math.sin(this.yaw) + this.kx) * dt; this.y += (this.v * Math.sin(this.pitch) + this.ky + (this.inThermal ? 11 : 0)) * dt; this.d += fwd * Math.cos(this.yaw) * dt;
    this.pickups(d0); this.solids(d0, dt); this.skim(dt);
    if (!this.bestSaid && this.best > 60 && this.d > this.best) { this.bestSaid = true; this.events.push({ t: 'best' }); }
    if (!this.arrived && this.d >= this.route.length) { this.arrived = true; this.turbo = 0; this.events.push({ t: 'arrive' }); }
    if (this.arrived) this.onStrip();
    if (this.phase === 'fly' && this.y <= FLOOR) this.ground();
  }
  private ground() {
    this.y = FLOOR;
    if (this.arrived) { if (Math.abs(this.x) < RUNWAY_HALF + 3) { this.phase = 'land'; this.pitch = 0; this.events.push({ t: 'touchdown' }); } else this.finish(); return; }
    const sink = this.v * Math.sin(-this.pitch); this.v = this.v * 0.8 - Math.max(0, sink) * 0.35; this.skips++;
    if (this.v < this.spec.stall * 0.8) { this.finish(); return; }
    this.pitch = Math.min(0.42, 0.14 + Math.max(0, -this.pitch) * 0.5); this.ky = 5; this.events.push({ t: 'skip', n: this.skips });
  }
  private rollout(dt: number) {
    this.v = Math.max(0, this.v - (13 + this.v * 0.25) * dt); this.yaw *= Math.exp(-dt * 5); this.x *= Math.exp(-dt * 2.5); this.d += this.v * dt; this.onStrip(); if (this.v < 1.5) this.finish();
  }
  private onStrip() {
    const i = Math.min(STRIPS - 1, Math.floor((this.d - this.route.length) / STRIP)); if (i > this.strip) { this.strip = i; this.mult = stripMult(i); this.events.push({ t: 'strip', i }); }
    if (this.d > this.route.length + STRIP * STRIPS && this.phase !== 'done') this.finish();
  }
  private finish() { if (this.phase === 'done') return; this.phase = 'done'; this.events.push({ t: 'end', arrived: this.arrived }); }

  private pickups(d0: number) {
    const es = this.route.items; this.inThermal = this.inStorm = false; while (this.c0 < es.length && es[this.c0].d < this.d - 24) this.c0++;
    for (let k = this.c0; k < es.length; k++) {
      const e = es[k]; if (e.d > this.d + 12) break; if (e.dead) continue;
      const dd = Math.max(d0 - e.d, e.d - this.d, 0), dx = this.x - e.x, dy = this.y - e.y;
      if (e.kind === 'thermal') { if (Math.hypot(dx, this.d - e.d) < e.r && this.y < 42) this.inThermal = true; continue; }
      if (dd * dd + dx * dx + dy * dy > e.r * e.r) continue;
      if (e.kind === 'storm') { this.inStorm = true; continue; }
      e.dead = true; let c = 1;
      if (e.kind === 'fuel') { this.fuel = Math.min(this.spec.fuel * 1.25, this.fuel + 0.6 + this.spec.fuel * 0.05); this.lowSaid = false; }
      else if (e.kind === 'turbo') this.turbo = 1; else if (e.kind === 'balloon') { c = 3; this.v += 0.8; }
      if (e.kind === 'coin' || e.kind === 'balloon') this.coins += c; else c = 0;
      this.events.push({ t: 'item', i: e, cash: this.worth(c) });
    }
  }
  private solids(d0: number, dt: number) {
    const ps = this.route.props; this.stuck = Math.max(0, this.stuck - dt); while (this.p0 < ps.length && ps[this.p0].d < this.d - 40) this.p0++;
    for (let k = this.p0; k < ps.length; k++) {
      const p = ps[k]; if (p.d > this.d + 30) break; if (!p.solid) continue;
      let near = 99;
      for (const [ox, rad, lo, hi] of SOLIDS[this.route.biome][p.type]) {
        const cx = p.x + ox * p.s, R = rad * p.s + 0.8, dx = this.x - cx; if (this.y > hi * p.s + 3.5 || this.y < lo * p.s - 3.5) continue;
        near = Math.min(near, Math.abs(dx) - R); if (Math.abs(dx) >= R || this.y > hi * p.s + 0.7 || this.y < lo * p.s - 0.7) continue;
        const face = p.d - Math.sqrt(R * R - dx * dx); if (this.d < face || d0 > p.d) continue;
        if (this.y > hi * p.s - 1.6 && this.invuln <= 0) { this.y = hi * p.s + 0.8; this.v *= 0.86; this.pitch = 0.25; this.invuln = 0.3; this.events.push({ t: 'bump', hard: 0.4 }); return; }
        this.d = Math.min(this.d, face); this.kx = (dx >= 0 ? 1 : -1) * 34; this.ky = this.y < hi * p.s * 0.6 ? 6 : 16; p.passed = true;
        if (this.invuln <= 0) { this.v *= 0.66; this.invuln = 0.7; this.events.push({ t: 'bump', hard: 1 }); } return;
      }
      if (!p.passed && this.d > p.d) { p.passed = true; if (near > 0 && near < 3) { this.extra += 2; this.events.push({ t: 'near', cash: this.worth(2) }); } }
    }
  }
  /** Hugging the surface pays, and is exactly as risky as it sounds. */
  private skim(dt: number) {
    if (this.y < 4.6 && this.y > FLOOR && !this.arrived) { this.skimT += dt; if (this.skimT > 0.45 && (this.skimPaid -= dt) <= 0) { this.skimPaid = 0.3; this.extra += 1; this.events.push({ t: 'skim', cash: this.worth(1) }); } } else { this.skimT = 0; this.skimPaid = 0; }
  }
}
