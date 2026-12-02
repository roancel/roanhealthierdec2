// 03 Frontier oncology. One scroll-driven shot:
//   1. a doctor Yii (painted lab coat, long tie, powder blue shirt) in close-up
//   2. the camera cranes up to a top view as a team of Yiis rolls in around the doctor
//   3. every Yii shrinks into a coloured point
//   4. the camera pulls out to a dotted world map; the points fly to research centres and link up
import * as THREE from "three";
import { Line2 } from "three/addons/lines/Line2.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineGeometry } from "three/addons/lines/LineGeometry.js";
import { buildYii, Rig, studio, TYPES, wrap } from "./yii.js";
import { LAND } from "./landdots.js";
import { dressDoctorHead } from "./docmat.js";   // doctors: blue marble + head accessory only (Will, 2026-11-17)

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const K = 1.25;                                   // world units per degree on the map
const geo = (lon, lat) => new THREE.Vector3(lon * K, 0, -lat * K);
const HOME = geo(-71.1, 42.36);                   // the team meets in Boston, then spreads out
const CITIES = [   // where the points land (placeholder list of oncology research hubs)
  [-71.1, 42.36], [-95.4, 29.7], [-79.4, 43.65], [-0.13, 51.5], [-3.7, 40.4], [18.07, 59.33], [103.8, 1.35], [139.7, 35.7],
  [127.0, 37.55], [151.2, -33.85], [-46.6, -23.55], [72.85, 19.1], [-118.25, 34.05],
];
const PAL = { blue: "#5b7cf2", green: "#2f9a6b", coral: "#e2544b", yellow: "#f4c84a", pink: "#f19cb9" };   // the UI palette
const CAST = [["coral", "circle"], ["yellow", "hexagon"], ["coral", "square"], ["green", "star"], ["pink", "triangle"], ["yellow", "square"],
  ["coral", "star"], ["pink", "hexagon"], ["green", "triangle"], ["yellow", "circle"], ["pink", "square"], ["green", "hexagon"]];

// the doctor: a white coat over the ball (open down the front, a breast pocket) and a head mirror on a band
function dress(doc) {
  const coatM = new THREE.MeshPhysicalMaterial({ color: "#fbfbf9", roughness: .55, sheen: .5, sheenColor: new THREE.Color("#ffffff"), clearcoat: .15 });
  const shirtM = new THREE.MeshPhysicalMaterial({ color: "#8e939a", roughness: .5, clearcoat: .3 });
  const t1 = Math.acos(-.47);   // down to where the dark base starts
  const gap = .36;
  const coat = new THREE.Mesh(new THREE.SphereGeometry(1.03, 72, 40, Math.PI / 2 + gap, Math.PI * 2 - gap * 2, 0, t1), coatM);   // opening faces +z
  const shirt = new THREE.Mesh(new THREE.SphereGeometry(1.012, 48, 32, 0, Math.PI * 2, 0, t1), shirtM);
  coat.castShadow = shirt.castShadow = true;
  // lapel edges: a thin rolled edge along both sides of the opening
  for (const s of [-1, 1]) {
    const a = Math.PI / 2 + s * gap, pts = [];
    for (let k = 0; k <= 24; k++) { const th = k / 24 * t1; pts.push(new THREE.Vector3(Math.sin(th) * Math.cos(a) * 1.03, Math.cos(th) * 1.03, Math.sin(th) * Math.sin(a) * 1.03)); }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .025, 8), coatM); tube.castShadow = true; doc.coat.add(tube);
  }
  // pocket: a small patch of sphere on the right chest
  const pocket = new THREE.Mesh(new THREE.SphereGeometry(1.038, 16, 8, Math.PI / 2 - .75, .32, 1.05, .3), new THREE.MeshPhysicalMaterial({ color: "#efefec", roughness: .6 }));
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .22, 10), new THREE.MeshPhysicalMaterial({ color: "#3f5cc0", roughness: .3, clearcoat: .8 }));
  pen.position.set(Math.sin(1.0) * Math.cos(Math.PI / 2 - .67) * 1.05, Math.cos(1.0) * 1.05 + .02, Math.sin(1.0) * Math.sin(Math.PI / 2 - .67) * 1.05);
  doc.coat.add(coat, shirt, pocket, pen);
  doc.glass.visible = false;   // the coat replaces the marble ball for the doctor (the ball still rolls underneath, unseen)
  // head mirror
  doc.root.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(doc.orn), r = (box.max.x - box.min.x) / 2, cy = (box.max.y + box.min.y) / 2 - doc.head.getWorldPosition(new THREE.Vector3()).y;
  const metal = new THREE.MeshPhysicalMaterial({ color: "#b9bcc2", metalness: .8, roughness: .25 });
  const band = new THREE.Mesh(new THREE.TorusGeometry(r * 1.01, .045, 10, 64), new THREE.MeshPhysicalMaterial({ color: "#9a9ea6", roughness: .5 }));
  band.rotation.x = Math.PI / 2 - .25; band.position.y = cy + r * .52; band.scale.set(1, 1, .9);
  const mirror = new THREE.Group(); mirror.position.set(0, cy + r * .62, r * .92); mirror.rotation.x = -.35;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * .3, r * .3, .05, 40), metal); disc.rotation.x = Math.PI / 2;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r * .3, .03, 10, 40), new THREE.MeshPhysicalMaterial({ color: "#8d9096", roughness: .4 }));
  const hole = new THREE.Mesh(new THREE.CircleGeometry(r * .05, 20), new THREE.MeshBasicMaterial({ color: "#dfe2e6" })); hole.position.z = .03;
  mirror.add(disc, ring, hole); doc.orn.add(band, mirror);
}

