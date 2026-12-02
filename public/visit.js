// 07 "Bring Healthier to your next visit": three little Yii scenes in one canvas, one per column, all looping at once.
//   1 Clinicians love it: two doctors (mask + head mirror) stand side by side and look over at each other
//   2 Connects to all your records (Will, 2026-11-18: simpler, nothing passes through him): a Yii looks straight at us and
//     fans a spread of records out in front of its body like a hand of cards, holds it, then gathers them back
//   3 Share in one tap: a Yii lifts a phone toward the viewer (white screen, Healthier mark in a circle), breaking the fourth wall
import * as THREE from "three";
import { buildYii, studio, BODY_R, LOOK } from "./yii.js";
import { dressDoctorHead, snapshot, inkNew } from "./docmat.js";

const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const lerp = (a, b, t) => a + (b - a) * t;

function paperTex(bg = "#ffffff", ink = "#d9d9de", edge = null) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 320; const g = c.getContext("2d");
  g.fillStyle = bg; g.fillRect(0, 0, 256, 320);
  if (edge) { g.strokeStyle = edge; g.lineWidth = 12; g.strokeRect(0, 0, 256, 320); }   // Cel: an ink line round the sheet, like the Yiis
  g.fillStyle = ink;
  g.fillRect(28, 34, 120, 14);
  for (let i = 0; i < 9; i++) g.fillRect(28, 76 + i * 24, i % 3 === 2 ? 130 : 200, 7);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// phone screen: white, with the real Healthier logo (the header's own SVG): the mark large inside a circle outline, the wordmark under it
function screenTex() {
  const c = document.createElement("canvas"); c.width = 360; c.height = 720; const g = c.getContext("2d");
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, 360, 720);
  const svg = document.querySelector(".logo svg, header svg");
  if (svg) {
    const src = new XMLSerializer().serializeToString(svg).replace(/currentColor/g, "#111113");
    const vb = (svg.getAttribute("viewBox") || "0 0 107 16").split(/[ ,]+/).map(Number);
    const img = new Image();
    img.onload = () => {
      const cx = 180, cy = 320, R = 122, m = 120;   // the mark is the first 16 x 16 of the logo's viewBox
      g.save(); g.beginPath(); g.rect(cx - m / 2, cy - m / 2, m, m); g.clip();
      g.drawImage(img, cx - m / 2, cy - m / 2, m * vb[2] / 16, m * vb[3] / 16); g.restore();
      g.lineWidth = 6; g.strokeStyle = "#111113"; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
      t.needsUpdate = true; };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(src);
  }
  g.fillStyle = "#e9e9ec"; g.beginPath(); g.roundRect(150, 680, 60, 8, 4); g.fill();
  return t;
}

