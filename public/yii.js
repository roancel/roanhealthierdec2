// Shared Yii kit for the landing page: v28 marble glass bodies (Blender GLBs) + v30 soft grey plastic heads with dot eyes.
// Ported from Healthier-Sphero 03-yii-hub/v30_grey-plastic-heads (template30.html). Body r=1 on the floor, head centre y=2.86.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { TessellateModifier } from "three/addons/modifiers/TessellateModifier.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

export const BODY_R = 1, HEAD_CENTRE = 2.86, REACH = HEAD_CENTRE - BODY_R;
export const TYPES = {
  pink:   { hex: "#D06379", glb: "yii_01_person_pink" },
  yellow: { hex: "#F2E27F", glb: "yii_02_person_yellow" },
  green:  { hex: "#5E7356", glb: "yii_03_person_green" },
  blue:   { hex: "#4870C8", glb: "yii_01_person_pink", hue: 235 },   // no blue glass model: pink glass hue-shifted (as in v08+)
  coral:  { hex: "#D46051", glb: "yii_04_person_coral" },
};

// ---------------------------------------------------------------------------- models
const GLB = {};
export async function loadModels(base = "models/") {
  const loader = new GLTFLoader();
  const bytes = (b64) => { const bin = atob(b64.trim()), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
  // artifact pages block fetch(blob:), so hide createImageBitmap and let GLTFLoader decode textures through <img>
  const cib = window.createImageBitmap; window.createImageBitmap = undefined;
  const files = [...new Set(Object.values(TYPES).map((t) => t.glb))];
  await Promise.all(files.map((f) => fetch(base + f + ".glb.txt").then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then((t) => loader.parseAsync(bytes(t), "")).then((g) => { GLB[f] = g; })));
  window.createImageBitmap = cib;
}

// ---------------------------------------------------------------------------- shared helpers
const U = 2 / 212;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function poly(n, r, rot = 0) { const s = new THREE.Shape(); for (let i = 0; i < n; i++) { const a = rot + i / n * Math.PI * 2, x = Math.sin(a) * r, y = Math.cos(a) * r; i ? s.lineTo(x, y) : s.moveTo(x, y); } s.closePath(); return s; }
function star(points, ro, ri) { const s = new THREE.Shape(); for (let i = 0; i < points * 2; i++) { const a = i / (points * 2) * Math.PI * 2, r = i % 2 ? ri : ro, x = Math.sin(a) * r, y = Math.cos(a) * r; i ? s.lineTo(x, y) : s.moveTo(x, y); } s.closePath(); return s; }
function rect(w, h) { const s = new THREE.Shape(); s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2); s.lineTo(-w / 2, h / 2); s.closePath(); return s; }
const OUTLINES = {
  triangle: () => { const o = new THREE.Shape(); o.moveTo(-82 * U, -55 * U); o.lineTo(82 * U, -55 * U); o.lineTo(-4 * U, 70 * U); o.closePath(); return o; },
  hexagon: () => poly(6, 66 * U),
  star: () => star(8, 69 * U, 48 * U),
  square: () => rect(110 * U, 110 * U),
};
const HEAD_DEPTH = { triangle: .5, hexagon: .56, star: .46, square: .9 };
const EYES = { triangle: -.117, hexagon: .03, star: -.026, square: -.107, circle: -.034 };
const EYE_X = .295, EYE_R = .085;
function sdPoly(px, py, P) {
  let d = (px - P[0][0]) ** 2 + (py - P[0][1]) ** 2, s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i, i++) {
    const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = px - P[i][0], wy = py - P[i][1];
    const h = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey))), bx = wx - ex * h, by = wy - ey * h;
    d = Math.min(d, bx * bx + by * by);
    const c1 = py >= P[i][1], c2 = py < P[j][1], c3 = ex * wy > ey * wx;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
  }
  return s * Math.sqrt(d);
}
function filletPts(src, r, n = 10) {
  const P = src.slice(); if (P.length > 2 && P[0].distanceTo(P[P.length - 1]) < 1e-6) P.pop();
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const p = P[i], a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length];
    const da = a.clone().sub(p), db = b.clone().sub(p), la = da.length(), lb = db.length(); da.divideScalar(la); db.divideScalar(lb);
    const ang = Math.acos(Math.max(-1, Math.min(1, da.dot(db))));
    const t = Math.min(r / Math.tan(ang / 2), la * .45, lb * .45);
    const p1 = p.clone().addScaledVector(da, t), p2 = p.clone().addScaledVector(db, t);
    for (let k = 0; k <= n; k++) { const s = k / n, u = 1 - s; out.push(new THREE.Vector2(u * u * p1.x + 2 * u * s * p.x + s * s * p2.x, u * u * p1.y + 2 * u * s * p.y + s * s * p2.y)); }
  }
  return out;
}
// v29/v30 soft moulded plastic head: filleted outline, rounded bevel, puffed faces, per-vertex "thin" for the edge glow
// fillet must stay larger than the bevel's inward offset, or the offset outline folds over itself at sharp tips (the notches on the star)
const HEAD_FILLET = { triangle: .1, hexagon: .1, star: .12, square: .1 };
const HEAD_BEVEL = { triangle: .085, hexagon: .09, star: .075, square: .09 };
const INFLATE = .07, THIN_W = .24;
const headCache = {};
function softHead(kind) {
  if (headCache[kind]) return headCache[kind];
  const outer = OUTLINES[kind](), D = HEAD_DEPTH[kind];
  const pts = filletPts(outer.getPoints(), HEAD_FILLET[kind]), arr = pts.map((v) => [v.x, v.y]);
  const BT = Math.min(.15, D * .3), BS = HEAD_BEVEL[kind];
  let g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: D - 2 * BT, bevelEnabled: true, bevelThickness: BT, bevelSize: BS, bevelOffset: -BS, bevelSegments: 6, curveSegments: 12, steps: 1 });
  g.translate(0, 0, -(D - 2 * BT) / 2);
  g = new TessellateModifier(.05, 8).modify(g);
  g.deleteAttribute("normal"); g.deleteAttribute("uv"); g = mergeVertices(g, 1e-4);
  const pos = g.attributes.position, n = pos.count, thin = new Float32Array(n), uv = new Float32Array(n * 2);
  const pillow = (x, y) => INFLATE * sstep(0, .32, Math.max(0, -sdPoly(x, y, arr)));
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), inside = Math.max(0, -sdPoly(x, y, arr));
    pos.setZ(i, z + Math.sign(z) * pillow(x, y) * Math.min(1, Math.abs(z) / (D / 2)));
    thin[i] = 1 - sstep(0, THIN_W, inside);
    uv[i * 2] = x + z * .6; uv[i * 2 + 1] = y + z * .6;
  }
  g.setAttribute("thin", new THREE.BufferAttribute(thin, 1)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  // eyes follow the puffed surface: a flat disc at the centre's height was cut by the slope (the "pac-man" eyes on the star)
  const eyeGeo = (ex, ey) => {
    const e = new THREE.RingGeometry(0, EYE_R, 40, 6), p = e.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, pillow(ex + p.getX(i), ey + p.getY(i)) - pillow(ex, ey));
    e.computeVertexNormals(); return e;
  };
  return (headCache[kind] = { geo: g, eyeZ: (ex, ey) => D / 2 + pillow(ex, ey) + .006, eyeGeo });
}
let _sphereHead = null;
function sphereHeadGeo() {
  if (_sphereHead) return _sphereHead;
  const r = 60 * U, g = new THREE.SphereGeometry(r, 96, 64), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * Math.PI * r, uv.getY(i) * Math.PI * r);
  g.setAttribute("thin", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(.3), 1));
  return (_sphereHead = g);
}
function noiseNormalMap(S = 256) {
  const h = new Float32Array(S * S), rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  for (const [cell, amp] of [[4, .6], [2, .4]]) {
    const G = S / cell, grid = Array.from({ length: (G + 1) * (G + 1) }, rnd);
    for (let gy = 0; gy <= G; gy++) grid[gy * (G + 1) + G] = grid[gy * (G + 1)];
    for (let gx = 0; gx <= G; gx++) grid[G * (G + 1) + gx] = grid[gx];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const fx = x / cell, fy = y / cell, ix = Math.floor(fx), iy = Math.floor(fy), tx = sstep(0, 1, fx - ix), ty = sstep(0, 1, fy - iy);
      const a = grid[iy * (G + 1) + ix], b = grid[iy * (G + 1) + ix + 1], c = grid[(iy + 1) * (G + 1) + ix], d = grid[(iy + 1) * (G + 1) + ix + 1];
      h[y * S + x] += amp * ((a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty);
    }
  }
  const cv = document.createElement("canvas"); cv.width = cv.height = S; const ctx = cv.getContext("2d"), img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (h[y * S + (x + 1) % S] - h[y * S + (x + S - 1) % S]) * 2, dy = (h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x]) * 2;
    const l = Math.hypot(dx, dy, 1), o = (y * S + x) * 4;
    img.data[o] = (-dx / l * .5 + .5) * 255; img.data[o + 1] = (-dy / l * .5 + .5) * 255; img.data[o + 2] = (1 / l * .5 + .5) * 255; img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8;
  return t;
}

