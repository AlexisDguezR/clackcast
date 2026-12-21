// Clackcast settings window: the user's overlays (one OBS link each), a live
// preview to click on, and the panels that edit what the overlay shows.
// Every change goes to the preview at once and is saved shortly after; the
// app then pushes it to the overlay in OBS.

(() => {
  const { t, applyDom, setLang, layoutInfo, onChange } = window.ClackI18n;
  applyDom();
  const $ = (id) => document.getElementById(id);
  const PAD = 8; // keep in sync with overlay.js
  // Xbox bumper outlines (% of the item box), same as overlay.css .shape-xbox-bumper-l/-r
  // (printed by tools/controllers.py).
  const XBOX_BUMPER_L = [[100, 24.7], [99.9, 23.5], [99.7, 21.9], [99.5, 19.9], [99.3, 17.8], [98.9, 15.8], [98.4, 14], [97.9, 12.4], [97.3, 10.9], [96.5, 9.4], [95.7, 8], [94.8, 6.7], [93.8, 5.5], [92.7, 4.5], [91.4, 3.6], [90.1, 2.8], [88.6, 2], [87.2, 1.4], [85.7, 0.9], [84.1, 0.5], [82.5, 0.3], [80.8, 0.1], [79.1, 0], [77.3, 0], [75.6, 0.2], [73.8, 0.4], [72, 0.8], [70.3, 1.3], [68.4, 1.9], [66.6, 2.6], [64.7, 3.2], [62.8, 4], [60.9, 4.8], [58.9, 5.7], [56.9, 6.6], [55, 7.6], [53.1, 8.6], [51.2, 9.7], [49.4, 10.8], [47.6, 11.9], [45.8, 13.1], [44, 14.3], [42.2, 15.5], [40.5, 16.8], [38.8, 18.2], [37.1, 19.6], [35.4, 21], [33.8, 22.5], [32.2, 24], [30.6, 25.5], [29.1, 27.2], [27.5, 28.8], [26.1, 30.5], [24.6, 32.2], [23.3, 34], [21.9, 35.7], [20.6, 37.4], [19.4, 39.2], [18.2, 41], [17, 42.8], [15.9, 44.7], [14.8, 46.7], [13.8, 48.6], [12.8, 50.7], [11.8, 52.7], [10.9, 54.8], [10.1, 57], [9.3, 59.2], [8.5, 61.5], [7.8, 63.8], [7.1, 66.1], [6.5, 68.5], [5.8, 70.8], [5.2, 73.2], [4.6, 75.6], [3.9, 78.1], [3.4, 80.5], [2.8, 83], [2.3, 85.4], [1.8, 88], [1.4, 90.8], [0.9, 93.6], [0.6, 96.2], [0.2, 98.4], [0, 100], [4.2, 85], [4.8, 83.5], [5.7, 81.4], [6.7, 78.9], [7.8, 76.2], [9, 73.4], [10.1, 71], [11.3, 68.7], [12.5, 66.6], [13.7, 64.4], [15, 62.4], [16.3, 60.3], [17.7, 58.3], [19.2, 56.3], [20.8, 54.4], [22.4, 52.5], [24.1, 50.7], [25.8, 49], [27.7, 47.3], [29.6, 45.7], [31.6, 44.1], [33.7, 42.6], [35.8, 41.2], [38, 39.9], [40.3, 38.7], [42.7, 37.5], [45.1, 36.5], [47.6, 35.6], [50.1, 34.7], [52.7, 34], [55.2, 33.2], [57.8, 32.5], [60.4, 31.9], [63, 31.4], [65.6, 30.9], [68.2, 30.5], [70.8, 30.1], [73.5, 29.9], [76.2, 29.8], [78.9, 29.8], [81.5, 29.8], [84, 29.6], [86.3, 29.4], [88.6, 28.9], [91, 28.2], [93.3, 27.4], [95.5, 26.7], [97.2, 26], [98.6, 25.6]];
  const XBOX_BUMPER_R = [[0, 24.7], [0.1, 23.5], [0.3, 21.9], [0.5, 19.9], [0.7, 17.8], [1.1, 15.8], [1.6, 14], [2.1, 12.4], [2.7, 10.9], [3.5, 9.4], [4.3, 8], [5.2, 6.7], [6.2, 5.5], [7.3, 4.5], [8.6, 3.6], [9.9, 2.8], [11.4, 2], [12.8, 1.4], [14.3, 0.9], [15.9, 0.5], [17.5, 0.3], [19.2, 0.1], [20.9, 0], [22.7, 0], [24.4, 0.2], [26.2, 0.4], [28, 0.8], [29.7, 1.3], [31.6, 1.9], [33.4, 2.6], [35.3, 3.2], [37.2, 4], [39.1, 4.8], [41.1, 5.7], [43.1, 6.6], [45, 7.6], [46.9, 8.6], [48.8, 9.7], [50.6, 10.8], [52.4, 11.9], [54.2, 13.1], [56, 14.3], [57.8, 15.5], [59.5, 16.8], [61.2, 18.2], [62.9, 19.6], [64.6, 21], [66.2, 22.5], [67.8, 24], [69.4, 25.5], [70.9, 27.2], [72.5, 28.8], [73.9, 30.5], [75.4, 32.2], [76.7, 34], [78.1, 35.7], [79.4, 37.4], [80.6, 39.2], [81.8, 41], [83, 42.8], [84.1, 44.7], [85.2, 46.7], [86.2, 48.6], [87.2, 50.7], [88.2, 52.7], [89.1, 54.8], [89.9, 57], [90.7, 59.2], [91.5, 61.5], [92.2, 63.8], [92.9, 66.1], [93.5, 68.5], [94.2, 70.8], [94.8, 73.2], [95.4, 75.6], [96.1, 78.1], [96.6, 80.5], [97.2, 83], [97.7, 85.4], [98.2, 88], [98.6, 90.8], [99.1, 93.6], [99.4, 96.2], [99.8, 98.4], [100, 100], [95.8, 85], [95.2, 83.5], [94.3, 81.4], [93.3, 78.9], [92.2, 76.2], [91, 73.4], [89.9, 71], [88.7, 68.7], [87.5, 66.6], [86.3, 64.4], [85, 62.4], [83.7, 60.3], [82.3, 58.3], [80.8, 56.3], [79.2, 54.4], [77.6, 52.5], [75.9, 50.7], [74.2, 49], [72.3, 47.3], [70.4, 45.7], [68.4, 44.1], [66.3, 42.6], [64.2, 41.2], [62, 39.9], [59.7, 38.7], [57.3, 37.5], [54.9, 36.5], [52.4, 35.6], [49.9, 34.7], [47.3, 34], [44.8, 33.2], [42.2, 32.5], [39.6, 31.9], [37, 31.4], [34.4, 30.9], [31.8, 30.5], [29.2, 30.1], [26.5, 29.9], [23.8, 29.8], [21.1, 29.8], [18.5, 29.8], [16, 29.6], [13.7, 29.4], [11.4, 28.9], [9, 28.2], [6.7, 27.4], [4.5, 26.7], [2.8, 26], [1.4, 25.6]];
  const DEFAULTS = { accent: "#b04cff", cap: "#14121c", capAlpha: 0.78, text: "#f6f3ff", bg: "#000000", body: "#141418" };

  function updateLangPill() {
    const cur = window.ClackI18n.lang;
    for (const s of document.querySelectorAll("#lang-toggle [data-lang]")) {
      s.classList.toggle("on", s.dataset.lang === cur);
    }
  }
  updateLangPill();
  $("lang-toggle")?.addEventListener("click", () => {
    setLang(window.ClackI18n.lang === "es" ? "en" : "es");
  });

  const devices = new Map();
  let overlays = [];
  let current = null;        // the overlay being edited (its config object)
  let layouts = [];          // [{id, name, description}]
  const layoutCache = new Map();
  let layout = null;         // current overlay's layout
  let selected = -1;         // picked item index (when exactly one is picked)
  let selection = [];        // every picked item (drag-to-select, shift-click)
  let capture = null;        // {resolve} while waiting for a key press

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "dataset") Object.assign(node.dataset, v);
      else if (k.startsWith("aria") || k === "role" || k === "for") node.setAttribute(k.replace(/^aria/, "aria-").toLowerCase(), v);
      else node[k] = v;
    }
    for (const c of children) if (c != null) node.append(c);
    return node;
  }

  async function getJSON(url, opts) {
    const res = await fetch(url, opts);
    if (!res.ok) throw new Error(await res.text());
    return res.status === 204 ? null : res.json();
  }

  async function getLayout(id) {
    if (!layoutCache.has(id)) layoutCache.set(id, await getJSON(`/api/layouts/${encodeURIComponent(id)}`));
    return layoutCache.get(id);
  }

  // ---------- overlay config helpers ----------

  function edits() {
    current.edits ??= {};
    return (current.edits[current.layout] ??= {});
  }
  // The edits of one item, created when missing (for changing in place).
  function edit(i) {
    const all = edits();
    return (all[i] ??= {});
  }
  function editOf(i) {
    return current.edits?.[current.layout]?.[i] || {};
  }
  function setEdit(i, patch, opts) {
    const all = edits();
    const next = { ...(all[i] || {}), ...patch };
    for (const k of Object.keys(next)) if (next[k] == null || (k === "hidden" && next[k] === false)) delete next[k];
    if (Object.keys(next).length) all[i] = next;
    else delete all[i];
    changed(opts);
  }
  function style() {
    return (current.style ??= {});
  }

  // Keys the user added to this layout (they come after the layout's own items).
  function added(create) {
    if (!create) return current.added?.[current.layout] || [];
    current.added ??= {};
    return (current.added[current.layout] ??= []);
  }
  function allItems() {
    return [...(layout?.items || []), ...added()];
  }
  function isAdded(i) {
    return i >= (layout?.items?.length || 0);
  }
  // Where it is now: dragged position if moved.
  function placed(i) {
    const it = allItems()[i] || {};
    const ed = editOf(i);
    return { ...it, ...(typeof ed.x === "number" ? { x: ed.x } : {}), ...(typeof ed.y === "number" ? { y: ed.y } : {}) };
  }

  // The round Xbox D-pad around this arm (size in layout units), or null.
  function dpadDisc(item) {
    if (!/^xbox-dpad-/.test(item?.shape || "")) return null;
    const arms = {};
    allItems().forEach((it, i) => {
      const m = /^xbox-dpad-(up|down|left|right)$/.exec(it.shape || "");
      if (m) arms[m[1]] = { ...placed(i), w: editOf(i).w ?? it.w ?? 1, h: editOf(i).h ?? it.h ?? 1 };
    });
    const { up, down, left, right } = arms;
    if (!up || !down || !left || !right) return null;
    const cx = up.x + up.w / 2, cy = left.y + left.h / 2;
    const reach = Math.max(cy - up.y, down.y + down.h - cy, cx - left.x, right.x + right.w - cx);
    return { d: Math.round(reach * 2.07 * 100) / 100, cx, cy };
  }

  // Short label for a new key: "A", "Space", "LMB", "LB", "↑"...
  function shortLabel(bind) {
    const [kind, a, b] = bind.split(/[:<>]/);
    const arrows = { ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", up: "↑", down: "↓", left: "←", right: "→" };
    if (kind === "key") {
      if (arrows[a]) return arrows[a];
      const named = { Space: "Space", Enter: "Enter", Escape: "Esc", Backspace: "⌫", Tab: "Tab", CapsLock: "Caps", ShiftLeft: "Shift", ShiftRight: "Shift", ControlLeft: "Ctrl", ControlRight: "Ctrl", AltLeft: "Alt", AltRight: "Alt", MetaLeft: "Win", MetaRight: "Win", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/", Backslash: "\\", BracketLeft: "[", BracketRight: "]", Minus: "-", Equal: "=", Backquote: "`" };
      return named[a] || a.replace(/^Key|^Digit/, "").replace(/^Numpad/, "Num");
    }
    if (kind === "mouse") return { left: "LMB", right: "RMB", middle: "MMB", back: "M4", forward: "M5", wheelup: "W↑", wheeldown: "W↓" }[a] || a;
    if (kind === "pad") return { south: "A", east: "B", west: "X", north: "Y", leftshoulder: "LB", rightshoulder: "RB", leftstick: "LS", rightstick: "RS", back: "Back", start: "Start", guide: "Home", dpup: "↑", dpdown: "↓", dpleft: "←", dpright: "→" }[a] || a;
    if (kind === "axis") return { lefttrigger: "LT", righttrigger: "RT" }[a] || a;
    if (kind === "jbtn") return "B" + a;
    if (kind === "jhat") return arrows[b] || b;
    return a || bind;
  }

  async function addKey(pos) {
    const bind = await captureBind();
    if (!bind) return;
    let x = pos?.x, y = pos?.y;
    if (typeof x !== "number" || typeof y !== "number") {
      // Next free spot on the top row.
      x = 0;
      y = 0;
      allItems().forEach((_, i) => {
        const it = placed(i);
        if (it.type === "kps" || it.type === "total" || editOf(i).hidden) return;
        if ((it.y || 0) < 1) x = Math.max(x, (it.x || 0) + (it.w || 1));
      });
    }
    added(true).push({ label: shortLabel(bind), bind, x, y });
    changed();
    select(allItems().length - 1);
  }

  function duplicateKey(i, { silent = false } = {}) {
    const base = allItems()[i];
    if (!base) return;
    const ed = editOf(i);
    const copy = { ...base };
    if (typeof ed.label === "string") copy.label = ed.label;
    if (ed.bind != null) copy.bind = ed.bind;
    if (typeof ed.color === "string") copy.color = ed.color;
    if (typeof ed.face === "string") copy.face = ed.face;
    if (typeof ed.fontScale === "number") copy.fontScale = ed.fontScale;
    if (typeof ed.shape === "string") copy.shape = ed.shape;
    if (typeof ed.trail === "boolean") copy.trail = ed.trail;
    if (typeof ed.trailDir === "string") copy.trailDir = ed.trailDir;
    if (typeof ed.trailShape === "string") copy.trailShape = ed.trailShape;
    if (typeof ed.w === "number") copy.w = ed.w;
    if (typeof ed.h === "number") copy.h = ed.h;
    copy.x = Math.round(((typeof ed.x === "number" ? ed.x : (base.x || 0)) + 0.25) * 50) / 50;
    copy.y = Math.round(((typeof ed.y === "number" ? ed.y : (base.y || 0)) + 0.25) * 50) / 50;
    added(true).push(copy);
    if (!silent) {
      changed();
      select(allItems().length - 1);
    }
  }

  function removeKey(i) {
    const list = added(true);
    const n = i - (layout?.items?.length || 0);
    if (n < 0 || n >= list.length) return;
    // Close the gap: later keys on the same row slide left, unless dragged.
    const gone = placed(i);
    list.forEach((k, m) => {
      const ed = editOf(i - n + m);
      if (m > n && typeof ed.x !== "number" && (k.y || 0) === (gone.y || 0) && k.x > gone.x) k.x -= gone.w || 1;
    });
    list.splice(n, 1);
    // Edits are kept by position in the list: move the later ones up.
    const all = edits();
    const keys = Object.keys(all).map(Number).filter((k) => k >= i).sort((a, b) => a - b);
    for (const k of keys) {
      if (k > i) all[k - 1] = all[k];
      delete all[k];
    }
    if (!list.length) delete current.added[current.layout];
    selected = -1;
    selection = [];
    resetHistory();
    changed();
    select(-1);
  }

  // Preview right away, save a moment later (typing in a field sends one save).
  let saveTimer = null;
  let undoStack = [], redoStack = [], lastSnapshot = "", lastSnapAt = 0;
  const snapOf = (o) => JSON.stringify({
    layout: o.layout, brand: o.brand, counts: o.counts,
    style: o.style, edits: o.edits, added: o.added,
  });
  function resetHistory() {
    undoStack = [];
    redoStack = [];
    lastSnapshot = current ? snapOf(current) : "";
    lastSnapAt = 0;
  }
  async function applySnapshot(snapStr) {
    const data = JSON.parse(snapStr);
    const layoutChanged = data.layout !== current.layout;
    for (const k of ["layout", "brand", "counts", "style", "edits", "added"]) {
      if (data[k] === undefined) delete current[k];
      else current[k] = data[k];
    }
    if (layoutChanged) layout = await getLayout(current.layout);
    selected = -1;
    selection = [];
    resetHistory();
    lastSnapshot = snapStr;
    changed({ redraw: true, record: false });
    updateEditorBar();
  }
  async function undo() {
    if (!undoStack.length || !current) return;
    const prev = undoStack.pop();
    redoStack.push(lastSnapshot);
    await applySnapshot(prev);
    showNotice(t("notice.undone"));
  }
  async function redo() {
    if (!redoStack.length || !current) return;
    const next = redoStack.pop();
    undoStack.push(lastSnapshot);
    await applySnapshot(next);
    showNotice(t("notice.redone"));
  }

  function changed({ redraw = true, record = true } = {}) {
    if (record && current) {
      const next = snapOf(current);
      if (next !== lastSnapshot) {
        const now = performance.now();
        if (!redraw && now - lastSnapAt < 400 && undoStack.length) {
          // Coalesce rapid slider/text edits into one undo step.
        } else {
          undoStack.push(lastSnapshot);
          if (undoStack.length > 50) undoStack.shift();
        }
        redoStack = [];
        lastSnapshot = next;
        lastSnapAt = now;
      }
    }
    $("preview").contentWindow?.postMessage({ clackcast: "config", config: current }, location.origin);
    clearTimeout(saveTimer);
    const snapshot = JSON.parse(JSON.stringify(current));
    saveTimer = setTimeout(() => {
      getJSON(`/api/overlays/${snapshot.id}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(snapshot),
      }).catch((e) => console.error("save failed", e));
    }, 250);
    if (redraw) renderPanels();
  }

  // ---------- tabs ----------

  function renderTabs() {
    const tabs = $("tabs");
    tabs.innerHTML = "";
    for (const o of overlays) {
      const tab = el("button", { type: "button", className: "tab", textContent: o.name });
      if (o.id === current?.id) {
        tab.classList.add("active");
        tab.setAttribute("aria-current", "true");
      }
      tab.addEventListener("click", () => openOverlay(o.id));
      tabs.append(tab);
    }
    const add = el("button", { type: "button", className: "tab add", textContent: t("tabs.new") });
    add.addEventListener("click", () => openPicker({ create: true }));
    tabs.append(add);
  }

  async function loadOverlays(selectId) {
    overlays = await getJSON("/api/overlays");
    const want = selectId || current?.id || localStorage.getItem("clackcast.overlay");
    const pick = overlays.find((o) => o.id === want) || overlays[0];
    await openOverlay(pick.id);
  }

  async function openOverlay(id) {
    const o = overlays.find((x) => x.id === id);
    if (!o) return;
    current = o;
    localStorage.setItem("clackcast.overlay", id);
    layout = await getLayout(current.layout);
    selected = -1;
    selection = [];
    resetHistory();
    const url = `${location.origin}/overlay?o=${id}`;
    $("ov-url").value = url;
    $("ov-name").value = current.name;
    $("ov-delete").hidden = overlays.length <= 1;
    resetDelete();
    $("preview").src = `/overlay?o=${encodeURIComponent(id)}&edit=1&nobadge`;
    renderTabs();
    renderPanels();
  }

  let creatingOverlay = false;

  async function addOverlay(layoutId) {
    const o = await getJSON("/api/overlays", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ layout: layoutId || current?.layout || "osu" }),
    });
    overlays.push(o);
    await openOverlay(o.id);
    $("ov-name").focus();
    $("ov-name").select();
  }

  $("ov-name").addEventListener("input", () => {
    current.name = $("ov-name").value;
    for (const tEl of $("tabs").querySelectorAll(".tab.active")) tEl.textContent = current.name || t("ov.untitled");
    changed({ redraw: false });
  });

  // Delete asks for a second click instead of a popup.
  let deleteArmed = null;
  function resetDelete() {
    clearTimeout(deleteArmed);
    deleteArmed = null;
    $("ov-delete").textContent = t("ov.delete");
    $("ov-delete").classList.remove("danger");
  }
  $("ov-delete").addEventListener("click", async () => {
    if (!deleteArmed) {
      $("ov-delete").textContent = t("ov.deleteConfirm");
      $("ov-delete").classList.add("danger");
      deleteArmed = setTimeout(resetDelete, 3000);
      return;
    }
    resetDelete();
    const id = current.id;
    await getJSON(`/api/overlays/${id}`, { method: "DELETE" });
    overlays = overlays.filter((o) => o.id !== id);
    await openOverlay(overlays[0].id);
  });

  $("ov-copy").addEventListener("click", async () => {
    const btn = $("ov-copy");
    try {
      await navigator.clipboard.writeText($("ov-url").value);
    } catch {
      $("ov-url").select();
      document.execCommand("copy");
    }
    btn.textContent = t("ov.copied");
    btn.classList.add("done");
    setTimeout(() => {
      btn.textContent = t("ov.copy");
      btn.classList.remove("done");
    }, 1400);
  });
  $("ov-url").addEventListener("focus", () => $("ov-url").select());

  // ---------- preview <-> page ----------

  const TB_ICONS = {
    left: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2.5 2v12"/><rect x="5" y="4" width="8" height="3" rx="1" fill="currentColor" stroke="none"/><rect x="5" y="9" width="5" height="3" rx="1" fill="currentColor" stroke="none"/></svg>',
    centerH: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 2v12"/><rect x="3.5" y="4" width="9" height="3" rx="1" fill="currentColor" stroke="none"/><rect x="5" y="9" width="6" height="3" rx="1" fill="currentColor" stroke="none"/></svg>',
    right: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M13.5 2v12"/><rect x="3" y="4" width="8" height="3" rx="1" fill="currentColor" stroke="none"/><rect x="6" y="9" width="5" height="3" rx="1" fill="currentColor" stroke="none"/></svg>',
    top: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 2.5h12"/><rect x="4" y="5" width="3" height="8" rx="1" fill="currentColor" stroke="none"/><rect x="9" y="5" width="3" height="5" rx="1" fill="currentColor" stroke="none"/></svg>',
    centerV: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 8h12"/><rect x="4" y="3.5" width="3" height="9" rx="1" fill="currentColor" stroke="none"/><rect x="9" y="5" width="3" height="6" rx="1" fill="currentColor" stroke="none"/></svg>',
    bottom: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 13.5h12"/><rect x="4" y="3" width="3" height="8" rx="1" fill="currentColor" stroke="none"/><rect x="9" y="6" width="3" height="5" rx="1" fill="currentColor" stroke="none"/></svg>',
    spreadH: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 2v12M14 2v12"/><rect x="5" y="4" width="2.2" height="8" rx="0.8" fill="currentColor" stroke="none"/><rect x="8.8" y="4" width="2.2" height="8" rx="0.8" fill="currentColor" stroke="none"/></svg>',
    spreadV: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 2h12M2 14h12"/><rect x="4" y="5" width="8" height="2.2" rx="0.8" fill="currentColor" stroke="none"/><rect x="4" y="8.8" width="8" height="2.2" rx="0.8" fill="currentColor" stroke="none"/></svg>',
    boardX: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="2" y="3" width="12" height="10" rx="2"/><path d="M8 5v6"/></svg>',
  };

  function initEditorBar() {
    const bar = $("editor-bar");
    if (!bar) return;
    bar.innerHTML = "";
    const tools = [
      ["left", t("tb.left"), 2],
      ["centerH", t("tb.centerH"), 2],
      ["right", t("tb.right"), 2],
      null,
      ["top", t("tb.top"), 2],
      ["centerV", t("tb.centerV"), 2],
      ["bottom", t("tb.bottom"), 2],
      null,
      ["spreadH", t("tb.spreadH"), 3],
      ["spreadV", t("tb.spreadV"), 3],
      null,
      ["boardX", t("tb.boardX"), 1],
    ];
    for (const tool of tools) {
      if (!tool) { bar.append(el("span", { className: "tb-sep" })); continue; }
      const [mode, title, min] = tool;
      const b = el("button", { type: "button", className: "tb-btn", title, "aria-label": title });
      b.innerHTML = TB_ICONS[mode];
      b.dataset.min = String(min);
      b.dataset.mode = mode;
      b.addEventListener("click", () => {
        const all = allItems();
        const picked = selection.filter((i) => all[i]);
        if (picked.length >= min) alignKeys(picked, mode);
      });
      bar.append(b);
    }
    bar.append(el("span", { className: "tb-sep" }));

    const tbColor = el("input", { type: "color", id: "tb-color", className: "tb-color", title: t("item.keyColor") });
    tbColor.addEventListener("input", () => {
      const all = allItems();
      const picked = selection.filter((i) => all[i]);
      if (!picked.length) return;
      for (const i of picked) edit(i).color = tbColor.value;
      changed({ redraw: false });
      renderItemPanel();
    });

    const tbSize = el("select", { id: "tb-size", className: "tb-sel", title: t("item.size") },
      el("option", { value: "", textContent: t("item.size") }),
      el("option", { value: "0.75", textContent: "S" }),
      el("option", { value: "1", textContent: "M" }),
      el("option", { value: "1.35", textContent: "L" }),
      el("option", { value: "1.75", textContent: "XL" }));
    tbSize.addEventListener("change", () => {
      const mult = parseFloat(tbSize.value);
      if (!mult) return;
      const all = allItems();
      const picked = selection.filter((i) => all[i]);
      if (!picked.length) return;
      const round20 = (n) => Math.round(n * 20) / 20;
      const round50 = (n) => Math.round(n * 50) / 50;
      if (picked.length === 1) {
        const i = picked[0], base = all[i] || {};
        setEdit(i, mult === 1 ? { w: null, h: null } : { w: round20((base.w || 1) * mult), h: round20((base.h || 1) * mult) });
      } else {
        const placedNow = picked.map((i) => {
          const base = all[i] || {}, ed = editOf(i);
          const cw = typeof ed.w === "number" ? ed.w : (base.w || 1);
          const ch = typeof ed.h === "number" ? ed.h : (base.h || 1);
          const cx = typeof ed.x === "number" ? ed.x : (base.x || 0);
          const cy = typeof ed.y === "number" ? ed.y : (base.y || 0);
          const nw = mult === 1 ? (base.w || 1) : round20((base.w || 1) * mult);
          const nh = mult === 1 ? (base.h || 1) : round20((base.h || 1) * mult);
          return { i, base, cx, cy, cw, ch, nw, nh };
        });
        const gx0 = Math.min(...placedNow.map((p) => p.cx));
        const gy0 = Math.min(...placedNow.map((p) => p.cy));
        const avgKx = placedNow.reduce((s, p) => s + p.nw / p.cw, 0) / placedNow.length;
        const avgKy = placedNow.reduce((s, p) => s + p.nh / p.ch, 0) / placedNow.length;
        for (const p of placedNow) {
          const ed = edit(p.i);
          if (mult === 1) { delete ed.w; delete ed.h; }
          else { ed.w = p.nw; ed.h = p.nh; }
          const nx = round50(gx0 + (p.cx - gx0) * avgKx);
          const ny = round50(gy0 + (p.cy - gy0) * avgKy);
          if (Math.abs(nx - (p.base.x || 0)) < 0.01) delete ed.x; else ed.x = nx;
          if (Math.abs(ny - (p.base.y || 0)) < 0.01) delete ed.y; else ed.y = ny;
          if (!Object.keys(ed).length) delete edits()[p.i];
        }
        changed();
      }
    });

    const tbShape = el("select", { id: "tb-shape", className: "tb-sel", title: t("item.shape") },
      el("option", { value: "", textContent: t("item.shapeDefault") }),
      el("option", { value: "square", textContent: t("item.shapeSquare") }),
      el("option", { value: "round", textContent: t("item.shapeRound") }));
    tbShape.addEventListener("change", () => {
      const all = allItems();
      const picked = selection.filter((i) => all[i]);
      if (!picked.length) return;
      for (const i of picked) {
        const ed = edit(i);
        if (!tbShape.value) delete ed.shape;
        else ed.shape = tbShape.value;
        if (!Object.keys(ed).length) delete edits()[i];
      }
      changed();
    });

    const tbFont = el("select", { id: "tb-font-size", className: "tb-sel", title: t("look.fontSize") },
      ...[0.75, 1, 1.25, 1.5, 1.75, 2].map((s) => el("option", { value: String(s), textContent: `${Math.round(s * 100)}%` })));
    tbFont.addEventListener("change", () => {
      const v = parseFloat(tbFont.value) || 1;
      const all = allItems();
      const picked = selection.filter((i) => all[i]);
      if (!picked.length) return;
      for (const i of picked) {
        const ed = edit(i);
        if (Math.abs(v - 1) < 0.01) delete ed.fontScale;
        else ed.fontScale = v;
        if (!Object.keys(ed).length) delete edits()[i];
      }
      changed();
    });

    const tbTrail = el("button", { type: "button", id: "tb-trail", className: "tb-btn tb-pill", textContent: t("ctx.trail"), title: t("item.showTrail") });
    tbTrail.addEventListener("click", () => {
      const all = allItems();
      const picked = selection.filter((i) => all[i]);
      if (!picked.length) return;
      const allOn = picked.every((i) => (typeof editOf(i).trail === "boolean" ? editOf(i).trail : all[i]?.trail !== false));
      for (const i of picked) {
        const ed = edit(i);
        if (allOn) ed.trail = false;
        else delete ed.trail;
        if (!Object.keys(ed).length) delete edits()[i];
      }
      changed();
    });

    let tbPop = null;
    const closeTbPop = () => {
      if (!tbPop) return;
      tbPop.remove();
      tbPop = null;
      document.removeEventListener("pointerdown", onPopDoc, true);
      document.removeEventListener("keydown", onPopKey, true);
    };
    const onPopDoc = (ev) => {
      if (tbPop && !tbPop.contains(ev.target) && !ev.target.closest("#tb-look, #tb-trails-menu")) closeTbPop();
    };
    const onPopKey = (ev) => { if (ev.key === "Escape") closeTbPop(); };
    const openTbPop = (anchorBtn, buildFn) => {
      const wasSame = tbPop && tbPop._anchor === anchorBtn;
      closeTbPop();
      if (wasSame) return;
      tbPop = el("div", { className: "tb-pop rows" });
      tbPop._anchor = anchorBtn;
      buildFn(tbPop);
      document.body.append(tbPop);
      const r = anchorBtn.getBoundingClientRect();
      tbPop.style.top = Math.min(r.bottom + 6, innerHeight - 180) + "px";
      tbPop.style.left = Math.min(r.left, Math.max(8, innerWidth - 400)) + "px";
      document.addEventListener("pointerdown", onPopDoc, true);
      document.addEventListener("keydown", onPopKey, true);
    };

    const tbLookBtn = el("button", { type: "button", id: "tb-look", className: "tb-btn tb-pill", textContent: t("tb.look") });
    tbLookBtn.addEventListener("click", () => openTbPop(tbLookBtn, (box) => {
      const st = style(), theme = layout?.theme || {};
      if (layout?.art) box.append(colorRow(t("look.controllerColor"), "body", theme.body || DEFAULTS.body));
      box.append(colorRow(t("look.pressedColor"), "accent", theme.accent || DEFAULTS.accent));
      if (!layout?.art) {
        box.append(colorRow(t("look.keyColor"), "cap", DEFAULTS.cap));
        const angleSel = el("select", {},
          el("option", { value: "flat", textContent: t("look.keyAngleStraight") }),
          el("option", { value: "keycap", textContent: t("look.keyStyleKeycap") }),
          el("option", { value: "iso-l", textContent: t("look.keyStyleIsoL") }),
          el("option", { value: "iso-r", textContent: t("look.keyStyleIsoR") }));
        const curAngle = st.keyAngle || (["keycap", "iso-l", "iso-r"].includes(st.keyStyle) ? st.keyStyle : "flat");
        angleSel.value = ["keycap", "iso-l", "iso-r"].includes(curAngle) ? curAngle : "flat";
        angleSel.addEventListener("change", () => {
          st.keyAngle = angleSel.value === "flat" ? undefined : angleSel.value;
          if (["keycap", "iso-l", "iso-r"].includes(st.keyStyle)) delete st.keyStyle;
          changed();
        });
        box.append(el("label", { className: "row" }, el("span", { textContent: t("look.keyAngle") }), angleSel));

        const styleSel = el("select", {},
          el("option", { value: "flat", textContent: t("look.keyStyleFlat") }),
          el("option", { value: "pudding", textContent: t("look.keyStylePudding") }),
          el("option", { value: "glass", textContent: t("look.keyStyleGlass") }),
          el("option", { value: "neon", textContent: t("look.keyStyleNeon") }),
          el("option", { value: "pixel", textContent: t("look.keyStylePixel") }));
        styleSel.value = ["pudding", "glass", "neon", "pixel"].includes(st.keyStyle) ? st.keyStyle : "flat";
        styleSel.addEventListener("change", () => {
          st.keyStyle = styleSel.value === "flat" ? undefined : styleSel.value;
          changed();
        });
        box.append(el("label", { className: "row" }, el("span", { textContent: t("look.keyStyle") }), styleSel));
        box.append(toggle(t("look.moldedLegend"), !!st.moldedLegend, (on) => {
          st.moldedLegend = on || undefined;
          changed();
        }));
        box.append(toggle(t("look.tapRipple"), !!st.tapRipple, (on) => {
          st.tapRipple = on || undefined;
          changed();
        }));
      }
      box.append(colorRow(t("look.textColor"), "text", DEFAULTS.text));
      box.append(fontSizeRow(st.fontScale ?? 1, (v) => {
        st.fontScale = Math.abs(v - 1) < 0.01 ? undefined : v;
        changed();
      }));
    }));

    const tbTrailsMenu = el("button", { type: "button", id: "tb-trails-menu", className: "tb-btn tb-pill", textContent: t("tb.trailsMenu") });
    tbTrailsMenu.addEventListener("click", () => openTbPop(tbTrailsMenu, (box) => {
      const st = style();
      const on = typeof st.trails === "boolean" ? st.trails : !!layout?.trails;
      box.append(toggle(t("trails.toggle"), on, (v) => {
        st.trails = v;
        changed();
        closeTbPop();
      }));
      if (on) {
        const slider = (name, key, min, max, step, fallback) => {
          const input = el("input", { type: "range", min, max, step, value: st[key] ?? fallback });
          input.addEventListener("input", () => { st[key] = parseFloat(input.value); changed(); });
          return el("label", { className: "row sub" }, el("span", { textContent: name }), input);
        };
        box.append(
          slider(t("trails.length"), "trailLength", 1, 10, 0.5, layout?.trailLength ?? 4),
          slider(t("trails.speed"), "trailSpeed", 1, 15, 0.5, 5),
        );
        const tDir = el("select", {},
          el("option", { value: "up", textContent: t("trails.dirUp") }),
          el("option", { value: "down", textContent: t("trails.dirDown") }),
          el("option", { value: "left", textContent: t("trails.dirLeft") }),
          el("option", { value: "right", textContent: t("trails.dirRight") }));
        tDir.value = st.trailDir || layout?.trailDir || "up";
        tDir.addEventListener("change", () => { st.trailDir = tDir.value; changed(); });
        box.append(el("label", { className: "row sub" }, el("span", { textContent: t("trails.dir") }), tDir));
      }
    }));

    bar.append(tbColor, tbSize, tbShape, tbFont, tbTrail, el("span", { className: "tb-sep" }), tbLookBtn, tbTrailsMenu);

    const testBtn = el("button", { type: "button", className: "tb-btn tb-test", textContent: t("item.testPress"), title: t("item.testPress") });
    testBtn.dataset.min = "1";
    let testingIndices = [];
    const sendTest = (down) => {
      testBtn.classList.toggle("on", down);
      if (!testingIndices.length) return;
      $("preview").contentWindow?.postMessage({ clackcast: "testPress", indices: testingIndices, down }, location.origin);
    };
    testBtn.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0 || testBtn.disabled) return;
      ev.preventDefault();
      const all = allItems();
      testingIndices = selection.filter((i) => all[i]);
      if (!testingIndices.length) return;
      testBtn.setPointerCapture?.(ev.pointerId);
      sendTest(true);
    });
    const stopTest = () => {
      if (!testingIndices.length) return;
      sendTest(false);
      testingIndices = [];
    };
    testBtn.addEventListener("pointerup", stopTest);
    testBtn.addEventListener("pointercancel", stopTest);
    bar.append(testBtn);

    const addBtn = el("button", { type: "button", className: "tb-btn tb-add", textContent: t("tb.addKey"), title: t("tb.addKeyTitle") });
    addBtn.addEventListener("click", () => addKey().catch(console.error));
    bar.append(addBtn);
    updateEditorBar();
  }

  function updateEditorBar() {
    const bar = $("editor-bar");
    if (!bar) return;
    const all = current ? allItems() : [];
    const picked = current ? selection.filter((i) => all[i]) : [];
    const count = picked.length;
    for (const b of bar.querySelectorAll(".tb-btn[data-min]")) {
      const min = Number(b.dataset.min);
      const needsArt = b.dataset.mode === "boardX" && !layout?.art && !current?.style?.art;
      b.disabled = count < min || needsArt;
    }
    const tbColor = $("tb-color"), tbSize = $("tb-size"), tbShape = $("tb-shape"), tbFont = $("tb-font-size"), tbTrail = $("tb-trail");
    if (tbColor) {
      tbColor.disabled = !count;
      const c = picked.map((i) => editOf(i).color || (typeof all[i]?.color === "string" ? all[i].color : "")).find(Boolean);
      tbColor.value = /^#[0-9a-f]{6}$/i.test(c || "") ? c : ((current && style().accent) || layout?.theme?.accent || DEFAULTS.accent);
    }
    if (tbSize) {
      tbSize.disabled = !count;
      const round20 = (n) => Math.round(n * 20) / 20;
      const match = [0.75, 1, 1.35, 1.75].find((m) => count && picked.every((i) => {
        const b = all[i] || {}, ed = editOf(i);
        const cw = typeof ed.w === "number" ? ed.w : (b.w || 1);
        const ch = typeof ed.h === "number" ? ed.h : (b.h || 1);
        return Math.abs(cw - round20((b.w || 1) * m)) < 0.03 && Math.abs(ch - round20((b.h || 1) * m)) < 0.03;
      }));
      tbSize.value = match ? String(match) : "";
    }
    if (tbShape) {
      tbShape.hidden = !!(layout?.art || (current && style().art));
      tbShape.disabled = !count;
      const shapes = new Set(picked.map((i) => editOf(i).shape || ""));
      tbShape.value = count && shapes.size === 1 ? [...shapes][0] : "";
    }
    if (tbFont) {
      tbFont.disabled = !count;
      const fs = picked.length ? (editOf(picked[0]).fontScale ?? 1) : 1;
      const opt = [0.75, 1, 1.25, 1.5, 1.75, 2].find((v) => Math.abs(v - fs) < 0.03);
      tbFont.value = opt ? String(opt) : "1";
    }
    if (tbTrail) {
      const trailsOn = current && (!layout?.art || typeof layout?.trails === "boolean") && !style().art &&
        (typeof style().trails === "boolean" ? style().trails : !!layout?.trails);
      tbTrail.hidden = !trailsOn;
      tbTrail.disabled = !count;
      const allOn = count && picked.every((i) => (typeof editOf(i).trail === "boolean" ? editOf(i).trail : all[i]?.trail !== false));
      tbTrail.classList.toggle("on", !!allOn);
    }
    const tbTrailsMenu = $("tb-trails-menu");
    if (tbTrailsMenu) {
      const canTrails = current && (!layout?.art || typeof layout?.trails === "boolean") && !style().art;
      tbTrailsMenu.hidden = !canTrails;
    }
  }
  initEditorBar();

  addEventListener("message", (ev) => {
    if (ev.origin !== location.origin) return;
    const d = ev.data;
    if (d?.clackcast === "pick") {
      if (d.add && d.index >= 0) {
        const has = selection.includes(d.index);
        select(has ? selection.filter((i) => i !== d.index) : [...selection, d.index]);
      } else select(d.index);
    } else if (d?.clackcast === "pickMany") {
      const ids = (d.indices || []).filter(Number.isInteger);
      select(d.add ? [...new Set([...selection, ...ids])] : ids);
    } else if (d?.clackcast === "move") {
      for (const m of d.moves || [d]) {
        const ed = edit(m.index);
        ed.x = m.x;
        ed.y = m.y;
      }
      changed({ redraw: false });
      // Dragging a key that wasn't picked picks it; dragging a group keeps the group.
      if (!selection.includes(d.index)) select(d.index);
      else renderItemPanel();
    } else if (d?.clackcast === "resize") {
      if (Array.isArray(d.resizes)) {
        for (const r of d.resizes) Object.assign(edit(r.index), { x: r.x, y: r.y, w: r.w, h: r.h });
        changed();
      } else {
        setEdit(d.index, { ...(typeof d.x === "number" ? { x: d.x } : {}), ...(typeof d.y === "number" ? { y: d.y } : {}), w: d.w, h: d.h });
      }
    } else if (d?.clackcast === "addAt") {
      addKey({ x: d.x, y: d.y }).catch(console.error);
    } else if (d?.clackcast === "addMouseAt") {
      const mItems = mouseClusterItems(["mouse:left", "mouse:middle", "mouse:right", "mouse:back", "mouse:forward"], d.x, d.y);
      const baseLen = allItems().length;
      added(true).push(...mItems);
      changed();
      select(mItems.map((_, k) => baseLen + k));
    } else if (d?.clackcast === "ctxDelete") {
      removeKey(d.index);
    } else if (d?.clackcast === "ctxHide") {
      setEdit(d.index, { hidden: !!d.hidden });
    } else if (d?.clackcast === "ctxAlign") {
      alignKeys(selection.length > 1 && selection.includes(d.index) ? selection : [d.index], d.mode);
    } else if (d?.clackcast === "ctxRebind") {
      select(d.index);
      captureBind().then((bind) => { if (bind) setEdit(d.index, { bind }); });
    } else if (d?.clackcast === "ctxColor") {
      const targets = selection.length > 1 && selection.includes(d.index) ? [...selection] : [d.index];
      if (targets.length === 1) {
        select(d.index);
        $("item-color")?.click();
      } else {
        const picker = el("input", { type: "color", value: style().accent || layout?.theme?.accent || DEFAULTS.accent, style: "position:fixed;opacity:0;pointer-events:none" });
        document.body.append(picker);
        picker.addEventListener("input", () => {
          for (const idx of targets) edit(idx).color = picker.value;
          changed({ redraw: false });
        });
        picker.addEventListener("change", () => picker.remove());
        picker.click();
      }
    } else if (d?.clackcast === "ctxTrailDir") {
      const targets = selection.length > 1 && selection.includes(d.index) ? [...selection] : [d.index];
      for (const idx of targets) edit(idx).trailDir = d.dir;
      changed();
    } else if (d?.clackcast === "ctxTrailShape") {
      const targets = selection.length > 1 && selection.includes(d.index) ? [...selection] : [d.index];
      for (const idx of targets) edit(idx).trailShape = d.shape;
      changed();
    } else if (d?.clackcast === "ctxTrail") {
      const targets = selection.length > 1 && selection.includes(d.index) ? [...selection] : [d.index];
      for (const idx of targets) {
        if (d.trail) delete edit(idx).trail;
        else edit(idx).trail = false;
      }
      changed();
    } else if (d?.clackcast === "ctxShape") {
      const targets = selection.length > 1 && selection.includes(d.index) ? [...selection] : [d.index];
      for (const idx of targets) {
        if (d.shape) edit(idx).shape = d.shape;
        else delete edit(idx).shape;
      }
      changed();
    } else if (d?.clackcast === "ctxDuplicate") {
      const targets = selection.length > 1 && selection.includes(d.index) ? [...selection] : [d.index];
      const baseLen = allItems().length;
      for (const idx of targets) duplicateKey(idx, { silent: true });
      changed();
      const newIds = Array.from({ length: targets.length }, (_, k) => baseLen + k);
      select(newIds.length === 1 ? newIds[0] : newIds);
    } else if (d?.clackcast === "ctxRemoveMany") {
      const targets = [...selection].sort((a, b) => b - a);
      for (const idx of targets) {
        if (isAdded(idx)) removeKey(idx);
        else edit(idx).hidden = true;
      }
      select(-1);
      changed();
    } else if (d?.clackcast === "duplicate") {
      if (selected >= 0) duplicateKey(selected);
    } else if (d?.clackcast === "undo") {
      undo().catch(console.error);
    } else if (d?.clackcast === "redo") {
      redo().catch(console.error);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || capture || setup) return;
    const t = e.target;
    if (t && (t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && !["checkbox", "range", "color", "button"].includes(t.type)))) return;
    const k = e.key.toLowerCase();
    if (k === "z" && !e.shiftKey) { e.preventDefault(); undo().catch(console.error); }
    else if ((k === "z" && e.shiftKey) || k === "y") { e.preventDefault(); redo().catch(console.error); }
    else if (k === "d" && selected >= 0) { e.preventDefault(); duplicateKey(selected); }
  });

  // index = one item (-1 = none), or a list of items.
  function select(index) {
    selection = Array.isArray(index) ? index : index >= 0 ? [index] : [];
    selected = selection.length === 1 ? selection[0] : -1;
    if (selection.length && $("acc-item")) $("acc-item").open = true;
    $("preview").contentWindow?.postMessage({ clackcast: "select", index: selected, indices: selection }, location.origin);
    updateEditorBar();
    renderItemPanel();
  }

  // Aligns or evenly spreads picked keys (`indices`).
  function alignKeys(indices, mode) {
    const all = allItems();
    const boxes = indices.map((i) => {
      const b = all[i], ed = editOf(i);
      return {
        i,
        x: typeof ed.x === "number" ? ed.x : (b.x || 0),
        y: typeof ed.y === "number" ? ed.y : (b.y || 0),
        w: typeof ed.w === "number" ? ed.w : (b.w || 1),
        h: typeof ed.h === "number" ? ed.h : (b.h || 1),
      };
    });
    if (!boxes.length) return;
    const round = (n) => Math.round(n * 50) / 50;
    const minX = Math.min(...boxes.map((b) => b.x));
    const maxR = Math.max(...boxes.map((b) => b.x + b.w));
    const minY = Math.min(...boxes.map((b) => b.y));
    const maxB = Math.max(...boxes.map((b) => b.y + b.h));
    if (mode === "left") boxes.forEach((b) => (edit(b.i).x = round(minX)));
    else if (mode === "centerH") boxes.forEach((b) => (edit(b.i).x = round((minX + maxR) / 2 - b.w / 2)));
    else if (mode === "right") boxes.forEach((b) => (edit(b.i).x = round(maxR - b.w)));
    else if (mode === "top") boxes.forEach((b) => (edit(b.i).y = round(minY)));
    else if (mode === "centerV") boxes.forEach((b) => (edit(b.i).y = round((minY + maxB) / 2 - b.h / 2)));
    else if (mode === "bottom") boxes.forEach((b) => (edit(b.i).y = round(maxB - b.h)));
    else if (mode === "boardX" || mode === "boardY") {
      const a = layout?.art;
      const allBoxes = all.map((_, idx) => {
        const b = all[idx], ed = editOf(idx);
        return {
          x: typeof ed.x === "number" ? ed.x : (b.x || 0),
          y: typeof ed.y === "number" ? ed.y : (b.y || 0),
          w: typeof ed.w === "number" ? ed.w : (b.w || 1),
          h: typeof ed.h === "number" ? ed.h : (b.h || 1),
        };
      });
      const cx = a ? (a.x || 0) + a.w / 2 : (Math.min(...allBoxes.map((b) => b.x)) + Math.max(...allBoxes.map((b) => b.x + b.w))) / 2;
      const cy = a ? (a.y || 0) + a.h / 2 : (Math.min(...allBoxes.map((b) => b.y)) + Math.max(...allBoxes.map((b) => b.y + b.h))) / 2;
      if (mode === "boardX") {
        const dx = cx - (minX + maxR) / 2;
        boxes.forEach((b) => (edit(b.i).x = round(b.x + dx)));
      } else {
        const dy = cy - (minY + maxB) / 2;
        boxes.forEach((b) => (edit(b.i).y = round(b.y + dy)));
      }
    } else if (mode === "spreadH" && boxes.length >= 3) {
      boxes.sort((a, b) => (a.x + a.w / 2) - (b.x + b.w / 2) || a.i - b.i);
      const sumW = boxes.reduce((s, b) => s + b.w, 0);
      const span = (boxes[boxes.length - 1].x + boxes[boxes.length - 1].w) - boxes[0].x;
      let cur = boxes[0].x;
      let gap = (span - sumW) / (boxes.length - 1);
      if (gap < 0.05) {
        const a = layout?.art;
        const allBoxes = all.map((_, idx) => {
          const b = all[idx], ed = editOf(idx);
          return { x: typeof ed.x === "number" ? ed.x : (b.x || 0), w: typeof ed.w === "number" ? ed.w : (b.w || 1) };
        });
        const bMin = a ? (a.x || 0) : Math.min(...allBoxes.map((b) => b.x));
        const bMax = a ? (a.x || 0) + a.w : Math.max(...allBoxes.map((b) => b.x + b.w));
        const boardSpan = bMax - bMin;
        gap = Math.max(0.15, (boardSpan - sumW) / (boxes.length - 1));
        cur = boardSpan >= sumW ? bMin : (minX + maxR) / 2 - (sumW + gap * (boxes.length - 1)) / 2;
      }
      const midY = (minY + maxB) / 2;
      for (const b of boxes) {
        edit(b.i).x = round(cur);
        edit(b.i).y = round(midY - b.h / 2);
        cur += b.w + gap;
      }
    } else if (mode === "spreadV" && boxes.length >= 3) {
      boxes.sort((a, b) => (a.y + a.h / 2) - (b.y + b.h / 2) || a.i - b.i);
      const sumH = boxes.reduce((s, b) => s + b.h, 0);
      const span = (boxes[boxes.length - 1].y + boxes[boxes.length - 1].h) - boxes[0].y;
      let cur = boxes[0].y;
      let gap = (span - sumH) / (boxes.length - 1);
      if (gap < 0.05) {
        const a = layout?.art;
        const allBoxes = all.map((_, idx) => {
          const b = all[idx], ed = editOf(idx);
          return { y: typeof ed.y === "number" ? ed.y : (b.y || 0), h: typeof ed.h === "number" ? ed.h : (b.h || 1) };
        });
        const bMin = a ? (a.y || 0) : Math.min(...allBoxes.map((b) => b.y));
        const bMax = a ? (a.y || 0) + a.h : Math.max(...allBoxes.map((b) => b.y + b.h));
        const boardSpan = bMax - bMin;
        gap = Math.max(0.15, (boardSpan - sumH) / (boxes.length - 1));
        cur = boardSpan >= sumH ? bMin : (minY + maxB) / 2 - (sumH + gap * (boxes.length - 1)) / 2;
      }
      const midX = (minX + maxR) / 2;
      for (const b of boxes) {
        edit(b.i).y = round(cur);
        edit(b.i).x = round(midX - b.w / 2);
        cur += b.h + gap;
      }
    }
    changed();
  }

  // Several keys picked: change them together.
  function renderGroupPanel(panel) {
    const all = allItems();
    const picked = selection.filter((i) => all[i]);
    const own = picked.filter((i) => !isAdded(i));
    const mine = picked.filter((i) => isAdded(i));
    const setGroupEdit = (patch, opts) => {
      for (const i of picked) {
        const ed = edit(i);
        for (const [k, v] of Object.entries(patch)) {
          if (v === null || v === undefined) delete ed[k];
          else ed[k] = v;
        }
        if (!Object.keys(ed).length) delete edits()[i];
      }
      changed(opts);
    };
    panel.append(
      el("div", { className: "item-head" },
        el("h2", { textContent: t("item.groupTitle", { n: picked.length }) }),
        el("span", { className: "tag", textContent: t("item.groupTag") })),
      el("p", { className: "hint", textContent: t("item.groupHint") }),
    );
    const anyColor = picked.some((i) => editOf(i).color);
    const kcWrap = el("span", { style: "display:flex;gap:8px;align-items:center" });
    const addReset = () => {
      if (kcWrap.querySelector(".link")) return;
      const kcReset = el("button", { type: "button", className: "link", textContent: t("item.reset") });
      kcReset.addEventListener("click", () => setGroupEdit({ color: null }));
      kcWrap.append(kcReset);
    };
    const firstColor = picked.map((i) => editOf(i).color).find(Boolean) || style().accent || layout?.theme?.accent || DEFAULTS.accent;
    kcWrap.append(colorControl(firstColor, (val) => { setGroupEdit({ color: val }, { redraw: false }); addReset(); }, { id: "group-color" }));
    if (anyColor) addReset();
    panel.append(field(t("item.keyColor"), kcWrap));

    const shapeSel = el("select", {},
      el("option", { value: "", textContent: t("item.shapeDefault") }),
      el("option", { value: "square", textContent: t("item.shapeSquare") }),
      el("option", { value: "round", textContent: t("item.shapeRound") }));
    const shapes = new Set(picked.map((i) => editOf(i).shape || ""));
    shapeSel.value = shapes.size === 1 ? [...shapes][0] : "";
    shapeSel.addEventListener("change", () => setGroupEdit({ shape: shapeSel.value || null }));
    panel.append(field(t("item.shape"), shapeSel));

    const trailsOn = (!layout?.art || typeof layout?.trails === "boolean") && !style().art &&
      (typeof style().trails === "boolean" ? style().trails : !!layout?.trails);
    if (trailsOn) {
      const allTrail = picked.every((i) => (typeof editOf(i).trail === "boolean" ? editOf(i).trail : all[i]?.trail !== false));
      panel.append(toggle(t("item.showTrail"), allTrail, (on) => setGroupEdit({ trail: on ? null : false })));
    }

    const round20 = (n) => Math.round(n * 20) / 20;
    const round50 = (n) => Math.round(n * 50) / 50;
    const presets = [["S", 0.75], ["M", 1], ["L", 1.35], ["XL", 1.75]];
    panel.append(field(t("item.size"), el("div", { className: "align-grid" },
      ...presets.map(([lbl, mult]) => {
        const on = picked.every((i) => {
          const b = all[i] || {}, ed = editOf(i);
          const curW = typeof ed.w === "number" ? ed.w : (b.w || 1);
          const curH = typeof ed.h === "number" ? ed.h : (b.h || 1);
          return Math.abs(curW - round20((b.w || 1) * mult)) < 0.03 && Math.abs(curH - round20((b.h || 1) * mult)) < 0.03;
        });
        const b = el("button", { type: "button", className: "quiet" + (on ? " on" : ""), textContent: lbl });
        b.addEventListener("click", () => {
          const placedNow = picked.map((i) => {
            const base = all[i] || {}, ed = editOf(i);
            const cw = typeof ed.w === "number" ? ed.w : (base.w || 1);
            const ch = typeof ed.h === "number" ? ed.h : (base.h || 1);
            const cx = typeof ed.x === "number" ? ed.x : (base.x || 0);
            const cy = typeof ed.y === "number" ? ed.y : (base.y || 0);
            const nw = mult === 1 ? (base.w || 1) : round20((base.w || 1) * mult);
            const nh = mult === 1 ? (base.h || 1) : round20((base.h || 1) * mult);
            return { i, base, cx, cy, cw, ch, nw, nh };
          });
          const gx0 = Math.min(...placedNow.map((p) => p.cx));
          const gy0 = Math.min(...placedNow.map((p) => p.cy));
          const avgKx = placedNow.reduce((s, p) => s + p.nw / p.cw, 0) / placedNow.length;
          const avgKy = placedNow.reduce((s, p) => s + p.nh / p.ch, 0) / placedNow.length;
          for (const p of placedNow) {
            const ed = edit(p.i);
            if (mult === 1) { delete ed.w; delete ed.h; }
            else { ed.w = p.nw; ed.h = p.nh; }
            const nx = round50(gx0 + (p.cx - gx0) * avgKx);
            const ny = round50(gy0 + (p.cy - gy0) * avgKy);
            if (Math.abs(nx - (p.base.x || 0)) < 0.01) delete ed.x; else ed.x = nx;
            if (Math.abs(ny - (p.base.y || 0)) < 0.01) delete ed.y; else ed.y = ny;
            if (!Object.keys(ed).length) delete edits()[p.i];
          }
          changed();
        });
        return b;
      }))));
    const firstBase = all[picked[0]] || {}, firstEd = editOf(picked[0]);
    const wIn = el("input", { type: "range", min: 0.4, max: 4, step: 0.05, value: typeof firstEd.w === "number" ? firstEd.w : (firstBase.w || 1) });
    const hIn = el("input", { type: "range", min: 0.4, max: 4, step: 0.05, value: typeof firstEd.h === "number" ? firstEd.h : (firstBase.h || 1) });
    const scaleDim = (axis, val) => {
      const placedNow = picked.map((i) => {
        const base = all[i] || {}, ed = editOf(i);
        return {
          i, base,
          cx: typeof ed.x === "number" ? ed.x : (base.x || 0),
          cy: typeof ed.y === "number" ? ed.y : (base.y || 0),
          cw: typeof ed.w === "number" ? ed.w : (base.w || 1),
          ch: typeof ed.h === "number" ? ed.h : (base.h || 1),
        };
      });
      const gx0 = Math.min(...placedNow.map((p) => p.cx));
      const gy0 = Math.min(...placedNow.map((p) => p.cy));
      const curRef = axis === "w" ? placedNow[0].cw : placedNow[0].ch;
      const k = val / (curRef || 1);
      for (const p of placedNow) {
        const ed = edit(p.i);
        if (axis === "w") {
          ed.w = val;
          ed.x = round50(gx0 + (p.cx - gx0) * k);
        } else {
          ed.h = val;
          ed.y = round50(gy0 + (p.cy - gy0) * k);
        }
      }
      changed({ redraw: false });
    };
    wIn.addEventListener("input", () => scaleDim("w", parseFloat(wIn.value)));
    hIn.addEventListener("input", () => scaleDim("h", parseFloat(hIn.value)));
    panel.append(field(t("item.width"), wIn), field(t("item.height"), hIn));

    if (own.length) {
      const allHidden = own.every((i) => editOf(i).hidden);
      panel.append(toggle(t("item.showOnOverlay"), !allHidden, (on) => {
        for (const i of own) {
          const ed = edit(i);
          if (on) delete ed.hidden; else ed.hidden = true;
          if (!Object.keys(ed).length) delete edits()[i];
        }
        changed();
      }));
    }
    const actions = el("div", { className: "group-actions" });
    if (mine.length) {
      const remove = el("button", { type: "button", className: "quiet",
        textContent: mine.length === 1 ? t("item.removeAddedOne") : t("item.removeAddedMany", { n: mine.length }) });
      remove.addEventListener("click", () => {
        // Highest first, so the earlier positions stay put.
        for (const i of [...mine].sort((a, b) => b - a)) removeKey(i);
        select(-1);
      });
      actions.append(remove);
    }
    const clear = el("button", { type: "button", className: "quiet", textContent: t("item.clearSelection") });
    clear.addEventListener("click", () => select(-1));
    actions.append(clear);
    panel.append(actions);
    if (picked.some((i) => Object.keys(editOf(i)).length)) {
      const reset = el("button", { type: "button", className: "link", textContent: t("item.undoGroup") });
      reset.addEventListener("click", () => {
        for (const i of picked) delete edits()[i];
        changed();
      });
      panel.append(reset);
    }
    panel.append(addKeyButton());
  }

  // ---------- panels ----------

  function renderPanels() {
    updateEditorBar();
    renderItemPanel();
    renderLayouts();
    renderLook();
    renderCounters();
    renderSize();
  }

  const typeName = (type) => t("type." + type);

  function prettyBind(b) {
    const [kind, a, c] = b.split(":");
    const keyName = (code) =>
      code
        .replace(/^Key/, "")
        .replace(/^Digit/, "")
        .replace(/^Arrow(\w+)/, (_, d) => t("bind.arrow", { dir: d }))
        .replace(/^Numpad/, "Num ")
        .replace(/(Left|Right)$/, " $1")
        .trim();
    switch (kind) {
      case "key": return keyName(a);
      case "mouse": return t("bind.mouse", { btn: a });
      case "pad": {
        const padKey = "pad." + a;
        const translated = t(padKey);
        return t("bind.controller", { name: translated !== padKey ? translated : a });
      }
      case "axis": return t("bind.controller", { name: a });
      case "jbtn": return t("bind.button", { n: a });
      case "jhat": return t("bind.hat", { a, c });
      case "jaxis": return t("bind.axis", { a });
      default: return b;
    }
  }

  function bindsOf(item) {
    return item.bind == null ? [] : Array.isArray(item.bind) ? item.bind : [item.bind];
  }

  function labelText(label) {
    if (label && typeof label === "object") return label.default ?? label.xbox ?? "";
    return label ?? "";
  }

  function renderItemPanel() {
    const panel = $("item-panel");
    panel.innerHTML = "";
    if (selection.length > 1) return renderGroupPanel(panel);
    const base = allItems()[selected];
    if (!base) {
      panel.append(
        el("h2", { textContent: t("item.selectedTitle") }),
        el("p", { className: "hint", textContent: t("item.selectedHint") }),
        addKeyButton(),
      );
      const hiddenBuiltins = (layout?.items || [])
        .map((it, i) => ({ it, i }))
        .filter(({ it, i }) => it.type !== "kps" && it.type !== "total" && editOf(i).hidden);
      if (hiddenBuiltins.length) {
        panel.append(field(t("item.hiddenTitle"), el("div", { className: "align-grid" },
          ...hiddenBuiltins.map(({ it, i }) => {
            const lbl = labelText(it.label) || prettyBind(bindsOf(it)[0] || "") || t("item.keyFallback", { n: i + 1 });
            const b = el("button", { type: "button", className: "quiet", textContent: "+ " + lbl });
            b.addEventListener("click", () => setEdit(i, { hidden: false }));
            return b;
          }))));
      }
      if (Object.keys(edits()).length || added().length) {
        const resetAll = el("button", { type: "button", className: "link", textContent: t("item.resetLayout") });
        resetAll.addEventListener("click", () => {
          if (current.edits) delete current.edits[current.layout];
          if (current.added) delete current.added[current.layout];
          selected = -1;
          selection = [];
          changed();
          showNotice(t("item.resetLayoutDone"));
        });
        panel.append(resetAll);
      }
      return;
    }
    const ed = editOf(selected);
    const type = base.type || "button";
    const item = { ...base, ...(typeof ed.label === "string" ? { label: ed.label } : {}), ...(ed.bind ? { bind: ed.bind } : {}) };
    const defaultLabel = type === "kps" ? "KPS" : type === "total" ? "TOTAL" : labelText(base.label);
    const brandLabel = base.label && typeof base.label === "object";

    const firstBind = bindsOf(item)[0];
    const fallbackName = firstBind ? prettyBind(firstBind) : typeName(type);
    const nameOf = (label) => label || fallbackName.charAt(0).toUpperCase() + fallbackName.slice(1);
    panel.append(
      el("div", { className: "item-head" },
        el("h2", { textContent: nameOf(labelText(item.label)) }),
        el("span", { className: "tag", textContent: typeName(type) || type })),
    );

    // Label
    const label = el("input", { id: "item-label", value: typeof ed.label === "string" ? ed.label : defaultLabel, maxLength: 24, spellcheck: false });
    label.addEventListener("input", () => {
      setEdit(selected, { label: label.value === defaultLabel ? null : label.value }, { redraw: false });
      panel.querySelector(".item-head h2").textContent = nameOf(label.value);
    });
    label.addEventListener("change", renderItemPanel);
    panel.append(field(t("item.label"), label, brandLabel ? t("item.labelBrandHint") : null));
    if (type === "button") {
      panel.append(fontSizeRow(ed.fontScale ?? 1, (v) => {
        setEdit(selected, { fontScale: Math.abs(v - 1) < 0.01 ? null : v }, { redraw: false });
      }));
    }

    // What it listens to
    if (type === "button") {
      const binds = bindsOf(item);
      if (binds.length > 1) {
        // Several inputs (e.g. strum up / strum down): change each one on its own.
        const names = base.rock ? [t("item.up"), t("item.down")] : [];
        const rows = binds.map((b, n) => {
          const change = el("button", { type: "button", className: "quiet", textContent: t("panel.change") });
          change.addEventListener("click", async () => {
            const bind = await captureBind(names[n] ? `${nameOf(labelText(item.label))}: ${names[n].toLowerCase()}` : null);
            if (!bind) return;
            const next = [...binds];
            next[n] = bind;
            setEdit(selected, { bind: next });
          });
          return el("div", { className: "bind-row" },
            el("span", { className: "bind-name", textContent: names[n] || t("item.inputN", { n: n + 1 }) }),
            el("span", { className: "chip", textContent: prettyBind(b) }),
            change);
        });
        panel.append(field(base.rock ? t("item.movesWith") : t("item.lightsUpWith"), el("div", { className: "bind-rows" }, ...rows)));
      } else {
        const chips = el("div", { className: "binds" }, ...binds.map((b) => el("span", { className: "chip", textContent: prettyBind(b) })));
        const change = el("button", { type: "button", className: "quiet", textContent: t("panel.change") });
        change.addEventListener("click", async () => {
          const bind = await captureBind();
          if (bind) setEdit(selected, { bind: bind });
        });
        panel.append(field(t("item.lightsUpWith"), el("div", { className: "bind-row" }, chips, change)));
      }
      const baseColor = typeof base.color === "string" ? base.color : (base.color?.default || base.color?.xbox || "");
      const kcWrap = el("span", { style: "display:flex;gap:8px;align-items:center" });
      const addReset = () => {
        if (kcWrap.querySelector(".link")) return;
        const kcReset = el("button", { type: "button", className: "link", textContent: t("item.reset") });
        kcReset.addEventListener("click", () => setEdit(selected, { color: null }));
        kcWrap.append(kcReset);
      };
      const kc = colorControl(
        ed.color || baseColor || style().accent || layout?.theme?.accent || DEFAULTS.accent,
        (val) => {
          setEdit(selected, { color: val }, { redraw: false });
          addReset();
        },
        { id: "item-color" },
      );
      kcWrap.append(kc);
      if (ed.color) addReset();
      panel.append(field(t("item.keyColor"), kcWrap));
      const shapeSel = el("select", {},
        el("option", { value: "", textContent: t("item.shapeDefault") }),
        el("option", { value: "square", textContent: t("item.shapeSquare") }),
        el("option", { value: "round", textContent: t("item.shapeRound") }));
      shapeSel.value = ed.shape ?? "";
      shapeSel.addEventListener("change", () => setEdit(selected, { shape: shapeSel.value || null }));
      if (!layout?.art) panel.append(field(t("item.shape"), shapeSel));
      const trailsOn = (!layout?.art || typeof layout?.trails === "boolean") && !style().art &&
        (typeof style().trails === "boolean" ? style().trails : !!layout?.trails);
      if (trailsOn) {
        const hasTrail = typeof ed.trail === "boolean" ? ed.trail : base.trail !== false;
        panel.append(toggle(t("item.showTrail"), hasTrail, (on) => setEdit(selected, { trail: on ? null : false })));
      }
    } else if (type === "stick") {
      const what = (item.axes || []).map(prettyBind).join(" + ");
      panel.append(field(t("item.follows"), el("span", { className: "chip", textContent: what })));
    } else if (type === "bar") {
      const curAxis = typeof ed.axis === "string" ? ed.axis : (base.axis || "");
      const change = el("button", { type: "button", className: "quiet", textContent: t("panel.change") });
      change.addEventListener("click", async () => {
        const bind = await captureBind(item.label || "Whammy");
        if (!bind) return;
        const m = /^(axis:[\w]+|jaxis:\d+)\s*([<>])/.exec(bind);
        if (m) setEdit(selected, { axis: m[1], range: m[2] === "<" ? [0, -1] : [0, 1] });
        else setEdit(selected, { axis: bind, range: [0, 1] });
      });
      panel.append(field(t("item.follows"), el("div", { className: "bind-row" },
        el("span", { className: "chip", textContent: prettyBind(curAxis) }),
        change)));
    }

    // Xbox D-pad arms are one piece in the overlay: their picture covers the
    // whole round D-pad (style.dpadFace), cropped as a circle.
    const dpadBox = dpadDisc(base);
    if (dpadBox) {
      const target = { type: "button", shape: "round", label: "", w: dpadBox.d, h: dpadBox.d };
      const cur = style().dpadFace;
      const input = el("input", { type: "file", accept: ".png,.webp,.jpg,.jpeg,.svg", hidden: true });
      input.addEventListener("change", async () => {
        const file = input.files?.[0];
        input.value = "";
        if (!file) return;
        const isSvg = file.type === "image/svg+xml" || /\.svg$/i.test(file.name);
        const body = isSvg ? file : await openSkinCropper(file, target);
        if (!body) return;
        const outName = isSvg ? file.name : ((file.name.replace(/\.[^.]+$/, "") || "dpad") + ".png");
        const res = await fetch("/api/art", { method: "POST", headers: { "x-filename": outName }, body });
        if (!res.ok) return;
        const data = await res.json();
        const prev = style().dpadFace;
        style().dpadFace = data.src;
        changed();
        if (prev && prev !== data.src && prev.startsWith("/art/")) {
          fetch("/api/art/" + encodeURIComponent(prev.slice(5)), { method: "DELETE" }).catch(() => {});
        }
      });
      const up = el("button", { type: "button", className: "quiet", textContent: cur ? t("skin.change") : t("skin.upload") });
      up.addEventListener("click", () => input.click());
      const tpl = el("button", { type: "button", className: "quiet", textContent: t("skin.template"), title: t("skin.templateTitle") });
      tpl.addEventListener("click", () => downloadSkinTemplate(target).catch(console.error));
      const wrap = el("span", { style: "display:flex;gap:6px;align-items:center;flex-wrap:wrap" }, input, up, tpl);
      if (cur) {
        const clear = el("button", { type: "button", className: "link", textContent: t("skin.clear") });
        clear.addEventListener("click", () => {
          const prev = style().dpadFace;
          delete style().dpadFace;
          changed();
          if (prev && prev.startsWith("/art/")) {
            fetch("/api/art/" + encodeURIComponent(prev.slice(5)), { method: "DELETE" }).catch(() => {});
          }
        });
        wrap.append(clear);
      }
      panel.append(field(t("item.dpadFace"), wrap));
    } else if (type === "button" || type === "stick" || type === "bar") {
      const faceInput = el("input", { type: "file", accept: ".png,.webp,.jpg,.jpeg,.svg", hidden: true });
      faceInput.addEventListener("change", async () => {
        const file = faceInput.files?.[0];
        faceInput.value = "";
        if (!file) return;
        const isSvg = file.type === "image/svg+xml" || /\.svg$/i.test(file.name);
        const body = isSvg ? file : await openSkinCropper(file, item);
        if (!body) return;
        const outName = isSvg ? file.name : ((file.name.replace(/\.[^.]+$/, "") || "button") + ".png");
        const res = await fetch("/api/art", {
          method: "POST",
          headers: { "x-filename": outName },
          body,
        });
        if (res.ok) {
          const data = await res.json();
          const prev = ed.face;
          setEdit(selected, { face: data.src });
          if (prev && prev !== data.src && prev.startsWith("/art/")) {
            fetch("/api/art/" + encodeURIComponent(prev.slice(5)), { method: "DELETE" }).catch(() => {});
          }
        }
      });
      const faceBtn = el("button", { type: "button", className: "quiet", textContent: ed.face ? t("skin.change") : t("skin.upload") });
      faceBtn.addEventListener("click", () => faceInput.click());
      const faceTpl = el("button", {
        type: "button",
        className: "quiet",
        textContent: t("skin.template"),
        title: t("skin.templateTitle"),
      });
      faceTpl.addEventListener("click", () => downloadSkinTemplate(item).catch(console.error));
      const faceWrap = el("span", { style: "display:flex;gap:6px;align-items:center;flex-wrap:wrap" }, faceInput, faceBtn, faceTpl);
      if (ed.face) {
        const faceClear = el("button", { type: "button", className: "link", textContent: t("skin.clear") });
        faceClear.addEventListener("click", () => {
          const prev = ed.face;
          setEdit(selected, { face: null });
          if (prev && prev.startsWith("/art/")) {
            fetch("/api/art/" + encodeURIComponent(prev.slice(5)), { method: "DELETE" }).catch(() => {});
          }
        });
        faceWrap.append(faceClear);
      }
      panel.append(field(t("item.face"), faceWrap));
    }

    const bw = base.w || 1, bh = base.h || 1;
    const curW = typeof ed.w === "number" ? ed.w : bw;
    const curH = typeof ed.h === "number" ? ed.h : bh;
    const round20 = (n) => Math.round(n * 20) / 20;
    const round50 = (n) => Math.round(n * 50) / 50;
    const presets = [["S", 0.75], ["M", 1], ["L", 1.35], ["XL", 1.75]];
    panel.append(field(t("item.size"), el("div", { className: "align-grid" },
      ...presets.map(([lbl, mult]) => {
        const pw = round20(bw * mult), ph = round20(bh * mult);
        const on = Math.abs(curW - pw) < 0.03 && Math.abs(curH - ph) < 0.03;
        const b = el("button", { type: "button", className: "quiet" + (on ? " on" : ""), textContent: lbl });
        b.addEventListener("click", () => setEdit(selected, mult === 1 ? { w: null, h: null } : { w: pw, h: ph }));
        return b;
      }))));
    const wIn = el("input", { type: "range", min: 0.4, max: 4, step: 0.05, value: curW });
    const hIn = el("input", { type: "range", min: 0.4, max: 4, step: 0.05, value: curH });
    wIn.addEventListener("input", () => setEdit(selected, { w: parseFloat(wIn.value) }, { redraw: false }));
    hIn.addEventListener("input", () => setEdit(selected, { h: parseFloat(hIn.value) }, { redraw: false }));
    panel.append(field(t("item.width"), wIn), field(t("item.height"), hIn));

    // Show / hide, or remove a key the user added
    if (isAdded(selected)) {
      const remove = el("button", { type: "button", className: "quiet", textContent: t("item.removeThis") });
      remove.addEventListener("click", () => removeKey(selected));
      panel.append(remove);
    } else {
      panel.append(toggle(t("item.showOnOverlay"), !ed.hidden, (on) => setEdit(selected, { hidden: !on })));
    }

    if (Object.keys(ed).length) {
      const reset = el("button", { type: "button", className: "link", textContent: t("item.undoKey") });
      reset.addEventListener("click", () => {
        delete edits()[selected];
        changed();
      });
      panel.append(reset);
    }
    panel.append(addKeyButton());
  }

  function addKeyButton() {
    const btn = el("button", { type: "button", className: "add-key", textContent: t("tb.addKey") });
    btn.addEventListener("click", () => addKey().catch(console.error));
    return btn;
  }

  function field(name, control, hint) {
    const id = control.id || (control.id = "f" + Math.random().toString(36).slice(2));
    return el("div", { className: "field" },
      el("label", { for: id, textContent: name }),
      control,
      hint ? el("p", { className: "hint small", textContent: hint }) : null);
  }

  function toggle(name, on, onChange) {
    const box = el("input", { type: "checkbox", checked: on, className: "switch" });
    box.addEventListener("change", () => onChange(box.checked));
    return el("label", { className: "toggle" }, el("span", { textContent: name }), box);
  }

  async function useLayout(id) {
    if (current.layout === id) return;
    layout = await getLayout(id);
    current.layout = id;
    selected = -1;
    selection = [];
    resetHistory();
    const entry = layouts.find((l) => l.id === id);
    if (entry?.group) localStorage.setItem("clackcast.style." + entry.group, id);
    changed();
  }

  // Styles of one picture (the two guitars) show as one choice; the style is
  // picked in Look.
  function openPicker({ create = false } = {}) {
    creatingOverlay = create;
    $("picker-title").textContent = create ? t("picker.newTitle") : t("picker.title");
    // Live mini previews, only while the picker is open.
    for (const card of $("layouts").querySelectorAll(".layout-opt")) {
      const frame = el("iframe", { className: "layout-thumb", tabIndex: -1, title: "",
        src: `/overlay?layout=${encodeURIComponent(card.dataset.id)}&fit&nobadge=1` });
      frame.setAttribute("aria-hidden", "true");
      card.prepend(frame);
    }
    $("picker").hidden = false;
    document.documentElement.classList.add("no-scroll");
    ($("layouts").querySelector(".on") || $("layouts").firstChild)?.focus();
  }
  function closePicker() {
    $("picker").hidden = true;
    document.documentElement.classList.remove("no-scroll");
    for (const f of $("layouts").querySelectorAll(".layout-thumb")) f.remove();
    if (!creatingOverlay) $("layout-change").focus();
  }
  $("layout-change").addEventListener("click", () => openPicker({ create: false }));
  $("picker-close").addEventListener("click", closePicker);
  $("picker").addEventListener("click", (ev) => { if (ev.target === $("picker")) closePicker(); });
  $("picker").addEventListener("keydown", (ev) => { if (ev.key === "Escape") closePicker(); });

  function openTester() {
    $("tester-frame").src = "/tester";
    $("tester-modal").hidden = false;
    document.documentElement.classList.add("no-scroll");
    $("tester-frame").focus();
  }
  function closeTester() {
    $("tester-modal").hidden = true;
    $("tester-frame").src = "about:blank";
    document.documentElement.classList.remove("no-scroll");
    $("open-tester").focus();
  }
  $("open-tester").addEventListener("click", openTester);
  $("tester-close").addEventListener("click", closeTester);
  $("tester-modal").addEventListener("click", (ev) => { if (ev.target === $("tester-modal")) closeTester(); });
  $("tester-modal").addEventListener("keydown", (ev) => { if (ev.key === "Escape") closeTester(); });

  function openDevices() {
    $("devices-modal").hidden = false;
    document.documentElement.classList.add("no-scroll");
    $("devices-close").focus();
  }
  function closeDevices() {
    $("devices-modal").hidden = true;
    document.documentElement.classList.remove("no-scroll");
    $("pill-pads").focus();
  }
  $("pill-pads").addEventListener("click", openDevices);
  $("devices-close").addEventListener("click", closeDevices);
  $("devices-modal").addEventListener("click", (ev) => { if (ev.target === $("devices-modal")) closeDevices(); });
  $("devices-modal").addEventListener("keydown", (ev) => { if (ev.key === "Escape") closeDevices(); });

  function openObsHelp(note) {
    const n = $("obs-note");
    if (n) {
      n.textContent = note || "";
      n.hidden = !note;
    }
    $("obs-modal").hidden = false;
    document.documentElement.classList.add("no-scroll");
    $("obs-close").focus();
  }
  function closeObsHelp() {
    $("obs-modal").hidden = true;
    document.documentElement.classList.remove("no-scroll");
    $("obs-help").focus();
  }
  $("obs-help").addEventListener("click", () => openObsHelp(""));
  $("obs-close").addEventListener("click", closeObsHelp);
  $("obs-modal").addEventListener("click", (ev) => { if (ev.target === $("obs-modal")) closeObsHelp(); });
  $("obs-modal").addEventListener("keydown", (ev) => { if (ev.key === "Escape") closeObsHelp(); });

  function openCustomGuide() {
    $("custom-modal").hidden = false;
    document.documentElement.classList.add("no-scroll");
    $("custom-close").focus();
  }
  function closeCustomGuide() {
    $("custom-modal").hidden = true;
    document.documentElement.classList.remove("no-scroll");
  }
  $("custom-guide")?.addEventListener("click", () => { closePicker(); openCustomGuide(); });
  $("custom-close")?.addEventListener("click", closeCustomGuide);
  $("custom-modal")?.addEventListener("click", (ev) => { if (ev.target === $("custom-modal")) closeCustomGuide(); });
  $("custom-modal")?.addEventListener("keydown", (ev) => { if (ev.key === "Escape") closeCustomGuide(); });
  $("custom-copy-path")?.addEventListener("click", async () => {
    await navigator.clipboard.writeText($("custom-path").value);
    $("custom-copy-path").textContent = t("custom.copiedPath");
    setTimeout(() => ($("custom-copy-path").textContent = t("custom.copyPath")), 1400);
  });

  function exportLayout() {
    if (!layout || !current) return;
    const st = style();
    const items = [];
    allItems().forEach((base, i) => {
      const ed = editOf(i);
      if (ed.hidden) return;
      const out = { ...base };
      if (typeof ed.label === "string") out.label = ed.label;
      if (ed.bind != null) out.bind = ed.bind;
      if (typeof ed.color === "string") out.color = ed.color;
      if (typeof ed.face === "string") out.face = ed.face;
      if (typeof ed.fontScale === "number") out.fontScale = ed.fontScale;
      if (typeof ed.shape === "string") out.shape = ed.shape;
      if (typeof ed.trail === "boolean") out.trail = ed.trail;
      if (typeof ed.trailDir === "string") out.trailDir = ed.trailDir;
      if (typeof ed.trailShape === "string") out.trailShape = ed.trailShape;
      for (const k of ["x", "y", "w", "h"]) if (typeof ed[k] === "number") out[k] = ed[k];
      items.push(out);
    });
    const outLayout = {
      name: current.name || layout.name || "Custom layout",
      description: layout.description || "Exported from Clackcast.",
      unit: layout.unit || 64,
      gap: layout.gap ?? 6,
      ...(current.counts ?? layout.counts ? { counts: true } : {}),
      ...(layout.brand ? { brand: layout.brand } : {}),
      ...(layout.skin ? { skin: layout.skin } : {}),
      ...(typeof st.trails === "boolean" ? { trails: st.trails } : layout.trails ? { trails: true } : {}),
      ...(st.trailLength || layout.trailLength ? { trailLength: st.trailLength ?? layout.trailLength } : {}),
      ...(st.trailDir || layout.trailDir ? { trailDir: st.trailDir || layout.trailDir } : {}),
      ...(st.trailShape || layout.trailShape ? { trailShape: st.trailShape || layout.trailShape } : {}),
      ...(layout.art ? { art: layout.art } : {}),
      items,
    };
    const slug = (outLayout.name || "layout").toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-|-$/g, "") || "layout";
    const text = JSON.stringify(outLayout, null, 2) + "\n";
    if (window.showSaveFilePicker) {
      window.showSaveFilePicker({
        suggestedName: `${slug}.json`,
        types: [{ description: "Clackcast layout", accept: { "application/json": [".json"] } }],
      }).then(async (handle) => {
        const w = await handle.createWritable();
        await w.write(text);
        await w.close();
        showNotice(t("notice.exported", { name: handle.name }));
      }).catch((err) => {
        if (err?.name !== "AbortError") showNotice(t("notice.exportFailed"));
      });
      return;
    }
    fetch("/api/layouts/export", {
      method: "POST",
      headers: { "x-filename": `${slug}.json` },
      body: text,
    }).then(async (r) => {
      if (r.ok) {
        const { path } = await r.json();
        showNotice(t("notice.exportedTo", { path }));
      }
    }).catch(() => {});
  }

  // Keyboard row/column positions for Learn mode so recorded keys match a real keyboard.
  const KB_POS = {
    Escape: [0, 0, 1], F1: [0, 1.5, 1], F2: [0, 2.5, 1], F3: [0, 3.5, 1], F4: [0, 4.5, 1],
    F5: [0, 5.75, 1], F6: [0, 6.75, 1], F7: [0, 7.75, 1], F8: [0, 8.75, 1],
    F9: [0, 10, 1], F10: [0, 11, 1], F11: [0, 12, 1], F12: [0, 13, 1],
    Backquote: [1, 0, 1], Digit1: [1, 1, 1], Digit2: [1, 2, 1], Digit3: [1, 3, 1], Digit4: [1, 4, 1], Digit5: [1, 5, 1],
    Digit6: [1, 6, 1], Digit7: [1, 7, 1], Digit8: [1, 8, 1], Digit9: [1, 9, 1], Digit0: [1, 10, 1], Minus: [1, 11, 1], Equal: [1, 12, 1], Backspace: [1, 13, 1.5],
    Tab: [2, 0, 1.4], KeyQ: [2, 1.4, 1], KeyW: [2, 2.4, 1], KeyE: [2, 3.4, 1], KeyR: [2, 4.4, 1], KeyT: [2, 5.4, 1],
    KeyY: [2, 6.4, 1], KeyU: [2, 7.4, 1], KeyI: [2, 8.4, 1], KeyO: [2, 9.4, 1], KeyP: [2, 10.4, 1], BracketLeft: [2, 11.4, 1], BracketRight: [2, 12.4, 1], Backslash: [2, 13.4, 1.1],
    CapsLock: [3, 0, 1.65], KeyA: [3, 1.65, 1], KeyS: [3, 2.65, 1], KeyD: [3, 3.65, 1], KeyF: [3, 4.65, 1], KeyG: [3, 5.65, 1],
    KeyH: [3, 6.65, 1], KeyJ: [3, 7.65, 1], KeyK: [3, 8.65, 1], KeyL: [3, 9.65, 1], Semicolon: [3, 10.65, 1], Quote: [3, 11.65, 1], Enter: [3, 12.65, 1.85],
    ShiftLeft: [4, 0, 2.1], IntlBackslash: [4, 1.2, 1], KeyZ: [4, 2.1, 1], KeyX: [4, 3.1, 1], KeyC: [4, 4.1, 1], KeyV: [4, 5.1, 1], KeyB: [4, 6.1, 1],
    KeyN: [4, 7.1, 1], KeyM: [4, 8.1, 1], Comma: [4, 9.1, 1], Period: [4, 10.1, 1], Slash: [4, 11.1, 1], ShiftRight: [4, 12.1, 1.4], ArrowUp: [4, 13.6, 1],
    ControlLeft: [5, 0, 1.2], MetaLeft: [5, 1.2, 1.2], AltLeft: [5, 2.4, 1.2], Space: [5, 3.6, 4.5], AltRight: [5, 8.1, 1.2], MetaRight: [5, 9.3, 1.2], ControlRight: [5, 10.5, 1.2],
    ArrowLeft: [5, 12.6, 1], ArrowDown: [5, 13.6, 1], ArrowRight: [5, 14.6, 1],
  };

  function mouseClusterItems(_binds, startX, startY) {
    const r = (n) => Math.round(n * 50) / 50;
    return [
      { label: "", bind: "mouse:left", x: r(startX), y: r(startY), w: 0.86, h: 1.25, shape: "mouse-left" },
      { label: "", bind: ["mouse:middle", "mouse:wheelup", "mouse:wheeldown"], x: r(startX + 0.86), y: r(startY + 0.25), w: 0.42, h: 0.85, shape: "mouse-wheel", small: true },
      { label: "", bind: "mouse:right", x: r(startX + 1.28), y: r(startY), w: 0.86, h: 1.25, shape: "mouse-right" },
      { label: "", bind: "", x: r(startX), y: r(startY + 1.28), w: 2.14, h: 1.85, shape: "mouse-palm", stat: false, trail: false },
      { label: "", bind: "mouse:forward", x: r(startX - 0.22), y: r(startY + 1.45), w: 0.28, h: 0.56, shape: "mouse-side", small: true },
      { label: "", bind: "mouse:back", x: r(startX - 0.22), y: r(startY + 2.06), w: 0.28, h: 0.56, shape: "mouse-side", small: true },
    ];
  }

  let learn = null; // { left, timer, keys: Map<bind, count> }
  function stopLearn(save) {
    if (!learn) return;
    clearInterval(learn.timer);
    const keys = [...learn.keys.keys()];
    learn = null;
    $("learn-modal").hidden = true;
    document.documentElement.classList.remove("no-scroll");
    if (!save || !keys.length) {
      if (save) showNotice(t("learn.nonePressed"));
      return;
    }
    const kbBinds = keys.filter((b) => b.startsWith("key:") && KB_POS[b.slice(4)]);
    const mouseBinds = keys.filter((b) => b.startsWith("mouse:"));
    const otherBinds = keys.filter((b) => !kbBinds.includes(b) && !mouseBinds.includes(b));

    const items = [];
    let maxKbX = 0, maxKbY = 0;
    if (kbBinds.length) {
      // Compress unused vertical columns across all rows so rows keep real keyboard alignment
      // (e.g. W stays above S, not A) while still collapsing big empty gaps.
      const usedRows = [...new Set(kbBinds.map((b) => KB_POS[b.slice(4)][0]))].sort((a, b) => a - b);
      const rowMap = new Map(usedRows.map((r, y) => [r, y]));
      const spaceAlone = kbBinds.includes("key:Space")
        && kbBinds.filter((b) => KB_POS[b.slice(4)][0] === 5).length === 1;
      const spanBinds = spaceAlone ? kbBinds.filter((b) => b !== "key:Space") : kbBinds;
      const raw = spanBinds
        .map((b) => {
          const [r, x, w] = KB_POS[b.slice(4)];
          return [x, x + w];
        })
        .sort((a, b) => a[0] - b[0]);
      const merged = [];
      for (const [s, e] of raw) {
        if (!merged.length || s > merged[merged.length - 1][1] + 0.001) merged.push([s, e]);
        else merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], e);
      }
      const compactX = (origX) => {
        let out = 0;
        for (const [s, e] of merged) {
          if (origX >= e) out += e - s;
          else if (origX > s) { out += origX - s; break; }
          else break;
        }
        return Math.round(out * 50) / 50;
      };
      for (const bind of spanBinds) {
        const [r, origX, w] = KB_POS[bind.slice(4)];
        const x = compactX(origX);
        const y = rowMap.get(r);
        items.push({ label: shortLabel(bind), bind, x, y, ...(w !== 1 ? { w } : {}) });
        maxKbX = Math.max(maxKbX, x + w);
      }
      if (spaceAlone) {
        const y = rowMap.get(5);
        const w = Math.max(4.5, Math.round(maxKbX * 50) / 50);
        items.push({ label: shortLabel("key:Space"), bind: "key:Space", x: 0, y, w });
        maxKbX = Math.max(maxKbX, w);
      }
      maxKbY = usedRows.length;
    }
    if (mouseBinds.length) {
      const mx = kbBinds.length ? Math.round((maxKbX + 0.75) * 50) / 50 : 0.25;
      const mItems = mouseClusterItems(mouseBinds, mx, 0);
      items.push(...mItems);
      for (const m of mItems) {
        maxKbX = Math.max(maxKbX, m.x + (m.w || 1));
        maxKbY = Math.max(maxKbY, m.y + (m.h || 1));
      }
    }
    if (otherBinds.length) {
      const cols = Math.min(6, otherBinds.length);
      const oy = maxKbY ? maxKbY + 0.25 : 0;
      otherBinds.forEach((bind, idx) => {
        items.push({ label: shortLabel(bind), bind, x: idx % cols, y: oy + Math.floor(idx / cols) });
      });
      maxKbX = Math.max(maxKbX, cols);
      maxKbY = oy + Math.ceil(otherBinds.length / cols);
    }
    const statW = Math.max(3, maxKbX);
    items.push({ type: "kps", label: "KPS", x: 0, y: maxKbY + 0.2, w: Math.round((statW / 2) * 50) / 50, h: 0.55 });
    items.push({ type: "total", label: "TOTAL", x: Math.round((statW / 2) * 50) / 50, y: maxKbY + 0.2, w: Math.round((statW / 2) * 50) / 50, h: 0.55 });
    const learned = {
      name: t("learn.name"),
      description: t("learn.desc", { n: keys.length }),
      unit: 64,
      gap: 6,
      trails: true,
      items,
    };
    const fname = `learned-${Date.now().toString(36)}.json`;
    fetch("/api/layouts", {
      method: "POST",
      headers: { "x-filename": fname },
      body: JSON.stringify(learned, null, 2),
    }).then(async (r) => {
      if (!r.ok) return showNotice(t("learn.saveErr"));
      const { id } = await r.json();
      layoutCache.delete(id);
      layouts = await getJSON("/api/layouts");
      renderLayouts();
      const isCreate = creatingOverlay;
      creatingOverlay = false;
      if (isCreate) await addOverlay(id);
      else await useLayout(id);
      showNotice(t("learn.built", { n: keys.length }));
    }).catch(() => {});
  }

  function startLearn() {
    if (learn) return;
    learn = { left: 30, keys: new Map(), timer: null, startedAt: performance.now() };
    $("learn-title").innerHTML = t("learn.title", { sec: 30 });
    $("learn-chips").innerHTML = `<span class="empty">${t("learn.waiting")}</span>`;
    $("learn-modal").hidden = false;
    document.documentElement.classList.add("no-scroll");
    $("learn-finish").focus();
    learn.timer = setInterval(() => {
      if (!learn) return;
      learn.left--;
      $("learn-sec").textContent = String(Math.max(0, learn.left));
      if (learn.left <= 0) stopLearn(true);
    }, 1000);
  }

  function learnEvent(e) {
    if (!learn) return;
    const addBind = (b) => {
      if (!b) return;
      const first = !learn.keys.has(b);
      learn.keys.set(b, (learn.keys.get(b) || 0) + 1);
      if (first) {
        $("learn-chips").querySelector(".empty")?.remove();
        $("learn-chips").append(el("span", { className: "chip", textContent: shortLabel(b) }));
      }
    };
    if (e.t === "key" && e.down) addBind("key:" + e.code);
    else if (e.t === "mouse" && e.down) {
      if (e.btn === "left" && (
        performance.now() - learn.startedAt < 250
        || $("learn-finish")?.matches(":hover")
        || $("learn-cancel")?.matches(":hover")
      )) return;
      addBind("mouse:" + e.btn);
    }
    else if (e.t === "pad" || e.t === "jbtn" || e.t === "jhat") {
      for (const r of ClackMap.translate(e, devices.get(e.id))) {
        if (r.down) addBind(r.key);
      }
    }
  }

  $("layout-learn")?.addEventListener("click", () => {
    $("picker").hidden = true;
    document.documentElement.classList.remove("no-scroll");
    for (const f of $("layouts").querySelectorAll(".layout-thumb")) f.remove();
    startLearn();
  });
  $("learn-finish")?.addEventListener("pointerdown", (ev) => { ev.preventDefault(); stopLearn(true); });
  $("learn-cancel")?.addEventListener("pointerdown", (ev) => { ev.preventDefault(); stopLearn(false); });
  $("learn-modal")?.addEventListener("keydown", (ev) => { if (ev.key === "Escape") stopLearn(false); });

  let pendingDeleteLayout = null;
  function askDeleteLayout(l) {
    pendingDeleteLayout = l;
    $("del-layout-msg").textContent = t("delLayout.msg", { id: l.id });
    $("del-layout-modal").hidden = false;
    $("del-layout-cancel").focus();
  }
  function closeDeleteLayout() {
    pendingDeleteLayout = null;
    $("del-layout-modal").hidden = true;
  }
  $("del-layout-cancel")?.addEventListener("click", closeDeleteLayout);
  $("del-layout-modal")?.addEventListener("click", (ev) => { if (ev.target === $("del-layout-modal")) closeDeleteLayout(); });
  $("del-layout-modal")?.addEventListener("keydown", (ev) => { if (ev.key === "Escape") closeDeleteLayout(); });
  $("del-layout-confirm")?.addEventListener("click", async () => {
    const l = pendingDeleteLayout;
    if (!l) return;
    closeDeleteLayout();
    const res = await fetch(`/api/layouts/${encodeURIComponent(l.id)}`, { method: "DELETE" });
    if (!res.ok) return showNotice(t("notice.deleteLayoutFailed"));
    layoutCache.delete(l.id);
    layouts = await getJSON("/api/layouts");
    if (current?.layout === l.id) {
      const fallback = layouts[0]?.id || "osu";
      await useLayout(fallback);
    }
    renderLayouts();
    showNotice(t("notice.deletedLayout", { id: l.id }));
  });

  $("layout-export")?.addEventListener("click", exportLayout);
  $("layout-import")?.addEventListener("click", () => $("layout-import-file").click());
  $("layout-import-file")?.addEventListener("change", async () => {
    const file = $("layout-import-file").files?.[0];
    $("layout-import-file").value = "";
    if (!file) return;
    const res = await fetch("/api/layouts", {
      method: "POST",
      headers: { "x-filename": file.name },
      body: file,
    });
    if (!res.ok) {
      showNotice(t("notice.importFailed", { err: await res.text() }));
      return;
    }
    const { id } = await res.json();
    layoutCache.delete(id);
    layouts = await getJSON("/api/layouts");
    renderLayouts();
    const isCreate = creatingOverlay;
    creatingOverlay = false;
    closePicker();
    if (isCreate) await addOverlay(id);
    else await useLayout(id);
    showNotice(t("notice.imported", { id }));
  });

  async function sha256Base64(text) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return btoa(String.fromCharCode(...new Uint8Array(buf)));
  }

  function addToObs() {
    const url = $("ov-url").value;
    if (!url) return;
    const sizeMatch = /(\d+)\s*×\s*(\d+)/.exec($("obs-size").textContent || "");
    const width = sizeMatch ? Number(sizeMatch[1]) : 800;
    const height = sizeMatch ? Number(sizeMatch[2]) : 600;
    const inputName = "Clackcast - " + (current?.name || "Overlay");
    const btn = $("ov-obs");
    btn.disabled = true;
    btn.textContent = t("ov.obsConnecting");

    const finish = (ok, msg) => {
      btn.disabled = false;
      btn.textContent = t("ov.addObs");
      if (ok) showNotice(msg || t("obs.added"));
      else openObsHelp(msg);
    };

    let ws;
    let done = false;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      try { ws?.close(); } catch {}
      finish(false, t("obs.unreachable"));
    }, 3000);

    try {
      ws = new WebSocket("ws://127.0.0.1:4455");
    } catch {
      clearTimeout(timer);
      return finish(false, t("obs.connectErr"));
    }

    let reqId = 0;
    const sendReq = (requestType, requestData) => {
      const id = String(++reqId);
      ws.send(JSON.stringify({ op: 6, d: { requestType, requestId: id, requestData } }));
      return id;
    };

    ws.onerror = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      finish(false, t("obs.unreachable"));
    };

    ws.onmessage = async (ev) => {
      if (done) return;
      const msg = JSON.parse(ev.data);
      if (msg.op === 0) {
        let authentication;
        if (msg.d?.authentication) {
          const { challenge, salt } = msg.d.authentication;
          const pw = prompt(t("obs.promptPw")) ?? "";
          const secret = await sha256Base64(pw + salt);
          authentication = await sha256Base64(secret + challenge);
        }
        ws.send(JSON.stringify({ op: 1, d: { rpcVersion: 1, ...(authentication ? { authentication } : {}) } }));
      } else if (msg.op === 2) {
        sendReq("GetCurrentProgramScene", {});
      } else if (msg.op === 7) {
        if (msg.d?.requestType === "GetCurrentProgramScene") {
          const sceneName = msg.d?.responseData?.currentProgramSceneName;
          if (!sceneName) {
            done = true; clearTimeout(timer); ws.close();
            return finish(false, t("obs.noScene"));
          }
          sendReq("CreateInput", {
            sceneName,
            inputName,
            inputKind: "browser_source",
            inputSettings: { url, width, height },
            sceneItemEnabled: true,
          });
        } else if (msg.d?.requestType === "CreateInput") {
          done = true;
          clearTimeout(timer);
          ws.close();
          if (msg.d?.requestStatus?.result) {
            finish(true, t("obs.addedNamed", { name: inputName }));
          } else {
            const code = msg.d?.requestStatus?.code;
            const err = msg.d?.requestStatus?.comment || t("obs.rejected");
            finish(false, code === 601 ? t("obs.exists", { name: inputName }) : t("obs.manualSuffix", { err }));
          }
        }
      }
    };
  }
  $("ov-obs").addEventListener("click", addToObs);

  function renderDesktopBtns(st) {
    const btn = $("ov-desktop");
    const lock = $("ov-desktop-lock");
    if (!btn || !lock) return;
    btn.textContent = t(st?.open ? "ov.desktopClose" : "ov.desktop");
    btn.classList.toggle("on", !!st?.open);
    lock.hidden = !st?.open;
    lock.textContent = t(st?.locked ? "ov.desktopUnlock" : "ov.desktopLock");
    lock.classList.toggle("on", !!st?.locked);
  }
  async function desktopOverlay(action) {
    try {
      const res = await fetch("/api/desktop-overlay", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, overlayId: current?.id }),
      });
      if (res.ok) renderDesktopBtns(await res.json());
    } catch {}
  }
  $("ov-desktop")?.addEventListener("click", () => desktopOverlay("toggle"));
  $("ov-desktop-lock")?.addEventListener("click", () => desktopOverlay("toggle-lock"));
  fetch("/api/desktop-overlay").then((r) => r.ok ? r.json() : null).then((s) => s && renderDesktopBtns(s)).catch(() => {});

  function renderLayouts() {
    // The one in use, shown in the side panel.
    const now = layouts.find((l) => l.id === current.layout);
    const nowInfo = layoutInfo(now);
    $("layout-now").replaceChildren(
      el("span", { textContent: now?.group ? t("panel.layoutVariant", { variant: nowInfo.variant || "" }) : t("panel.layout") }),
      el("strong", { textContent: now ? nowInfo.groupName || nowInfo.name : current.layout }));
    const wrap = $("layouts");
    wrap.innerHTML = "";
    const seen = new Set();
    for (const l of layouts) {
      if (l.group && seen.has(l.group)) continue;
      if (l.group) seen.add(l.group);
      const members = l.group ? layouts.filter((m) => m.group === l.group) : [l];
      const on = members.some((m) => m.id === current.layout);
      const lInfo = layoutInfo(l);
      const btn = el("button", { type: "button", className: "layout-opt" + (on ? " on" : ""), role: "radio", ariaChecked: String(on) },
        el("strong", { textContent: lInfo.groupName || lInfo.name }),
        el("span", { textContent: l.group ? t("picker.stylesNote", { desc: lInfo.description, n: members.length }) : lInfo.description }));
      const last0 = l.group && localStorage.getItem("clackcast.style." + l.group);
      btn.dataset.id = on ? current.layout : members.some((m) => m.id === last0) ? last0 : l.id;
      btn.addEventListener("click", () => {
        const isCreate = creatingOverlay;
        creatingOverlay = false;
        closePicker();
        const last = l.group && localStorage.getItem("clackcast.style." + l.group);
        const pickId = members.some((m) => m.id === last) ? last : l.id;
        if (isCreate) addOverlay(pickId).catch(console.error);
        else if (!on) useLayout(pickId).catch(console.error);
      });
      if (l.custom) {
        const del = el("button", { type: "button", className: "layout-del", textContent: "✕", title: t("picker.deleteTitle", { id: l.id }) });
        del.addEventListener("click", (ev) => {
          ev.stopPropagation();
          askDeleteLayout(l);
        });
        btn.append(del);
      }
      if (!$("picker").hidden) {
        const frame = el("iframe", { className: "layout-thumb", tabIndex: -1, title: "",
          src: `/overlay?layout=${encodeURIComponent(btn.dataset.id)}&fit&nobadge=1` });
        frame.setAttribute("aria-hidden", "true");
        btn.prepend(frame);
      }
      wrap.append(btn);
    }
  }

  function parseHex(str) {
    const m = String(str || "").trim().match(/^#?([0-9a-fA-F]{6})$/);
    return m ? "#" + m[1].toLowerCase() : null;
  }

  function parseHexShort(str) {
    const m = String(str || "").trim().match(/^#?([0-9a-fA-F]{3})$/);
    if (!m) return null;
    const [r, g, b] = m[1].toLowerCase();
    return `#${r}${r}${g}${g}${b}${b}`;
  }

  function colorControl(value, onChange, { id } = {}) {
    const picker = el("input", { ...(id ? { id } : {}), type: "color", value: value || "#000000" });
    const hex = el("input", {
      type: "text",
      className: "color-hex",
      value: picker.value,
      maxLength: 7,
      spellcheck: false,
      ariaLabel: "Hex color",
    });
    picker.addEventListener("input", () => {
      hex.value = picker.value;
      onChange(picker.value);
    });
    hex.addEventListener("input", () => {
      const parsed = parseHex(hex.value);
      if (parsed) {
        picker.value = parsed;
        onChange(parsed);
      }
    });
    hex.addEventListener("change", () => {
      const parsed = parseHex(hex.value) || parseHexShort(hex.value);
      if (parsed) {
        picker.value = parsed;
        hex.value = parsed;
        onChange(parsed);
      } else {
        hex.value = picker.value;
      }
    });
    return el("span", { className: "color-ctrl" }, picker, hex);
  }

  function colorRow(name, key, fallback) {
    const ctrl = colorControl(style()[key] || fallback, (val) => {
      style()[key] = val;
      changed({ redraw: false });
    });
    return el("label", { className: "row" }, el("span", { textContent: name }), ctrl);
  }

  function fontSizeRow(initial, onScale) {
    const slider = el("input", { type: "range", min: 0.5, max: 2, step: 0.05, value: initial });
    const num = el("input", {
      type: "number",
      min: 50,
      max: 200,
      step: 5,
      value: Math.round(initial * 100),
      style: "width:54px;padding:3px 6px;border-radius:6px;border:1px solid var(--line);background:var(--bg);color:var(--text);font:12.5px var(--font);text-align:center",
    });
    const reset = el("button", { type: "button", className: "quiet", textContent: "100%", style: "padding:3px 8px;font-size:12px" });
    const apply = (pct) => {
      const clamped = Math.min(200, Math.max(50, Math.round(pct || 100)));
      const v = clamped / 100;
      slider.value = String(v);
      num.value = String(clamped);
      onScale(v);
    };
    slider.addEventListener("input", () => apply(parseFloat(slider.value) * 100));
    num.addEventListener("input", () => apply(parseFloat(num.value)));
    reset.addEventListener("click", (ev) => { ev.preventDefault(); apply(100); });
    return el("div", { className: "row" },
      el("span", { textContent: t("look.fontSize") }),
      el("span", { style: "display:flex;gap:6px;align-items:center" }, slider, num, el("span", { className: "tag", textContent: "%" }), reset));
  }

  function renderLook() {
    const look = $("look");
    look.innerHTML = "";
    const st = style();
    const theme = layout?.theme || {};

    // Style of the picture (e.g. which guitar).
    const entry = layouts.find((l) => l.id === current.layout);
    if (entry?.group) {
      const entryInfo = layoutInfo(entry);
      const pickStyle = el("select", {}, ...layouts.filter((l) => l.group === entry.group)
        .map((l) => {
          const mInfo = layoutInfo(l);
          return el("option", { value: l.id, textContent: mInfo.variant || mInfo.name });
        }));
      pickStyle.value = current.layout;
      pickStyle.addEventListener("change", () => useLayout(pickStyle.value).catch(console.error));
      look.append(el("label", { className: "row" }, el("span", { textContent: t("look.styleLabel", { group: entryInfo.groupName || t("look.picture") }) }), pickStyle));
    }

    if (layout?.flippable) {
      look.append(toggle(t("look.flip"), !!st.flip, (on) => {
        st.flip = on || undefined;
        changed();
      }));
    }

    if (layout?.art) look.append(colorRow(t("look.controllerColor"), "body", theme.body || DEFAULTS.body));
    look.append(colorRow(t("look.pressedColor"), "accent", theme.accent || DEFAULTS.accent));
    if (!layout?.art) look.append(colorRow(t("look.keyColor"), "cap", DEFAULTS.cap));

    const alpha = el("input", { type: "range", min: 0, max: 1, step: 0.02, value: st.capAlpha ?? DEFAULTS.capAlpha });
    alpha.addEventListener("input", () => {
      st.capAlpha = parseFloat(alpha.value);
      changed({ redraw: false });
    });
    if (!layout?.art) look.append(el("label", { className: "row" }, el("span", { textContent: t("look.keyOpacity") }), alpha));
    look.append(colorRow(t("look.textColor"), "text", DEFAULTS.text));

    const bgMode = el("select", {},
      el("option", { value: "none", textContent: t("look.bgNone") }),
      el("option", { value: "color", textContent: t("look.bgColor") }));
    bgMode.value = st.bg ? "color" : "none";
    bgMode.addEventListener("change", () => {
      st.bg = bgMode.value === "color" ? st.lastBg || DEFAULTS.bg : null;
      changed();
    });
    look.append(el("label", { className: "row" }, el("span", { textContent: t("look.background") }), bgMode));
    if (st.bg) {
      const bg = colorControl(st.bg, (val) => {
        st.bg = st.lastBg = val;
        changed({ redraw: false });
      });
      look.append(el("label", { className: "row sub" }, el("span", { textContent: t("look.bgPick") }), bg));
    }

    // Key style & typography -> #keystyle-panel
    const ksPanel = $("keystyle-panel");
    const ksBox = $("keystyle");
    ksBox.innerHTML = "";
    ksPanel.hidden = false;
    if (!layout?.art) {
      const keyAngleSel = el("select", {},
        el("option", { value: "flat", textContent: t("look.keyAngleStraight") }),
        el("option", { value: "keycap", textContent: t("look.keyStyleKeycap") }),
        el("option", { value: "iso-l", textContent: t("look.keyStyleIsoL") }),
        el("option", { value: "iso-r", textContent: t("look.keyStyleIsoR") }));
      const curAngle = st.keyAngle || (["keycap", "iso-l", "iso-r"].includes(st.keyStyle) ? st.keyStyle : "flat");
      keyAngleSel.value = ["keycap", "iso-l", "iso-r"].includes(curAngle) ? curAngle : "flat";
      keyAngleSel.addEventListener("change", () => {
        st.keyAngle = keyAngleSel.value === "flat" ? undefined : keyAngleSel.value;
        if (["keycap", "iso-l", "iso-r"].includes(st.keyStyle)) delete st.keyStyle;
        changed({ redraw: false });
      });
      ksBox.append(el("label", { className: "row" }, el("span", { textContent: t("look.keyAngle") }), keyAngleSel));

      const keyStyleSel = el("select", {},
        el("option", { value: "flat", textContent: t("look.keyStyleFlat") }),
        el("option", { value: "pudding", textContent: t("look.keyStylePudding") }),
        el("option", { value: "glass", textContent: t("look.keyStyleGlass") }),
        el("option", { value: "neon", textContent: t("look.keyStyleNeon") }),
        el("option", { value: "pixel", textContent: t("look.keyStylePixel") }));
      keyStyleSel.value = ["pudding", "glass", "neon", "pixel"].includes(st.keyStyle) ? st.keyStyle : "flat";
      keyStyleSel.addEventListener("change", () => {
        st.keyStyle = keyStyleSel.value === "flat" ? undefined : keyStyleSel.value;
        changed();
      });
      ksBox.append(el("label", { className: "row" }, el("span", { textContent: t("look.keyStyle") }), keyStyleSel));
      if (st.keyStyle === "pudding") {
        const pcWrap = el("span", { style: "display:flex;gap:8px;align-items:center" });
        const addReset = () => {
          if (pcWrap.querySelector(".link")) return;
          const rst = el("button", { type: "button", className: "link", textContent: t("item.reset") });
          rst.addEventListener("click", () => {
            delete st.puddingColor;
            changed();
          });
          pcWrap.append(rst);
        };
        const pc = colorControl(st.puddingColor || st.accent || theme.accent || DEFAULTS.accent, (val) => {
          st.puddingColor = val;
          changed({ redraw: false });
          addReset();
        });
        pcWrap.append(pc);
        if (st.puddingColor) addReset();
        ksBox.append(el("div", { className: "row sub" }, el("span", { textContent: t("look.puddingColor") }), pcWrap));
      }
      ksBox.append(toggle(t("look.moldedLegend"), !!st.moldedLegend, (on) => {
        st.moldedLegend = on || undefined;
        changed({ redraw: false });
      }));
      ksBox.append(toggle(t("look.tapRipple"), !!st.tapRipple, (on) => {
        st.tapRipple = on || undefined;
        changed({ redraw: false });
      }));
    }

    ksBox.append(fontSizeRow(st.fontScale ?? 1, (v) => {
      st.fontScale = Math.abs(v - 1) < 0.01 ? undefined : v;
      changed({ redraw: false });
    }));

    const GOOGLE_FONTS = [
      "Inter", "Space Grotesk", "Outfit", "Plus Jakarta Sans", "Poppins", "Montserrat", "Roboto",
      "JetBrains Mono", "Fira Code", "Space Mono", "IBM Plex Mono",
      "Press Start 2P", "Silkscreen", "VT323", "Pixelify Sans",
      "Orbitron", "Rajdhani", "Chakra Petch", "Audiowide", "Syne",
      "Bebas Neue", "Oswald", "Anton", "Bangers", "Fredoka", "Rubik", "Nunito", "Comfortaa",
    ];
    if (st.keyStyle !== "pixel") {
      const isPresetFont = !st.font || GOOGLE_FONTS.includes(st.font);
      const dd = el("div", { className: "font-dd" });
      const labelSpan = el("span", { textContent: isPresetFont ? (st.font || t("look.fontDefault")) : t("look.fontDefault") });
      const chev = el("span", { textContent: "▾", style: "color:var(--muted);font-size:12px;flex-shrink:0" });
      const btn = el("button", { type: "button", className: "font-dd-btn", ariaExpanded: "false" }, labelSpan, chev);
      let menu = null;
      const customIn = el("input", {
        type: "text",
        placeholder: t("look.fontCustom"),
        value: !isPresetFont ? st.font : "",
        style: "min-width:140px;flex:1",
      });
      const closeMenu = () => {
        if (!menu) return;
        menu.remove();
        menu = null;
        btn.setAttribute("aria-expanded", "false");
        document.removeEventListener("pointerdown", onDocDown, true);
        document.removeEventListener("keydown", onKey, true);
      };
      const onDocDown = (ev) => {
        if (menu && !menu.contains(ev.target) && !btn.contains(ev.target)) closeMenu();
      };
      const onKey = (ev) => {
        if (ev.key === "Escape") closeMenu();
      };
      const pickPreset = (name) => {
        const clean = (name || "").trim();
        st.font = clean || undefined;
        customIn.value = "";
        labelSpan.textContent = clean || t("look.fontDefault");
        changed({ redraw: false });
        closeMenu();
      };
      btn.addEventListener("click", () => {
        if (menu) return closeMenu();
        menu = el("div", { className: "font-dd-menu" });
        const search = el("input", { type: "search", className: "font-dd-search", placeholder: t("look.fontSearch") });
        const list = el("div", { className: "font-dd-list" });
        const drawOpts = () => {
          list.innerHTML = "";
          const q = search.value.trim().toLowerCase();
          if (!q || t("look.fontDefault").toLowerCase().includes(q)) {
            const b = el("button", { type: "button", className: "font-dd-opt" + (!st.font ? " on" : ""), textContent: t("look.fontDefault") });
            b.addEventListener("click", () => pickPreset(""));
            list.append(b);
          }
          for (const f of GOOGLE_FONTS) {
            if (q && !f.toLowerCase().includes(q)) continue;
            const b = el("button", { type: "button", className: "font-dd-opt" + (st.font === f ? " on" : ""), textContent: f });
            b.addEventListener("click", () => pickPreset(f));
            list.append(b);
          }
        };
        search.addEventListener("input", drawOpts);
        search.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter") {
            ev.preventDefault();
            const first = list.querySelector(".font-dd-opt");
            if (first) first.click();
          }
        });
        drawOpts();
        menu.append(search, list);
        dd.append(menu);
        const r = btn.getBoundingClientRect();
        if (r.bottom + 265 > innerHeight && r.top > 265) menu.classList.add("up");
        btn.setAttribute("aria-expanded", "true");
        search.focus();
        document.addEventListener("pointerdown", onDocDown, true);
        document.addEventListener("keydown", onKey, true);
      });
      dd.append(btn);

      const applyBtn = el("button", { type: "button", className: "quiet", textContent: t("look.fontApply") });
      const applyCustom = () => {
        const clean = customIn.value.trim();
        st.font = clean || undefined;
        labelSpan.textContent = !clean || GOOGLE_FONTS.includes(clean) ? (clean || t("look.fontDefault")) : t("look.fontDefault");
        changed({ redraw: false });
      };
      applyBtn.addEventListener("click", applyCustom);
      customIn.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") { ev.preventDefault(); applyCustom(); }
      });

      ksBox.append(
        el("div", { className: "row" }, el("span", { textContent: t("look.font") }), dd),
        el("div", { className: "row" },
          el("span", { textContent: t("look.fontOverride") }),
          el("span", { className: "font-custom" }, customIn, applyBtn)),
      );
    }

    // Key trails -> #trails-panel
    const trailsPanel = $("trails-panel");
    const trailsBox = $("trails");
    trailsBox.innerHTML = "";
    const canTrails = (!layout?.art || typeof layout?.trails === "boolean") && !st.art;
    trailsPanel.hidden = !canTrails;
    if (canTrails) {
      const on = typeof st.trails === "boolean" ? st.trails : !!layout?.trails;
      trailsBox.append(toggle(t("trails.toggle"), on, (v) => {
        st.trails = v;
        changed();
        renderLook();
      }));
      if (on) {
        const slider = (name, key, min, max, step, fallback) => {
          const input = el("input", { type: "range", min, max, step, value: st[key] ?? fallback });
          input.addEventListener("input", () => {
            st[key] = parseFloat(input.value);
            changed();
          });
          return el("label", { className: "row sub" }, el("span", { textContent: name }), input);
        };
        trailsBox.append(slider(t("trails.length"), "trailLength", 1, 10, 0.5, layout?.trailLength ?? 4));
        trailsBox.append(slider(t("trails.speed"), "trailSpeed", 1, 15, 0.5, 5));
        const tDir = el("select", {},
          el("option", { value: "up", textContent: t("trails.up") }),
          el("option", { value: "down", textContent: t("trails.down") }),
          el("option", { value: "left", textContent: t("trails.left") }),
          el("option", { value: "right", textContent: t("trails.right") }));
        tDir.value = st.trailDir || layout?.trailDir || "up";
        tDir.addEventListener("change", () => {
          st.trailDir = tDir.value === (layout?.trailDir || "up") ? undefined : tDir.value;
          changed();
        });
        trailsBox.append(el("label", { className: "row sub" }, el("span", { textContent: t("trails.dir") }), tDir));
        const tShape = el("select", {},
          el("option", { value: "pill", textContent: t("trails.pill") }),
          el("option", { value: "bar", textContent: t("trails.bar") }));
        tShape.value = st.trailShape || layout?.trailShape || "pill";
        tShape.addEventListener("change", () => {
          st.trailShape = tShape.value === (layout?.trailShape || "pill") ? undefined : tShape.value;
          changed({ redraw: false });
        });
        trailsBox.append(el("label", { className: "row sub" }, el("span", { textContent: t("trails.shape") }), tShape));
        const tcWrap = el("span", { style: "display:flex;gap:8px;align-items:center" });
        const addAuto = () => {
          if (tcWrap.querySelector(".link")) return;
          const auto = el("button", { type: "button", className: "link", textContent: t("trails.matchKey") });
          auto.addEventListener("click", () => {
            delete st.trailColor;
            changed({ redraw: false });
            renderLook();
          });
          tcWrap.append(auto);
        };
        const tc = colorControl(st.trailColor || st.accent || theme.accent || DEFAULTS.accent, (val) => {
          st.trailColor = val;
          changed({ redraw: false });
          addAuto();
        });
        tcWrap.append(tc);
        if (st.trailColor) addAuto();
        trailsBox.append(el("div", { className: "row sub" }, el("span", { textContent: t("trails.color") }), tcWrap));
      }
    }

    const usesController = (layout?.items || []).some((i) => i.label && typeof i.label === "object");
    if (usesController) {
      const brand = el("select", {},
        el("option", { value: "auto", textContent: t("look.brandAuto") }),
        el("option", { value: "xbox", textContent: "Xbox" }),
        el("option", { value: "ps", textContent: "PlayStation" }),
        el("option", { value: "switch", textContent: "Nintendo" }));
      brand.value = current.brand || "auto";
      brand.addEventListener("change", () => {
        current.brand = brand.value;
        changed({ redraw: false });
      });
      look.append(el("label", { className: "row" }, el("span", { textContent: t("look.buttonLabels") }), brand));
    }

    const skinBox = $("skin");
    skinBox.innerHTML = "";
    const cleanupArt = (oldSrc) => {
      if (!oldSrc || !oldSrc.startsWith("/art/")) return;
      const usedElsewhere = overlays.some((o) => o.id !== current.id && o.style?.art === oldSrc);
      if (!usedElsewhere) {
        fetch("/api/art/" + encodeURIComponent(oldSrc.slice(5)), { method: "DELETE" }).catch(() => {});
      }
    };

    const fileInput = el("input", { type: "file", accept: ".png,.webp,.jpg,.jpeg,.svg", hidden: true });
    fileInput.addEventListener("change", async () => {
      const file = fileInput.files?.[0];
      fileInput.value = "";
      if (!file) return;
      const isSvg = file.type === "image/svg+xml" || /\.svg$/i.test(file.name);
      const body = isSvg ? file : await openSkinCropper(file);
      if (!body) return;
      const outName = isSvg ? file.name : ((file.name.replace(/\.[^.]+$/, "") || "skin") + ".png");
      const res = await fetch("/api/art", {
        method: "POST",
        headers: { "x-filename": outName },
        body,
      });
      if (res.ok) {
        const data = await res.json();
        const prev = st.art;
        st.art = data.src;
        if (prev && prev !== st.art) cleanupArt(prev);
        changed();
      }
    });
    const pickImg = el("button", { type: "button", className: "btn", textContent: st.art ? t("skin.change") : t("skin.upload") });
    pickImg.addEventListener("click", () => fileInput.click());
    const dlTpl = el("button", {
      type: "button",
      className: "quiet",
      textContent: t("skin.template"),
      title: t("skin.templateTitle"),
    });
    dlTpl.addEventListener("click", () => downloadSkinTemplate().catch(console.error));
    const imgControls = el("span", { style: "display:flex;gap:6px;align-items:center;flex-wrap:wrap" }, fileInput, pickImg, dlTpl);
    if (st.art) {
      const clearImg = el("button", { type: "button", className: "link", textContent: t("skin.clear") });
      clearImg.addEventListener("click", () => {
        const prev = st.art;
        delete st.art;
        cleanupArt(prev);
        changed();
      });
      imgControls.append(clearImg);
    }
    skinBox.append(el("div", { className: "row" }, el("span", { textContent: t("skin.image") }), imgControls));

    // One sheet for the whole controller: body + every piece.
    if (layout?.art?.src) {
      const sheetInput = el("input", { type: "file", accept: ".png,.webp,.jpg,.jpeg", hidden: true });
      const upSheet = el("button", { type: "button", className: "btn", textContent: t("sheet.upload") });
      const dlSheet = el("button", { type: "button", className: "quiet", textContent: t("sheet.download"), title: t("sheet.downloadTitle") });
      const busy = async (fn) => {
        upSheet.disabled = dlSheet.disabled = true;
        try { await fn(); } catch (e) { console.error(e); } finally { upSheet.disabled = dlSheet.disabled = false; }
      };
      sheetInput.addEventListener("change", () => {
        const file = sheetInput.files?.[0];
        sheetInput.value = "";
        if (file) busy(() => applySkinSheet(file));
      });
      upSheet.addEventListener("click", () => sheetInput.click());
      dlSheet.addEventListener("click", () => busy(downloadSkinSheet));
      const aiPrompt = el("button", { type: "button", className: "quiet", textContent: t("sheet.aiPrompt"), title: t("sheet.aiPromptTitle") });
      aiPrompt.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(sheetPrompt());
          showNotice(t("sheet.aiCopied"));
        } catch {
          window.prompt(t("sheet.aiPrompt"), sheetPrompt());
        }
      });
      skinBox.append(el("div", { className: "row" }, el("span", { textContent: t("sheet.title") }),
        el("span", { style: "display:flex;gap:6px;align-items:center;flex-wrap:wrap" }, sheetInput, upSheet, dlSheet, aiPrompt)));
    }

    const hideRest = el("input", { type: "checkbox", checked: !!st.hideRest });
    hideRest.addEventListener("change", () => {
      st.hideRest = hideRest.checked || undefined;
      changed({ redraw: false });
    });
    skinBox.append(el("label", { className: "row" }, el("span", { textContent: t("skin.hideRest") }), hideRest));

    if (Object.keys(st).some((k) => st[k] != null) || current.brand) {
      const reset = el("button", { type: "button", className: "quiet", textContent: t("look.reset") });
      reset.addEventListener("click", () => {
        const prev = st.art;
        current.style = {};
        delete current.brand;
        cleanupArt(prev);
        changed();
      });
      look.append(reset);
    }
  }

  // The SVG outline of a piece (button, stick, trigger...) in a vbW x vbH box:
  // shapeOf(item, vbW, vbH)(fill, stroke). Used by the templates, the cropper
  // and the skin sheet.
  function shapeOf(item, vbW, vbH) {
    const shp = item.shape || "";
    const isCircle = item.type === "stick" || shp === "round" || shp === "drum-pad" || shp === "cymbal";
    const bumperL = [[94, 18], [68, 20], [44, 28], [24, 43], [12, 65], [6, 92], [14, 91], [42, 77], [66, 74], [83, 75], [86, 68], [93, 26]];
    const bumperR = [[6, 18], [32, 20], [56, 28], [76, 43], [88, 65], [94, 92], [86, 91], [58, 77], [34, 74], [17, 75], [14, 68], [7, 26]];
    const triggerPts = [[6, 12], [28, 16], [50, 17], [72, 16], [94, 12], [93, 24], [83, 64], [73, 80], [62, 89], [50, 92], [38, 89], [27, 80], [17, 64], [7, 24]];
    const ps5Touchpad = [[1, 22], [3, 12], [10, 7], [30, 3], [50, 2], [70, 3], [90, 7], [97, 12], [99, 22], [89, 88], [85, 96], [78, 99], [22, 99], [15, 96], [11, 88]];
    const polyMap = {
      "ps-dpad-up": [[16, 0], [84, 0], [96, 16], [96, 54], [50, 100], [4, 54], [4, 16]],
      "ps-dpad-down": [[50, 0], [96, 46], [96, 84], [84, 100], [16, 100], [4, 84], [4, 46]],
      "ps-dpad-left": [[0, 16], [16, 4], [54, 4], [100, 50], [54, 96], [16, 96], [0, 84]],
      "ps-dpad-right": [[0, 50], [46, 4], [84, 4], [100, 16], [100, 84], [84, 96], [46, 96]],
      "ps5-touchpad": ps5Touchpad,
      "pedal": [[12, 0], [88, 0], [100, 88], [88, 100], [12, 100], [0, 88]],
      "ps-bumper-l": bumperL,
      "ps-bumper-r": bumperR,
      "xbox-bumper-l": XBOX_BUMPER_L,
      "xbox-bumper-r": XBOX_BUMPER_R,
      "trigger": triggerPts,
      "ps-trigger-l": triggerPts,
      "ps-trigger-r": triggerPts,
      "xbox-trigger-l": triggerPts,
      "xbox-trigger-r": triggerPts,
    };
    const roundCornersPath = (tl, tr, br, bl) => {
      const w = vbW, h = vbH;
      const c = (v) => Math.min(w / 2, h / 2, Math.max(0, v));
      const [rTL, rTR, rBR, rBL] = [c(tl), c(tr), c(br), c(bl)];
      return `M ${rTL} 0 H ${w - rTR} Q ${w} 0 ${w} ${rTR} V ${h - rBR} Q ${w} ${h} ${w - rBR} ${h} H ${rBL} Q 0 ${h} 0 ${h - rBL} V ${rTL} Q 0 0 ${rTL} 0 Z`;
    };
    const cornerMap = {
      "dpad-up": [28, 28, 12, 12],
      "dpad-down": [12, 12, 28, 28],
      "dpad-left": [28, 12, 12, 28],
      "dpad-right": [12, 28, 28, 12],
      "xbox-dpad-up": [28, 28, 0, 0],
      "xbox-dpad-down": [0, 0, 28, 28],
      "xbox-dpad-left": [28, 0, 0, 28],
      "xbox-dpad-right": [0, 28, 28, 0],
      "mouse-left": [vbW * 0.46, 20, 12, 12],
      "mouse-right": [20, vbW * 0.46, 12, 12],
      "mouse-wheel": [vbW / 2, vbW / 2, vbW / 2, vbW / 2],
      "mouse-side": [24, 12, 12, 24],
      "mouse-palm": [16, 16, vbW * 0.44, vbW * 0.44],
      "bumper": [24, 24, 12, 12],
      "ps-bumper-l": [34, 16, 16, 56],
      "ps-bumper-r": [16, 34, 56, 16],
      "xbox-bumper-l": [vbW * 0.35, 16, 14, 34],
      "xbox-bumper-r": [16, vbW * 0.35, 34, 14],
      "trigger": [16, 16, vbW * 0.48, vbW * 0.48],
      "ps-trigger-l": [16, 16, vbW * 0.48, vbW * 0.48],
      "ps-trigger-r": [16, 16, vbW * 0.48, vbW * 0.48],
      "xbox-trigger-l": [16, 16, vbW * 0.46, vbW * 0.52],
      "xbox-trigger-r": [16, 16, vbW * 0.52, vbW * 0.46],
    };
    return (fill, stroke) => {
      const attrs = stroke
        ? `fill="none" stroke="${stroke}" stroke-width="3" vector-effect="non-scaling-stroke"`
        : `fill="${fill}"`;
      if (isCircle) {
        const rx = (vbW / 2).toFixed(1), ry = (vbH / 2).toFixed(1);
        return `<ellipse cx="${rx}" cy="${ry}" rx="${rx}" ry="${ry}" ${attrs}/>`;
      }
      if (polyMap[shp]) {
        const pts = polyMap[shp].map(([px, py]) => `${((px / 100) * vbW).toFixed(1)},${((py / 100) * vbH).toFixed(1)}`).join(" ");
        return `<polygon points="${pts}" ${attrs}/>`;
      }
      if (cornerMap[shp]) {
        return `<path d="${roundCornersPath(...cornerMap[shp])}" ${attrs}/>`;
      }
      const r = shp === "pill" || shp.includes("bumper") || shp.includes("trigger")
        ? Math.min(vbW, vbH) * 0.45
        : Math.min(vbW, vbH) * 0.16;
      return `<rect x="0" y="0" width="${vbW}" height="${vbH}" rx="${r.toFixed(1)}" ${attrs}/>`;
    };
  }

  // Save a PNG the user downloads: a save dialog when the web view has one,
  // otherwise the app writes it to the templates folder and offers to show it.
  async function savePng(blob, filename) {
    const revealLabel = () => {
      const ua = navigator.platform || navigator.userAgent || "";
      if (/Mac/i.test(ua)) return t("skin.showFinder");
      if (/Win/i.test(ua)) return t("skin.showExplorer");
      return t("skin.showFiles");
    };
    const revealBtn = (filePath) => ({
      label: revealLabel(),
      onClick: () => fetch("/api/reveal", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ path: filePath }),
      }).catch(() => {}),
    });
    if (window.showSaveFilePicker) {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: filename,
          types: [{ description: "PNG template", accept: { "image/png": [".png"] } }],
        });
        const w = await handle.createWritable();
        await w.write(blob);
        await w.close();
        showNotice(t("skin.templateSaved", { path: handle.name || filename }));
        return;
      } catch (e) {
        if (e?.name === "AbortError") return;
      }
    }
    const res = await fetch("/api/templates", {
      method: "POST",
      headers: { "x-filename": filename },
      body: blob,
    });
    if (res.ok) {
      const { path } = await res.json();
      showNotice(t("skin.templateSaved", { path }), revealBtn(path));
    }
  }

  // ---------- skin sheet ----------
  // One PNG with the controller's body and every piece (buttons, sticks,
  // triggers, bumpers, the Xbox D-pad as one) in its own box. The user paints
  // it and uploads it back: each box becomes that piece's picture. The boxes
  // come from the layout, so the same layout always gives the same sheet.
  const SHEET = { bodyPx: 160, piecePx: 240, pad: 48, gap: 40, labelH: 40, colW: 980, headH: 370, mark: 64, markInset: 20, codeCell: 26, codeGap: 40 };
  // Instructions printed on the sheet for AI image tools (English: what they read best).
  const SHEET_AI_LINES = [
    "FOR AI IMAGE TOOLS: paint a design inside every light gray shape (body, buttons, sticks, triggers, bumpers, D-pad).",
    "Keep every shape exactly where it is, same size and outline. Paint only inside the shapes; leave the dark background dark.",
    "The darker spots inside the body are where the separate pieces sit on top: do NOT draw buttons, sticks or rings there, just continue the body design.",
    "Keep the 4 green corner squares, the black-and-white strip at the bottom, the labels and the 3:2 sheet as they are. Do not crop, zoom, rotate or add text or new shapes.",
  ];

  function sheetLabel(base, ed) {
    const label = typeof ed.label === "string" ? ed.label : base.label;
    const text = label && typeof label === "object"
      ? (label[current.brand] ?? label.default ?? label.xbox ?? "")
      : (label ?? "");
    // Buttons drawn with a symbol (⧉ ≡ ↑) or nothing get their name.
    const b0 = typeof ed.bind === "string" ? ed.bind : Array.isArray(base.bind) ? base.bind[0] : base.bind;
    const names = (layout?.brand === "ps" || current.brand === "ps")
      ? { back: "Create", start: "Options", misc1: "Mute", guide: "PS", touchpad: "Touchpad" }
      : { back: "View", start: "Menu", misc1: "Share", guide: "Home" };
    Object.assign(names, { dpup: "D-pad ↑", dpdown: "D-pad ↓", dpleft: "D-pad ←", dpright: "D-pad →" });
    const named = names[/^pad:(\w+)$/.exec(b0 || "")?.[1]];
    if (named && !/[\p{L}\p{N}]/u.test(text)) return text ? `${text} ${named}` : named;
    if (text) return text;
    if ((base.type || "button") === "stick") return /right/.test(base.bind || "") ? "R stick" : "L stick";
    const b = typeof ed.bind === "string" ? ed.bind : Array.isArray(base.bind) ? base.bind[0] : base.bind;
    return b ? prettyBind(b) : "";
  }

  function sheetPieces() {
    const out = [];
    const items = allItems();
    const dpad = dpadDisc(items.find((it) => /^xbox-dpad-/.test(it.shape || "")));
    let dpadDone = false;
    items.forEach((base, i) => {
      const ed = editOf(i);
      if (ed.hidden) return;
      const type = base.type || "button";
      if (!["button", "stick", "bar"].includes(type)) return;
      if (dpad && /^xbox-dpad-/.test(base.shape || "")) {
        if (!dpadDone) out.push({ key: "dpad", name: t("sheet.dpad"), item: { type: "button", shape: "round", w: dpad.d, h: dpad.d } });
        dpadDone = true;
        return;
      }
      const it = { ...base };
      if (typeof ed.w === "number") it.w = ed.w;
      if (typeof ed.h === "number") it.h = ed.h;
      if (typeof ed.shape === "string") it.shape = ed.shape;
      let w = it.w || 1, h = it.h || 1;
      // A stick's picture goes on its thumb cap.
      if (type === "stick" && it.thumb > 0 && it.thumb < 1) { w *= it.thumb; h *= it.thumb; }
      out.push({ key: "i" + i, index: i, name: sheetLabel(base, ed), item: { ...it, w, h } });
    });
    return out;
  }

  // The layout's art as SVG shapes: shapes(fill) for the silhouette, outline for the guide line.
  async function artShapes() {
    const res = await fetch(layout.art.src);
    if (!res.ok) throw new Error("art");
    const doc = new DOMParser().parseFromString(await res.text(), "image/svg+xml");
    const root = doc.documentElement;
    const vb = (root.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);
    const w = layout.art.w || 10, h = layout.art.h || 7.4;
    const vbW = vb.length === 4 && vb[2] > 0 ? vb[2] : Math.round(w * 100);
    const vbH = vb.length === 4 && vb[3] > 0 ? vb[3] : Math.round(h * 100);
    const tags = new Set(["path", "circle", "rect", "ellipse", "polygon", "polyline", "line"]);
    const collect = (node, color, outline) => {
      let out = "";
      for (const ch of node.children) {
        const tag = ch.tagName.toLowerCase();
        if (tag === "defs") continue;
        const cls = ch.getAttribute("class") || "";
        if (cls.includes("detail") || cls.includes("lightbar-line") || cls.includes("seam")) continue;
        if (tag === "g") {
          const inner = collect(ch, color, outline);
          const tr = ch.getAttribute("transform");
          out += tr && inner ? `<g transform="${tr.replace(/"/g, "&quot;")}">${inner}</g>` : inner;
          continue;
        }
        if (!tags.has(tag)) continue;
        const c = ch.cloneNode(true);
        c.removeAttribute("class");
        c.removeAttribute("style");
        c.removeAttribute("clip-path");
        const none = ch.getAttribute("fill") === "none";
        if (outline) {
          const isBody = cls.includes("body") || cls.includes("neck") || cls.includes("guard");
          if (!isBody && !(none && ch.getAttribute("stroke"))) continue;
          c.setAttribute("fill", "none");
          c.setAttribute("stroke", "#c26bff");
          c.setAttribute("stroke-width", none ? ch.getAttribute("stroke-width") || "4" : "3");
          c.setAttribute("vector-effect", "non-scaling-stroke");
        } else if (none) {
          c.setAttribute("fill", "none");
          c.setAttribute("stroke", color);
        } else {
          c.setAttribute("fill", color);
          if (cls.includes("binding")) c.setAttribute("stroke", color);
          else c.removeAttribute("stroke");
        }
        out += c.outerHTML;
      }
      return out;
    };
    return { w, h, vbW, vbH, shapes: (color) => collect(root, color, false), outline: collect(root, null, true) };
  }

  // Each of the 12 bits as a pair of squares (white-black = 1, black-white = 0),
  // so a strip that was painted over reads as unreadable, not as another code.
  function sheetCodeBits(code) {
    const bits = [];
    for (let i = 11; i >= 0; i--) {
      const b = (code >> i) & 1;
      bits.push(b, 1 - b);
    }
    return bits;
  }
  // Reads the strip in the uploaded picture, measured from the bottom-left
  // mark with the mark's own size as the ruler (works even for a sheet made
  // for another arrangement): the code, or null if unreadable.
  function readSheetCode(img, fit) {
    const { mark, codeCell: cell, codeGap: gap } = SHEET;
    const c = document.createElement("canvas");
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const u = fit.unit, bl = fit.marks[2];
    const r = Math.max(1, Math.round(cell * u * 0.2));
    const lum = (i) => {
      const px = Math.round(bl.x + (mark / 2 + gap + (i + 0.5) * cell) * u), py = Math.round(bl.y);
      const d = ctx.getImageData(px - r, py - r, r * 2, r * 2).data;
      let sum = 0;
      for (let k = 0; k < d.length; k += 4) sum += d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11;
      return sum / (d.length / 4);
    };
    let code = 0;
    for (let i = 0; i < 24; i += 2) {
      const a = lum(i), b = lum(i + 1);
      if (Math.abs(a - b) < 60) return null;
      code = (code << 1) | (a > b ? 1 : 0);
    }
    return code;
  }

  async function sheetPlan() {
    const art = await artShapes();
    const { pad, gap, labelH, headH, bodyPx, piecePx } = SHEET;
    const bw = Math.round(art.w * bodyPx), bh = Math.round(art.h * bodyPx);
    const slots = [{ key: "body", name: t("sheet.body"), x: pad, y: headH, w: bw, h: bh }];
    const pieces = sheetPieces();
    const sizes = pieces.map((p) => [Math.max(24, Math.round(p.item.w * piecePx)), Math.max(24, Math.round(p.item.h * piecePx))]);
    const colW = Math.max(SHEET.colW, ...sizes.map(([w]) => w));
    const x0 = pad + bw + gap * 2;
    let x = x0, y = headH, rowH = 0;
    pieces.forEach((p, n) => {
      const [w, h] = sizes[n];
      if (x > x0 && x + w > x0 + colW) {
        x = x0;
        y += rowH + labelH + gap;
        rowH = 0;
      }
      slots.push({ ...p, x, y, w, h });
      x += w + gap;
      rowH = Math.max(rowH, h);
    });
    let W = x0 + colW + pad;
    let H = Math.max(headH + bh + labelH, y + rowH + labelH) + pad;
    // 3:2 like AI image tools make (1536x1024...), content centered below the header.
    if (W / H < 1.5) {
      const nw = Math.ceil(H * 1.5), dx = Math.round((nw - W) / 2);
      for (const sl of slots) sl.x += dx;
      W = nw;
    } else {
      const nh = Math.ceil(W / 1.5), dy = Math.round((nh - H) / 2);
      for (const sl of slots) sl.y += dy;
      H = nh;
    }
    // Corner marks: on upload they show where the sheet went if a tool resized it.
    const m = SHEET.markInset, M = SHEET.mark;
    const marks = [[m, m], [W - m - M, m], [m, H - m - M], [W - m - M, H - m - M]].map(([mx, my]) => ({ x: mx, y: my, cx: mx + M / 2, cy: my + M / 2 }));
    // A 12-bit fingerprint of where the boxes are, printed as a strip of
    // squares: on upload a sheet made for another arrangement is refused.
    let hash = 2166136261;
    for (const c of JSON.stringify([current.layout, W, H, slots.map((sl) => [sl.key, sl.x, sl.y, sl.w, sl.h])])) {
      hash = Math.imul(hash ^ c.charCodeAt(0), 16777619) >>> 0;
    }
    const code = (hash ^ (hash >>> 12) ^ (hash >>> 24)) & 0xfff;
    const cell = SHEET.codeCell, bits = sheetCodeBits(code);
    // Next to the bottom-left mark, so it is found from that mark alone.
    const strip = { x: m + M + SHEET.codeGap, y: H - m - M / 2 - cell / 2, cell, bits };
    return { W, H, art, slots, marks, code, strip };
  }

  // Where each piece sits on the body, drawn as darker spots in the body box
  // (so a painter or an AI tool knows not to draw buttons there).
  function sheetFootprints(slot, art) {
    const ax = layout.art.x || 0, ay = layout.art.y || 0;
    const kx = slot.w / art.w, ky = slot.h / art.h;
    let out = "";
    const items = allItems();
    // The joined Xbox D-pad sits as one round piece.
    const dpad = dpadDisc(items.find((it) => /^xbox-dpad-/.test(it.shape || "")));
    if (dpad) {
      const r = (dpad.d / 2) * kx;
      out += `<ellipse cx="${(slot.x + (dpad.cx - ax) * kx).toFixed(1)}" cy="${(slot.y + (dpad.cy - ay) * ky).toFixed(1)}" rx="${r.toFixed(1)}" ry="${((dpad.d / 2) * ky).toFixed(1)}" fill="#8d8999" stroke="rgba(20,19,25,0.55)" stroke-width="3"/>`;
    }
    items.forEach((base, i) => {
      const ed = editOf(i);
      const type = base.type || "button";
      if (ed.hidden || !["button", "stick", "bar"].includes(type)) return;
      if (dpad && /^xbox-dpad-/.test(base.shape || "")) return;
      const it = { ...base, ...placed(i) };
      if (typeof ed.w === "number") it.w = ed.w;
      if (typeof ed.h === "number") it.h = ed.h;
      if (typeof ed.shape === "string") it.shape = ed.shape;
      const w = (it.w || 1) * kx, h = (it.h || 1) * ky;
      // Pieces outside the body (triggers, bumpers) still show where they go.
      const x = slot.x + ((it.x || 0) - ax) * kx, y = slot.y + ((it.y || 0) - ay) * ky;
      out += `<svg x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" viewBox="0 0 ${w.toFixed(1)} ${h.toFixed(1)}" overflow="visible">`
        + shapeOf(it, w, h)("#8d8999", null)
        + shapeOf(it, w, h)(null, "rgba(20,19,25,0.55)")
        + `</svg>`;
    });
    return out;
  }

  const xmlText = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  function loadImage(src) {
    return new Promise((resolve) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = src;
    });
  }
  const svgImage = (svg) => loadImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));

  // The empty sheet, drawn on a canvas (also used to see which boxes the user painted).
  async function renderSheet(plan) {
    const { W, H, art, slots } = plan;
    const font = `font-family="system-ui, -apple-system, Segoe UI, sans-serif"`;
    const tx = SHEET.markInset + SHEET.mark + 28;
    let body = `<rect width="${W}" height="${H}" fill="#141319"/>`
      + plan.marks.map((k) => `<rect x="${k.x}" y="${k.y}" width="${SHEET.mark}" height="${SHEET.mark}" fill="#00ff00"/>`).join("")
      + `<rect x="${plan.strip.x - 6}" y="${plan.strip.y - 6}" width="${plan.strip.bits.length * plan.strip.cell + 12}" height="${plan.strip.cell + 12}" fill="#7f7f7f"/>`
      + plan.strip.bits.map((b, i) => `<rect x="${plan.strip.x + i * plan.strip.cell}" y="${plan.strip.y}" width="${plan.strip.cell}" height="${plan.strip.cell}" fill="${b ? "#ffffff" : "#000000"}"/>`).join("")
      + `<text x="${tx}" y="66" ${font} font-size="38" font-weight="700" fill="#f2eefc">${xmlText(layout.name || current.layout)} · ${xmlText(t("sheet.title"))}</text>`
      + `<text x="${tx}" y="108" ${font} font-size="22" fill="#a59fbb">${xmlText(t("sheet.hint"))}</text>`
      + SHEET_AI_LINES.map((line, n) => `<text x="${tx}" y="${168 + n * 40}" ${font} font-size="26" font-weight="${n ? 500 : 700}" fill="#e9e4f7">${xmlText(line)}</text>`).join("");
    for (const s of slots) {
      const inner = s.key === "body"
        ? `<svg x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" viewBox="0 0 ${art.vbW} ${art.vbH}" preserveAspectRatio="none">${art.shapes("#c9c6d3")}${art.outline}</svg>`
          + sheetFootprints(s, art)
        : `<svg x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" viewBox="0 0 ${s.w} ${s.h}">${shapeOf(s.item, s.w, s.h)("#c9c6d3", null)}${shapeOf(s.item, s.w, s.h)(null, "#c26bff")}</svg>`;
      body += `<rect x="${s.x - 0.5}" y="${s.y - 0.5}" width="${s.w + 1}" height="${s.h + 1}" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1" stroke-dasharray="6 5"/>`
        + inner
        + `<text x="${s.x + s.w / 2}" y="${s.y + s.h + 28}" text-anchor="middle" ${font} font-size="20" font-weight="600" fill="#cfc8e6">${xmlText(s.name)}</text>`;
    }
    const img = await svgImage(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`);
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    if (img) c.getContext("2d").drawImage(img, 0, 0, W, H);
    return c;
  }

  async function downloadSkinSheet() {
    const plan = await sheetPlan();
    const c = await renderSheet(plan);
    const blob = await new Promise((res) => c.toBlob(res, "image/png"));
    if (blob) await savePng(blob, `${current.layout}-skin-sheet-${plan.W}x${plan.H}.png`);
  }

  // The green corner marks in an uploaded sheet -> the part of the picture
  // that is the sheet ({x, y, w, h} in picture pixels), or null.
  function findSheetMarks(img, plan) {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const k = Math.min(1, 1400 / Math.max(iw, ih));
    const w = Math.round(iw * k), h = Math.round(ih * k);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    const rw = Math.round(w * 0.2), rh = Math.round(h * 0.2);
    const found = [[0, 0], [w - rw, 0], [0, h - rh], [w - rw, h - rh]].map(([x0, y0]) => {
      const d = ctx.getImageData(x0, y0, rw, rh).data;
      let sx = 0, sy = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        if (g > 150 && g - r > 90 && g - b > 90) {
          const p = i / 4;
          sx += p % rw;
          sy += Math.floor(p / rw);
          n++;
        }
      }
      return n > 12 ? { x: (x0 + sx / n) / k, y: (y0 + sy / n) / k, side: Math.sqrt(n) / k } : null;
    });
    if (found.some((f) => !f)) return null;
    const [tl, tr, bl, br] = found, [etl, etr, ebl] = plan.marks;
    const sx = ((tr.x - tl.x) + (br.x - bl.x)) / 2 / (etr.cx - etl.cx);
    const sy = ((bl.y - tl.y) + (br.y - tr.y)) / 2 / (ebl.cy - etl.cy);
    if (!(sx > 0 && sy > 0)) return null;
    const ox = (tl.x + bl.x) / 2 - sx * etl.cx;
    const oy = (tl.y + tr.y) / 2 - sy * etl.cy;
    const unit = found.reduce((a, f) => a + f.side, 0) / 4 / SHEET.mark;
    return { x: ox, y: oy, w: sx * plan.W, h: sy * plan.H, marks: found, unit };
  }

  // A prompt to paste into an AI image tool together with the sheet.
  function sheetPrompt() {
    return [
      `This image is a skin sheet for a ${layout?.name || "game controller"} picture used in a stream overlay.`,
      "Make a skin with this theme: [describe your design here].",
      "Paint the design inside every light gray shape: the big controller body and each separate piece (buttons, sticks, triggers, bumpers, D-pad).",
      "The darker spots inside the body show where the separate pieces sit on top: don't draw buttons, sticks or rings there, just continue the body design under them.",
      "Rules: keep the exact same image size and 3:2 layout; keep every shape exactly where it is with the same outline; paint only inside the shapes;",
      "leave the dark background, the 4 green corner squares, the black-and-white strip at the bottom and the labels unchanged; do not crop, zoom, rotate, add text or add new shapes.",
      "Small pieces can be simple: a color, a gradient or a texture that matches the body.",
    ].join("\n");
  }

  // Read a painted sheet back: every box that differs from the empty sheet
  // becomes that piece's picture (cut to the piece's shape).
  async function applySkinSheet(file) {
    const plan = await sheetPlan();
    const url = URL.createObjectURL(file);
    const img = await loadImage(url);
    URL.revokeObjectURL(url);
    if (!img) return;
    // Where the sheet is in the picture: from the green corner marks (an AI
    // tool may have resized or reframed it), else the whole picture if its
    // shape matches.
    const fit = findSheetMarks(img, plan)
      || (Math.abs(img.naturalWidth / img.naturalHeight - plan.W / plan.H) < 0.03
        ? { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight } : null);
    if (!fit) {
      showNotice(t("sheet.wrongSize", { w: plan.W, h: plan.H }));
      return;
    }
    const sheet = document.createElement("canvas");
    sheet.width = plan.W;
    sheet.height = plan.H;
    const sctx = sheet.getContext("2d", { willReadFrequently: true });
    sctx.drawImage(img, fit.x, fit.y, fit.w, fit.h, 0, 0, plan.W, plan.H);
    // Made for another arrangement (pieces moved, resized or hidden, or an
    // app update moved them)? Its boxes would land on the wrong pieces.
    const code = fit.marks ? readSheetCode(img, fit) : null;
    if (code != null && code !== plan.code) {
      showNotice(t("sheet.otherLayout"));
      return;
    }
    const blank = (await renderSheet(plan)).getContext("2d", { willReadFrequently: true });

    const painted = (s) => {
      const a = sctx.getImageData(s.x, s.y, s.w, s.h).data;
      const b = blank.getImageData(s.x, s.y, s.w, s.h).data;
      let diff = 0, n = 0;
      for (let i = 0; i < a.length; i += 16) {
        diff += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
        n += 3;
      }
      return n && diff / n > 6;
    };

    const results = [];
    for (const s of plan.slots) {
      if (!painted(s)) continue;
      const out = document.createElement("canvas");
      // Body at its picture size; pieces at their box size.
      const ow = s.key === "body" ? plan.art.vbW * 2 : s.w;
      const oh = s.key === "body" ? plan.art.vbH * 2 : s.h;
      out.width = ow;
      out.height = oh;
      const octx = out.getContext("2d");
      octx.drawImage(sheet, s.x, s.y, s.w, s.h, 0, 0, ow, oh);
      const mask = s.key === "body"
        ? `<svg xmlns="http://www.w3.org/2000/svg" width="${ow}" height="${oh}" viewBox="0 0 ${plan.art.vbW} ${plan.art.vbH}" preserveAspectRatio="none">${plan.art.shapes("white")}</svg>`
        : `<svg xmlns="http://www.w3.org/2000/svg" width="${ow}" height="${oh}" viewBox="0 0 ${s.w} ${s.h}">${shapeOf(s.item, s.w, s.h)("white", null)}</svg>`;
      const m = await svgImage(mask);
      if (m) {
        octx.globalCompositeOperation = "destination-in";
        octx.drawImage(m, 0, 0, ow, oh);
      }
      const blob = await new Promise((res) => out.toBlob(res, "image/png"));
      if (!blob) continue;
      const res = await fetch("/api/art", { method: "POST", headers: { "x-filename": `${current.layout}-${s.key}.png` }, body: blob });
      if (res.ok) results.push({ slot: s, src: (await res.json()).src });
    }
    if (!results.length) {
      showNotice(t("sheet.nothing"));
      return;
    }
    const old = [];
    const st = style();
    const all = edits();
    for (const { slot, src } of results) {
      if (slot.key === "body") {
        old.push(st.art);
        st.art = src;
      } else if (slot.key === "dpad") {
        old.push(st.dpadFace);
        st.dpadFace = src;
      } else {
        old.push(all[slot.index]?.face);
        all[slot.index] = { ...(all[slot.index] || {}), face: src };
      }
    }
    changed();
    for (const src of old) {
      if (!src || !src.startsWith("/art/")) continue;
      const used = overlays.some((o) => o.id !== current.id && JSON.stringify(o).includes(src));
      if (!used) fetch("/api/art/" + encodeURIComponent(src.slice(5)), { method: "DELETE" }).catch(() => {});
    }
    showNotice(t("sheet.applied", { n: results.length }));
  }

  async function downloadSkinTemplate(targetItem = null) {
    let artW = 10, artH = 7.4, artX = 0, artY = 0;
    let vbW = 1000, vbH = 740;
    let bodyFill = `<rect x="0" y="0" width="${vbW}" height="${vbH}" fill="rgba(255,255,255,0.08)"/>`;
    let outlineShapes = "";

    if (targetItem) {
      artW = targetItem.w || 1;
      artH = targetItem.h || 1;
      const pxScale = 320 / Math.max(artW, artH);
      vbW = Math.max(64, Math.round(artW * pxScale));
      vbH = Math.max(64, Math.round(artH * pxScale));
      const shp = targetItem.shape || "";
      const isCircle = targetItem.type === "stick" || shp === "round" || shp === "drum-pad" || shp === "cymbal";
      const shapeEl = shapeOf(targetItem, vbW, vbH);
      bodyFill = shapeEl("rgba(255,255,255,0.12)", null);
      outlineShapes = shapeEl(null, "#c26bff");
    } else if (layout?.art?.src) {
      artW = layout.art.w || 10;
      artH = layout.art.h || 7.4;
      artX = layout.art.x || 0;
      artY = layout.art.y || 0;
      try {
        const res = await fetch(layout.art.src);
        if (res.ok) {
          const svgText = await res.text();
          const doc = new DOMParser().parseFromString(svgText, "image/svg+xml");
          const root = doc.documentElement;
          const vb = (root.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);
          if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
            vbW = vb[2];
            vbH = vb[3];
          } else {
            vbW = Math.round(artW * 100);
            vbH = Math.round(artH * 100);
          }
          const shapeTags = new Set(["path", "circle", "rect", "ellipse", "polygon", "polyline", "line"]);
          const collect = (node, forOutline) => {
            let out = "";
            for (const ch of node.children) {
              const tag = ch.tagName.toLowerCase();
              if (tag === "defs") continue;
              const cls = ch.getAttribute("class") || "";
              if (cls.includes("detail") || cls.includes("lightbar-line") || cls.includes("seam")) continue;
              if (tag === "g") {
                const inner = collect(ch, forOutline);
                const tr = ch.getAttribute("transform");
                out += tr && inner ? `<g transform="${tr.replace(/"/g, "&quot;")}">${inner}</g>` : inner;
                continue;
              }
              if (!shapeTags.has(tag)) continue;
              const clone = ch.cloneNode(true);
              clone.removeAttribute("style");
              clone.removeAttribute("clip-path");
              if (forOutline) {
                const isBody = cls.includes("body") || cls.includes("neck") || cls.includes("guard");
                const isRack = ch.getAttribute("fill") === "none" && ch.getAttribute("stroke");
                if (!isBody && !isRack) continue;
                clone.setAttribute("fill", "none");
                clone.setAttribute("stroke", "#c26bff");
                clone.setAttribute("stroke-width", isRack ? ch.getAttribute("stroke-width") || "4" : "3");
                clone.setAttribute("vector-effect", "non-scaling-stroke");
              } else {
                const isNone = ch.getAttribute("fill") === "none";
                if (isNone) {
                  clone.setAttribute("fill", "none");
                  clone.setAttribute("stroke", "rgba(255,255,255,0.22)");
                } else {
                  clone.setAttribute("fill", "rgba(255,255,255,0.12)");
                  clone.removeAttribute("stroke");
                }
              }
              out += clone.outerHTML;
            }
            return out;
          };
          const collected = collect(root, false);
          if (collected) bodyFill = collected;
          outlineShapes = collect(root, true);
        }
      } catch {}
    } else {
      const items = allItems();
      let minX = Infinity, minY = Infinity, maxX = 0, maxY = 0;
      for (const it of items) {
        const x = it.x || 0, y = it.y || 0;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x + (it.w || 1));
        maxY = Math.max(maxY, y + (it.h || 1));
      }
      if (minX !== Infinity) {
        artW = Math.max(4, maxX - minX);
        artH = Math.max(2, maxY - minY);
        artX = minX;
        artY = minY;
      }
      vbW = Math.round(artW * 100);
      vbH = Math.round(artH * 100);
      bodyFill = `<rect x="0" y="0" width="${vbW}" height="${vbH}" fill="rgba(255,255,255,0.08)" stroke="#c26bff" stroke-width="3"/>`;
    }

    let guidesHtml = "";
    if (!targetItem) {
      for (const it of allItems()) {
        const ix = (((it.x || 0) - artX) / artW) * vbW;
        const iy = (((it.y || 0) - artY) / artH) * vbH;
        const iw = ((it.w || 1) / artW) * vbW;
        const ih = ((it.h || 1) / artH) * vbH;
        const isCircle = it.shape === "round" || it.type === "stick" || it.shape === "drum-pad" || it.shape === "cymbal";
        if (isCircle) {
          guidesHtml += `<circle cx="${(ix + iw / 2).toFixed(1)}" cy="${(iy + ih / 2).toFixed(1)}" r="${(Math.min(iw, ih) / 2).toFixed(1)}" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="2" stroke-dasharray="6 4" vector-effect="non-scaling-stroke"/>`;
        } else {
          guidesHtml += `<rect x="${ix.toFixed(1)}" y="${iy.toFixed(1)}" width="${iw.toFixed(1)}" height="${ih.toFixed(1)}" rx="6" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="2" stroke-dasharray="6 4" vector-effect="non-scaling-stroke"/>`;
        }
      }
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW} ${vbH}" width="${vbW}" height="${vbH}">${bodyFill}${outlineShapes}${guidesHtml}</svg>`;
    const img = await new Promise((resolve) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    });
    if (!img) return;
    const c = document.createElement("canvas");
    c.width = vbW;
    c.height = vbH;
    c.getContext("2d").drawImage(img, 0, 0, vbW, vbH);
    const blob = await new Promise((res) => c.toBlob(res, "image/png"));
    if (!blob) return;
    const slug = (targetItem ? (targetItem.label || targetItem.shape || targetItem.type || "button") : (current?.layout || "skin"))
      .toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-|-$/g, "") || "skin";
    const filename = `${slug}-template-${vbW}x${vbH}.png`;
    await savePng(blob, filename);
  }

  async function openSkinCropper(file, targetItem = null) {
    const modal = $("skin-crop-modal");
    const stage = $("skin-crop-stage");
    const canvas = $("skin-crop-canvas");
    const overlaySvg = $("skin-crop-overlay");
    const zoomInput = $("skin-crop-zoom");
    const zoomVal = $("skin-crop-zoom-val");
    const rotInput = $("skin-crop-rotate");
    const rotNum = $("skin-crop-rotate-num");
    const rot0Btn = $("skin-crop-rot0");
    const rot90Btn = $("skin-crop-rot90");
    const cutoutRow = $("skin-crop-cutout-row");
    const cutoutCheck = $("skin-crop-cutout");
    const resetBtn = $("skin-crop-reset");
    const applyBtn = $("skin-crop-apply");
    const cancelBtn = $("skin-crop-cancel");
    const closeBtn = $("skin-crop-close");

    const imgUrl = URL.createObjectURL(file);
    const img = await new Promise((resolve) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = imgUrl;
    });
    if (!img || !img.naturalWidth || !img.naturalHeight) {
      URL.revokeObjectURL(imgUrl);
      return null;
    }

    let artW = 10, artH = 7.4, artX = 0, artY = 0;
    let vbW = 1000, vbH = 740;
    let hasCutout = false;
    let maskShapesWhite = "";
    let maskShapesBlack = "";
    let outlineShapes = "";

    if (targetItem) {
      artW = targetItem.w || 1;
      artH = targetItem.h || 1;
      const pxScale = 320 / Math.max(artW, artH);
      vbW = Math.max(64, Math.round(artW * pxScale));
      vbH = Math.max(64, Math.round(artH * pxScale));
      const shp = targetItem.shape || "";
      const isCircle = targetItem.type === "stick" || shp === "round" || shp === "drum-pad" || shp === "cymbal";
      const shapeEl = shapeOf(targetItem, vbW, vbH);
      maskShapesWhite = shapeEl("white", null);
      maskShapesBlack = shapeEl("black", null);
      outlineShapes = shapeEl(null, "#c26bff");
      hasCutout = true;
    } else if (layout?.art?.src) {
      artW = layout.art.w || 10;
      artH = layout.art.h || 7.4;
      artX = layout.art.x || 0;
      artY = layout.art.y || 0;
      try {
        const res = await fetch(layout.art.src);
        if (res.ok) {
          const svgText = await res.text();
          const doc = new DOMParser().parseFromString(svgText, "image/svg+xml");
          const root = doc.documentElement;
          const vb = (root.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);
          if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
            vbW = vb[2];
            vbH = vb[3];
          } else {
            vbW = Math.round(artW * 100);
            vbH = Math.round(artH * 100);
          }
          const shapeTags = new Set(["path", "circle", "rect", "ellipse", "polygon", "polyline", "line"]);
          const collect = (node, color, forOutline) => {
            let out = "";
            for (const ch of node.children) {
              const tag = ch.tagName.toLowerCase();
              if (tag === "defs") continue;
              const cls = ch.getAttribute("class") || "";
              if (cls.includes("detail") || cls.includes("lightbar-line") || cls.includes("seam")) continue;
              if (tag === "g") {
                const inner = collect(ch, color, forOutline);
                const tr = ch.getAttribute("transform");
                out += tr && inner ? `<g transform="${tr.replace(/"/g, "&quot;")}">${inner}</g>` : inner;
                continue;
              }
              if (!shapeTags.has(tag)) continue;
              const clone = ch.cloneNode(true);
              clone.removeAttribute("class");
              clone.removeAttribute("style");
              clone.removeAttribute("clip-path");
              if (forOutline) {
                const isBody = cls.includes("body") || cls.includes("neck") || cls.includes("guard");
                const isRack = ch.getAttribute("fill") === "none" && ch.getAttribute("stroke");
                if (!isBody && !isRack) continue;
                clone.setAttribute("fill", "none");
                clone.setAttribute("stroke", "#c26bff");
                clone.setAttribute("stroke-width", isRack ? ch.getAttribute("stroke-width") || "4" : "3");
                clone.setAttribute("vector-effect", "non-scaling-stroke");
              } else {
                const isNone = ch.getAttribute("fill") === "none";
                if (isNone) {
                  clone.setAttribute("fill", "none");
                  clone.setAttribute("stroke", color);
                } else {
                  clone.setAttribute("fill", color);
                  if (cls.includes("binding")) clone.setAttribute("stroke", color);
                  else clone.removeAttribute("stroke");
                }
              }
              out += clone.outerHTML;
            }
            return out;
          };
          maskShapesWhite = collect(root, "white", false);
          maskShapesBlack = collect(root, "black", false);
          outlineShapes = collect(root, "#c26bff", true);
          hasCutout = !!maskShapesWhite;
        }
      } catch {
        hasCutout = false;
      }
    } else {
      const items = allItems();
      let minX = Infinity, minY = Infinity, maxX = 0, maxY = 0;
      for (const it of items) {
        const x = it.x || 0, y = it.y || 0;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x + (it.w || 1));
        maxY = Math.max(maxY, y + (it.h || 1));
      }
      if (minX !== Infinity) {
        artW = Math.max(4, maxX - minX);
        artH = Math.max(2, maxY - minY);
      }
      vbW = Math.round(artW * 100);
      vbH = Math.round(artH * 100);
    }

    const maxW = Math.min(620, Math.max(280, window.innerWidth - 84));
    const maxH = Math.min(380, Math.max(220, window.innerHeight * 0.48));
    const aspect = artW / artH;
    let stageW = maxW;
    let stageH = stageW / aspect;
    if (stageH > maxH) {
      stageH = maxH;
      stageW = stageH * aspect;
    }
    stageW = Math.round(stageW);
    stageH = Math.round(stageH);

    stage.style.width = stageW + "px";
    stage.style.height = stageH + "px";
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(stageW * dpr);
    canvas.height = Math.round(stageH * dpr);

    cutoutRow.hidden = !hasCutout;
    cutoutCheck.checked = hasCutout;
    const cutoutLabel = cutoutRow.querySelector("span");
    if (cutoutLabel) cutoutLabel.textContent = t(targetItem ? "skinCrop.cutoutItem" : "skinCrop.cutout");

    let guidesHtml = "";
    if (!targetItem && layout?.art && Array.isArray(layout.items)) {
      for (const it of layout.items) {
        const ix = (((it.x || 0) - artX) / artW) * vbW;
        const iy = (((it.y || 0) - artY) / artH) * vbH;
        const iw = ((it.w || 1) / artW) * vbW;
        const ih = ((it.h || 1) / artH) * vbH;
        const isCircle = it.shape === "round" || it.type === "stick" || it.shape === "drum-pad" || it.shape === "cymbal";
        if (isCircle) {
          guidesHtml += `<circle cx="${(ix + iw / 2).toFixed(1)}" cy="${(iy + ih / 2).toFixed(1)}" r="${(Math.min(iw, ih) / 2).toFixed(1)}" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.5" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>`;
        } else {
          guidesHtml += `<rect x="${ix.toFixed(1)}" y="${iy.toFixed(1)}" width="${iw.toFixed(1)}" height="${ih.toFixed(1)}" rx="6" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.5" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>`;
        }
      }
    }

    overlaySvg.setAttribute("viewBox", `0 0 ${vbW} ${vbH}`);
    overlaySvg.innerHTML = hasCutout
      ? `<defs><mask id="skin-crop-hole"><rect width="${vbW}" height="${vbH}" fill="white"/>${maskShapesBlack}</mask></defs>`
        + `<rect id="skin-crop-dim" width="${vbW}" height="${vbH}" fill="rgba(10, 9, 15, 0.72)" mask="url(#skin-crop-hole)"/>`
        + `<g>${outlineShapes}</g>${guidesHtml}`
      : `<rect width="${vbW}" height="${vbH}" fill="none" stroke="#c26bff" stroke-width="3" vector-effect="non-scaling-stroke"/>${guidesHtml}`;

    const baseScale = targetItem
      ? Math.min(stageW / img.naturalWidth, stageH / img.naturalHeight)
      : Math.max(stageW / img.naturalWidth, stageH / img.naturalHeight);
    let zoom = 1, panX = 0, panY = 0, rot = 0;

    const ctx = canvas.getContext("2d");
    const draw = () => {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, stageW, stageH);
      ctx.translate(stageW / 2 + panX, stageH / 2 + panY);
      if (rot) ctx.rotate((rot * Math.PI) / 180);
      const s = baseScale * zoom;
      ctx.scale(s, s);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      ctx.restore();
    };

    const setRotate = (deg) => {
      let d = Math.round(deg);
      while (d > 180) d -= 360;
      while (d <= -180) d += 360;
      rot = d;
      if (rotInput) rotInput.value = String(rot);
      if (rotNum) rotNum.value = String(rot);
      draw();
    };

    const setZoom = (nextZoom, anchorX = stageW / 2, anchorY = stageH / 2) => {
      const clamped = Math.min(4, Math.max(0.2, nextZoom));
      const ratio = clamped / zoom;
      panX = anchorX - stageW / 2 - (anchorX - stageW / 2 - panX) * ratio;
      panY = anchorY - stageH / 2 - (anchorY - stageH / 2 - panY) * ratio;
      zoom = clamped;
      zoomInput.value = String(zoom);
      zoomVal.textContent = Math.round(zoom * 100) + "%";
      draw();
    };

    const resetTransform = () => {
      zoom = 1;
      panX = 0;
      panY = 0;
      rot = 0;
      zoomInput.value = "1";
      zoomVal.textContent = "100%";
      if (rotInput) rotInput.value = "0";
      if (rotNum) rotNum.value = "0";
      draw();
    };

    resetTransform();
    modal.hidden = false;
    applyBtn.disabled = false;

    return await new Promise((resolve) => {
      let dragging = false;
      let startX = 0, startY = 0, startPanX = 0, startPanY = 0;

      const onDown = (ev) => {
        if (ev.button !== 0) return;
        dragging = true;
        startX = ev.clientX;
        startY = ev.clientY;
        startPanX = panX;
        startPanY = panY;
        stage.classList.add("dragging");
        stage.setPointerCapture(ev.pointerId);
      };
      const onMove = (ev) => {
        if (!dragging) return;
        panX = startPanX + (ev.clientX - startX);
        panY = startPanY + (ev.clientY - startY);
        draw();
      };
      const onUp = (ev) => {
        if (!dragging) return;
        dragging = false;
        stage.classList.remove("dragging");
        if (stage.hasPointerCapture(ev.pointerId)) stage.releasePointerCapture(ev.pointerId);
      };
      const onWheel = (ev) => {
        ev.preventDefault();
        const rect = stage.getBoundingClientRect();
        const ax = ev.clientX - rect.left;
        const ay = ev.clientY - rect.top;
        setZoom(zoom * (ev.deltaY < 0 ? 1.08 : 1 / 1.08), ax, ay);
      };
      const onZoomInput = () => setZoom(parseFloat(zoomInput.value) || 1);
      const onRotInput = () => setRotate(parseFloat(rotInput?.value) || 0);
      const onRotNum = () => setRotate(parseFloat(rotNum?.value) || 0);
      const onRot0 = (ev) => { ev.preventDefault(); setRotate(0); };
      const onRot90 = (ev) => { ev.preventDefault(); setRotate(rot + 90); };
      const onCutoutChange = () => {
        const dim = $("skin-crop-dim");
        if (dim) dim.style.display = cutoutCheck.checked ? "" : "none";
      };
      const onBackdrop = (ev) => { if (ev.target === modal) finish(null); };
      const onKey = (ev) => { if (ev.key === "Escape") finish(null); };

      const cleanup = () => {
        modal.hidden = true;
        stage.removeEventListener("pointerdown", onDown);
        stage.removeEventListener("pointermove", onMove);
        stage.removeEventListener("pointerup", onUp);
        stage.removeEventListener("pointercancel", onUp);
        stage.removeEventListener("wheel", onWheel);
        zoomInput.removeEventListener("input", onZoomInput);
        rotInput?.removeEventListener("input", onRotInput);
        rotNum?.removeEventListener("input", onRotNum);
        rot0Btn?.removeEventListener("click", onRot0);
        rot90Btn?.removeEventListener("click", onRot90);
        cutoutCheck.removeEventListener("change", onCutoutChange);
        resetBtn.removeEventListener("click", resetTransform);
        cancelBtn.removeEventListener("click", onCancel);
        closeBtn.removeEventListener("click", onCancel);
        applyBtn.removeEventListener("click", onApply);
        modal.removeEventListener("click", onBackdrop);
        window.removeEventListener("keydown", onKey);
        URL.revokeObjectURL(imgUrl);
      };

      const finish = (blob) => {
        cleanup();
        resolve(blob);
      };
      const onCancel = () => finish(null);

      const onApply = async () => {
        applyBtn.disabled = true;
        const exportCanvas = document.createElement("canvas");
        exportCanvas.width = vbW;
        exportCanvas.height = vbH;
        const ectx = exportCanvas.getContext("2d");
        const scaleRatio = vbW / stageW;
        ectx.save();
        ectx.translate(vbW / 2 + panX * scaleRatio, vbH / 2 + panY * scaleRatio);
        if (rot) ectx.rotate((rot * Math.PI) / 180);
        const s = baseScale * zoom * scaleRatio;
        ectx.scale(s, s);
        ectx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
        ectx.restore();

        if (hasCutout && cutoutCheck.checked) {
          const maskSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW} ${vbH}" width="${vbW}" height="${vbH}">${maskShapesWhite}</svg>`;
          const maskImg = await new Promise((resMask) => {
            const mi = new Image();
            mi.onload = () => resMask(mi);
            mi.onerror = () => resMask(null);
            mi.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(maskSvg);
          });
          if (maskImg) {
            ectx.globalCompositeOperation = "destination-in";
            ectx.drawImage(maskImg, 0, 0, vbW, vbH);
          }
        }
        exportCanvas.toBlob((blob) => finish(blob), "image/png");
      };

      stage.addEventListener("pointerdown", onDown);
      stage.addEventListener("pointermove", onMove);
      stage.addEventListener("pointerup", onUp);
      stage.addEventListener("pointercancel", onUp);
      stage.addEventListener("wheel", onWheel, { passive: false });
      zoomInput.addEventListener("input", onZoomInput);
      rotInput?.addEventListener("input", onRotInput);
      rotNum?.addEventListener("input", onRotNum);
      rot0Btn?.addEventListener("click", onRot0);
      rot90Btn?.addEventListener("click", onRot90);
      cutoutCheck.addEventListener("change", onCutoutChange);
      resetBtn.addEventListener("click", resetTransform);
      cancelBtn.addEventListener("click", onCancel);
      closeBtn.addEventListener("click", onCancel);
      applyBtn.addEventListener("click", onApply);
      modal.addEventListener("click", onBackdrop);
      window.addEventListener("keydown", onKey);
    });
  }

  function renderCounters() {
    const box = $("counters");
    box.innerHTML = "";
    const perKey = typeof current.counts === "boolean" ? current.counts : !!layout?.counts;
    box.append(toggle(t("counters.perKey"), perKey, (on) => {
      current.counts = on;
      changed();
    }));
    allItems().forEach((it, i) => {
      if (it.type !== "kps" && it.type !== "total") return;
      box.append(toggle(typeName(it.type), !editOf(i).hidden, (on) => setEdit(i, { hidden: !on })));
    });
    if (box.children.length === 1) {
      box.append(el("p", { className: "hint small", textContent: t("counters.none") }));
    }
  }

  // Same bounds as the overlay draws (visible items, PAD around).
  function renderSize() {
    const unit = layout?.unit || 64;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const boxes = allItems().map((_, i) => placed(i)).filter((_, i) => !editOf(i).hidden);
    if (layout?.art) boxes.push(layout.art); // the controller picture always shows
    for (const it of boxes) {
      minX = Math.min(minX, it.x || 0);
      minY = Math.min(minY, it.y || 0);
      maxX = Math.max(maxX, (it.x || 0) + (it.w || 1));
      maxY = Math.max(maxY, (it.y || 0) + (it.h || 1));
    }
    // Key trails add room above the keys (same as overlay.js).
    const st = current.style || {};
    const trailsOn = (!layout?.art || typeof layout?.trails === "boolean") && !st.art && (typeof st.trails === "boolean" ? st.trails : !!layout?.trails);
    if (trailsOn && boxes.length) {
      const len = Math.min(12, Math.max(1, +(st.trailLength ?? layout?.trailLength ?? 4) || 4));
      const dir = st.trailDir || layout?.trailDir || "up";
      if (dir === "up") minY -= len;
      else if (dir === "down") maxY += len;
      else if (dir === "left") minX -= len;
      else if (dir === "right") maxX += len;
    }
    const out = $("obs-size");
    if (maxX < minX) {
      out.textContent = "";
      return;
    }
    const w = Math.ceil((maxX - minX) * unit + PAD * 2);
    const h = Math.ceil((maxY - minY) * unit + PAD * 2);
    out.textContent = t("ov.sharpestSize", { w, h });
  }

  // ---------- "press the new key" ----------

  let cancelPointerAt = 0;
  $("capture-cancel").addEventListener("pointerdown", () => (cancelPointerAt = performance.now()));
  $("capture-cancel").addEventListener("click", () => endCapture(null));
  document.addEventListener("keydown", (e) => {
    if (setup && e.code === "Escape") return closeSetup();
    if (!capture) return;
    e.preventDefault();
    if (e.code === "Escape") endCapture(null);
  });

  function captureBind(what) {
    $("capture-title").textContent = what ? t("capture.titleFor", { what }) : t("capture.title");
    $("capture").hidden = false;
    $("capture-cancel").focus();
    return new Promise((resolve) => (capture = { resolve }));
  }

  function endCapture(bind) {
    if (!capture) return;
    const { resolve } = capture;
    capture = null;
    $("capture").hidden = true;
    resolve(bind);
  }

  // Turns the next press into a bind. A click on Cancel is a mouse press too,
  // so mouse presses wait a moment to see whether Cancel was clicked.
  function captureEvent(e) {
    const dirs = { 1: "up", 2: "right", 4: "down", 8: "left" };
    let bind = null;
    if (e.t === "key" && e.down) bind = e.code === "Escape" ? "" : "key:" + e.code;
    if (e.t === "mouse" && e.down) {
      const b = "mouse:" + e.btn;
      setTimeout(() => {
        if (performance.now() - cancelPointerAt < 400) return;
        endCapture(b);
      }, 120);
      return;
    }
    // Controllers: after their button setup, so a guitar binds as "green fret".
    for (const r of ClackMap.translate(e, devices.get(e.id))) {
      if (bind) break;
      if (r.v === undefined) {
        if (r.down) bind = r.key;
      } else if (Math.abs(r.v) > 0.6) {
        bind = `${r.key}${r.v > 0 ? ">0.5" : "<-0.5"}`;
      }
    }
    if (bind === "") endCapture(null);
    else if (bind) endCapture(bind);
  }

  // ---------- "Set up buttons": press each part of the guitar once ----------

  // `to` is the name the guitar layouts use for that part.
  const GUITAR_STEPS = () => [
    { to: "pad:south", name: t("setup.guitar.south"), color: "#2fd35a", accept: "button" },
    { to: "pad:east", name: t("setup.guitar.east"), color: "#ff3b3b", accept: "button" },
    { to: "pad:north", name: t("setup.guitar.north"), color: "#ffd32a", accept: "button" },
    { to: "pad:west", name: t("setup.guitar.west"), color: "#2f8cff", accept: "button" },
    { to: "pad:leftshoulder", name: t("setup.guitar.leftshoulder"), color: "#ff8a1f", accept: "button" },
    { to: "pad:dpdown", name: t("setup.guitar.dpdown"), glyph: "↓", accept: "either", hint: t("setup.guitar.dpdownHint") },
    { to: "pad:dpup", name: t("setup.guitar.dpup"), glyph: "↑", accept: "either", hint: t("setup.guitar.dpupHint") },
    { to: "axis:rightx", name: t("setup.guitar.rightx"), glyph: "〰", color: "#a77bff", accept: "axis", hint: t("setup.guitar.rightxHint") },
    { to: "pad:back", name: t("setup.guitar.back"), glyph: "★", color: "#5ee7ff", accept: "either", hint: t("setup.guitar.backHint") },
    { to: "pad:start", name: t("setup.guitar.start"), glyph: "+", accept: "button", hint: t("setup.guitar.startHint") },
  ];

  const DRUM_STEPS = () => [
    { to: "pad:east", name: t("setup.drums.east"), color: "#ff3b3b", accept: "button", hint: t("setup.drums.eastHint") },
    { to: "pad:north", name: t("setup.drums.north"), color: "#ffd32a", accept: "button", hint: t("setup.drums.northHint") },
    { to: "pad:west", name: t("setup.drums.west"), color: "#2f8cff", accept: "button", hint: t("setup.drums.westHint") },
    { to: "pad:south", name: t("setup.drums.south"), color: "#2fd35a", accept: "button", hint: t("setup.drums.southHint") },
    { to: "pad:rightshoulder", name: t("setup.drums.rightshoulder"), color: "#ff8a1f", accept: "button", hint: t("setup.drums.rightshoulderHint") },
    { to: "pad:leftshoulder", name: t("setup.drums.leftshoulder"), color: "#ff8a1f", accept: "either", hint: t("setup.drums.leftshoulderHint") },
    { to: "pad:start", name: t("setup.drums.start"), glyph: "+", accept: "button", hint: t("setup.drums.startHint") },
  ];

  let setup = null; // { device, key, steps, i, picks: [], axes: Map, busy, testing }

  function rawName(key) {
    const [kind, a, b] = key.split(":");
    if (kind === "pad") return prettyBind(key);
    if (kind === "axis") return t("bind.controller", { name: a });
    if (kind === "jbtn") return t("bind.button", { n: a });
    if (kind === "jhat") return t("bind.hat", { a, c: b });
    if (kind === "jaxis") return t("bind.axis", { a });
    return key;
  }

  function openSetup(device) {
    const key = ClackMap.deviceKey(device);
    const steps = device.kind === "drums" ? DRUM_STEPS() : GUITAR_STEPS();
    setup = { device, key, steps, i: 0, picks: [], axes: new Map(), busy: false, testing: false };
    $("setup-device").textContent = device.name;
    $("setup").hidden = false;
    showStep();
    $("setup-skip").focus();
  }

  function closeSetup() {
    setup = null;
    $("setup").hidden = true;
  }

  function showStep() {
    const { steps, i, picks } = setup;
    const done = i >= steps.length;
    $("setup-progress").replaceChildren(
      ...steps.map((_, n) => el("span", { className: n === i ? "now" : n < i ? (picks[n] ? "done" : "skipped") : "" })),
    );
    $("setup-got").textContent = "";
    $("setup-got").className = "setup-got";
    $("setup-summary").hidden = !done;
    $("setup-swatch").hidden = done;
    $("setup-skip").textContent = t("setup.skip");
    $("setup-skip").hidden = done;
    $("setup-save").hidden = !done;
    $("setup-back").disabled = i === 0;
    setup.axes = new Map();
    if (done) {
      $("setup-title").textContent = t("setup.allSet");
      $("setup-hint").textContent = t("setup.allSetHint");
      $("setup-summary").replaceChildren(
        ...steps.map((st, n) =>
          el("li", {},
            el("span", { textContent: st.name }),
            el("span", { className: picks[n] ? "" : "muted", textContent: picks[n] ? rawName(picks[n].src) : t("setup.skipped") }),
          ),
        ),
      );
      $("setup-save").focus();
      return;
    }
    const st = steps[i];
    const sw = $("setup-swatch");
    sw.className = "setup-swatch";
    sw.style.setProperty("--c", st.color || "var(--accent)");
    sw.textContent = st.glyph || "";
    $("setup-title").textContent = st.accept === "axis" ? st.name : t("setup.pressPrefix", { name: st.name });
    $("setup-hint").textContent = st.hint || t("setup.defaultHint");
  }

  function pickStep(pick, label) {
    const st = setup.steps[setup.i];
    setup.picks[setup.i] = pick;
    setup.busy = true;
    $("setup-swatch").classList.add("got");
    $("setup-got").textContent = t("setup.gotIt", { label });
    setTimeout(() => {
      if (!setup) return;
      setup.busy = false;
      setup.i++;
      showStep();
    }, st.accept === "axis" ? 300 : 550);
  }

  function setupEvent(e) {
    if (!setup || setup.busy || e.id !== setup.device.id) return;
    if (setup.testing) {
      for (const r of ClackMap.translate(e, setup.device)) {
        const active = r.v === undefined ? r.down : Math.abs(r.v) > 0.35;
        if (!active) continue;
        const st = setup.steps.find((s) => s.to === r.key);
        if (!st) continue;
        const sw = $("setup-swatch");
        sw.style.setProperty("--c", st.color || "var(--accent)");
        sw.textContent = st.glyph || "";
        sw.classList.add("got");
        $("setup-got").textContent = st.name;
        clearTimeout(setup.testTimer);
        setup.testTimer = setTimeout(() => sw.classList.remove("got"), 220);
      }
      return;
    }
    const st = setup.steps[setup.i];
    if (!st) return;
    for (const r of ClackMap.raw(e)) {
      if (r.v === undefined) {
        if (!r.down || st.accept === "axis") continue;
        const used = setup.picks.findIndex((p, n) => p && n !== setup.i && p.src === r.key);
        if (used >= 0) {
          $("setup-got").textContent = t("setup.alreadyUsed", { name: setup.steps[used].name });
          $("setup-got").className = "setup-got warn";
          continue;
        }
        return pickStep({ src: r.key, to: st.to }, rawName(r.key));
      }
      // Axes: wait for a big swing that comes back to where it started
      // (pushed and let go), so a shaky tilt sensor can't pick itself.
      if (st.accept === "button") continue;
      let a = setup.axes.get(r.key);
      if (!a) setup.axes.set(r.key, (a = { first: r.v, min: r.v, max: r.v }));
      a.min = Math.min(a.min, r.v);
      a.max = Math.max(a.max, r.v);
      a.last = r.v;
      clearTimeout(a.timer);
      if (a.max - a.min > 0.6) {
        if (Math.abs(r.v - a.first) > 0.25) {
          $("setup-got").textContent = t("setup.letGo");
          $("setup-got").className = "setup-got";
        }
        a.timer = setTimeout(() => settleAxis(r.key, st), 250);
      }
    }
  }

  function settleAxis(key, st) {
    const a = setup?.axes.get(key);
    if (!a || setup.steps[setup.i] !== st || setup.busy) return;
    if (Math.abs(a.last - a.first) > 0.25) return; // still held down
    const rest = a.last;
    const at = Math.abs(a.max - rest) >= Math.abs(a.min - rest) ? a.max : a.min;
    const round = (n) => Math.round(n * 100) / 100;
    pickStep({ src: key, to: st.to, from: round(rest), at: round(at) }, rawName(key));
  }

  async function saveSetup() {
    const map = {};
    setup.steps.forEach((st, n) => {
      const p = setup.picks[n];
      if (!p) return;
      map[p.src] = { to: p.to, ...(p.from !== undefined ? { from: p.from, at: p.at } : {}) };
    });
    const res = await fetch("/api/mappings/" + encodeURIComponent(setup.key), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: setup.device.name, kind: setup.device.kind === "drums" ? "drums" : "guitar", map }),
    });
    if (!res.ok) {
      $("setup-got").textContent = t("setup.saveErr", { err: await res.text() });
      $("setup-got").className = "setup-got warn";
      return;
    }
    setup.testing = true;
    $("setup-summary").hidden = true;
    $("setup-save").hidden = true;
    $("setup-swatch").hidden = false;
    $("setup-swatch").className = "setup-swatch";
    $("setup-swatch").style.setProperty("--c", "var(--accent)");
    $("setup-swatch").textContent = "✓";
    $("setup-title").textContent = t("setup.testTitle");
    $("setup-hint").textContent = t("setup.testHint");
    $("setup-got").textContent = "";
    $("setup-got").className = "setup-got";
    $("setup-skip").textContent = t("setup.done");
    $("setup-skip").hidden = false;
    $("setup-skip").focus();
    showNotice(t("setup.savedNotice"));
  }

  async function resetSetup(device) {
    await fetch("/api/mappings/" + encodeURIComponent(ClackMap.deviceKey(device)), { method: "DELETE" });
    showNotice(t("setup.resetNotice"));
  }

  $("setup-back").addEventListener("click", () => {
    if (!setup || setup.i === 0) return;
    setup.busy = false;
    setup.testing = false;
    setup.i--;
    setup.picks[setup.i] = undefined;
    showStep();
  });
  $("setup-skip").addEventListener("click", () => {
    if (!setup || setup.busy) return;
    if (setup.testing) return closeSetup();
    setup.picks[setup.i] = null;
    setup.i++;
    showStep();
  });
  $("setup-save").addEventListener("click", () => saveSetup().catch(console.error));
  $("setup-cancel").addEventListener("click", closeSetup);

  // ---------- live status ----------

  const lastStatus = {};
  function setPill(id, state, text) {
    const pill = $(id);
    pill.dataset.state = state;
    pill.textContent = text;
  }

  function setStatus(name, value) {
    lastStatus[name] = value;
    if (name === "keyboard") {
      const map = {
        ok: ["ok", t("kb.ok")],
        "needs-permission": ["warn", t("kb.needsPerm")],
        error: ["bad", t("kb.error")],
        unsupported: ["bad", t("kb.unsupported")],
      };
      const [state, text] = map[value] || ["wait", t("kb.label")];
      setPill("pill-kb", state, text);
      const isLinux = /Linux/i.test(navigator.platform || navigator.userAgent || "");
      const bodyEl = $("perm-banner")?.querySelector("[data-i18n-html='perm.body']");
      if (bodyEl && isLinux) bodyEl.innerHTML = t("perm.bodyLinux");
      $("perm-banner").hidden = value !== "needs-permission";
    }
    if (name === "controllers" && value === "error") setPill("pill-pads", "bad", t("pads.error"));
  }

  function renderDevices() {
    const ul = $("devices");
    ul.innerHTML = "";
    if (!devices.size) {
      const ref = el("button", { type: "button", className: "link", textContent: t("devices.refresh") });
      ref.addEventListener("click", () => location.reload());
      ul.append(el("li", { className: "empty" },
        el("span", { textContent: t("devices.emptyPre") }),
        ref,
        el("span", { textContent: t("devices.emptyPost") })));
    }
    const kinds = { gamepad: t("kind.gamepad"), guitar: t("kind.guitar"), drums: t("kind.drums"), wheel: t("kind.wheel"), arcade: t("kind.arcade"), flight: t("kind.flight"), dance: t("kind.dance") };
    const brands = { xbox: "Xbox", ps: "PlayStation", switch: "Nintendo", generic: t("brand.generic") };
    for (const d of devices.values()) {
      const meta = [kinds[d.kind] || d.kind, brands[d.brand] || d.brand];
      const saved = ClackMap.setupFor(d);
      if (!d.mapped && !saved) meta.push(t("devices.rawButtons"));
      const li = el("li", {}, el("span", { className: "name", textContent: d.name }), el("span", { className: "meta", textContent: meta.join(" · ") }));
      // Guitars, drums, and controllers SDL doesn't know (often through an adapter).
      if (d.kind === "guitar" || d.kind === "drums" || !d.mapped || saved) {
        const actions = el("div", { className: "device-actions" });
        const go = el("button", { type: "button", className: "quiet", textContent: saved ? t("devices.redoSetup") : t("devices.setupButtons") });
        go.addEventListener("click", () => openSetup(d));
        actions.append(go);
        if (saved) {
          actions.append(el("span", { className: "set", textContent: t("devices.isSetUp") }));
          const reset = el("button", { type: "button", className: "link", textContent: t("devices.reset") });
          reset.addEventListener("click", () => resetSetup(d).catch(console.error));
          actions.append(reset);
        }
        li.append(actions);
      }
      ul.append(li);
    }
    const n = devices.size;
    setPill("pill-pads", n ? "ok" : "wait", n === 0 ? t("pads.none") : n === 1 ? t("pads.one") : t("pads.many", { n }));
  }

  let updateState = { status: "idle" };
  let manualUpdateCheck = false;
  let updateDismissed = false;

  function renderUpdate() {
    const btn = $("check-update");
    const banner = $("update-banner");
    const installBtn = $("update-install");
    const st = updateState || { status: "idle" };
    if (btn) {
      btn.disabled = st.status === "checking" || st.status === "downloading";
      btn.textContent = st.status === "checking" ? t("update.checking") : t("update.check");
    }
    if (!banner) return;
    if ((st.status === "available" || st.status === "downloading") && !updateDismissed) {
      $("update-title").textContent = t("update.available", { version: st.version || "" });
      $("update-desc").textContent = t("update.availableDesc");
      if (installBtn) {
        installBtn.disabled = st.status === "downloading";
        if (st.status === "downloading") {
          const pct = st.total ? Math.min(100, Math.round((st.downloaded / st.total) * 100)) : null;
          installBtn.textContent = pct != null ? t("update.downloadingPct", { pct }) : t("update.downloading");
        } else {
          installBtn.textContent = t("update.install");
        }
      }
      banner.hidden = false;
    } else {
      banner.hidden = true;
    }
  }

  function applyUpdateState(st) {
    if (!st) return;
    const prev = updateState?.status;
    updateState = st;
    if (st.status === "available") updateDismissed = false;
    if (manualUpdateCheck && prev === "checking" && st.status !== "checking") {
      manualUpdateCheck = false;
      if (st.status === "up-to-date") showNotice(t("update.upToDate"));
      else if (st.status === "error") showNotice(t("update.failed", { err: st.error || "unknown" }));
    }
    renderUpdate();
  }

  $("check-update")?.addEventListener("click", async () => {
    manualUpdateCheck = true;
    updateDismissed = false;
    applyUpdateState({ status: "checking" });
    try {
      const st = await getJSON("/api/update/check", { method: "POST" });
      applyUpdateState(st);
    } catch (e) {
      manualUpdateCheck = false;
      applyUpdateState({ status: "error", error: e.message });
    }
  });

  $("update-install")?.addEventListener("click", async () => {
    try {
      await fetch("/api/update/install", { method: "POST" });
    } catch (e) {
      showNotice(t("update.failed", { err: e.message }));
    }
  });

  $("update-dismiss")?.addEventListener("click", () => {
    updateDismissed = true;
    renderUpdate();
  });

  function handle(e) {
    if (learn) learnEvent(e);
    if (setup) setupEvent(e);
    else if (capture) captureEvent(e);
    switch (e.t) {
      case "hello":
        devices.clear();
        for (const d of e.devices || []) devices.set(d.id, d);
        for (const [k, v] of Object.entries(e.status || {})) setStatus(k, v);
        renderDevices();
        ClackMap.load().then(renderDevices);
        break;
      case "lang":
        setLang(e.lang, { sync: false });
        break;
      case "update":
        applyUpdateState(e.update);
        break;
      case "mappings":
        ClackMap.set(e.mappings);
        renderDevices();
        break;
      case "status":
        setStatus(e.name, e.value);
        break;
      case "desktop":
        renderDesktopBtns(e);
        break;
      case "notice":
        showNotice(e.message === "Clackcast is already running" ? t("notice.alreadyRunning") : e.message);
        break;
      case "device":
        if (e.connected) devices.set(e.id, e);
        else {
          devices.delete(e.id);
          if (setup?.device.id === e.id) closeSetup();
        }
        renderDevices();
        break;
    }
  }

  function showNotice(text, action = null) {
    if (!text) return;
    let el = document.getElementById("notice-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "notice-toast";
      el.className = "notice-toast";
      document.body.appendChild(el);
    }
    el.innerHTML = "";
    const span = document.createElement("span");
    span.textContent = text;
    span.style.wordBreak = "break-all";
    el.appendChild(span);
    if (action?.label && action?.onClick) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quiet";
      btn.textContent = action.label;
      btn.style.flexShrink = "0";
      btn.addEventListener("click", () => {
        action.onClick();
        el.classList.remove("show");
      });
      el.appendChild(btn);
    }
    el.classList.add("show");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove("show"), action ? 6500 : 3000);
  }

  let connectedOnce = false;
  let wsUp = false;
  const connWatchdog = setTimeout(() => {
    if (connectedOnce) return;
    setPill("pill-conn", "bad", t("conn.notConnected"));
    showNotice(t("conn.connectErr"));
  }, 4000);
  addEventListener("error", () => {
    if (!connectedOnce) showNotice(t("conn.pageErr"));
  });

  function connect(delay = 500) {
    const ws = new WebSocket(`ws://${location.host}/ws`);
    ws.onopen = () => {
      connectedOnce = true;
      wsUp = true;
      clearTimeout(connWatchdog);
      setPill("pill-conn", "ok", t("conn.running"));
      delay = 500;
    };
    ws.onmessage = (m) => handle(JSON.parse(m.data));
    ws.onclose = () => {
      wsUp = false;
      setPill("pill-conn", "bad", t("conn.notRunning"));
      setTimeout(() => connect(Math.min(delay * 2, 5000)), delay);
    };
  }

  let cachedInfo = null;
  function renderLayoutsDir() {
    if (!cachedInfo?.layoutsDir) return;
    if ($("custom-path")) $("custom-path").value = cachedInfo.layoutsDir;
    const guideLink = el("button", { type: "button", className: "link", textContent: t("panel.howToMake") });
    guideLink.addEventListener("click", openCustomGuide);
    $("layouts-dir").innerHTML = "";
    $("layouts-dir").append(
      t("panel.layoutsDirPre"),
      el("code", { textContent: cachedInfo.layoutsDir }),
      t("panel.layoutsDirPost"),
      guideLink,
    );
  }

  async function loadInfo() {
    const info = await getJSON("/api/info");
    cachedInfo = info;
    $("version").textContent = "v" + info.version;
    if (info.langExplicit) {
      setLang(info.lang, { sync: false });
    } else if (window.ClackI18n.lang !== info.lang) {
      setLang(window.ClackI18n.lang, { sync: true });
    }
    renderLayoutsDir();
    getJSON("/api/update").then(applyUpdateState).catch(() => {});
  }

  onChange(() => {
    updateLangPill();
    renderUpdate();
    initEditorBar();
    renderTabs();
    resetDelete();
    if (current) renderPanels();
    renderDevices();
    renderLayoutsDir();
    for (const [k, v] of Object.entries(lastStatus)) setStatus(k, v);
    if (connectedOnce) setPill("pill-conn", wsUp ? "ok" : "bad", t(wsUp ? "conn.running" : "conn.notRunning"));
    if (learn) $("learn-title").innerHTML = t("learn.title", { sec: Math.max(0, learn.left) });
  });

  async function start() {
    layouts = await getJSON("/api/layouts");
    await loadOverlays();
  }

  // Remember which settings accordions the user leaves open.
  try {
    const savedAcc = JSON.parse(localStorage.getItem("clackcast.acc") || "{}");
    for (const d of document.querySelectorAll("details.acc[id]")) {
      if (typeof savedAcc[d.id] === "boolean") d.open = savedAcc[d.id];
      d.addEventListener("toggle", () => {
        const cur = JSON.parse(localStorage.getItem("clackcast.acc") || "{}");
        cur[d.id] = d.open;
        localStorage.setItem("clackcast.acc", JSON.stringify(cur));
      });
    }
  } catch {}

  loadInfo().catch(console.error);
  start().catch(console.error);
  connect();
})();