// round screen-space points with a soft ink edge
function pointsMat(pxSize) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false,
    uniforms: { px: { value: pxSize }, k: { value: 0 }, pr: { value: 1 } },
    vertexShader: `attribute vec3 color; attribute float s; uniform float px, k; varying vec3 vC; varying float vS, vPx;
      void main(){ vC = color; vS = s; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = px * s * k; vPx = gl_PointSize; }`,
    fragmentShader: `uniform float pr; varying vec3 vC; varying float vS, vPx; void main(){ vec2 p = gl_PointCoord * 2. - 1.; float d = length(p); if (d > 1.) discard;
      float aa = 2. / max(vPx, 1.), a = 1. - smoothstep(1. - aa, 1., d);   // flat palette dot
      float w = 2. * 1.25 * pr / max(vPx, 1.);   // thin outline, ~1.25px, in a darker shade of the dot's own colour (Will, 2026-11-18)
      float ring = smoothstep(1. - w - aa, 1. - w, d);
      gl_FragColor = vec4(mix(vC, vC * .72, ring), a); }` });
}
function landMat() {   // map dots sized in world units, so the map reads as a map at any zoom
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: { w: { value: .42 * K }, ps: { value: 600 }, a: { value: 0 }, col: { value: new THREE.Color("#c9c9cd") } },
    vertexShader: `uniform float w, ps; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = max(1.5, w * ps / -mv.z); }`,
    fragmentShader: `uniform float a; uniform vec3 col; void main(){ vec2 p = gl_PointCoord * 2. - 1.; float d = length(p); if (d > 1.) discard; gl_FragColor = vec4(col, a * (1. - smoothstep(.75, 1., d))); }` });
}

