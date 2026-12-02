// Viewport preview (Will, 2026-11-18): a Framer-style bar to see the page at an exact size.
// Opens over the page; the page itself loads inside a frame at the chosen width and height and is scaled to fit.
const PRESETS = [
  ["Desktop", 1440, 900], ["Desktop S", 1200, 934], ["Laptop", 1280, 800], ["Wide", 1920, 1080],
  ["Tablet", 834, 1194], ["Tablet L", 1194, 834], ["Phone", 390, 844], ["Phone S", 375, 667],
];
const css = `
.vp-ov{position:fixed;inset:0;z-index:10000;background:#111;display:flex;flex-direction:column;font:500 13px/1 ui-sans-serif,system-ui,-apple-system,"Helvetica Neue",sans-serif;color:#f2f2f2}
.vp-bar{flex:none;height:56px;display:flex;align-items:center;justify-content:center;gap:8px;padding:0 12px;border-bottom:1px solid #262626;position:relative}
.vp-bar .vp-l,.vp-bar .vp-r{position:absolute;top:0;bottom:0;display:flex;align-items:center;gap:8px}
.vp-bar .vp-l{left:12px}.vp-bar .vp-r{right:12px}
.vp-f{display:flex;align-items:center;gap:10px;height:34px;padding:0 10px 0 12px;border-radius:9px;background:#1f1f1f;color:#f2f2f2}
.vp-f select{all:unset;cursor:pointer;padding-right:4px}
.vp-f input{all:unset;width:52px;font-variant-numeric:tabular-nums}
.vp-f i{font-style:normal;color:#8a8a8a;font-size:12px}
.vp-f:focus-within{box-shadow:0 0 0 1px #3F7BF6}
.vp-b{all:unset;cursor:pointer;height:34px;min-width:34px;padding:0 12px;box-sizing:border-box;border-radius:9px;background:#1f1f1f;display:inline-flex;align-items:center;justify-content:center;gap:6px;color:#f2f2f2}
.vp-b:hover{background:#2a2a2a}.vp-b:focus-visible{box-shadow:0 0 0 1px #3F7BF6}
.vp-b.blue{background:#3F7BF6}.vp-b.blue:hover{background:#2f6ae6}
.vp-z{color:#8a8a8a;font-variant-numeric:tabular-nums;min-width:44px;text-align:right}
.vp-stage{flex:1;position:relative;overflow:hidden}
.vp-box{position:absolute;left:50%;top:24px;transform-origin:50% 0;background:#fff;box-shadow:0 0 0 1px #2a2a2a}
.vp-box iframe{display:block;border:0;width:100%;height:100%;background:#fff}
.vp-h{position:absolute;background:transparent;z-index:2}
.vp-h::after{content:"";position:absolute;background:#555;border-radius:3px;transition:background .15s}
.vp-h:hover::after,.vp-h.on::after{background:#3F7BF6}
.vp-h.r{top:0;bottom:0;right:-22px;width:22px;cursor:ew-resize}.vp-h.r::after{left:8px;top:50%;width:5px;height:56px;margin-top:-28px}
.vp-h.l{top:0;bottom:0;left:-22px;width:22px;cursor:ew-resize}.vp-h.l::after{right:8px;top:50%;width:5px;height:56px;margin-top:-28px}
.vp-h.b{left:0;right:0;bottom:-22px;height:22px;cursor:ns-resize}.vp-h.b::after{top:8px;left:50%;height:5px;width:56px;margin-left:-28px}
.vp-cover{position:absolute;inset:0;z-index:1;display:none}.vp-drag .vp-cover{display:block}
@media (max-width:760px){.vp-bar .vp-l .vp-b span,.vp-z{display:none}}
`;
const icon = {
  rot: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 0 1 14-5.3L20 9"/><path d="M20 4v5h-5"/><path d="M20 12a8 8 0 0 1-14 5.3L4 15"/><path d="M4 20v-5h5"/></svg>',
  x: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  fit: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
};
const load = () => { try { return JSON.parse(localStorage.getItem("vpSize") || "null"); } catch (e) { return null; } };
const save = (v) => { try { localStorage.setItem("vpSize", JSON.stringify(v)); } catch (e) {} };

