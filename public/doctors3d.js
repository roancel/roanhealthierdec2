// Doctor Yii outfits in 3D, piloted from the flat sheet (Will, 2026-11-16): 01 Scrubs + mask, 03 Polished lab coat.
// Every piece is a primitive. Cloth panels are sphere shells trimmed by a small shader test on the object-space position,
// so a V-neck, a lapel or a tie hugs the ball exactly; edges get thin tubes laid on the same sphere.
import * as THREE from "three";

const T1 = Math.acos(-.47);   // the dark weighted base starts here
const cloth = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .78, sheen: .6, sheenRoughness: .5, sheenColor: new THREE.Color("#ffffff"), ...o });
const plastic = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .35, clearcoat: .6, clearcoatRoughness: .25, ...o });

// keep only the fragments where `cond` (GLSL, in object space p) is true
let patchN = 0;
function trimmed(mat, cond) {
  const m = mat.clone(), key = "trim" + patchN++;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = "varying vec3 vP;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = position;");
    sh.fragmentShader = "varying vec3 vP;\n" + sh.fragmentShader.replace("void main() {", `void main() {\n vec3 p = vP; if (!(${cond})) discard;`);
  };
  m.customProgramCacheKey = () => key;
  return m;
}
const shell = (r, mat, t0 = 0, t1 = T1) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 96, 64, 0, Math.PI * 2, t0, t1 - t0), mat); m.castShadow = true; return m; };
// a tube along a front-view polyline (x, y), pushed onto a sphere of radius r
function seam(pts2, r, rad, mat, closed = false) {
  const dense = [];
  for (let i = 0; i < pts2.length - (closed ? 0 : 1); i++) { const a = pts2[i], b = pts2[(i + 1) % pts2.length];
    for (let k = 0; k < 12; k++) { const t = k / 12, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; dense.push(new THREE.Vector3(x, y, Math.sqrt(Math.max(0, r * r - x * x - y * y)))); } }
  if (!closed) { const b = pts2[pts2.length - 1]; dense.push(new THREE.Vector3(b[0], b[1], Math.sqrt(Math.max(0, r * r - b[0] * b[0] - b[1] * b[1])))); }
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(dense, closed), dense.length * 2, rad, 8, closed), mat); m.castShadow = true; return m;
}
// place an object on the sphere's front at (x, y), facing out
function onBall(obj, x, y, r) { const z = Math.sqrt(Math.max(0, r * r - x * x - y * y)), n = new THREE.Vector3(x, y, z).normalize(); obj.position.copy(n).multiplyScalar(r); obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); return obj; }
function headInfo(doc) {
  doc.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(doc.orn), r = (box.max.x - box.min.x) / 2;
  const cy = (box.max.y + box.min.y) / 2 - doc.head.getWorldPosition(new THREE.Vector3()).y;
  return { r, cy };
}

// ---------------------------------------------------------------- 01 Scrubs + mask
export function dressScrubs(doc, o = {}) {
  const C = o.color || "#5fa8a0", DK = o.trim || "#3f7d76", SKIN = o.skin || "#8fa3e6";
  const top = cloth(C), trimM = cloth(DK, { roughness: .7 });
  const skin = shell(1.0, plastic(SKIN, { roughness: .5 }));                 // the body colour that shows in the V
  const yV = .6, k = .85;                                                 // V bottom and how fast it opens
  const scrub = shell(1.022, trimmed(top, `!(p.z > 0. && p.y > ${yV} && abs(p.x) < (p.y - ${yV}) * ${k}) && p.y < .935`));   // open at the neck too
  const vTrim = seam([[-.34, .94], [0, yV], [.34, .94]], 1.026, .032, trimM);
  // the collar band carries on from the V's tips all the way round the back of the neck (Will, 2026-11-17)
  const nR = 1.026, nY = .94, nr = Math.sqrt(nR * nR - nY * nY), a0 = Math.atan2(.34, Math.sqrt(Math.max(0, nR * nR - nY * nY - .34 * .34))), ring = [];
  for (let i = 0; i <= 64; i++) { const a = a0 + (2 * Math.PI - 2 * a0) * i / 64; ring.push(new THREE.Vector3(nr * Math.sin(a), nY, nr * Math.cos(a))); }
  const collar = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring), 96, .032, 8), trimM); collar.castShadow = true;
  // neck: the scrub top stops short of the very top, with a soft rolled band where the head would sit
  const pocket = shell(1.036, trimmed(cloth(DK, { roughness: .75 }), "p.z > 0. && p.x > .3 && p.x < .62 && p.y > -.12 && p.y < .14"), 0, T1);
  const pocketHem = seam([[.3, .14], [.62, .14]], 1.04, .012, trimM);
  const pen = new THREE.Mesh(new THREE.CapsuleGeometry(.022, .16, 4, 10), plastic("#f4f4f2")); onBall(pen, .4, .2, 1.05); pen.rotateX(-Math.PI / 2); pen.rotation.set(0, 0, 0); pen.position.set(.4, .21, Math.sqrt(1.025 ** 2 - .4 ** 2 - .21 ** 2)); pen.castShadow = true;
  // the pen sits in the pocket (Will, 2026-11-17): flattened and tucked behind the pocket's front, so the pocket and hem cover its lower end
  pen.scale.set(1, 1, .3); pen.lookAt(pen.position.clone().multiplyScalar(2));
  doc.coat.add(skin, scrub, vTrim, collar, pocket, pocketHem, pen);
  doc.glass.visible = false;
  doc.orn.add(maskFor(doc, o));
}

