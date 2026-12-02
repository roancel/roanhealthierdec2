// 2.5D cel room for the hero (Will, after the Frostbite reference): a plain wall, a clear horizon line, a row of furniture
// standing on the horizon like a tree line, and an open foreground where the Yiis and their rug sit.
// Flat toon shading in three tones + the screen-space ink pass for the line work. No textures.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const GRAD = (() => { const t = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 215, 215, 215, 255, 255, 255, 255, 255]), 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
// toon light alone is dim (Lambert / PI); a half-strength emissive of the base colour lifts it to flat, bright cel tones
const toon = (color) => new THREE.MeshToonMaterial({ color, gradientMap: GRAD, toneMapped: false, emissive: new THREE.Color(color).multiplyScalar(.52) });
let M, SPINE;
const CEL_M = () => ({
  walnut: toon("#b5774c"), oak: toon("#e0aa6e"), sheet: toon("#f6f5f1"), duvet: toon("#aeb7dc"), coral: toon("#d46051"),
  white: toon("#f3f1ec"), alu: toon("#c9ccd2"), black: toon("#2a2a2e"), cream: toon("#f6efe0"), terracotta: toon("#cc7352"),
  leaf: toon("#6aa85c"), leaf2: toon("#4f8a49"), yellow: toon("#f2d36b"), blue: toon("#5f7fd6"), pink: toon("#e595b5"), navy: toon("#2d3f6b"),
  rug: toon("#f0dcc0"), rugEdge: toon("#e07a62"), screen: toon("#cfd8f6"),
});
// Will's flat mock: unlit, muted greys, front-on silhouettes
const flat = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
const FLAT_M = () => ({
  walnut: flat("#9a9693"), oak: flat("#d9d9d9"), sheet: flat("#d9d9d9"), duvet: flat("#cfcdca"), coral: flat("#bdb9b5"),
  white: flat("#e4e3e1"), alu: flat("#b9b7b4"), black: flat("#8f8b88"), cream: flat("#d9d9d9"), terracotta: flat("#a9a5a1"),
  leaf: flat("#cbc9c6"), leaf2: flat("#bebcb9"), yellow: flat("#d2d0cc"), blue: flat("#c3c1be"), pink: flat("#dcdad7"), navy: flat("#a3a09c"),
  rug: flat("#efeeec"), rugEdge: flat("#e0dfdc"), screen: flat("#f2f2f0"),
});
const spines = () => [M.coral, M.yellow, M.navy, M.cream, M.leaf2, M.black, M.pink, M.blue, M.oak];

const rb = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, Math.max(.002, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)));
function box(g, [w, h, d, r], mat, [x, y, z], rot) { const m = new THREE.Mesh(rb(w, h, d, r), mat); m.position.set(x, y, z); if (rot) m.rotation.set(...rot); g.add(m); return m; }
function cyl(g, [r1, r2, h, seg = 28], mat, [x, y, z], rot) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat); m.position.set(x, y, z); if (rot) m.rotation.set(...rot); g.add(m); return m; }
function ball(g, r, mat, [x, y, z], s = [1, 1, 1]) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), mat); m.position.set(x, y, z); m.scale.set(...s); g.add(m); return m; }

function books(g, x0, x1, y, z, seed) {
  let x = x0, i = seed;
  while (true) {
    const t = .14 + ((i * 37) % 5) / 40, h = .62 + ((i * 53) % 7) / 18, lean = i % 7 === 3 ? -.2 : 0;
    if (x + t + (lean ? .2 : 0) > x1) break;
    box(g, [t, h, .55, .02], SPINE[i % SPINE.length], [x + t / 2 + (lean ? .12 : 0), y + h / 2, z], [0, 0, lean]);
    x += t + .02 + (lean ? .2 : 0); i++;
  }
}
function bush(g, [x, y, z], s = 1) {   // a cel plant: a pot and a cluster of leaf blobs
  cyl(g, [.42 * s, .32 * s, .75 * s], M.terracotta, [x, y + .37 * s, z]);
  const blobs = [[0, 1.25, 0, .55], [-.4, 1.0, .1, .42], [.42, 1.05, 0, .45], [-.15, 1.65, -.05, .4], [.25, 1.55, .1, .38], [0, 2.0, 0, .3]];
  blobs.forEach(([bx, by, bz, r], k) => ball(g, r * s, k % 2 ? M.leaf2 : M.leaf, [x + bx * s, y + by * s, z + bz * s], [1, .9, .8]));
}

