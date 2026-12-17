// Clackcast overlay: draws a layout and lights it up from live input events.
//
// URL options:  /overlay?layout=osu&scale=1.5&accent=ff4fa3&counts=1
//
// A layout item's "bind" says what lights it up (a string or a list of them):
//   key:KeyZ            keyboard key (web KeyboardEvent.code names)
//   mouse:left          left/right/middle/back/forward/wheelup/wheeldown
//   pad:south           gamepad button (south/east/west/north, dpup, leftshoulder, ...)
//   axis:lefttrigger>0.5  gamepad axis past a threshold (also < for negative)
//   jbtn:3, jhat:0:up, jaxis:2>0.5   raw buttons of controllers SDL can't map

(() => {
  const params = new URLSearchParams(location.search);
  const layoutId = params.get("layout") || "osu";
  const scale = parseFloat(params.get("scale") || "1") || 1;
  const board = document.getElementById("board");

  const MIN_LIT_MS = 70;   // keep very quick taps visible for a few frames
  const PAD = 8;           // px around the layout

  let layout = null;
  let unit = 64;
  let gap = 6;
  let brand = params.get("brand") || "xbox";
  let showCounts = false;

  const devices = new Map();     // id -> device info
  const held = new Map();        // bind key -> Set of sources holding it
  const axes = new Map();        // "axis:leftx" -> value
  const views = [];              // rendered items
  const byBind = new Map();      // bind key -> views that depend on it
  const pressTimes = [];         // for the per-second counter
  let total = 0;
  let statKeys = null;           // binds that count toward kps/total

  // ---------- binds ----------

  function parseBind(text) {
    const m = /^(axis|jaxis):([\w]+)\s*([<>])\s*(-?[\d.]+)$/.exec(text);
    if (m) return { kind: "threshold", key: `${m[1]}:${m[2]}`, op: m[3], value: parseFloat(m[4]) };
    return { kind: "button", key: text };
  }

  function bindList(b) {
    if (b == null) return [];
    return (Array.isArray(b) ? b : [b]).map(parseBind);
  }

  function isActive(view) {
    return view.binds.some((b) => {
      if (b.kind === "button") return (held.get(b.key)?.size || 0) > 0;
      const v = axes.get(b.key) ?? 0;
      return b.op === ">" ? v > b.value : v < b.value;
    });
  }

  // ---------- rendering ----------

  function pick(value) {
    // Labels and colors can differ per controller brand: {"xbox":"A","ps":"✕"}
    if (value && typeof value === "object") return value[brand] ?? value.default ?? value.xbox ?? "";
    return value ?? "";
  }

  function render() {
    board.innerHTML = "";
    views.length = 0;
    byBind.clear();

    unit = layout.unit || 64;
    gap = layout.gap ?? 6;
    showCounts = params.has("counts") ? params.get("counts") !== "0" : !!layout.counts;
    board.style.setProperty("--u", unit + "px");

    const theme = { ...(layout.theme || {}) };
    if (params.get("accent")) theme.accent = "#" + params.get("accent").replace(/^#/, "");
    for (const [k, v] of Object.entries(theme)) document.documentElement.style.setProperty("--" + k, v);

    let maxX = 0, maxY = 0;
    statKeys = new Set();

    for (const item of layout.items || []) {
      const type = item.type || "button";
      const x = item.x || 0, y = item.y || 0, w = item.w || 1, h = item.h || 1;
      maxX = Math.max(maxX, x + w);
      maxY = Math.max(maxY, y + h);

      const el = document.createElement("div");
      el.className = `item ${type}`;
      el.style.left = PAD + x * unit + gap / 2 + "px";
      el.style.top = PAD + y * unit + gap / 2 + "px";
      el.style.width = w * unit - gap + "px";
      el.style.height = h * unit - gap + "px";
      if (item.shape === "round") el.classList.add("round");
      if (item.small || h < 0.75) el.classList.add("small");
      if (item.vertical) el.classList.add("vertical");

      const view = { item, type, el, binds: bindList(item.bind), lit: false, litAt: 0, count: 0 };

      if (type === "stick") {
        view.dot = document.createElement("div");
        view.dot.className = "dot";
        el.appendChild(view.dot);
        view.axisX = item.axes?.[0];
        view.axisY = item.axes?.[1];
      } else if (type === "bar") {
        view.fill = document.createElement("div");
        view.fill.className = "fill";
        el.appendChild(view.fill);
        view.axis = item.axis;
        view.range = item.range || [0, 1];
      }

      if (type === "kps" || type === "total") {
        el.classList.add("stat");
        view.value = document.createElement("span");
        view.value.className = "value";
        view.value.textContent = "0";
        el.appendChild(view.value);
      }

      view.label = document.createElement("span");
      view.label.className = "label";
      el.appendChild(view.label);

      if (type === "button" && showCounts && item.count !== false) {
        view.counter = document.createElement("span");
        view.counter.className = "count";
        view.counter.textContent = "0";
        el.appendChild(view.counter);
      }

      board.appendChild(el);
      views.push(view);

      const deps = view.binds.map((b) => b.key);
      if (view.axis) deps.push(view.axis);
      if (view.axisX) deps.push(view.axisX, view.axisY);
      for (const key of deps) {
        if (!byBind.has(key)) byBind.set(key, []);
        byBind.get(key).push(view);
      }
      if (type === "button" && item.stat !== false) {
        for (const b of view.binds) statKeys.add(b.key);
      }
    }

    applyBrand();
    board.style.width = maxX * unit + PAD * 2 + "px";
    board.style.height = maxY * unit + PAD * 2 + "px";
    board.style.transform = `scale(${scale})`;
  }

  function applyBrand() {
    for (const v of views) {
      const { item } = v;
      let label = pick(item.label);
      if (v.type === "kps") label = item.label ?? "KPS";
      if (v.type === "total") label = item.label ?? "TOTAL";
      v.label.textContent = label;
      const color = pick(item.color);
      if (color) {
        v.el.style.setProperty("--c", color);
        if (v.type === "button") v.el.classList.add("tinted");
      } else {
        v.el.style.removeProperty("--c");
        v.el.classList.remove("tinted");
      }
    }
  }

  function update(view) {
    if (view.type === "bar") {
      const [lo, hi] = view.range;
      const v = axes.get(view.axis) ?? lo;
      const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
      view.fill.style.transform = view.item.vertical ? `scaleY(${t})` : `scaleX(${t})`;
    }
    if (view.type === "stick") {
      const x = axes.get(view.axisX) ?? 0;
      const y = axes.get(view.axisY) ?? 0;
      const travel = 29; // % of the stick's size
      view.dot.style.transform = `translate(${x * travel * 2.4}%, ${y * travel * 2.4}%)`;
    }

    const active = isActive(view);
    if (active === view.lit) return;
    if (active) {
      view.lit = true;
      view.litAt = performance.now();
      view.el.classList.add("on");
      if (view.counter) {
        view.count++;
        view.counter.textContent = view.count;
      }
    } else {
      const shown = performance.now() - view.litAt;
      const off = () => {
        if (!isActive(view)) {
          view.lit = false;
          view.el.classList.remove("on");
        }
      };
      if (shown >= MIN_LIT_MS) off();
      else setTimeout(off, MIN_LIT_MS - shown);
    }
  }

  function changed(key) {
    const list = byBind.get(key);
    if (list) for (const v of list) update(v);
  }

  // ---------- input state ----------

  function setHeld(key, source, down) {
    let set = held.get(key);
    if (!set) held.set(key, (set = new Set()));
    const was = set.size > 0;
    if (down) set.add(source);
    else set.delete(source);
    if (!was && set.size > 0 && statKeys?.has(key)) {
      total++;
      pressTimes.push(performance.now());
    }
    changed(key);
  }

  function setAxis(key, value) {
    axes.set(key, value);
    changed(key);
  }

  function useDevice(id) {
    const d = devices.get(id);
    if (d && d.brand && d.brand !== "generic" && d.brand !== brand && !params.get("brand")) {
      brand = d.brand;
      applyBrand();
    }
  }

  function handle(e) {
    switch (e.t) {
      case "hello":
        devices.clear();
        for (const d of e.devices || []) devices.set(d.id, d);
        for (const d of e.devices || []) useDevice(d.id);
        break;
      case "device":
        if (e.connected) {
          devices.set(e.id, e);
          useDevice(e.id);
        } else {
          devices.delete(e.id);
          // Release anything that device was holding.
          for (const [key, set] of held) if (set.delete(e.id)) changed(key);
        }
        break;
      case "key":
        setHeld("key:" + e.code, "kb", e.down);
        break;
      case "mouse":
        setHeld("mouse:" + e.btn, "mouse", e.down);
        break;
      case "pad":
        useDevice(e.id);
        setHeld("pad:" + e.btn, e.id, e.down);
        break;
      case "axis":
        setAxis("axis:" + e.axis, e.v);
        break;
      case "jbtn":
        setHeld("jbtn:" + e.btn, e.id, e.down);
        break;
      case "jaxis":
        setAxis("jaxis:" + e.axis, e.v);
        break;
      case "jhat": {
        const dirs = { up: 1, right: 2, down: 4, left: 8 };
        for (const [name, bit] of Object.entries(dirs)) {
          setHeld(`jhat:${e.hat}:${name}`, e.id, (e.v & bit) !== 0);
        }
        break;
      }
    }
  }

  // Keys-per-second and total counters
  setInterval(() => {
    const now = performance.now();
    while (pressTimes.length && now - pressTimes[0] > 1000) pressTimes.shift();
    for (const v of views) {
      if (v.type === "kps") v.value.textContent = pressTimes.length;
      if (v.type === "total") v.value.textContent = total;
    }
  }, 100);

  // ---------- connection ----------

  let offlineBadge = null;
  function setOffline(off) {
    if (off && !offlineBadge && !params.has("nobadge")) {
      offlineBadge = document.createElement("div");
      offlineBadge.className = "offline";
      offlineBadge.textContent = "Clackcast not running";
      document.body.appendChild(offlineBadge);
    } else if (!off && offlineBadge) {
      offlineBadge.remove();
      offlineBadge = null;
    }
  }

  function connect(delay = 500) {
    const ws = new WebSocket(`ws://${location.host}/ws`);
    ws.onopen = () => {
      setOffline(false);
      delay = 500;
    };
    ws.onmessage = (m) => {
      try {
        handle(JSON.parse(m.data));
      } catch (err) {
        console.error(err);
      }
    };
    ws.onclose = () => {
      setOffline(true);
      // Release everything so nothing stays stuck "pressed".
      for (const [key, set] of held) {
        set.clear();
        changed(key);
      }
      setTimeout(() => connect(Math.min(delay * 2, 5000)), delay);
    };
  }

  async function loadLayout() {
    try {
      const res = await fetch(`/api/layouts/${encodeURIComponent(layoutId)}`);
      if (!res.ok) throw new Error(`layout "${layoutId}" not found`);
      layout = await res.json();
      render();
    } catch (err) {
      board.innerHTML = `<div class="offline">${err.message}</div>`;
      setTimeout(loadLayout, 3000);
      return;
    }
    connect();
  }

  loadLayout();
})();
