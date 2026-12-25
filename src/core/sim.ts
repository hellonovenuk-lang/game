import { MODULES, ModuleId, Stat, TIERS, UpgradeId, bossKind, rangeUnits, shotsPerSecond, tierOf, volleyDamage } from './data';
import { Crate, Entity, Gate, HALF, Level, buildLevel, coinValue, rowMult } from './level';

export interface Loadout { upgrades: Record<UpgradeId, number>; modules: Partial<Record<ModuleId, number>> }
export interface Bullet { x: number; d: number; vx: number; end: number; dmg: number; pierce: number; big: boolean; last: number; homing: boolean; wing: boolean }
export interface Beam { x: number; w: number; t: number; warn: number; live: number; hit: boolean }
export interface Boss { x: number; d: number; hp: number; max: number; kind: number; t: number; next: number; beams: Beam[]; rage: boolean; supply: number }
export type Phase = 'fly' | 'gauntlet' | 'boss' | 'done';
export type Ev =
  | { t: 'shoot'; big: boolean } | { t: 'missile' }
  | { t: 'hit'; x: number; d: number; dmg: number; big: boolean; e: Entity | null }
  | { t: 'gateHit'; g: Gate; flipped: boolean; up: number }
  | { t: 'unlock'; g: Gate }
  | { t: 'gate'; g: Gate; good: boolean; streak: number }
  | { t: 'evolve'; from: number; to: number }
  | { t: 'break'; e: Entity } | { t: 'crash'; x: number; d: number; loss: number; e: Entity | null; blocked: boolean }
  | { t: 'coin'; x: number; d: number; v: number } | { t: 'wing'; n: number; x: number; d: number }
  | { t: 'gauntlet' } | { t: 'boss' } | { t: 'row'; row: number; mult: number }
  | { t: 'warn'; b: Beam } | { t: 'beam'; b: Beam } | { t: 'rage' } | { t: 'bossDead' }
  | { t: 'end'; win: boolean };

export const SPEED = 19;
export const MAX_WING = 4;
/** Where wingman i flies relative to the player. */
export const wingSlot = (i: number) => ({ x: (i % 2 ? 1 : -1) * (1.55 + Math.floor(i / 2) * 1.05), d: -1.3 - Math.floor(i / 2) * 1.1 });

export class Sim {
  level: Level;
  t = 0; phase: Phase = 'fly';
  x = 0; tx = 0; d = 0; speed = SPEED;
  year: number; rate: number; range = 10; power: number; wing = 0; armor = 0; hearts = 3; invuln = 0;
  coins = 0; mult = 1; streak = 0; row = -1; win = false; kills = 0;
  bullets: Bullet[] = [];
  boss: Boss | null = null;
  events: Ev[] = [];
  entities: Entity[];
  private cool = 0; private volley = 0; private seek = 1.5; private nid = 100000;
  private income: number; private cursor = 0;

  constructor(n: number, public load: Loadout, attempt = 0) {
    this.level = buildLevel(n, attempt);
    this.entities = this.level.entities;
    const u = load.upgrades;
    this.year = 1900 + u.year * 2; this.rate = 10 + u.rate; this.power = 10 + u.power * 1.5;
    this.income = 1 + u.income * 0.08;
    this.wing = this.mod('escort'); this.armor = this.mod('armor');
  }
  mod(id: ModuleId) { return this.load.modules[id] ?? 0; }
  get tier() { return tierOf(this.year); }
  get reach() { return rangeUnits(this.range); }
  get volleyDmg() { return volleyDamage(this.year) * this.power / 10; }
  get dps() { return this.volleyDmg * shotsPerSecond(this.rate) * (1 + 0.35 * this.wing); }
  get progress() { return Math.min(1, this.d / this.level.end); }
  /** Live entities; the view iterates this too. */
  get alive() { return this.entities; }

  step(dt: number) {
    if (this.phase === 'done') return;
    while (dt > 1e-6) { const s = Math.min(dt, 1 / 60); this.tick(s); dt -= s; if ((this.phase as Phase) === 'done') return; }
  }