// ---------------------------------------------------------------------------- materials
let M = null;
function mats() {
  if (M) return M;
  const EYE = new THREE.MeshBasicMaterial({ color: "#ffffff", polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  EYE.color.setScalar(1.7);   // stays pure white through the filmic tone map
  const HEAD = new THREE.MeshPhysicalMaterial({
    color: "#a8a8a8", roughness: .5, envMapIntensity: .38, sheen: .8, sheenColor: new THREE.Color("#e2e2e2"), sheenRoughness: .5,
    clearcoat: .35, clearcoatRoughness: .35, normalMap: noiseNormalMap(), normalScale: new THREE.Vector2(.05, .05),
  });
  glowPatch(HEAD);
  const BASE = new THREE.MeshPhysicalMaterial({ color: "#4d4d4d", roughness: .45, clearcoat: .5, clearcoatRoughness: .2 });
  return (M = { EYE, HEAD, BASE, CAP: {}, GLASS: {} });
}
function glowPatch(m, extra) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.glowCol = { value: new THREE.Color("#f2f2f2") }; sh.uniforms.glowAmt = { value: .24 };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float thin;\nvarying float vThin;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvThin = thin;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 glowCol;\nuniform float glowAmt;\nvarying float vThin;")
      .replace("#include <opaque_fragment>", "float headFr = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.0);\noutgoingLight += glowCol * glowAmt * vThin * (0.35 + 0.65 * headFr);\n#include <opaque_fragment>");
    if (extra) extra(sh);
  };
}
const hueCache = {};
function hueShifted(tex, deg) {
  const key = tex.uuid + deg; if (hueCache[key]) return hueCache[key];
  const img = tex.image, c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
  const g = c.getContext("2d"); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), px = d.data;
  const col = new THREE.Color(), hsl = {};
  for (let i = 0; i < px.length; i += 4) {
    col.setRGB(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255, THREE.SRGBColorSpace).getHSL(hsl, THREE.SRGBColorSpace);
    col.setHSL((hsl.h + deg / 360) % 1, hsl.s, hsl.l, THREE.SRGBColorSpace).getRGB(col, THREE.SRGBColorSpace);
    px[i] = col.r * 255; px[i + 1] = col.g * 255; px[i + 2] = col.b * 255;
  }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = tex.flipY; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.anisotropy = 8;
  return (hueCache[key] = t);
}
// v27/v28 "fuller colour" glass, per colour
function glassFor(type, m0) {
  const MM = mats(); if (MM.GLASS[type]) return MM.GLASS[type];
  const T0 = TYPES[type], m = m0.clone(), hex = new THREE.Color(T0.hex);
  if (T0.hue) m.map = hueShifted(m0.map, T0.hue);
  m.iridescence = .6; m.iridescenceIOR = 1.35; m.iridescenceThicknessRange = [250, 400]; m.envMapIntensity = 1.0;
  m.transmission = Math.min(m.transmission, .5); m.thickness = 1.6; m.attenuationColor = hex.clone(); m.attenuationDistance = 1.5;
  m.roughness = Math.min(m.roughness, .12); m.ior = 1.5; m.dispersion = .35; m.specularIntensity = 1; m.clearcoat = Math.max(m.clearcoat || 0, .25); m.clearcoatRoughness = .05;   // v31: crisp shell, a little edge fringing
  m.color = (m.color || new THREE.Color(1, 1, 1)).clone().lerp(hex, .45);
  return (MM.GLASS[type] = m);
}

