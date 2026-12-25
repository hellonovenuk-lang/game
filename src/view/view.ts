import * as THREE from 'three';
import { LIVERIES, Livery, TIERS, fmt } from '../core/data';
import { FLOOR, Item, STRIP, STRIPS, stripMult } from '../core/route';
import type { Ev, Flight } from '../core/sim';
import { FLAME_MAT, Kit, Mats, paint } from './build';
import { planeKit } from './planes';
import { TextBatch } from './text';
import { Fx, Trail, glowTexture } from './fx';
import { World } from './world';

const COIN_MAX = 110, STREAKS = 46, PARTY = ['#ffe14d', '#ff5f9e', '#4fe0ff', '#7dff9e', '#ffffff'];
type Pick = { o: THREE.Object3D; e: Item };

export class View {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(65, 0.5, 0.5, 1000); world: World; fx: Fx; text: TextBatch;
  private player = new THREE.Group(); private model: THREE.Group | null = null; private mats!: Mats; private tier = -1; private trails: Trail[]; private shadow: THREE.Mesh;
  private coins: THREE.InstancedMesh; private streaks: THREE.InstancedMesh; private sp: THREE.Vector3[] = []; private picks = new Map<number, Pick>(); private protos: Record<string, THREE.Object3D>; private flag: THREE.Group; private o = new THREE.Object3D();
  private t = 0; private bank = 0; private camP = new THREE.Vector3(); private look = new THREE.Vector3(); private snap = true; private last = new THREE.Vector3(); private evolveT = 0; private endT = -1; private fov = 60; private base = 60; private from = 0;
  quality = 0; private acc = 0; private frames = 0; livery: Livery = LIVERIES[0];