  private tick(dt: number) {
    this.t += dt; this.invuln = Math.max(0, this.invuln - dt);
    const lim = HALF - 0.7;
    this.tx = Math.max(-lim, Math.min(lim, this.tx));
    this.x += (this.tx - this.x) * (1 - Math.exp(-dt * 20));
    this.speed += ((this.phase === 'boss' ? 15 : SPEED) - this.speed) * Math.min(1, dt * 3);
    this.d += this.speed * dt;
    this.shoot(dt); this.moveBullets(dt); this.moveEntities(dt);
    if ((this.phase as Phase) === 'done') return;
    if (this.phase === 'fly' && this.d >= this.level.end) {
      if (this.level.boss) { this.phase = 'boss'; this.startBoss(); this.events.push({ t: 'boss' }); }
      else { this.phase = 'gauntlet'; this.events.push({ t: 'gauntlet' }); }
    }
    if (this.phase === 'boss') this.tickBoss(dt);
    if (this.phase === 'gauntlet' && this.d > this.level.end + 26 + this.level.rows * 13) this.finish(true);
  }

  private shoot(dt: number) {
    this.cool -= dt;
    if (this.cool <= 0) {
      this.cool += 1 / shotsPerSecond(this.rate); if (this.cool < 0) this.cool = 0;
      this.volley++;
      const oc = this.mod('overcharge'), big = oc > 0 && this.volley % 8 === 0;
      const m = TIERS[this.tier].muzzles, dmg = this.volleyDmg * (big ? 2 + oc * 2 : 1);
      for (let i = 0; i < m; i++) this.fire(this.x + (i - (m - 1) / 2) * 0.38, this.d + 1, dmg / m, big, false);
      for (let i = 0; i < this.wing; i++) { const s = wingSlot(i); this.fire(this.x + s.x, this.d + s.d + 0.7, this.volleyDmg * 0.35, false, true); }
      this.events.push({ t: 'shoot', big });
    }
    const ms = this.mod('missile');
    if (ms) {
      this.seek -= dt;
      if (this.seek <= 0) {
        this.seek = 3.4 - ms * 0.6;
        this.bullets.push({ x: this.x, d: this.d + 1, vx: 0, end: this.d + 90, dmg: this.volleyDmg * 5, pierce: 0, big: true, last: 0, homing: true, wing: false });
        this.events.push({ t: 'missile' });
      }
    }
  }
  private fire(x: number, d: number, dmg: number, big: boolean, wing: boolean) {
    this.bullets.push({ x, d, vx: 0, end: d + this.reach, dmg, pierce: this.mod('pierce'), big, last: 0, homing: false, wing });
  }

