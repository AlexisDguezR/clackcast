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
    for (const k of Object.keys(next)) if (next[k] == null || next[k] === false) delete next[k];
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

  async function addKey() {
    const bind = await captureBind();
    if (!bind) return;
    // Next free spot on the top row.
    let x = 0;
    allItems().forEach((_, i) => {
      const it = placed(i);
      if (it.type === "kps" || it.type === "total" || editOf(i).hidden) return;
      if ((it.y || 0) < 1) x = Math.max(x, (it.x || 0) + (it.w || 1));
    });
    added(true).push({ label: shortLabel(bind), bind, x, y: 0 });
    changed();
    select(allItems().length - 1);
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
    changed();
    select(-1);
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
    selection = [];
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
    }
  });

  // index = one item (-1 = none), or a list of items.
  function select(index) {
    selection = Array.isArray(index) ? index : index >= 0 ? [index] : [];
    selected = selection.length === 1 ? selection[0] : -1;
    $("preview").contentWindow?.postMessage({ clackcast: "select", index: selected, indices: selection }, location.origin);
    renderItemPanel();
  }

  // Several keys picked: change them together.
  function renderGroupPanel(panel) {
    const all = allItems();
    const picked = selection.filter((i) => all[i]);
    const own = picked.filter((i) => !isAdded(i));
    const mine = picked.filter((i) => isAdded(i));
    panel.append(
      el("div", { className: "item-head" },
        el("h2", { textContent: `${picked.length} keys selected` }),
        el("span", { className: "tag", textContent: "Group" })),
      el("p", { className: "hint", textContent: "Drag any of them to move them all. Shift-click a key to add or drop it." }),
    );
    if (own.length) {
      const allHidden = own.every((i) => editOf(i).hidden);
      panel.append(toggle("Show on the overlay", !allHidden, (on) => {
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
        textContent: mine.length === 1 ? "Remove the added key" : `Remove the ${mine.length} added keys` });
      remove.addEventListener("click", () => {
        // Highest first, so the earlier positions stay put.
        for (const i of [...mine].sort((a, b) => b - a)) removeKey(i);
        select(-1);
      });
      actions.append(remove);
    }
    const clear = el("button", { type: "button", className: "quiet", textContent: "Clear selection" });
    clear.addEventListener("click", () => select(-1));
    actions.append(clear);
    panel.append(actions);
    if (picked.some((i) => Object.keys(editOf(i)).length)) {
      const reset = el("button", { type: "button", className: "link", textContent: "Undo my changes to these keys" });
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
    if (selection.length > 1) return renderGroupPanel(panel);
    const base = allItems()[selected];
    if (!base) {
      panel.append(
        el("h2", { textContent: "Selected key" }),
        el("p", { className: "hint", textContent: "Click a key in the preview to rename it, change which key it listens to, or hide it. Drag keys to move them. Drag on an empty spot to pick several at once." }),
        addKeyButton(),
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
      const binds = bindsOf(item);
      if (binds.length > 1) {
        // Several inputs (e.g. strum up / strum down): change each one on its own.
        const names = base.rock ? ["Up", "Down"] : [];
        const rows = binds.map((b, n) => {
          const change = el("button", { type: "button", className: "quiet", textContent: "Change…" });
          change.addEventListener("click", async () => {
            const bind = await captureBind(names[n] ? `${nameOf(labelText(item.label))}: ${names[n].toLowerCase()}` : null);
            if (!bind) return;
            const next = [...binds];
            next[n] = bind;
            setEdit(selected, { bind: next });
          });
          return el("div", { className: "bind-row" },
            el("span", { className: "bind-name", textContent: names[n] || `Input ${n + 1}` }),
            el("span", { className: "chip", textContent: prettyBind(b) }),
            change);
        });
        panel.append(field(base.rock ? "Moves with" : "Lights up with", el("div", { className: "bind-rows" }, ...rows)));
      } else {
        const chips = el("div", { className: "binds" }, ...binds.map((b) => el("span", { className: "chip", textContent: prettyBind(b) })));
        const change = el("button", { type: "button", className: "quiet", textContent: "Change…" });
        change.addEventListener("click", async () => {
          const bind = await captureBind();
          if (bind) setEdit(selected, { bind: bind });
        });
        panel.append(field("Lights up with", el("div", { className: "bind-row" }, chips, change)));
      }
    } else if (type === "stick" || type === "bar") {
      const what = type === "stick" ? (item.axes || []).map(prettyBind).join(" + ") : prettyBind(item.axis || "");
      panel.append(field("Follows", el("span", { className: "chip", textContent: what })));
    }

    // Show / hide, or remove a key the user added
    if (isAdded(selected)) {
      const remove = el("button", { type: "button", className: "quiet", textContent: "Remove this key" });
      remove.addEventListener("click", () => removeKey(selected));
      panel.append(remove);
    } else {
      panel.append(toggle("Show on the overlay", !ed.hidden, (on) => setEdit(selected, { hidden: !on })));
    }

    if (Object.keys(ed).length) {
      const reset = el("button", { type: "button", className: "link", textContent: "Undo my changes to this key" });
      reset.addEventListener("click", () => {
        delete edits()[selected];
        changed();
      });
      panel.append(reset);
    }
    panel.append(addKeyButton());
  }

  function addKeyButton() {
    const btn = el("button", { type: "button", className: "add-key", textContent: "+ Add key" });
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
    const entry = layouts.find((l) => l.id === id);
    if (entry?.group) localStorage.setItem("clackcast.style." + entry.group, id);
    changed();
  }

  // Styles of one picture (the two guitars) show as one choice; the style is
  // picked in Look.
  function openPicker() {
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
    $("layout-change").focus();
  }
  $("layout-change").addEventListener("click", openPicker);
  $("picker-close").addEventListener("click", closePicker);
  $("picker").addEventListener("click", (ev) => { if (ev.target === $("picker")) closePicker(); });
  $("picker").addEventListener("keydown", (ev) => { if (ev.key === "Escape") closePicker(); });

  function renderLayouts() {
    // The one in use, shown in the side panel.
    const now = layouts.find((l) => l.id === current.layout);
    $("layout-now").replaceChildren(
      el("strong", { textContent: now ? now.groupName || now.name : current.layout }),
      el("span", { textContent: now?.group ? `${now.variant || ""} · change the style in Look` : now?.description || "" }));
    const wrap = $("layouts");
    wrap.innerHTML = "";
    const seen = new Set();
    for (const l of layouts) {
      if (l.group && seen.has(l.group)) continue;
      if (l.group) seen.add(l.group);
      const members = l.group ? layouts.filter((m) => m.group === l.group) : [l];
      const on = members.some((m) => m.id === current.layout);
      const btn = el("button", { type: "button", className: "layout-opt" + (on ? " on" : ""), role: "radio", ariaChecked: String(on) },
        el("strong", { textContent: l.groupName || l.name }),
        el("span", { textContent: l.group ? `${l.description} ${members.length} styles: pick one in Look.` : l.description }));
      const last0 = l.group && localStorage.getItem("clackcast.style." + l.group);
      btn.dataset.id = on ? current.layout : members.some((m) => m.id === last0) ? last0 : l.id;
      btn.addEventListener("click", () => {
        closePicker();
        if (on) return;
        const last = l.group && localStorage.getItem("clackcast.style." + l.group);
        useLayout(members.some((m) => m.id === last) ? last : l.id).catch(console.error);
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

    // Style of the picture (e.g. which guitar).
    const entry = layouts.find((l) => l.id === current.layout);
    if (entry?.group) {
      const pickStyle = el("select", {}, ...layouts.filter((l) => l.group === entry.group)
        .map((l) => el("option", { value: l.id, textContent: l.variant || l.name })));
      pickStyle.value = current.layout;
      pickStyle.addEventListener("change", () => useLayout(pickStyle.value).catch(console.error));
      look.append(el("label", { className: "row" }, el("span", { textContent: (entry.groupName || "Picture") + " style" }), pickStyle));
    }

    if (layout?.flippable) {
      look.append(toggle("Flip (left-handed)", !!st.flip, (on) => {
        st.flip = on || undefined;
        changed();
      }));
    }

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

    // Key trails: presses flow up out of the keys (on by default in rhythm layouts).
    if ((!layout?.art || typeof layout?.trails === "boolean") && !st.art) {
      const on = typeof st.trails === "boolean" ? st.trails : !!layout?.trails;
      look.append(toggle("Key trails (presses flow up)", on, (v) => {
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
        look.append(slider("Trail length", "trailLength", 1, 10, 0.5, layout?.trailLength ?? 4));
        look.append(slider("Trail speed", "trailSpeed", 1, 15, 0.5, 5));
      }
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
      if (!file) return;
      const res = await fetch("/api/art", {
        method: "POST",
        headers: { "x-filename": file.name },
        body: file,
      });
      if (res.ok) {
        const data = await res.json();
        const prev = st.art;
        st.art = data.src;
        if (prev && prev !== st.art) cleanupArt(prev);
        changed();
      }
      fileInput.value = "";
    });
    const pickImg = el("button", { type: "button", className: "btn", textContent: st.art ? "Change image" : "Upload PNG" });
    pickImg.addEventListener("click", () => fileInput.click());
    const imgControls = el("span", { style: "display:flex;gap:6px;align-items:center" }, fileInput, pickImg);
    if (st.art) {
      const clearImg = el("button", { type: "button", className: "link", textContent: "Clear" });
      clearImg.addEventListener("click", () => {
        const prev = st.art;
        delete st.art;
        cleanupArt(prev);
        changed();
      });
      imgControls.append(clearImg);
    }
    look.append(el("div", { className: "row" }, el("span", { textContent: "Controller image" }), imgControls));

    const hideRest = el("input", { type: "checkbox", checked: !!st.hideRest });
    hideRest.addEventListener("change", () => {
      st.hideRest = hideRest.checked || undefined;
      changed({ redraw: false });
    });
    look.append(el("label", { className: "row" }, el("span", { textContent: "Hide unpressed buttons" }), hideRest));

    if (Object.keys(st).some((k) => st[k] != null) || current.brand) {
      const reset = el("button", { type: "button", className: "link", textContent: "Reset look" });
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

  function renderCounters() {
    const box = $("counters");
    box.innerHTML = "";
    const perKey = typeof current.counts === "boolean" ? current.counts : !!layout?.counts;
    box.append(toggle("Press count on each key", perKey, (on) => {
      current.counts = on;
      changed();
    }));
    allItems().forEach((it, i) => {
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
    if (trailsOn && boxes.length) minY -= Math.min(12, Math.max(1, +(st.trailLength ?? layout?.trailLength ?? 4) || 4));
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
    if (setup && e.code === "Escape") return closeSetup();
    if (!capture) return;
    e.preventDefault();
    if (e.code === "Escape") endCapture(null);
  });

  function captureBind(what) {
    $("capture-title").textContent = what ? `Press the new key for ${what}` : "Press the new key";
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
  const GUITAR_STEPS = [
    { to: "pad:south", name: "Green fret", color: "#2fd35a", accept: "button" },
    { to: "pad:east", name: "Red fret", color: "#ff3b3b", accept: "button" },
    { to: "pad:north", name: "Yellow fret", color: "#ffd32a", accept: "button" },
    { to: "pad:west", name: "Blue fret", color: "#2f8cff", accept: "button" },
    { to: "pad:leftshoulder", name: "Orange fret", color: "#ff8a1f", accept: "button" },
    { to: "pad:dpdown", name: "Strum down", glyph: "↓", accept: "either", hint: "Strum down once." },
    { to: "pad:dpup", name: "Strum up", glyph: "↑", accept: "either", hint: "Strum up once." },
    { to: "axis:rightx", name: "Whammy", glyph: "〰", color: "#a77bff", accept: "axis", hint: "Push the whammy bar all the way, then let it go." },
    { to: "pad:back", name: "Star power", glyph: "★", color: "#5ee7ff", accept: "either", hint: "Tilt the guitar up and back down, or press the star power button." },
    { to: "pad:start", name: "Start", glyph: "+", accept: "button", hint: "The start / pause button." },
  ];

  const DRUM_STEPS = [
    { to: "pad:east", name: "Red pad", color: "#ff3b3b", accept: "button", hint: "Hit the red drum pad once." },
    { to: "pad:north", name: "Yellow pad / hi-hat", color: "#ffd32a", accept: "button", hint: "Hit the yellow pad once." },
    { to: "pad:west", name: "Blue pad", color: "#2f8cff", accept: "button", hint: "Hit the blue pad once." },
    { to: "pad:south", name: "Green pad", color: "#2fd35a", accept: "button", hint: "Hit the green pad once." },
    { to: "pad:rightshoulder", name: "Orange cymbal", color: "#ff8a1f", accept: "button", hint: "Hit the orange cymbal once." },
    { to: "pad:leftshoulder", name: "Kick pedal", color: "#ff8a1f", accept: "either", hint: "Press the kick pedal once." },
    { to: "pad:start", name: "Start", glyph: "+", accept: "button", hint: "The start / pause button." },
  ];

  let setup = null; // { device, key, steps, i, picks: [], axes: Map, busy, testing }

  function rawName(key) {
    const [kind, a, b] = key.split(":");
    if (kind === "pad") return prettyBind(key);
    if (kind === "axis") return "Controller " + a;
    if (kind === "jbtn") return "Button " + a;
    if (kind === "jhat") return `Hat ${a} ${b}`;
    if (kind === "jaxis") return "Axis " + a;
    return key;
  }

  function openSetup(device) {
    const key = ClackMap.deviceKey(device);
    const steps = device.kind === "drums" ? DRUM_STEPS : GUITAR_STEPS;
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
    $("setup-skip").textContent = "Skip";
    $("setup-skip").hidden = done;
    $("setup-save").hidden = !done;
    $("setup-back").disabled = i === 0;
    setup.axes = new Map();
    if (done) {
      $("setup-title").textContent = "All set!";
      $("setup-hint").textContent = "Check the list, then save. Every overlay uses it right away.";
      $("setup-summary").replaceChildren(
        ...steps.map((st, n) =>
          el("li", {},
            el("span", { textContent: st.name }),
            el("span", { className: picks[n] ? "" : "muted", textContent: picks[n] ? rawName(picks[n].src) : "skipped" }),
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
    $("setup-title").textContent = st.accept === "axis" ? st.name : "Press: " + st.name;
    $("setup-hint").textContent = st.hint || "Press it once on the guitar.";
  }

  function pickStep(pick, label) {
    const st = setup.steps[setup.i];
    setup.picks[setup.i] = pick;
    setup.busy = true;
    $("setup-swatch").classList.add("got");
    $("setup-got").textContent = "Got it: " + label;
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
          $("setup-got").textContent = `That one is already ${setup.steps[used].name}. Press a different one, or Skip.`;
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
          $("setup-got").textContent = "Now let it go…";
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
      $("setup-got").textContent = "Could not save: " + (await res.text());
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
    $("setup-title").textContent = "Test your buttons";
    $("setup-hint").textContent = "Saved! Press any button or pad to verify it lights up.";
    $("setup-got").textContent = "";
    $("setup-got").className = "setup-got";
    $("setup-skip").textContent = "Done";
    $("setup-skip").hidden = false;
    $("setup-skip").focus();
    showNotice("Buttons saved");
  }

  async function resetSetup(device) {
    await fetch("/api/mappings/" + encodeURIComponent(ClackMap.deviceKey(device)), { method: "DELETE" });
    showNotice("Back to the default buttons");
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
      const saved = ClackMap.setupFor(d);
      if (!d.mapped && !saved) meta.push("raw buttons");
      const li = el("li", {}, el("span", { className: "name", textContent: d.name }), el("span", { className: "meta", textContent: meta.join(" · ") }));
      // Guitars, drums, and controllers SDL doesn't know (often through an adapter).
      if (d.kind === "guitar" || d.kind === "drums" || !d.mapped || saved) {
        const actions = el("div", { className: "device-actions" });
        const go = el("button", { type: "button", className: "quiet", textContent: saved ? "Redo setup" : "Set up buttons" });
        go.addEventListener("click", () => openSetup(d));
        actions.append(go);
        if (saved) {
          actions.append(el("span", { className: "set", textContent: "✓ Set up" }));
          const reset = el("button", { type: "button", className: "link", textContent: "Reset" });
          reset.addEventListener("click", () => resetSetup(d).catch(console.error));
          actions.append(reset);
        }
        li.append(actions);
      }
      ul.append(li);
    }
    const n = devices.size;
    setPill("pill-pads", n ? "ok" : "wait", n ? `${n} controller${n > 1 ? "s" : ""}` : "No controllers");
  }

  const log = $("log");
  // Short names for the live input list; a set-up guitar shows its parts.
  const PART_NAMES = Object.fromEntries(GUITAR_STEPS.map((st) => [st.to, st.name]));
  function chipName(key, device) {
    if (ClackMap.setupFor(device) && PART_NAMES[key]) return PART_NAMES[key].replace(" fret", "");
    const [kind, a, b] = key.split(":");
    if (kind === "pad") return a;
    if (kind === "jbtn") return "button " + a;
    if (kind === "jhat") return `hat ${a} ${b}`;
    return key;
  }

  function addChip(text, kind) {
    log.querySelector(".empty")?.remove();
    log.prepend(el("span", { className: `chip ${kind}`, textContent: text }));
    while (log.children.length > 24) log.lastChild.remove();
  }

  function handle(e) {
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
      case "mappings":
        ClackMap.set(e.mappings);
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
        else {
          devices.delete(e.id);
          if (setup?.device.id === e.id) closeSetup();
        }
        renderDevices();
        break;
      case "key":
        if (e.down) addChip(prettyBind("key:" + e.code), "key");
        break;
      case "mouse":
        if (e.down) addChip("Mouse " + e.btn, "mouse");
        break;
      case "pad":
      case "jbtn":
      case "jhat":
        for (const r of ClackMap.translate(e, devices.get(e.id))) {
          if (r.down) addChip(chipName(r.key, devices.get(e.id)), "pad");
        }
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
