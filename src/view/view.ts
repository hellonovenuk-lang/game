import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { LIVERIES, Livery, TIERS, biomeOf, fmt } from '../core/data';
import type { Entity, Gate } from '../core/level';
import { ROW_GAP, rowMult } from '../core/level';
import { Beam, Ev, Sim, wingSlot } from '../core/sim';
import { FLAME_MAT, Mats, paint } from './build';
import { bladeKit, bossKit, droneKit, mineKit, planeKit } from './planes';
import { TextBatch } from './text';
import { Fx, Trail, glowTexture } from './fx';
import { World } from './world';

export const STAT_LABEL = { year: 'YEARS', rate: 'FIRE RATE', range: 'RANGE', power: 'POWER' } as const;
const GOOD = '#18b4ff', BAD = '#ff3b55', GOLD = '#ffb300';
const COIN_MAX = 80, BUL_MAX = 260;
type Ent = { o: THREE.Object3D; e: Entity; pulse: number; tint?: string; panel?: THREE.Mesh; frame?: THREE.Mesh; lock?: THREE.Object3D };

export class View {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(65, 0.5, 0.5, 420);
  world: World; fx: Fx; text: TextBatch;
  player = new THREE.Group(); private model: THREE.Group | null = null; private wings: THREE.Group[] = []; private mats!: Mats; private tier = -1; private trails: Trail[]; private shield: THREE.Mesh;
  private ents = new Map<number, Ent>(); private coins: THREE.InstancedMesh; private bullets: THREE.InstancedMesh; private halos: THREE.InstancedMesh; private o = new THREE.Object3D(); private c = new THREE.Color(); private c2 = new THREE.Color('#ffffff');
  private boss: THREE.Group | null = null; private bossMats: Mats | null = null; private bossFlash = 0; private beams = new Map<Beam, THREE.Group>(); private bossDead = 0;
  private foe = paint('#c94f7c', '#ffb020', '#3a2350', '#ff3355'); private protos: Record<string, THREE.Group>; private geo: Record<string, THREE.BufferGeometry>; private gm: Record<string, { panel: THREE.Material; frame: THREE.Material }> = {}; private boxMat = new Map<number, THREE.Material>();
  private t = 0; private bank = 0; private lastX = 0; private spin = 0; private pop = 0; private camX = 0; private zoom = 1; private lastD = 0; private endT = 0; private endKind: 'none' | 'win' | 'lose' | 'boss' = 'none'; private chain = 0; danger = 0;
  yearShown = 1900; quality = 0; private acc = 0; private frames = 0; livery: Livery = LIVERIES[0];

