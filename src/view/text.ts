import * as THREE from 'three';
/** Every in-world number is drawn from one glyph atlas in a single draw call, rebuilt per frame. */
const CHARS = "0123456789+-×÷.,KMBTQ%!?:/'· ABCDEFGHIJLNOPRSUVWXYZabcdefghijklmnopqrstuvwxyz";
const CELL = 96, COLS = 10, FS = 66;
export class TextBatch {
  mesh: THREE.Mesh; private pos: Float32Array; private uv: Float32Array; private col: Float32Array; private n = 0;
  private geo = new THREE.BufferGeometry(); private adv: Record<string, number> = {}; private at: Record<string, [number, number]> = {};
  private R = new THREE.Vector3(1, 0, 0); private U = new THREE.Vector3(0, 1, 0); private c = new THREE.Color(); private cache = new Map<string, THREE.Color>();
  constructor(private max = 1500) {
    const cv = document.createElement('canvas'), rows = Math.ceil(CHARS.length / COLS), W = 1024, H = 1024; cv.width = W; cv.height = H;
    const g = cv.getContext('2d')!; g.font = `${FS}px "Lilita One"`; g.textBaseline = 'middle'; g.textAlign = 'center'; g.lineJoin = 'round';
    [...CHARS].forEach((ch, i) => {
      const x = (i % COLS) * CELL + CELL / 2, y = Math.floor(i / COLS) * CELL + CELL / 2;
      g.strokeStyle = '#141a33'; g.lineWidth = 15; g.strokeText(ch, x, y + 3); g.strokeText(ch, x, y);
      g.fillStyle = '#fff'; g.fillText(ch, x, y);
      this.adv[ch] = g.measureText(ch).width / FS; this.at[ch] = [(x - CELL / 2) / W, 1 - (y + CELL / 2) / H];
    });
    void rows;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.generateMipmaps = true;
    this.pos = new Float32Array(max * 12); this.uv = new Float32Array(max * 8); this.col = new Float32Array(max * 16);
    const idx = new Uint16Array(max * 6); for (let i = 0; i < max; i++) idx.set([0, 1, 2, 0, 2, 3].map(k => k + i * 4), i * 6);
    const dyn = (a: Float32Array, k: number) => { const b = new THREE.BufferAttribute(a, k); b.setUsage(THREE.DynamicDrawUsage); return b; };
    this.geo.setAttribute('position', dyn(this.pos, 3)); this.geo.setAttribute('uv', dyn(this.uv, 2)); this.geo.setAttribute('color', dyn(this.col, 4)); this.geo.setIndex(new THREE.BufferAttribute(idx, 1));
    this.mesh = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 20;
  }
  begin(cam: THREE.Camera) { this.n = 0; this.R.set(1, 0, 0).applyQuaternion(cam.quaternion); this.U.set(0, 1, 0).applyQuaternion(cam.quaternion); }
  width(s: string, size: number) { let w = 0; for (const c of s) w += (this.adv[c] ?? 0.3) * size; return w; }
  add(s: string, x: number, y: number, z: number, size: number, color = '#ffffff', alpha = 1, floor = false) {
    let c = this.cache.get(color); if (!c) { c = new THREE.Color(color); this.cache.set(color, c); }
    const q = CELL / FS * size, R = floor ? FX : this.R, U = floor ? FU : this.U;
    let off = -this.width(s, size) / 2; const du = CELL / 1024;
    for (const ch of s) {
      const a = (this.adv[ch] ?? 0.3) * size, at = this.at[ch];
      if (at && ch !== ' ' && this.n < this.max) {
        const cx = off + a / 2, l = cx - q / 2, r = cx + q / 2, b = -q / 2, t = q / 2, i = this.n++;
        const P = [l, b, r, b, r, t, l, t];
        for (let k = 0; k < 4; k++) { const px = P[k * 2], py = P[k * 2 + 1], o = i * 12 + k * 3; this.pos[o] = x + R.x * px + U.x * py; this.pos[o + 1] = y + R.y * px + U.y * py; this.pos[o + 2] = z + R.z * px + U.z * py; const co = i * 16 + k * 4; this.col[co] = c.r; this.col[co + 1] = c.g; this.col[co + 2] = c.b; this.col[co + 3] = alpha; }
        this.uv.set([at[0], at[1], at[0] + du, at[1], at[0] + du, at[1] + du, at[0], at[1] + du], i * 8);
      }
      off += a;
    }
  }
  end() {
    this.geo.setDrawRange(0, this.n * 6);
    for (const [k, w] of [['position', 12], ['uv', 8], ['color', 16]] as const) { const a = this.geo.attributes[k] as THREE.BufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * w); a.needsUpdate = true; }
  }
}
const FX = new THREE.Vector3(1, 0, 0), FU = new THREE.Vector3(0, 0, -1);