// ---------------------------------------------------------------------------- build
const BASE_GEO = new THREE.SphereGeometry(BODY_R * 1.012, 72, 12, 0, Math.PI * 2, Math.acos(-.47), Math.PI - Math.acos(-.47));
const RIM_GEO = new THREE.CircleGeometry(BODY_R * Math.sqrt(1 - .47 * .47) * 1.012, 96);
const CASTER_GEO = new THREE.SphereGeometry(BODY_R * .97, 40, 28);
const CASTER_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const EYE_GEO = new THREE.CircleGeometry(EYE_R, 32);
let BLOB = null;
function blobMesh() {
  if (!BLOB) {
    const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(0,0,0,.55)"); gr.addColorStop(.35, "rgba(0,0,0,.28)"); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); BLOB = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: BLOB, color: "#3a3a40", transparent: true, depthWrite: false, opacity: .3 }));
  m.rotation.x = -Math.PI / 2; m.position.y = .005; m.userData.blob = true;
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), m.material); contact.position.z = .002; contact.userData.blob = true; m.add(contact);   // v31: tight contact darkening
  return m;
}
function headLook(kind) {
  const MM = mats(), g = new THREE.Group();
  if (kind === "circle") {
    const r = 60 * U, h = new THREE.Mesh(sphereHeadGeo(), MM.HEAD); h.castShadow = true; g.add(h);
    for (const s of [-1, 1]) {
      const x = s * EYE_X, y = EYES.circle, nrm = new THREE.Vector3(x, y, Math.sqrt(r * r - x * x - y * y)).normalize();
      const e = new THREE.Mesh(EYE_GEO, MM.EYE); e.position.copy(nrm).multiplyScalar(r + .003); e.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nrm); e.userData.eye = true; g.add(e);
    }
    return g;
  }
  const c = softHead(kind), h = new THREE.Mesh(c.geo, MM.HEAD); h.castShadow = true; g.add(h);
  for (const s of [-1, 1]) { const ex = s * EYE_X, ey = EYES[kind]; const e = new THREE.Mesh(c.eyeGeo(ex, ey), MM.EYE); e.position.set(ex, ey, c.eyeZ(ex, ey)); e.userData.eye = true; g.add(e); }
  return g;
}
// root > body (rolls) + coat (dark weighted base, stays upright) + head (floats, springs) ; blob contact shadow
// page-wide look (Will, 2026-11-16): the Marble/Cel toggle switches every Yii on the page, not just the hero
export const LOOK = (() => { let v = null; try { v = new URLSearchParams(location.search).get("yii") || sessionStorage.getItem("yii"); } catch (e) {} return v === "cell" ? "cell" : "glass"; })();
const CELL_FOR = { yellow: ["#F7D56B", { kind: "bowtie", col: "#B055EA" }], green: ["#419347", { kind: "shirt", col: "#E6BCF9" }],
  blue: ["#3F7BF6", { kind: "suspenders", col: "#D2FB86" }], pink: ["#F4C9F7", { kind: "pocket", col: "#EC5E3A" }], coral: ["#E9712F", { kind: "shirt", col: "#ABCEFB" }] };
