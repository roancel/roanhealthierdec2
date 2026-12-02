// Edit mode (?edit) — Will, 2026-11-17: quick tweaks without screenshots.
// Click any text to retype it. Hold Option (Alt) and click anything to select it, then nudge size, spacing, width and colour.
// "Send to Claude" saves the list of changes to the page's database ("edits"), where Claude reads it and bakes it into the source.
const css = `
.ed-on [data-ed-text]{outline:1px dashed rgb(91 124 242 / 0);outline-offset:3px;transition:outline-color .15s;cursor:text}
.ed-on [data-ed-text]:hover{outline-color:rgb(91 124 242 / .7)}
.ed-on [data-ed-text]:focus{outline:2px solid #5b7cf2;outline-offset:3px}
.ed-on .ed-picked{outline:2px solid #e2544b!important;outline-offset:4px}
.ed-panel{position:fixed;left:max(16px,env(safe-area-inset-left,0px));bottom:max(16px,env(safe-area-inset-bottom,0px));z-index:9999;width:300px;max-height:min(70vh,640px);display:flex;flex-direction:column;
  background:#111;color:#f4f4f2;border-radius:18px;box-shadow:0 18px 50px rgb(0 0 0 / .28);font:500 12px/1.4 ui-sans-serif,system-ui,-apple-system,sans-serif;overflow:hidden}
.ed-panel header{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 14px;border-bottom:1px solid #2a2a2a}
.ed-panel header b{font-size:13px;letter-spacing:-.01em}
.ed-panel .ed-body{overflow:auto;padding:10px 14px 4px}
.ed-panel p{margin:0 0 10px;color:#a9a9a6}
.ed-panel kbd{font:inherit;background:#2a2a2a;border-radius:5px;padding:1px 5px;color:#fff}
.ed-panel .ed-sel{margin:0 0 8px;padding:8px 10px;border-radius:10px;background:#1d1d1d;color:#fff;word-break:break-word}
.ed-panel .ed-sel small{display:block;color:#8a8a87;font-size:11px}
.ed-panel label{display:grid;grid-template-columns:78px 1fr 48px;align-items:center;gap:8px;margin:6px 0}
.ed-panel input[type=range]{width:100%;accent-color:#5b7cf2}
.ed-panel input[type=color]{width:100%;height:24px;border:0;background:none;padding:0}
.ed-panel output{text-align:right;color:#cfcfcc;font-variant-numeric:tabular-nums}
.ed-panel ol{margin:6px 0 10px;padding-left:18px;color:#cfcfcc}
.ed-panel li{margin:3px 0}
.ed-panel li em{color:#8a8a87;font-style:normal}
.ed-panel footer{display:flex;gap:6px;padding:10px 14px 12px;border-top:1px solid #2a2a2a}
.ed-panel button{font:600 12px/1 inherit;font-family:inherit;border:0;border-radius:999px;padding:9px 12px;cursor:pointer;background:#2a2a2a;color:#fff}
.ed-panel button.pri{background:#f4f4f2;color:#111;flex:1}
.ed-panel button:disabled{opacity:.4;cursor:default}
.ed-panel .ed-min{background:none;padding:4px 6px;color:#a9a9a6}
.ed-panel.ed-small .ed-body,.ed-panel.ed-small footer{display:none}
.ed-status{color:#9fd8b9!important}
`;
const TEXT_SEL = "h1 .ln, h1, h2, h3, h4, p, li, dt, dd, figcaption, blockquote, .btn, .eyebrow, .badge, .verified span, .asplit-img span, a.nav-l, label";
const PROPS = [
  ["font-size", "Size", 8, 140, 1, "px"],
  ["letter-spacing", "Tracking", -0.1, 0.1, 0.005, "em"],
  ["line-height", "Leading", 0.8, 2, 0.02, ""],
  ["margin-top", "Space above", -80, 240, 2, "px"],
  ["margin-bottom", "Space below", -80, 240, 2, "px"],
  ["max-width", "Max width", 120, 1600, 10, "px"],
];