export async function mountVisit(host, pop) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 200);
  const { key } = await studio(renderer, scene, [5, 16, 11]);
  const el = THREE.MathUtils.degToRad(17), target = new THREE.Vector3(0, 2.0, 0);
  cam.position.set(0, target.y + Math.sin(el) * 40, Math.cos(el) * 40); cam.lookAt(target);

  // ---- 1 doctors
  const g1 = new THREE.Group(); scene.add(g1);
  const dA = buildYii("blue", "circle", { doctor: true }); dressDoctorHead(dA, "mask"); g1.add(dA.root);   // doctors: head accessories only (Will, 2026-11-17)
  const dB = buildYii("blue", "circle", { doctor: true }); dressDoctorHead(dB, "mirror"); g1.add(dB.root);

  // ---- 2 papers
  const g2 = new THREE.Group(); scene.add(g2);
  const y2 = buildYii("yellow", "square"); g2.add(y2.root);
  const PAPER_COL = [["#5b7cf2", "#93a9f7"], ["#2f9a6b", "#6fbf98"], ["#f19cb9", "#f7c6d7"], ["#e2544b", "#ee8e87"]];   // system palette: blue, green, pink, coral
  const CEL = LOOK === "cell", TOON = (() => { const d = new Uint8Array([212, 212, 212, 255, 242, 242, 242, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
  const paperEdge = new THREE.MeshBasicMaterial({ color: "#26262a", toneMapped: false });
  // Cel (Will, 2026-11-17): flat toon colour, ink line round each sheet and ink on its thin edges
  const pms = PAPER_COL.map(([bg, ink]) => { if (!CEL) return new THREE.MeshStandardMaterial({ map: paperTex(bg, ink), roughness: .85 });
    const t = paperTex(bg, ink, "#26262a"), top = new THREE.MeshToonMaterial({ map: t, emissiveMap: t, emissive: new THREE.Color(.52, .52, .52), toneMapped: false, gradientMap: TOON });
    return [paperEdge, paperEdge, top, top, paperEdge, paperEdge]; });
  const PAPER = new THREE.BoxGeometry(.9, .025, 1.14);
  // the fan sits well in front of the ball (body radius 1), tipped back to face the camera, so no sheet can cross the Yii
  const fan = new THREE.Group(); fan.position.set(0, .95, BODY_R + .75); fan.rotation.x = -el; g2.add(fan);
  const papers = PAPER_COL.map((_, i) => { const piv = new THREE.Group(); piv.position.z = i * .03; fan.add(piv);
    const m = new THREE.Mesh(PAPER, pms[i]); m.castShadow = true; m.receiveShadow = true; m.rotation.x = Math.PI / 2; m.position.y = .62; piv.add(m); return piv; });

  // ---- 3 phone
  const g3 = new THREE.Group(); scene.add(g3);
  const y3 = buildYii("pink", "circle"); g3.add(y3.root);
  const phone = new THREE.Group(); g3.add(phone);
  const body = new THREE.Mesh(new THREE.BoxGeometry(.86, 1.66, .08), new THREE.MeshPhysicalMaterial({ color: "#1b1b1f", roughness: .35, clearcoat: .6 }));
  body.castShadow = true; phone.add(body);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(.78, 1.56), new THREE.MeshBasicMaterial({ map: screenTex(), toneMapped: false })); scr.position.z = .041; phone.add(scr);

  // no contact blobs here: the doctors tilt and hop, which tipped the blob discs into the floor and left dark slivers; the cast shadow grounds them
  [dA, dB, y2, y3].forEach((d) => { if (d.blob) d.blob.visible = false; });

  // layout: one column of world space per scene, centred on its text column below
  let W = 18, H = 6.6, col = 6;
  function size() {
    const cw = host.clientWidth, w = renderer.domElement.clientWidth || cw + 320, h = host.clientHeight, a = cw / h; renderer.setSize(w, h, false);
    H = Math.max(5.6, 5.5 * 3 / a); col = H * a / 3; W = H * w / h;   // columns follow the text column; the canvas bleeds 160px each side
    cam.left = -W / 2; cam.right = W / 2; cam.top = H * .5; cam.bottom = -H * .5; cam.updateProjectionMatrix();
    g1.position.x = -col; g3.position.x = col;
    Object.assign(key.shadow.camera, { left: -W / 2 - 3, right: W / 2 + 3 }); key.shadow.camera.updateProjectionMatrix();
  }
  size(); new ResizeObserver(size).observe(host);

  const v = new THREE.Vector3();
  function project(obj, y) { obj.getWorldPosition(v); v.y += y; v.project(cam); return [(v.x + 1) / 2 * renderer.domElement.clientWidth - 160, (1 - v.y) / 2 * host.clientHeight]; }

  function roll(p, dx) { p.body.rotation.z -= dx / BODY_R; }   // glass ball turns as it travels

  function animate(t) {
    // 1: the two doctors just stand there and look over (Will, 2026-11-17: no chest bump). 8 s loop: each glances across
    //    at the other, then back out at us, a beat apart, with a slow idle sway.
    { const T = 8, u = (t % T) / T;
      [[dA, -1, 0], [dB, 1, .12]].forEach(([d, s, off]) => {
        const v = (u + off) % 1, across = sm(.1, .2, v) - sm(.48, .58, v), nod = Math.sin(Math.PI * Math.min(1, Math.max(0, (v - .28) / .14))) * across;
        d.root.position.set(s * 1.5, 0, 0); d.root.rotation.set(0, -s * .35, 0); d.root.scale.setScalar(1);
        d.head.position.y = 2.86 + .02 * Math.sin(t * 1.3 + s);
        d.head.rotation.y = -s * (.15 + .75 * across);   // looks over at the other doctor, then back out
        d.head.rotation.x = .08 * nod; d.head.rotation.z = s * .05 * across;
        d.blob.position.y = .005; d.blob.scale.setScalar(1);
      });
    }
    // 2: 5 s loop. Faces us the whole time; the sheets rise as one stack, fan open, hold, and close again
    { const T = 5, u = (t % T) / T, open = sm(.1, .32, u) - sm(.78, .94, u), rise = sm(.02, .2, u) - sm(.86, 1, u);
      y2.root.position.set(0, 0, 0); y2.root.rotation.set(0, 0, 0); roll(y2, 0);
      y2.head.position.y = 2.86 + .03 * Math.sin(t * 1.6) + .05 * open;
      y2.head.rotation.set(-.06 * open, 0, .07 * open * Math.sin(t * .9));   // eyes on the camera, a small proud tilt while the fan is open
      fan.position.y = .7 + .35 * rise + .02 * Math.sin(t * 2.1);
      papers.forEach((pv, i) => { const a = (i - 1.5) / 1.5; pv.rotation.z = -a * .42 * open; pv.position.x = a * .38 * open; pv.position.y = -Math.abs(a) * .06 * open; });
    }
    // 3: phone to the viewer, 4.2 s loop
    { const T = 4.2, u = (t % T) / T;
      const up = sm(.08, .3, u) - sm(.78, .95, u), look = sm(.82, .9, u) - sm(.95, 1, u);
      y3.root.position.set(0, 0, 0); y3.root.rotation.y = .5 - .5 * up; y3.root.rotation.x = -.06 * up;
      y3.head.position.y = 2.86 + .06 * up; y3.head.rotation.x = .25 * (1 - up) + .25 * look; y3.head.rotation.y = -.25 * (1 - up);
      const wig = Math.sin(t * 6) * .04 * up;
      phone.position.set(lerp(.95, .95, up), lerp(1.25, 1.85, up), lerp(.95, 2.0, up));
      phone.rotation.set(lerp(-1.05, -.12, up) + wig, lerp(.65, -.12, up), wig * .6 - .08 * up);
      phone.scale.setScalar(lerp(.85, 1.12, up));
    }
  }

  let vis = false, t0 = performance.now(), last = 0;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis) requestAnimationFrame(loop); }, { threshold: .02 }).observe(host);
  function draw(now) { animate((now - t0) / 1000); renderer.render(scene, cam); }
  function loop(now) { if (!vis) return; if (!window.__vpause) draw(still ? t0 + 1400 : now); if (!still) requestAnimationFrame(loop); }
  draw(t0 + 1400);
  return { seek: (s) => { window.__vpause = true; animate(s); renderer.render(scene, cam); }, play: () => { window.__vpause = false; } };
}
