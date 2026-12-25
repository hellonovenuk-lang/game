import * as THREE_ from 'three';
import { Kit } from './build';

/** All aircraft point toward -z and are roughly 2.4 units wide so gameplay reads the same at every tier. */
const makers: (() => Kit)[] = [
  // 0 Paper Dart
  () => {
    const k = new Kit(), n: any = [0, 0, -1.35];
    const L: any = [-1.05, 0.22, 1.05], C: any = [-0.12, 0.1, 1.1], B: any = [0, -0.42, 1.0], T = 0.03;
    k.raw('body', [n, L, C, n, C, L].map((p: any, i) => i > 2 ? [p[0], p[1] - T, p[2]] : p) as any, true);
    k.raw('body', [n, C, B, n, B, C] as any, true);
    k.raw('accent', [[-0.62, 0.17, 0.62], [-1.05, 0.235, 1.05], [-0.8, 0.205, 1.06], [-0.62, 0.18, 0.62], [-0.8, 0.2, 1.06], [-0.44, 0.165, 0.64]] as any, true);
    k.box('accent', 0.03, 0.2, 0.5, [0, -0.18, 0.65]);
    return k.tip(-1.05, 0.22, 1.05).tip(1.05, 0.22, 1.05);
  },
  // 1 Canvas Flyer
  () => {
    const k = new Kit();
    for (const y of [-0.28, 0.42]) { k.wing('body', 0, y, -0.45, 0.72, 1.35, y - 0.04, -0.42, 0.66, 0.07); k.box('wood', 2.7, 0.035, 0.05, [0, y + 0.03, -0.42]); }
    for (const x of [0.4, 0.85, 1.28]) { k.strut('wood', [x, -0.28, -0.35], [x, 0.4, -0.35], 0.025, true); k.strut('wood', [x, -0.28, 0.12], [x, 0.4, 0.12], 0.025, true); }
    k.strut('dark', [0.4, -0.26, -0.35], [0.85, 0.4, -0.35], 0.012, true); k.strut('dark', [0.85, -0.26, -0.35], [1.28, 0.4, -0.35], 0.012, true);
    k.wing('accent', 0, 0.02, -1.45, 0.3, 0.62, 0.02, -1.42, 0.26, 0.05);
    k.strut('wood', [0.32, -0.42, -1.4], [0.32, -0.45, 0.5], 0.035, true); k.strut('wood', [0.32, -0.42, -1.35], [0.3, 0.3, -0.35], 0.025, true);
    k.strut('wood', [0.16, 0.36, 0.2], [0.16, 0.12, 1.25], 0.025, true); k.strut('wood', [0.16, -0.26, 0.2], [0.16, 0, 1.25], 0.025, true);
    k.fin('accent', 0.16, -0.3, 1.05, 0.34, 0.42, 1.08, 0.32, 0.16, 0.05, true);
    k.box('dark', 0.24, 0.22, 0.36, [0.22, -0.14, -0.15]); k.ball('wood', 0.13, [-0.12, 0.08, -0.2]); k.box('dark', 0.2, 0.14, 0.5, [-0.12, -0.12, 0]);
    return k.prop([0.6, 0.08, 0.38], 0.44).prop([-0.6, 0.08, 0.38], 0.44).tip(-1.35, 0.4, 0.2).tip(1.35, 0.4, 0.2);
  },
  // 2 Biplane
  () => {
    const k = new Kit();
    k.tube('accent', 0.3, 0.32, 0.55, [0, 0, -0.95], 10).tube('body', 0.32, 0.1, 1.9, [0, 0, 0.27], 10).tube('metal', 0.18, 0.3, 0.14, [0, 0, -1.28], 10).ball('dark', 0.1, [0, 0, -1.38]);
    k.wing('body', 0, 0.55, -0.85, 0.72, 1.4, 0.6, -0.8, 0.62, 0.09); k.band('accent', 0.72, 1); k.wing('body', 0.1, -0.2, -0.6, 0.66, 1.25, -0.12, -0.55, 0.55, 0.08);
    k.strut('dark', [0.95, -0.14, -0.35], [1.02, 0.58, -0.6], 0.03, true); k.strut('dark', [0.95, -0.14, -0.1], [1.02, 0.58, -0.3], 0.03, true); k.strut('dark', [0.2, 0.2, -0.5], [0.3, 0.55, -0.6], 0.025, true);
    k.wing('accent', 0, 0.06, 0.92, 0.38, 0.55, 0.06, 0.98, 0.28, 0.06); k.fin('accent', 0, 0.05, 0.85, 0.45, 0.52, 1.02, 0.28);
    k.ball('dark', 0.17, [0, 0.28, 0.05], [1, 0.7, 1.3]); k.ball('wood', 0.12, [0, 0.4, 0.08]);
    k.strut('dark', [0.15, -0.25, -0.6], [0.36, -0.58, -0.65], 0.03, true); k.add('dark', wheel(), [0.38, -0.6, -0.65], [0, 0, 0], 1, true);
    return k.prop([0, 0, -1.42], 0.62).tip(-1.4, 0.6, -0.2).tip(1.4, 0.6, -0.2);
  },
  // 3 Air Racer
  () => {
    const k = new Kit();
    k.tube('accent', 0.36, 0.38, 0.55, [0, 0, -0.95], 12).tube('body', 0.38, 0.07, 2.1, [0, 0, 0.37], 12, [0.92, 1, 1]).ball('metal', 0.2, [0, 0, -1.22], [1, 1, 1.3]);
    k.wing('body', 0.15, -0.16, -0.75, 0.85, 1.3, -0.02, -0.52, 0.42, 0.13); k.band('accent', 0.68, 1);
    k.wing('accent', 0, 0.04, 1.0, 0.4, 0.52, 0.06, 1.08, 0.24, 0.07); k.fin('accent', 0, 0.02, 0.82, 0.58, 0.56, 1.12, 0.26);
    k.ball('glass', 0.2, [0, 0.27, 0.12], [0.85, 0.8, 1.7]); k.box('accent', 0.79, 0.09, 1.0, [0, 0, 0]);
    k.box('body', 0.12, 0.3, 0.3, [0.5, -0.3, -0.45], [0, 0, 0], true); k.ball('accent', 0.17, [0.5, -0.47, -0.42], [0.62, 0.9, 1.7], true);
    return k.prop([0, 0, -1.36], 0.64, 3).tip(-1.3, 0, -0.1).tip(1.3, 0, -0.1);
  },
  // 4 Warbird
  () => {
    const k = new Kit();
    k.tube('body', 0.24, 0.34, 0.9, [0, 0, -0.85], 10, [0.9, 1.05, 1]).tube('body', 0.34, 0.08, 1.8, [0, 0, 0.5], 10, [0.9, 1.05, 1]).tube('accent', 0.05, 0.24, 0.32, [0, 0, -1.45], 10);
    k.wing('body', 0.1, -0.14, -0.62, 1.0, 1.0, -0.03, -0.45, 0.72, 0.12); k.band('accent', 0.55, 0.78); k.wing('body', 1.0, -0.03, -0.45, 0.72, 1.42, 0.04, -0.2, 0.32, 0.07);
    k.wing('body', 0, 0.05, 1.05, 0.42, 0.58, 0.07, 1.14, 0.26, 0.07); k.fin('accent', 0, 0.05, 0.95, 0.55, 0.6, 1.2, 0.28);
    k.ball('glass', 0.22, [0, 0.3, -0.02], [0.8, 0.85, 1.7]); k.box('dark', 0.26, 0.2, 0.6, [0, -0.33, 0.15]);
    for (const x of [0.45, 0.88]) k.tube('dark', 0.035, 0.035, 0.42, [x, -0.07, -0.68], 6, [1, 1, 1], true);
    for (let i = 0; i < 4; i++) k.box('dark', 0.1, 0.06, 0.1, [0.28, 0.1, -1.1 + i * 0.17], [0, 0, 0], true);
    return k.prop([0, 0, -1.46], 0.68, 4).tip(-1.42, 0.04, 0.05).tip(1.42, 0.04, 0.05);
  },
  // 5 Sabre Jet
  () => {
    const k = new Kit();
    k.tube('body', 0.25, 0.36, 0.7, [0, 0, -1.0], 12).tube('body', 0.36, 0.24, 1.7, [0, 0, 0.2], 12).tube('metal', 0.24, 0.2, 0.25, [0, 0, 1.15], 12).tube('dark', 0.2, 0.2, 0.05, [0, 0, -1.34], 12).tube('accent', 0.255, 0.275, 0.12, [0, 0, -1.31], 12);
    k.wing('body', 0.2, -0.08, -0.45, 0.85, 1.35, -0.02, 0.42, 0.42, 0.1); k.band('accent', 0.7, 1);
    k.wing('body', 0, 0.2, 0.85, 0.42, 0.58, 0.3, 1.2, 0.24, 0.06); k.fin('accent', 0, 0.15, 0.5, 0.75, 0.82, 1.1, 0.34);
    k.ball('glass', 0.21, [0, 0.3, -0.55], [0.85, 0.9, 1.7]); k.tube('accent', 0.1, 0.06, 0.9, [0.72, -0.2, 0.15], 8, [1, 1, 1], true);
    return k.jet([0, 0, 1.25], 0.17).tip(-1.35, 0, 0.8).tip(1.35, 0, 0.8);
  },
  // 6 Interceptor
  () => {
    const k = new Kit();
    k.tube('metal', 0.02, 0.06, 0.35, [0, 0, -1.75], 6).tube('body', 0.06, 0.26, 0.9, [0, 0, -1.15], 10).box('body', 0.5, 0.42, 1.8, [0, 0, 0.15]).box('body', 0.24, 0.36, 0.9, [0.34, -0.02, 0.0], [0, 0, 0], true).box('dark', 0.2, 0.28, 0.06, [0.35, -0.02, -0.47], [0, 0, 0], true);
    k.wing('body', 0.3, -0.05, -0.5, 1.6, 1.35, -0.05, 0.72, 0.32, 0.09); k.band('accent', 0.68, 1);
    k.fin('accent', 0.3, 0.18, 0.35, 0.72, 0.8, 0.88, 0.3, 0.42, 0.06, true); k.wing('dark', 0.3, 0, 0.98, 0.4, 0.75, 0, 1.25, 0.2, 0.05);
    k.ball('glass', 0.2, [0, 0.24, -0.62], [0.85, 0.9, 2]); k.box('accent', 0.12, 0.05, 1.3, [0, 0.22, 0.4]);
    k.tube('metal', 0.18, 0.15, 0.25, [0.2, 0, 1.12], 10, [1, 1, 1], true);
    return k.jet([0.2, 0, 1.22], 0.13, true).tip(-1.35, -0.05, 1).tip(1.35, -0.05, 1);
  },
  // 7 Night Wing (faceted stealth)
  () => {
    const k = new Kit();
    const top: any = [0, 0.32, -0.1], n: any = [0, 0, -1.25], w: any = [-1.5, 0, 0.7], a: any = [-0.75, 0, 0.55], b: any = [-0.38, 0, 1.05], c: any = [0, 0, 0.7], m: any = [-0.5, 0.2, 0.25], u: any = [0, -0.14, 0.1];
    k.raw('dark', [n, w, m, n, m, top, m, w, a, m, a, b, m, b, top, top, b, c] as any, true);
    k.raw('dark', [n, u, w, w, u, a, a, u, b, b, u, c] as any, true);
    k.wing('accent', 0.0, 0.005, -1.3, 0.13, 1.52, 0.005, 0.63, 0.13, 0.04);
    k.raw('glass', [[0, 0.17, -0.72], [-0.17, 0.2, -0.36], [0, 0.34, -0.2]] as any, true);
    k.fin('body', 0.34, 0.12, 0.3, 0.55, 0.5, 0.82, 0.22, 0.52, 0.05, true); k.box('glow', 0.34, 0.03, 0.05, [0.38, 0.05, 0.84], [0, 0.35, 0], true);
    return k.jet([0.36, 0.03, 0.88], 0.09, true).tip(-1.5, 0, 0.7).tip(1.5, 0, 0.7);
  },
  // 8 Scramjet
  () => {
    const k = new Kit();
    k.add('body', geoWedge(0.12, 0.62, 0.08, 0.36, 2.9), [0, 0, 0]);
    k.wing('body', 0.25, -0.02, -0.2, 1.35, 1.2, -0.1, 0.85, 0.42, 0.08); k.band('accent', 0.7, 1);
    k.fin('accent', 0.42, 0.1, 0.7, 0.62, 0.62, 1.15, 0.3, 0.62, 0.06, true);
    k.box('dark', 0.62, 0.22, 1.3, [0, -0.24, 0.6]); k.box('glow', 0.5, 0.1, 0.05, [0, -0.24, -0.07]);
    k.box('accent', 0.1, 0.02, 1.6, [0, 0.175, 0.55]); k.ball('glass', 0.15, [0, 0.13, -0.45], [0.9, 0.6, 2.4]);
    k.box('metal', 0.6, 0.3, 0.12, [0, 0, 1.45]);
    return k.jet([0.17, 0, 1.5], 0.14, true).jet([0, -0.24, 1.25], 0.12).tip(-1.2, -0.1, 1.2).tip(1.2, -0.1, 1.2);
  },
  // 9 Starfighter
  () => {
    const k = new Kit();
    k.add('body', geoWedge(0.14, 0.44, 0.12, 0.4, 2.7), [0, 0, -0.35]); k.ball('glass', 0.2, [0, 0.2, -0.1], [0.85, 0.8, 2]);
    k.wing('body', 0.2, 0.05, 0.25, 0.95, 1.5, 0.3, -0.3, 0.42, 0.1); k.band('accent', 0.62, 0.86);
    k.wing('body', 0.2, -0.05, 0.3, 0.7, 0.95, -0.42, 0.85, 0.32, 0.08); k.band('accent', 0.6, 1);
    k.tube('dark', 0.045, 0.07, 0.9, [1.5, 0.3, -0.25], 7, [1, 1, 1], true); k.ball('glow', 0.06, [1.5, 0.3, -0.72], [1, 1, 2], true, 6);
    k.fin('accent', 0.36, 0.3, 0.6, 0.5, 0.85, 1.05, 0.22, 0.48, 0.06, true);
    for (const y of [0.2, -0.2]) k.tube('metal', 0.17, 0.14, 0.85, [0.36, y, 0.75], 9, [1, 1, 1], true);
    k.box('dark', 0.36, 0.2, 0.5, [0, 0.08, 0.75]);
    return k.jet([0.36, 0.2, 1.17], 0.12, true).jet([0.36, -0.2, 1.17], 0.12, true).tip(-1.5, 0.3, 0.15).tip(1.5, 0.3, 0.15);
  },
  // 10 Halo Drive
  () => {
    const k = new Kit();
    k.add('body', new THREE_.TorusGeometry(1.02, 0.17, 8, 28).rotateX(Math.PI / 2), [0, 0, 0.1], [0, 0, 0], [1.12, 0.8, 1]);
    k.add('glow', new THREE_.TorusGeometry(0.86, 0.045, 6, 28).rotateX(Math.PI / 2), [0, 0.06, 0.1], [0, 0, 0], [1.12, 1, 1]);
    k.ball('body', 0.42, [0, 0.02, 0.05], [1, 0.55, 1.6]); k.ball('glass', 0.27, [0, 0.2, -0.1], [1, 0.8, 1.35]);
    k.wing('accent', 0.3, 0, -0.35, 0.85, 1.05, 0, -0.15, 0.4, 0.1); k.add('accent', new THREE_.ConeGeometry(0.17, 0.75, 4).rotateX(-Math.PI / 2), [0, 0, -1.15]);
    k.add('dark', new THREE_.TorusGeometry(1.02, 0.18, 8, 10, 1).rotateX(Math.PI / 2), [0, 0, 0.1], [0, 1.07 + Math.PI / 2, 0], [1, 0.82, 1.12]);
    k.ball('glow', 0.1, [1.15, 0, 0.1], [1, 1, 1], true, 6);
    return k.jet([0.5, 0, 1.0], 0.13, true).jet([0, 0, 1.15], 0.16).tip(-1.25, 0, 0.3).tip(1.25, 0, 0.3);
  },
  // 11 Phoenix
  () => {
    const k = new Kit();
    k.add('body', geoWedge(0.06, 0.42, 0.08, 0.34, 2.3), [0, 0.02, -0.4]); k.add('accent', new THREE_.ConeGeometry(0.12, 0.6, 4).rotateX(-Math.PI / 2), [0, 0.02, -1.75]);
    // layered feather wings
    const f = [['body', 0, 1.62, 0.05], ['accent', 0.32, 1.42, 0.0], ['glow', 0.62, 1.12, -0.04]] as const;
    for (const [s, z, x, y] of f) { k.wing(s, 0.12, y, -0.55 + z, 0.75, x * 0.6, y + 0.3, -0.35 + z, 0.6, 0.08); k.wing(s, x * 0.6, y + 0.3, -0.35 + z, 0.6, x, y + 0.12, 0.45 + z, 0.1, 0.05); }
    for (const x of [0.1, 0.32]) k.wing(x < 0.2 ? 'accent' : 'glow', x * 0.4, 0.05, 0.6, 0.35, x * 1.7, 0.2 - x * 0.2, 1.85 - x, 0.08, 0.05);
    k.ball('glass', 0.15, [0, 0.2, -0.55], [0.85, 0.8, 2.2]); k.fin('glow', 0, 0.15, 0.1, 0.6, 0.55, 0.75, 0.12);
    return k.jet([0.14, 0.02, 0.75], 0.13, true).tip(-1.62, 0.17, 0.55).tip(1.62, 0.17, 0.55);
  },
];
function wheel() { return new THREE_.CylinderGeometry(0.16, 0.16, 0.08, 10).rotateZ(Math.PI / 2); }
/** Box tapering toward the nose, centred on z. */
function geoWedge(wn: number, wt: number, hn: number, ht: number, l: number) {
  const g = new THREE_.BoxGeometry(1, 1, l, 1, 1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const nose = p.getZ(i) < 0; p.setX(i, p.getX(i) * (nose ? wn : wt)); p.setY(i, p.getY(i) * (nose ? hn : ht)); }
  return g;
}
export const planeKit = (tier: number) => makers[tier]();