// The mask is fitted to whichever head the Yii has (Will, 2026-11-17): rays from outside find the head's real surface
// (sphere, rounded cube, triangle, hexagon or star), and the mask, its pleats and one strap are laid just proud of it.
// The strap runs from one side of the mask all the way round the back of the head to the other, tucked under the mask's edge.
export function maskFor(doc, o = {}) {
  doc.root.updateMatrixWorld(true);
  const heads = [], eyes = []; doc.orn.traverse((m) => { if (!m.isMesh || m.userData.hull) return; (m.userData.eye ? eyes : heads).push(m); });
  const hb = new THREE.Box3(); for (const m of heads) hb.expandByObject(m);
  const eb = new THREE.Box3(); for (const m of eyes) eb.expandByObject(m);
  const C = hb.getCenter(new THREE.Vector3()), halfH = (hb.max.y - hb.min.y) / 2, reach = Math.max(hb.max.x - hb.min.x, hb.max.z - hb.min.z) * 2;
  const g = new THREE.Group(); doc.orn.add(g); doc.root.updateMatrixWorld(true);
  const toLocal = (v) => g.worldToLocal(v.clone());
  const ray = new THREE.Raycaster(), dirW = new THREE.Vector3(), q = new THREE.Quaternion(); doc.orn.getWorldQuaternion(q);
  // a point on the head at height y (world, relative to the head centre) and angle a round it (0 = straight ahead), pushed out by off
  const at = (a, y, off) => {
    dirW.set(Math.sin(a), 0, Math.cos(a)).applyQuaternion(q);
    const target = C.clone().add(new THREE.Vector3(0, y, 0)), from = target.clone().addScaledVector(dirW, reach);
    ray.set(from, dirW.clone().negate()); ray.far = reach * 1.5;
    const hit = ray.intersectObjects(heads, false)[0]; if (!hit) return null;
    const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : dirW.clone();
    n.y *= .35; n.normalize();   // push mostly sideways, so the cloth drapes rather than following every bevel
    return toLocal(hit.point.clone().addScaledVector(n, off));
  };
  const yTop = (eyes.length ? eb.min.y - C.y : .02) - .022, yBot = -halfH * .9, A = 1.18;
  const maskM = cloth(o.mask || "#a9d3e8", { roughness: .85, side: THREE.DoubleSide });
  // the mask panel: a grid laid over the head
  const NU = 48, NV = 16, pos = [], idx = [], grid = [];
  for (let j = 0; j <= NV; j++) { const y = THREE.MathUtils.lerp(yTop, yBot, j / NV), row = [];
    for (let i = 0; i <= NU; i++) { let p = at(-A + 2 * A * i / NU, y, .03); if (!p) p = row[i - 1] || (grid[j - 1] && grid[j - 1][i]) || toLocal(C.clone()); row.push(p); pos.push(p.x, p.y, p.z); }
    grid.push(row); }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a0 = j * (NU + 1) + i, b0 = a0 + NU + 1; idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const mask = new THREE.Mesh(geo, maskM); mask.castShadow = true; g.add(mask);
  // its border, for the Cel ink line
  const border = [...grid[0], ...grid.slice(1).map((r) => r[NU]), ...grid[NV].slice().reverse().slice(1), ...grid.slice(1, NV).reverse().map((r) => r[0])];
  mask.userData.mask = true; mask.userData.border = border;
  // pleats
  const pleat = cloth(o.pleat || "#8fbfd8");
  for (let k = 1; k <= 3; k++) { const y = THREE.MathUtils.lerp(yTop, yBot, k / 4), pts = [];
    for (let i = 0; i <= 30; i++) { const p = at(-A * .95 + 1.9 * A * i / 30, y, .038); if (p) pts.push(p); }
    if (pts.length > 3) g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, .008, 6), pleat)); }
  // one strap, all the way round the back, starting under the mask's side edges so the join reads solid
  const loopM = cloth("#f1f1ee"), yS = THREE.MathUtils.lerp(yTop, yBot, .42), spts = [];
  for (let i = 0; i <= 64; i++) { const a = A - .1 + (2 * Math.PI - 2 * (A - .1)) * i / 64, p = at(a, yS + .05 * Math.sin(Math.PI * i / 64), .022); if (p) spts.push(p); }
  if (spts.length > 3) { const strap = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spts), 160, .016, 8), loopM); strap.castShadow = true; g.add(strap); }
  // stitched tabs where the strap meets the mask, so the join is a solid seam rather than a line ending on the cloth
  const tabM = cloth(o.pleat || "#8fbfd8");
  for (const s of [-1, 1]) { const tp = []; for (let k = 0; k <= 8; k++) { const p = at(s * (A - .02), THREE.MathUtils.lerp(yS + .09, yS - .09, k / 8), .036); if (p) tp.push(p); }
    if (tp.length > 2) g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tp), 16, .02, 8), tabM)); }
  return g;
}