export async function mountOncology(host, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(28, 1, .5, 3000);
  const { key, floor } = await studio(renderer, scene, [8, 20, 10]);
  key.target.position.copy(HOME); key.position.copy(HOME).add(new THREE.Vector3(8, 20, 10));
  Object.assign(key.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14 }); key.shadow.camera.updateProjectionMatrix();

  // ---- the doctor and the team
  const doc = buildYii("blue", "circle", { doctor: true }); dressDoctorHead(doc, "mirror"); scene.add(doc.root);
  const D = new Rig(doc); D.place(HOME.x, HOME.z); D.yaw = 0; D.pose(1 / 60);
  const team = CAST.map(([type, head], i) => {
    const p = buildYii(type, head); scene.add(p.root); const r = new Rig(p);
    const ring = i < 5 ? 3.0 : 5.4, n = i < 5 ? 5 : 7, a = (i < 5 ? i / 5 : (i - 5) / 7 + .07) * Math.PI * 2 + .3;
    const end = new THREE.Vector3(HOME.x + Math.cos(a) * ring, 0, HOME.z + Math.sin(a) * ring);
    const start = new THREE.Vector3(HOME.x + Math.cos(a + .9) * 34, 0, HOME.z + Math.sin(a + .9) * 34);
    r.place(start.x, start.z); r.pose(1 / 60);
    return { r, p, end, start, a, col: new THREE.Color(TYPES[type].hex), type, t0: .15 + (i % 6) * .025 };
  });
  const everyone = [{ r: D, p: doc, end: HOME.clone(), col: new THREE.Color("#ffffff") }, ...team];

  // ---- points (one per Yii) and the world
  const NP = everyone.length, pPos = new Float32Array(NP * 3), pCol = new Float32Array(NP * 3), pS = new Float32Array(NP).fill(1);
  everyone.forEach((e, i) => { const c = new THREE.Color(PAL[i === 0 ? "blue" : e.type] || "#5b7cf2").convertLinearToSRGB(); /* shader writes these straight out */ pCol.set([c.r, c.g, c.b], i * 3); e.city = geo(...CITIES[i % CITIES.length]); });
  const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(pPos, 3)); pg.setAttribute("color", new THREE.BufferAttribute(pCol, 3)); pg.setAttribute("s", new THREE.BufferAttribute(pS, 1));
  const PM = pointsMat(26); const points = new THREE.Points(pg, PM); points.frustumCulled = false; points.renderOrder = 5; scene.add(points);
  const lp = new Float32Array(LAND.length / 2 * 3); for (let i = 0; i < LAND.length; i += 2) { const v = geo(LAND[i] / 10, LAND[i + 1] / 10); lp.set([v.x, -.02, v.z], i / 2 * 3); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.BufferAttribute(lp, 3));
  const LM = landMat(), land = new THREE.Points(lg, LM); land.frustumCulled = false; land.renderOrder = -1; scene.add(land);
  // links: each city to its two nearest, as arcs lifted off the map
  const links = [], seen = new Set();
  everyone.forEach((e, i) => {
    const near = everyone.map((f, j) => [j, e.city.distanceTo(f.city)]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, 2);
    for (const [j] of near) { const k = i < j ? i + "-" + j : j + "-" + i; if (seen.has(k)) continue; seen.add(k); links.push([i, j]); }
  });
  const lineMat = new LineMaterial({ color: 0x1b1b1f, linewidth: 1.4, transparent: true, opacity: .85, depthTest: false });
  const arcs = links.map(([i, j]) => {
    const a = everyone[i].city, b = everyone[j].city, d = a.distanceTo(b), pts = [];
    for (let k = 0; k <= 48; k++) { const t = k / 48; pts.push(lerp(a.x, b.x, t), Math.sin(t * Math.PI) * d * .28, lerp(a.z, b.z, t)); }
    const g = new LineGeometry(); g.setPositions(pts); const l = new Line2(g, lineMat); l.computeLineDistances(); l.renderOrder = 4; l.frustumCulled = false;
    l.userData.n = 48; l.userData.delay = (i * 7 + j * 3) % 10 / 10 * .35; scene.add(l); return l;
  });

  // ---- camera path: close-up → top view over the team → the whole world
  const W = { cx: 10 * K, cz: -12 * K };
  const keys = [
    { u: 0,   t: [HOME.x, 2.0, HOME.z], dist: 19, el: 7 },
    { u: .16, t: [HOME.x, 2.0, HOME.z], dist: 19, el: 7 },
    { u: .4,  t: [HOME.x, 0, HOME.z], dist: 36, el: 78 },
    { u: .58, t: [HOME.x, 0, HOME.z], dist: 46, el: 84 },
    { u: .86, t: [W.cx, 0, W.cz], dist: 720, el: 89 },
    { u: 1,   t: [W.cx, 0, W.cz], dist: 690, el: 89 },
  ];
  const ct = new THREE.Vector3();
  function camAt(u) {
    let i = 0; while (i < keys.length - 2 && u > keys[i + 1].u) i++;
    const A = keys[i], B = keys[i + 1], s = sm(A.u, B.u, u);
    const dist = Math.exp(lerp(Math.log(A.dist), Math.log(B.dist), s)), el = THREE.MathUtils.degToRad(lerp(A.el, B.el, s));
    // pan in sync with the zoom (in log space), so the team stays in frame while the world opens up
    const sp = B.dist !== A.dist ? (Math.log(dist) - Math.log(A.dist)) / (Math.log(B.dist) - Math.log(A.dist)) : s;
    ct.set(lerp(A.t[0], B.t[0], sp), lerp(A.t[1], B.t[1], sp), lerp(A.t[2], B.t[2], sp));
    const az = lerp(-.32, 0, sm(.16, .5, u));   // a slight orbit while craning up
    cam.position.set(ct.x + Math.sin(az) * Math.cos(el) * dist, ct.y + Math.sin(el) * dist, ct.z + Math.cos(az) * Math.cos(el) * dist);
    cam.near = Math.max(.3, dist * .05); cam.far = dist * 6; cam.lookAt(ct);
    // in the close-up keep the doctor right of centre on wide screens, so the copy has room on the left
    cam.setViewOffset(VW, VH, 0, -VH * .1 * (1 - sm(.56, .8, u)), VW, VH);   // centred (Will, 2026-11-16): type sits over the middle; early shots sit a touch low under it
    cam.updateProjectionMatrix();
  }
  let wide = true, VW = 1, VH = 1;
  function frame() {
    const w = host.clientWidth, h = host.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; wide = w / h > 1.15; VW = w; VH = h;
    const pr = renderer.getPixelRatio(); PM.uniforms.pr.value = pr; PM.uniforms.px.value = 26 * pr * Math.min(1, w / 900 + .3);
    lineMat.resolution.set(w * pr, h * pr);
  }
  frame(); new ResizeObserver(frame).observe(host);

  let u = 0, uT = 0, prev = performance.now(), visible = false, clock = 0;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tmp = new THREE.Vector3();
  function update(dt) {
    clock += dt; u += (uT - u) * Math.min(1, dt * 7); if (Math.abs(uT - u) < 1e-4) u = uT;
    camAt(u);
    const shrink = sm(.46, .58, u), fly = sm(.6, .86, u);
    // doctor: looks at us, then up at the camera as it cranes
    const look = sm(.16, .4, u);
    D.drive(HOME.x, HOME.z, lerp(-.2 + Math.sin(clock * .6) * .1, 0, look), lerp(-.05, -.7, look), dt, 1);
    team.forEach((m, i) => {
      const k = sm(m.t0, m.t0 + .22, u); m.p.root.visible = k > .001;
      const a = m.a + .9 * (1 - k), rad = lerp(34, m.end.distanceTo(HOME), k);
      const x = HOME.x + Math.cos(a) * rad, z = HOME.z + Math.sin(a) * rad;
      const yaw = Math.atan2(HOME.x - x, HOME.z - z) + (k < .98 ? .5 : 0);
      m.r.drive(x, z, k < .98 ? Math.atan2(x - m.r.p.x || 1e-6, z - m.r.p.z) : yaw, k > .98 ? -.35 : 0, dt, 1);
      if (!still && k > .98 && ((clock * .7 + i * .37) % 4) < dt * .7) m.r.bob.vx += .8;
    });
    // shrink everyone into a point; the points then fly to their cities
    everyone.forEach((e, i) => {
      const s = 1 - shrink; e.p.root.scale.setScalar(Math.max(.001, s)); if (s <= .002) e.p.root.visible = false; else if (i === 0) e.p.root.visible = true;
      const from = tmp.set(e.r.p.x, 1.0 * s + .02, e.r.p.z);
      const to = e.city, x = lerp(from.x, to.x, fly), z = lerp(from.z, to.z, fly), y = from.y + Math.sin(fly * Math.PI) * 30;
      pPos.set([x, y, z], i * 3);
    });
    pg.attributes.position.needsUpdate = true;
    PM.uniforms.k.value = sm(.48, .6, u);
    floor.material.opacity = .13 * (1 - shrink);
    LM.uniforms.a.value = sm(.72, .88, u); LM.uniforms.ps.value = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
    const draw = sm(.82, 1, u);
    for (const l of arcs) { const p = Math.min(1, Math.max(0, (draw - l.userData.delay) / .65)); l.geometry.instanceCount = Math.floor(p * l.userData.n); l.visible = p > 0; }
    opts.onFrame && opts.onFrame(u);
  }
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(1 / 30, (now - prev) / 1000); prev = now;
    if (!visible || window.__pause) return;
    update(dt); renderer.render(scene, cam);
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; prev = performance.now(); }, { rootMargin: "200px" }).observe(host);
  for (let i = 0; i < 30; i++) update(1 / 60);
  renderer.render(scene, cam); requestAnimationFrame(loop);
  return {
    setProgress(v) { uT = Math.min(1, Math.max(0, v)); },
    seek(v) { uT = v; for (let k = 0; k < 90; k++) { u = uT - (uT - u) * .7; update(1 / 60); } u = uT; update(1 / 60); renderer.render(scene, cam); },
  };
}
