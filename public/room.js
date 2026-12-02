// The hero's room: a hospital bed, an over-bed table with a vase of sunflowers, an IV pole, and the wall/floor line.
// Everything is simple primitives with soft rounded edges, so it sits in the same toy world as the Yiis.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const soft = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .5, clearcoat: .35, clearcoatRoughness: .4, ...o });
const M = {
  frame: soft("#f1efea"), blue: soft("#3f5cc0", { roughness: .4 }), mattress: soft("#97a3e4", { roughness: .75, clearcoat: 0 }),
  pillow: soft("#fbfbf8", { roughness: .8, clearcoat: 0 }), metal: soft("#c4c7ce", { roughness: .3, metalness: .4 }), wheel: soft("#3a3c44", { roughness: .6 }),
  petal: soft("#f4bf3a", { roughness: .6 }), centre: soft("#7a4a1e", { roughness: .8 }), vase: soft("#d0604f", { roughness: .3 }),
  stem: soft("#5f9e55", { roughness: .7 }), page: soft("#fbfaf6", { roughness: .9, clearcoat: 0 }), bag: soft("#e6edf7", { roughness: .2 }),
};

function box(g, w, h, d, r, mat, x, y, z, rot) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)), mat);
  m.position.set(x, y, z); if (rot) m.rotation.set(...rot); g.add(m); return m;
}
function cyl(g, r, h, mat, x, y, z, rot, seg = 24) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat); m.position.set(x, y, z); if (rot) m.rotation.set(...rot); g.add(m); return m;
}

// bed, head end at +x, length along x, the long side facing us (+z)
function buildBed() {
  const g = new THREE.Group();
  for (const sx of [-2.05, 2.05]) for (const sz of [-.85, .85]) {
    cyl(g, .26, .16, M.wheel, sx, .27, sz, [Math.PI / 2, 0, 0]);
    box(g, .2, .32, .22, .05, M.metal, sx, .6, sz);
  }
  box(g, 4.8, .3, 1.9, .1, M.frame, 0, .85, 0);                       // base tray
  for (const s of [-1, 1]) for (const zz of [-.72, .72]) box(g, 3.0, .16, .14, .06, M.frame, 0, 1.17, zz, [0, 0, s * .17]);   // scissor lift
  box(g, 6.0, .22, 2.45, .09, M.frame, 0, 1.5, 0);                    // deck
  box(g, 5.75, .5, 2.3, .2, M.mattress, -.05, 1.85, 0);               // mattress, top at 2.1
  box(g, 1.25, .42, 1.85, .2, M.pillow, 2.15, 2.32, 0, [0, 0, .28]);  // pillow leaning on the headboard
  // headboard (tall) and footboard, each with a blue panel
  box(g, .24, 2.05, 2.6, .11, M.frame, 3.05, 2.05, 0);
  box(g, .07, .62, 1.9, .05, M.blue, 2.92, 2.62, 0);
  box(g, .24, 1.55, 2.6, .11, M.frame, -3.05, 1.8, 0);
  box(g, .07, .78, 2.0, .05, M.blue, -3.19, 1.72, 0);
  // side rails with the blue T, near side; plain rails on the far side
  for (const [x, w] of [[1.55, 1.95], [-1.05, 2.1]]) {
    for (const sz of [-1, 1]) {
      box(g, w, .78, .12, .07, M.frame, x, 2.42, 1.3 * sz);
      box(g, w * .55, .2, .06, .04, M.blue, x, 2.55, 1.38 * sz);
      box(g, w * .2, .34, .06, .03, M.blue, x, 2.31, 1.38 * sz);
    }
  }
  return g;
}

