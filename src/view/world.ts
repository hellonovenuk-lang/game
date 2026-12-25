import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from '../core/data';

interface Look { top: string; mid: string; low: string; sun: string; sunPos: [number, number, number]; sky: string; ground: string; light: string; ground1: string; ground2: string; foam: string; lane: string; stars: number; aurora: number; wave: number; intensity: number; hemi: number }
const LOOKS: Look[] = [
  { top: '#1d7fd1', mid: '#7fd4ee', low: '#fff0c9', sun: '#fffbe0', sunPos: [-0.45, 0.24, -1], sky: '#cfeeff', ground: '#4d8fa8', light: '#fff1d6', ground1: '#0fa3b8', ground2: '#33cfc9', foam: '#d8fff4', lane: '#ffffff', stars: 0, aurora: 0, wave: 1, intensity: 2.1, hemi: 1.55 },
  { top: '#3a6fb8', mid: '#ffbf86', low: '#ffe3b0', sun: '#fff0c0', sunPos: [0.4, 0.2, -1], sky: '#ffe3c4', ground: '#a8593a', light: '#ffe0b0', ground1: '#d9733f', ground2: '#eb9a55', foam: '#f7bd78', lane: '#fff1d0', stars: 0, aurora: 0, wave: 0.5, intensity: 2.2, hemi: 1.35 },
  { top: '#0a0b2e', mid: '#3a1c6b', low: '#ff4f8b', sun: '#ff9fc0', sunPos: [0.1, 0.12, -1], sky: '#a9a0ff', ground: '#4a2a7a', light: '#cfc4ff', ground1: '#10103c', ground2: '#1f1b5e', foam: '#ff5fa8', lane: '#59f3ff', stars: 0.6, aurora: 0, wave: 0.45, intensity: 1.7, hemi: 1.5 },
  { top: '#6c5bd6', mid: '#ff9ecb', low: '#ffe6c7', sun: '#fff5df', sunPos: [-0.25, 0.16, -1], sky: '#ffe6f7', ground: '#c57bc0', light: '#fff0e0', ground1: '#f7a8cf', ground2: '#ffd3e2', foam: '#ffffff', lane: '#ffffff', stars: 0.15, aurora: 0, wave: 1.6, intensity: 1.9, hemi: 1.6 },
  { top: '#07152f', mid: '#12486b', low: '#6fd0cf', sun: '#d8fff6', sunPos: [0.5, 0.2, -1], sky: '#bfeaff', ground: '#33628a', light: '#d9f6ff', ground1: '#0d4a70', ground2: '#2a86a3', foam: '#e6ffff', lane: '#aefcff', stars: 0.8, aurora: 1, wave: 0.7, intensity: 1.9, hemi: 1.5 },
  { top: '#04040f', mid: '#0d0d2b', low: '#2b1d5c', sun: '#ffe9c4', sunPos: [-0.4, 0.3, -1], sky: '#b8c0ff', ground: '#3b3d73', light: '#fff4e0', ground1: '#0a0b22', ground2: '#141537', foam: '#6f7bff', lane: '#8fa2ff', stars: 1, aurora: 0.25, wave: 0, intensity: 2.2, hemi: 1.25 },
];
type G = THREE.BufferGeometry;
const col = (g: G, c: string, c2?: string): G => {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.computeVertexNormals(); g.computeBoundingBox();
  const p = g.attributes.position, a = new Float32Array(p.count * 3), A = new THREE.Color(c), B = new THREE.Color(c2 ?? c), t = new THREE.Color(), bb = g.boundingBox!, h = bb.max.y - bb.min.y || 1;
  for (let i = 0; i < p.count; i += 3) { const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3; t.lerpColors(A, B, (y - bb.min.y) / h); for (let k = 0; k < 3; k++) a.set([t.r, t.g, t.b], (i + k) * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
};
const at = (g: G, x: number, y: number, z: number) => g.translate(x, y, z);
const cyl = (a: number, b: number, h: number, s = 7) => new THREE.CylinderGeometry(a, b, h, s).translate(0, h / 2, 0);
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
const rock = (r: number, seed: number, sy = 1, detail = 1) => {
  const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position, m = new Map<string, number>(), q = rng(seed);
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(); if (!m.has(k)) m.set(k, 0.75 + q() * 0.5); const f = m.get(k)!; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * sy, p.getZ(i) * f); }
  return g;
};
const palm = (x: number, z: number, h: number): G[] => [col(at(cyl(0.16, 0.3, h, 5), x, 0, z), '#8a5a34'), ...[0, 1, 2, 3, 4, 5].map(i => col(at(new THREE.ConeGeometry(0.45, 2.6, 3).scale(1, 1, 0.25).translate(0, 1.2, 0).rotateZ(1.9).rotateY(i * 1.05), x, h, z), '#2f9e58', '#4fc76a'))];
const pine = (x: number, y: number, z: number, h: number, a: string, b: string): G[] => [0, 1, 2].map(i => col(at(new THREE.ConeGeometry(h * (0.36 - i * 0.08), h * 0.5, 6), x, y + h * (0.3 + i * 0.27), z), a, b));