// ---------------------------------------------------------------- 03 Polished lab coat
// v2 (Will): nothing stands off the ball. The whole coat (white shirt, flat tie, lapels, pocket, pens, badge, buttons) is
// painted into one texture on a single shell that hugs the body, drawn like a flat illustration with thin grey seams.
function sdSeg(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, h = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(px - ax - dx * h, py - ay - dy * h); }
function sdPolygon(px, py, P) {
  let d = Infinity, s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i, i++) {
    d = Math.min(d, sdSeg(px, py, P[j][0], P[j][1], P[i][0], P[i][1]));
    const c1 = py >= P[i][1], c2 = py < P[j][1], c3 = (P[j][0] - P[i][0]) * (py - P[i][1]) > (P[j][1] - P[i][1]) * (px - P[i][0]);
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
  }
  return s * d;
}
const sdBox = (px, py, cx, cy, hw, hh, r = 0) => { const qx = Math.abs(px - cx) - hw + r, qy = Math.abs(py - cy) - hh + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; };
const LABCOAT_TEX = {};
export function labCoatTexture(o) {
  const key = JSON.stringify(o); if (LABCOAT_TEX[key]) return LABCOAT_TEX[key];
  const Wd = 2048, Hd = 1024, cv = document.createElement("canvas"); cv.width = Wd; cv.height = Hd;
  const g = cv.getContext("2d"), img = g.createImageData(Wd, Hd), px = img.data;
  const C = (h) => { const c = new THREE.Color(h).convertLinearToSRGB(); return [c.r * 255, c.g * 255, c.b * 255]; };   // canvas holds sRGB values
  const COAT = C("#fbfbf9"), SHIRT = C("#b9d4ee"), LAPEL = C("#f3f3f1"), SEAM = C("#c8c8c5"), TIE = C(o.tie), TIE2 = C(o.tieDark), PEN1 = C("#3f5cc0"), PEN2 = C("#c8574a"), GREY = C("#a3a3a8"), BTN = C("#dcdcd8");
  const open = (y) => .115 + (.28 - .115) * Math.min(1, Math.max(0, (y + .47) / 1.43));
  const LA = [.27, .97], LB = [.122, .26], LC = [.47, .56];
  const lapel = (s) => [[s * LA[0], LA[1]], [s * LC[0], LC[1]], [s * LB[0], LB[1]]];
  const TIE_P = [[-.085, .87], [.085, .87], [.05, .74], [.13, -.1], [0, -.3], [-.13, -.1], [-.05, .74]];   // long tie (Will, 2026-11-16)
  for (let j = 0; j < Hd; j++) {
    const th = (j + .5) / Hd * Math.PI, st = Math.sin(th), y = Math.cos(th);
    for (let i = 0; i < Wd; i++) {
      const ph = (i + .5) / Wd * 2 * Math.PI, x = -Math.cos(ph) * st, z = Math.sin(ph) * st;
      const aa = 2.2 / Hd * Math.PI / Math.max(.3, z);          // one-ish texel in front-view units, wider towards the edge
      let col = COAT;
      const mix = (c2, d) => { const k = Math.min(1, Math.max(0, .5 - d / aa)); if (k > 0) col = [col[0] + (c2[0] - col[0]) * k, col[1] + (c2[1] - col[1]) * k, col[2] + (c2[2] - col[2]) * k]; };
      const line = (c2, d, w) => mix(c2, Math.abs(d) - w);
      if (z > 0) {
        mix(SHIRT, Math.abs(x) - open(y));                                     // the opening: a white shirt, no gaps
        line(SEAM, Math.abs(x) - open(y), .004);
        const dt = sdPolygon(x, y, TIE_P); mix(TIE, dt); line(TIE2, sdSeg(x, y, -.05, .74, .05, .74), .004);   // flat tie with a knot line
        for (const s of [-1, 1]) { const dl = sdPolygon(x, y, lapel(s)); mix(LAPEL, dl); line(SEAM, dl, .005); }
        line(SEAM, sdBox(x, y, -.515, .07, .155, .13, .02), .005);               // breast pocket
        mix(PEN1, sdBox(x, y, -.6, .2, .022, .1, .022)); mix(PEN2, sdBox(x, y, -.53, .18, .022, .08, .022));
        mix(COAT, sdBox(x, y, -.515, .03, .15, .095)); line(SEAM, y - .2 + (x > -.67 && x < -.36 ? 0 : 9), .005);   // pens tucked in: pocket face covers their lower half
        mix(C("#ffffff"), sdBox(x, y, .54, .3, .13, .08, .02)); line(SEAM, sdBox(x, y, .54, .3, .13, .08, .02), .004);   // ID badge
        mix(GREY, sdBox(x, y, .5, .3, .06, .011, .01)); mix(PEN1, Math.hypot(x - .61, y - .3) - .028);
        for (const by of [.02, -.24]) { mix(BTN, Math.hypot(x - .19, y - by) - .035); line(SEAM, Math.hypot(x - .19, y - by) - .035, .003); }
      }
      const q = (j * Wd + i) * 4; px[q] = col[0]; px[q + 1] = col[1]; px[q + 2] = col[2]; px[q + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return (LABCOAT_TEX[key] = t);
}
export function dressLabCoat(doc, o = {}) {
  const tex = labCoatTexture({ tie: o.tie || "#3f5cc0", tieDark: o.tieDark || "#2f478f" });
  const coat = shell(1.008, cloth("#ffffff", { map: tex, roughness: .6, clearcoat: .1, sheen: .5 }));
  doc.coat.add(coat);
  doc.glass.visible = false;
}

// ---------------------------------------------------------------- 04 Head mirror (the current oncology doctor), for comparison
export function dressHeadMirror(doc) {
  const coatM = cloth("#fbfbf9", { roughness: .55, clearcoat: .15 });
  const shirtM = plastic("#8e939a", { roughness: .5, clearcoat: .3 });
  const gap = .36;
  const coat = new THREE.Mesh(new THREE.SphereGeometry(1.03, 72, 40, Math.PI / 2 + gap, Math.PI * 2 - gap * 2, 0, T1), coatM);
  const shirt = new THREE.Mesh(new THREE.SphereGeometry(1.012, 48, 32, 0, Math.PI * 2, 0, T1), shirtM);
  coat.castShadow = shirt.castShadow = true;
  for (const s of [-1, 1]) { const a = Math.PI / 2 + s * gap, pts = [];
    for (let k = 0; k <= 24; k++) { const th = k / 24 * T1; pts.push(new THREE.Vector3(Math.sin(th) * Math.cos(a) * 1.03, Math.cos(th) * 1.03, Math.sin(th) * Math.sin(a) * 1.03)); }
    doc.coat.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .025, 8), coatM)); }
  doc.coat.add(coat, shirt); doc.glass.visible = false;
  const { r, cy } = headInfo(doc);
  const metal = new THREE.MeshPhysicalMaterial({ color: "#b9bcc2", metalness: .8, roughness: .25 });
  const band = new THREE.Mesh(new THREE.TorusGeometry(r * 1.01, .045, 10, 64), plastic("#9a9ea6", { roughness: .5 }));
  band.rotation.x = Math.PI / 2 - .25; band.position.y = cy + r * .52; band.scale.set(1, 1, .9);
  const mirror = new THREE.Group(); mirror.position.set(0, cy + r * .62, r * .92); mirror.rotation.x = -.35;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * .3, r * .3, .05, 40), metal); disc.rotation.x = Math.PI / 2;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r * .3, .03, 10, 40), plastic("#8d9096"));
  mirror.add(disc, ring); doc.orn.add(band, mirror);
}