  constructor(canvas: HTMLCanvasElement) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })); r.outputColorSpace = THREE.SRGBColorSpace;
    this.world = new World(this.scene); this.fx = new Fx(this.scene); this.text = new TextBatch(); this.scene.add(this.text.mesh, this.player); this.trails = [new Trail(this.scene, 30, 0.045), new Trail(this.scene, 30, 0.045)];
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTexture(), color: '#0a1030', transparent: true, depthWrite: false, fog: false })); this.shadow.renderOrder = 2; this.scene.add(this.shadow);
    const face = new THREE.MeshLambertMaterial({ map: coinTexture(), emissive: '#ffffff', emissiveMap: coinTexture(), emissiveIntensity: 0.45 });
    this.coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.05, 1.05, 0.3, 16).rotateX(Math.PI / 2), [new THREE.MeshLambertMaterial({ color: '#e08a00', emissive: '#7a4300' }), face, face], COIN_MAX);
    this.streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4, depthWrite: false, fog: false }), STREAKS);
    for (const m of [this.coins, this.streaks]) { m.frustumCulled = false; m.count = 0; this.scene.add(m); } for (let i = 0; i < STREAKS; i++) this.sp.push(new THREE.Vector3(0, 0, 999));
    this.protos = props(); this.flag = bestFlag(); this.scene.add(this.flag);
    this.setLivery(LIVERIES[0]); this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, [2, 1.5, 1.15, 1][this.quality])); this.renderer.setSize(w, h, false);
    this.cam.aspect = w / h; this.base = THREE.MathUtils.clamp(2 * Math.atan(0.36 / this.cam.aspect) * 57.3, 50, 74); this.cam.updateProjectionMatrix();
  }
  setLivery(l: Livery) { this.livery = l; this.mats = paint(l.body, l.accent, l.dark); const t = Math.max(0, this.tier); this.tier = -1; this.setTier(t); }
  setTier(t: number) {
    if (t === this.tier) return; this.tier = t; if (this.model) this.player.remove(this.model); this.model = planeKit(t).bake(this.mats, false); this.player.add(this.model);
    FLAME_MAT.color.set(t >= 9 ? TIERS[t].trail : t >= 8 ? '#7ad7ff' : '#ffb14d'); for (const q of this.trails) (q.mesh.material as THREE.MeshBasicMaterial).color.set(TIERS[t].trail);
  }
  evolve(t: number) { this.setTier(t); this.evolveT = 1; const p = this.player.position; this.fx.ring(p.x, p.y, p.z, 7, '#ffffff', 0.8); this.fx.burst(p.x, p.y, p.z, ['#ffe14d', '#ffffff', TIERS[t].trail], 60, 12, 0.4, 1.1); this.fx.flash(p.x, p.y, p.z, 14, '#ffffff', 0.45); this.fx.kick(0.3); }
  sparkle() { const p = this.player.position; this.fx.ring(p.x, p.y, p.z, 4, '#ffe14d', 0.5); this.fx.burst(p.x, p.y, p.z, ['#ffe14d', '#ffffff'], 14, 7, 0.3, 0.6); }

  begin(s: Flight) {
    for (const v of this.picks.values()) this.scene.remove(v.o); this.picks.clear(); this.fx.clear(); this.trails.forEach(t => t.reset()); this.from = 0; this.world.begin(s.route); this.setTier(s.tier); this.snap = true; this.endT = -1; this.bank = 0; this.last.set(s.x, s.y, -s.d);
    this.flag.visible = s.best > 60 && s.best < s.route.length; this.flag.position.set(0, 0, -s.best);
  }

  react(e: Ev, s: Flight) {
    const fx = this.fx, x = s.x, y = s.y, z = -s.d, cash = (c: number, label = '', size = 0.8) => fx.pop(label + '+' + fmt(c), x + (Math.random() - 0.5) * 2, y + 1.6, z - 1, '#ffd94a', size, 0.75, 3);
    switch (e.t) {
      case 'launch': fx.ring(x, y, z, 6 + e.q * 5, '#ffffff', 0.5); fx.burst(x, y, z + 2, ['#ffffff', '#ffe14d', '#ff4d3d'], 20 + e.q * 40, 9, 0.4, 0.8); fx.kick(0.3 + e.q * 0.5); break;
      case 'item': {
        const i = e.i; if (i.kind === 'coin') { fx.flash(i.x, i.y, -i.d, 4, '#ffd23d', 0.18); cash(e.cash, '', 0.62); }
        else if (i.kind === 'fuel') { fx.ring(x, y, z, 5, '#5dff9e', 0.5); fx.burst(x, y, z, ['#5dff9e', '#ffffff'], 18, 9, 0.35, 0.6, 30); fx.pop('FUEL!', x, y + 2, z, '#8dffbd', 1.2, 0.9); }
        else if (i.kind === 'turbo') { fx.ring(x, y, z, 7, '#ff9d2e', 0.6); fx.burst(x, y, z, ['#ff9d2e', '#ffe14d', '#ffffff'], 26, 12, 0.4, 0.7, 30); fx.pop('TURBO!', x, y + 2, z, '#ffc05a', 1.4, 0.9); fx.kick(0.45); }
        else { const c = PARTY[Math.floor(i.ph * 3) % 4]; fx.burst(i.x, i.y, -i.d, [c, c, '#ffffff'], 18, 11, 0.4, 0.6, 25); fx.flash(i.x, i.y, -i.d, 6, c, 0.2); cash(e.cash, 'POP! ', 0.9); } break;
      }
      case 'skip': fx.burst(x, 1.6, z, ['#ffffff', '#c9f4ff'], 26, 11, 0.5, 0.7, s.v * 0.5); fx.ring(x, 1.8, z, 6, '#ffffff', 0.6, true); fx.pop('SKIP!', x, y + 2, z, '#ffffff', 1.1, 0.8); fx.kick(0.4); break;
      case 'bump': fx.burst(x, y, z - 1, ['#ff7a3d', '#ffd23d', '#8a8fa8', '#ffffff'], e.hard > 0.5 ? 34 : 12, 12, 0.5, 0.8); if (e.hard > 0.5) { fx.flash(x, y, z - 1, 10, '#ff9a3d', 0.3); fx.pop('OUCH!', x, y + 2, z, '#ff8593', 1.3, 0.8); } fx.kick(e.hard); break;
      case 'near': cash(e.cash, 'CLOSE! ', 1.05); break; case 'roll': cash(e.cash, 'BARREL ROLL ', 0.95); break; case 'skim': cash(e.cash, 'SKIM ', 0.8); break;
      case 'arrive': fx.pop('RUNWAY!', x, y + 3, z - 6, '#ffe14d', 2, 1.3); break; case 'best': fx.pop('NEW BEST!', x, y + 3, z - 4, '#ffe14d', 1.8, 1.4); fx.burst(x, y, z, PARTY, 44, 12, 0.4, 1, 30); break;
      case 'touchdown': fx.burst(x, 1.6, z, ['#ffffff', '#cfcfdc'], 22, 7, 0.5, 0.7); fx.kick(0.35); break;
      case 'strip': fx.pop('×' + stripMult(e.i), x, y + 3, z - 2, '#ffe14d', 1.5, 0.7); break;
      case 'end': this.endT = 0; if (e.arrived) { fx.burst(x, y + 1, z, PARTY, 130, 17, 0.45, 1.8); fx.ring(x, y, z, 9, '#ffe14d', 0.8); } else { fx.burst(x, 1.6, z, ['#ffffff', '#c9f4ff'], 50, 10, 0.55, 1); fx.ring(x, 1.8, z, 9, '#ffffff', 0.8, true); } fx.kick(0.5); break;
    }
  }

  frame(s: Flight, dt: number, real: number, home: boolean) {
    this.t += dt; const t = this.t, z = -s.d, P = this.player, ready = s.phase === 'ready', v3 = new THREE.Vector3(); if (this.endT >= 0) this.endT += dt;
    // Aircraft attitude
    const want = ready ? 0 : -s.yaw * 1.25 - s.kx * 0.012; this.bank += (want - this.bank) * Math.min(1, dt * 9); this.evolveT = Math.max(0, this.evolveT - real * 0.9);
    const roll = s.rollT > 0 ? ((r => r * r * (3 - 2 * r))(1 - s.rollT / 0.95)) * Math.PI * 2 * -s.rollDir : 0, sunk = this.endT >= 0 && !s.arrived ? Math.min(1.3, this.endT * 1.2) : 0;
    P.position.set(s.x, s.y + (ready ? Math.sin(t * 2) * 0.12 : 0) - sunk, z); P.rotation.set(s.pitch + (s.stalled && !ready ? Math.sin(t * 30) * 0.03 : 0), -s.yaw * 0.9 + (home ? Math.sin(t * 0.6) * 0.16 : 0), this.bank + roll + (this.evolveT ** 2) * Math.PI * 6, 'YXZ'); P.scale.setScalar(1 + Math.sin(this.evolveT * Math.PI) * 0.6); if (sunk) P.rotation.x = -sunk * 0.4;
    if (this.model) { const on = s.burning || home; for (const p of this.model.userData.spin) p.rotation.z += dt * (on ? 36 : s.v * 0.12); for (const f of this.model.userData.flames as THREE.Mesh[]) { f.visible = on; const r = f.userData.r; f.scale.set(r, r, r * (s.turbo > 0 ? 11 : 5 + Math.sin(t * 60 + f.position.x * 9) * 1.4)); } }
    P.updateMatrixWorld(true); if (dt > 0 && !ready) ((this.model?.userData.tips ?? []) as [number, number, number][]).slice(0, 2).forEach((p, i) => this.trails[i].push(v3.set(...p).applyMatrix4(this.model!.matrixWorld)));
    for (const q of this.trails) q.mesh.visible = !ready;
    const low = Math.max(0, 1 - s.y / 45); this.shadow.visible = !ready; this.shadow.position.set(s.x, 1.7, z); this.shadow.scale.setScalar(4.5 + (1 - low) * 5); (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.15 + low * 0.55;

    // Chase camera: lags the plane, tilts into turns, stretches with speed
    const want3 = new THREE.Vector3(), look = new THREE.Vector3(), rush = Math.min(1, s.v / 110);
    if (home) { want3.set(s.x + 3.4 + Math.sin(t * 0.3) * 0.8, s.y + 3.1, z + 8.6); look.set(s.x, s.y - 0.5, z); }
    else if (this.endT >= 0) { const a = 0.5 + this.endT * 0.35; want3.set(s.x + Math.sin(a) * 9, Math.max(4.5, s.y + 4), z + Math.cos(a) * 9); look.set(s.x, s.y + 0.4, z); }
    else { const back = 9.4 + rush * 1.6; want3.set(s.x - Math.sin(s.yaw) * 5, Math.max(FLOOR + 1.8, s.y + 3.5 - s.pitch * 3.2), z + back); look.set(s.x + Math.sin(s.yaw) * 10, s.y + 0.9 + s.pitch * 7, z - 15); }
    // Carry the camera forward with the plane so lag only ever shows in x and y.
    const dx = P.position.x - this.last.x, dz = z - this.last.z; this.last.set(P.position.x, s.y, z); this.camP.z += dz; this.look.z += dz; const k = this.snap ? 1 : 1 - Math.exp(-real * (home || this.endT >= 0 ? 4 : 7)); this.snap = false; this.camP.lerp(want3, k); this.look.lerp(look, k);
    const q = this.fx.shake ** 2 * 0.7; this.cam.position.copy(this.camP).add(v3.set((Math.random() - 0.5) * q, (Math.random() - 0.5) * q, 0)); this.cam.up.set(Math.sin(this.bank * -0.22), 1, 0); this.cam.lookAt(this.look);
    this.fov += (this.base + (home ? -8 : rush * 11 + (s.turbo > 0 ? 9 : 0)) - this.fov) * Math.min(1, real * 4); if (Math.abs(this.cam.fov - this.fov) > 0.02) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); } this.cam.updateMatrixWorld();

    this.text.begin(this.cam); this.world.update(this.cam.position.x, z, t); this.items(s, t); this.wind(s, dt, rush, ready);
    const L = s.route.length; for (let m = 250; m < L; m += 250) { const d = m - s.d; if (d > 12 && d < 230) this.text.add(m + ' m', 0, 2.2, -m, 5, '#ffffff', 0.4 * Math.min(1, (230 - d) / 60), true); }
    if (L - s.d < 520) for (let i = 0; i < STRIPS; i++) { const d = L + (i + 0.5) * STRIP; if (d > s.d - 6) this.text.add('×' + stripMult(i), 0, 1.35, -d, 8, '#ffffff', 0.92, true); }
    if (this.flag.visible) { const d = s.best - s.d; this.flag.children[1].rotation.y = Math.sin(t * 4) * 0.25; if (d > -5 && d < 400) this.text.add('BEST ' + Math.round(s.best) + ' m', 0, 13.6, -s.best, 2.4, '#ffe14d'); }
    this.fx.update(dt, -dz, this.cam, this.text, dx, 0); this.text.end(); this.renderer.render(this.scene, this.cam); this.adapt(real);
  }

  private items(s: Flight, t: number) {
    const o = this.o, es = s.route.items; let n = 0; while (this.from < es.length && es[this.from].d < s.d - 25) this.from++;
    for (let i = this.from; i < es.length; i++) {
      const e = es[i], dd = e.d - s.d; if (dd > 330) break;
      if (e.kind === 'coin') { if (e.dead || n >= COIN_MAX) continue; const a = Math.min(1, (330 - dd) / 50); o.position.set(e.x, e.y + Math.sin(t * 3 + e.d) * 0.15, -e.d); o.rotation.set(0, t * 3.2 + e.d * 0.06, 0); o.scale.setScalar(a); o.updateMatrix(); this.coins.setMatrixAt(n++, o.matrix); continue; }
      let v = this.picks.get(e.id); if (e.dead) continue; if (!v) { const g = this.protos[e.kind === 'balloon' ? 'balloon' + (Math.floor(e.ph * 3) % 4) : e.kind].clone(); this.scene.add(g); v = { o: g, e }; this.picks.set(e.id, v); }
      const g = v.o; g.position.set(e.x, e.y, -e.d); g.scale.setScalar(Math.min(1, (330 - dd) / 50));
      if (e.kind === 'fuel' || e.kind === 'turbo') { g.position.y += Math.sin(t * 2.6 + e.ph) * 0.35; g.rotation.set(0.15, t * 1.7, 0.12); } else if (e.kind === 'balloon') { g.position.y += Math.sin(t * 1.6 + e.ph) * 0.4; g.rotation.z = Math.sin(t + e.ph) * 0.12; }
      else if (e.kind === 'thermal') { g.children.forEach((c, k) => { const f = (t * 0.35 + k / g.children.length) % 1; c.position.y = f * 44; c.rotation.y = t * 2 + k; ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = Math.sin(f * Math.PI) * 0.55; }); }
      else if (e.kind === 'storm') { g.position.x += Math.sin(t * 0.5 + e.ph) * 1.5; g.children[1].visible = Math.sin(t * 9 + e.ph * 7) + Math.sin(t * 23) > 1.35; }
    }
    this.coins.count = n; this.coins.instanceMatrix.needsUpdate = true; for (const [id, v] of this.picks) if (v.e.dead || v.e.d < s.d - 25) { this.scene.remove(v.o); this.picks.delete(id); }
  }
  /** Speed lines around the camera, denser and longer the faster you go. */
  private wind(s: Flight, dt: number, rush: number, ready: boolean) {
    const o = this.o, c = this.cam.position, n = ready || this.endT >= 0 ? 0 : Math.floor(STREAKS * Math.max(0, rush * 1.5 - 0.25 + (s.turbo > 0 ? 0.6 : 0)) * 0.7); o.rotation.set(0, 0, 0);
    this.streaks.count = Math.min(STREAKS, n); for (let i = 0; i < this.streaks.count; i++) { const p = this.sp[i]; if (p.z > c.z + 2 || p.z < c.z - 130) { const a = Math.random() * 6.28, r = 5 + Math.random() * 15; p.set(c.x + Math.cos(a) * r, Math.max(1.8, c.y + Math.sin(a) * r), c.z - 30 - Math.random() * 90); } p.z += s.v * 0.25 * dt; o.position.copy(p); o.scale.set(1, 1, 2 + rush * 9); o.updateMatrix(); this.streaks.setMatrixAt(i, o.matrix); } this.streaks.instanceMatrix.needsUpdate = true;
    if (s.phase === 'fly' && s.y < 4.6 && !s.arrived && dt > 0) this.fx.burst(s.x, 1.5, -s.d + 1.5, ['#ffffff', '#d8f6ff'], 2, 4, 0.4, 0.45, s.v * 0.3);
    if (s.inThermal && Math.random() < 0.4) this.fx.burst(s.x, s.y - 1, -s.d, '#fff2b0', 1, 3, 0.25, 0.5, s.v * 0.8);
  }
  /** Step quality down on slow devices; never back up mid-session, to avoid flapping. */
  private adapt(real: number) { this.acc += real; if (++this.frames < 90) return; const avg = this.acc / this.frames; this.acc = this.frames = 0; if (avg > 0.024 && this.quality < 3 && !document.hidden) { this.quality++; this.resize(); } }

  /** Studio shots of every aircraft for the hangar. */
  portraits(): string[] {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(260, 190); const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(20.5, 260 / 190, 0.1, 50); c.position.set(3.1, 3.7, 6.4); c.lookAt(0, 0.05, 0.05);
    const d = new THREE.DirectionalLight('#fff4e0', 2.3); d.position.set(-3, 8, 4); s.add(d, new THREE.HemisphereLight('#e4f0ff', '#5b6890', 1.5)); const m = paint(this.livery.body, this.livery.accent, this.livery.dark);
    const out = TIERS.map((_, i) => { const g = planeKit(i).bake(m, false); g.rotation.y = 0.35; s.add(g); r.render(s, c); s.remove(g); return r.domElement.toDataURL('image/webp', 0.9); }); r.dispose(); r.forceContextLoss(); return out;
  }
}

