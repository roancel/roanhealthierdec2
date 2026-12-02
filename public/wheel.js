// Wheel nav: the menu button opens a big dial whose centre sits off the right edge. Items ride its left arc, each a label
// plus a round Yii thumbnail; a ruler of ticks runs outside them. Scroll, drag or arrow keys turn it, it settles on the
// nearest item, and the one at nine o'clock is in focus. Click one: its ring pulses, the dial spins out, and we go there.
const ITEMS = [
  ["Home", "#top", "yellow", "hexagon"], ["How it works", "#how", "green", "star"], ["Research", "#research", "coral", "square"],
  ["Alice's story", "#alice", "coral", "circle"], ["For clinicians", "#clinicians", "blue", "circle"], ["Privacy", "#privacy", "pink", "triangle"],
  ["Your case", "#case", "yellow", "star"],
];
const COL = { yellow: ["#f6ea9c", "#d9b93c"], green: ["#9fb58f", "#4e6b45"], blue: ["#9fb0f0", "#3f5cc0"], coral: ["#f3a597", "#c8574a"], pink: ["#f6b3cf", "#cf6d98"] };
const HEAD = {   // the head shapes, as small soft grey glyphs
  hexagon: '<path d="M12 3.5 19.4 7.8v8.4L12 20.5 4.6 16.2V7.8Z"/>',
  star: '<path d="M12 3.2l2.3 4.6 5 .4-3.7 3.4 1.1 5-4.7-2.6-4.7 2.6 1.1-5L4.7 8.2l5-.4Z"/>',
  square: '<rect x="5" y="5" width="14" height="14" rx="3.2"/>',
  circle: '<circle cx="12" cy="12" r="7.6"/>',
  triangle: '<path d="M12 4.2 20 18.6H4Z"/>',
};
const COPIES = 5, N = ITEMS.length * COPIES, STEP = 360 / N;   // the list repeats round the whole dial, so it turns forever