// Colored heads (Will, 2026-11-17, a version to try): every patient's head takes its body colour as a solid fill; doctors
// (built plain) keep the grey heads. Turned on by opening the page at #colorheads (#greyheads turns it off); remembered per tab.
// Colored heads are the default (Will, 2026-11-17); #greyheads switches back, #colorheads resets.
export const COLOR_HEADS = (() => { try { const h = location.hash; if (h === "#colorheads") sessionStorage.setItem("yiiHeads", "color"); if (h === "#greyheads") sessionStorage.setItem("yiiHeads", "grey"); return sessionStorage.getItem("yiiHeads") !== "grey"; } catch (e) { return true; } })();
const HEAD_TINT = {}, HEAD_COL = { blue: "#6378EE", pink: "#E6A1B9", green: "#4E9A6E", coral: "#D6604F", yellow: "#ECC85C" };   // the map dots' colours
function tintedHead(hex) {
  return HEAD_TINT[hex] || (HEAD_TINT[hex] = new THREE.MeshPhysicalMaterial({ color: hex, roughness: .45, envMapIntensity: .45, sheen: .5, sheenColor: new THREE.Color(hex).lerp(new THREE.Color("#ffffff"), .5), sheenRoughness: .5,
    clearcoat: .4, clearcoatRoughness: .3, normalMap: mats().HEAD.normalMap, normalScale: new THREE.Vector2(.05, .05) }));
}
// Blue is reserved for the doctors (Will, 2026-11-17): build a doctor with { doctor: true } (blue marble, blue head, no
// clothes; head accessories come from docmat.dressDoctorHead). A patient asked for in blue is built green instead.
export function buildYii(type, headKind, opts = {}) {
  if (opts.doctor) type = "blue"; else if (type === "blue" && !opts.plain) type = "green";
  if (LOOK === "cell" && !opts.glass) { const [body, outfit] = CELL_FOR[type] || CELL_FOR.blue; return buildCellYii({ body, head: headKind, outfit: opts.plain || opts.doctor ? { kind: "none" } : outfit, colorHead: COLOR_HEADS && !opts.plain, cap: outfit.col }); }
  const y = buildGlassYii(type, headKind);
  if (COLOR_HEADS && !opts.plain) { const MM = mats(), m = tintedHead(HEAD_COL[type] || TYPES[type].hex); y.orn.traverse((o) => { if (o.isMesh && o.material === MM.HEAD) o.material = m; }); }
  return y;
}
function buildGlassYii(type, headKind) {
  const MM = mats(), T0 = TYPES[type], src = GLB[T0.glb];
  const root = new THREE.Group();
  const body = new THREE.Group(); body.position.y = BODY_R; root.add(body);
  const gb = src.scene.getObjectByName("Body").clone(); gb.position.set(0, 0, 0); gb.quaternion.identity(); body.add(gb);
  gb.traverse((o) => { if (!o.isMesh) return; o.receiveShadow = false; if (o.material.transmission > 0) { o.material = glassFor(type, o.material); o.castShadow = false; } else o.castShadow = true; });
  const caster = new THREE.Mesh(CASTER_GEO, CASTER_MAT); caster.castShadow = true; body.add(caster);   // v28 fix: glass casts via an invisible ball
  const coat = new THREE.Group(); coat.position.y = BODY_R; root.add(coat);
  // the weighted cap takes the Yii's own palette colour instead of dark grey (Will, 2026-11-17)
  const capM = MM.CAP[type] || (MM.CAP[type] = new THREE.MeshPhysicalMaterial({ color: HEAD_COL[type] || T0.hex, roughness: .4, envMapIntensity: .55, clearcoat: .5, clearcoatRoughness: .2 }));
  const base = new THREE.Mesh(BASE_GEO, capM); base.castShadow = true; coat.add(base);
  const rim = new THREE.Mesh(RIM_GEO, capM);
  rim.rotation.x = -Math.PI / 2; rim.position.y = -.47 * BODY_R * 1.012; coat.add(rim);
  const head = new THREE.Group(); head.position.y = HEAD_CENTRE; root.add(head);
  const orn = new THREE.Group(); head.add(orn); orn.add(headLook(headKind));
  const blob = blobMesh(); root.add(blob);
  return { root, body, coat, head, orn, caster, blob, base, rim, glass: gb, kind: headKind };
}