  constructor(canvas: HTMLCanvasElement) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.outputColorSpace = THREE.SRGBColorSpace;
    this.world = new World(this.scene); this.fx = new Fx(this.scene); this.text = new TextBatch(); this.scene.add(this.text.mesh, this.player);
    this.trails = [new Trail(this.scene), new Trail(this.scene)];
    this.shield = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 2), new THREE.MeshBasicMaterial({ color: '#7fe9ff', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })); this.player.add(this.shield); this.shield.visible = false;
    const face = document.createElement('canvas'); face.width = face.height = 64; const g = face.getContext('2d')!; g.fillStyle = '#ffc21a'; g.fillRect(0, 0, 64, 64);
    const coinG = new THREE.CylinderGeometry(0.42, 0.42, 0.13, 16).rotateX(Math.PI / 2);
    this.coins = new THREE.InstancedMesh(coinG, [new THREE.MeshLambertMaterial({ color: '#e08a00', emissive: '#7a4300' }), new THREE.MeshLambertMaterial({ map: coinTexture(), emissive: '#5f4200' }), new THREE.MeshLambertMaterial({ map: coinTexture(), emissive: '#5f4200' })], COIN_MAX);
    this.bullets = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.5, 1), new THREE.MeshBasicMaterial({ fog: false }), BUL_MAX);
    this.halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), BUL_MAX);
    for (const m of [this.coins, this.bullets, this.halos]) { m.frustumCulled = false; m.count = 0; this.scene.add(m); } this.bullets.setColorAt(0, this.c); this.halos.setColorAt(0, this.c); this.halos.renderOrder = 7;
    this.protos = { drone: droneKit().bake(this.foe), blade: bladeKit().bake(this.foe), mine: mineKit().bake(this.foe) };
    this.geo = {
      panel: new THREE.PlaneGeometry(1, 3.3).translate(0, 0.45, 0), post: new THREE.BoxGeometry(0.2, 3.7, 0.28).translate(0, 0.45, 0), bar: new THREE.BoxGeometry(1, 0.24, 0.32), box: boxGeometry(),
      link: new THREE.TorusGeometry(0.24, 0.085, 6, 12), pad: new RoundedBoxGeometry(1.05, 0.9, 0.35, 2, 0.12), bubble: new THREE.SphereGeometry(1.15, 20, 14),
    };
    const grad = gradTexture();
    for (const [k, c] of [['good', GOOD], ['bad', BAD], ['gold', GOLD]]) this.gm[k] = { panel: new THREE.MeshBasicMaterial({ color: c, map: grad, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }), frame: new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.35 }) };
    this.setLivery(LIVERIES[0]); this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = innerWidth, h = innerHeight, a = w / h; const dpr = Math.min(devicePixelRatio || 1, [2, 1.5, 1.15, 1][this.quality]);
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); this.cam.aspect = a;
    this.cam.fov = THREE.MathUtils.clamp(2 * Math.atan(5.25 / (16.5 * a)) * 57.3, 48, 82); this.cam.updateProjectionMatrix();
  }
  setLivery(l: Livery) { this.livery = l; this.mats = paint(l.body, l.accent, l.dark); const t = this.tier; this.tier = -1; this.setTier(Math.max(0, t)); }
  private setTier(t: number) {
    if (t === this.tier) return; this.tier = t; if (this.model) this.player.remove(this.model);
    const kit = planeKit(t); this.model = kit.bake(this.mats); this.player.add(this.model);
    for (const w of this.wings) this.scene.remove(w); this.wings = [];
    for (let i = 0; i < 4; i++) { const g = new THREE.Group(), m = kit.bake(this.mats); m.scale.setScalar(0.46); g.add(m); g.visible = false; g.userData = { m, k: 0 }; this.scene.add(g); this.wings.push(g); }
    FLAME_MAT.color.set(t >= 9 ? TIERS[t].bullet : t >= 8 ? '#7ad7ff' : '#ffb14d');
  }

  /** Clear the stage and present a fresh sim. */
  begin(sim: Sim, level: number) {
    for (const v of this.ents.values()) this.scene.remove(v.o); this.ents.clear(); this.fx.clear(); this.trails.forEach(t => t.reset());
    if (this.boss) { this.scene.remove(this.boss); this.boss = null; } for (const b of this.beams.values()) this.scene.remove(b); this.beams.clear();
    this.world.setBiome(biomeOf(level)); this.setTier(sim.tier); this.yearShown = sim.year; this.endKind = 'none'; this.endT = 0; this.bossDead = 0; this.danger = 0; this.lastD = sim.d; this.spin = 0; this.lastX = sim.x; this.player.visible = true; this.player.scale.setScalar(1);
  }

  private spawn(e: Entity): Ent | null {
    const g = new THREE.Group(), v: Ent = { o: g, e, pulse: 0 };
    switch (e.kind) {
      case 'coin': return null;
      case 'gate': {
        const p = new THREE.Mesh(this.geo.panel, this.gm.good.panel); p.scale.x = e.w - 0.25; p.renderOrder = 4; v.panel = p; g.add(p);
        const f = new THREE.Mesh(this.geo.bar, this.gm.good.frame); f.scale.x = e.w; f.position.y = 2.2; f.castShadow = true; g.add(f); v.frame = f;
        for (const s of [-1, 1]) { const q = new THREE.Mesh(this.geo.post, this.gm.good.frame); q.position.x = s * (e.w / 2 - 0.08); q.castShadow = true; g.add(q); }
        if (e.lockMax) { const l = new THREE.Group(); for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) { const k = new THREE.Mesh(this.geo.link, this.foe.metal); k.position.set(i * 0.4, 0.45 + s * i * 0.33, 0.15); k.rotation.set(i % 2 ? 1.2 : 0, 0, s * 0.7); k.scale.set(1.25, 0.85, 1); l.add(k); } const pad = new THREE.Mesh(this.geo.pad, this.gm.gold.frame); pad.position.set(0, 0.45, 0.35); l.add(pad); g.add(l); v.lock = l; }
        break;
      }
      case 'crate': { const m = new THREE.Mesh(this.geo.box, this.crateMat(e.row)); m.scale.set(e.w * 0.96, e.row >= 0 ? 2.3 : 2, 2); m.position.y = e.row >= 0 ? -0.15 : -0.3; m.castShadow = true; g.add(m); break; }
      case 'pod': { const b = new THREE.Mesh(this.geo.bubble, new THREE.MeshLambertMaterial({ color: '#b06bff', transparent: true, opacity: 0.42, emissive: '#6a2bff', emissiveIntensity: 0.5, depthWrite: false })); b.renderOrder = 5; const m = planeKit(this.tier).bake(this.mats); m.scale.setScalar(0.55); g.add(m, b); g.userData.m = m; break; }
      default: g.add(this.protos[e.kind].clone());
    }
    this.scene.add(g); return v;
  }
  private crateMat(row: number) {
    let m = this.boxMat.get(row); if (!m) { m = new THREE.MeshLambertMaterial({ vertexColors: true, color: row < 0 ? '#ffb45e' : new THREE.Color().setHSL((0.56 + row * 0.047) % 1, 0.82, 0.6) }); this.boxMat.set(row, m); } return m;
  }

  /** Translate sim events into spectacle. */
  react(ev: Ev, sim: Sim) {
    const fx = this.fx;
    switch (ev.t) {
      case 'shoot': if (this.model) this.model.position.z = 0.12; fx.flash(sim.x, 0, -(sim.d + 1.5), ev.big ? 3 : 1.1, TIERS[sim.tier].bullet, 0.08); break;
      case 'hit': {
        const y = 0.1, z = -ev.d + 0.2; fx.flash(ev.x, y, z, ev.big ? 3.2 : 1.3, TIERS[sim.tier].bullet, 0.12); fx.burst(ev.x, y, z, ['#ffffff', TIERS[sim.tier].bullet], ev.big ? 8 : 2, 6, 0.22, 0.3);
        if (ev.e) { const v = this.ents.get(ev.e.id); if (v) v.pulse = 1; } else { this.bossFlash = 1; if (ev.big || Math.random() < 0.3) fx.pop(fmt(ev.dmg), ev.x + (Math.random() - 0.5) * 2, 1.5, z, ev.big ? '#ffe14d' : '#ffffff', ev.big ? 1.5 : 0.8); } break;
      }
      case 'gateHit': { const v = this.ents.get(ev.g.id); if (v) v.pulse = 1; if (ev.up > 0) fx.pop('+' + ev.up, ev.g.x + (Math.random() - 0.5) * 2.4, 2.5, -ev.g.d + 0.4, '#d6fbff', 0.62, 0.45, 2.5); if (ev.flipped) { fx.ring(ev.g.x, 0.5, -ev.g.d + 0.3, 3, GOOD, 0.35); fx.kick(0.12); } break; }
      case 'unlock': fx.shards(ev.g.x, 0.5, -ev.g.d + 0.3, 3.5, 2.5, '#c8d2e6', 6); fx.ring(ev.g.x, 0.5, -ev.g.d + 0.3, 3.6, GOLD, 0.45); fx.kick(0.25); break;
      case 'gate': {
        const g = ev.g, c = !ev.good ? BAD : g.op === '×' ? GOLD : GOOD; fx.shards(g.x, 0.5, -g.d, g.w, 3.2, c, 13); fx.ring(sim.x, 0.2, -sim.d, 3.4, c, 0.42);
        if (g.op === '×' && !ev.good) fx.pop('LOCKED', sim.x, 2.4, -sim.d, '#ff9aa8', 1, 0.9); else fx.pop((g.op === '×' ? '×' + g.value : signed(Math.round(g.value))) + ' ' + STAT_LABEL[g.stat], sim.x, 2.6, -sim.d, ev.good ? '#ffffff' : '#ff9aa8', 0.95, 1.0, 3);
        this.pop = ev.good ? 1 : -0.6; fx.kick(ev.good ? 0.1 : 0.35); if (ev.streak >= 3 && ev.streak % 3 === 0) fx.pop('STREAK ×' + ev.streak + '!', 0, 4.2, -sim.d - 3, '#ffe14d', 1.25, 1.2, 1.5); break;
      }
      case 'evolve': this.setTier(ev.to); if (ev.to > ev.from) { this.spin = 1; fx.ring(sim.x, 0, -sim.d, 7, '#ffffff', 0.7); fx.ring(sim.x, -1.2, -sim.d, 9, TIERS[ev.to].bullet, 0.9, true); fx.burst(sim.x, 0, -sim.d, ['#ffffff', '#ffe14d', TIERS[ev.to].bullet], 46, 13, 0.42, 0.9, 12); fx.flash(sim.x, 0.3, -sim.d, 15, '#ffffff', 0.4); fx.kick(0.4); } break;
      case 'break': {
        const e = ev.e, z = -e.d, row = e.kind === 'crate' ? e.row : -1; const col = e.kind === 'pod' ? '#b98bff' : e.kind === 'drone' ? '#ff5f7a' : row >= 0 ? '#' + (this.crateMat(row) as THREE.MeshLambertMaterial).color.getHexString() : '#ffb45e';
        fx.burst(e.x, 0, z, [col, col, '#ffffff'], row >= 0 ? 16 : 20, 10, 0.5, 0.75); fx.flash(e.x, 0.2, z + 0.5, 6, col, 0.25); fx.ring(e.x, 0, z + 0.6, 2.5, col, 0.35); fx.kick(0.16); break;
      }
      case 'crash': fx.kick(ev.blocked ? 0.35 : 0.95); fx.burst(ev.x, 0, -ev.d - 1, ev.blocked ? ['#7fe9ff', '#ffffff'] : ['#ff5a3d', '#ffc03d', '#5a5a6e'], 26, 11, 0.5, 0.8, 8); fx.flash(ev.x, 0, -ev.d - 1, 8, ev.blocked ? '#7fe9ff' : '#ff7a3d', 0.3); if (ev.loss) fx.pop('-' + ev.loss + ' YEARS', ev.x, 2.6, -ev.d, '#ff8593', 1.15, 1); else if (ev.blocked && ev.e?.kind !== 'pod') fx.pop('BLOCKED', ev.x, 2.6, -ev.d, '#9ff0ff', 1.1, 0.9); break;
      case 'coin': fx.flash(ev.x, 0.2, -ev.d, 2.2, '#ffd23d', 0.18); if (ev.v >= 1) fx.pop('+' + fmt(ev.v), ev.x + 0.4, 1.5, -ev.d, '#ffd94a', 0.62, 0.6, 3); break;
      case 'wing': fx.ring(ev.x, 0, -ev.d, 5, '#c59bff', 0.6); fx.pop('WINGMAN!', ev.x, 3, -ev.d, '#dcc4ff', 1.3, 1.1); break;
      case 'gauntlet': this.danger = 0; break;
      case 'boss': { const k = sim.boss!.kind; this.bossMats = paint(['#b8415f', '#6c4bd1', '#2f9c8f'][k], '#ffb020', '#2a2140', '#ff3355'); this.boss = bossKit(k).bake(this.bossMats); this.scene.add(this.boss); this.danger = 1; break; }
      case 'warn': { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(ev.b.w, 60).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff2d4d', transparent: true, opacity: 0.4, depthWrite: false, fog: false })); m.position.set(0, -1.25, -14); m.renderOrder = 3; g.add(m); this.scene.add(g); this.beams.set(ev.b, g); break; }
      case 'beam': { const g = this.beams.get(ev.b); if (g) { const core = new THREE.Mesh(new THREE.BoxGeometry(ev.b.w * 0.5, 1.6, 60), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false })), sh = new THREE.Mesh(new THREE.BoxGeometry(ev.b.w, 2.6, 60), new THREE.MeshBasicMaterial({ color: '#ff2d55', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); core.position.z = sh.position.z = -4; g.add(core, sh); } fx.kick(0.4); break; }
      case 'rage': fx.pop('ENRAGED!', 0, 5, -sim.d - 20, '#ff6b7d', 2.6, 1.3); fx.kick(0.6); break;
      case 'bossDead': this.bossDead = 0.01; this.danger = 0; fx.kick(1.3); break;
      case 'end': this.endKind = !ev.win ? 'lose' : sim.level.boss ? 'boss' : 'win'; this.endT = 0; if (ev.win && !sim.level.boss) fx.burst(sim.x, 0, -sim.d, ['#ffe14d', '#ff5f9e', '#4fe0ff', '#7dff9e', '#ffffff'], 90, 17, 0.5, 1.5); break;
    }
  }

  /** dt = scaled game time; real = wall time. */
  frame(sim: Sim, dt: number, real: number, menu: boolean) {
    this.t += dt; const t = this.t, z = -sim.d, follow = sim.d - this.lastD; this.lastD = sim.d;
    this.text.begin(this.cam); this.world.update(z, t, this.danger);
    // Camera first: billboards and sprites need its orientation.
    if (this.endKind !== 'none') this.endT += dt;
    this.camX += (sim.x * 0.42 - this.camX) * Math.min(1, real * 7); const zt = menu ? 0.6 : sim.phase === 'boss' ? 1.06 : 1; this.zoom += (zt - this.zoom) * Math.min(1, real * 3.2);
    const k = this.zoom, s = this.fx.shake ** 2 * 0.8, mx = menu ? Math.sin(t * 0.35) * 4.2 : 0;
    this.cam.position.set(this.camX + mx + (Math.random() - 0.5) * s, 9.5 * k + (menu ? -1.2 : 0) + (Math.random() - 0.5) * s, z + 13.5 * k); this.cam.lookAt(this.camX * 0.9, menu ? -0.55 : -0.2, z - (menu ? 0 : 12));
    this.cam.updateMatrixWorld();

    // Player
    const vx = (sim.x - this.lastX) / Math.max(dt, 1e-3); this.lastX = sim.x; if (dt > 0) this.bank += (THREE.MathUtils.clamp(-vx * 0.055, -0.85, 0.85) - this.bank) * Math.min(1, dt * 12);
    this.pop *= Math.exp(-real * 5); this.spin = Math.max(0, this.spin - real * 1.25); const P = this.player;
    P.position.set(sim.x, Math.sin(t * 2.6) * 0.09, z); P.rotation.set(0, this.bank * 0.35, this.bank + easeIO(this.spin) * Math.PI * 4); P.scale.setScalar(1 + this.pop * 0.22 + Math.sin(this.spin * Math.PI) * 0.55);
    if (this.endKind === 'win') { const e = this.endT; P.position.y += e * 2 + e * e * 9; P.position.z -= e * 9; P.rotation.x = Math.min(1.1, e * 1.5); P.rotation.z = e * 7; }
    else if (this.endKind === 'lose') { const e = this.endT; P.position.y -= e * e * 9; P.position.z -= e * 8; P.rotation.x = -e * 0.9; P.rotation.z = e * 5; if (Math.random() < 0.5) this.fx.burst(P.position.x, P.position.y, P.position.z, ['#555566', '#ff7a3d'], 2, 2, 0.6, 0.8); }
    else if (this.endKind === 'boss') { P.position.z -= this.endT ** 2 * 6; }
    if (this.model) { this.model.position.z *= Math.exp(-dt * 18); this.animate(this.model, dt, t); }
    P.visible = this.endKind !== 'none' || sim.invuln <= 0 || Math.floor(t * 16) % 2 === 0;
    this.shield.visible = sim.armor > 0; this.shield.rotation.y = t;
    P.updateMatrixWorld(true);
    const tips = (this.model?.userData.tips ?? []) as [number, number, number][]; if (dt > 0) tips.slice(0, 2).forEach((p, i) => this.trails[i].push(new THREE.Vector3(...p).applyMatrix4(this.model!.matrixWorld)));
    this.wings.forEach((g, i) => { const on = i < sim.wing && this.endKind !== 'lose'; g.visible = on || g.userData.k > 0.02; g.userData.k += ((on ? 1 : 0) - g.userData.k) * Math.min(1, real * 6); const w = wingSlot(i), lag = this.bank; g.position.set(sim.x + w.x * (0.4 + 0.6 * g.userData.k) + lag * 0.3, P.position.y + Math.sin(t * 3 + i) * 0.08 - 0.05, P.position.z - w.d); g.rotation.set(P.rotation.x, 0, this.bank * 1.15); g.scale.setScalar(Math.max(0.01, g.userData.k)); if (g.visible) this.animate(g.userData.m, dt, t); });
    this.yearShown += (sim.year - this.yearShown) * Math.min(1, real * 9); if (Math.abs(this.yearShown - sim.year) < 0.6) this.yearShown = sim.year;
    if (!menu && this.endKind === 'none') this.text.add(String(Math.round(this.yearShown)), P.position.x, P.position.y + 1.62, P.position.z, 0.86 + Math.max(0, this.pop) * 0.4, this.yearShown < sim.year - 0.5 ? '#8ff7ff' : this.yearShown > sim.year + 0.5 ? '#ff8b98' : '#ffffff');

    this.entities(sim, dt, real, t); this.shots(sim); this.bossFrame(sim, dt, real, t, z);
    if (sim.phase === 'gauntlet' || (!sim.level.boss && sim.level.end - sim.d < 70)) for (let r = 0; r < sim.level.rows; r++) { const d = sim.level.end + 26 + r * ROW_GAP + 5; if (d < sim.d - 4) continue; if (d > sim.d + 78) break; this.text.add('×' + rowMult(r + 1), 0, -1.2, -d, 2.1, '#ffffff', 0.55, true); }
    this.fx.update(dt, follow, this.cam, this.text); this.text.end();
    this.renderer.render(this.scene, this.cam); this.adapt(real);
  }
  private animate(m: THREE.Object3D, dt: number, t: number) { for (const p of m.userData.spin ?? []) p.rotation.z += dt * 34; for (const f of m.userData.flames ?? []) { const r = f.userData.r; f.scale.set(r, r, r * (4.6 + Math.sin(t * 60 + f.position.x * 9) * 1.4)); } }

  private entities(sim: Sim, dt: number, real: number, t: number) {
    const o = this.o; let nc = 0;
    for (const e of sim.alive) {
      const dd = e.d - sim.d; if (dd > 92) break; if (e.dead || dd < -11) continue;
      if (e.kind === 'coin') { if (nc < COIN_MAX) { o.position.set(e.x, e.y - 0.1 + Math.sin(t * 3 + e.d) * 0.1, -e.d); o.rotation.set(0, t * 3.4 + e.d * 0.25, 0); o.scale.setScalar(1.15); o.updateMatrix(); this.coins.setMatrixAt(nc++, o.matrix); } continue; }
      let v = this.ents.get(e.id); if (!v) { const n = this.spawn(e); if (!n) continue; v = n; this.ents.set(e.id, v); }
      const g = v.o, z = -e.d, grow = Math.min(1, (92 - dd) / 9), near = dd > -2; v.pulse = Math.max(0, v.pulse - real * 7); g.position.set(e.x, 0, z); g.scale.setScalar(grow);
      if (e.kind === 'gate') this.gate(v, e, z, near && grow > 0.9);
      else if (e.kind === 'crate') { const b = g.children[0]; b.scale.x = e.w * 0.96 * (1 + v.pulse * 0.07); b.position.z = -v.pulse * 0.25; b.position.y = (e.row >= 0 ? -0.15 : -0.3) + (e.row >= 0 ? 0 : Math.sin(t * 2 + e.id) * 0.06); if (near) this.text.add(fmt(Math.ceil(e.hp)), e.x, b.position.y + 0.1, z + 1.15, (e.hp >= 1000 ? 0.92 : 1.12) * (1 + v.pulse * 0.16), '#ffffff', grow); }
      else if (e.kind === 'pod') { g.rotation.y = Math.sin(t) * 0.5; g.position.y = 0.1 + Math.sin(t * 2.4) * 0.12; g.scale.setScalar(grow * (1 + v.pulse * 0.1)); this.animate(g.userData.m, dt, t); if (near) { this.text.add('WINGMAN', e.x, 1.95, z, 0.62, '#e4d2ff'); this.text.add(fmt(Math.ceil(e.hp)), e.x, -0.5, z + 1.2, 1, '#ffffff'); } }
      else if (e.kind === 'drone') { g.rotation.set(0.15, Math.sin(t * 2 + e.phase) * 0.3, Math.cos(t * e.freq + e.phase) * 0.35); g.scale.setScalar(grow * 1.15 * (1 + v.pulse * 0.15)); if (near) this.text.add(fmt(Math.ceil(e.hp)), e.x, 1.05, z, 0.72, '#ffd6de'); }
      else if (e.kind === 'blade') { g.rotation.z = t * 5; g.scale.setScalar(grow * e.r / 1.75); }
      else if (e.kind === 'mine') { g.rotation.set(t * 2, t * 1.4, 0); }
    }
    this.coins.count = nc; this.coins.instanceMatrix.needsUpdate = true;
    for (const [id, v] of this.ents) if (v.e.dead || v.e.d < sim.d - 11) { this.scene.remove(v.o); this.ents.delete(id); }
  }
  private gate(v: Ent, g: Gate, z: number, show: boolean) {
    const val = Math.round(g.value), locked = g.lock > 0, tint = g.op === '×' ? 'gold' : val >= 0 ? 'good' : 'bad';
    if (v.tint !== tint) { v.tint = tint; for (const c of v.o.children) if (c instanceof THREE.Mesh) c.material = c === v.panel ? this.gm[tint].panel : this.gm[tint].frame; }
    if (v.lock) v.lock.visible = locked; const p = v.pulse; v.o.scale.set(1 + p * 0.025, 1 + p * 0.05, 1); if (!show) return;
    const narrow = g.w < 3.5; this.text.add(STAT_LABEL[g.stat], g.x, 1.55, z + 0.25, g.stat === 'rate' ? (narrow ? 0.56 : 0.66) : 0.74, '#ffffff', 0.95);
    if (locked) this.text.add(fmt(Math.ceil(g.lock)), g.x, 0.45, z + 0.75, 0.68 * (1 + p * 0.2), '#ffffff'); this.text.add(g.op === '×' ? '×' + g.value : signed(val), g.x, locked ? -0.75 : 0.25, z + 0.3, (locked ? 0.95 : 1.65) * (1 + p * 0.16), '#ffffff');
  }
  private shots(sim: Sim) {
    const o = this.o; let n = 0; const col = this.c.set(TIERS[sim.tier].bullet), T = sim.tier; o.rotation.set(0, 0, 0);
    for (const b of sim.bullets) {
      if (n >= BUL_MAX) break; const s = b.homing ? 1.5 : b.big ? 2.1 : b.wing ? 0.75 : 1; o.position.set(b.x, 0, -b.d);
      o.scale.set(0.24 * s, 0.24 * s, (T < 2 ? 0.42 : T < 7 ? 1 : 1.7) * s); o.updateMatrix(); this.bullets.setMatrixAt(n, o.matrix); this.bullets.setColorAt(n, b.big ? this.c2 : col);
      o.scale.set(0.95 * s, 1, (T < 2 ? 1 : 2.7) * s); o.updateMatrix(); this.halos.setMatrixAt(n, o.matrix); this.halos.setColorAt(n, col); n++;
      if (b.homing && Math.random() < 0.6) this.fx.burst(b.x, 0, -b.d + 0.6, ['#ffb14d', '#cccccc'], 1, 1.5, 0.3, 0.35);
    }
    for (const m of [this.bullets, this.halos]) { m.count = n; m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; }
  }
  private bossFrame(sim: Sim, dt: number, real: number, t: number, z: number) {
    const B = sim.boss, g = this.boss;
    if (g && B) {
      this.bossFlash = Math.max(0, this.bossFlash - real * 9); if (this.bossMats) for (const m of [this.bossMats.body, this.bossMats.accent, this.bossMats.dark] as THREE.MeshLambertMaterial[]) m.emissive.setScalar(this.bossFlash * 0.4);
      g.position.set(B.x, 0.8 + Math.sin(t * 1.4) * 0.35, -B.d - this.bossFlash * 0.3); g.rotation.set(0.12, Math.sin(t * 0.8) * 0.12, Math.cos(t * 1.1) * 0.08); this.animate(g, dt, t);
      if (this.bossDead > 0) {
        this.bossDead += dt; g.position.y -= this.bossDead ** 2 * 1.6; g.rotation.z += this.bossDead * 0.35; this.chain -= dt;
        if (this.chain <= 0 && this.bossDead < 1.5) { this.chain = 0.09; const x = B.x + (Math.random() - 0.5) * 6, y = g.position.y + (Math.random() - 0.5) * 3; this.fx.burst(x, y, -B.d + 1, ['#ffb03d', '#ff5a3d', '#ffffff', '#ffd94a'], 14, 11, 0.7, 0.9); this.fx.flash(x, y, -B.d + 2, 9, '#ff9a3d', 0.3); this.fx.kick(0.5); }
        if (this.bossDead > 1.5 && g.visible) { g.visible = false; this.fx.flash(B.x, 0, -B.d, 42, '#ffffff', 0.7); this.fx.burst(B.x, 0, -B.d, ['#ffd94a', '#ff5a3d', '#ffffff', '#ffb020'], 110, 24, 1, 1.5); this.fx.ring(B.x, 0, -B.d, 16, '#ffd94a', 0.9); this.fx.kick(1.4); }
      }
    }
    const live = B?.beams ?? []; for (const [b, m] of this.beams) { if (!live.includes(b) || sim.phase === 'done') { this.scene.remove(m); this.beams.delete(b); continue; } m.position.set(b.x, 0, z); const w = m.children[0] as THREE.Mesh; (w.material as THREE.MeshBasicMaterial).opacity = b.t < b.warn ? 0.18 + 0.3 * Math.abs(Math.sin(b.t * 14)) : 0; const k = b.t > b.warn ? 1 - (b.t - b.warn) / b.live : 0; for (let i = 1; i < 3; i++) if (m.children[i]) m.children[i].scale.x = Math.max(0.02, k ** 0.5); }
  }
  /** Step quality down on slow devices; never back up mid-session, to avoid flapping. */
  private adapt(real: number) { this.acc += real; if (++this.frames < 90) return; const avg = this.acc / this.frames; this.acc = this.frames = 0; if (avg > 0.024 && this.quality < 3 && !document.hidden) { this.quality++; if (this.quality === 3) { this.renderer.shadowMap.enabled = false; this.world.sun.castShadow = false; } this.resize(); } }

  /** Studio shots of every aircraft for the hangar. */
  portraits(): string[] {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(260, 190); const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(20.5, 260 / 190, 0.1, 50); c.position.set(3.1, 3.7, 6.4); c.lookAt(0, 0.05, 0.05);
    const d = new THREE.DirectionalLight('#fff4e0', 2.3); d.position.set(-3, 8, 4); s.add(d, new THREE.HemisphereLight('#e4f0ff', '#5b6890', 1.5)); const m = paint(this.livery.body, this.livery.accent, this.livery.dark);
    const out = TIERS.map((_, i) => { const g = planeKit(i).bake(m, false); g.rotation.y = 0.35; s.add(g); r.render(s, c); s.remove(g); return r.domElement.toDataURL('image/webp', 0.9); }); r.dispose(); r.forceContextLoss(); return out;
  }
}
const signed = (n: number) => (n >= 0 ? '+' : '-') + fmt(Math.abs(n));
const easeIO = (x: number) => x * x * (3 - 2 * x);
function gradTexture() { const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d')!, r = g.createLinearGradient(0, 0, 0, 128); r.addColorStop(0, 'rgba(255,255,255,.72)'); r.addColorStop(0.5, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,.72)'); g.fillStyle = r; g.fillRect(0, 0, 4, 128); const t = new THREE.CanvasTexture(c); return t; }
function coinTexture() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; const d = (r: number, f: string) => { g.fillStyle = f; g.beginPath(); g.arc(64, 64, r, 0, 7); g.fill(); }; g.fillStyle = '#ffbe1a'; g.fillRect(0, 0, 128, 128); d(62, '#ffd23d'); d(47, '#f0a000'); d(43, '#ffc41f'); g.fillStyle = '#fff1b0'; g.beginPath(); g.moveTo(64, 32); g.lineTo(92, 88); g.lineTo(64, 74); g.lineTo(36, 88); g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
/** Unit cargo crate with darker straps, vertex-coloured so one material tints it all. */
function boxGeometry() { const g = new RoundedBoxGeometry(1, 1, 1, 3, 0.09), p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = Math.abs(p.getX(i)), y = Math.abs(p.getY(i)); const v = x > 0.4 || y > 0.4 ? 1 : 0.8; a.set([v, v, v], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