export function mountWheel(btn) {
  const el = document.createElement("div"); el.className = "wheel"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Menu");
  el.innerHTML = `<div class="wv"></div><button class="wx" aria-label="Close menu"><span></span><span></span></button><div class="dial"><div class="ticks"></div><div class="items"></div><i class="mark"></i></div>`;
  document.body.appendChild(el);
  const dial = el.querySelector(".dial"), ticks = el.querySelector(".ticks"), list = el.querySelector(".items");
  // ruler: a tick every 3 degrees, a long one with a number every 5th
  let th = "";
  for (let k = 0; k < 180; k++) { const a = k * 2, long = k % 5 === 0;
    th += `<i class="${long ? "l" : ""}" style="--a:${a}deg"></i>`;
    if (long) th += `<b style="--a:${a + 1.1}deg">${String((k / 5) % 36 + 1).padStart(2, "0")}</b>`; }
  ticks.innerHTML = th;
  const nodes = [];
  for (let s = 0; s < N; s++) {
    const [label, href, col, head] = ITEMS[s % ITEMS.length], [c1, c2] = COL[col];
    const a = document.createElement("a"); a.href = href; a.className = "wi"; a.tabIndex = -1;
    a.innerHTML = `<span class="wl">${label}</span><span class="wt" style="--c1:${c1};--c2:${c2}"><svg viewBox="0 0 24 24" aria-hidden="true">${HEAD[head]}<circle class="e" cx="9.6" cy="12.4" r="1.15"/><circle class="e" cx="14.4" cy="12.4" r="1.15"/></svg></span>`;
    list.appendChild(a); nodes.push(a);
  }
  let rot = 0, rotT = 0, vel = 0, open = false, raf = 0, R = 600, hovered = -1, dragging = null, openK = 0, openT = 0;
  const focusIdx = () => ((Math.round(rotT / STEP) % N) + N) % N;
  function layout() {
    R = Math.min(innerHeight * .78, 760, innerWidth * 1.1);
    const cx = innerWidth * (innerWidth < 700 ? .64 : .7) + R, cy = innerHeight / 2;
    dial.style.setProperty("--R", R + "px"); dial.style.left = cx + "px"; dial.style.top = cy + "px";
  }
  function frame() {
    raf = 0;
    if (!dragging) { const snap = Math.round(rotT / STEP) * STEP; if (Math.abs(vel) < .02) rotT += (snap - rotT) * .18; rotT += vel; vel *= .86; }
    rot += (rotT - rot) * .22;
    openK += (openT - openK) * (openT ? .14 : .2);
    const spin = (1 - openK) * (openT ? 38 : -26);   // spins in from below, out the other way
    ticks.style.transform = `rotate(${rot * .6 + spin}deg)`;
    el.style.setProperty("--k", openK.toFixed(3));
    nodes.forEach((n, i) => {
      let d = rot - i * STEP + spin; d = ((d + 180) % 360 + 360) % 360 - 180;   // degrees from nine o'clock
      const ad = Math.abs(d), vis = Math.max(0, 1 - ad / 58), near = Math.max(0, 1 - ad / (STEP * 1.1));
      const stagger = Math.min(1, Math.max(0, openK * 1.6 - ad / 140));
      const sc = .82 + .3 * near + (i === hovered ? .08 : 0);
      n.style.transform = `rotate(${d}deg) translateX(calc(var(--R) * -1)) scale(${sc.toFixed(3)})`;
      n.style.opacity = (vis * vis * stagger * (.45 + .55 * near) + (i === hovered ? .25 * vis : 0)).toFixed(3);
      n.style.visibility = vis > 0 ? "visible" : "hidden";
      n.classList.toggle("on", near > .5);
      n.tabIndex = open && near > .5 ? 0 : -1;
    });
    const busy = Math.abs(rotT - rot) > .01 || Math.abs(vel) > .01 || Math.abs(openT - openK) > .002 || dragging;
    if (!open && openK < .01) { el.classList.remove("show"); return; }
    if (busy || open) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  function show() {
    if (open) return; open = true; openT = 1; layout(); el.classList.add("show"); btn.setAttribute("aria-expanded", "true");
    document.documentElement.style.overflow = "hidden"; kick();
    setTimeout(() => nodes[focusIdx()].focus({ preventScroll: true }), 350);
  }
  function hide(go) {
    if (!open) return; open = false; openT = 0; btn.setAttribute("aria-expanded", "false"); document.documentElement.style.overflow = ""; kick();
    if (go) setTimeout(() => { const t = document.querySelector(go); t && t.scrollIntoView({ behavior: "smooth" }); }, 260);
    btn.focus({ preventScroll: true });
  }
  btn.addEventListener("click", () => (open ? hide() : show()));
  el.querySelector(".wx").addEventListener("click", () => hide());
  el.querySelector(".wv").addEventListener("click", () => hide());
  addEventListener("keydown", (e) => {
    if (!open) return;
    if (e.key === "Escape") hide();
    if (e.key === "ArrowDown" || e.key === "ArrowRight") { rotT += STEP; e.preventDefault(); kick(); setTimeout(() => nodes[focusIdx()].focus({ preventScroll: true }), 120); }
    if (e.key === "ArrowUp" || e.key === "ArrowLeft") { rotT -= STEP; e.preventDefault(); kick(); setTimeout(() => nodes[focusIdx()].focus({ preventScroll: true }), 120); }
  });
  el.addEventListener("wheel", (e) => { e.preventDefault(); vel += e.deltaY * .012; vel = Math.max(-7, Math.min(7, vel)); kick(); }, { passive: false });
  el.addEventListener("pointerdown", (e) => { if (e.target.closest(".wx")) return; dragging = { y: e.clientY, r: rotT, t: performance.now(), moved: 0 }; });
  addEventListener("pointermove", (e) => { if (!dragging) return; const dy = e.clientY - dragging.y; dragging.moved = Math.max(dragging.moved, Math.abs(dy));
    const nr = dragging.r - dy / R * 57.3; vel = (nr - rotT) * .5; rotT = nr; kick(); });
  addEventListener("pointerup", () => { if (dragging) { dragging.wasDrag = dragging.moved > 6; el._drag = dragging.wasDrag; dragging = null; kick(); } });
  nodes.forEach((n, i) => {
    n.addEventListener("pointerenter", () => { hovered = i; kick(); });
    n.addEventListener("pointerleave", () => { if (hovered === i) hovered = -1; kick(); });
    n.addEventListener("click", (e) => {
      e.preventDefault(); if (el._drag) { el._drag = false; return; }
      // bring it round to the focus point, pulse its ring, then go
      const cur = Math.round(rotT / STEP); let k = i - (((cur % N) + N) % N); if (k > N / 2) k -= N; if (k < -N / 2) k += N;
      rotT += k * STEP; kick(); n.classList.remove("pulse"); void n.offsetWidth; n.classList.add("pulse");
      setTimeout(() => hide(n.getAttribute("href")), 420);
    });
  });
  addEventListener("resize", () => { if (open) layout(); });
  layout();
  return { show, hide };
}
