// A band of Yiis rolling across the page, left to right, forever.
import * as THREE from "three";
import { buildYii, Rig, studio } from "./yii.js";
import { dressDoctorHead } from "./docmat.js";

const CAST = [["coral", "circle"], ["yellow", "hexagon"], ["doctor", "circle", "mirror"], ["coral", "square"], ["green", "star"], ["pink", "triangle"],
              ["yellow", "square"], ["coral", "star"], ["doctor", "square", "mask"], ["pink", "hexagon"], ["green", "triangle"], ["yellow", "circle"]];   // the doctors roll with them (Will, 2026-11-17)

export async function mountRunners(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const H = 5.4;   // world units visible top to bottom
  const cam = new THREE.OrthographicCamera(-1, 1, H / 2, -H / 2, .1, 200);
  const { key } = await studio(renderer, scene, [6, 16, 10]);
  const el = THREE.MathUtils.degToRad(11), target = new THREE.Vector3(0, 1.85, 0);
  cam.position.set(0, target.y + Math.sin(el) * 40, Math.cos(el) * 40); cam.lookAt(target);

  let W = 10, L = 16;
  const rigs = CAST.map(([type, head, acc], i) => {
    const doc = type === "doctor", p = buildYii(doc ? "blue" : type, head, { doctor: doc }); if (doc) dressDoctorHead(p, acc); scene.add(p.root);
    const r = new Rig(p); r.spd = 2.8; r.hop = 1 + ((i * 37) % 10) / 10 * 5; r.z = ((i * 53) % 7) / 6 * .7 - .35; r.v = 2.8; r.ph = i * 1.7;
    r.yaw = Math.PI / 2 - .6; r.heading = Math.PI / 2; return r;
  });
  function frame() {
    const w = host.clientWidth, h = host.clientHeight, a = w / h; renderer.setSize(w, h, false);
    W = H * a; cam.left = -W / 2; cam.right = W / 2; cam.updateProjectionMatrix();
    L = Math.max(W + 6, rigs.length * 3.1);   // the loop is wider than the screen, so there are gaps and nobody pops in
    rigs.forEach((r, i) => { r.s0 = i / rigs.length * L; });
    Object.assign(key.shadow.camera, { left: -W / 2 - 4, right: W / 2 + 4 }); key.shadow.camera.updateProjectionMatrix();
  }
  frame(); new ResizeObserver(frame).observe(host);

  let clock = 0, prev = performance.now(), visible = false;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // single file round a loop: each one rolls at its own pace but can't pass the one ahead. Hover one and it stops;
  // the ones behind run into it (and each other) and queue up until you let go.
  const xOf = (s) => ((s % L) + L) % L - L / 2;
  for (const r of rigs) { r.s = r.s0; r.place(xOf(r.s), r.z); r.pose(1 / 60); }
  let hovered = null;
  const ndc = new THREE.Vector2(), ray = new THREE.Raycaster(), hit = new THREE.Vector3(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  function pick(e) {
    const b = host.getBoundingClientRect(); ndc.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1);
    ray.setFromCamera(ndc, cam); let best = null, bd = 1e9;
    for (const r of rigs) { plane.constant = -r.z; if (!ray.ray.intersectPlane(plane, hit)) continue;
      const dx = Math.abs(hit.x - r.p.x); if (dx < 1.15 && hit.y > -.1 && hit.y < 3.6 && dx < bd) { bd = dx; best = r; } }
    hovered = best; host.style.cursor = best ? "pointer" : "";
  }
  host.addEventListener("pointermove", pick); host.addEventListener("pointerleave", () => { hovered = null; host.style.cursor = ""; });
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(1 / 30, (now - prev) / 1000); prev = now;
    if (!visible || window.__pause) return;
    if (!still) clock += dt;
    const n = rigs.length, h = still ? 0 : dt;
    for (const r of rigs) {   // speed: ease toward cruising pace, or brake hard if hovered
      const want = r === hovered ? 0 : r.spd + .35 * Math.sin(clock * .7 + r.ph);
      r.v += Math.max(-9 * h, Math.min(3.5 * h, want - r.v)); r.s += r.v * h;
    }
    for (let pass = 0; pass < 2; pass++) for (let i = n - 1; i >= 0; i--) {   // contact with the one ahead: stop at touching distance, bump
      const r = rigs[i], a = rigs[(i + 1) % n], dz = r.z - a.z, minGap = Math.sqrt(4 - dz * dz) + .02;
      const gap = ((a.s - r.s) % L + L) % L;
      if (gap < minGap) {
        r.s -= minGap - gap; const dv = r.v - a.v;
        if (dv > .4) { r.bob.vx += Math.min(2, dv * .7); a.bob.vx += Math.min(1.6, dv * .5); r.hoff.vx += dv * 1.4; a.hoff.vx += dv * .9; r.bumped = .6; a.bumped = .6; }   // knock: heads jolt
        r.v = Math.min(r.v, a.v) - (dv > .4 ? dv * .25 : 0);
      }
    }
    for (const r of rigs) {
      const x = xOf(r.s);
      if (x < r.p.x - 1) { r.place(x, r.z); r.prevHead = null; }   // wrapped round: jump back to the left, off screen
      r.bumped = Math.max(0, (r.bumped || 0) - dt);
      const glance = r === hovered ? -1.05 : r.bumped > 0 ? .5 : (Math.sin(clock * .8 + r.ph) > .82 ? -.45 : 0);   // hovered one looks at you; bumped ones look ahead
      // heading pinned to the direction of travel: a bump shoves them back a touch, and without this the body (and the cel
      // outfit painted on it) swung round to face backwards; marble hid it, cel showed it (Will, 2026-11-17)
      r.heading = Math.PI / 2; r.drive(x, r.z, Math.PI / 2 - .6 + glance, r === hovered ? -.25 : -.05, still ? 1 / 60 : dt, 1); r.heading = Math.PI / 2;
      if (!still && r.v > 1 && (r.hop -= dt) < 0) { r.hop = 3 + Math.random() * 5; r.bob.vx += 1.1; }   // the odd little hop
    }
    renderer.render(scene, cam);
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; prev = performance.now(); if (visible) renderer.render(scene, cam); }, { rootMargin: "100px" }).observe(host);
  renderer.render(scene, cam);
  requestAnimationFrame(loop);
}