export function buildCel({ flat: isFlat = false } = {}) {
  M = isFlat ? FLAT_M() : CEL_M(); SPINE = spines();
  const root = new THREE.Group(), WZ = -13;
  const back = WZ + 1.6;   // the furniture line stands just in front of the wall

  // bed (long side to us)
  const bed = new THREE.Group(); bed.position.set(-4.6, 0, back); root.add(bed);
  for (const lx of [-2.6, 2.6]) box(bed, [.2, .3, .2, .04], M.walnut, [lx, .15, 1.2]);
  box(bed, [5.6, .36, 3.0, .08], M.walnut, [0, .48, 0]);
  box(bed, [5.4, .5, 2.8, .2], M.sheet, [0, .9, 0]);
  box(bed, [3.9, .32, 2.96, .15], M.duvet, [.75, 1.2, 0]);
  box(bed, [1.0, .1, 3.02, .05], M.coral, [2.05, 1.39, 0]);
  box(bed, [1.0, .38, 1.3, .18], M.sheet, [-2.1, 1.36, .2], [0, 0, -.3]);
  box(bed, [.18, 2.0, 3.0, .08], M.walnut, [-2.85, 1.05, 0]);
  box(bed, [.18, 1.3, 3.0, .08], M.walnut, [2.85, .7, 0]);
  // nightstand + lamp
  box(root, [1.0, 1.05, .9, .08], M.oak, [-.9, .53, back]);
  box(root, [.8, .05, .04, .02], M.walnut, [-.9, .7, back + .46]);
  cyl(root, [.12, .15, .5], M.terracotta, [-.95, 1.3, back]);
  cyl(root, [.22, .34, .38, 32], M.cream, [-.95, 1.72, back]);
  // desk with wall shelves, laptop, desk lamp, chair
  const dx = 4.8;
  for (const rx of [dx - 2.2, dx + 2.2]) box(root, [.07, 4.4, .05, .02], M.alu, [rx, 2.6, WZ + .03]);
  for (const y of [3.5, 4.5]) { box(root, [5.0, .07, .8, .03], M.white, [dx, y, WZ + .45]); }
  books(root, dx - .2, dx + 2.4, 4.54, WZ + .45, 2);
  books(root, dx + .9, dx + 2.4, 3.54, WZ + .45, 9);
  box(root, [.9, .6, .5, .08], M.walnut, [dx - 1.6, 4.84, WZ + .45]); cyl(root, [.1, .1, .05], M.alu, [dx - 1.35, 4.86, WZ + .72], [Math.PI / 2, 0, 0]);
  box(root, [.6, .36, .3, .06], M.black, [dx - 1.7, 3.72, WZ + .45]); cyl(root, [.12, .12, .25], M.black, [dx - 1.7, 3.72, WZ + .7], [Math.PI / 2, 0, 0]);
  box(root, [.9, .9, .04, .02], M.yellow, [dx - .2, 3.98, WZ + .5], [-.12, 0, 0]); ball(root, .22, M.black, [dx - .2, 3.98, WZ + .55], [1, 1, .1]);
  box(root, [4.4, .12, 1.5, .05], M.white, [dx, 2.3, back - .5]);
  for (const lx of [dx - 2.1, dx + 2.1]) box(root, [.1, 2.25, 1.3, .04], M.white, [lx, 1.13, back - .55]);
  box(root, [1.5, .45, 1.3, .06], M.white, [dx - 1.2, 2.0, back - .5]);
  box(root, [.45, .05, .03, .02], M.alu, [dx - 1.2, 2.0, back + .16]);
  const lap = new THREE.Group(); lap.position.set(dx + .2, 2.4, back - .45); root.add(lap);
  box(lap, [1.2, .05, .8, .02], M.alu, [0, 0, 0]);
  const lid = box(lap, [1.2, .8, .04, .02], M.alu, [0, .4, -.42], [-.18, 0, 0]);
  box(lap, [1.08, .68, .01, .01], M.screen, [0, .4, -.39], [-.18, 0, 0]);
  cyl(root, [.2, .24, .06], M.alu, [dx + 1.7, 2.39, back - .7]);
  cyl(root, [.025, .025, 1.2, 10], M.white, [dx + 1.55, 2.95, back - .7], [0, 0, .28]);
  cyl(root, [.025, .025, 1.0, 10], M.white, [dx + 1.15, 3.45, back - .7], [0, 0, -1.1]);
  cyl(root, [.1, .32, .4, 28], M.white, [dx + .72, 3.3, back - .65], [0, 0, .7]);
  cyl(root, [.12, .1, .26], M.blue, [dx - .55, 2.5, back - .2]);
  const ch = new THREE.Group(); ch.position.set(dx - .3, 0, back + .55); ch.rotation.y = .25; root.add(ch);
  for (const [lx, lz] of [[-.48, -.42], [.48, -.42], [-.48, .42], [.48, .42]]) box(ch, [.18, 1.3, .18, .03], M.walnut, [lx, .65, lz]);
  box(ch, [1.15, .14, 1.05, .05], M.walnut, [0, 1.25, 0]); box(ch, [1.05, .14, .95, .07], M.black, [0, 1.38, .03]);
  box(ch, [1.05, .95, .1, .06], M.black, [0, 1.98, -.47], [-.08, 0, 0]);
  // plants at either end of the line
  bush(root, [-8.6, 0, back + .2], 1.2);
  bush(root, [9.0, 0, back], 1.35);
  bush(root, [dx - 2.0, 2.36, back - .7], .38);

  // flat mode (Will's mock): only the bed, the nightstand and its lamp, pushed back and scaled up so they read big and
  // front-on across the left of the frame, standing on the horizon
  let WZo = WZ;
  if (isFlat) {
    const set = new THREE.Group();
    for (const c of [...root.children]) { if (c.position.x < -7.5 || c.position.x > 1.5) { root.remove(c); continue; } set.add(c); }
    const S = 1.45, PUSH = -9; set.scale.setScalar(S); set.position.set(-1.2, 0, PUSH); root.add(set); WZo = WZ * S + PUSH;
  }
  // rug in the foreground, under the pair
  const rug = new THREE.Group(); rug.position.set(1.7, 0, -.3); root.add(rug);
  box(rug, [8.6, .05, 4.4, .02], M.rugEdge, [0, .025, 0]);
  box(rug, [8.0, .06, 3.8, .02], M.rug, [0, .03, 0]);
  for (const s of [-1, 1]) box(rug, [7.2, .065, .08, .02], M.rugEdge, [0, .033, s * 1.55]);

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  // the floor: one flat tone for the foreground, so the horizon reads as a clean edge against the white wall
  if (isFlat) return { root, WZ: WZo };   // flat: no floor tone, the page white is the floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, WZ * -1 + 40), new THREE.MeshBasicMaterial({ color: "#f1eee8", toneMapped: false }));   // flat; the shadow catcher on top adds the shadows
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -.004, WZ + (WZ * -1 + 40) / 2); floor.receiveShadow = false; floor.userData.noInk = true; floor.userData.cast = false; floor.renderOrder = -3;
  root.add(floor);
  return { root, WZ };
}