  private moveBullets(dt: number) {
    const bs = this.bullets; let w = 0;
    for (const b of bs) {
      const d0 = b.d; b.d += (b.homing ? 46 : 78) * dt;
      if (b.homing) {
        let tx = b.x, best = 60;
        if (this.boss) tx = this.boss.x;
        else for (const e of this.entities) if (!e.dead && (e.kind === 'crate' || e.kind === 'drone' || e.kind === 'pod') && e.d > b.d && e.d - b.d < best) { best = e.d - b.d; tx = e.x; }
        b.x += Math.max(-9 * dt, Math.min(9 * dt, tx - b.x));
      }
      if (!this.collide(b, d0) && b.d < b.end) bs[w++] = b;
    }
    bs.length = w;
  }
  /** Returns true when the bullet is spent. */
  private collide(b: Bullet, d0: number): boolean {
    const B = this.boss;
    if (B && b.d > B.d - 2 && Math.abs(b.x - B.x) < 3.4) { this.hitBoss(b); return true; }
    for (const e of this.entities) {
      if (e.d > b.d + 3) break;
      if (e.dead || e.d < d0 - 1.4 || e.id === b.last || e.kind === 'coin' || e.kind === 'blade' || e.kind === 'mine') continue;
      const half = e.kind === 'gate' || e.kind === 'crate' ? e.w / 2 : 1.05;
      const front = e.d - (e.kind === 'crate' ? 1 : e.kind === 'gate' ? 0.1 : 0.7);
      if (b.d < front || d0 > e.d + 0.7 || Math.abs(b.x - e.x) > half) continue;
      if (e.kind === 'gate') {
        if (b.homing) continue;
        this.hitGate(e, b); return true;
      }
      e.hp -= b.dmg;
      this.events.push({ t: 'hit', x: b.x, d: front, dmg: b.dmg, big: b.big, e });
      if (e.hp <= 0) this.destroy(e);
      if (b.pierce-- <= 0) return true;
      b.last = e.id;
    }
    return false;
  }
  private hitGate(g: Gate, b: Bullet) {
    if (g.lock > 0) {
      g.lock = Math.max(0, g.lock - b.dmg);
      this.events.push({ t: 'hit', x: b.x, d: g.d, dmg: b.dmg, big: b.big, e: g });
      if (g.lock === 0) this.events.push({ t: 'unlock', g });
      return;
    }
    if (g.op !== '+') return;
    const cap = g.cap * (1 + this.mod('crasher') * 0.25), was = Math.round(g.value);
    const inc = g.step * (1 + this.mod('crasher') * 0.25) * (b.wing ? 0.5 : 1) * Math.max(0, 1 - g.gained / cap);
    g.gained += inc; g.value += inc;
    const now = Math.round(g.value);
    this.events.push({ t: 'gateHit', g, flipped: was < 0 && now >= 0, up: now - was });
  }
  private destroy(e: Entity) {
    if (e.dead) return;
    e.dead = true; this.kills++;
    const v = coinValue(this.level.n) * (1 + this.mod('bounty') * 0.3);
    if (e.kind === 'crate' || e.kind === 'drone') this.earn(v * e.coins, e.x, e.d);
    if (e.kind === 'pod') {
      if (this.wing < MAX_WING) this.wing++; else this.earn(v * 15, e.x, e.d);
      this.events.push({ t: 'wing', n: this.wing, x: e.x, d: e.d });
    }
    this.events.push({ t: 'break', e });
  }
  private earn(v: number, x: number, d: number) { v *= this.income; this.coins += v; this.events.push({ t: 'coin', x, d, v }); }

