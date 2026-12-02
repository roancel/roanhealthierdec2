// Hero: the doctor (material lab coat) rolls in from the left and runs up to the patient (yellow Yii), who is waiting.
// Both are fully coloured from the start; the old outlined green Yii and its colour fill were removed (Will, 2026-11-17).
import * as THREE from "three";
import { buildYii, buildCellYii, Rig, studio, BODY_R, wrap } from "./yii.js";
import { buildRoom, buildWall } from "./room.js";
import { buildOffice } from "./office.js";
import { buildCel } from "./cel.js";
import { dressDoctorHead } from "./docmat.js";

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut3 = (t) => 1 - Math.pow(1 - t, 3);

// ---- the reveal: every green surface exists twice, filled and paper; a growing sphere from the contact point decides which shows
const REV = { c: { value: new THREE.Vector3(0, 1, 0) }, r: { value: -1 } };
function revealPatch(m, side) {   // side +1: keep inside the sphere (filled); -1: keep outside (paper)
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey ? m.customProgramCacheKey() : "";
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.uniforms.revC = REV.c; sh.uniforms.revR = REV.r;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRevW;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvRevW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 revC;\nuniform float revR;\nvarying vec3 vRevW;")
      .replace("void main() {", `void main() {
        { float d = distance(vRevW, revC) + .05 * sin(vRevW.y * 11. + vRevW.x * 6.) + .03 * sin(vRevW.z * 13. - vRevW.y * 4.);
          if (${side.toFixed(1)} * (d - revR) > 0.) discard; }`);
  };
  m.customProgramCacheKey = () => "rev" + side + prevKey;
  return m;
}
const HULL = { w: { value: .024 }, a: { value: 1 } };
function hullMat(push = true) {
  // stencil: the line only draws outside the Yii's own silhouette, so concave heads (the star) never show it through their faces
  const m = new THREE.MeshBasicMaterial({ color: "#111111", side: THREE.BackSide, transparent: true, toneMapped: false, depthWrite: false,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.KeepStencilOp });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.hw = HULL.w; sh.uniforms.ha = HULL.a;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float hw;").replace("#include <begin_vertex>", push ? "#include <begin_vertex>\ntransformed += normal * hw;" : "#include <begin_vertex>");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float ha;").replace("#include <opaque_fragment>", "diffuseColor.a *= ha;\n#include <opaque_fragment>")
      .replace("gl_FragColor = vec4( outgoingLight, diffuseColor.a );", "gl_FragColor = vec4( outgoingLight, diffuseColor.a * ha );");
  };
  m.customProgramCacheKey = () => "hull" + push;
  return m;
}
function inkify(parts) {
  const PAPER = new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false });
  const INK = new THREE.MeshBasicMaterial({ color: "#111111", toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  revealPatch(PAPER, -1); revealPatch(INK, -1);
  const stamp = (m) => Object.assign(m, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  stamp(PAPER); stamp(INK);
  const filled = new Map(), heads = [];
  parts.root.traverse((o) => { if (o.isMesh && !o.userData.blob && !o.userData.hull && o.material.colorWrite !== false) heads.push(o); });
  for (const o of heads) {
    if (o.userData.outfit) { const fm = o.material.clone(); revealPatch(fm, 1); o.material = fm; continue; }   // painted outfit: only shows once filled
    // filled copy of the material (cloned so the yellow one, sharing the same glass, isn't affected)
    let fm = filled.get(o.material);
    if (!fm) { fm = o.material.clone(); fm.onBeforeCompile = o.material.onBeforeCompile; fm.customProgramCacheKey = o.material.customProgramCacheKey; revealPatch(fm, 1); stamp(fm); filled.set(o.material, fm); }
    o.material = fm;
    const paper = new THREE.Mesh(o.geometry, o.userData.eye ? INK : PAPER); paper.position.copy(o.position); paper.quaternion.copy(o.quaternion); paper.scale.copy(o.scale);
    paper.renderOrder = -1; o.parent.add(paper);
    if (!o.userData.eye && o !== parts.rim) paper.userData.ink = true;   // traced by the screen-space ink pass
    if (o.geometry.attributes.thin && !o.userData.eye) parts.headMeshes.push(o);
  }
  // the line where the weighted base starts (the silhouette lines come from the ink pass)
  const ringR = BODY_R * Math.sqrt(1 - .47 * .47) * 1.014;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(ringR, .0075, 8, 160), revealPatch(new THREE.MeshBasicMaterial({ color: "#111111", toneMapped: false }), -1));
  ring.rotation.x = Math.PI / 2; ring.position.y = -.47 * BODY_R * 1.012; parts.coat.add(ring); parts.ring = ring;
}
// the room gets the same treatment: a paper copy that's traced by the ink pass, and the coloured copy that the fill reveals.
// Each piece gets its own ink id, so the lines also run where one piece sits on another (a panel on a rail).
function inkRoom(root, firstId) {
  const PAPER = revealPatch(new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }), -1);
  const cutPaper = new Map();   // leaf cards: paper that keeps the leaf's cut-out
  const paperFor = (m) => {
    if (!(m.alphaTest > 0 && m.map)) return PAPER;
    if (!cutPaper.has(m)) { const p = new THREE.MeshBasicMaterial({ map: m.map, alphaTest: m.alphaTest, side: m.side, toneMapped: false });
      p.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <alphatest_fragment>", "#include <alphatest_fragment>\ndiffuseColor.rgb = vec3(1.);"); };
      revealPatch(p, -1); cutPaper.set(m, p); }
    return cutPaper.get(m);
  };
  const filled = new Map(), list = [], casters = []; let id = firstId;
  root.traverse((o) => { if (o.isMesh) list.push(o); });
  for (const o of list) {
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const fms = mats.map((m) => { let fm = filled.get(m); if (!fm) { fm = revealPatch(m.clone(), 1); filled.set(m, fm); } return fm; });
    o.material = Array.isArray(o.material) ? fms : fms[0]; casters.push(o); o.userData.cast = o.castShadow; o.castShadow = false;
    if (o.userData.noInk) continue;   // floor and wall: just the coloured copy, revealed on the white page
    const paper = new THREE.Mesh(o.geometry, paperFor(mats[0])); paper.position.copy(o.position); paper.quaternion.copy(o.quaternion); paper.scale.copy(o.scale);
    paper.userData.ink = true; paper.userData.inkId = id++; paper.userData.inkMap = mats[0].alphaTest > 0 ? mats[0].map : null; o.parent.add(paper);
  }
  return casters;
}

