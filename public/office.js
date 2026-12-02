// A lived-in bedroom/office for the hero, in the spirit of Will's reference photo: wall rail shelving loaded with books,
// a radio, a camera and records; a white desk with a laptop on a stand and an articulated lamp; a wood chair with a black
// leather seat; a low bed with grey linen, a red throw and a poster over it; a plant; a rug and a real wood floor.
// Shapes stay simple and rounded (Yii world), surfaces get photo textures (CC0 / CC-BY, see tex/CREDITS.txt).
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const TL = new THREE.TextureLoader();
function tex(name, { rep = [1, 1], srgb = true, rot = 0 } = {}) {
  const t = TL.load(new URL("./tex/" + name, import.meta.url).href);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.rotation = rot; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const phys = (o) => new THREE.MeshPhysicalMaterial(o);

function materials() {
  const woodMap = (rep, rot) => tex("wood.jpg", { rep, rot }), woodN = (rep, rot) => tex("wood_n.jpg", { rep, rot, srgb: false });
  const plaster = canvasTex(512, 512, (g, w, h) => {   // a faint painted-plaster tooth for the white metal and the desk
    const d = g.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = 236 + Math.random() * 14; d.data[i] = v; d.data[i + 1] = v - 1; d.data[i + 2] = v - 4; d.data[i + 3] = 255; } g.putImageData(d, 0, 0);
  });
  plaster.wrapS = plaster.wrapT = THREE.RepeatWrapping; plaster.repeat.set(3, 3);
  return {
    walnut: phys({ color: "#a0663a", map: woodMap([1, 1.4]), normalMap: woodN([1, 1.4]), roughness: .55, clearcoat: .35, clearcoatRoughness: .3 }),
    oak: phys({ color: "#d9a066", map: woodMap([1, 2], Math.PI / 2), normalMap: woodN([1, 2], Math.PI / 2), roughness: .5, clearcoat: .4, clearcoatRoughness: .25 }),
    white: phys({ color: "#f2f0eb", map: plaster, roughness: .42, clearcoat: .5, clearcoatRoughness: .2 }),
    alu: phys({ color: "#cfd1d5", metalness: .85, roughness: .32 }),
    leather: phys({ color: "#1c1b1d", normalMap: tex("fabric_n.jpg", { rep: [3, 3], srgb: false }), normalScale: new THREE.Vector2(.35, .35), roughness: .42, clearcoat: .6, clearcoatRoughness: .35 }),
    sheet: phys({ color: "#f3f2ee", map: tex("fabric.jpg", { rep: [3, 3] }), normalMap: tex("fabric_n.jpg", { rep: [3, 3], srgb: false }), roughness: .9, sheen: .6, sheenColor: new THREE.Color("#ffffff") }),
    duvet: phys({ color: "#a9adb3", map: tex("fabric.jpg", { rep: [4, 4] }), normalMap: tex("fabric_n.jpg", { rep: [4, 4], srgb: false }), roughness: .92, sheen: .7, sheenColor: new THREE.Color("#e4e6ea") }),
    throw: phys({ color: "#ffffff", map: tex("linen.jpg", { rep: [2, 2] }), normalMap: tex("linen_n.jpg", { rep: [2, 2], srgb: false }), roughness: .9, sheen: .5, sheenColor: new THREE.Color("#ff9c8a") }),
    rug: phys({ color: "#e8d6c0", map: tex("damask.jpg", { rep: [3, 1.6] }), normalMap: tex("damask_n.jpg", { rep: [3, 1.6], srgb: false }), roughness: .95, sheen: .6, sheenColor: new THREE.Color("#f3d5b5") }),
    floor: phys({ color: "#ffffff", map: tex("floor.jpg", { rep: [3, 3] }), bumpMap: tex("floor_bump.jpg", { rep: [3, 3], srgb: false }), bumpScale: .6, roughnessMap: tex("floor_rough.jpg", { rep: [3, 3], srgb: false }), roughness: 1, clearcoat: .25, clearcoatRoughness: .4 }),
    black: phys({ color: "#202024", roughness: .35, clearcoat: .5 }),
    glass: phys({ color: "#2a2c30", roughness: .08, metalness: .2, clearcoat: 1 }),
    terracotta: phys({ color: "#c66b4b", roughness: .7 }),
    leaves: new THREE.MeshStandardMaterial({ map: tex("leaves.png"), alphaTest: .5, side: THREE.DoubleSide, roughness: .6 }),
  };
}