  private moveEntities(dt: number) {
    const mag = [0, 2.6, 4.2, 9][this.mod('magnet')];
    const es = this.entities;
    for (let i = this.cursor; i < es.length; i++) {
      const e = es[i];
      if (e.d > this.d + 95) break;
      if (e.dead) continue;
      if ((e.kind === 'gate' && e.amp) || e.kind === 'drone' || (e.kind === 'blade' && e.amp)) e.x = e.x0 + Math.sin(this.t * e.freq + (e.kind === 'gate' ? 0 : e.phase)) * e.amp;
      if (e.kind === 'mine') { e.d += e.vd * dt; e.x += e.vx * dt; }
      const dd = e.d - this.d, dx = Math.abs(e.x - this.x);
      switch (e.kind) {
        case 'coin':
          if (mag && dd < 9 && dd > -2 && dx < mag) { e.x += (this.x - e.x) * Math.min(1, dt * 9); }
          if (Math.abs(dd) < 1.1 && dx < 1.35) { e.dead = true; this.earn(e.v, e.x, e.d); }
          break;
        case 'gate':
          if (dd <= 0) { if (dx < e.w / 2 + 0.25) this.take(e); else e.dead = dd < -3; }
          break;
        case 'crate':
          if (dd < 1.5 && dd > -1 && dx < e.w / 2 + 0.35) {
            if (e.row >= 0) { this.crashOut(e); return; }
            this.crash(e, 1);
          } else if (e.row > this.row && dd < 0) { this.row = e.row; this.mult = rowMult(e.row + 1); this.events.push({ t: 'row', row: e.row, mult: this.mult }); }
          break;
        case 'drone': if (Math.abs(dd) < 1 && dx < 1.3) this.crash(e, 0.8); break;
        case 'pod': if (Math.abs(dd) < 1 && dx < 1.5) { e.dead = true; this.events.push({ t: 'crash', x: e.x, d: e.d, loss: 0, e, blocked: true }); } break;
        case 'blade': if (Math.abs(dd) < 1 && dx < e.r + 0.45) this.crash(e, 1); break;
        case 'mine': if (Math.abs(dd) < 0.9 && dx < 1.15) this.crash(e, 1); break;
      }
      if (dd < -12) e.dead = true;
    }
    while (this.cursor < es.length && es[this.cursor].dead) this.cursor++;
    if (this.cursor > 60) { es.splice(0, this.cursor); this.cursor = 0; }
    // Row markers for rows whose blocks were all destroyed.
    if (this.phase === 'gauntlet') {
      const passed = Math.floor((this.d - this.level.end - 26) / 13);
      if (passed > this.row && passed < this.level.rows) { this.row = passed; this.mult = rowMult(passed + 1); this.events.push({ t: 'row', row: passed, mult: this.mult }); }
    }
  }
  private take(g: Gate) {
    g.dead = true;
    for (const o of this.entities) if (o.kind === 'gate' && g.group && o.group === g.group && o !== g) o.dead = true;
    const v = Math.round(g.value * 10) / 10, before = this.tier;
    const good = g.op === '×' ? g.lock <= 0 : Math.round(g.value) >= 0;
    if (g.op === '×') { if (good) this[g.stat] *= g.value; }
    else if (g.stat === 'year') this.year = Math.max(1900, this.year + Math.round(v));
    else this[g.stat] = Math.max(5, this[g.stat] + Math.round(v));
    this.streak = good ? this.streak + 1 : 0;
    this.events.push({ t: 'gate', g, good, streak: this.streak });
    if (this.tier !== before) this.events.push({ t: 'evolve', from: before, to: this.tier });
  }
  private crash(e: Entity | null, k: number) {
    if (e) e.dead = true;
    if (this.invuln > 0) return;
    this.invuln = 0.8; this.streak = 0;
    if (this.armor > 0) { this.armor--; this.events.push({ t: 'crash', x: this.x, d: this.d, loss: 0, e, blocked: true }); return; }
    const before = this.tier, start = this.year;
    this.year = Math.max(1900, Math.round(this.year - (3 + (this.year - 1900) * 0.06) * k));
    this.events.push({ t: 'crash', x: this.x, d: this.d, loss: start - this.year, e, blocked: false });
    if (this.phase === 'boss' && --this.hearts <= 0) { this.finish(false); return; }
    if (this.tier !== before) this.events.push({ t: 'evolve', from: before, to: this.tier });
  }
  private crashOut(e: Crate) {
    this.events.push({ t: 'crash', x: this.x, d: this.d, loss: 0, e, blocked: false });
    this.finish(true);
  }
  private finish(win: boolean) { this.win = win; this.phase = 'done'; this.events.push({ t: 'end', win }); }

