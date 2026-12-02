// Lab coat doctor, material pass (Will, 2026-11-16): every garment is its own small asset wrapped onto the ball,
// each with its own material: cotton twill coat, oxford shirt, silk repp tie, gloss pens with chrome clips, acrylic name tag.
// Panels are flat 2D shapes (front view, unit ball) extruded and then bent onto the sphere, so they have real thickness and edges.
import * as THREE from "three";
import { maskFor } from "./doctors3d.js";

const T1 = Math.acos(-.47);   // the dark weighted base starts here
const front = (x, y) => Math.sqrt(Math.max(0, 1 - x * x - y * y));

// ---- procedural textures (canvas): weave bump maps and printed prints
function canvasTex(w, h, draw, { srgb = false, rep = [1, 1] } = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
const twill = (rep) => canvasTex(128, 128, (g, w, h) => {   // 2/1 twill: fine diagonal ribs
  g.fillStyle = "#808080"; g.fillRect(0, 0, w, h);
  for (let i = -h; i < w + h; i += 8) { g.strokeStyle = "#b4b4b4"; g.lineWidth = 3; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); }
  const d = g.getImageData(0, 0, w, h); for (let k = 0; k < d.data.length; k += 4) { const n = (Math.random() - .5) * 26; d.data[k] += n; d.data[k + 1] += n; d.data[k + 2] += n; } g.putImageData(d, 0, 0);
}, { rep });
const oxford = (rep) => canvasTex(128, 128, (g, w, h) => {   // basket weave: little alternating blocks
  for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { const v = ((x + y) / 8) % 2 ? 150 : 100; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 8, 8);
    g.fillStyle = "rgba(255,255,255,.18)"; ((x + y) / 8) % 2 ? g.fillRect(x + 1, y + 3, 6, 2) : g.fillRect(x + 3, y + 1, 2, 6); }
}, { rep });
const repp = (base, stripe) => canvasTex(256, 256, (g, w, h) => {   // silk repp: diagonal club stripes, fine ribs
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 4); g.translate(-w, -h);
  for (let i = 0; i < w * 2; i += 64) { g.fillStyle = stripe; g.fillRect(i, 0, 10, h * 2); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(i + 16, 0, 3, h * 2); }
  g.restore();
  for (let y = 0; y < h; y += 3) { g.fillStyle = "rgba(0,0,0,.06)"; g.fillRect(0, y, w, 1); }
}, { srgb: true, rep: [3.2, 3.2] });

// split triangles until no edge is longer than maxLen, so a bent panel follows the sphere instead of cutting chords through it
function tessellate(src, maxLen) {
  const g = src.index ? src.toNonIndexed() : src, P = g.attributes.position, U = g.attributes.uv, outP = [], outU = [], groups = [];
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  const tri = (a, b, c, ua, ub, uc) => {
    const ab = a.distanceTo(b), bc = b.distanceTo(c), ca = c.distanceTo(a), m = Math.max(ab, bc, ca);
    if (m <= maxLen) { outP.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); outU.push(ua.x, ua.y, ub.x, ub.y, uc.x, uc.y); return; }
    // split the longest edge only (keeps slivers from exploding in count)
    if (m === ab) { const d = a.clone().lerp(b, .5), ud = ua.clone().lerp(ub, .5); tri(a, d, c, ua, ud, uc); tri(d, b, c, ud, ub, uc); }
    else if (m === bc) { const d = b.clone().lerp(c, .5), ud = ub.clone().lerp(uc, .5); tri(a, b, d, ua, ub, ud); tri(a, d, c, ua, ud, uc); }
    else { const d = c.clone().lerp(a, .5), ud = uc.clone().lerp(ua, .5); tri(a, b, d, ua, ub, ud); tri(d, b, c, ud, ub, uc); }
  };
  const gs = g.groups.length ? g.groups : [{ start: 0, count: P.count, materialIndex: 0 }];
  for (const gr of gs) { const s0 = outP.length / 3;
    for (let i = gr.start; i < gr.start + gr.count; i += 3) {
      const v = [i, i + 1, i + 2].map((k) => new THREE.Vector3().fromBufferAttribute(P, k)), u = [i, i + 1, i + 2].map((k) => (U ? new THREE.Vector2().fromBufferAttribute(U, k) : new THREE.Vector2()));
      tri(v[0], v[1], v[2], u[0], u[1], u[2]); }
    groups.push({ start: s0, count: outP.length / 3 - s0, materialIndex: gr.materialIndex }); }
  const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.Float32BufferAttribute(outP, 3)); out.setAttribute("uv", new THREE.Float32BufferAttribute(outU, 2));
  groups.forEach((gr) => out.addGroup(gr.start, gr.count, gr.materialIndex)); return out;
}