/** Pickups carry some of their own light so they read in every world. */
const lit = (a: string, b: string, c: string, g?: string) => { const m = paint(a, b, c, g); for (const k of ['body', 'accent', 'dark'] as const) { const q = m[k] as THREE.MeshLambertMaterial; q.emissive.copy(q.color); q.emissiveIntensity = 0.4; } return m; };
function props(): Record<string, THREE.Object3D> {
  const out: Record<string, THREE.Object3D> = {}, halo = (c: string, s: number) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: c, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.scale.setScalar(s); return m; };
  const can = new Kit(), g = lit('#2ecc71', '#ffffff', '#14663a'); can.box('body', 1.9, 2.3, 1, [0, 0, 0]).box('accent', 1.35, 0.4, 1.06, [0, 0.1, 0]).box('accent', 0.4, 1.35, 1.06, [0, 0.1, 0]).box('dark', 0.9, 0.3, 0.4, [-0.3, 1.45, 0]).box('dark', 0.45, 0.6, 0.5, [0.65, 1.35, 0], [0, 0, -0.5]);
  out.fuel = new THREE.Group().add(can.bake(g, false), halo('#5dff9e', 7));
  const tb = new Kit(), o = lit('#ff7a1a', '#ffe14d', '#38405c', '#fff3b0'); tb.tube('body', 0.62, 0.72, 2.1, [0, 0, 0]).ball('accent', 0.62, [0, 0, -1.1], [1, 1, 1.2]).tube('dark', 0.5, 0.72, 0.45, [0, 0, 1.25]).tube('accent', 0.74, 0.76, 0.3, [0, 0, 0.35]); for (const r of [0, 2.09, 4.19]) tb.add('accent', new THREE.BoxGeometry(0.12, 0.9, 0.9), [Math.sin(r) * 0.95, Math.cos(r) * 0.95, 0.85], [0, 0, -r]); tb.ball('glow', 0.4, [0, 0, 1.45]);
  const tg = tb.bake(o, false); tg.rotation.x = 0.5; out.turbo = new THREE.Group().add(tg, halo('#ff9d2e', 7));
  PARTY.slice(0, 4).forEach((c, i) => { const k = new Kit(); k.ball('body', 1.35, [0, 0, 0], [1, 1.18, 1], false, 12).add('body', new THREE.ConeGeometry(0.28, 0.4, 6), [0, -1.7, 0]).strut('dark', [0, -1.8, 0], [0.25, -4.2, 0], 0.035).ball('glass', 0.24, [-0.5, 0.6, 1.05], [0.8, 1.2, 0.4]); out['balloon' + i] = k.bake(lit(c, '#ffffff', '#ffffff'), false); });
  const th = new THREE.Group(), sw = new THREE.TorusGeometry(6, 0.16, 4, 26, 4.4).rotateX(Math.PI / 2); for (let i = 0; i < 9; i++) th.add(new THREE.Mesh(sw, new THREE.MeshBasicMaterial({ color: '#fff0a8', transparent: true, depthWrite: false, fog: false }))); out.thermal = th;
  const st = new Kit(); for (const [x, y, z, r] of [[0, 0, 0, 5], [5, -0.6, 0.6, 3.8], [-5, -0.4, 0, 4], [1.5, 2.4, -1, 3.8]]) st.add('body', new THREE.IcosahedronGeometry(r, 1), [x, y, z], [0, 0, 0], [1, 0.72, 1]); const bolt = new Kit(); bolt.raw('glow', [[0, -2, 3], [-1.8, -7, 3], [0.2, -6.4, 3], [0.2, -6.4, 3], [-1.8, -7, 3], [-1.2, -12, 3], [0.2, -6.4, 3], [1.6, -5.8, 3], [0, -2, 3], [0.2, -6.4, 3], [-1.2, -12, 3], [1.4, -6.6, 3]] as any);
  const bm = paint('#fff', '#fff', '#fff', '#fff27a'); (bm.glow as THREE.MeshBasicMaterial).side = THREE.DoubleSide; out.storm = new THREE.Group().add(st.bake(paint('#59608a', '#59608a', '#59608a'), false), bolt.bake(bm, false)); return out;
}
function bestFlag() { const k = new Kit(), m = paint('#ff4d3d', '#fff6e3', '#38405c'), g = new THREE.Group(); k.strut('accent', [0, 0, 0], [0, 12, 0], 0.18).ball('body', 1.5, [0, 1.6, 0], [1, 0.7, 1]); const f = new Kit(); f.raw('body', [[0, 11.8, 0], [0, 8.2, 0], [5.2, 10, 0], [0, 11.8, 0], [5.2, 10, 0], [0, 8.2, 0]]); g.add(k.bake(m, false), f.bake(m, false)); return g; }
function coinTexture() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; const d = (r: number, f: string) => { g.fillStyle = f; g.beginPath(); g.arc(64, 64, r, 0, 7); g.fill(); }; g.fillStyle = '#ffbe1a'; g.fillRect(0, 0, 128, 128); d(62, '#ffd23d'); d(47, '#f0a000'); d(43, '#ffc41f'); g.fillStyle = '#fff1b0'; g.beginPath(); g.moveTo(64, 32); g.lineTo(92, 88); g.lineTo(64, 74); g.lineTo(36, 88); g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