/** Scenery prototypes, per biome. Each returns one merged vertex-coloured mesh. y=0 is sea level. */
const PROPS: (() => G[])[] = [
  () => [ // Paper Coast
    mergeGeometries([col(rock(7, 3, 0.35), '#f2d9a0', '#7ccf73'), ...palm(-1, 1, 5).map(g => at(g, 0, 1.6, 0)), ...palm(2.2, -1, 4).map(g => at(g, 0, 1.5, 0))]),
    mergeGeometries([col(rock(9, 8, 0.9), '#cdb98f', '#5fae62'), ...pine(2, 6, 2, 5, '#2b8456', '#55b86a'), ...pine(-3, 6, 0, 4, '#2b8456', '#55b86a'), ...pine(0, 7, -3, 6, '#2b8456', '#55b86a')]),
    mergeGeometries([col(rock(5, 5, 0.4), '#9aa5a8', '#d9d0b0'), col(at(cyl(1.0, 1.5, 9, 10), 0, 1, 0), '#fff6e6'), col(at(cyl(1.12, 1.24, 2, 10), 0, 6, 0), '#ff4d3d'), col(at(cyl(1.3, 1.42, 2, 10), 0, 2.2, 0), '#ff4d3d'), col(at(cyl(0.75, 0.75, 1.3, 8), 0, 10, 0), '#ffe27a'), col(at(new THREE.ConeGeometry(1.2, 1.2, 10), 0, 11.8, 0), '#ff4d3d')]),
    mergeGeometries([col(new THREE.BoxGeometry(1.4, 0.8, 4.4), '#8a4b2a'), col(at(new THREE.ConeGeometry(1.7, 5.4, 3).scale(0.12, 1, 1), 0, 3.2, 0), '#ffffff', '#ffd9d0')]),
  ],
  () => [ // Copper Canyon
    mergeGeometries([0, 1, 2, 3].map(i => col(at(new THREE.CylinderGeometry(6 - i * 0.7, 6.6 - i * 0.7, 4.2, 8), 0, 2 + i * 4.1, 0), ['#b5512f', '#d97c42', '#a8472c', '#eba05c'][i]))),
    mergeGeometries([col(at(cyl(1.6, 2.4, 13, 7), -5, 0, 0), '#b5512f', '#e08a4c'), col(at(cyl(1.7, 2.6, 13, 7), 5, 0, 0), '#b5512f', '#e08a4c'), col(at(new THREE.BoxGeometry(14.5, 3.4, 4), 0, 14, 0), '#d97c42', '#f0ad66')]),
    mergeGeometries([col(cyl(0.6, 0.7, 5, 7), '#3f8f5a', '#6fbf6a'), col(at(new THREE.CylinderGeometry(0.4, 0.4, 1.6, 6).rotateZ(1.57), 1, 2.4, 0), '#4f9f60'), col(at(cyl(0.4, 0.4, 1.8, 6), 1.7, 2.3, 0), '#5fae62'), col(at(new THREE.CylinderGeometry(0.4, 0.4, 1.4, 6).rotateZ(1.57), -1, 1.8, 0), '#4f9f60'), col(at(cyl(0.4, 0.4, 1.4, 6), -1.6, 1.7, 0), '#5fae62')]),
    col(rock(6, 21, 0.6), '#9c4329', '#e39254'),
  ],
  () => [0, 1, 2, 3].map(i => { // Neon Harbour
    const q = rng(70 + i), out: G[] = [], n = [1, 2, 1, 3][i];
    for (let b = 0; b < n; b++) {
      const w = 5 + q() * 3, h = 10 + q() * 20, d = 5 + q() * 3, x = (b - (n - 1) / 2) * 7, base = ['#1b1a4f', '#26165c', '#152254'][Math.floor(q() * 3)];
      out.push(col(at(box(w, h, d), x, 0, 0), base, '#3a2c8a'));
      const neon = ['#ff4fa3', '#3df0ff', '#ffd23d', '#8a5bff'];
      for (let y = 2; y < h - 1; y += 1.9) for (let k = 0; k < 3; k++) if (q() < 0.6) out.push(col(at(new THREE.BoxGeometry(w / 4.6, 0.75, 0.1), x + (k - 1) * w / 3.3, y, d / 2 + 0.05), q() < 0.75 ? '#ffe9a8' : neon[Math.floor(q() * 4)]));
      out.push(col(at(new THREE.BoxGeometry(w + 0.3, 0.35, d + 0.3), x, h, 0), neon[(b + i) % 4]));
      if (q() < 0.6) out.push(col(at(cyl(0.1, 0.2, 5, 4), x, h, 0), '#ff4f6a'));
    }
    return mergeGeometries(out);
  }),
  () => [ // Candy Clouds
    mergeGeometries([col(rock(6, 31, 0.8).translate(0, 4, 0), '#b56bc4', '#8fe0b0'), ...pine(0, 8, 0, 5, '#ff7fb0', '#ffd0e4'), ...pine(2.6, 7, 1.4, 4, '#ff7fb0', '#ffd0e4')]),
    mergeGeometries([col(at(cyl(0.35, 0.35, 9, 8), 0, 0, 0), '#fff7ee'), col(at(new THREE.CylinderGeometry(2.6, 2.6, 0.9, 18).rotateX(Math.PI / 2), 0, 10.4, 0), '#ff5f9e'), col(at(new THREE.CylinderGeometry(1.8, 1.8, 1.0, 18).rotateX(Math.PI / 2), 0, 10.4, 0), '#fff2f8'), col(at(new THREE.CylinderGeometry(1, 1, 1.1, 18).rotateX(Math.PI / 2), 0, 10.4, 0), '#8f7bff')]),
    mergeGeometries([[0, 0, 0, 4], [4, -0.6, 1, 3], [-4, -0.5, 0, 3.2], [1, 2.4, -1, 2.8]].map(a => col(new THREE.IcosahedronGeometry(a[3], 1).scale(1, 0.75, 1).translate(a[0], a[1] + 2, a[2]), '#ffc0dd', '#ffffff'))),
    mergeGeometries([col(at(new THREE.SphereGeometry(2.6, 12, 9), 0, 12, 0), '#ffb020', '#ff5f7a'), col(at(new THREE.ConeGeometry(1.4, 2.4, 10).rotateX(Math.PI), 0, 9, 0), '#ff5f7a'), col(at(box(1.1, 0.9, 1.1), 0, 6.4, 0), '#a8643a')]),
  ],
  () => [ // Aurora Ice
    col(rock(8, 41, 1.1), '#4fb3d6', '#f4ffff'), col(rock(5.5, 47, 1.7), '#3f9cc7', '#ffffff'),
    mergeGeometries([col(rock(7, 44, 0.3), '#bfeaf5', '#ffffff'), ...pine(-1, 1.4, 0, 6, '#1f6f78', '#e9ffff'), ...pine(2, 1.4, 1, 4.6, '#1f6f78', '#e9ffff'), ...pine(0.6, 1.4, -2.6, 5, '#1f6f78', '#e9ffff')]),
    mergeGeometries([0, 1, 2, 3, 4].map(i => col(at(new THREE.ConeGeometry(1.2, 8 + (i % 3) * 3, 5).rotateZ((i - 2) * 0.22), (i - 2) * 1.7, 3, (i % 2) * 1.4), '#4fd0e8', '#eaffff'))),
  ],
  () => [ // High Orbit
    col(rock(4, 51).translate(0, 8, 0), '#4b4670', '#9c92c9'), col(rock(6.5, 57, 0.8).translate(0, 2, 0), '#3b3763', '#7f77b5'),
    mergeGeometries([col(at(new THREE.CylinderGeometry(1.4, 1.4, 6, 10).rotateX(1.57), 0, 9, 0), '#dfe5f5', '#aab4d6'), ...[-1, 1].flatMap(s => [col(at(new THREE.BoxGeometry(7, 0.15, 3), s * 5.4, 9, 0), '#2f56c9', '#4f8cff'), col(at(new THREE.BoxGeometry(7.2, 0.2, 0.2), s * 5.4, 9.05, 0), '#e8ecff')]), col(at(new THREE.SphereGeometry(1.4, 10, 7), 0, 9, 3), '#ffb84d')]),
    mergeGeometries([col(at(new THREE.TorusGeometry(5, 0.7, 7, 24), 0, 9, 0), '#cfd6ee', '#8f9acb'), col(at(new THREE.SphereGeometry(1.7, 10, 8), 0, 9, 0), '#7fe8ff'), col(at(new THREE.BoxGeometry(9.6, 0.5, 0.5), 0, 9, 0), '#aab4d6'), col(at(new THREE.BoxGeometry(0.5, 9.6, 0.5), 0, 9, 0), '#aab4d6')]),
  ],
];