// ---------------------------------------------------------------------------- BB-8 rig (v20 drive + v30 pose)
const UP = new THREE.Vector3(0, 1, 0), tq = new THREE.Quaternion(), tv = new THREE.Vector3(), tq2 = new THREE.Quaternion(), te = new THREE.Euler();
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function spring2(s, tx, ty, k, z, dt, fx = 0, fy = 0) {
  const c = 2 * Math.sqrt(k) * z, n = 4, h = dt / n;
  for (let i = 0; i < n; i++) { const ax = k * (tx - s.x) - c * s.vx + fx, ay = k * (ty - s.y) - c * s.vy + fy; s.vx += ax * h; s.vy += ay * h; s.x += s.vx * h; s.y += s.vy * h; }
}
export class Rig {
  constructor(parts) {
    this.parts = parts; this.p = { x: 0, z: 0 }; this.vx = 0; this.vz = 0;
    this.mast = { x: 0, y: 0, vx: 0, vy: 0 }; this.hoff = { x: 0, y: 0, vx: 0, vy: 0 }; this.bob = { x: 0, y: 0, vx: 0, vy: 0 }; this.orw = { x: 0, y: 0, vx: 0, vy: 0 };
    this.yaw = 0; this.pitch = 0; this.heading = 0; this.roll = 0; this.prevHead = null; this.headV = new THREE.Vector3();
  }
  place(x, z) { this.p.x = x; this.p.z = z; }
  // move to (x, z) this frame; the rig reacts to how it moved: roll without slipping, mast lean, head lag
  drive(x, z, yawT, pitchT, dt, kick = 1) {
    const dx = x - this.p.x, dz = z - this.p.z, sp = Math.hypot(dx, dz);
    if (sp > 1e-6) { tv.set(dz, 0, -dx).normalize(); tq.setFromAxisAngle(tv, sp / BODY_R); this.parts.body.quaternion.premultiply(tq); }
    this.p.x = x; this.p.z = z;
    const vx = dt > 0 ? dx / dt : 0, vz = dt > 0 ? dz / dt : 0, ax = (vx - this.vx) / Math.max(dt, 1e-3), az = (vz - this.vz) / Math.max(dt, 1e-3);
    this.vx = vx; this.vz = vz;
    spring2(this.mast, clamp(vx * .05 + ax * .012, -.4, .4), clamp(vz * .05 + az * .012, -.4, .4), 46, .42, dt);
    spring2(this.hoff, 0, 0, 70, .24, dt, clamp(-ax * .09 * kick, -60, 60), clamp(-az * .09 * kick, -60, 60));
    const hm = Math.hypot(this.hoff.x, this.hoff.y); if (hm > .32) { this.hoff.x *= .32 / hm; this.hoff.y *= .32 / hm; }
    spring2(this.bob, 0, 0, 120, .32, dt);
    this.yaw += wrap(yawT - this.yaw) * Math.min(1, dt * 6); this.pitch += (pitchT - this.pitch) * Math.min(1, dt * 5);
    if (sp > 1e-4) this.heading += wrap(Math.atan2(dx, dz) - this.heading) * Math.min(1, dt * 6);
    this.pose(dt);
  }
  pose(dt) {
    const { root, head, coat, orn } = this.parts;
    root.position.set(this.p.x, 0, this.p.z);
    tv.set(this.mast.x, 1, this.mast.y).normalize();
    const hx = tv.x * REACH + this.hoff.x, hz = tv.z * REACH + this.hoff.y;
    const hy = BODY_R + tv.y * REACH + Math.max(0, this.bob.x) - (this.hoff.x ** 2 + this.hoff.y ** 2) / (2 * REACH);
    head.position.set(hx, hy, hz);
    tq.setFromUnitVectors(UP, tv); tq2.setFromEuler(te.set(this.pitch, this.yaw, this.roll, "YXZ")); head.quaternion.copy(tq).multiply(tq2);
    // marble shows every roll and knock in its swirl; the cel ball is flat colour, so its painted outfit has to rock instead:
    // it leans harder with the mast and swings with the head's jolt, so a bump reads the same in both looks (Will, 2026-11-17)
    const cl = this.parts.cell ? 1 : .35, ch = this.parts.cell ? .9 : 0;
    coat.quaternion.setFromUnitVectors(UP, tv.set(this.mast.x * cl - this.hoff.x * ch, 1, this.mast.y * cl - this.hoff.y * ch).normalize()).multiply(tq2.setFromAxisAngle(UP, this.heading));
    const wp = new THREE.Vector3(hx + this.p.x, hy, hz + this.p.z);
    if (this.prevHead && dt > 0) {
      const vel = wp.clone().sub(this.prevHead).divideScalar(dt), acc = vel.clone().sub(this.headV).divideScalar(dt); this.headV.copy(vel);
      spring2(this.orw, 0, 0, 85, .16, dt, clamp(-acc.x, -80, 80) * .02, clamp(-acc.z, -80, 80) * .02);
    }
    this.prevHead = wp;
    const inv = head.quaternion.clone().invert(), w = new THREE.Vector3(this.orw.x, 0, this.orw.y).applyQuaternion(inv);
    orn.rotation.set(w.z * 1.2, 0, -w.x * 1.2);
  }
}