const rbox = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, Math.max(.002, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)));
function box(g, [w, h, d, r], mat, [x, y, z], rot) { const m = new THREE.Mesh(rbox(w, h, d, r), mat); m.position.set(x, y, z); if (rot) m.rotation.set(...rot); g.add(m); return m; }
function cyl(g, [r1, r2, h, seg = 28], mat, [x, y, z], rot) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat); m.position.set(x, y, z); if (rot) m.rotation.set(...rot); g.add(m); return m; }

// --- printed things, drawn into canvases
const SPINES = ["#c9452f", "#f2c94c", "#1f3a5f", "#e9e4d8", "#2f6b4f", "#111111", "#d97a9b", "#7a8fd6", "#efe6cf", "#b04a2a", "#3c3c3c", "#f4a259"];
function spine(col, i) {
  return canvasTex(64, 256, (g, w, h) => {
    g.fillStyle = col; g.fillRect(0, 0, w, h);
    const dark = parseInt(col.slice(1, 3), 16) + parseInt(col.slice(3, 5), 16) + parseInt(col.slice(5, 7), 16) < 380;
    g.fillStyle = dark ? "rgba(255,255,255,.85)" : "rgba(0,0,0,.78)";
    const n = 2 + (i % 3); for (let k = 0; k < n; k++) g.fillRect(14 + (k % 2) * 6, 30 + k * 34 + (i * 7) % 20, 24 - (k % 2) * 8, 18 - k * 3);
    if (i % 4 === 0) { g.fillRect(8, h - 30, w - 16, 3); }
    g.fillRect(22, h - 18, 20, 6);
  });
}
const poster = () => canvasTex(768, 1024, (g, w, h) => {   // a gig-poster-ish print: a big sun, a horizon, some type
  g.fillStyle = "#f3eee2"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#e0543a"; g.beginPath(); g.arc(w / 2, h * .42, w * .3, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#1f3a5f"; g.fillRect(0, h * .6, w, h * .4);
  g.fillStyle = "#f2c94c"; for (let k = 0; k < 6; k++) g.fillRect(w * .1, h * .66 + k * 28, w * (.8 - k * .1), 10);
  g.fillStyle = "#111"; g.font = "700 64px Helvetica, Arial, sans-serif"; g.fillText("SUNDAY", 60, 110); g.font = "500 28px Helvetica, Arial, sans-serif"; g.fillText("RECORDS · LIVE · 7PM", 62, 150);
});
const sleeve = (bg, fg) => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.fillStyle = fg;
  g.lineWidth = 34; g.beginPath(); g.arc(w * .55, h * .55, w * .26, 0, 7); g.stroke(); g.beginPath(); g.arc(w * .55, h * .55, w * .07, 0, 7); g.fill();
  g.font = "700 46px Helvetica, Arial, sans-serif"; g.fillText("SIDE A", 30, 70);
});
const screen = () => canvasTex(512, 320, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, "#f7d9b7"); gr.addColorStop(1, "#9fb0f0"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(255,255,255,.85)"; g.fillRect(30, 30, 200, 16); g.fillRect(30, 60, 140, 10); g.fillRect(30, 90, w - 60, 180);
});

function books(g, M, x0, x1, y, z, seed) {   // a row of books standing on a shelf, the odd one leaning
  let x = x0, i = seed;
  while (x < x1) {
    const t = .1 + ((i * 37) % 7) / 50, h = .62 + ((i * 53) % 9) / 22, d = .55 + ((i * 29) % 5) / 25;
    if (x + t > x1) break;
    const col = SPINES[i % SPINES.length], m = phys({ color: "#ffffff", map: spine(col, i), roughness: .6, clearcoat: .1 });
    const lean = i % 9 === 4 ? -.22 : 0;
    box(g, [t, h, d, .015], m, [x + t / 2 + (lean ? .12 : 0), y + h / 2 - (lean ? .02 : 0), z], [0, 0, lean]);   // the spine is the face toward us
    x += t + .015 + (lean ? .2 : 0); i++;
  }
  return x;
}