export function droneKit() {
  const k = new Kit();
  k.ball('dark', 0.42, [0, 0, 0], [1, 0.75, 1.1], false, 8).ball('glow', 0.17, [0, 0.02, 0.36], [1, 1, 0.8], false, 8);
  for (const z of [-0.45, 0.45]) { k.strut('dark', [0, 0, 0], [0.72, 0.12, z], 0.05, true); k.tube('accent', 0.1, 0.1, 0.1, [0.72, 0.14, z], 8, [1, 1, 1], true); k.prop([0.72, 0.22, z], 0.02).prop([-0.72, 0.22, z], 0.02); }
  for (const z of [-0.45, 0.45]) k.add('accent', new THREE_.TorusGeometry(0.32, 0.05, 5, 12).rotateX(Math.PI / 2), [0.72, 0.16, z], [0, 0, 0], 1, true);
  k.props.length = 0; return k;
}
export function bladeKit() {
  const k = new Kit();
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2, a2 = a + 0.62, r = 1.75, q = 1.12, z = 0.07;
    const p = (rr: number, an: number, zz: number): any => [Math.cos(an) * rr, Math.sin(an) * rr, zz];
    k.raw('metal', [p(q, a, z), p(r, a + 0.42, 0), p(q, a2, z), p(q, a, -z), p(q, a2, -z), p(r, a + 0.42, 0)] as any);
  }
  k.add('metal', new THREE_.CylinderGeometry(1.2, 1.2, 0.14, 20).rotateX(Math.PI / 2)); k.add('accent', new THREE_.CylinderGeometry(0.62, 0.62, 0.22, 16).rotateX(Math.PI / 2)); k.add('dark', new THREE_.CylinderGeometry(0.28, 0.28, 0.34, 10).rotateX(Math.PI / 2));
  return k;
}
export function mineKit() {
  const k = new Kit(); k.ball('dark', 0.62, [0, 0, 0], [1, 1, 1], false, 9);
  for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as [number, number, number][]) k.ball('glow', 0.17, [d[0] * 0.66, d[1] * 0.66, d[2] * 0.66], [1, 1, 1], false, 6);
  k.add('accent', new THREE_.TorusGeometry(0.62, 0.06, 5, 16)); return k;
}
/** Bosses face the player (+z) and span most of the lane. */
export function bossKit(kind: number) {
  const k = new Kit();
  if (kind === 0) {
    k.ball('body', 1.75, [0, 0.9, -1.2], [1.25, 1, 2.3], false, 16).ball('accent', 0.62, [0, 0.9, 2.55], [1.2, 1, 0.9], false, 12);
    for (const z of [-3, -1.2, 0.8]) k.add('accent', new THREE_.TorusGeometry(z === -1.2 ? 1.78 : 1.62, 0.09, 6, 28), [0, 0.9, z], [0, 0, 0], [1.25, 1, 1]);
    k.box('dark', 1.5, 0.75, 2.4, [0, -1.15, -0.4]).box('glow', 1.2, 0.2, 0.06, [0, -1.05, 0.83]).box('metal', 0.2, 0.5, 1.4, [0.5, -0.65, -0.4], [0, 0, 0], true);
    k.wing('accent', 1, 0.9, -4.8, 1.8, 3, 0.9, -5.2, 1.2, 0.2).fin('accent', 0, 1.8, -4.8, 1.8, 3.4, -5.2, 1.2, 0, 0.2);
    k.strut('dark', [0.7, -1, -0.4], [2.6, -0.5, -0.2], 0.12, true).tube('metal', 0.5, 0.42, 1.2, [2.7, -0.45, -0.2], 10, [1, 1, 1], true).ball('glow', 0.24, [2.7, -0.45, 0.45], [1, 1, 0.7], true, 8);
    k.prop([2.7, -0.45, 0.55], 1, 3).prop([-2.7, -0.45, 0.55], 1, 3);
    k.tube('dark', 0.16, 0.16, 1.2, [0.4, -1.4, 1], 8, [1, 1, 1], true);
  } else if (kind === 1) {
    const g = (x: number) => x;
    k.raw('dark', [[0, 0.7, -0.5], [-3.9, 0.1, -1.6], [0, 0, 2.4], [0, 0.7, -0.5], [-1.2, 0, -2.6], [-3.9, 0.1, -1.6], [0, 0.7, -0.5], [0, 0.1, -1.6], [-1.2, 0, -2.6]].map(p => [g(p[0]), p[1], p[2]]) as any, true);
    k.raw('body', [[0, -0.7, 0], [0, 0, 2.4], [-3.9, 0.1, -1.6], [0, -0.7, 0], [-3.9, 0.1, -1.6], [-1.2, 0, -2.6]] as any, true);
    k.wing('accent', 0, 0.02, 2.2, 0.4, 3.9, 0.12, -1.75, 0.4, 0.14); k.ball('glow', 0.42, [0, 0.1, 1.5], [1.5, 0.6, 0.8], false, 10);
    for (const x of [1.3, 2.3]) k.tube('metal', 0.26, 0.3, 1.3, [x, -0.35, 0.2], 9, [1, 1, 1], true).ball('glow', 0.18, [x, -0.35, 0.88], [1, 1, 0.6], true, 8);
    k.fin('accent', 1.3, 0.3, -2, 1.2, 1.7, -2.3, 0.6, 1.8, 0.14, true);
  } else {
    k.ball('body', 2.7, [0, 0.2, -0.6], [1.3, 0.3, 1.1], false, 20).ball('dark', 1.35, [0, 0.75, -0.6], [1, 0.8, 1], false, 14).ball('glow', 0.75, [0, 0.95, 0.35], [1, 1, 0.8], false, 12).ball('dark', 0.36, [0, 0.98, 0.86], [0.5, 1.3, 0.6], false, 8);
    k.add('accent', new THREE_.TorusGeometry(2.75, 0.2, 7, 32).rotateX(Math.PI / 2), [0, 0.2, -0.6], [0, 0, 0], [1.3, 1, 1.1]);
    for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI; k.ball('glow', 0.17, [Math.cos(a) * 3.35, 0.02, -0.4 + Math.sin(a) * 2.75], [1, 1, 1], false, 6); }
    for (const x of [1.2, 2.4]) k.tube('metal', 0.2, 0.28, 1, [x, -0.6, 1.1 - x * 0.2], 8, [1, 1, 1], true);
  }
  return k;
}