// ---------------------------------------------------------------------------- studio (v13/v28 light on white)
// v31 render pass (Will, 2026-11-16): a softbox studio instead of RoomEnvironment (whose box lights made small square
// highlights), so the glass gets long soft reflections that wrap the ball; Neutral tone mapping keeps the brand colours.
// ?tm=agx | aces to compare; ?env=room for the old environment.
function softboxStudio() {
  const sc = new THREE.Scene();
  // the room: a sphere shaded light grey above, darker below, so the glass picks up a horizon
  const roomGeo = new THREE.SphereGeometry(30, 64, 32), col = [], pos = roomGeo.attributes.position, c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 30; c.setScalar(y > 0 ? .8 + .2 * y : .78 + .2 * y); col.push(c.r, c.g, c.b); }
  roomGeo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  sc.add(new THREE.Mesh(roomGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const rr = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return new THREE.ShapeGeometry(s, 12); };
  const box = (w, h, r, power, at, extra) => { const m = new THREE.Mesh(rr(w, h, r), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(...at); m.lookAt(0, 1, 0); if (extra) extra(m); sc.add(m); return m; };
  box(3, 13, 1.2, 8, [10, 4, 13]);          // key strip, right front: the long vertical highlight
  box(18, 6, 2.5, 4.5, [0, 16, 2]);         // overhead panel: the soft cap on top of every ball
  box(2.4, 12, 1, 2.2, [-14, 3, 5]);        // fill strip, left
  box(16, 1.6, .8, 3, [0, 5, -15]);         // rim strip behind: separates the ball from the white page
  box(30, 8, 3, 1.3, [0, -6, 14]);          // white page bounce from the front
  return sc;
}
export function studio(renderer, scene, keyPos = [9, 20, 7]) {
  const Q = new URLSearchParams(location.search), tm = Q.get("tm") || "neutral";
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = tm === "aces" ? THREE.ACESFilmicToneMapping : tm === "agx" ? THREE.AgXToneMapping : THREE.NeutralToneMapping; renderer.toneMappingExposure = tm === "agx" ? 1.2 : 1.08;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.setClearColor(0xffffff, 0);
  return import("three/addons/environments/RoomEnvironment.js").then(({ RoomEnvironment }) => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = Q.get("env") === "room" ? pmrem.fromScene(new RoomEnvironment(renderer), .04).texture : pmrem.fromScene(softboxStudio(), .025, .5, 100).texture;
    scene.environmentIntensity = Q.get("env") === "room" ? 1 : 1.05;
    const key = new THREE.DirectionalLight("#ffffff", 1.15); key.position.set(...keyPos); key.castShadow = true;
    key.shadow.mapSize.set(4096, 4096); key.shadow.radius = 6; key.shadow.blurSamples = 16; key.shadow.bias = -.0006; key.shadow.normalBias = .03;
    Object.assign(key.shadow.camera, { left: -16, right: 16, top: 12, bottom: -12, near: 1, far: 70 });
    scene.add(key, key.target);
    scene.add(new THREE.HemisphereLight("#ffffff", "#e8e6e0", .35));
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: .13, color: new THREE.Color("#3a3a40") }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    return { key, floor };
  });
}