export async function mountHero(host, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const CAM = { el: 6, fov: 16 };   // the cel room: a flatter, longer-lens 2.5D look
  const cam = new THREE.PerspectiveCamera(22, 1, .5, 300);
  const { key, floor: shadowFloor } = await studio(renderer, scene, [10, 19, 9]);   // key from the right: shadows fall left, as in the composition

  const Q = new URLSearchParams(location.search);
  const ROOM = Q.get("room") || opts.room || "none";   // "none": Apple-style, just the Yiis on white (Will, 2026-11-16)
  // the flat room gets Will's Cell Yiis (v25 look from the end of the city): toon bodies, dark pants, painted outfits, grey heads
  let pick = Q.get("yii"); if (!pick) try { pick = sessionStorage.getItem("yii"); } catch (e) {}
  const YII = pick === "cell" || pick === "glass" ? pick : "glass", CELLY = YII === "cell";
  // the doctor rolls in and runs up to the patient, who is waiting on the right (Will, 2026-11-17)
  const yel = buildYii("blue", "circle", { doctor: true }); dressDoctorHead(yel, "mirror");   // doctors: blue marble + head accessory only (Will, 2026-11-17)
  // one Yii + a doctor, both fully coloured from the start: no outline drawing, no fill (Will, 2026-11-17)
  const grn = CELLY ? buildCellYii({ body: "#F7D56B", head: "hexagon", outfit: { kind: "bowtie", col: "#B055EA" }, cap: "#B055EA" }) : buildYii("yellow", "hexagon"); grn.headMeshes = [];
  scene.add(yel.root, grn.root);
  const CEL = ROOM === "cel" || ROOM === "2.5d", FLAT = ROOM === "flat", BARE = ROOM === "none"; if (FLAT) Object.assign(CAM, { el: 5, fov: 10 }); if (BARE) Object.assign(CAM, { el: 7, fov: 16 }); if (CEL || FLAT || BARE) { cam.fov = CAM.fov; cam.updateProjectionMatrix(); }
  let room;
  if (ROOM === "hospital") { room = buildRoom(); scene.add(buildWall()); }
  else if (ROOM === "office") { room = buildOffice(); scene.add(buildWall(room.WZ, false)); }
  else if (BARE) room = null;
  else { room = buildCel({ flat: FLAT }); scene.add(buildWall(room.WZ, false, FLAT ? { color: "#3a3a3c", w: .06 } : undefined)); }
  const roomCasters = room ? inkRoom(room.root, 2) : []; if (room) scene.add(room.root);
  if (room) { const WZ = ROOM === "hospital" ? -8 : room.WZ;   // the shadow-catching floor stops at the wall (past it the shadow map reads as dark)
    shadowFloor.geometry = new THREE.PlaneGeometry(200, 60); shadowFloor.position.z = WZ + 30; }
  const Y = new Rig(yel), G = new Rig(grn); window.__dbg = { grn, scene, cam, renderer };
  const GZ = -.15, YZ = .45, G0 = 2.35, XC = G0 - Math.sqrt(4 - (GZ - YZ) ** 2) - .01;   // contact: centres 2 apart
  const X0 = -17;

  // ---- v17/v18 screen-space ink, traced on green only: a line wherever depth jumps (silhouette, nearer side only, so
  // every line is one width) or the surface turns sharply. ~1.6px at any size, like the outline builds.
  const rtN = new THREE.WebGLRenderTarget(4, 4); rtN.depthTexture = new THREE.DepthTexture(4, 4); rtN.depthTexture.type = THREE.UnsignedIntType;
  const NM = (a) => new THREE.ShaderMaterial({ uniforms: { a: { value: a } },
    vertexShader: "varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "uniform float a; varying vec3 vN; void main(){ gl_FragColor = vec4(normalize(vN) * .5 + .5, a); }" });
  const NM_O = new THREE.ShaderMaterial({ vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "void main(){ gl_FragColor = vec4(0., 0., 0., .5); }" });
  const nmG = new Map(), NM_Gid = (id, map) => { if (!nmG.has(id)) { const m = NM_G.clone(); m.uniforms = { revC: REV.c, revR: REV.r, id: { value: id / 255 }, map: { value: map } };
    m.defines = {}; if (map) { m.side = THREE.DoubleSide; m.defines.CUT = 1; } if (CEL && id > 1) m.defines.KEEP = 1; nmG.set(id, m); } return nmG.get(id); };
  const NM_G = new THREE.ShaderMaterial({ uniforms: { revC: REV.c, revR: REV.r, id: { value: 1 / 255 }, map: { value: null } },
    vertexShader: "varying vec3 vN; varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `uniform vec3 revC; uniform float revR, id; uniform sampler2D map; varying vec3 vN; varying vec3 vW; varying vec2 vUv;
      void main(){
        #ifdef CUT
        if (texture2D(map, vUv).a < .5) discard;
        #endif
        float d = distance(vW, revC) + .05 * sin(vW.y * 11. + vW.x * 6.) + .03 * sin(vW.z * 13. - vW.y * 4.);
        #ifdef KEEP
        gl_FragColor = vec4(id, 0., 0., 1.); }
        #else
        gl_FragColor = vec4(id, 0., 0., d > revR ? 1. : .5); }
        #endif` });   // the fill wipes the line away as it spreads   // green = 1: draws lines; anything else = .5: only occludes
  const inkList = [], allMeshes = [];
  scene.traverse((o) => { if (!o.isMesh) return; allMeshes.push(o);
    if (o.userData.ink) inkList.push([o, NM_Gid(o.userData.inkId || 1, o.userData.inkMap)]);
    else if (yel.root.getObjectById(o.id) && !o.userData.blob && !o.userData.eye && !o.userData.outfit && o.material.colorWrite !== false && !(o.material.transmission > 0 && false)) inkList.push([o, NM_O]); });
  const INK = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
    uniforms: { tN: { value: rtN.texture }, tD: { value: rtN.depthTexture }, res: { value: new THREE.Vector2(1, 1) }, px: { value: 1.6 }, dTh: { value: .3 }, amt: { value: 1 }, cn: { value: cam.near }, cf: { value: cam.far }, ink: { value: new THREE.Color("#222226") } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: `uniform sampler2D tN, tD; uniform vec2 res; uniform float px, dTh, amt, cn, cf; uniform vec3 ink; varying vec2 vUv;
      float dep(vec2 uv){ vec4 n = texture2D(tN, uv); if (n.a < .25) return 1e6; float d = texture2D(tD, uv).x; return cn * cf / (cf - d * (cf - cn)); }
      void main(){
        vec4 c = texture2D(tN, vUv); if (c.a < .75) discard;
        vec2 o = px / res; float dc = dep(vUv); float e = 0.;
        vec2 offs[8]; offs[0] = vec2(1.,0.); offs[1] = vec2(-1.,0.); offs[2] = vec2(0.,1.); offs[3] = vec2(0.,-1.); offs[4] = vec2(.7,.7); offs[5] = vec2(-.7,.7); offs[6] = vec2(.7,-.7); offs[7] = vec2(-.7,-.7);
        for (int i = 0; i < 8; i++) { vec2 uv = vUv + offs[i] * o; vec4 n4 = texture2D(tN, uv); float dn = dep(uv);
                    e = max(e, smoothstep(.6, 1.4, (dn - dc) / dTh));   // silhouettes (the nearer side draws, so every line is one width)
                    if (n4.a > .25 && abs(n4.r - c.r) > .5 / 255.) {   // where two pieces meet: the nearer one draws, or the higher id on a tie
                      float dd = dn - dc; if (dd > .12 || (abs(dd) <= .12 && c.r > n4.r)) e = 1.; } }
        gl_FragColor = vec4(ink, e * amt); }` });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), INK); quad.frustumCulled = false;
  const quadScene = new THREE.Scene(); quadScene.add(quad); const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const saved = new Map();
  function render() {
    for (const r of [Y, G]) if (r.parts.dress) r.parts.dress.rotation.y = wrap(r.yaw - r.heading);
    renderer.render(scene, cam);
    if (HULL.a.value < .01) return;
    const vis = new Map(); for (const o of allMeshes) { vis.set(o, o.visible); o.visible = false; }
    for (const [o, m] of inkList) { saved.set(o, o.material); o.material = m; o.visible = vis.get(o); }
    const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
    renderer.setRenderTarget(rtN); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.setClearColor(cc, ca);
    for (const [o] of inkList) o.material = saved.get(o);
    for (const o of allMeshes) o.visible = vis.get(o);
    const U = INK.uniforms, pr = renderer.getPixelRatio(); U.res.value.set(rtN.width, rtN.height); U.px.value = 1.6 * pr; U.amt.value = HULL.a.value;
    U.dTh.value = .3 + cam.position.length() * .004;
    renderer.autoClear = false; renderer.render(quadScene, quadCam); renderer.autoClear = true;
  }

  // ---- framing: the pair sits low right under the headline on wide screens, centred on narrow ones
  const camT = new THREE.Vector3();
  function frame() {
    const w = host.clientWidth, h = host.clientHeight, a = w / h;
    renderer.setSize(w, h, false); cam.aspect = a; const ds = renderer.getDrawingBufferSize(new THREE.Vector2()); rtN.setSize(ds.x, ds.y);
    const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    let Hv, fx, fy;
    if (BARE) { Hv = Math.max(3.9 / .42, 6.4 / a); fx = .5; fy = a > 1.15 ? .9 : .86; }   // centred pair under centred type
    else if (a > 1.15) { Hv = 3.9 / .40; fx = .63; fy = .89; }
    else { Hv = Math.max(3.9 / .40, 6 / a); fx = .5; fy = .84; }
    const dist = Hv / 2 / t, hw = Hv / 2 * a, el = THREE.MathUtils.degToRad(CEL || FLAT || BARE ? CAM.el : 13);
    camT.set((BARE ? 1.05 : 1.25) - (2 * fx - 1) * hw, (fy - .5) * Hv, 0);
    cam.position.set(camT.x, camT.y + Math.sin(el) * dist, Math.cos(el) * dist); cam.lookAt(camT);
    cam.updateProjectionMatrix();
    key.target.position.set(camT.x * .3 + 1, 0, 0); key.position.set(key.target.position.x + 10, 19, 9);
  }
  frame(); new ResizeObserver(frame).observe(host);

  // ---- pointer: heads follow it once the intro is over (v25 gaze, simplified)
  const ndc = new THREE.Vector2(0, 0); let ptrOn = false, ptrT = -9;
  addEventListener("pointermove", (e) => { const r = host.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ptrOn = true; ptrT = clock; });
  const ray = new THREE.Raycaster(), near = new THREE.Vector3(), hp = new THREE.Vector3();
  function gaze(rig, baseYaw, basePitch, w) {
    if (!ptrOn || w <= 0) return [baseYaw, basePitch];
    rig.parts.head.getWorldPosition(hp); ray.setFromCamera(ndc, cam); ray.ray.closestPointToPoint(hp, near);
    near.lerp(cam.position, .55);   // a point between the cursor's ray and us, so they look out of the screen a bit
    const yaw = Math.atan2(near.x - hp.x, near.z - hp.z), pitch = -Math.atan2(near.y - hp.y, Math.hypot(near.x - hp.x, near.z - hp.z));
    return [baseYaw + wrap(yaw - baseYaw) * w, lerp(basePitch, Math.max(-.7, Math.min(.5, pitch)), w)];
  }

  // ---- timeline (seconds)
  const T_END = 4.6;
  const TL = { roll: [0, 1.55], bump: 1.55, fill: [1.55, 2.75], room: [1.9, 3.6], calm: 3.6 };
  let clock = 0, t = 0, tT = 0, pT = 0, playing = false, bumped = false, prev = performance.now(), visible = true;
  function reset() {
    t = 0; bumped = false; REV.r.value = 99; HULL.a.value = 0;
    Y.place(X0, YZ); G.place(G0, GZ); Y.yaw = Math.PI / 2; G.yaw = -.25; Y.prevHead = G.prevHead = null;
    for (const r of [Y, G]) { Object.assign(r.mast, { x: 0, y: 0, vx: 0, vy: 0 }); Object.assign(r.hoff, { x: 0, y: 0, vx: 0, vy: 0 }); Object.assign(r.bob, { x: 0, y: 0, vx: 0, vy: 0 }); r.vx = r.vz = 0; r.pose(1 / 60); }
    for (const m of grn.headMeshes) m.castShadow = false;
  }
  function update(dt, snap) {
    clock += dt; pT = t; t = snap ? tT : t + (tT - t) * Math.min(1, dt * 6); if (Math.abs(tT - t) < 1e-4) t = tT;
    if (t < TL.bump - .05) bumped = false;
    // yellow: comes in fast, still moving when it hits, then bounces back a touch
    const ri = clamp01((t - TL.roll[0]) / (TL.roll[1] - TL.roll[0]));
    let yx = lerp(X0, XC, .78 * (ri * (2 - ri)) + .22 * ri);
    const after = sm(TL.bump, TL.bump + .7, t);
    yx = lerp(yx, XC - .38, after);
    // green: knocked forward, rolls on a little and settles
    const push = t > TL.bump ? 1 - Math.exp(-(t - TL.bump) * 4.2) : 0;
    const gx = G0 + .35 * push;   // the patient gets a gentle nudge
    if (t >= TL.bump && !bumped) {
      bumped = true; G.bob.vx += 2.6; Y.bob.vx += 1.4; G.hoff.vx -= 3.2; Y.hoff.vx += 2.2; G.hoff.vy += .6;
      REV.c.value.set(XC + 1 * (G0 - XC) / 2, BODY_R * .95, (YZ + GZ) / 2);
      opts.onBump && opts.onBump();
    }
    // fill: spreads from the contact point over the whole Yii, head last; the ink lines then lift off
    const f = easeOut3(clamp01((t - TL.fill[0]) / (TL.fill[1] - TL.fill[0])));
    const fr = sm(TL.room[0], TL.room[1], t);   // then on out through the room: table, bed, the IV pole last
    REV.r.value = 99;
    // (VSM also draws shadow receivers into the shadow map, so the room only joins the shadows once it's coloured in)
    for (const m of roomCasters) { const on = fr > .35; m.castShadow = on && m.userData.cast !== false; m.receiveShadow = on || !!m.userData.noInk; }
    HULL.a.value = 0;   // the cel room keeps its line work   // lines are wiped by the fill itself (see NM_G); nothing left once it's full
    // looks: green watches yellow coming, both look at each other after the bump, then turn to us
    const calm = sm(TL.calm, TL.calm + 1.2, t), idle = Math.sin(clock * .7) * .12 + Math.sin(clock * 1.9) * .04;
    const gWatch = lerp(-.25, -1.15, sm(.5, 1.2, t)), gUs = lerp(gWatch, -.35 + idle, sm(2.4, 3.3, t));
    const yRoll = Math.PI / 2 - .55, yUs = lerp(yRoll + .15, .55 + idle * .8, sm(2.6, 3.5, t));
    const gaW = calm * (ptrOn && clock - ptrT < 4 ? 1 : 0);
    const [gy, gp] = gaze(G, gUs, lerp(.1, -.08, sm(1.6, 2.6, t)), gaW * .8);
    const [yy, yp] = gaze(Y, after > 0 ? yUs : yRoll, lerp(.06, -.06, after), gaW * .8);
    const yh = lerp(Math.PI / 2 * .55, 0, sm(TL.bump, TL.bump + .9, t));   // doctor faces his run a little, then turns his coat to us
    Y.heading = yh; Y.drive(yx, YZ, yy, yp, dt, 1); Y.heading = yh; yel.root.scale.setScalar(1);   // the doctor doesn't squash
    G.heading = 0; G.drive(gx, GZ, gy, gp, dt, 1); G.heading = 0;
    // a small happy hop from green once it's full, and a nod back from yellow
    if (t > 2.9 && pT <= 2.9) G.bob.vx += 1.8;
    if (t > 3.15 && pT <= 3.15) Y.bob.vx += 1.3;
    opts.onFrame && opts.onFrame(t);
    if (t >= TL.calm + .6) { const k = Math.floor((clock - 1) / 4.3); if (k !== update.k) { update.k = k; (k % 2 ? G : Y).bob.vx += .9; } }
  }
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(1 / 30, (now - prev) / 1000); prev = now;
    if (!visible || window.__pause) return;
    update(dt); render();
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; prev = performance.now(); }).observe(host);
  reset();
  for (let i = 0; i < 4; i++) update(1 / 60);
  render();
  requestAnimationFrame(loop);
  return {
    yii: YII, room: ROOM,
    // scroll drives the film: u 0..1 over the hero's runway; scrolling back plays it backwards
    setProgress(u) { tT = Math.min(1, Math.max(0, u)) * T_END; },
    seek(s) { reset(); for (let k = 1; k <= Math.round(s * 60); k++) { tT = k / 60; update(1 / 60, true); } render(); },
    TL,
  };
}
