import * as THREE from 'three';

/** Tiny low-poly modelling kit: accumulate parts into material slots, then bake to a few flat-shaded meshes. */
export type Slot = 'body' | 'accent' | 'dark' | 'glass' | 'glow' | 'metal' | 'wood';
type V3 = [number, number, number];
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();

export class Kit {
  slots = new Map<Slot, number[]>();
  props: { pos: V3; r: number; blades: number }[] = [];
  jets: { pos: V3; r: number }[] = [];
  tips: V3[] = [];
  private last: number[] = []; private lastSlot: Slot = 'body'; private lastLen = 0;
  add(slot: Slot, geo: THREE.BufferGeometry, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], scale: V3 | number = 1, mirror = false) {
    const s: V3 = typeof scale === 'number' ? [scale, scale, scale] : scale;
    M.compose(new THREE.Vector3(...pos), Q.setFromEuler(E.set(...rot)), new THREE.Vector3(...s));
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(M);
    const p = g.attributes.position.array, out = this.slots.get(slot) ?? [];
    this.slots.set(slot, out);
    for (let i = 0; i < p.length; i++) out.push(p[i]);
    if (mirror) for (let i = 0; i < p.length; i += 9) for (const k of [0, 2, 1]) out.push(-p[i + k * 3], p[i + k * 3 + 1], p[i + k * 3 + 2]);
    return this;
  }
  box(s: Slot, w: number, h: number, l: number, pos: V3, rot?: V3, mirror = false) { return this.add(s, new THREE.BoxGeometry(w, h, l), pos, rot, 1, mirror); }
  ball(s: Slot, r: number, pos: V3, scale: V3 = [1, 1, 1], mirror = false, seg = 10) { return this.add(s, new THREE.SphereGeometry(r, seg, Math.max(6, seg - 3)), pos, [0, 0, 0], scale, mirror); }
  /** Cylinder along z; r1 at the nose (-z), r2 at the tail. */
  tube(s: Slot, r1: number, r2: number, l: number, pos: V3, seg = 10, scale: V3 = [1, 1, 1], mirror = false) {
    return this.add(s, new THREE.CylinderGeometry(r2, r1, l, seg).rotateX(Math.PI / 2), pos, [0, 0, 0], scale, mirror);
  }
  strut(s: Slot, a: V3, b: V3, r = 0.03, mirror = false) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length();
    const g = new THREE.CylinderGeometry(r, r, l, 5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    return this.add(s, g, A.add(B).multiplyScalar(0.5).toArray() as V3, [0, 0, 0], 1, mirror);
  }
  /** Tapered wing panel from (x0,y0) out to (x1,y1). z = leading edge, c = chord. */
  wing(s: Slot, x0: number, y0: number, z0: number, c0: number, x1: number, y1: number, z1: number, c1: number, th = 0.09, mirror = true, t1 = th / 3.4) {
    const t0 = th / 2;
    this.last = [x0, y0, z0, c0, x1, y1, z1, c1, t0, t1]; this.lastSlot = s; this.lastLen = this.slots.get(s)?.length ?? 0;
    const v: V3[] = [[x0, y0, z0], [x0, y0 + t0, z0 + c0 * 0.35], [x0, y0, z0 + c0], [x0, y0 - t0, z0 + c0 * 0.35], [x1, y1, z1], [x1, y1 + t1, z1 + c1 * 0.35], [x1, y1, z1 + c1], [x1, y1 - t1, z1 + c1 * 0.35]];
    const q = [[0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], idx: number[] = [];
    for (const [a, b, c, d] of q) idx.push(a, b, c, a, c, d);
    idx.push(4, 7, 6, 4, 6, 5, 0, 1, 2, 0, 2, 3);
    return this.raw(s, idx.map(i => v[i]), mirror);
  }
  /** Repaint the last wing between span fractions a..b by re-cutting it into segments (no overlap, no z-fighting). */
  band(s: Slot, a: number, b: number) {
    const [x0, y0, z0, c0, x1, y1, z1, c1, t0, t1] = this.last, own = this.lastSlot, L = (p: number, q: number, f: number) => p + (q - p) * f;
    this.slots.get(own)!.length = this.lastLen;
    for (const [p, q, slot] of [[0, a, own], [a, b, s], [b, 1, own]] as [number, number, Slot][]) if (q > p)
      this.wing(slot, L(x0, x1, p), L(y0, y1, p), L(z0, z1, p), L(c0, c1, p), L(x0, x1, q), L(y0, y1, q), L(z0, z1, q), L(c0, c1, q), L(t0, t1, p) * 2, true, L(t0, t1, q));
    return this;
  }
  /** Vertical fin in the yz plane. */
  fin(s: Slot, x: number, y0: number, z0: number, c0: number, y1: number, z1: number, c1: number, x1 = x, th = 0.07, mirror = false) {
    const t = th / 2, v: V3[] = [[x, y0, z0], [x + t, y0, z0 + c0 * 0.4], [x, y0, z0 + c0], [x - t, y0, z0 + c0 * 0.4], [x1, y1, z1], [x1 + t * 0.6, y1, z1 + c1 * 0.4], [x1, y1, z1 + c1], [x1 - t * 0.6, y1, z1 + c1 * 0.4]];
    const idx: number[] = [];
    for (const [a, b, c, d] of [[0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) idx.push(a, c, b, a, d, c);
    idx.push(4, 6, 5, 4, 7, 6);
    return this.raw(s, idx.map(i => v[i]), mirror);
  }
  raw(s: Slot, verts: V3[], mirror = false) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(verts.flat(), 3));
    return this.add(s, g, [0, 0, 0], [0, 0, 0], 1, mirror);
  }
  prop(pos: V3, r: number, blades = 2) { this.props.push({ pos, r, blades }); return this; }
  jet(pos: V3, r: number, mirror = false) { this.jets.push({ pos, r }); if (mirror) this.jets.push({ pos: [-pos[0], pos[1], pos[2]], r }); return this; }
  tip(...p: V3) { this.tips.push(p); return this; }

  bake(mats: Record<Slot, THREE.Material>, shadows = true): THREE.Group {
    const g = new THREE.Group();
    for (const [slot, pos] of this.slots) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mats[slot]); m.castShadow = shadows && slot !== 'glow'; m.name = slot; g.add(m);
    }
    const spin: THREE.Object3D[] = [], flames: THREE.Mesh[] = [];
    for (const p of this.props) {
      const h = new THREE.Group(); h.position.set(...p.pos);
      for (let i = 0; i < p.blades; i++) { const b = new THREE.Mesh(BLADE, mats.dark); b.scale.set(p.r * 0.16, p.r, 0.04); b.rotation.z = (i / p.blades) * Math.PI * 2; b.geometry = BLADE; h.add(b); }
      const disc = new THREE.Mesh(DISC, DISC_MAT); disc.scale.setScalar(p.r); h.add(disc);
      g.add(h); spin.push(h);
    }
    for (const j of this.jets) { const f = new THREE.Mesh(FLAME, FLAME_MAT); f.position.set(...j.pos); f.scale.set(j.r, j.r, j.r * 5); f.userData.r = j.r; g.add(f); flames.push(f); }
    g.userData = { spin, flames, tips: this.tips };
    return g;
  }
}
const BLADE = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const DISC = new THREE.CircleGeometry(1, 24);
const DISC_MAT = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
const FLAME = new THREE.ConeGeometry(1, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
export const FLAME_MAT = new THREE.MeshBasicMaterial({ color: '#7ad7ff', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });

/** Flat-shaded Lambert with a cheap fresnel rim so silhouettes pop against any sky. */
export function rimMat(color: string, rim = 0.35, extra: THREE.MeshLambertMaterialParameters = {}) {
  const m = new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float rimF = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.6);
      outgoingLight += rimF * ${rim.toFixed(2)} * (diffuseColor.rgb * 0.5 + 0.5);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'rim' + rim;
  return m;
}
export type Mats = Record<Slot, THREE.MeshLambertMaterial | THREE.MeshBasicMaterial>;
export function paint(body: string, accent: string, dark: string, glow = '#7ff6ff'): Mats {
  return {
    body: rimMat(body), accent: rimMat(accent), dark: rimMat(dark, 0.25), metal: rimMat('#b9c3d4', 0.5), wood: rimMat('#b5773d'),
    glass: rimMat('#4fb7e8', 0.9), glow: new THREE.MeshBasicMaterial({ color: glow }),
  };
}