export function mountEditor() {
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  document.documentElement.classList.add("ed-on");
  const changes = [];   // {kind:"text"|"style", where, el, prop?, before, after}
  const key = (c) => c.kind + "|" + c.where + "|" + (c.prop || "");

  // a readable address for an element: nearest section id/aria-label + tag path + a text snippet
  const where = (el) => {
    const sec = el.closest("section, header, footer, nav");
    const secName = sec ? (sec.id ? "#" + sec.id : sec.getAttribute("aria-label") || sec.tagName.toLowerCase()) : "page";
    const path = []; let n = el;
    while (n && n !== sec && n !== document.body && path.length < 5) {
      const tag = n.tagName.toLowerCase(), cls = [...n.classList].filter((c) => !c.startsWith("ed-")).slice(0, 2).join(".");
      const sib = n.parentElement ? [...n.parentElement.children].filter((x) => x.tagName === n.tagName) : [];
      path.unshift(tag + (cls ? "." + cls : "") + (sib.length > 1 ? `:nth-of-type(${sib.indexOf(n) + 1})` : "")); n = n.parentElement;
    }
    return secName + " › " + path.join(" > ");
  };
  const snip = (el) => (el.textContent || el.getAttribute("alt") || "").trim().replace(/\s+/g, " ").slice(0, 60);
  const record = (c) => { const k = key(c), i = changes.findIndex((x) => key(x) === k);
    if (i >= 0) { c.before = changes[i].before; changes.splice(i, 1); }
    if (String(c.before) !== String(c.after)) changes.push(c); render(); };

  // ---- text: every text element becomes editable in place
  document.querySelectorAll(TEXT_SEL).forEach((el) => {
    if (el.closest(".ed-panel") || el.querySelector(TEXT_SEL) || !el.textContent.trim()) return;   // leaves only
    el.setAttribute("data-ed-text", ""); el.contentEditable = "plaintext-only";
    if (el.contentEditable !== "plaintext-only") el.contentEditable = "true";
    el.spellcheck = false;
    let before = null;
    el.addEventListener("focus", () => { before = el.textContent; });
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); el.blur(); } if (e.key === "Escape") { el.textContent = before; el.blur(); } });
    el.addEventListener("blur", () => { if (before !== null && el.textContent !== before) record({ kind: "text", where: where(el), el, snippet: before.trim().slice(0, 60), before, after: el.textContent }); });
  });
  // links and buttons shouldn't navigate while editing
  document.addEventListener("click", (e) => { const a = e.target.closest("a, button"); if (a && !a.closest(".ed-panel") && a.matches("[data-ed-text], [data-ed-text] *, a, button")) { if (!a.classList.contains("look")) e.preventDefault(); } }, true);

  // ---- styles: Option/Alt-click picks an element
  let picked = null;
  document.addEventListener("click", (e) => {
    if (!e.altKey || e.target.closest(".ed-panel")) return;
    e.preventDefault(); e.stopPropagation();
    if (picked) picked.classList.remove("ed-picked");
    const t0 = e.target.nodeType === 1 ? e.target : e.target.parentElement; picked = t0.closest("h1,h2,h3,h4,p,li,dt,dd,blockquote,figcaption,.btn,img,figure,article,.badge,.verified") || t0; picked.classList.add("ed-picked"); picked.blur?.(); render();
  }, true);

  // ---- panel
  const panel = document.createElement("aside"); panel.className = "ed-panel"; panel.setAttribute("aria-label", "Edit mode");
  document.body.appendChild(panel);
  let status = "", db = null;
  (async () => { try { db = window.claude && (await window.claude.use("db")); } catch (e) { db = null; } render(); })();

  function sliders() {
    if (!picked) return `<p>Hold <kbd>⌥ Option</kbd> and click anything to tweak its size, spacing, width or colour.</p>`;
    const cs = getComputedStyle(picked), fs = parseFloat(cs.fontSize) || 16;
    const val = (p) => { const v = cs.getPropertyValue(p);
      if (p === "letter-spacing") return v === "normal" ? 0 : +(parseFloat(v) / fs).toFixed(3);
      if (p === "line-height") return v === "normal" ? 1.2 : +(parseFloat(v) / fs).toFixed(2);
      if (p === "max-width") return v === "none" ? Math.round(picked.getBoundingClientRect().width) : parseFloat(v);
      return parseFloat(v) || 0; };
    const rgb = cs.color.match(/\d+/g) || [0, 0, 0], hex = "#" + rgb.slice(0, 3).map((x) => (+x).toString(16).padStart(2, "0")).join("");
    return `<div class="ed-sel">${snip(picked) || picked.tagName.toLowerCase()}<small>${where(picked)}</small></div>` +
      PROPS.map(([p, lab, mn, mx, stp, u]) => `<label>${lab}<input type="range" data-p="${p}" data-u="${u}" min="${mn}" max="${mx}" step="${stp}" value="${val(p)}"><output>${val(p)}${u}</output></label>`).join("") +
      `<label>Colour<input type="color" data-p="color" data-u="" value="${hex}"><output>${hex}</output></label>`;
  }
  function list() {
    if (!changes.length) return `<p>No changes yet. Click any text to retype it.</p>`;
    return `<ol>${changes.map((c) => c.kind === "text" ? `<li>“${esc(c.snippet)}” → “${esc(c.after.trim().slice(0, 60))}”</li>` : `<li>${esc(c.prop)}: ${esc(c.before)} → ${esc(c.after)} <em>${esc(c.snippet || "")}</em></li>`).join("")}</ol>`;
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  function render() {
    const small = panel.classList.contains("ed-small");
    panel.innerHTML = `<header><b>Edit mode · ${changes.length} change${changes.length === 1 ? "" : "s"}</b><button class="ed-min" data-a="min">${small ? "Open" : "Hide"}</button></header>
      <div class="ed-body">${sliders()}${list()}${status ? `<p class="ed-status">${esc(status)}</p>` : ""}</div>
      <footer><button class="pri" data-a="send" ${changes.length ? "" : "disabled"}>${db ? "Send to Claude" : "Copy for Claude"}</button><button data-a="copy" ${changes.length ? "" : "disabled"}>Copy</button><button data-a="undo" ${changes.length ? "" : "disabled"}>Undo all</button></footer>`;
    panel.querySelectorAll("input[data-p]").forEach((inp) => {
      const p = inp.dataset.p, u = inp.dataset.u, before = picked.style.getPropertyValue(p) || getComputedStyle(picked).getPropertyValue(p);
      inp.addEventListener("input", () => { picked.style.setProperty(p, inp.value + u, "important"); inp.nextElementSibling.textContent = inp.value + u; });
      inp.addEventListener("change", () => record({ kind: "style", where: where(picked), el: picked, snippet: snip(picked), prop: p, before, after: inp.value + u }));
    });
  }
  function payload() { return changes.map(({ kind, where, snippet, prop, before, after }) => ({ kind, where, snippet: snippet || "", prop: prop || "", before: String(before), after: String(after) })); }
  function asText() { return "Landing page edits:\n" + payload().map((c, i) => `${i + 1}. [${c.where}] ` + (c.kind === "text" ? `text "${c.before.trim()}" → "${c.after.trim()}"` : `${c.prop}: ${c.before} → ${c.after}  ("${c.snippet}")`)).join("\n"); }
  async function copy() { try { await navigator.clipboard.writeText(asText()); status = "Copied. Paste it in the thread for Claude."; } catch (e) { status = "Couldn't copy here. Select the list above and copy it."; } render(); }
  panel.addEventListener("click", async (e) => {
    const a = e.target.closest("button")?.dataset.a; if (!a) return;
    if (a === "min") { panel.classList.toggle("ed-small"); render(); }
    if (a === "copy") copy();
    if (a === "undo") { for (const c of changes.slice().reverse()) { if (c.kind === "text") c.el.textContent = c.before; else c.el.style.removeProperty(c.prop); } changes.length = 0; status = ""; render(); }
    if (a === "send") {
      if (!db) return copy();
      const btn = e.target.closest("button"); btn.disabled = true; btn.textContent = "Sending…";
      try { await db.collection("edits").add({ at: new Date().toISOString(), page: location.search, items: payload(), status: "new" });
        status = "Sent. Tell Claude “apply my edits” in the thread."; }
      catch (err) { status = "Couldn't save (" + (err && err.code || "error") + "). Use Copy instead."; }
      render();
    }
  });
  render();
}