// ---- wrap a flat shape onto the ball: base radius + extrude depth, every vertex pushed onto its own sphere
function wrapShape(shape, base, depth, mat, { bevel = .006, curve = 24, ribs = 0 } = {}) {
  const pts = shape.getSpacedPoints(160); if (pts[0].distanceTo(pts[pts.length - 1]) < 1e-6) pts.pop();   // no duplicate closing point: earcut drops faces on it
  const dense = new THREE.Shape(pts);   // dense outline so the triangles stay small
  (shape.holes || []).forEach((h) => { const hp = h.getSpacedPoints(60); hp.pop(); dense.holes.push(new THREE.Path(hp)); });
  const geo0 = new THREE.ExtrudeGeometry(dense, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: curve, steps: 1 });
  const geo = tessellate(geo0, .035); geo0.dispose();
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const z = front(v.x, v.y), n = new THREE.Vector3(v.x, v.y, z).normalize(); n.multiplyScalar(base + v.z + bevel); p.setXYZ(i, n.x, n.y, n.z); }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; return m;
}
const poly = (P) => { const s = new THREE.Shape(); P.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
const rrect = (cx, cy, w, h, r) => { const s = new THREE.Shape(), x = cx - w / 2, y = cy - h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
// a frame on the ball at front-view (x, y): Z out of the surface, Y up the surface
function frameAt(x, y, r) { const N = new THREE.Vector3(x, y, front(x, y)).normalize(), U = new THREE.Vector3(0, 1, 0).addScaledVector(N, -N.y).normalize(), X = new THREE.Vector3().crossVectors(U, N);
  const m = new THREE.Matrix4().makeBasis(X, U, N).setPosition(N.clone().multiplyScalar(r)); return m; }
// a tube following front-view points, on a sphere of radius r
function seam(pts2, r, rad, mat) { const d = [];
  for (let i = 0; i < pts2.length - 1; i++) for (let k = 0; k < 10; k++) { const t = k / 10, x = pts2[i][0] + (pts2[i + 1][0] - pts2[i][0]) * t, y = pts2[i][1] + (pts2[i + 1][1] - pts2[i][1]) * t; d.push(new THREE.Vector3(x, y, front(x, y)).normalize().multiplyScalar(r)); }
  const L = pts2[pts2.length - 1]; d.push(new THREE.Vector3(L[0], L[1], front(L[0], L[1])).normalize().multiplyScalar(r));
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(d), d.length * 2, rad, 10), mat); m.castShadow = true; return m; }

// ---- materials
export function doctorMaterials() {
  return {
    coat: new THREE.MeshPhysicalMaterial({ color: "#f6f6f2", roughness: .82, sheen: .9, sheenRoughness: .55, sheenColor: new THREE.Color("#ffffff"), bumpMap: twill([46, 23]), bumpScale: 1.4 }),
    coatPanel: new THREE.MeshPhysicalMaterial({ color: "#efefea", roughness: .82, sheen: .9, sheenRoughness: .55, sheenColor: new THREE.Color("#ffffff"), bumpMap: twill([22, 22]), bumpScale: 1.4 }),
    shirt: new THREE.MeshPhysicalMaterial({ color: "#b9d4ee", roughness: .9, sheen: .6, sheenRoughness: .7, sheenColor: new THREE.Color("#eaf3ff"), bumpMap: oxford([70, 35]), bumpScale: 1.2 }),
    collar: new THREE.MeshPhysicalMaterial({ color: "#b9d4ee", roughness: .9, sheen: .6, sheenRoughness: .7, sheenColor: new THREE.Color("#eaf3ff"), bumpMap: oxford([30, 30]), bumpScale: 1.2 }),
    tie: new THREE.MeshPhysicalMaterial({ map: repp("#3f5cc0", "#2b3f8c"), roughness: .36, sheen: 1, sheenRoughness: .3, sheenColor: new THREE.Color("#a9b8ff") }),
    edge: new THREE.MeshPhysicalMaterial({ color: "#cfcfc8", roughness: .8, sheen: .6, sheenColor: new THREE.Color("#ffffff") }),
    stitch: new THREE.MeshStandardMaterial({ color: "#d9d9d4", roughness: .9 }),
    pen1: new THREE.MeshPhysicalMaterial({ color: "#3f5cc0", roughness: .18, clearcoat: 1, clearcoatRoughness: .06 }),
    pen2: new THREE.MeshPhysicalMaterial({ color: "#e2544b", roughness: .18, clearcoat: 1, clearcoatRoughness: .06 }),
    chrome: new THREE.MeshPhysicalMaterial({ color: "#d7dae0", metalness: 1, roughness: .16 }),
    button: new THREE.MeshPhysicalMaterial({ color: "#efeee9", roughness: .3, clearcoat: .9, clearcoatRoughness: .1, iridescence: .25 }),
  };
}

// printed name card under an acrylic face
function badgeTex() {
  return canvasTex(512, 320, (g, w, h) => {
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#5b7cf2"; g.fillRect(0, 0, w, 74);
    g.fillStyle = "#ffffff"; g.font = "600 36px Inter, 'Helvetica Neue', Arial, sans-serif"; g.textBaseline = "middle"; g.fillText("Healthier", 34, 39);
    g.fillStyle = "#111113"; g.font = "700 64px Inter, 'Helvetica Neue', Arial, sans-serif"; g.fillText("Dr. Yii", 34, 160);
    g.fillStyle = "#6a6a72"; g.font = "500 30px ui-monospace, Menlo, monospace"; g.fillText("ONCOLOGY", 36, 236);
    g.fillStyle = "#e2544b"; g.beginPath(); g.arc(w - 60, 236, 14, 0, Math.PI * 2); g.fill();
  }, { srgb: true });
}