function buildTable() {   // over-bed table: H foot, post, top reaching over the bed, vase + book on it
  const g = new THREE.Group();
  box(g, .14, .1, 1.5, .05, M.frame, 0, .15, 0);
  box(g, 1.3, .1, .14, .05, M.frame, -.6, .15, .62);
  for (const [x, z] of [[0, -.7], [0, .7], [-1.2, .62]]) cyl(g, .09, .08, M.wheel, x, .07, z, [Math.PI / 2, 0, 0], 16);
  cyl(g, .07, 2.5, M.frame, 0, 1.45, .55);
  box(g, 2.3, .1, 1.15, .05, M.frame, -.75, 2.72, .3);
  // book, open
  box(g, .5, .04, .62, .02, M.page, -1.35, 2.8, .35, [0, .25, .08]);
  box(g, .5, .04, .62, .02, M.page, -1.82, 2.8, .23, [0, .25, -.08]);
  // vase
  const prof = [[0, 0], [.2, 0], [.27, .14], [.26, .32], [.17, .47], [.15, .55], [.19, .6], [0, .6]].map(([x, y]) => new THREE.Vector2(x, y));
  const vase = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), M.vase); vase.position.set(-.2, 2.77, .3); g.add(vase);
  // sunflowers
  const heads = [[-.35, 3.75, .45, -.35], [.05, 3.62, .35, .3], [-.22, 3.95, .15, 0], [.12, 3.95, .2, .2]];
  for (const [x, y, z, lean] of heads) {
    const base = new THREE.Vector3(-.2, 3.3, .3), top = new THREE.Vector3(x, y - .05, z);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, base.distanceTo(top), 8), M.stem);
    stem.position.copy(base).lerp(top, .5); stem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(base).normalize()); g.add(stem);
    const f = new THREE.Group(); f.position.set(x, y, z); f.rotation.set(-.15, lean, 0); g.add(f);
    const c = new THREE.Mesh(new THREE.SphereGeometry(.1, 16, 10), M.centre); c.scale.set(1, 1, .55); f.add(c);
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * Math.PI * 2, p = new THREE.Mesh(new THREE.SphereGeometry(.1, 12, 8), M.petal);
      p.scale.set(.85, .38, .22); p.position.set(Math.cos(a) * .17, Math.sin(a) * .17, -.02); p.rotation.z = a; f.add(p);
    }
  }
  // a couple of leaves
  for (const [x, y, z, rz] of [[-.45, 3.45, .35, .9], [.08, 3.4, .32, -.8]]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(.1, 12, 8), M.stem); l.scale.set(1.6, .45, .25); l.position.set(x, y, z); l.rotation.z = rz; g.add(l);
  }
  return g;
}

function buildIV() {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2; box(g, .55, .06, .08, .03, M.metal, Math.cos(a) * .27, .14, Math.sin(a) * .27, [0, -a, 0]);
    cyl(g, .06, .06, M.wheel, Math.cos(a) * .52, .06, Math.sin(a) * .52, [Math.PI / 2, 0, 0], 12);
  }
  cyl(g, .035, 4.4, M.metal, 0, 2.35, 0, null, 12);
  cyl(g, .11, .22, M.blue, 0, 4.55, 0, null, 16);
  cyl(g, .02, 1.2, M.metal, 0, 4.5, 0, [0, 0, Math.PI / 2], 8);
  box(g, .42, .7, .14, .12, M.bag, .45, 3.9, 0);
  cyl(g, .012, 1.5, M.metal, .45, 2.8, 0, null, 6);   // the line
  return g;
}

export const P = { bed: [3.1, -5.0], table: [-1.3, -3.9], iv: [.3, -7.1], wall: -8 };
export function buildRoom() {
  const root = new THREE.Group();
  // head end on the left, so the table and flowers sit in the open space left of the pair
  const bed = buildBed(); bed.position.set(P.bed[0], 0, P.bed[1]); bed.rotation.y = Math.PI - .14; root.add(bed);
  const table = buildTable(); table.position.set(P.table[0], 0, P.table[1]); table.rotation.y = Math.PI - .1; root.add(table);
  const iv = buildIV(); iv.position.set(P.iv[0], 0, P.iv[1]); root.add(iv);
  root.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return { root, bed, table, iv };
}

// the wall: catches shadows, and its line along the floor is the composition's split
export function buildWall(z = P.wall, shadow = true, line = { color: "#d4d4d6", w: .018 }) {
  const g = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(200, 60), new THREE.ShadowMaterial({ opacity: .045, color: new THREE.Color("#3a3a40") }));
  wall.position.set(0, 30, z); wall.receiveShadow = true; if (shadow) g.add(wall);
  const ln = new THREE.Mesh(new THREE.BoxGeometry(400, line.w, line.w), new THREE.MeshBasicMaterial({ color: line.color, toneMapped: false }));
  ln.position.set(0, line.w / 2, z + .01); g.add(ln);
  return g;
}