export function mountViewport(onClose) {
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  const prev = load() || { w: 1440, h: 900, fit: true };
  let W = prev.w, H = prev.h, fit = prev.fit !== false;
  const ov = document.createElement("div"); ov.className = "vp-ov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Viewport preview");
  ov.innerHTML = `<div class="vp-bar">
      <div class="vp-l"><button class="vp-b" data-a="close" aria-label="Close viewport preview">${icon.x}<span>Close</span></button></div>
      <label class="vp-f"><select aria-label="Device preset"><option value="">Custom</option>${PRESETS.map(([n, w, h], i) => `<option value="${i}">${n} · ${w}×${h}</option>`).join("")}</select></label>
      <label class="vp-f"><input inputmode="numeric" aria-label="Width" data-k="w"><i>W</i></label>
      <label class="vp-f"><input inputmode="numeric" aria-label="Height" data-k="h"><i>H</i></label>
      <button class="vp-b" data-a="rot" aria-label="Swap width and height">${icon.rot}</button>
      <div class="vp-r"><span class="vp-z"></span><button class="vp-b" data-a="fit" aria-label="Fit to window or show at 100%">${icon.fit}<span class="vp-fl"></span></button><button class="vp-b blue" data-a="reload">Reload</button></div>
    </div>
    <div class="vp-stage"><div class="vp-box"><div class="vp-cover"></div><iframe name="vp-frame" title="Page at the chosen size"></iframe><div class="vp-h l"></div><div class="vp-h r"></div><div class="vp-h b"></div></div></div>`;
  document.body.appendChild(ov);
  const box = ov.querySelector(".vp-box"), stage = ov.querySelector(".vp-stage"), fr = ov.querySelector("iframe"), sel = ov.querySelector("select"),
    iw = ov.querySelector('[data-k="w"]'), ih = ov.querySelector('[data-k="h"]'), zl = ov.querySelector(".vp-z"), fl = ov.querySelector(".vp-fl");
  fr.src = location.pathname + location.search;   // the same page, no hash, so it opens normally inside
  let scale = 1;
  const layout = () => {
    const sw = stage.clientWidth - 96, sh = stage.clientHeight - 60;
    scale = fit ? Math.min(1, sw / W, sh / H) : 1;
    box.style.width = W + "px"; box.style.height = H + "px";
    box.style.transform = `translateX(-50%) scale(${scale})`;
    stage.style.overflow = fit ? "hidden" : "auto";
    zl.textContent = Math.round(scale * 100) + "%"; fl.textContent = fit ? "Fit" : "100%";
    if (document.activeElement !== iw) iw.value = W; if (document.activeElement !== ih) ih.value = H;
    const i = PRESETS.findIndex(([, w, h]) => w === W && h === H); sel.value = i < 0 ? "" : String(i);
    save({ w: W, h: H, fit });
  };
  const set = (w, h) => { W = Math.max(240, Math.min(3840, Math.round(w))); H = Math.max(240, Math.min(2400, Math.round(h))); layout(); };
  sel.addEventListener("change", () => { const p = PRESETS[+sel.value]; if (p) set(p[1], p[2]); });
  for (const inp of [iw, ih]) {
    const commit = () => { const v = parseInt(inp.value, 10); if (v > 0) inp.dataset.k === "w" ? set(v, H) : set(W, v); else layout(); };
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { commit(); inp.blur(); }
      if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); const d = (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : 1); inp.dataset.k === "w" ? set(W + d, H) : set(W, H + d); inp.value = inp.dataset.k === "w" ? W : H; }
    });
    inp.addEventListener("blur", commit);
  }
  ov.addEventListener("click", (e) => {
    const a = e.target.closest("[data-a]"); if (!a) return;
    if (a.dataset.a === "close") close();
    if (a.dataset.a === "rot") set(H, W);
    if (a.dataset.a === "fit") { fit = !fit; layout(); }
    if (a.dataset.a === "reload") fr.src = fr.src;
  });
  // drag the side handles to resize; the left and right ones grow both sides, like Framer
  for (const hd of ov.querySelectorAll(".vp-h")) hd.addEventListener("pointerdown", (e) => {
    e.preventDefault(); hd.setPointerCapture(e.pointerId); hd.classList.add("on"); ov.classList.add("vp-drag");
    const x0 = e.clientX, y0 = e.clientY, w0 = W, h0 = H, k = hd.classList.contains("b") ? "b" : hd.classList.contains("l") ? "l" : "r";
    const mv = (ev) => { const dx = (ev.clientX - x0) / scale, dy = (ev.clientY - y0) / scale;
      if (k === "b") set(W, h0 + dy); else set(w0 + (k === "r" ? 2 * dx : -2 * dx), H); };
    const up = () => { hd.classList.remove("on"); ov.classList.remove("vp-drag"); hd.removeEventListener("pointermove", mv); hd.removeEventListener("pointerup", up); };
    hd.addEventListener("pointermove", mv); hd.addEventListener("pointerup", up);
  });
  const onKey = (e) => { if (e.key === "Escape" && document.activeElement && !document.activeElement.closest(".vp-f")) close(); };
  addEventListener("resize", layout); addEventListener("keydown", onKey);
  function close() { removeEventListener("resize", layout); removeEventListener("keydown", onKey); ov.remove(); st.remove(); onClose && onClose(); }
  layout();
  return { close, set };
}