// ---- Cel look: the clothes get the same dark ink outline as the bodies (Will, 2026-11-17). Inverted hulls: back faces
// pushed out along the normals, drawn in ink. Big shells (coat, shirt, scrubs) match the body's .022 line; small pieces get a finer one.
const CEL_ON = (() => { let v = null; try { v = new URLSearchParams(location.search).get("yii") || sessionStorage.getItem("yii"); } catch (e) {} return v === "cell"; })();
const inkMats = new Map();
function inkMat(w) { if (!inkMats.has(w)) { const m = new THREE.MeshBasicMaterial({ color: "#26262a", side: THREE.BackSide, toneMapped: false });
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\ntransformed += normalize(normal) * ${w.toFixed(4)};`); };
  m.customProgramCacheKey = () => "ink" + w; inkMats.set(w, m); } return inkMats.get(w); }
export function snapshot(doc) { const s = new Set(); doc.root.traverse((o) => s.add(o)); return s; }
export function inkNew(doc, before) {
  if (!CEL_ON) return; const add = [];
  doc.root.traverse((o) => { if (!o.isMesh || before.has(o) || o.userData.hull || !o.visible) return;
    if (o.material && (o.material.transparent && o.material.opacity < .5)) return;   // the acrylic tag face stays clear
    if (!o.geometry.attributes.normal) return;
    if (o.geometry.type === "TubeGeometry") return;   // seams and stitching are lines already
    o.geometry.computeBoundingSphere(); const rad = o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z), big = rad > .6;
    if (rad < .09) return;   // pens, buttons, clips: too small to carry a line cleanly
    const h = new THREE.Mesh(o.geometry, inkMat(big ? .022 : .006)); h.userData.hull = true; h.castShadow = false; h.renderOrder = -1; add.push([o, h]); });
  for (const [o, h] of add) o.add(h);
}


// ---- Cel lab coat (Will, 2026-11-17): match the other Cel Yiis. No extruded pieces and no hull lines: the whole outfit is
// drawn as a flat front-view illustration (fills + one dark ink line), then painted onto a single shell that hugs the ball.
const CEL_TOON = (() => { const d = new Uint8Array([212, 212, 212, 255, 242, 242, 242, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
// paint a front-view drawing onto the shell's texture: equirect over theta 0..T1, front hemisphere samples the drawing,
// the back is plain base colour, and the hem gets an ink line
function frontToShell(fv, BASE, INK, LW, E = 1.05, neck = null) {
  const FW = fv.width, sc = FW / (2 * E), F = fv.getContext("2d").getImageData(0, 0, FW, FW).data;
  // paint onto the shell: equirect over theta 0..T1, front hemisphere samples the front view, back is plain coat; hem inked
  const W = 2048, H = 1024, c = document.createElement("canvas"); c.width = W; c.height = H; const cg = c.getContext("2d"), img = cg.createImageData(W, H), px = img.data;
  const hexRGB = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const CO = hexRGB(BASE), IK = hexRGB(INK), yHem = Math.cos(T1);
  for (let j = 0; j < H; j++) {
    const th = (j + .5) / H * T1, st = Math.sin(th), y = Math.cos(th);
    for (let i = 0; i < W; i++) {
      const ph = (i + .5) / W * 2 * Math.PI, x = -Math.cos(ph) * st, z = Math.sin(ph) * st, q = (j * W + i) * 4;
      let r = CO[0], gg = CO[1], b = CO[2];
      if (z > 0) { const u = Math.min(FW - 1, Math.max(0, Math.round((x + E) * sc))), v = Math.min(FW - 1, Math.max(0, Math.round((E - y) * sc))), k = (v * FW + u) * 4; r = F[k]; gg = F[k + 1]; b = F[k + 2]; }
      if (neck && y > 0) {   // round neck hole over the top of the ball (Will, 2026-11-17): the shirt shows in a circle, inked round its rim
        const d = Math.hypot(x, z) - neck.r, inOpen = neck.open && z > 0 && neck.open(x, y);
        const kf = Math.max(0, Math.min(1, .5 - d / .004)); if (kf > 0) { const NC = neck.rgb; r += (NC[0] - r) * kf; gg += (NC[1] - gg) * kf; b += (NC[2] - b) * kf; }
        const ki = inOpen ? 0 : Math.max(0, Math.min(1, .5 - (Math.abs(d) - LW * .5) / .004)); if (ki > 0) { r += (IK[0] - r) * ki; gg += (IK[1] - gg) * ki; b += (IK[2] - b) * ki; }
      }
      const kh = Math.max(0, Math.min(1, 1 - ((y - yHem) - LW * .75) / .006)); if (kh > 0) { r += (IK[0] - r) * kh; gg += (IK[1] - gg) * kh; b += (IK[2] - b) * kh; }
      px[q] = r; px[q + 1] = gg; px[q + 2] = b; px[q + 3] = 255;
    }
  }
  cg.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
let CEL_COAT_TEX = null;
function celCoatTexture() {
  if (CEL_COAT_TEX) return CEL_COAT_TEX;
  const open = (y) => .115 + (.28 - .115) * Math.min(1, Math.max(0, (y + .47) / 1.43));
  const roll = (y0, y1, n = 10) => { const r = []; for (let k = 0; k <= n; k++) { const y = y0 + (y1 - y0) * k / n; r.push([open(y), y]); } return r; };
  // front view canvas: x, y in [-1.05, 1.05]
  const FW = 2048, E = 1.05, sc = FW / (2 * E), fv = document.createElement("canvas"); fv.width = fv.height = FW;
  const g = fv.getContext("2d"); g.setTransform(sc, 0, 0, -sc, E * sc, E * sc); g.lineJoin = "round"; g.lineCap = "round";
  const INK = "#222226", LW = .017, COAT = "#fbfbf8", LAPEL = "#f1f1ec", SHIRT = "#ABCEFB", TIE = "#4870C8", TIE2 = "#3a5cae";
  const path = (P) => { g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  const shape = (P, fill, lw = LW) => { path(P); if (fill) { g.fillStyle = fill; g.fill(); } g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); };
  const rr = (cx, cy, w, h, r) => { g.beginPath(); g.roundRect(cx - w / 2, cy - h / 2, w, h, r); };
  g.fillStyle = COAT; g.fillRect(-E, -E, 2 * E, 2 * E);
  // the opening: shirt between the coat's two front edges
  const L = roll(-.6, 1.1, 24); shape([...L.map(([x, y]) => [-x, y]), ...L.reverse().map(([x, y]) => [x, y])], SHIRT);
  // shirt collar points and the tie (knot over blade)
  for (const s of [-1, 1]) shape([[s * .03, .93], [s * .2, .93], [s * .12, .7]], SHIRT);
  shape([[-.05, .745], [.05, .745], [.125, -.1], [0, -.29], [-.125, -.1]], TIE);
  g.save(); path([[-.05, .745], [.05, .745], [.125, -.1], [0, -.29], [-.125, -.1]]); g.clip(); g.strokeStyle = TIE2; g.lineWidth = .028;
  for (let k = -1.2; k < 1.2; k += .17) { g.beginPath(); g.moveTo(-.2, k); g.lineTo(.2, k + .2); g.stroke(); } g.restore();
  shape([[-.05, .745], [.05, .745], [.125, -.1], [0, -.29], [-.125, -.1]], null);
  shape([[-.08, .875], [.08, .875], [.05, .735], [-.05, .735]], TIE);
  // notched lapels and collars, same outline as the 3D coat
  const BREAK = .1, GORGE = .8;
  const lapelP = [[open(BREAK), BREAK], [.33, .32], [.455, .565], [.4, .625], ...roll(GORGE, BREAK).slice(0, -1)];
  const collarP = [[.385, .66], [.445, .705], [.43, .79], [.34, .9], ...roll(.95, GORGE)];
  for (const s of [-1, 1]) { shape(collarP.map(([x, y]) => [s * x, y]), LAPEL); shape(lapelP.map(([x, y]) => [s * x, y]), LAPEL); }
  // coat front edges below the lapels
  for (const s of [-1, 1]) { g.beginPath(); roll(-.6, BREAK, 12).forEach(([x, y], i) => (i ? g.lineTo(s * x, y) : g.moveTo(s * x, y))); g.lineWidth = LW; g.strokeStyle = INK; g.stroke(); }
  // breast pocket with two pens tucked in
  const pen = (x, y0, len, col) => { rr(x, y0 + len / 2, .056, len, .028); g.fillStyle = col; g.fill(); g.lineWidth = LW * .8; g.strokeStyle = INK; g.stroke();
    g.fillStyle = "#d9dbe0"; g.fillRect(x - .007, y0 + len * .45, .014, len * .42); };
  pen(-.59, .0, .3, "#3F7BF6"); pen(-.515, -.01, .25, "#EC5E3A");
  rr(-.515, .065, .3, .26, .03); g.fillStyle = COAT; g.fill(); g.lineWidth = LW; g.strokeStyle = INK; g.stroke();
  g.beginPath(); g.moveTo(-.655, .15); g.lineTo(-.375, .15); g.lineWidth = LW * .6; g.stroke();
  // name tag
  rr(.54, .3, .27, .17, .025); g.fillStyle = "#ffffff"; g.fill(); g.save(); g.clip(); g.fillStyle = "#5F52F4"; g.fillRect(.4, .335, .28, .06); g.restore();
  rr(.54, .3, .27, .17, .025); g.lineWidth = LW * .8; g.strokeStyle = INK; g.stroke();
  g.fillStyle = "#c9c9cf"; g.fillRect(.45, .255, .14, .018); g.fillRect(.45, .22, .09, .014);
  // buttons
  for (const by of [.02, -.24]) { g.beginPath(); g.arc(open(by) + .07, by, .033, 0, Math.PI * 2); g.fillStyle = COAT; g.fill(); g.lineWidth = LW * .7; g.strokeStyle = INK; g.stroke(); }
  const hx = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  return (CEL_COAT_TEX = frontToShell(fv, COAT, INK, LW, E, { r: .3, rgb: hx(SHIRT), open: (x, y) => Math.abs(x) < open(y) - LW * .6 }));

}
function dressLabCoatCel(doc) {
  const t = celCoatTexture();
  const m = new THREE.MeshToonMaterial({ map: t, emissiveMap: t, emissive: new THREE.Color(.52, .52, .52), toneMapped: false, gradientMap: CEL_TOON });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1.006, 128, 64, 0, Math.PI * 2, 0, T1), m); shell.castShadow = true; shell.receiveShadow = true;
  const g = new THREE.Group(); g.add(shell); doc.coat.add(g);
  if (doc.glass) doc.glass.visible = false;
  return g;
}

// Cel scrubs: teal top with a V neck (the body colour shows in it), darker trim, chest pocket and pen, all painted flat with ink
let CEL_SCRUB_TEX = null;
function celScrubTexture(SKIN) {
  if (CEL_SCRUB_TEX) return CEL_SCRUB_TEX;
  const FW = 2048, E = 1.05, sc = FW / (2 * E), fv = document.createElement("canvas"); fv.width = fv.height = FW;
  const g = fv.getContext("2d"); g.setTransform(sc, 0, 0, -sc, E * sc, E * sc); g.lineJoin = "round"; g.lineCap = "round";
  const INK = "#222226", LW = .017, TOP = "#5fa8a0", DK = "#3f7d76";
  g.fillStyle = TOP; g.fillRect(-E, -E, 2 * E, 2 * E);
  const yV = .6, k = .85, V = [[-.4, 1.1], [-(1 - yV) * k * 0, yV], [.4, 1.1]];
  g.beginPath(); g.moveTo(-(1.1 - yV) * k, 1.1); g.lineTo(0, yV); g.lineTo((1.1 - yV) * k, 1.1); g.closePath(); g.fillStyle = SKIN; g.fill();
  g.beginPath(); g.moveTo(-(1.1 - yV) * k, 1.1); g.lineTo(0, yV); g.lineTo((1.1 - yV) * k, 1.1);
  g.strokeStyle = INK; g.lineWidth = .075; g.stroke(); g.strokeStyle = DK; g.lineWidth = .045; g.stroke();
  g.beginPath(); g.roundRect(.3, -.12, .32, .26, .02); g.fillStyle = DK; g.fill(); g.strokeStyle = INK; g.lineWidth = LW; g.stroke();
  g.beginPath(); g.roundRect(.378, .06, .044, .2, .022); g.fillStyle = "#f4f4f2"; g.fill(); g.lineWidth = LW * .8; g.stroke();
  g.beginPath(); g.roundRect(.3, -.12, .32, .19, .02); g.fillStyle = DK; g.fill(); g.lineWidth = LW; g.stroke();
  const hx = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  // round neck hole like the lab coat (Will, 2026-11-17): the body colour shows in it, open where the V cuts in
  return (CEL_SCRUB_TEX = frontToShell(fv, TOP, INK, LW, E, { r: .3, rgb: hx(SKIN), open: (x, y) => Math.abs(x) < (y - yV) * k - LW * .6 }));
}
// Cel mask ink (Will, 2026-11-17: "make the mask outlined"): an ink line round the mask's four edges, and the ear loops get
// an ink hull (a slightly fatter tube drawn back-side only), so the mask reads like the rest of the Cel doctor.
const MASK_INK = new THREE.MeshBasicMaterial({ color: "#26262a", toneMapped: false });
const LOOP_INK = new THREE.MeshBasicMaterial({ color: "#26262a", side: THREE.BackSide, toneMapped: false });
function inkMask(doc) {
  const add = [];
  doc.orn.traverse((o) => {
    if (!o.isMesh || o.userData.hull) return;
    const P = o.geometry.parameters || {};
    if (o.userData.mask && o.userData.border) {   // the mask panel, fitted to the head: ink its border just proud of the cloth
      const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(o.userData.border, true, "catmullrom", .05), 400, .012, 6, true), MASK_INK);
      line.position.copy(o.position); line.quaternion.copy(o.quaternion); line.userData.hull = true; add.push([o.parent, line]);
    } else if (o.geometry.type === "TubeGeometry") {   // strap, tabs and pleats: each gets its own ink hull (thinner on the pleats)
      const h = new THREE.Mesh(new THREE.TubeGeometry(P.path, P.tubularSegments, P.radius + (P.radius < .01 ? .0055 : .009), 8, P.closed), LOOP_INK);
      h.position.copy(o.position); h.quaternion.copy(o.quaternion); h.userData.hull = true; add.push([o.parent, h]);
    }
  });
  for (const [par, m] of add) par.add(m);
}
export function celScrubs(doc, before) {
  if (!(CEL_ON && doc.cell)) return false;
  // keep dressScrubs' mask (on the head), swap its body pieces for one painted shell
  [...doc.coat.children].forEach((c) => { if (!before.has(c)) doc.coat.remove(c); });
  const t = celScrubTexture("#" + (doc.glass && doc.glass.material && doc.glass.material.color ? doc.glass.material.color.getHexString() : "8fa3e6"));
  const m = new THREE.MeshToonMaterial({ map: t, emissiveMap: t, emissive: new THREE.Color(.52, .52, .52), toneMapped: false, gradientMap: CEL_TOON });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1.006, 128, 64, 0, Math.PI * 2, 0, T1), m); shell.castShadow = true; doc.coat.add(shell);
  // the mask: flat toon colours, ink hull on the mask only
  doc.orn.traverse((o) => { if (o.isMesh && o.material && o.material.color && !o.userData.hull) { const hex = o.material.color.getHex();
    o.material = Object.assign(new THREE.MeshToonMaterial({ color: hex, gradientMap: CEL_TOON, side: o.material.side }), { toneMapped: false, emissive: new THREE.Color(hex).multiplyScalar(.52) }); } });
  inkMask(doc);
  return true;
}

export function dressLabCoatPro(doc, o = {}) {
  if (CEL_ON && doc.cell) return dressLabCoatCel(doc);
  const before = snapshot(doc);
  const M = doctorMaterials(), g = new THREE.Group(); doc.coat.add(g);
  const open = (y) => .115 + (.28 - .115) * Math.min(1, Math.max(0, (y + .47) / 1.43));

  // shirt: the whole upper ball, the coat sits over it
  const shirt = new THREE.Mesh(new THREE.SphereGeometry(1.004, 128, 64, 0, Math.PI * 2, 0, T1), M.shirt); shirt.castShadow = true; g.add(shirt);
  // coat: a shell with the front opening cut away (object-space test)
  const coatM = M.coat.clone(); coatM.onBeforeCompile = (sh) => {
    sh.vertexShader = "varying vec3 vP;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = position;");
    sh.fragmentShader = "varying vec3 vP;\n" + sh.fragmentShader.replace("void main() {", "void main() {\n float op = .115 + .165 * clamp((vP.y / 1.024 + .47) / 1.43, 0., 1.); if (vP.z > 0. && abs(vP.x / 1.024) < op) discard;"); };
  coatM.customProgramCacheKey = () => "coatOpen"; coatM.side = THREE.FrontSide;   // front only: the unlit inside of the coat showed as a dark lip at the top of the V (Will, 2026-11-17)
  const coat = new THREE.Mesh(new THREE.SphereGeometry(1.024, 128, 64, 0, Math.PI * 2, 0, T1), coatM); coat.castShadow = true; g.add(coat);
  // the coat's front edges: a rolled hem, so the opening reads as fabric with thickness
  for (const s of [-1, 1]) { const pts = []; for (let y = -.47; y <= .955; y += .05) pts.push([s * open(y), y]); g.add(seam(pts, 1.026, .011, M.coat)); }
  { const pts = []; for (let k = 0; k <= 96; k++) { const a = k / 96 * Math.PI * 2, r = Math.sin(T1) * 1.027; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (z > 0 && Math.abs(x) < open(-.47) + .01) continue; pts.push(new THREE.Vector3(x, Math.cos(T1) * 1.027, z)); }
    // bottom hem: one closed band round the back, broken at the opening
    const back = pts.filter((p) => true); const hem = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(back), 200, .012, 8), M.coat); g.add(hem); }

  // notched lapels (Will, 2026-11-16): the lapel rolls back from the break point along the coat's front edge, widens to its point,
  // a V notch at the gorge seam, and the collar above it runs up and round the neck. Nothing crosses the front edge.
  const roll = (y0, y1, n = 8) => { const r = []; for (let k = 0; k <= n; k++) { const y = y0 + (y1 - y0) * k / n; r.push([open(y), y]); } return r; };
  const BREAK = .1, GORGE = .8;
  const lapelP = [[open(BREAK), BREAK], [.33, .32], [.455, .565], [.4, .625], ...roll(GORGE, BREAK).slice(0, -1)];          // break, belly, lapel point, notch, gorge, roll line down
  const collarP = [[.385, .66], [.445, .705], [.43, .79], [.34, .9], ...roll(.95, GORGE)];                                       // collar point, outer edge to the neck, back down the roll line
  for (const s of [-1, 1]) {
    const L = lapelP.map(([x, y]) => [s * x, y]), C = collarP.map(([x, y]) => [s * x, y]);
    g.add(wrapShape(poly(L), 1.03, .016, M.coatPanel, { bevel: .008 }));
    g.add(wrapShape(poly(C), 1.034, .014, M.coatPanel, { bevel: .008 }));
    // pressed edges in a slightly deeper white, so the lapel and the notch read against the coat
    g.add(seam(L.slice(0, 4), 1.058, .0075, M.edge)); g.add(seam([L[3], L[4]], 1.058, .0075, M.edge));
    g.add(seam(C.slice(0, 4), 1.06, .0075, M.edge));
    // pick stitching a little in from the lapel's outer edge
    g.add(seam([[s * (open(BREAK) + .035), BREAK + .03], [s * .325, .345], [s * .425, .565], [s * .39, .6]], 1.064, .0026, M.stitch));
    g.add(seam([[s * .405, .685], [s * .41, .78], [s * .335, .875]], 1.066, .0026, M.stitch));
  }
  // shirt collar points either side of the knot
  for (const s of [-1, 1]) g.add(wrapShape(poly([[s * .05, .92], [s * .2, .925], [s * .12, .7]]), 1.008, .008, M.collar, { bevel: .005 }));
  // tie: a thin silk blade and a fuller knot
  const tieM = M.tie, blade = wrapShape(poly([[-.05, .745], [.05, .745], [.125, -.1], [0, -.29], [-.125, -.1]]), 1.009, .008, tieM, { bevel: .006 });
  const knot = wrapShape(poly([[-.08, .875], [.08, .875], [.05, .735], [-.05, .735]]), 1.012, .026, tieM, { bevel: .012 });
  g.add(blade, knot);

  // breast pocket: a soft pouch with a top hem and stitching, pens tucked in behind its face
  const pocket = wrapShape(rrect(-.515, .065, .3, .26, .03), 1.028, .036, M.coatPanel, { bevel: .01 }); g.add(pocket);
  g.add(seam([[-.655, .185], [-.375, .185]], 1.077, .006, M.coatPanel));   // hem at the pocket mouth
  { const st = [[-.645, .17], [-.645, -.05], [-.385, -.05], [-.385, .17]]; g.add(seam(st, 1.076, .0026, M.stitch)); }
  const pen = (x, y0, len, mat) => {
    const p = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.CapsuleGeometry(.026, len, 6, 20), mat); barrel.position.y = len / 2; p.add(barrel);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(.0265, .0265, .016, 20), M.chrome); cap.position.y = len * .78; p.add(cap);
    const clip = new THREE.Mesh(new THREE.BoxGeometry(.012, len * .5, .008), M.chrome); clip.position.set(0, len * .62, .026); p.add(clip);
    const clipTop = new THREE.Mesh(new THREE.BoxGeometry(.016, .014, .03), M.chrome); clipTop.position.set(0, len * .86, .014); p.add(clipTop);
    p.applyMatrix4(frameAt(x, y0, 1.052)); p.traverse((m) => { m.castShadow = true; }); g.add(p); };
  pen(-.59, -.02, .32, M.pen1); pen(-.515, -.03, .27, M.pen2);

  // name tag: a printed card under a clear acrylic face, chrome clip on top
  const tagShape = rrect(.54, .3, .27, .17, .025), tex = badgeTex(); tex.repeat.set(1 / .27, 1 / .17); tex.offset.set(-(.54 - .135) / .27, -(.3 - .085) / .17); tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const card = wrapShape(tagShape, 1.03, .006, [new THREE.MeshPhysicalMaterial({ map: tex, roughness: .5 }), new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: .5 })], { bevel: .002 }); g.add(card);
  const acrylic = new THREE.MeshPhysicalMaterial({ color: "#eef3ff", roughness: .03, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, transparent: true, opacity: .22, depthWrite: false, envMapIntensity: 2.2 });
  const face = wrapShape(rrect(.54, .3, .29, .19, .03), 1.04, .006, acrylic, { bevel: .006 }); face.castShadow = false; g.add(face);
  const tagClip = new THREE.Mesh(new THREE.BoxGeometry(.07, .03, .02), M.chrome); tagClip.applyMatrix4(frameAt(.54, .4, 1.052)); g.add(tagClip);

  // buttons on the coat, just right of the opening
  for (const by of [.02, -.24]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.034, .034, .014, 24), M.button); b.rotation.x = Math.PI / 2;
    const w = new THREE.Group(); w.add(b); w.applyMatrix4(frameAt(open(by) + .07, by, 1.033)); b.castShadow = true; g.add(w); }

  if (doc.glass) doc.glass.visible = false;
  inkNew(doc, before);
  return g;
}

// ---- Doctors wear head accessories only (Will, 2026-11-17): no clothes, a blue marble body (buildYii {doctor:true}),
// and either a head mirror on a band or the fitted surgical mask. Cel: flat toon colours with ink like the rest.
export function dressDoctorHead(doc, kind = "mirror") {
  const before = snapshot(doc);
  if (kind === "mask") doc.orn.add(maskFor(doc));
  else {
    doc.root.updateMatrixWorld(true);
    const box = new THREE.Box3(); doc.orn.traverse((m) => { if (m.isMesh && !m.userData.hull) box.expandByObject(m); });
    const r = (box.max.x - box.min.x) / 2, cy = (box.max.y + box.min.y) / 2 - doc.head.getWorldPosition(new THREE.Vector3()).y;
    // the band is a flat strap fitted to the head's real surface (Will, 2026-11-17: not a tube, not a halo): rays round the head
    // at a slight tilt (higher at the front) find the surface; a thin closed ribbon is laid just proud of it, darker grey
    const heads = []; doc.orn.traverse((m) => { if (m.isMesh && !m.userData.hull && !m.userData.eye) heads.push(m); });
    const g = new THREE.Group(); doc.orn.add(g); doc.root.updateMatrixWorld(true);
    const C = box.getCenter(new THREE.Vector3()), q = new THREE.Quaternion(); doc.orn.getWorldQuaternion(q);
    const ray = new THREE.Raycaster(), reach = r * 4, BW = .1, yMid = r * .42, tilt = r * .14;
    const hit = (ang, y) => { const d = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)).applyQuaternion(q), from = C.clone().add(new THREE.Vector3(0, y, 0).applyQuaternion(q)).addScaledVector(d, reach);
      ray.set(from, d.clone().negate()); ray.far = reach * 1.5; const h = ray.intersectObjects(heads, false)[0]; if (!h) return null;
      const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : d; n.y *= .3; n.normalize();
      return { p: g.worldToLocal(h.point.clone()), n: n.applyQuaternion(q.clone().invert()) }; };
    const N = 128;
    const strap = (W, out, inn) => { const rows = [];
      for (let i = 0; i < N; i++) { const ang = i / N * Math.PI * 2, yc = yMid + tilt * Math.cos(ang), row = [];
        for (const dy of [W / 2, -W / 2]) { const h = hit(ang, yc + dy) || (rows[i - 1] && { p: rows[i - 1][dy > 0 ? 0 : 2], n: new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)) });
          row.push(h.p.clone().addScaledVector(h.n, out), h.p.clone().addScaledVector(h.n, inn)); }   // [top-out, top-in, bot-out, bot-in]
        rows.push(row); }
      return rows; };
    const rows = strap(BW, .02, .004);
    const ribbon = (rows) => { const pos = [], idx = []; rows.forEach((row) => row.forEach((p) => pos.push(p.x, p.y, p.z)));
    for (let i = 0; i < N; i++) { const A = i * 4, B = ((i + 1) % N) * 4;
      const quad = (a, b, c, d) => idx.push(a, b, c, b, d, c);
      quad(A + 0, B + 0, A + 2, B + 2);   // outer face
      quad(A + 3, B + 3, A + 1, B + 1);   // inner face
      quad(A + 1, B + 1, A + 0, B + 0);   // top edge
      quad(A + 2, B + 2, A + 3, B + 3); } // bottom edge
    const bg = new THREE.BufferGeometry(); bg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); bg.setIndex(idx); bg.computeVertexNormals(); return bg; };
    const bg = ribbon(rows);
    // Cel (Will, 2026-11-18: the band needs its outline): a hull can't outline a ribbon this thin, so a slightly wider ink
    // strap sits just under the grey one and shows as a line along its top and bottom edges
    if (CEL_ON && doc.cell) { const ink = new THREE.Mesh(ribbon(strap(BW + .045, .017, .002)), new THREE.MeshBasicMaterial({ color: "#26262a", toneMapped: false, side: THREE.DoubleSide }));
      ink.userData.hull = true; g.add(ink); }
    const band = new THREE.Mesh(bg, new THREE.MeshPhysicalMaterial({ color: "#b3b7bd", roughness: .55, side: THREE.DoubleSide })); band.castShadow = true; band.userData.band = true; g.add(band);
    // the mirror sits on the strap's front, in front of it (Will, 2026-11-17)
    const fr = rows[0], fp = fr[0].clone().lerp(fr[2], .5), fn = new THREE.Vector3(0, .25, 1).normalize();
    const metal = new THREE.MeshPhysicalMaterial({ color: "#dfe2e6", metalness: .55, roughness: .2 });
    const mirror = new THREE.Group(); mirror.position.copy(fp).addScaledVector(fn, .06); mirror.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), fn);
    const clip = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .07, 16), new THREE.MeshPhysicalMaterial({ color: "#a4a8ae", roughness: .4 })); clip.rotation.x = Math.PI / 2; clip.position.z = -.035; mirror.add(clip);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * .3, r * .3, .05, 40), metal); disc.rotation.x = Math.PI / 2;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * .3, .03, 10, 40), new THREE.MeshPhysicalMaterial({ color: "#a4a8ae", roughness: .4 }));
    const hole = new THREE.Mesh(new THREE.CircleGeometry(r * .05, 20), new THREE.MeshBasicMaterial({ color: "#d4d7db" })); hole.position.z = .028;   // light grey sight hole (Will)
    disc.castShadow = true; mirror.add(disc, ring, hole); g.add(mirror);
  }
  if (!(CEL_ON && doc.cell)) return;
  doc.orn.traverse((o) => { if (!o.isMesh || o.userData.hull || o.userData.eye || before.has(o) || !o.material || !o.material.color) return; const hex = o.material.color.getHex();
    o.material = Object.assign(new THREE.MeshToonMaterial({ color: hex, gradientMap: CEL_TOON, side: o.material.side }), { toneMapped: false, emissive: new THREE.Color(hex).multiplyScalar(.52) }); });
  if (kind === "mask") inkMask(doc);
  else { const add = []; doc.orn.traverse((o) => { if (!o.isMesh || o.userData.hull || o.userData.band || before.has(o) || o.geometry.type === "CircleGeometry") return;
      const h = new THREE.Mesh(o.geometry, inkMat(.012)); h.userData.hull = true; h.renderOrder = -1; add.push([o, h]); }); for (const [o, h] of add) o.add(h); }
}