  // ---- Boss -------------------------------------------------------------
  private startBoss() {
    const hp = this.level.bossHp;
    this.boss = { x: 0, d: this.d + 75, hp, max: hp, kind: bossKind(this.level.n), t: 0, next: 3.2, beams: [], rage: false, supply: 5 };
  }
  private hitBoss(b: Bullet) {
    const B = this.boss!; if (B.t < 1.6) return;
    B.hp -= b.dmg;
    this.events.push({ t: 'hit', x: b.x, d: B.d - 2, dmg: b.dmg, big: b.big, e: null });
    if (!B.rage && B.hp < B.max * 0.4) { B.rage = true; this.events.push({ t: 'rage' }); }
    if (B.hp <= 0 && this.phase !== 'done') {
      this.mult = 3; this.earn(coinValue(this.level.n) * 45, B.x, B.d);
      this.events.push({ t: 'bossDead' }); this.finish(true);
    }
  }
  private spawn(e: Entity) {
    let i = this.entities.length; while (i > 0 && this.entities[i - 1].d > e.d) i--;
    this.entities.splice(Math.max(i, this.cursor), 0, e);
  }
  private tickBoss(dt: number) {
    const B = this.boss; if (!B) return;
    B.t += dt;
    const gap = 27 + 48 * Math.max(0, 1 - B.t / 1.8) ** 2;
    B.d = this.d + gap;
    B.x = Math.sin(B.t * (B.rage ? 1.1 : 0.75)) * 1.7;
    for (const b of B.beams) {
      b.t += dt;
      if (b.t >= b.warn && !b.hit && b.t < b.warn + b.live) {
        if (b.t - dt < b.warn) this.events.push({ t: 'beam', b });
        if (Math.abs(this.x - b.x) < b.w / 2 + 0.3) { b.hit = true; this.crash(null, 1); if ((this.phase as Phase) === 'done') return; }
      }
    }
    B.beams = B.beams.filter(b => b.t < b.warn + b.live);
    // Mines move, so order drifts. Drop the dead and re-sort together: the cursor assumes a dead prefix.
    let w = 0; for (const e of this.entities) if (!e.dead) this.entities[w++] = e;
    this.entities.length = w; this.cursor = 0; this.entities.sort((a, b) => a.d - b.d);
    B.next -= dt; B.supply -= dt;
    if (B.next <= 0 && B.t > 2) this.attack(B);
    if (B.supply <= 0) {
      B.supply = 6.5;
      const s: Stat = Math.random() < 0.5 ? 'power' : 'rate', k = 1 + this.level.n * 0.05;
      this.spawn({ kind: 'gate', id: this.nid++, d: this.d + 25, x: 0, x0: 0, w: 3, stat: s, op: '+', value: Math.round(2 * k), gained: 0, step: 0.4, cap: 5.5 * k, lock: 0, lockMax: 0, group: 0, amp: HALF - 1.6, freq: 1.4 });
    }
  }
  private attack(B: Boss) {
    const quick = B.rage ? 0.75 : 1, r = Math.random(), mine = (x: number, vx: number, vd: number) => this.spawn({ kind: 'mine', id: this.nid++, d: B.d - 3, x, vx, vd });
    const laser = B.kind === 0 ? 0.25 : B.kind === 1 ? 0.45 : 0.6;
    if (r < laser) {
      const n = B.rage ? 2 : 1, w = 2.9, cols = [-2.95, 0, 2.95];
      let near = cols.reduce((a, c) => Math.abs(c - this.x) < Math.abs(a - this.x) ? c : a, 0);
      for (let i = 0; i < n; i++) {
        const b: Beam = { x: near, w, t: 0, warn: 1.0 * quick + 0.15, live: 0.45, hit: false };
        B.beams.push(b); this.events.push({ t: 'warn', b });
        const rest = cols.filter(c => c !== near); near = rest[Math.floor(Math.random() * rest.length)];
      }
      B.next = 2.3 * quick;
    } else if (r < laser + 0.35) {
      const gap = Math.floor(Math.random() * 4);
      for (let i = 0; i < 4; i++) if (i !== gap) mine(-3.3 + i * 2.2, 0, 2);
      B.next = 2.2 * quick;
    } else {
      const k = B.rage ? 3 : 2, time = (B.d - 3 - this.d) / 19;
      for (let i = 0; i < k; i++) mine(B.x, ((this.x - B.x) + (i - (k - 1) / 2) * 3.4) / time, -4);
      B.next = 1.8 * quick;
    }
  }
}

/** Three module choices offered after a boss. */
export function rollModules(owned: Partial<Record<ModuleId, number>>, rand = Math.random): ModuleId[] {
  const pool = MODULES.filter(m => (owned[m.id] ?? 0) < m.max).map(m => m.id);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, 3);
}