function leafPlant(g, M, [x, y, z], s = 1, n = 9) {   // stems with real leaf cards cut from the sorrel texture
  const leafGeo = new THREE.PlaneGeometry(.55, .5); const uv = leafGeo.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * .33, .68 + uv.getY(k) * .32);
  for (let k = 0; k < n; k++) {
    const a = k / n * Math.PI * 2 + k * .7, r = .12 + (k % 3) * .1, h = .5 + (k % 4) * .22;
    const tip = new THREE.Vector3(x + Math.cos(a) * r * 2.2 * s, y + h * s, z + Math.sin(a) * r * 1.6 * s), base = new THREE.Vector3(x, y, z);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(.012 * s, .016 * s, base.distanceTo(tip), 6), phys({ color: "#5f8f45", roughness: .7 }));
    st.position.copy(base).lerp(tip, .5); st.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tip.clone().sub(base).normalize()); g.add(st);
    const lf = new THREE.Mesh(leafGeo, M.leaves); lf.position.copy(tip); lf.scale.setScalar(s * (.9 + (k % 3) * .15));
    lf.rotation.set(-Math.PI / 2 + .5 + (k % 2) * .3, 0, a); lf.userData.alphaMap = M.leaves.map; g.add(lf);
  }
}

export function buildOffice() {
  const M = materials(), root = new THREE.Group();
  const WZ = -6.4;   // back wall

  // ---- bed, left, head against the left
  const bed = new THREE.Group(); bed.position.set(-5.2, 0, -4.7); root.add(bed);
  for (const [lx, lz] of [[-2.6, -1.35], [2.6, -1.35], [-2.6, 1.35], [2.6, 1.35]]) box(bed, [.18, .3, .18, .04], M.walnut, [lx, .15, lz]);
  box(bed, [5.6, .36, 3.1, .08], M.walnut, [0, .48, 0]);
  box(bed, [5.4, .5, 2.9, .2], M.sheet, [0, .9, 0]);
  box(bed, [4.0, .3, 3.06, .15], M.duvet, [.75, 1.2, 0]);
  box(bed, [3.96, .18, .3, .09], M.duvet, [.75, .98, 1.5], [.2, 0, 0]);    // duvet hanging over the near edge
  box(bed, [1.0, .08, 3.14, .04], M.throw, [2.05, 1.38, 0]);
  box(bed, [.9, .12, .32, .06], M.throw, [2.05, 1.18, 1.62], [.6, 0, 0]);
  for (const pz of [-.7, .7]) box(bed, [.95, .36, 1.3, .17], M.sheet, [-2.15, 1.35, pz], [0, 0, -.32]);
  box(bed, [.16, 2.0, 3.1, .07], M.walnut, [-2.85, 1.05, 0]);
  // poster over the bed
  const pst = box(root, [1.5, 2.0, .05, .02], M.black, [-5.0, 2.85, WZ + .04]);
  const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 1.88), phys({ map: poster(), roughness: .7 })); pm.position.set(-5.0, 2.85, WZ + .075); root.add(pm);
  // nightstand + lamp + book stack, between bed and the pair
  box(root, [1.0, 1.0, .9, .08], M.oak, [-1.85, .52, -5.7]);
  box(root, [.9, .04, .8, .02], M.walnut, [-1.85, .5, -5.24 + .02]);
  cyl(root, [.13, .16, .5], M.terracotta, [-2.0, 1.27, -5.7]);
  cyl(root, [.22, .32, .36, 32], phys({ color: "#f6efe0", roughness: .8, emissive: "#fff2d6", emissiveIntensity: .25 }), [-2.0, 1.66, -5.7]);
  box(root, [.62, .09, .44, .02], phys({ color: "#1f3a5f", roughness: .6 }), [-1.62, 1.07, -5.6], [0, .2, 0]);
  box(root, [.56, .08, .4, .02], phys({ color: "#f2c94c", roughness: .6 }), [-1.6, 1.15, -5.6], [0, -.1, 0]);

  // ---- wall rail shelving + desk, right
  const sx0 = 3.0, sx1 = 8.4;
  for (const rx of [3.5, 6.0, 8.0]) box(root, [.07, 4.6, .05, .02], M.alu, [rx, 2.7, WZ + .03]);
  for (const [y, d] of [[3.55, .85], [4.55, .75]]) {
    box(root, [sx1 - sx0, .05, d, .02], M.white, [(sx0 + sx1) / 2, y, WZ + d / 2 + .06]);
    box(root, [sx1 - sx0, .14, .04, .02], M.white, [(sx0 + sx1) / 2, y + .07, WZ + d + .04]);   // the turned-up lip
  }
  books(root, M, 5.4, 8.2, 4.6, WZ + .45, 3);
  books(root, M, 6.6, 8.2, 3.6, WZ + .45, 11);
  // radio on the top shelf
  box(root, [.95, .62, .5, .08], M.walnut, [4.1, 4.9, WZ + .4]);
  box(root, [.4, .5, .02, .03], phys({ color: "#e9e4d8", roughness: .9 }), [3.86, 4.9, WZ + .66]);
  cyl(root, [.1, .1, .06], M.alu, [4.42, 4.95, WZ + .67], [Math.PI / 2, 0, 0]);
  // camera + lens, a red can, records leaning on the lower shelf
  box(root, [.62, .36, .28, .06], M.black, [3.85, 3.78, WZ + .45]);
  cyl(root, [.13, .14, .3], M.glass, [3.85, 3.78, WZ + .72], [Math.PI / 2, 0, 0]);
  cyl(root, [.1, .1, .62], phys({ color: "#d8322a", roughness: .3, clearcoat: .8 }), [4.6, 3.9, WZ + .42]);
  for (const [k, bg, fg] of [[0, "#f2c94c", "#111111"], [1, "#e9e4d8", "#c9452f"]]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, .03), [M.white, M.white, M.white, M.white, phys({ map: sleeve(bg, fg), roughness: .7 }), M.white]);
    s.position.set(5.35 + k * .55, 4.08, WZ + .35 + k * .05); s.rotation.set(-.12, -.06 + k * .08, k ? -.05 : .03); root.add(s);
  }
  // desk
  box(root, [4.6, .12, 1.7, .05], M.white, [5.7, 2.35, WZ + .9]);
  box(root, [1.7, .42, 1.6, .06], M.white, [4.25, 2.06, WZ + .88]);
  box(root, [.5, .04, .02, .02], M.alu, [4.25, 2.06, WZ + 1.69]);
  for (const lx of [3.55, 7.85]) box(root, [.08, 2.3, .08, .03], M.alu, [lx, 1.15, WZ + 1.6]);   // front legs
  // laptop on its stand
  box(root, [.9, .04, .7, .02], M.alu, [5.9, 2.43, WZ + .95]);
  box(root, [.08, .45, .5, .02], M.alu, [5.55, 2.62, WZ + .95], [0, 0, .5]); box(root, [.08, .45, .5, .02], M.alu, [6.25, 2.62, WZ + .95], [0, 0, -.5]);
  const lap = new THREE.Group(); lap.position.set(5.9, 2.86, WZ + 1.0); lap.rotation.x = .18; root.add(lap);
  box(lap, [1.3, .04, .9, .02], M.alu, [0, 0, 0]);
  const lid = new THREE.Group(); lid.position.set(0, .02, -.45); lid.rotation.x = -1.75 + Math.PI / 2; lap.add(lid);
  box(lid, [1.3, .9, .03, .02], M.alu, [0, .45, 0]);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.18, .76), new THREE.MeshBasicMaterial({ map: screen(), toneMapped: false })); scr.position.set(0, .45, .02); lid.add(scr);
  // keyboard, mug
  box(root, [.9, .03, .32, .02], M.white, [5.9, 2.43, WZ + 1.5]);
  cyl(root, [.13, .12, .28], phys({ color: "#7a8fd6", roughness: .3, clearcoat: .7 }), [7.2, 2.55, WZ + 1.35]);
  // articulated desk lamp
  cyl(root, [.22, .25, .06], M.alu, [7.5, 2.44, WZ + .6]);
  const arm1 = cyl(root, [.025, .025, 1.3, 10], M.white, [7.35, 3.05, WZ + .6], [0, 0, .25]);
  const arm2 = cyl(root, [.025, .025, 1.1, 10], M.white, [6.95, 3.6, WZ + .6], [0, 0, -1.1]);
  cyl(root, [.1, .32, .4, 28], M.white, [6.5, 3.45, WZ + .65], [0, 0, .7]);
  leafPlant(root, M, [4.3, 2.45, WZ + .7], .55, 7);
  cyl(root, [.16, .13, .24], M.terracotta, [4.3, 2.39, WZ + .7]);
  // chair, pulled out a little
  const ch = new THREE.Group(); ch.position.set(5.6, 0, -4.15); ch.rotation.y = -.35; root.add(ch);
  for (const [lx, lz] of [[-.5, -.45], [.5, -.45], [-.5, .45], [.5, .45]]) box(ch, [.2, 1.3, .2, .03], M.walnut, [lx, .65, lz]);
  box(ch, [1.2, .14, 1.12, .05], M.walnut, [0, 1.25, 0]);
  box(ch, [1.08, .14, 1.0, .07], M.leather, [0, 1.38, .04]);
  box(ch, [1.08, 1.0, .1, .06], M.leather, [0, 2.0, -.5], [-.08, 0, 0]);
  for (const lx of [-.5, .5]) box(ch, [.2, 1.0, .18, .03], M.walnut, [lx, 1.8, -.47], [-.06, 0, 0]);

  // ---- floor plant on the far right
  cyl(root, [.42, .33, .8, 36], M.terracotta, [9.3, .4, -4.6]);
  leafPlant(root, M, [9.3, .78, -4.6], 1.35, 13);

  // ---- rug under the pair
  const rug = new THREE.Mesh(new THREE.BoxGeometry(8.2, .04, 4.2), M.rug); rug.position.set(1.7, .02, -.4); rug.receiveShadow = true; root.add(rug);
  rug.userData.flat = true;

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  // ---- the room's planes: wood floor and a warm wall, faded out at the edges so the room floats on the white page
  const fade = canvasTex(512, 512, (g, w, h) => {
    const gx = g.createLinearGradient(0, 0, w, 0); gx.addColorStop(0, "#000"); gx.addColorStop(.16, "#fff"); gx.addColorStop(.84, "#fff"); gx.addColorStop(1, "#000");
    g.fillStyle = gx; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "multiply"; const gy = g.createLinearGradient(0, 0, 0, h); gy.addColorStop(0, "#000"); gy.addColorStop(.35, "#fff"); gy.addColorStop(1, "#fff");
    g.fillStyle = gy; g.fillRect(0, 0, w, h);
  }, false);
  const floorM = M.floor.clone(); floorM.alphaMap = fade; floorM.transparent = true; floorM.depthWrite = false;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 12), floorM); floor.rotation.x = -Math.PI / 2; floor.position.set(1.5, -.003, -.5); floor.receiveShadow = true;
  floor.userData.noInk = true; floor.renderOrder = -3;
  const wallFade = canvasTex(512, 512, (g, w, h) => {
    const gx = g.createLinearGradient(0, 0, w, 0); gx.addColorStop(0, "#000"); gx.addColorStop(.14, "#fff"); gx.addColorStop(.86, "#fff"); gx.addColorStop(1, "#000");
    g.fillStyle = gx; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "multiply"; const gy = g.createLinearGradient(0, 0, 0, h); gy.addColorStop(0, "#000"); gy.addColorStop(.45, "#fff"); gy.addColorStop(1, "#fff");
    g.fillStyle = gy; g.fillRect(0, 0, w, h);
  }, false);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 8), phys({ color: "#f7f3ec", map: M.white.map, roughness: .9, alphaMap: wallFade, transparent: true, depthWrite: false }));
  wall.position.set(1.5, 4, WZ); wall.receiveShadow = true; wall.userData.noInk = true; wall.renderOrder = -3;
  root.add(floor, wall);
  return { root, WZ };
}

export const CREDITS = `Textures
- floor.jpg, floor_bump.jpg, floor_rough.jpg: three.js examples (hardwood2), MIT
- wood.jpg, fabric.jpg, fabric_n.jpg: Khronos glTF Sample Assets, SheenChair (Wayfair), CC0
- wood_n.jpg, damask.jpg, damask_n.jpg: Khronos glTF Sample Assets, ChairDamaskPurplegold (Wayfair), CC-BY 4.0
- linen.jpg, linen_n.jpg: Khronos glTF Sample Assets, ToyCar, CC0
- leaves.png: Khronos glTF Sample Assets, GlassVaseFlowers (Poly Haven shrub_sorrel_01), CC0`;
