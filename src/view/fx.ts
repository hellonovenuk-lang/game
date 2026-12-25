import * as THREE from 'three';
import type { TextBatch } from './text';

interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; s: number; r: number; vr: number; g: number; c: THREE.Color }
interface Pop { s: string; x: number; y: number; z: number; t: number; max: number; size: number; color: string; vy: number }
interface Ring { m: THREE.Mesh; t: number; max: number; r: number }
const RINGS = 10, MAXP = 520, GLOWS = 90;

/** Pooled particles, glow sprites, shockwave rings and floating numbers. */
export class Fx {
  private ps: P[] = []; private pops: Pop[] = []; private rings: Ring[] = []; private mesh: THREE.InstancedMesh; private o = new THREE.Object3D();
  private glow: THREE.InstancedMesh; private gs: { x: number; y: number; z: number; t: number; max: number; s: number; c: THREE.Color }[] = []; private cols = new Map<string, THREE.Color>();
  shake = 0; private tmp = new THREE.Color();
  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.5), new THREE.MeshBasicMaterial({ fog: false }), MAXP); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.setColorAt(0, new THREE.Color());
    const tex = glowTexture();
    this.glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }), GLOWS); this.glow.frustumCulled = false; this.glow.count = 0; this.glow.renderOrder = 8; this.glow.setColorAt(0, new THREE.Color());
    scene.add(this.mesh, this.glow);
    for (let i = 0; i < RINGS; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })); m.visible = false; m.renderOrder = 9; scene.add(m); this.rings.push({ m, t: 9, max: 1, r: 1 }); }
  }
  private c(s: string) { let c = this.cols.get(s); if (!c) { c = new THREE.Color(s); this.cols.set(s, c); } return c; }
  burst(x: number, y: number, z: number, color: string | string[], n: number, speed = 8, size = 0.35, life = 0.7, drift = 0) {
    for (let i = 0; i < n && this.ps.length < MAXP; i++) {
      const a = Math.random() * 6.28, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), v = speed * (0.35 + Math.random() * 0.75), l = life * (0.6 + Math.random() * 0.6);
      this.ps.push({ x, y, z, vx: Math.cos(a) * q * v, vy: Math.sin(a) * q * v + speed * 0.25, vz: u * v - drift, life: l, max: l, s: size * (0.5 + Math.random()), r: a, vr: (Math.random() - 0.5) * 16, g: 11, c: this.c(Array.isArray(color) ? color[i % color.length] : color) });
    }
  }
  /** Flat panel shattering into shards across its width. */
  shards(x: number, y: number, z: number, w: number, h: number, color: string, drift: number) {
    for (let i = 0; i < 26 && this.ps.length < MAXP; i++) { const px = (Math.random() - 0.5) * w, py = (Math.random() - 0.5) * h, l = 0.5 + Math.random() * 0.45; this.ps.push({ x: x + px, y: y + py, z, vx: px * 3.4, vy: py * 2.4 + 3, vz: -drift * (0.4 + Math.random() * 0.8), life: l, max: l, s: 0.2 + Math.random() * 0.35, r: Math.random() * 6, vr: (Math.random() - 0.5) * 18, g: 14, c: this.c(i % 4 ? color : '#ffffff') }); }
  }
  flash(x: number, y: number, z: number, s: number, color: string, life = 0.22) { if (this.gs.length < GLOWS) this.gs.push({ x, y, z, s, t: 0, max: life, c: this.c(color) }); }
  ring(x: number, y: number, z: number, r: number, color: string, life = 0.5, flat = false) {
    const k = this.rings.reduce((a, b) => (b.t / b.max > a.t / a.max ? b : a)); k.t = 0; k.max = life; k.r = r; k.m.position.set(x, y, z); k.m.rotation.x = flat ? -Math.PI / 2 : 0; (k.m.material as THREE.MeshBasicMaterial).color.set(color); k.m.visible = true;
  }
  pop(s: string, x: number, y: number, z: number, color = '#ffffff', size = 0.9, life = 0.7, vy = 3.2) { if (this.pops.length > 46) this.pops.shift(); this.pops.push({ s, x, y, z, t: 0, max: life, size, color, vy }); }
  kick(v: number) { this.shake = Math.min(1.4, Math.max(this.shake, v)); }
  clear() { this.ps.length = 0; this.pops.length = 0; this.gs.length = 0; for (const r of this.rings) { r.t = 9; r.m.visible = false; } }
  /** follow = forward distance the camera moved this frame, so popups keep pace. */
  update(dt: number, follow: number, cam: THREE.Camera, text: TextBatch) {
    const o = this.o; this.shake = Math.max(0, this.shake - dt * 2.6);
    let w = 0;
    for (const p of this.ps) { p.life -= dt; if (p.life <= 0) continue; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.vr * dt; o.position.set(p.x, p.y, p.z); o.rotation.set(p.r, p.r * 0.7, 0); o.scale.setScalar(p.s * Math.min(1, p.life / p.max * 1.8)); o.updateMatrix(); this.mesh.setMatrixAt(w, o.matrix); this.mesh.setColorAt(w, p.c); this.ps[w++] = p; }
    this.ps.length = w; this.mesh.count = w; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true;
    w = 0; o.quaternion.copy(cam.quaternion);
    for (const g of this.gs) { g.t += dt; if (g.t >= g.max) continue; g.z -= follow * 0.6; const k = g.t / g.max; o.position.set(g.x, g.y, g.z); o.scale.setScalar(g.s * (0.6 + k * 0.7)); o.updateMatrix(); this.glow.setMatrixAt(w, o.matrix); this.glow.setColorAt(w, this.tmp.copy(g.c).multiplyScalar((1 - k) * (1 - k))); this.gs[w++] = g; }
    this.gs.length = w; this.glow.count = w; this.glow.instanceMatrix.needsUpdate = true; this.glow.instanceColor!.needsUpdate = true;
    for (const r of this.rings) if (r.m.visible) { r.t += dt; const k = r.t / r.max; if (k >= 1) { r.m.visible = false; continue; } r.m.position.z -= follow; r.m.scale.setScalar(r.r * (1 - (1 - k) ** 3)); (r.m.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.9; }
    w = 0;
    for (const p of this.pops) { p.t += dt; const k = p.t / p.max; if (k >= 1) continue; p.z -= follow; p.y += p.vy * dt * (1 - k); const s = k < 0.15 ? 0.6 + k / 0.15 * 0.6 : 1.2 - Math.min(0.2, (k - 0.15) * 1.2); text.add(p.s, p.x, p.y, p.z, p.size * s, p.color, k > 0.65 ? (1 - k) / 0.35 : 1); this.pops[w++] = p; }
    this.pops.length = w;
  }
}
export function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(0.6, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}
/** A fading ribbon behind a wingtip. */
export class Trail {
  mesh: THREE.Mesh; private pts: THREE.Vector3[] = []; private pos: Float32Array; private geo = new THREE.BufferGeometry();
  constructor(scene: THREE.Scene, private n = 22, private w = 0.07) {
    this.pos = new Float32Array(n * 6); const a = new Float32Array(n * 8), idx: number[] = [];
    for (let i = 0; i < n; i++) { const f = (1 - i / (n - 1)) ** 1.6 * 0.75; a.set([1, 1, 1, f, 1, 1, 1, f], i * 8); if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('color', new THREE.BufferAttribute(a, 4)); this.geo.setIndex(idx);
    this.mesh = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  reset() { this.pts.length = 0; }
  push(p: THREE.Vector3) {
    if (!this.pts.length) for (let i = 0; i < this.n; i++) this.pts.push(p.clone());
    const last = this.pts.pop()!; last.copy(p); this.pts.unshift(last);
    this.pts.forEach((q, i) => { const w = this.w * (1 - i / this.n); this.pos.set([q.x - w, q.y, q.z, q.x + w, q.y, q.z], i * 6); }); this.geo.attributes.position.needsUpdate = true;
  }
}