// ---------------------------------------------------------------------------- Cell (Will's v25 look, as used at the end of the city, v36–v52)
// flat toon ball in one palette colour, dark #4B4B4B pants, one generative outfit (bowtie / suspenders / shirt / pocket) painted
// onto a wrap-around patch with its own thin ink edge, matte light-grey shape heads with dot eyes.
const TOON_STEPS = (() => { const d = new Uint8Array([212, 212, 212, 255, 242, 242, 242, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
export const CELL_PAIRS = [["#419347", "#E6BCF9"], ["#E7BBFA", "#EC5E3A"], ["#E9712F", "#ABCEFB"], ["#3F7BF6", "#D2FB86"], ["#469D93", "#F6F66E"],
  ["#F7D56B", "#B055EA"], ["#F4C9F7", "#449149"], ["#5F52F4", "#A2E597"], ["#ADE7DA", "#E858C6"]];
const CELL_DARK = "#4B4B4B", CELL_LIGHT = "#D9D9D9";
function sdPolyC(px, py, P) {
  let d = (px - P[0][0]) ** 2 + (py - P[0][1]) ** 2, s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i, i++) {
    const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = px - P[i][0], wy = py - P[i][1];
    const h = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey))), bx = wx - ex * h, by = wy - ey * h;
    d = Math.min(d, bx * bx + by * by);
    const c1 = py >= P[i][1], c2 = py < P[j][1], c3 = ex * wy > ey * wx;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
  }
  return s * Math.sqrt(d);
}
const MATTE = {};
// toon light alone is dim (Lambert / PI): a half-strength emissive of the colour lifts it to the flat, bright v25 tones
const lift = (m, hex) => Object.assign(m, { toneMapped: false, emissive: new THREE.Color(hex).multiplyScalar(.52) });
const matte = (hex) => MATTE[hex] || (MATTE[hex] = lift(new THREE.MeshToonMaterial({ color: hex, gradientMap: TOON_STEPS }), hex));
const POCKET_P = [[-.70, .44], [-.29, .44], [-.29, .03], [-.495, -.04], [-.70, .03]];
const TIE_L = [[-.23, .76], [-.23, .50], [0, .63]], TIE_R = [[.23, .76], [.23, .50], [0, .63]];
const SHIRT = (x, y, z) => { const neck = y > 0 ? Math.hypot(x, z) - .40 : 1; const stripe = Math.max(Math.abs(x) - .30, -z, -.47 - y); return Math.min(neck, stripe); };
const front = (f) => (x, y, z) => (z > 0 ? f(x, y) : 1);
function layers(o) {
  if (o.kind === "shirt") return [[SHIRT, o.col]];
  if (o.kind === "bowtie") return [[front((x, y) => Math.min(sdPolyC(x, y, TIE_L), sdPolyC(x, y, TIE_R))), o.col]];
  if (o.kind === "suspenders") return [
    [(x, y) => Math.max(Math.abs(Math.abs(x) - .51) - .08, -.40 - y), o.col],
    [(x, y) => Math.hypot(Math.abs(x) - .51, y + .40) - .10, o.col],
    [(x, y) => Math.hypot(Math.abs(x) - .51, y + .40) - .042, o.dot]];
  if (o.kind === "pocket") return [
    [front((x, y) => sdPolyC(x, y, POCKET_P)), o.col],
    [front((x, y) => (x > -.68 && x < -.31 && ((x + .68) % .05) < .028) ? Math.abs(y - .355) - .009 : 1), o.stitch || "#f4f4f2"]];
  return [];
}
function outline(o) {
  if (o.kind === "shirt") return SHIRT;
  if (o.kind === "bowtie") return (x, y, z) => (z > 0 ? Math.min(sdPolyC(x, y, TIE_L), sdPolyC(x, y, TIE_R)) : 1);
  if (o.kind === "suspenders") return (x, y) => { const ax = Math.abs(Math.abs(x) - .51), r = Math.hypot(Math.abs(x) - .51, y + .40);
    return Math.min(Math.min(Math.max(ax - .08, -.40 - y), r - .10), Math.abs(r - .042) < Math.abs(Math.min(Math.max(ax - .08, -.40 - y), r - .10)) ? r - .042 : 9); };
  if (o.kind === "pocket") return (x, y, z) => (z > 0 ? sdPolyC(x, y, POCKET_P) : 1);
  return null;
}
const OUTFIT_TEX = {};
function outfitMat(o) {
  const key = JSON.stringify(o); if (OUTFIT_TEX[key]) return OUTFIT_TEX[key];
  const W = 1024, H = 512, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  const img = g.createImageData(W, H), px = img.data, L = layers(o).map(([f, col]) => [f, new THREE.Color(col).convertLinearToSRGB()]);
  const aa = 1.6 / H * Math.PI, O = outline(o), INK_W = .008, INKC = new THREE.Color("#222226").convertLinearToSRGB();
  for (let j = 0; j < H; j++) {
    const th = (j + .5) / H * Math.PI, st = Math.sin(th), y = Math.cos(th);
    for (let i = 0; i < W; i++) {
      const ph = (i + .5) / W * 2 * Math.PI, x = -Math.cos(ph) * st, z = Math.sin(ph) * st;
      let r = 0, gg = 0, b = 0, a = 0;
      for (const [f, col] of L) { const k = Math.max(0, Math.min(1, .5 - f(x, y, z) / (aa * Math.max(.25, Math.abs(z))))); if (k > 0) { r = r * (1 - k) + col.r * k; gg = gg * (1 - k) + col.g * k; b = b * (1 - k) + col.b * k; a = a + (1 - a) * k; } }
      if (O) { const k = Math.max(0, Math.min(1, .5 - (Math.abs(O(x, y, z)) - INK_W) / (aa * Math.max(.25, Math.abs(z))))); if (k > 0) { r = r * (1 - k) + INKC.r * k; gg = gg * (1 - k) + INKC.g * k; b = b * (1 - k) + INKC.b * k; a = a + (1 - a) * k; } }
      const q = (j * W + i) * 4, n = a > 0 ? 1 / a : 0;
      px[q] = Math.round(Math.min(1, r * n) * 255); px[q + 1] = Math.round(Math.min(1, gg * n) * 255); px[q + 2] = Math.round(Math.min(1, b * n) * 255); px[q + 3] = Math.round(a * 255);
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return (OUTFIT_TEX[key] = new THREE.MeshToonMaterial({ map: t, emissiveMap: t, emissive: new THREE.Color(.52, .52, .52), toneMapped: false, gradientMap: TOON_STEPS, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
}
const INK_HULL = new THREE.MeshBasicMaterial({ color: "#26262a", side: THREE.BackSide, toneMapped: false });
const INK_HULL_N = new THREE.ShaderMaterial({ side: THREE.BackSide,   // heads aren't spheres: push along the normal by a fixed width instead of scaling
  uniforms: { w: { value: .022 }, col: { value: new THREE.Color("#26262a").convertLinearToSRGB() } },
  vertexShader: "uniform float w; void main(){ vec3 p = position + normalize(normal) * w; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }",
  fragmentShader: "uniform vec3 col; void main(){ gl_FragColor = vec4(col, 1.); }" });
const CELL_BODY_GEO = new THREE.SphereGeometry(BODY_R, 72, 48), PATCH_GEO = new THREE.SphereGeometry(BODY_R * 1.004, 96, 48);
// look = { body: "#hex", head: "hexagon", outfit: { kind, col, dot? } }  -> same parts as buildYii, so Rig and the hero's ink work unchanged
export function buildCellYii(look) {
  const root = new THREE.Group();
  const body = new THREE.Group(); body.position.y = BODY_R; root.add(body);
  const ball = new THREE.Mesh(CELL_BODY_GEO, matte(look.body)); ball.castShadow = true; body.add(ball);
  const coat = new THREE.Group(); coat.position.y = BODY_R; root.add(coat);
  const capC = look.cap || look.body;   // Cel cap: the Yii's duotone partner colour from the palette (Will, 2026-11-17)
  const base = new THREE.Mesh(BASE_GEO, matte(capC)); base.castShadow = true; coat.add(base);
  const rim = new THREE.Mesh(RIM_GEO, matte(capC)); rim.rotation.x = -Math.PI / 2; rim.position.y = -.47 * BODY_R * 1.012; coat.add(rim);
  // the cap sits flush with the ball (so the outline keeps one width all round) and gets an ink line where it meets the body (Will, 2026-11-17)
  base.scale.setScalar(1.002 / 1.012); rim.scale.setScalar(1.002 / 1.012); rim.position.y *= 1.002 / 1.012;
  const seamR = BODY_R * Math.sqrt(1 - .47 * .47) * 1.004, seam = new THREE.Mesh(new THREE.TorusGeometry(seamR, .011, 8, 128), INK_HULL.clone()); seam.material.side = THREE.FrontSide;
  seam.rotation.x = Math.PI / 2; seam.position.y = -.47 * BODY_R * 1.004; seam.userData.hull = true; coat.add(seam);
  const dress = new THREE.Group(); coat.add(dress);   // the outfit turns to face where the head looks (set per frame by the host)
  if (look.outfit && look.outfit.kind !== "none") { const o = { ...look.outfit }; if (o.kind === "suspenders" && !o.dot) o.dot = look.body; const p = new THREE.Mesh(PATCH_GEO, outfitMat(o)); p.userData.outfit = true; dress.add(p); }
  const head = new THREE.Group(); head.position.y = HEAD_CENTRE; root.add(head);
  const orn = new THREE.Group(); head.add(orn); const hl = headLook(look.head);
  const MM = mats(); hl.traverse((o) => { if (o.isMesh && o.material === MM.HEAD) o.material = matte((look.colorHead ?? (COLOR_HEADS && look.outfit && look.outfit.kind !== "none")) ? look.body : CELL_LIGHT); if (o.isMesh && o.userData.eye) o.material = new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }); });
  orn.add(hl);
  const caster = new THREE.Mesh(CASTER_GEO, CASTER_MAT); body.add(caster);
  // thin dark outline round the ball and the head, as in the v25 city (inverted hulls: back faces pushed out along the normals)
  const hull = new THREE.Mesh(CELL_BODY_GEO, INK_HULL); hull.scale.setScalar(1.022); hull.userData.hull = true; body.add(hull);
  const heads = []; hl.traverse((o) => { if (o.isMesh && !o.userData.eye) heads.push(o); });
  for (const m of heads) { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); const bs = m.geometry.boundingSphere, k = 1 + .022 / Math.max(.05, bs.radius * Math.max(m.scale.x, m.scale.y, m.scale.z));   // same .022 width as the ball
    const h = new THREE.Mesh(m.geometry, INK_HULL); h.userData.hull = true;   // scaled about the head's own centre: smooth silhouette, no seams from split normals
    h.position.copy(m.position).add(bs.center.clone().multiply(m.scale).multiplyScalar(1 - k).applyQuaternion(m.quaternion)); h.quaternion.copy(m.quaternion); h.scale.copy(m.scale).multiplyScalar(k); m.parent.add(h); }
  const blob = blobMesh(); root.add(blob);
  return { root, body, coat, dress, head, orn, caster, blob, base, rim, glass: ball, kind: look.head, cell: true };
}