const COPIES = 13, SPAN = 230, GROUND = -15;
export class World {
  sun = new THREE.DirectionalLight('#fff', 2); hemi = new THREE.HemisphereLight('#fff', '#888', 1.5);
  private sky: THREE.Mesh; private ground: THREE.Mesh; private lane: THREE.Mesh; private props: THREE.InstancedMesh[] = []; private clouds: THREE.InstancedMesh; private planet: THREE.Mesh;
  private slots: { x: number; z: number; s: number; r: number }[][] = []; private sm: THREE.ShaderMaterial; private gm: THREE.ShaderMaterial; private lm: THREE.ShaderMaterial;
  private propMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }); private neonMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  private cs: { x: number; y: number; z: number; s: number }[] = []; private biome = -1; private o = new THREE.Object3D();
  fog = new THREE.Fog('#fff', 60, 190); laneColor = new THREE.Color();

  constructor(private scene: THREE.Scene) {
    scene.fog = this.fog;
    this.sm = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, stars: { value: 0 }, aurora: { value: 0 }, time: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 top,mid,low,sun,sunDir; uniform float stars,aurora,time;
        float h(vec3 p){ return fract(sin(dot(p,vec3(12.99,78.23,37.71)))*43758.55); }
        void main(){ vec3 n=normalize(d); float y=n.y; vec3 c=mix(low,mid,smoothstep(-.02,.2,y)); c=mix(c,top,smoothstep(.14,.62,y));
          float s=max(dot(n,normalize(sunDir)),0.); c+=sun*(smoothstep(.9972,.9978,s)*.9+pow(s,60.)*.35+pow(s,8.)*.12);
          if(stars>0.){ vec3 g=floor(n*110.); float r=h(g); vec3 f=fract(n*110.)-.5; c+=step(.985,r)*smoothstep(.32,.0,length(f))*stars*(.6+.4*sin(time*2.+r*900.))*smoothstep(-.05,.2,y+.05); }
          if(aurora>0.){ float a=n.x*3.; float b=.22+.07*sin(a*2.+time*.3)+.04*sin(a*5.-time*.5); float k=smoothstep(b-.012,b,y)*smoothstep(b+.3,b,y); float ray=.6+.4*sin(a*26.+sin(time+a*4.)*2.); c+=mix(vec3(.1,1.,.62),vec3(.6,.3,1.),smoothstep(b,b+.25,y))*k*ray*aurora*.75; }
          gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>

        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), this.sm); this.sky.renderOrder = -10; this.sky.frustumCulled = false; scene.add(this.sky);
    this.gm = new THREE.ShaderMaterial({
      uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, foam: { value: new THREE.Color() }, fogC: { value: new THREE.Color() }, time: { value: 0 }, wave: { value: 1 }, off: { value: 0 } },
      vertexShader: `uniform float time,wave,off; varying vec3 w; varying float dist;
        void main(){ vec3 p=position; float z=p.z-off; float h=sin(p.x*.23+time*1.1)*cos(z*.19+time*.8)+.55*sin(p.x*.5-z*.41+time*1.4); p.y+=h*wave; w=vec3(p.x,h,z); vec4 v=modelViewMatrix*vec4(p,1.); dist=-v.z; gl_Position=projectionMatrix*v; }`,
      fragmentShader: `uniform vec3 a,b,foam,fogC; varying vec3 w; varying float dist;
        void main(){ vec3 n=normalize(cross(dFdx(w),dFdy(w))); float l=.5+.5*dot(normalize(n),normalize(vec3(-.5,.75,.45))); vec3 c=mix(a,b,smoothstep(-.9,1.1,w.y)*.65+l*.35); c=mix(c,foam,smoothstep(1.05,1.4,w.y)*.75);
          c=mix(c,fogC,smoothstep(50.,185.,dist)); gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>

        }`,
    });
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 250, 52, 50).rotateX(-Math.PI / 2), this.gm); this.ground.position.y = GROUND; this.ground.frustumCulled = false; scene.add(this.ground);
    this.lm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { c: { value: this.laneColor }, off: { value: 0 }, danger: { value: 0 }, time: { value: 0 } },
      vertexShader: 'varying vec2 p; varying float dist; void main(){ p=position.xz; vec4 v=modelViewMatrix*vec4(position,1.); dist=-v.z; gl_Position=projectionMatrix*v; }',
      fragmentShader: `varying vec2 p; varying float dist; uniform vec3 c; uniform float off,danger,time;
        void main(){ float x=abs(p.x)/4.75; float z=p.y-off; float edge=smoothstep(.955,.97,x)*smoothstep(1.,.99,x); float glow=smoothstep(.7,1.,x)*.16;
          float ch=fract((z+abs(p.x)*.55)/9.); float chev=smoothstep(.0,.02,ch)*smoothstep(.1,.08,ch)*smoothstep(.42,.36,x)*.32;
          float a=.2+glow+edge*.85+chev; vec3 k=mix(c,vec3(1.,.25,.3),danger*(.55+.45*sin(time*7.)));
          gl_FragColor=vec4(k,a*smoothstep(125.,70.,dist));
#include <colorspace_fragment>

        }`,
    });
    this.lane = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 150, 1, 1).rotateX(-Math.PI / 2), this.lm); this.lane.position.y = -1.35; this.lane.frustumCulled = false; this.lane.renderOrder = 1; scene.add(this.lane);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 60).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.34, depthWrite: false })); sh.position.y = -1.33; sh.receiveShadow = true; sh.renderOrder = 2; this.lane.add(sh); sh.position.set(0, 0.02, 40); this.shadowPlane = sh;
    const cg = mergeGeometries([[0, 0, 0, 2.2], [2.3, -0.3, 0.3, 1.6], [-2.2, -0.3, 0, 1.7], [0.6, 0.8, -0.5, 1.6]].map(a => col(new THREE.IcosahedronGeometry(a[3], 1).scale(1, 0.7, 1).translate(a[0], a[1], a[2]), '#dfe9ff', '#ffffff')));
    this.clouds = new THREE.InstancedMesh(cg, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: 0.92 }), 16); this.clouds.frustumCulled = false; scene.add(this.clouds);
    const q = rng(5); for (let i = 0; i < 16; i++) this.cs.push({ x: (q() < 0.5 ? -1 : 1) * (11 + q() * 34), y: -9 + q() * 11, z: q() * SPAN, s: 0.6 + q() * 1.1 });
    this.planet = new THREE.Mesh(new THREE.SphereGeometry(46, 40, 28), new THREE.ShaderMaterial({ fog: false, uniforms: { time: { value: 0 } }, vertexShader: 'varying vec3 n; varying vec3 o; void main(){ n=normalize(normalMatrix*normal); o=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 n; varying vec3 o; uniform float time; void main(){ float l=max(dot(n,normalize(vec3(-.6,.55,.5))),0.); float b=sin(o.y*.32+sin(o.x*.09+time*.05)*2.+sin(o.z*.13)*1.4)*.5+.5; vec3 c=mix(vec3(.18,.42,.85),vec3(.35,.86,.78),smoothstep(.4,.62,b)); c=mix(c,vec3(1.),smoothstep(.86,.95,sin(o.y*.21+o.x*.14+time*.08)*.5+.5)*.8); c*=.12+l*1.1; c+=vec3(.35,.6,1.)*pow(1.-max(n.z,0.),3.)*.9; gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>

        }` }));
    this.planet.position.set(62, 8, -205); this.planet.visible = false;
    this.sun.position.set(-7, 16, 8); this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); const sc = this.sun.shadow.camera; sc.left = -9; sc.right = 9; sc.top = 26; sc.bottom = -12; sc.near = 1; sc.far = 60; this.sun.shadow.bias = -0.002; this.sun.shadow.normalBias = 0.05;
    scene.add(this.sun, this.sun.target, this.hemi, this.planet);
  }
  private shadowPlane: THREE.Mesh;
  setBiome(b: number) {
    if (b === this.biome) return; this.biome = b; const L = LOOKS[b], u = this.sm.uniforms;
    u.top.value.set(L.top); u.mid.value.set(L.mid); u.low.value.set(L.low); u.sun.value.set(L.sun); u.sunDir.value.set(...L.sunPos); u.stars.value = L.stars; u.aurora.value = L.aurora;
    const g = this.gm.uniforms; g.a.value.set(L.ground1); g.b.value.set(L.ground2); g.foam.value.set(L.foam); g.fogC.value.set(L.low); g.wave.value = L.wave;
    this.fog.color.set(L.low); this.laneColor.set(L.lane); this.sun.color.set(L.light); this.sun.intensity = L.intensity; this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemi;
    this.ground.visible = b !== 5; this.planet.visible = b === 5; this.clouds.visible = b !== 5 && b !== 2;
    (this.clouds.material as THREE.MeshLambertMaterial).color.set(['#ffffff', '#ffe6cc', '#fff', '#ffe0ef', '#a9dbe8', '#fff'][b]);
    for (const m of this.props) { this.scene.remove(m); m.geometry.dispose(); m.dispose(); } this.props = []; this.slots = [];
    const q = rng(900 + b);
    PROPS[b]().forEach((geo, i) => {
      const n = COPIES, m = new THREE.InstancedMesh(geo, b === 2 ? this.neonMat : this.propMat, n); m.frustumCulled = false; const s: typeof this.slots[0] = [];
      for (let k = 0; k < n; k++) { const side = (k + i) % 2 ? 1 : -1, near = 17 + (b === 1 && i === 1 ? 6 : 0); s.push({ x: side * (near + Math.pow(q(), 1.5) * 62), z: ((k + q() * 0.7 + i / 4) / n) * SPAN, s: 0.75 + q() * 0.75, r: b === 2 ? 0 : q() * 6.28 }); }
      this.slots.push(s); this.props.push(m); this.scene.add(m);
    });
  }
  /** z = camera focus in world space (negative = forward). */
  update(z: number, t: number, danger: number) {
    this.sky.position.z = z; this.sm.uniforms.time.value = t; this.gm.uniforms.time.value = t; this.gm.uniforms.off.value = 0;
    // Snap the ground grid so its facets stay put in the world while it follows the player.
    const cell = 5, gz = Math.round((z - 85) / cell) * cell; this.ground.position.z = gz; this.gm.uniforms.off.value = -gz;
    this.lane.position.z = z - 55; this.lm.uniforms.off.value = -(z - 55); this.lm.uniforms.danger.value = danger; this.lm.uniforms.time.value = t;
    this.planet.position.z = z - 205; (this.planet.material as THREE.ShaderMaterial).uniforms.time.value = t;
    this.sun.position.set(-7, 16, z + 2); this.sun.target.position.set(0, 0, z - 6);
    const wrap = (oz: number, sp: number) => z + 25 - ((((oz + z * sp + 25) % SPAN) + SPAN) % SPAN), o = this.o;
    this.props.forEach((m, i) => { this.slots[i].forEach((s, k) => { o.position.set(s.x, GROUND - 0.4 + (this.biome === 5 ? 3 + Math.sin(t * 0.4 + k) * 1.5 : 0), wrap(s.z, 1)); o.rotation.set(0, s.r + (this.biome === 5 ? t * 0.1 : 0), 0); o.scale.setScalar(s.s); o.updateMatrix(); m.setMatrixAt(k, o.matrix); }); m.instanceMatrix.needsUpdate = true; });
    if (this.clouds.visible) { o.rotation.set(0, 0, 0); this.cs.forEach((c, k) => { o.position.set(c.x, c.y, wrap(c.z, 1)); o.scale.setScalar(c.s); o.updateMatrix(); this.clouds.setMatrixAt(k, o.matrix); }); this.clouds.instanceMatrix.needsUpdate = true; }
  }
}
