// Clackcast settings window: the user's overlays (one OBS link each), a live
// preview to click on, and the panels that edit what the overlay shows.
// Every change goes to the preview at once and is saved shortly after; the
// app then pushes it to the overlay in OBS.

(() => {
  const $ = (id) => document.getElementById(id);
  const PAD = 8; // keep in sync with overlay.js
  const DEFAULTS = { accent: "#b04cff", cap: "#14121c", capAlpha: 0.78, text: "#f6f3ff", bg: "#000000", body: "#141418" };

  const devices = new Map();
  let overlays = [];
  let current = null;        // the overlay being edited (its config object)
  let layouts = [];          // [{id, name, description}]
  const layoutCache = new Map();
  let layout = null;         // current overlay's layout
  let selected = -1;         // picked item index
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
  function editOf(i) {
    return current.edits?.[current.layout]?.[i] || {};
  }
  function setEdit(i, patch, opts) {
    const all = edits();
    const next = { ...(all[i] || {}), ...patch };
    for (const k of Object.keys(next)) if (next[k] == null || next[k] === false) delete next[k];
    if (Object.keys(next).length) all[i] = next;
    else delete all[i];
    changed(opts);
  }
  function style() {
    return (current.style ??= {});
  }

  // Preview right away, save a moment later (typing in a field sends one save).
  let saveTimer = null;
  function changed({ redraw = true } = {}) {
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
    const add = el("button", { type: "button", className: "tab add", textContent: "+ New overlay" });
    add.addEventListener("click", addOverlay);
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
    const url = `${location.origin}/overlay?o=${id}`;
    $("ov-url").value = url;
    $("ov-name").value = current.name;
    $("ov-delete").hidden = overlays.length <= 1;
    resetDelete();
    $("preview").src = `/overlay?o=${encodeURIComponent(id)}&edit=1&nobadge`;
    renderTabs();
    renderPanels();
  }

  async function addOverlay() {
    const o = await getJSON("/api/overlays", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ layout: current?.layout || "osu" }),
    });
    overlays.push(o);
    await openOverlay(o.id);
    $("ov-name").focus();
    $("ov-name").select();
  }

  $("ov-name").addEventListener("input", () => {
    current.name = $("ov-name").value;
    for (const t of $("tabs").querySelectorAll(".tab.active")) t.textContent = current.name || "Untitled";
    changed({ redraw: false });
  });

  // Delete asks for a second click instead of a popup.
  let deleteArmed = null;
  function resetDelete() {
    clearTimeout(deleteArmed);
    deleteArmed = null;
    $("ov-delete").textContent = "Delete";
    $("ov-delete").classList.remove("danger");
  }
  $("ov-delete").addEventListener("click", async () => {
    if (!deleteArmed) {
      $("ov-delete").textContent = "Click again to delete";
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
    btn.textContent = "Copied";
    btn.classList.add("done");
    setTimeout(() => {
      btn.textContent = "Copy link";
      btn.classList.remove("done");
    }, 1400);
  });
  $("ov-url").addEventListener("focus", () => $("ov-url").select());

  // ---------- preview <-> page ----------

  addEventListener("message", (ev) => {
    if (ev.origin !== location.origin || ev.data?.clackcast !== "pick") return;
    select(ev.data.index);
  });

  function select(index) {
    selected = index;
    $("preview").contentWindow?.postMessage({ clackcast: "select", index }, location.origin);
    renderItemPanel();
  }

  // ---------- panels ----------

  function renderPanels() {
    renderItemPanel();
    renderLayouts();
    renderLook();
    renderCounters();
    renderSize();
  }

  const TYPE_NAMES = { button: "Key", bar: "Meter", stick: "Stick", kps: "Presses per second", total: "Total presses" };

  function prettyBind(b) {
    const [kind, a, c] = b.split(":");
    const keyName = (code) =>
      code
        .replace(/^Key/, "")
        .replace(/^Digit/, "")
        .replace(/^Arrow(\w+)/, "$1 arrow")
        .replace(/^Numpad/, "Num ")
        .replace(/(Left|Right)$/, " $1")
        .trim();
    switch (kind) {
      case "key": return keyName(a);
      case "mouse": return "Mouse " + a;
      case "pad": return "Controller " + ({ leftshoulder: "left bumper", rightshoulder: "right bumper", leftstick: "left stick click", rightstick: "right stick click", back: "back / share", start: "start / options", guide: "home button", misc1: "mute / capture", dpup: "d-pad up", dpdown: "d-pad down", dpleft: "d-pad left", dpright: "d-pad right" }[a] || a);
      case "axis": return "Controller " + a;
      case "jbtn": return "Button " + a;
      case "jhat": return `Hat ${a} ${c}`;
      case "jaxis": return "Axis " + a;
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
    const base = layout?.items?.[selected];
    if (!base) {
      panel.append(
        el("h2", { textContent: "Selected key" }),
        el("p", { className: "hint", textContent: "Click a key in the preview to rename it, change which key it listens to, or hide it." }),
      );
      return;
    }
    const ed = editOf(selected);
    const type = base.type || "button";
    const item = { ...base, ...(typeof ed.label === "string" ? { label: ed.label } : {}), ...(ed.bind ? { bind: ed.bind } : {}) };
    const defaultLabel = type === "kps" ? "KPS" : type === "total" ? "TOTAL" : labelText(base.label);
    const brandLabel = base.label && typeof base.label === "object";

    const firstBind = bindsOf(item)[0];
    const fallbackName = firstBind ? prettyBind(firstBind).replace(/^Controller /, "") : TYPE_NAMES[type];
    const nameOf = (label) => label || fallbackName.charAt(0).toUpperCase() + fallbackName.slice(1);
    panel.append(
      el("div", { className: "item-head" },
        el("h2", { textContent: nameOf(labelText(item.label)) }),
        el("span", { className: "tag", textContent: TYPE_NAMES[type] || type })),
    );

    // Label
    const label = el("input", { id: "item-label", value: typeof ed.label === "string" ? ed.label : defaultLabel, maxLength: 24, spellcheck: false });
    label.addEventListener("input", () => {
      setEdit(selected, { label: label.value === defaultLabel ? null : label.value }, { redraw: false });
      panel.querySelector(".item-head h2").textContent = nameOf(label.value);
    });
    label.addEventListener("change", renderItemPanel);
    panel.append(field("Label", label, brandLabel ? "Follows the controller (Xbox, PlayStation, Switch) until you change it." : null));

    // What it listens to
    if (type === "button") {
      const chips = el("div", { className: "binds" }, ...bindsOf(item).map((b) => el("span", { className: "chip", textContent: prettyBind(b) })));
      const change = el("button", { type: "button", className: "quiet", textContent: "Change…" });
      change.addEventListener("click", async () => {
        const bind = await captureBind();
        if (bind) setEdit(selected, { bind: bind });
      });
      panel.append(field("Lights up with", el("div", { className: "bind-row" }, chips, change)));
    } else if (type === "stick" || type === "bar") {
      const what = type === "stick" ? (item.axes || []).map(prettyBind).join(" + ") : prettyBind(item.axis || "");
      panel.append(field("Follows", el("span", { className: "chip", textContent: what })));
    }

    // Show / hide
    panel.append(toggle("Show on the overlay", !ed.hidden, (on) => setEdit(selected, { hidden: !on })));

    if (Object.keys(ed).length) {
      const reset = el("button", { type: "button", className: "link", textContent: "Undo my changes to this key" });
      reset.addEventListener("click", () => {
        delete edits()[selected];
        changed();
      });
      panel.append(reset);
    }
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

  function renderLayouts() {
    const wrap = $("layouts");
    wrap.innerHTML = "";
    for (const l of layouts) {
      const on = l.id === current.layout;
      const btn = el("button", { type: "button", className: "layout-opt" + (on ? " on" : ""), role: "radio", ariaChecked: String(on) },
        el("strong", { textContent: l.name }),
        el("span", { textContent: l.description }));
      btn.addEventListener("click", async () => {
        if (current.layout === l.id) return;
        layout = await getLayout(l.id);
        current.layout = l.id;
        selected = -1;
        changed();
      });
      wrap.append(btn);
    }
  }

  function colorRow(name, key, fallback) {
    const input = el("input", { type: "color", value: style()[key] || fallback });
    input.addEventListener("input", () => {
      style()[key] = input.value;
      changed({ redraw: false });
    });
    return el("label", { className: "row" }, el("span", { textContent: name }), input);
  }

  function renderLook() {
    const look = $("look");
    look.innerHTML = "";
    const st = style();
    const theme = layout?.theme || {};

    if (layout?.art) look.append(colorRow("Controller color", "body", theme.body || DEFAULTS.body));
    look.append(colorRow("Pressed color", "accent", theme.accent || DEFAULTS.accent));
    if (!layout?.art) look.append(colorRow("Key color", "cap", DEFAULTS.cap));

    const alpha = el("input", { type: "range", min: 0, max: 1, step: 0.02, value: st.capAlpha ?? DEFAULTS.capAlpha });
    alpha.addEventListener("input", () => {
      st.capAlpha = parseFloat(alpha.value);
      changed({ redraw: false });
    });
    if (!layout?.art) look.append(el("label", { className: "row" }, el("span", { textContent: "Key opacity" }), alpha));
    look.append(colorRow("Text color", "text", DEFAULTS.text));

    const bgMode = el("select", {},
      el("option", { value: "none", textContent: "See-through" }),
      el("option", { value: "color", textContent: "Solid color" }));
    bgMode.value = st.bg ? "color" : "none";
    bgMode.addEventListener("change", () => {
      st.bg = bgMode.value === "color" ? st.lastBg || DEFAULTS.bg : null;
      changed();
    });
    look.append(el("label", { className: "row" }, el("span", { textContent: "Background" }), bgMode));
    if (st.bg) {
      const bg = el("input", { type: "color", value: st.bg });
      bg.addEventListener("input", () => {
        st.bg = st.lastBg = bg.value;
        changed({ redraw: false });
      });
      look.append(el("label", { className: "row sub" }, el("span", { textContent: "Background color" }), bg));
    }

    const usesController = (layout?.items || []).some((i) => i.label && typeof i.label === "object");
    if (usesController) {
      const brand = el("select", {},
        el("option", { value: "auto", textContent: "Match my controller" }),
        el("option", { value: "xbox", textContent: "Xbox" }),
        el("option", { value: "ps", textContent: "PlayStation" }),
        el("option", { value: "switch", textContent: "Nintendo" }));
      brand.value = current.brand || "auto";
      brand.addEventListener("change", () => {
        current.brand = brand.value;
        changed({ redraw: false });
      });
      look.append(el("label", { className: "row" }, el("span", { textContent: "Button labels" }), brand));
    }

    if (Object.keys(st).some((k) => st[k] != null) || current.brand) {
      const reset = el("button", { type: "button", className: "link", textContent: "Reset look" });
      reset.addEventListener("click", () => {
        current.style = {};
        delete current.brand;
        changed();
      });
      look.append(reset);
    }
  }

  function renderCounters() {
    const box = $("counters");
    box.innerHTML = "";
    const perKey = typeof current.counts === "boolean" ? current.counts : !!layout?.counts;
    box.append(toggle("Press count on each key", perKey, (on) => {
      current.counts = on;
      changed();
    }));
    (layout?.items || []).forEach((it, i) => {
      if (it.type !== "kps" && it.type !== "total") return;
      box.append(toggle(TYPE_NAMES[it.type], !editOf(i).hidden, (on) => setEdit(i, { hidden: !on })));
    });
    if (box.children.length === 1) {
      box.append(el("p", { className: "hint small", textContent: "This layout has no presses-per-second or total counters." }));
    }
  }

  // Same bounds as the overlay draws (visible items, PAD around).
  function renderSize() {
    const unit = layout?.unit || 64;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const boxes = (layout?.items || []).filter((_, i) => !editOf(i).hidden);
    if (layout?.art) boxes.push(layout.art); // the controller picture always shows
    for (const it of boxes) {
      minX = Math.min(minX, it.x || 0);
      minY = Math.min(minY, it.y || 0);
      maxX = Math.max(maxX, (it.x || 0) + (it.w || 1));
      maxY = Math.max(maxY, (it.y || 0) + (it.h || 1));
    }
    const out = $("obs-size");
    if (maxX < minX) {
      out.textContent = "";
      return;
    }
    const w = Math.ceil((maxX - minX) * unit + PAD * 2);
    const h = Math.ceil((maxY - minY) * unit + PAD * 2);
    out.textContent = `Sharpest OBS size: ${w} × ${h}.`;
  }

  // ---------- "press the new key" ----------

  let cancelPointerAt = 0;
  $("capture-cancel").addEventListener("pointerdown", () => (cancelPointerAt = performance.now()));
  $("capture-cancel").addEventListener("click", () => endCapture(null));
  document.addEventListener("keydown", (e) => {
    if (!capture) return;
    e.preventDefault();
    if (e.code === "Escape") endCapture(null);
  });

  function captureBind() {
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
    if (e.t === "pad" && e.down) bind = "pad:" + e.btn;
    if (e.t === "jbtn" && e.down) bind = "jbtn:" + e.btn;
    if (e.t === "jhat" && dirs[e.v]) bind = `jhat:${e.hat}:${dirs[e.v]}`;
    if ((e.t === "axis" || e.t === "jaxis") && Math.abs(e.v) > 0.6) {
      bind = `${e.t}:${e.axis}${e.v > 0 ? ">0.5" : "<-0.5"}`;
    }
    if (bind === "") endCapture(null);
    else if (bind) endCapture(bind);
  }

  // ---------- live status ----------

  function setPill(id, state, text) {
    const pill = $(id);
    pill.dataset.state = state;
    pill.textContent = text;
  }

  function setStatus(name, value) {
    if (name === "keyboard") {
      const map = {
        ok: ["ok", "Keyboard + mouse"],
        "needs-permission": ["warn", "Keyboard: needs permission"],
        error: ["bad", "Keyboard: error"],
        unsupported: ["bad", "Keyboard: not supported"],
      };
      const [state, text] = map[value] || ["wait", "Keyboard"];
      setPill("pill-kb", state, text);
      $("perm-banner").hidden = value !== "needs-permission";
    }
    if (name === "controllers" && value === "error") setPill("pill-pads", "bad", "Controllers: error");
  }

  function renderDevices() {
    const ul = $("devices");
    ul.innerHTML = "";
    if (!devices.size) ul.append(el("li", { className: "empty", textContent: "None plugged in" }));
    const kinds = { gamepad: "Controller", guitar: "Guitar", drums: "Drum kit", wheel: "Wheel", arcade: "Arcade stick", flight: "Flight stick", dance: "Dance pad" };
    const brands = { xbox: "Xbox", ps: "PlayStation", switch: "Nintendo", generic: "Generic" };
    for (const d of devices.values()) {
      const meta = [kinds[d.kind] || d.kind, brands[d.brand] || d.brand];
      if (!d.mapped) meta.push("raw buttons (needs a custom layout)");
      ul.append(el("li", {}, el("span", { className: "name", textContent: d.name }), el("span", { className: "meta", textContent: meta.join(" · ") })));
    }
    const n = devices.size;
    setPill("pill-pads", n ? "ok" : "wait", n ? `${n} controller${n > 1 ? "s" : ""}` : "No controllers");
  }

  const log = $("log");
  function addChip(text, kind) {
    log.querySelector(".empty")?.remove();
    log.prepend(el("span", { className: `chip ${kind}`, textContent: text }));
    while (log.children.length > 24) log.lastChild.remove();
  }

  function handle(e) {
    if (capture) captureEvent(e);
    switch (e.t) {
      case "hello":
        devices.clear();
        for (const d of e.devices || []) devices.set(d.id, d);
        for (const [k, v] of Object.entries(e.status || {})) setStatus(k, v);
        renderDevices();
        break;
      case "status":
        setStatus(e.name, e.value);
        break;
      case "notice":
        showNotice(e.message);
        break;
      case "device":
        if (e.connected) devices.set(e.id, e);
        else devices.delete(e.id);
        renderDevices();
        break;
      case "key":
        if (e.down) addChip(prettyBind("key:" + e.code), "key");
        break;
      case "mouse":
        if (e.down) addChip("Mouse " + e.btn, "mouse");
        break;
      case "pad":
        if (e.down) addChip(e.btn, "pad");
        break;
      case "jbtn":
        if (e.down) addChip("button " + e.btn, "pad");
        break;
      case "jhat":
        if (e.v) addChip(`hat ${e.hat}:${e.v}`, "pad");
        break;
    }
  }

  function showNotice(text) {
    if (!text) return;
    let el = document.getElementById("notice-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "notice-toast";
      el.className = "notice-toast";
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add("show");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove("show"), 3000);
  }

  function connect(delay = 500) {
    const ws = new WebSocket(`ws://${location.host}/ws`);
    ws.onopen = () => {
      setPill("pill-conn", "ok", "Running");
      delay = 500;
    };
    ws.onmessage = (m) => handle(JSON.parse(m.data));
    ws.onclose = () => {
      setPill("pill-conn", "bad", "Clackcast is not running");
      setTimeout(() => connect(Math.min(delay * 2, 5000)), delay);
    };
  }

  async function loadInfo() {
    const info = await getJSON("/api/info");
    $("version").textContent = "v" + info.version;
    if (info.layoutsDir) {
      $("layouts-dir").innerHTML = "";
      $("layouts-dir").append(
        "Your own layouts: put .json files in ",
        el("code", { textContent: info.layoutsDir }),
        " (tray menu → Open custom layouts folder).",
      );
    }
  }

  async function start() {
    layouts = await getJSON("/api/layouts");
    await loadOverlays();
  }

  loadInfo().catch(console.error);
  start().catch(console.error);
  connect();
})();
