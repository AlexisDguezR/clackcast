// Clackcast overlay: draws a layout and lights it up from live input events.
//
//   /overlay?o=<id>   one of the user's overlays (settings window). Fits the
//                     OBS source's box and follows changes live.
//   /overlay?layout=osu&scale=1.5&accent=ff4fa3&counts=1   a plain layout (old links)
//   &edit=1           used by the settings preview: click to pick items,
//                     hidden items show faintly, config comes by postMessage.
//
// A layout item's "bind" says what lights it up (a string or a list of them):
//   key:KeyZ            keyboard key (web KeyboardEvent.code names)
//   mouse:left          left/right/middle/back/forward/wheelup/wheeldown
//   pad:south           gamepad button (south/east/west/north, dpup, leftshoulder, ...)
//   axis:lefttrigger>0.5  gamepad axis past a threshold (also < for negative)
//   jbtn:3, jhat:0:up, jaxis:2>0.5   raw buttons of controllers SDL can't map

(() => {
  const params = new URLSearchParams(location.search);
  const overlayId = params.get("o");
  const editing = params.get("edit") === "1";
  const desktop = params.get("desktop") === "1";
  const fit = !!overlayId || params.has("fit");
  let layoutId = params.get("layout") || "osu";
  const scale = parseFloat(params.get("scale") || "1") || 1;
  const board = document.getElementById("board");
  if (desktop) {
    document.body.classList.add("desktop");
    const bar = document.createElement("div");
    bar.className = "desktop-bar";
    const mkBtn = (label, title, action) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.title = title;
      b.addEventListener("click", (ev) => {
        ev.stopPropagation();
        fetch("/api/desktop-overlay", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action }),
        }).catch(() => {});
      });
      return b;
    };
    bar.append(
      mkBtn("Lock", "Lock position & click-through (unlock from Tray or Settings)", "lock"),
      mkBtn("⚙", "Open Clackcast settings", "settings"),
      mkBtn("✕", "Close desktop overlay", "close"),
    );
    document.body.appendChild(bar);

    let dragging = false, lx = 0, ly = 0, pdx = 0, pdy = 0, raf = 0;
    const flushMove = () => {
      raf = 0;
      if (!pdx && !pdy) return;
      const dx = pdx, dy = pdy;
      pdx = pdy = 0;
      fetch("/api/desktop-overlay", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "move", dx, dy }),
      }).catch(() => {});
    };
    document.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0 || ev.target.closest(".desktop-bar")) return;
      ev.preventDefault();
      dragging = true;
      lx = ev.screenX;
      ly = ev.screenY;
      document.body.setPointerCapture?.(ev.pointerId);
    });
    document.addEventListener("pointermove", (ev) => {
      if (!dragging) return;
      pdx += ev.screenX - lx;
      pdy += ev.screenY - ly;
      lx = ev.screenX;
      ly = ev.screenY;
      if (!raf) raf = requestAnimationFrame(flushMove);
    });
    const stopDrag = () => { dragging = false; };
    document.addEventListener("pointerup", stopDrag);
    document.addEventListener("pointercancel", stopDrag);
  }
  let config = null;            // the user's overlay (?o=), null for plain layouts
  let selected = -1;            // item picked in the settings preview
  let selection = new Set();     // all picked items (drag-to-select, shift-click)
  const testPressed = new Set(); // items held via "Test press" in settings
  let boardW = 0, boardH = 0;
  let themeKeys = [];            // CSS variables the current theme set

  const MIN_LIT_MS = 70;   // keep very quick taps visible for a few frames
  const PAD = 8;           // px around the layout

  let layout = null;
  let unit = 64;
  let gap = 6;
  let brand = params.get("brand") || "xbox";
  let brandForced = false;
  let showCounts = false;
  let flip = false;              // left-handed: the picture is mirrored
  let dpad = null;               // the Xbox D-pad joined into one rocking piece

  // Key trails (rhythm games): each press sends a bar up out of the key; a
  // held key keeps growing its bar until it's let go. Drawn on one canvas
  // behind the keys, animated only while bars are on screen.
  const trails = { on: false, length: 4, speed: 5, canvas: null, ctx: null, k: 1, raf: 0 };

  const devices = new Map();     // id -> device info
  const held = new Map();        // bind key -> Set of sources holding it
  const axes = new Map();        // "axis:leftx" -> value
  const axisOwner = new Map();   // "axis:leftx" -> id of the controller that moved it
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
    if (testPressed.has(view.index)) return true;
    // A whammy arm lights up once it's pushed past half-way.
    if (view.item.shape === "whammy" && view.t > 0.5) return true;
    return view.binds.some(bindActive);
  }

  function bindActive(b) {
    if (!b) return false;
    if (b.kind === "button") return (held.get(b.key)?.size || 0) > 0;
    const v = axes.get(b.key) ?? 0;
    return b.op === ">" ? v > b.value : v < b.value;
  }

  // ---------- rendering ----------

  function pick(value) {
    // Labels and colors can differ per controller brand: {"xbox":"A","ps":"✕"}
    if (value && typeof value === "object") return value[brand] ?? value.default ?? value.xbox ?? "";
    return value ?? "";
  }

  // The layout's items, then the keys the user added to it in Clackcast.
  function allItems() {
    const added = config?.added?.[layoutId];
    const extra = Array.isArray(added)
      ? added
          .filter((a) => a && (typeof a.bind === "string" || Array.isArray(a.bind)))
          .map((a) => ({
            ...a,
            label: String(a.label ?? "").slice(0, 24),
            x: +a.x || 0,
            y: +a.y || 0,
            ...(typeof a.w === "number" ? { w: a.w } : {}),
            ...(typeof a.h === "number" ? { h: a.h } : {}),
          }))
      : [];
    return [...(layout?.items || []), ...extra];
  }

  // The layout's item with the user's edits (label, bind, hidden) on top.
  function editOf(index) {
    return config?.edits?.[layoutId]?.[index] || {};
  }

  function hexToRgba(hex, alpha) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha ?? 1})`;
  }

  function applyTheme() {
    const theme = { ...(layout.theme || {}) };
    if (params.get("accent")) theme.accent = "#" + params.get("accent").replace(/^#/, "");
    const st = config?.style || {};
    if (st.accent) theme.accent = st.accent;
    if (st.puddingColor) theme.pudding = st.puddingColor;
    if (st.text) theme.text = st.text;
    if (st.cap) theme.cap = hexToRgba(st.cap, st.capAlpha ?? 0.78);
    if (st.font && st.keyStyle !== "pixel") {
      const fam = String(st.font).trim();
      if (fam) {
        theme.font = `"${fam.replace(/"/g, "")}", "Segoe UI", system-ui, sans-serif`;
        let link = document.getElementById("clack-gfont");
        const href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fam)}:wght@400;600;700;800&display=swap`;
        if (!link) {
          link = document.createElement("link");
          link.id = "clack-gfont";
          link.rel = "stylesheet";
          document.head.appendChild(link);
        }
        if (link.href !== href) link.href = href;
      }
    }
    const root = document.documentElement.style;
    if (st.body) theme.body = st.body;
    // The default press color is the brand gradient; a chosen color replaces it.
    if (theme.accent) theme.press = theme.accent;
    // Clear what the previous layout set (e.g. a PS5's --part) before applying.
    for (const k of themeKeys) root.removeProperty("--" + k);
    themeKeys = Object.keys(theme).filter((k) => theme[k]);
    for (const k of themeKeys) root.setProperty("--" + k, theme[k]);
    document.body.style.background = st.bg ? hexToRgba(st.bg, st.bgAlpha ?? 1) : "transparent";
    if (trails.on && trails.canvas) sizeTrails();
  }

  // Canvas pixels match how big the board is drawn (sharp when OBS scales it).
  function sizeTrails() {
    const c = trails.canvas;
    if (!c) return;
    const shown = board.getBoundingClientRect().width / (boardW || 1) || 1;
    trails.k = Math.min(4, Math.max(1, shown * (devicePixelRatio || 1)));
    c.width = Math.round(boardW * trails.k);
    c.height = Math.round(boardH * trails.k);
    c.style.width = boardW + "px";
    c.style.height = boardH + "px";
    const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#b04cff";
    const customTrail = config?.style?.trailColor;
    for (const v of views) {
      if (!v.lane) continue;
      const horiz = v.lane.dir === "left" || v.lane.dir === "right";
      const color = /^#[0-9a-f]{6}$/i.test(v.lane.ownColor || "") ? v.lane.ownColor
        : /^#[0-9a-f]{6}$/i.test(customTrail || "") ? customTrail
        : /^#[0-9a-f]{6}$/i.test(v.lane.color || "") ? v.lane.color
        : /^#[0-9a-f]{6}$/i.test(accent) ? accent : "#b04cff";
      // Fades out toward the far end of the trail.
      const g = horiz
        ? trails.ctx.createLinearGradient(v.lane.end, 0, v.lane.start, 0)
        : trails.ctx.createLinearGradient(0, v.lane.end, 0, v.lane.start);
      g.addColorStop(0, hexToRgba(color, 0));
      g.addColorStop(0.4, hexToRgba(color, 0.85));
      g.addColorStop(1, hexToRgba(color, 0.95));
      v.lane.fill = g;
    }
    if (trails.ctx && !trails.raf) trails.raf = requestAnimationFrame(drawTrails);
  }

  function drawTrails() {
    trails.raf = 0;
    const ctx = trails.ctx;
    if (!ctx) return;
    const now = performance.now();
    const pxPerMs = (trails.speed * unit) / 1000;
    ctx.setTransform(trails.k, 0, 0, trails.k, 0, 0);
    ctx.clearRect(0, 0, boardW, boardH);
    let moving = false;
    for (const v of views) {
      const L = v.lane;
      if (!L || !v.bars.length) continue;
      const dir = L.dir || trails.dir || "up";
      const horiz = dir === "left" || dir === "right";
      const sign = dir === "up" || dir === "left" ? -1 : 1;
      v.bars = v.bars.filter((b) => {
        if (!b.e) return true;
        const near = L.start + sign * (now - b.e) * pxPerMs;
        return sign < 0 ? near > L.end : near < L.end;
      });
      ctx.fillStyle = L.fill || "#b04cff";
      const thick = horiz ? L.h : L.w;
      const minSpan = Math.min(thick * 0.6, 16);
      const r = (L.shape || trails.shape) === "bar" ? Math.min(4, thick / 2) : thick / 2;
      for (const b of v.bars) {
        const near = b.e ? L.start + sign * (now - b.e) * pxPerMs : L.start;
        let far = L.start + sign * (now - b.s) * pxPerMs;
        if (sign < 0) {
          far = Math.max(L.end, Math.min(near - minSpan, far));
          if (near - far < 1) continue;
          ctx.beginPath();
          ctx.roundRect(horiz ? far : L.x, horiz ? L.y : far, horiz ? near - far : L.w, horiz ? L.h : near - far, r);
        } else {
          far = Math.min(L.end, Math.max(near + minSpan, far));
          if (far - near < 1) continue;
          ctx.beginPath();
          ctx.roundRect(horiz ? near : L.x, horiz ? L.y : near, horiz ? far - near : L.w, horiz ? L.h : far - near, r);
        }
        ctx.fill();
      }
      if (v.bars.length) moving = true;
    }
    if (moving) trails.raf = requestAnimationFrame(drawTrails);
  }

  let curIsoMode = null;
  function render() {
    const prevTrails = new Map();
    for (const v of views) {
      if (v.lane && (v.bars?.length || v.down)) {
        prevTrails.set(v.index, { bars: v.bars, down: v.down });
      }
    }
    board.innerHTML = "";
    views.length = 0;
    byBind.clear();

    unit = layout.unit || 64;
    gap = layout.gap ?? 6;
    if (config && typeof config.counts === "boolean") showCounts = config.counts;
    else showCounts = params.has("counts") ? params.get("counts") !== "0" : !!layout.counts;
    // Controller pictures fix their labels (a PS5 picture says ✕, not A),
    // unless the user picked other labels.
    const userBrand = config?.brand && config.brand !== "auto" ? config.brand : null;
    brandForced = !!(userBrand || layout.brand || params.get("brand"));
    if (userBrand) brand = userBrand;
    else if (layout.brand) brand = layout.brand;
    board.style.setProperty("--u", unit + "px");
    applyTheme();

    // Hidden items are left out (in the preview they show faintly), and the
    // board shrinks to what is left.
    const shown = [];
    allItems().forEach((base, index) => {
      const ed = editOf(index);
      if (ed.hidden) return;
      const item = { ...base };
      if (typeof ed.label === "string") item.label = ed.label;
      if (ed.bind != null) item.bind = ed.bind;
      if (typeof ed.axis === "string") item.axis = ed.axis;
      if (Array.isArray(ed.range)) item.range = ed.range;
      if (typeof ed.color === "string") { item.color = ed.color; item._ownColor = ed.color; }
      if (typeof ed.face === "string") item.face = ed.face;
      if (typeof ed.fontScale === "number") item.fontScale = ed.fontScale;
      if (typeof ed.shape === "string") item.shape = ed.shape;
      if (typeof ed.trail === "boolean") item.trail = ed.trail;
      if (typeof ed.trailDir === "string") item.trailDir = ed.trailDir;
      if (typeof ed.trailShape === "string") item.trailShape = ed.trailShape;
      if (typeof ed.x === "number") item.x = ed.x;
      if (typeof ed.y === "number") item.y = ed.y;
      if (typeof ed.w === "number") item.w = ed.w;
      if (typeof ed.h === "number") item.h = ed.h;
      shown.push({ item, index, hidden: !!ed.hidden });
    });

    let minX = Infinity, minY = Infinity, maxX = 0, maxY = 0;
    for (const { item } of shown) {
      const x = item.x || 0, y = item.y || 0;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + (item.w || 1));
      maxY = Math.max(maxY, y + (item.h || 1));
    }
    const customArt = config?.style?.art;
    let art = null;
    if (customArt && /^\/art\/[\w.-]+$/.test(customArt)) {
      if (layout.art) {
        art = { ...layout.art, src: customArt };
      } else {
        const ax = minX === Infinity ? 0 : minX;
        const ay = minY === Infinity ? 0 : minY;
        const aw = Math.max(4, maxX - ax);
        const ratio = artRatioCache.get(customArt);
        const ah = ratio ? aw * ratio : Math.max(2, maxY - ay);
        art = { src: customArt, x: ax, y: ay, w: aw, h: ah };
      }
    } else if (layout.art && layout.artSvg) {
      art = layout.art;
    }
    if (art) {
      minX = Math.min(minX, art.x || 0);
      minY = Math.min(minY, art.y || 0);
      maxX = Math.max(maxX, (art.x || 0) + art.w);
      maxY = Math.max(maxY, (art.y || 0) + art.h);
    }
    if (minX === Infinity) minX = minY = 0;
    const st = config?.style || {};
    // Pictures only get trails if the layout says so (the guitars: above the frets).
    const canTrail = art ? art === layout.art && typeof layout.trails === "boolean" : true;
    trails.on = canTrail && (typeof st.trails === "boolean" ? st.trails : !!layout.trails);
    trails.length = Math.min(12, Math.max(1, +(st.trailLength ?? layout.trailLength ?? 4) || 4));
    trails.speed = Math.min(20, Math.max(1, +(st.trailSpeed ?? 5) || 5));
    trails.dir = ["up", "down", "left", "right"].includes(st.trailDir) ? st.trailDir
      : ["up", "down", "left", "right"].includes(layout.trailDir) ? layout.trailDir : "up";
    trails.shape = st.trailShape || layout.trailShape || "pill";
    if (trails.on && shown.length) {
      const dirs = new Set(shown.filter((s) => (s.item.type || "button") === "button" && !s.hidden && s.item.trail !== false)
        .map((s) => s.item.trailDir || trails.dir));
      if (!dirs.size) dirs.add(trails.dir);
      if (dirs.has("up")) minY -= trails.length;
      if (dirs.has("down")) maxY += trails.length;
      if (dirs.has("left")) minX -= trails.length;
      if (dirs.has("right")) maxX += trails.length;
    }
    statKeys = new Set();
    // Flip (left-handed guitar): mirror the picture and move every piece to its
    // mirrored spot; labels stay readable.
    flip = !!(layout.flippable && st.flip);
    const mirrorX = (x, w) => minX + maxX - x - w;
    if (flip) {
      // Counters move as one block so they keep reading NPS, NOTES; items
      // marked mirror:false (text rows already centered) stay put.
      const stats = shown.filter((s) => s.item.type === "kps" || s.item.type === "total");
      const s0 = Math.min(...stats.map((s) => s.item.x || 0));
      const s1 = Math.max(...stats.map((s) => (s.item.x || 0) + (s.item.w || 1)));
      for (const s of shown) {
        const it = s.item;
        if (it.mirror === false) continue;
        if (stats.includes(s)) {
          it.flipShift = mirrorX(s0, s1 - s0) - s0;
          it.x = (it.x || 0) + it.flipShift;
        }
        else it.x = mirrorX(it.x || 0, it.w || 1);
      }
    }
    const rawAngle = st.keyAngle || (["keycap", "iso-l", "iso-r"].includes(st.keyStyle) ? st.keyStyle : null);
    const isoMode = !art && (rawAngle === "iso-l" || rawAngle === "iso-r") ? rawAngle : null;
    curIsoMode = isoMode;
    const isKeycap = rawAngle === "keycap" || st.keyStyle === "keycap";
    const cssFinish = ["pudding", "glass", "neon", "pixel"].includes(st.keyStyle) ? st.keyStyle : "";
    board.className = "board"
      + (layout.skin ? " skin-" + layout.skin : "")
      + (config?.style?.hideRest ? " hide-rest" : "")
      + (isKeycap ? " style-keycap" : "")
      + (cssFinish ? " style-" + cssFinish : "")
      + (isoMode ? " style-" + isoMode : "")
      + (st.moldedLegend ? " molded-legend" : "")
      + (st.tapRipple ? " tap-ripple" : "")
      + (flip ? " flipped" : "");
    board.dataset.minX = String(minX);
    board.dataset.minY = String(minY);

    if (art) {
      const a = document.createElement("div");
      a.className = "art";
      a.style.left = PAD + ((flip ? mirrorX(art.x || 0, art.w) : art.x || 0) - minX) * unit + "px";
      if (flip) a.style.transform = "scaleX(-1)";
      a.style.top = PAD + ((art.y || 0) - minY) * unit + "px";
      a.style.width = art.w * unit + "px";
      a.style.height = art.h * unit + "px";
      if (art.src === layout.art?.src && layout.artSvg) {
        a.innerHTML = layout.artSvg;
      } else if (customSvgCache.has(art.src)) {
        a.innerHTML = customSvgCache.get(art.src);
      } else {
        const img = document.createElement("img");
        img.src = art.src;
        img.draggable = false;
        if (!layout.art && !artRatioCache.has(art.src)) {
          img.addEventListener("load", () => {
            if (img.naturalWidth && img.naturalHeight) {
              artRatioCache.set(art.src, img.naturalHeight / img.naturalWidth);
              render();
            }
          });
        }
        a.appendChild(img);
      }
      board.appendChild(a);
    }

    trails.canvas = trails.ctx = null;
    if (trails.raf) cancelAnimationFrame(trails.raf);
    trails.raf = 0;
    if (trails.on) {
      trails.canvas = document.createElement("canvas");
      trails.canvas.className = "trails";
      board.appendChild(trails.canvas);
      trails.ctx = trails.canvas.getContext("2d");
    }

    let isoSvg = null;
    let isoMinX = Infinity, isoMinY = Infinity, isoMaxX = -Infinity, isoMaxY = -Infinity;
    const isIsoLeft = isoMode === "iso-r";
    if (isoMode) {
      isoSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      isoSvg.setAttribute("class", "iso-board");
      board.appendChild(isoSvg);
      const n = shown.length;
      const adj = Array.from({ length: n }, () => []);
      const deg = new Array(n).fill(0);
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          if (i === j) continue;
          const a = shown[i].item, b = shown[j].item;
          const ax = a.x || 0, ay = a.y || 0, aw = a.w || 1, ah = a.h || 1;
          const bx = b.x || 0, by = b.y || 0, bw = b.w || 1, bh = b.h || 1;
          const aAboveB = ay + ah <= by + 0.01;
          const bAboveA = by + bh <= ay + 0.01;
          const aFarX = isIsoLeft ? ax >= bx + bw - 0.01 : ax + aw <= bx + 0.01;
          const bFarX = isIsoLeft ? bx >= ax + aw - 0.01 : bx + bw <= ax + 0.01;
          if ((aAboveB && !bFarX) || (aFarX && !bAboveA)) {
            adj[i].push(j);
            deg[j]++;
          }
        }
      }
      const q = [];
      for (let i = 0; i < n; i++) if (deg[i] === 0) q.push(i);
      const sorted = [];
      while (q.length) {
        const u = q.shift();
        sorted.push(shown[u]);
        for (const v of adj[u]) if (--deg[v] === 0) q.push(v);
      }
      if (sorted.length === n) shown.splice(0, n, ...sorted);
    }
    const isoPt = (px, py, pz = 0) => isIsoLeft
      ? [(px + py) * 0.866, (py - px) * 0.5 - pz]
      : [(px - py) * 0.866, (px + py) * 0.5 - pz];

    for (const { item, index, hidden } of shown) {
      const type = item.type || "button";
      const x = (item.x || 0) - minX, y = (item.y || 0) - minY, w = item.w || 1, h = item.h || 1;
      const isIsoBtn = !!(isoMode && type === "button");

      const el = isIsoBtn
        ? document.createElementNS("http://www.w3.org/2000/svg", "g")
        : document.createElement("div");
      if (isIsoBtn) {
        el.setAttribute("class", "iso-key" + (hidden ? " ghost" : "") + (editing ? " pickable" : "") + (editing && (index === selected || selection.has(index)) ? " selected" : ""));
      } else {
        el.className = `item ${type}`;
        el.style.left = PAD + x * unit + gap / 2 + "px";
        el.style.top = PAD + y * unit + gap / 2 + "px";
        el.style.width = w * unit - gap + "px";
        el.style.height = h * unit - gap + "px";
        if (item.shape === "round") el.classList.add("round");
        if (item.shape) el.classList.add("shape-" + item.shape);
        if (item.glyph) el.classList.add("glyph-" + item.glyph);
        if (item.lightbar) el.classList.add("lightbar");
        if (item.small || h < 0.75) el.classList.add("small");
        if (item.vertical) el.classList.add("vertical");
        // Tilted items (a whammy arm) turn around their left end.
        if (item.angle || item.swing) {
          // Turns around its left end (its right end when flipped).
          el.style.transformOrigin = flip ? "100% 50%" : "0 50%";
          el.style.rotate = (flip ? -1 : 1) * (item.angle || 0) + "deg";
        }
        if (hidden) el.classList.add("ghost");
        if (editing) {
          el.classList.add("pickable");
          if (index === selected || selection.has(index)) el.classList.add("selected");
        }
      }
      if (editing) {
        let moved = false;
        el.addEventListener("pointerdown", (ev) => {
          if (ev.button !== 0) return;
          ev.preventDefault();
          ev.stopPropagation();
          moved = false;
          const sx = ev.clientX, sy = ev.clientY;
          const boardScale = (fit && boardW && innerWidth && innerHeight)
            ? Math.min(innerWidth / boardW, innerHeight / boardH) : scale;
          // Dragging one of several selected keys (or the mouse palm body) moves the whole group.
          const isMousePalm = item.shape === "mouse-palm";
          const mouseGroup = isMousePalm ? views.filter((v) => String(v.item?.shape || "").startsWith("mouse-")) : [];
          const group = (
            selection.size > 1 && selection.has(index) ? views.filter((v) => selection.has(v.index))
            : mouseGroup.length > 1 ? mouseGroup
            : []
          ).map((v) => ({ v, x: v.item.x || 0, y: v.item.y || 0 }));
          if (!group.length) group.push({ v: { index, item, el }, x: item.x || 0, y: item.y || 0 });
          el.setPointerCapture(ev.pointerId);
          el.classList.add("dragging");
          const moving = new Set(group.map((g) => g.v.index));
          const xTargets = [art ? art.x + art.w / 2 : (minX + maxX) / 2];
          const yTargets = [art ? art.y + art.h / 2 : (minY + maxY) / 2];
          for (const ov of views) {
            if (moving.has(ov.index)) continue;
            const ox = ov.item.x || 0, oy = ov.item.y || 0, ow = ov.item.w || 1, oh = ov.item.h || 1;
            xTargets.push(ox, ox + ow / 2, ox + ow);
            yTargets.push(oy, oy + oh / 2, oy + oh);
          }
          const gx0 = Math.min(...group.map((g) => g.x));
          const gy0 = Math.min(...group.map((g) => g.y));
          const gx1 = Math.max(...group.map((g) => g.x + (g.v.item.w || 1)));
          const gy1 = Math.max(...group.map((g) => g.y + (g.v.item.h || 1)));
          const gcx = (gx0 + gx1) / 2, gcy = (gy0 + gy1) / 2;
          const lineV = document.createElement("div");
          const lineH = document.createElement("div");
          lineV.className = "snap-line v";
          lineH.className = "snap-line h";
          const gBox = board.querySelector(".group-box");
          const gBoxLeft = gBox ? parseFloat(gBox.style.left || "0") : 0;
          const gBoxTop = gBox ? parseFloat(gBox.style.top || "0") : 0;
          let lastDx = 0, lastDy = 0;
          const snapAxis = (d, edges, targets) => {
            let best = null, bestDist = 0.12;
            for (const e of edges) {
              for (const t of targets) {
                const dist = Math.abs(e + d - t);
                if (dist < bestDist) { bestDist = dist; best = { delta: t - e, pos: t }; }
              }
            }
            return best;
          };
          const onMove = (mv) => {
            const sdx = (mv.clientX - sx) / (unit * boardScale);
            const sdy = (mv.clientY - sy) / (unit * boardScale);
            let [dx, dy] = curIsoMode === "iso-r"
              ? [sdx / 1.73205 - sdy, sdx / 1.73205 + sdy]
              : curIsoMode === "iso-l"
              ? [sdy + sdx / 1.73205, sdy - sdx / 1.73205]
              : [sdx, sdy];
            if (!moved && Math.hypot(mv.clientX - sx, mv.clientY - sy) > 3) moved = true;
            if (!moved) return;
            lineV.remove();
            lineH.remove();
            if (!mv.altKey) {
              const sxHit = snapAxis(dx, [gx0, gcx, gx1], xTargets);
              if (sxHit) {
                dx = sxHit.delta;
                if (!curIsoMode) {
                  lineV.style.left = PAD + (sxHit.pos - minX) * unit + "px";
                  board.appendChild(lineV);
                }
              }
              const syHit = snapAxis(dy, [gy0, gcy, gy1], yTargets);
              if (syHit) {
                dy = syHit.delta;
                if (!curIsoMode) {
                  lineH.style.top = PAD + (syHit.pos - minY) * unit + "px";
                  board.appendChild(lineH);
                }
              }
            }
            lastDx = dx; lastDy = dy;
            const [isoPx, isoPy] = curIsoMode === "iso-r"
              ? [(dx + dy) * 0.866025 * unit, (dy - dx) * 0.5 * unit]
              : curIsoMode === "iso-l"
              ? [(dx - dy) * 0.866025 * unit, (dx + dy) * 0.5 * unit]
              : [dx * unit, dy * unit];
            for (const g of group) {
              if (g.v.el instanceof SVGElement) {
                g.v.el.setAttribute("transform", `translate(${isoPx.toFixed(1)}, ${isoPy.toFixed(1)})`);
              } else {
                g.v.el.style.left = PAD + (g.x + dx - minX) * unit + gap / 2 + "px";
                g.v.el.style.top = PAD + (g.y + dy - minY) * unit + gap / 2 + "px";
              }
            }
            if (gBox) {
              gBox.style.left = gBoxLeft + isoPx + "px";
              gBox.style.top = gBoxTop + isoPy + "px";
            }
          };
          const onUp = (up) => {
            lineV.remove();
            lineH.remove();
            el.classList.remove("dragging");
            el.removeEventListener("pointermove", onMove);
            el.removeEventListener("pointerup", onUp);
            el.removeEventListener("pointercancel", onUp);
            if (!moved) return;
            const dx = lastDx, dy = lastDy;
            const moves = group.map((g) => {
              const it = g.v.item;
              // Saved positions are always unflipped.
              let nx = g.x + dx;
              if (flip && it.flipShift !== undefined) nx -= it.flipShift;
              else if (flip && it.mirror !== false) nx = mirrorX(nx, it.w || 1);
              return { index: g.v.index, x: Math.round(nx * 50) / 50, y: Math.round((g.y + dy) * 50) / 50 };
            });
            parent.postMessage({ clackcast: "move", index, moves }, location.origin);
          };
          el.addEventListener("pointermove", onMove);
          el.addEventListener("pointerup", onUp);
          el.addEventListener("pointercancel", onUp);
        });
        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          const add = ev.shiftKey || ev.metaKey || ev.ctrlKey;
          if (!moved) {
            if (item.shape === "mouse-palm") {
              const indices = views.filter((v) => String(v.item?.shape || "").startsWith("mouse-")).map((v) => v.index);
              parent.postMessage({ clackcast: "pickMany", indices, add }, location.origin);
            } else {
              parent.postMessage({ clackcast: "pick", index, add }, location.origin);
            }
          }
        });
        el.addEventListener("contextmenu", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (item.shape === "mouse-palm") {
            const indices = views.filter((v) => String(v.item?.shape || "").startsWith("mouse-")).map((v) => v.index);
            if (!indices.every((i) => selection.has(i))) {
              selection = new Set(indices);
              parent.postMessage({ clackcast: "pickMany", indices }, location.origin);
            }
          } else if (!selection.has(index)) {
            parent.postMessage({ clackcast: "pick", index }, location.origin);
          }
          const multi = selection.size > 1 && selection.has(index);
          const n = multi ? selection.size : 1;
          const isCustom = index >= (layout?.items?.length || 0);
          const curDir = item.trailDir || trails.dir;
          const curShape = item.trailShape || trails.shape;
          const curKeyShape = item.shape || "";
          const t = window.ClackI18n?.t || ((k) => k);
          const check = (on, txt) => (on ? "✓ " : "   ") + txt;
          const alignSub = multi
            ? [
                [t("ctx.left"), () => parent.postMessage({ clackcast: "ctxAlign", index, mode: "left" }, location.origin)],
                [t("ctx.centerH"), () => parent.postMessage({ clackcast: "ctxAlign", index, mode: "centerH" }, location.origin)],
                [t("ctx.right"), () => parent.postMessage({ clackcast: "ctxAlign", index, mode: "right" }, location.origin)],
                [t("ctx.top"), () => parent.postMessage({ clackcast: "ctxAlign", index, mode: "top" }, location.origin)],
                [t("ctx.middleV"), () => parent.postMessage({ clackcast: "ctxAlign", index, mode: "centerV" }, location.origin)],
                [t("ctx.bottom"), () => parent.postMessage({ clackcast: "ctxAlign", index, mode: "bottom" }, location.origin)],
                ...(n >= 3 ? [
                  [t("ctx.spreadH"), () => parent.postMessage({ clackcast: "ctxAlign", index, mode: "spreadH" }, location.origin)],
                  [t("ctx.spreadV"), () => parent.postMessage({ clackcast: "ctxAlign", index, mode: "spreadV" }, location.origin)],
                ] : []),
              ]
            : [
                [t("ctx.centerH"), () => parent.postMessage({ clackcast: "ctxAlign", index, mode: "boardX" }, location.origin)],
                [t("ctx.middleV"), () => parent.postMessage({ clackcast: "ctxAlign", index, mode: "boardY" }, location.origin)],
              ];
          const dirKeys = { up: "trails.up", down: "trails.down", left: "trails.left", right: "trails.right" };
          const opts = [
            ...(!multi && type === "button" ? [[t("ctx.changeKey"), () => parent.postMessage({ clackcast: "ctxRebind", index }, location.origin)]] : []),
            ...(multi || type === "button" ? [
              [multi ? t("ctx.keyColorN", { n }) : t("ctx.keyColor"), () => parent.postMessage({ clackcast: "ctxColor", index }, location.origin)],
              [t("ctx.shape"), [
                [check(!multi && curKeyShape === "", t("item.shapeDefault")), () => parent.postMessage({ clackcast: "ctxShape", index, shape: "" }, location.origin)],
                [check(!multi && curKeyShape === "square", t("item.shapeSquare")), () => parent.postMessage({ clackcast: "ctxShape", index, shape: "square" }, location.origin)],
                [check(!multi && curKeyShape === "round", t("item.shapeRound")), () => parent.postMessage({ clackcast: "ctxShape", index, shape: "round" }, location.origin)],
              ]],
            ] : []),
            ...(trails.on && (multi || type === "button") ? [
              ...(multi ? [
                [t("ctx.trailShowAll"), () => parent.postMessage({ clackcast: "ctxTrail", index, trail: true }, location.origin)],
                [t("ctx.trailHideAll"), () => parent.postMessage({ clackcast: "ctxTrail", index, trail: false }, location.origin)],
              ] : [
                [item.trail === false ? t("ctx.trailShow") : t("ctx.trailHide"), () => parent.postMessage({ clackcast: "ctxTrail", index, trail: item.trail === false }, location.origin)],
              ]),
              [t("ctx.trailDir"), [
                ...["up", "down", "left", "right"].map((d) => [
                  check(!multi && curDir === d, t(dirKeys[d])),
                  () => parent.postMessage({ clackcast: "ctxTrailDir", index, dir: d }, location.origin),
                ]),
              ]],
              [t("ctx.trailShape"), [
                [check(!multi && curShape !== "bar", t("trails.pill")), () => parent.postMessage({ clackcast: "ctxTrailShape", index, shape: "pill" }, location.origin)],
                [check(!multi && curShape === "bar", t("trails.bar")), () => parent.postMessage({ clackcast: "ctxTrailShape", index, shape: "bar" }, location.origin)],
              ]],
            ] : []),
            [t("ctx.align"), alignSub],
            [multi ? t("ctx.duplicateN", { n }) : t("ctx.duplicate"), () => parent.postMessage({ clackcast: "ctxDuplicate", index }, location.origin)],
            [multi ? t("ctx.removeN", { n }) : t(isCustom ? "ctx.deleteKey" : "ctx.removeKey"), () => parent.postMessage({ clackcast: multi ? "ctxRemoveMany" : (isCustom ? "ctxDelete" : "ctxHide"), index, hidden: true }, location.origin), true],
          ];
          showCtxMenu(ev.clientX, ev.clientY, opts);
        });
      }

      const view = { item, index, type, el, binds: hidden ? [] : bindList(item.bind), lit: false, litAt: 0, count: 0 };

      if (type === "stick") {
        view.dot = document.createElement("div");
        view.dot.className = "dot";
        // Thumb cap size as a share of the ring; it can travel to the ring's edge.
        if (item.thumb > 0 && item.thumb < 1) {
          view.dot.style.width = view.dot.style.height = item.thumb * 100 + "%";
          view.travel = ((1 - item.thumb) / 2 / item.thumb) * 100;
        }
        el.appendChild(view.dot);
        if (!hidden) {
          view.axisX = item.axes?.[0];
          view.axisY = item.axes?.[1];
        }
      } else if (type === "bar") {
        view.fill = document.createElement("div");
        view.fill.className = "fill";
        el.appendChild(view.fill);
        if (!hidden) view.axis = item.axis;
        view.range = item.range || [0, 1];
      }

      if (type === "kps" || type === "total") {
        el.classList.add("stat");
        view.value = document.createElement("span");
        view.value.className = "value";
        view.value.textContent = "0";
        el.appendChild(view.value);
      }

      if (isIsoBtn) {
        const kx = x * unit + gap / 2, ky = y * unit + gap / 2;
        const kw = w * unit - gap, kh = h * unit - gap;
        const isMousePart = String(item.shape || "").startsWith("mouse-");
        const isWheel = item.shape === "mouse-wheel";
        const H = Math.round(unit * (isWheel ? 0.27 : isMousePart ? 0.18 : 0.34));
        const T = isMousePart ? Math.min(3, kw * 0.12, kh * 0.12) : Math.min(7, kw * 0.14, kh * 0.14);
        const bTL = isoPt(kx, ky, 0), bTR = isoPt(kx + kw, ky, 0);
        const bBR = isoPt(kx + kw, ky + kh, 0), bBL = isoPt(kx, ky + kh, 0);
        const tTL = isoPt(kx + T, ky + T, H), tTR = isoPt(kx + kw - T, ky + T, H);
        const tBR = isoPt(kx + kw - T, ky + kh - T, H), tBL = isoPt(kx + T, ky + kh - T, H);
        for (const [px, py] of [bTL, bTR, bBR, bBL, tTL, tTR, tBR, tBL]) {
          if (px < isoMinX) isoMinX = px;
          if (py < isoMinY) isoMinY = py;
          if (px > isoMaxX) isoMaxX = px;
          if (py > isoMaxY) isoMaxY = py;
        }
        const polyPts = (pts) => pts.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
        const wallA = isIsoLeft ? [bTL, bBL, tBL, tTL] : [bBL, bBR, tBR, tBL];
        const wallB = isIsoLeft ? [bBL, bBR, tBR, tBL] : [bBR, bTR, tTR, tBR];
        const [cx, cy] = isoPt(kx + kw / 2, ky + kh / 2, H);
        view._isoCenter = [cx, cy];
        const mat = isIsoLeft
          ? "matrix(0.866, -0.5, 0.866, 0.5, 0, 0)"
          : "matrix(0.866, 0.5, -0.866, 0.5, 0, 0)";
        const fScale = (item.fontScale ?? 1) * (st.fontScale ?? 1);
        const fSize = Math.round(unit * (item.small || h < 0.75 ? 0.22 : 0.31) * fScale);
        if (item.shape === "round") {
          const R = Math.min(kw, kh) * 0.48;
          const rx = +(R * 1.2247).toFixed(1);
          const ry = +(R * 0.7071).toFixed(1);
          const [bx, by] = isoPt(kx + kw / 2, ky + kh / 2, 0);
          el.innerHTML =
            `<path class="iso-wall-a" d="M ${(bx - rx).toFixed(1)} ${(by - H).toFixed(1)} L ${(bx - rx).toFixed(1)} ${by.toFixed(1)} A ${rx} ${ry} 0 0 0 ${(bx + rx).toFixed(1)} ${by.toFixed(1)} L ${(bx + rx).toFixed(1)} ${(by - H).toFixed(1)} Z" stroke-width="1.8" stroke-linejoin="round" />` +
            `<g class="iso-top-grp">` +
            `<ellipse class="iso-top" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx}" ry="${ry}" stroke-width="1.8" />` +
            `<g class="iso-face-grp" transform="translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) ${mat}">` +
            `<text class="iso-txt" x="0" y="0" text-anchor="middle" dominant-baseline="central" font-weight="800" font-size="${fSize}"></text>` +
            `</g></g>`;
          view._iso = {
            round: true,
            wallA: el.querySelector(".iso-wall-a"),
            topGrp: el.querySelector(".iso-top-grp"),
            bx, by, rx, ry, H,
            press: Math.round(H * 0.45),
            t: 0,
          };
        } else {
          el.innerHTML =
            `<polygon class="iso-wall-a" points="${polyPts(wallA)}" stroke-width="1.8" stroke-linejoin="round" />` +
            `<polygon class="iso-wall-b" points="${polyPts(wallB)}" stroke-width="1.8" stroke-linejoin="round" />` +
            `<g class="iso-top-grp">` +
            `<polygon class="iso-top" points="${polyPts([tTL, tTR, tBR, tBL])}" stroke-width="1.8" stroke-linejoin="round" />` +
            `<g class="iso-face-grp" transform="translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) ${mat}">` +
            `<text class="iso-txt" x="0" y="0" text-anchor="middle" dominant-baseline="central" font-weight="800" font-size="${fSize}"></text>` +
            `</g></g>`;
          view._iso = {
            round: false,
            wallA: el.querySelector(".iso-wall-a"),
            wallB: el.querySelector(".iso-wall-b"),
            topGrp: el.querySelector(".iso-top-grp"),
            bTL, bTR, bBR, bBL, tTL, tTR, tBR, tBL,
            isLeft: isIsoLeft,
            press: Math.round(H * 0.45),
            t: 0,
          };
        }
        view.label = el.querySelector(".iso-txt");
        if (item.face) {
          const faceGrp = el.querySelector(".iso-face-grp");
          const imgW = Math.max(8, (kw - T * 2) * 0.78);
          const imgH = Math.max(8, (kh - T * 2) * 0.78);
          const imgEl = document.createElementNS("http://www.w3.org/2000/svg", "image");
          imgEl.setAttribute("href", item.face);
          imgEl.setAttribute("x", (-imgW / 2).toFixed(1));
          imgEl.setAttribute("y", (-imgH / 2).toFixed(1));
          imgEl.setAttribute("width", imgW.toFixed(1));
          imgEl.setAttribute("height", imgH.toFixed(1));
          imgEl.setAttribute("preserveAspectRatio", "xMidYMid meet");
          faceGrp.insertBefore(imgEl, view.label);
        }
      } else {
        if (item.face) {
          if (type === "stick" && view.dot) {
            const img = document.createElement("img");
            img.className = "face-img";
            img.src = item.face;
            img.draggable = false;
            view.dot.classList.add("has-face");
            view.dot.appendChild(img);
          } else if (type === "button" || type === "bar") {
            const img = document.createElement("img");
            img.className = "face-img";
            img.src = item.face;
            img.draggable = false;
            el.classList.add("has-face");
            el.appendChild(img);
          }
        }
        const fScale = (item.fontScale ?? 1) * (st.fontScale ?? 1);
        if (fScale !== 1) el.style.setProperty("--lscale", String(fScale));
        view.label = document.createElement("span");
        view.label.className = "label";
        el.appendChild(view.label);

        if (type === "button" && showCounts && item.count !== false) {
          view.counter = document.createElement("span");
          view.counter.className = "count";
          view.counter.textContent = "0";
          el.appendChild(view.counter);
        }
      }
      if (editing && !isIsoBtn) {
        for (const corner of ["nw", "ne", "sw", "se"]) {
          const handle = document.createElement("div");
          handle.className = "resize-handle " + corner;
          handle.addEventListener("pointerdown", (ev) => {
            if (ev.button !== 0) return;
            ev.preventDefault();
            ev.stopPropagation();
            const sx = ev.clientX, sy = ev.clientY;
            const origX = item.x || 0, origY = item.y || 0, origW = w, origH = h;
            const boardScale = (fit && boardW && innerWidth && innerHeight)
              ? Math.min(innerWidth / boardW, innerHeight / boardH) : scale;
            handle.setPointerCapture(ev.pointerId);
            let nx = origX, ny = origY, nw = origW, nh = origH;
            const isLeft = corner.includes("w"), isTop = corner.includes("n");
            const isMouseGroup = String(item.shape || "").startsWith("mouse-")
              && (item.shape === "mouse-palm" || (selection.size > 1 && selection.has(index)));
            const mGroup = isMouseGroup
              ? views.filter((v) => String(v.item?.shape || "").startsWith("mouse-"))
                  .map((v) => ({ v, x: v.item.x || 0, y: v.item.y || 0, w: v.item.w || 1, h: v.item.h || 1 }))
              : null;
            const ax = mGroup ? (isLeft ? Math.max(...mGroup.map((g) => g.x + g.w)) : Math.min(...mGroup.map((g) => g.x))) : origX;
            const ay = mGroup ? (isTop ? Math.max(...mGroup.map((g) => g.y + g.h)) : Math.min(...mGroup.map((g) => g.y))) : origY;
            const onMove = (mv) => {
              const dx = (mv.clientX - sx) / (unit * boardScale);
              const dy = (mv.clientY - sy) / (unit * boardScale);
              nw = Math.max(0.2, Math.min(6, origW + (isLeft ? -dx : dx)));
              nh = Math.max(0.2, Math.min(6, mv.shiftKey ? origH * (nw / origW) : origH + (isTop ? -dy : dy)));
              nx = isLeft ? origX + (origW - nw) : origX;
              ny = isTop ? origY + (origH - nh) : origY;
              if (mGroup && mGroup.length > 1) {
                const kx = nw / origW, ky = nh / origH;
                for (const g of mGroup) {
                  const gx = ax + (g.x - ax) * kx;
                  const gy = ay + (g.y - ay) * ky;
                  const gw = g.w * kx, gh = g.h * ky;
                  g.v.el.style.left = PAD + (gx - minX) * unit + gap / 2 + "px";
                  g.v.el.style.top = PAD + (gy - minY) * unit + gap / 2 + "px";
                  g.v.el.style.width = Math.max(4, gw * unit - gap) + "px";
                  g.v.el.style.height = Math.max(4, gh * unit - gap) + "px";
                }
              } else {
                el.style.left = PAD + (nx - minX) * unit + gap / 2 + "px";
                el.style.top = PAD + (ny - minY) * unit + gap / 2 + "px";
                el.style.width = nw * unit - gap + "px";
                el.style.height = nh * unit - gap + "px";
              }
            };
            const onUp = () => {
              handle.removeEventListener("pointermove", onMove);
              handle.removeEventListener("pointerup", onUp);
              handle.removeEventListener("pointercancel", onUp);
              nw = Math.round(nw * 20) / 20;
              nh = Math.round(nh * 20) / 20;
              nx = Math.round(nx * 50) / 50;
              ny = Math.round(ny * 50) / 50;
              if (nw !== origW || nh !== origH) {
                if (mGroup && mGroup.length > 1) {
                  const kx = nw / origW, ky = nh / origH;
                  const resizes = mGroup.map((g) => {
                    let gx = Math.round((ax + (g.x - ax) * kx) * 50) / 50;
                    const gy = Math.round((ay + (g.y - ay) * ky) * 50) / 50;
                    const gw = Math.max(0.2, Math.round(g.w * kx * 50) / 50);
                    const gh = Math.max(0.2, Math.round(g.h * ky * 50) / 50);
                    if (flip && g.v.item.flipShift !== undefined) gx -= g.v.item.flipShift;
                    else if (flip && g.v.item.mirror !== false) gx = mirrorX(gx, gw);
                    return { index: g.v.index, x: gx, y: gy, w: gw, h: gh };
                  });
                  parent.postMessage({ clackcast: "resize", index, resizes }, location.origin);
                } else {
                  let saveX = nx;
                  if (flip && item.flipShift !== undefined) saveX -= item.flipShift;
                  else if (flip && item.mirror !== false) saveX = mirrorX(saveX, nw);
                  parent.postMessage({ clackcast: "resize", index, x: saveX, y: ny, w: nw, h: nh }, location.origin);
                }
              }
            };
            handle.addEventListener("pointermove", onMove);
            handle.addEventListener("pointerup", onUp);
            handle.addEventListener("pointercancel", onUp);
          });
          el.appendChild(handle);
        }
      }

      if (isIsoBtn) isoSvg.appendChild(el);
      else board.appendChild(el);
      views.push(view);
      if (trails.on && type === "button" && !hidden && view.binds.length && item.trail !== false) {
        const bx = PAD + x * unit + gap / 2, by = PAD + y * unit + gap / 2;
        const bw = w * unit - gap, bh = h * unit - gap;
        const laneW = Math.max(4, bw * 0.6), laneH = Math.max(4, bh * 0.6);
        const totalW = (maxX - minX) * unit + PAD * 2, totalH = (maxY - minY) * unit + PAD * 2;
        const dir = item.trailDir || trails.dir;
        const shape = item.trailShape || trails.shape;
        const common = { dir, shape, color: pick(item.color), ownColor: item._ownColor };
        if (dir === "down") {
          view.lane = { ...common, x: bx + bw * 0.2, w: laneW, start: by + bh + 3, end: totalH - PAD };
        } else if (dir === "left") {
          view.lane = { ...common, y: by + bh * 0.2, h: laneH, start: bx - 3, end: PAD };
        } else if (dir === "right") {
          view.lane = { ...common, y: by + bh * 0.2, h: laneH, start: bx + bw + 3, end: totalW - PAD };
        } else {
          view.lane = { ...common, x: bx + bw * 0.2, w: laneW, start: by - 3, end: PAD };
        }
        const prev = prevTrails.get(index);
        view.bars = prev ? prev.bars : [];
        view.down = prev ? prev.down : false;
      }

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

    joinDpad(st);
    applyBrand();
    boardW = (maxX - minX) * unit + PAD * 2;
    boardH = (maxY - minY) * unit + PAD * 2;
    if (isoMode && isoMaxX > -Infinity) {
      if (trails.on) isoMinY -= trails.length * unit;
      const isoW = Math.ceil(isoMaxX - isoMinX + PAD * 2);
      const isoH = Math.ceil(isoMaxY - isoMinY + PAD * 2);
      isoSvg.setAttribute("viewBox", `${(isoMinX - PAD).toFixed(1)} ${(isoMinY - PAD).toFixed(1)} ${isoW} ${isoH}`);
      isoSvg.setAttribute("width", String(isoW));
      isoSvg.setAttribute("height", String(isoH));
      boardW = isoW;
      boardH = isoH;
      if (trails.on) {
        const laneW = Math.max(6, Math.round(unit * 0.42));
        for (const v of views) {
          if (!v.lane || !v._isoCenter) continue;
          const [cx, cy] = v._isoCenter;
          const sx = cx - isoMinX + PAD;
          const sy = cy - isoMinY + PAD;
          v.lane = {
            ...v.lane,
            dir: "up",
            x: sx - laneW / 2,
            w: laneW,
            start: sy,
            end: PAD,
          };
        }
      }
    }
    board.style.width = boardW + "px";
    board.style.height = boardH + "px";
    place();
    sizeTrails();
    // Show keys that are held right now.
    for (const v of views) update(v);
    if (editing && typeof updateGroupBox === "function") updateGroupBox();
  }

  // The Xbox D-pad is one piece on a pivot in its center, like the real one.
  // Its four arms stay separate keys (binds, counts, edits) but sit on one
  // cross that rocks toward the pressed direction: that arm sinks, the
  // opposite one rises. style.dpadFace = one picture for the whole round piece.
  function joinDpad(st) {
    dpad = null;
    const arms = {};
    for (const v of views) {
      const m = /^xbox-dpad-(up|down|left|right)$/.exec(v.item.shape || "");
      if (m && !v.el.classList.contains("ghost")) arms[m[1]] = v;
    }
    if (!arms.up || !arms.down || !arms.left || !arms.right) return;
    const box = (v) => {
      const l = parseFloat(v.el.style.left), t = parseFloat(v.el.style.top);
      return { l, t, r: l + parseFloat(v.el.style.width), b: t + parseFloat(v.el.style.height) };
    };
    const U = box(arms.up), D = box(arms.down), L = box(arms.left), R = box(arms.right);
    const cx = (U.l + U.r) / 2, cy = (L.t + L.b) / 2;
    const reach = Math.max(cy - U.t, D.b - cy, cx - L.l, R.r - cx);
    const rad = reach * 1.035;
    const wrap = document.createElement("div");
    wrap.className = "dpad-whole";
    Object.assign(wrap.style, { left: cx - rad + "px", top: cy - rad + "px", width: rad * 2 + "px", height: rad * 2 + "px" });
    const face = typeof st.dpadFace === "string" && /^\/art\/[\w.-]+$/.test(st.dpadFace) ? st.dpadFace : null;
    if (face) {
      const img = document.createElement("img");
      img.className = "face-img";
      img.src = face;
      img.draggable = false;
      wrap.appendChild(img);
      wrap.classList.add("has-face");
    }
    // The cross as one shape (rounded ends, small fillets inside), in the
    // piece's own pixels.
    const o = (x, y) => `${(x - cx + rad).toFixed(1)} ${(y - cy + rad).toFixed(1)}`;
    const [x0, x1, x2, x3] = [L.l, U.l, U.r, R.r], [y0, y1, y2, y3] = [U.t, L.t, L.b, D.b];
    const r = Math.min(x2 - x1, y2 - y1) * 0.16, f = r * 0.6;
    const cross = `M${o(x1 + r, y0)} L${o(x2 - r, y0)} Q${o(x2, y0)} ${o(x2, y0 + r)} L${o(x2, y1 - f)} Q${o(x2, y1)} ${o(x2 + f, y1)}`
      + ` L${o(x3 - r, y1)} Q${o(x3, y1)} ${o(x3, y1 + r)} L${o(x3, y2 - r)} Q${o(x3, y2)} ${o(x3 - r, y2)} L${o(x2 + f, y2)} Q${o(x2, y2)} ${o(x2, y2 + f)}`
      + ` L${o(x2, y3 - r)} Q${o(x2, y3)} ${o(x2 - r, y3)} L${o(x1 + r, y3)} Q${o(x1, y3)} ${o(x1, y3 - r)} L${o(x1, y2 + f)} Q${o(x1, y2)} ${o(x1 - f, y2)}`
      + ` L${o(x0 + r, y2)} Q${o(x0, y2)} ${o(x0, y2 - r)} L${o(x0, y1 + r)} Q${o(x0, y1)} ${o(x0 + r, y1)} L${o(x1 - f, y1)} Q${o(x1, y1)} ${o(x1, y1 - f)}`
      + ` L${o(x1, y0 + r)} Q${o(x1, y0)} ${o(x1 + r, y0)} Z`;
    if (!face) {
      const c = document.createElement("div");
      c.className = "dpad-cross";
      c.style.clipPath = `path("${cross}")`;
      wrap.appendChild(c);
    }
    const shade = document.createElement("div");
    shade.className = "dpad-shade";
    if (!face) shade.style.clipPath = `path("${cross}")`;
    wrap.appendChild(shade);
    // With a picture the arms are not painted: the pressed side of the picture
    // itself glows in the press color, tilting with it.
    let glow = null;
    if (face) {
      glow = document.createElement("div");
      glow.className = "dpad-glow";
      wrap.appendChild(glow);
    }
    board.insertBefore(wrap, arms.up.el);
    for (const [dir, v] of Object.entries(arms)) {
      const b = box(v);
      v.dpadDir = dir;
      v.el.classList.add("dpad-arm");
      if (face) v.el.classList.add("dpad-arm-face");
      v.el.style.transformOrigin = `${cx - b.l}px ${cy - b.t}px`;
    }
    board.classList.add("dpad-joined");
    dpad = { wrap, shade, glow, arms, rad };
    tiltDpad();
  }

  function tiltDpad() {
    if (!dpad) return;
    const on = (d) => (dpad.arms[d].lit ? 1 : 0);
    const dx = on("right") - on("left"), dy = on("down") - on("up");
    const deg = 14;
    // rotateX > 0 sends the top edge away from the viewer: pressing up sinks the top.
    const tilt = dx || dy
      ? `perspective(${Math.round(dpad.rad * 4)}px) rotateX(${-dy * deg}deg) rotateY(${dx * deg}deg)`
      : "none";
    board.style.setProperty("--dpad-tilt", tilt);
    // Shadow on the side that sinks, light on the side that rises.
    const ang = Math.atan2(dy, dx) * 180 / Math.PI + 90;
    dpad.shade.style.background = dx || dy
      ? `linear-gradient(${ang}deg, rgba(255,255,255,0.22), rgba(255,255,255,0) 42%, rgba(0,0,0,0) 52%, rgba(0,0,0,0.5))`
      : "none";
    if (dpad.glow) {
      const mask = `linear-gradient(${ang + 180}deg, #000 0%, rgba(0,0,0,0.55) 22%, transparent 48%)`;
      dpad.glow.style.webkitMaskImage = dpad.glow.style.maskImage = mask;
      dpad.glow.style.opacity = dx || dy ? "0.75" : "0";
    }
  }

  // Plain layouts use ?scale. User overlays fill the OBS source's box,
  // keeping their shape, centered.
  function place() {
    if (!fit) {
      board.style.transform = `scale(${scale})`;
      return;
    }
    const W = innerWidth, H = innerHeight;
    if (!boardW || !W || !H) return;
    const s = Math.min(W / boardW, H / boardH);
    const left = (W - boardW * s) / 2;
    const top = (H - boardH * s) / 2;
    board.style.transform = `translate(${left}px, ${top}px) scale(${s})`;
  }
  addEventListener("resize", () => {
    place();
    sizeTrails();
  });

  function applyBrand() {
    for (const v of views) {
      const { item } = v;
      let label = pick(item.label);
      if (v.type === "kps") label = item.label ?? "KPS";
      if (v.type === "total") label = item.label ?? "TOTAL";
      const psGlyphs = {
        "△": '<polygon points="12,4.5 20.5,19 3.5,19"/>',
        "□": '<rect x="5" y="5" width="14" height="14" rx="1"/>',
        "○": '<circle cx="12" cy="12" r="7.5"/>',
        "✕": '<path d="M5.5 5.5 L18.5 18.5 M18.5 5.5 L5.5 18.5"/>',
        "╳": '<path d="M5.5 5.5 L18.5 18.5 M18.5 5.5 L5.5 18.5"/>',
      };
      if (!item.face && v.type === "button" && psGlyphs[label]) {
        v.label.innerHTML = `<svg class="ps-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round">${psGlyphs[label]}</svg>`;
      } else {
        v.label.textContent = label;
      }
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
      const v = testPressed.has(view.index)
        ? hi
        : view.axis && !/^(axis|jaxis):/.test(view.axis)
        ? ((held.get(view.axis)?.size || 0) > 0 ? hi : lo)
        : (axes.get(view.axis) ?? lo);
      const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
      view.t = t;
      view.fill.style.transform = view.item.vertical ? `scaleY(${t})` : `scaleX(${t})`;
      // A whammy arm also swings as it is pushed.
      if (view.item.swing) view.el.style.rotate = (flip ? -1 : 1) * ((view.item.angle || 0) + t * view.item.swing) + "deg";
    }
    if (view.type === "stick") {
      const x = testPressed.has(view.index) ? 0.65 : (axes.get(view.axisX) ?? 0);
      const y = testPressed.has(view.index) ? -0.45 : (axes.get(view.axisY) ?? 0);
      // How far the cap moves, in % of its own size (set in overlay.css).
      view.travel ??= parseFloat(getComputedStyle(view.dot).getPropertyValue("--travel")) || 70;
      view.dot.style.transform = `translate(${x * view.travel}%, ${y * view.travel}%)`;
    }

    const active = isActive(view);
    // A rocking piece (guitar strum bar): its first input pushes it up, its second down.
    if (view.item.rock) {
      const up = bindActive(view.binds[0]), down = bindActive(view.binds[1]);
      const dir = down && !up ? 1 : up && !down ? -1 : 0;
      if (dir) {
        view.el.style.translate = `0 ${dir * 24}%`;
        view.el.classList.toggle("rock-up", dir < 0);
        view.el.classList.toggle("rock-down", dir > 0);
      }
    }
    if (view.lane && active !== view.down) {
      view.down = active;
      const now = performance.now();
      if (active) view.bars.push({ s: now, e: 0 });
      else if (view.bars.length) view.bars[view.bars.length - 1].e = now;
      if (!trails.raf && trails.ctx) trails.raf = requestAnimationFrame(drawTrails);
    }
    if (active === view.lit) return;
    if (active) {
      view.lit = true;
      view.litAt = performance.now();
      view.el.classList.add("on");
      if (view.dpadDir) tiltDpad();
      if (view._iso) kickIsoAnim();
      if (view.counter) {
        view.count++;
        view.counter.textContent = view.count;
      }
    } else {
      const shown = performance.now() - view.litAt;
      const off = () => {
        if (!isActive(view)) {
          view.lit = false;
          view.el.classList.remove("on", "rock-up", "rock-down");
          if (view.dpadDir) tiltDpad();
          if (view._iso) kickIsoAnim();
          if (view.item.rock) view.el.style.translate = "";
        }
      };
      if (shown >= MIN_LIT_MS) off();
      else setTimeout(off, MIN_LIT_MS - shown);
    }
  }

  let isoAnimRaf = 0, isoAnimLast = 0;
  function applyIsoT(d, t) {
    d.t = t;
    const dy = d.press * t;
    if (d.round) {
      const topY = (d.by - d.H + dy).toFixed(1);
      d.wallA.setAttribute("d", `M ${(d.bx - d.rx).toFixed(1)} ${topY} L ${(d.bx - d.rx).toFixed(1)} ${d.by.toFixed(1)} A ${d.rx} ${d.ry} 0 0 0 ${(d.bx + d.rx).toFixed(1)} ${d.by.toFixed(1)} L ${(d.bx + d.rx).toFixed(1)} ${topY} Z`);
    } else {
      const shift = (p) => [p[0], p[1] + dy];
      const stTL = shift(d.tTL), stTR = shift(d.tTR), stBR = shift(d.tBR), stBL = shift(d.tBL);
      const pts = (list) => list.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
      const wA = d.isLeft ? [d.bTL, d.bBL, stBL, stTL] : [d.bBL, d.bBR, stBR, stBL];
      const wB = d.isLeft ? [d.bBL, d.bBR, stBR, stBL] : [d.bBR, d.bTR, stTR, stBR];
      d.wallA.setAttribute("points", pts(wA));
      d.wallB.setAttribute("points", pts(wB));
    }
    d.topGrp.setAttribute("transform", `translate(0, ${dy.toFixed(2)})`);
  }
  function stepIsoAnim(now) {
    isoAnimRaf = 0;
    const dt = isoAnimLast ? Math.min(50, now - isoAnimLast) : 16;
    isoAnimLast = now;
    let moving = false;
    for (const v of views) {
      const d = v._iso;
      if (!d) continue;
      const target = v.lit ? 1 : 0;
      if (Math.abs(d.t - target) < 0.01) {
        if (d.t !== target) applyIsoT(d, target);
      } else {
        const step = dt / 70;
        applyIsoT(d, target > d.t ? Math.min(1, d.t + step) : Math.max(0, d.t - step));
        moving = true;
      }
    }
    if (moving) isoAnimRaf = requestAnimationFrame(stepIsoAnim);
    else isoAnimLast = 0;
  }
  function kickIsoAnim() {
    if (!isoAnimRaf) isoAnimRaf = requestAnimationFrame(stepIsoAnim);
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
    if (d && d.brand && d.brand !== "generic" && d.brand !== brand && !brandForced) {
      brand = d.brand;
      applyBrand();
    }
  }

  function handle(e) {
    switch (e.t) {
      case "overlay":
        // The settings preview gets changes straight from the page instead.
        if (overlayId && e.id === overlayId && !editing) {
          if (e.deleted) showMessage("This overlay was deleted in Clackcast");
          else useConfig(e.config);
        }
        break;
      case "hello":
        devices.clear();
        for (const d of e.devices || []) devices.set(d.id, d);
        for (const d of e.devices || []) useDevice(d.id);
        ClackMap.load();
        break;
      case "lang":
        window.ClackI18n?.setLang(e.lang, { sync: false });
        break;
      case "mappings":
        ClackMap.set(e.mappings);
        break;
      case "device":
        if (e.connected) {
          devices.set(e.id, e);
          useDevice(e.id);
        } else {
          devices.delete(e.id);
          // Release anything that device was holding.
          const id = String(e.id);
          for (const [key, set] of held) {
            let any = false;
            for (const s of set) if (s === id || s.startsWith(id + ":")) any = set.delete(s);
            if (any) changed(key);
          }
          // ...and put its sticks, triggers and whammy back to rest.
          for (const [key, owner] of axisOwner) {
            if (owner !== id) continue;
            axisOwner.delete(key);
            axes.delete(key);
            changed(key);
          }
        }
        break;
      case "key":
        setHeld("key:" + e.code, "kb", e.down);
        break;
      case "mouse":
        setHeld("mouse:" + e.btn, "mouse", e.down);
        break;
      case "pad":
      case "axis":
      case "jbtn":
      case "jaxis":
      case "jhat":
        if (e.t === "pad") useDevice(e.id);
        // A button setup for this controller turns its raw inputs into guitar parts.
        for (const r of ClackMap.translate(e, devices.get(e.id))) {
          if (r.v === undefined) setHeld(r.key, r.src, r.down);
          else {
            axisOwner.set(r.key, String(e.id));
            setAxis(r.key, r.v);
          }
        }
        break;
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

  function showMessage(text) {
    board.innerHTML = "";
    views.length = 0;
    byBind.clear();
    board.style.transform = "none";
    const msg = document.createElement("div");
    msg.className = "offline";
    msg.textContent = text;
    board.appendChild(msg);
  }

  const layoutCache = new Map();
  const customSvgCache = new Map();
  const artRatioCache = new Map();
  async function fetchLayout(id) {
    if (!layoutCache.has(id)) {
      const res = await fetch(`/api/layouts/${encodeURIComponent(id)}`);
      if (!res.ok) throw new Error(`layout "${id}" not found`);
      const l = await res.json();
      // Controller pictures: our own SVG from /art/, drawn inline so CSS can color it.
      if (l.art && /^\/art\/[\w-]+\.svg$/.test(l.art.src || "")) {
        const art = await fetch(l.art.src);
        if (art.ok) l.artSvg = await art.text();
      }
      layoutCache.set(id, l);
    }
    return layoutCache.get(id);
  }

  // Applies a new version of the user's overlay. Calls can overlap while
  // someone edits quickly; only the latest one draws.
  let applying = 0;
  async function useConfig(cfg) {
    const mine = ++applying;
    try {
      const next = await fetchLayout(cfg.layout || "osu");
      const customArt = cfg?.style?.art;
      if (customArt && /^\/art\/[\w.-]+\.svg$/.test(customArt) && !customSvgCache.has(customArt)) {
        const res = await fetch(customArt);
        if (res.ok) customSvgCache.set(customArt, await res.text());
      }
      if (mine !== applying) return;
      config = cfg;
      layoutId = cfg.layout || "osu";
      layout = next;
      render();
    } catch (err) {
      if (mine === applying) showMessage(err.message);
    }
  }

  async function start() {
    try {
      if (overlayId) {
        const res = await fetch(`/api/overlays/${encodeURIComponent(overlayId)}`);
        if (res.status === 404) throw new Error("This overlay was deleted in Clackcast");
        if (!res.ok) throw new Error("Could not load this overlay");
        await useConfig(await res.json());
      } else {
        layout = await fetchLayout(layoutId);
        render();
      }
    } catch (err) {
      showMessage(err.message === "Failed to fetch" ? "Clackcast not running" : err.message);
      setTimeout(start, 3000);
      return;
    }
    connect();
  }

  let updateGroupBox = null;
  if (editing) {
    updateGroupBox = () => {
      board.querySelector(".group-box")?.remove();
      if (selection.size < 2) return;
      const sel = views.filter((v) => selection.has(v.index));
      if (sel.length < 2) return;
      const bMinX = parseFloat(board.dataset.minX || "0");
      const bMinY = parseFloat(board.dataset.minY || "0");
      const itemsBox = sel.map((v) => ({ v, x: v.item.x || 0, y: v.item.y || 0, w: v.item.w || 1, h: v.item.h || 1 }));
      const gx0 = Math.min(...itemsBox.map((g) => g.x));
      const gy0 = Math.min(...itemsBox.map((g) => g.y));
      const gx1 = Math.max(...itemsBox.map((g) => g.x + g.w));
      const gy1 = Math.max(...itemsBox.map((g) => g.y + g.h));
      const gw0 = gx1 - gx0, gh0 = gy1 - gy0;
      if (gw0 <= 0 || gh0 <= 0) return;

      const box = document.createElement("div");
      box.className = "group-box";
      const pad = 6;
      const bRect = board.getBoundingClientRect();
      const bScale = (fit && boardW && innerWidth && innerHeight)
        ? Math.min(innerWidth / boardW, innerHeight / boardH) : scale;
      let sX0 = PAD + (gx0 - bMinX) * unit + gap / 2;
      let sY0 = PAD + (gy0 - bMinY) * unit + gap / 2;
      let sW0 = gw0 * unit - gap;
      let sH0 = gh0 * unit - gap;
      if (curIsoMode && bRect.width > 0) {
        const rects = sel.map((v) => v.el.getBoundingClientRect()).filter((r) => r.width > 0);
        if (rects.length) {
          sX0 = (Math.min(...rects.map((r) => r.left)) - bRect.left) / bScale;
          sY0 = (Math.min(...rects.map((r) => r.top)) - bRect.top) / bScale;
          sW0 = (Math.max(...rects.map((r) => r.right)) - bRect.left) / bScale - sX0;
          sH0 = (Math.max(...rects.map((r) => r.bottom)) - bRect.top) / bScale - sY0;
        }
      }
      const setBoxPx = (bx, by, bw, bh) => {
        box.style.left = bx - pad + "px";
        box.style.top = by - pad + "px";
        box.style.width = bw + pad * 2 + "px";
        box.style.height = bh + pad * 2 + "px";
      };
      setBoxPx(sX0, sY0, sW0, sH0);

      for (const corner of ["nw", "ne", "sw", "se"]) {
        const handle = document.createElement("div");
        handle.className = "resize-handle " + corner;
        handle.addEventListener("pointerdown", (ev) => {
          if (ev.button !== 0) return;
          ev.preventDefault();
          ev.stopPropagation();
          const sx = ev.clientX, sy = ev.clientY;
          const boardScale = (fit && boardW && innerWidth && innerHeight)
            ? Math.min(innerWidth / boardW, innerHeight / boardH) : scale;
          handle.setPointerCapture(ev.pointerId);
          const isLeft = corner.includes("w"), isTop = corner.includes("n");
          const ax = isLeft ? gx1 : gx0, ay = isTop ? gy1 : gy0;
          let nw = gw0, nh = gh0;
          const onMove = (mv) => {
            const sdx = (mv.clientX - sx) / (unit * boardScale);
            const sdy = (mv.clientY - sy) / (unit * boardScale);
            const pxW = Math.max(20, sW0 + (isLeft ? -sdx * unit : sdx * unit));
            const pxH = Math.max(20, mv.shiftKey ? sH0 * (pxW / sW0) : sH0 + (isTop ? -sdy * unit : sdy * unit));
            const kx = pxW / sW0, ky = pxH / sH0;
            nw = Math.max(0.5, Math.min(24, gw0 * kx));
            nh = Math.max(0.5, Math.min(24, gh0 * ky));
            const bx = isLeft ? sX0 + sW0 - pxW : sX0;
            const by = isTop ? sY0 + sH0 - pxH : sY0;
            setBoxPx(bx, by, pxW, pxH);
            if (!curIsoMode) {
              for (const g of itemsBox) {
                const gx = ax + (g.x - ax) * kx;
                const gy = ay + (g.y - ay) * ky;
                g.v.el.style.left = PAD + (gx - bMinX) * unit + gap / 2 + "px";
                g.v.el.style.top = PAD + (gy - bMinY) * unit + gap / 2 + "px";
                g.v.el.style.width = Math.max(4, g.w * kx * unit - gap) + "px";
                g.v.el.style.height = Math.max(4, g.h * ky * unit - gap) + "px";
              }
            }
          };
          const onUp = () => {
            handle.removeEventListener("pointermove", onMove);
            handle.removeEventListener("pointerup", onUp);
            handle.removeEventListener("pointercancel", onUp);
            if (Math.abs(nw - gw0) < 0.02 && Math.abs(nh - gh0) < 0.02) return;
            const kx = nw / gw0, ky = nh / gh0;
            const resizes = itemsBox.map((g) => {
              let gx = Math.round((ax + (g.x - ax) * kx) * 50) / 50;
              const gy = Math.round((ay + (g.y - ay) * ky) * 50) / 50;
              const gw = Math.max(0.2, Math.round(g.w * kx * 50) / 50);
              const gh = Math.max(0.2, Math.round(g.h * ky * 50) / 50);
              if (flip && g.v.item.flipShift !== undefined) gx -= g.v.item.flipShift;
              else if (flip && g.v.item.mirror !== false) gx = mirrorX(gx, gw);
              return { index: g.v.index, x: gx, y: gy, w: gw, h: gh };
            });
            parent.postMessage({ clackcast: "resize", index: itemsBox[0].v.index, resizes }, location.origin);
          };
          handle.addEventListener("pointermove", onMove);
          handle.addEventListener("pointerup", onUp);
          handle.addEventListener("pointercancel", onUp);
        });
        box.appendChild(handle);
      }
      board.appendChild(box);
    };

    addEventListener("message", (ev) => {
      if (ev.origin !== location.origin || !ev.data?.clackcast) return;
      const { clackcast: kind } = ev.data;
      if (kind === "config") useConfig(ev.data.config);
      if (kind === "select") {
        selected = ev.data.index;
        selection = new Set(ev.data.indices || (selected >= 0 ? [selected] : []));
        for (const v of views) v.el.classList.toggle("selected", selection.has(v.index));
        updateGroupBox();
      }
      if (kind === "testPress") {
        const list = Array.isArray(ev.data.indices) ? ev.data.indices : [ev.data.index];
        for (const idx of list) {
          if (ev.data.down) testPressed.add(idx);
          else testPressed.delete(idx);
          const v = views.find((x) => x.index === idx);
          if (v) update(v);
        }
      }
    });

    let ctxEl = null;
    function closeCtxMenu() {
      if (ctxEl) { ctxEl.remove(); ctxEl = null; }
    }
    function showCtxMenu(x, y, items) {
      closeCtxMenu();
      const menu = document.createElement("div");
      menu.className = "ctx-menu";
      for (const [label, action, danger] of items) {
        if (Array.isArray(action)) {
          const wrap = document.createElement("div");
          wrap.className = "ctx-item";
          const b = document.createElement("button");
          b.type = "button";
          b.innerHTML = `<span>${label}</span><span>▸</span>`;
          const sub = document.createElement("div");
          sub.className = "ctx-sub";
          for (const [sl, sfn] of action) {
            const sb = document.createElement("button");
            sb.type = "button";
            sb.textContent = sl;
            sb.addEventListener("click", (ev) => { ev.stopPropagation(); closeCtxMenu(); sfn(); });
            sub.appendChild(sb);
          }
          wrap.append(b, sub);
          menu.appendChild(wrap);
        } else {
          const b = document.createElement("button");
          b.type = "button";
          b.textContent = label;
          if (danger) b.className = "danger";
          b.addEventListener("click", (ev) => { ev.stopPropagation(); closeCtxMenu(); action(); });
          menu.appendChild(b);
        }
      }
      document.body.appendChild(menu);
      const r = menu.getBoundingClientRect();
      const left = Math.min(x, Math.max(4, innerWidth - r.width - 4));
      menu.style.left = left + "px";
      menu.style.top = Math.min(y, Math.max(4, innerHeight - r.height - 4)) + "px";
      if (left + r.width + 140 > innerWidth) {
        for (const s of menu.querySelectorAll(".ctx-sub")) s.classList.add("flip-left");
      }
      ctxEl = menu;
    }

    // Drag on an empty spot to draw a box: every key it touches gets selected.
    let boxDrawn = false;
    document.addEventListener("pointerdown", (ev) => {
      if (ctxEl && !ctxEl.contains(ev.target)) closeCtxMenu();
      if (ev.button !== 0) return;
      if (ev.target.closest(".ctx-menu, .resize-handle")) return;
      boxDrawn = false;
      ev.preventDefault();
      const sx = ev.clientX, sy = ev.clientY;
      const add = ev.shiftKey || ev.metaKey || ev.ctrlKey;
      const box = document.createElement("div");
      box.className = "select-box";
      let drawing = false;
      const rectOf = (x, y) => ({ left: Math.min(sx, x), top: Math.min(sy, y), right: Math.max(sx, x), bottom: Math.max(sy, y) });
      const hits = (r) => views.filter((v) => {
        const b = v.el.getBoundingClientRect();
        return b.right > r.left && b.left < r.right && b.bottom > r.top && b.top < r.bottom;
      });
      const onMove = (mv) => {
        if (!drawing && Math.hypot(mv.clientX - sx, mv.clientY - sy) < 4) return;
        if (!drawing) document.body.appendChild(box);
        drawing = true;
        const r = rectOf(mv.clientX, mv.clientY);
        Object.assign(box.style, { left: r.left + "px", top: r.top + "px", width: r.right - r.left + "px", height: r.bottom - r.top + "px" });
        const inside = new Set(hits(r).map((v) => v.index));
        for (const v of views) v.el.classList.toggle("selected", inside.has(v.index) || (add && selection.has(v.index)));
      };
      const onUp = (up) => {
        removeEventListener("pointermove", onMove);
        removeEventListener("pointerup", onUp);
        removeEventListener("pointercancel", onUp);
        box.remove();
        if (!drawing) return;
        boxDrawn = true;
        const picked = hits(rectOf(up.clientX, up.clientY)).map((v) => v.index);
        parent.postMessage({ clackcast: "pickMany", indices: picked, add }, location.origin);
      };
      addEventListener("pointermove", onMove);
      addEventListener("pointerup", onUp);
      addEventListener("pointercancel", onUp);
    });
    document.addEventListener("click", (ev) => {
      closeCtxMenu();
      if (boxDrawn) return void (boxDrawn = false);
      if (ev.shiftKey || ev.metaKey || ev.ctrlKey) return;
      parent.postMessage({ clackcast: "pick", index: -1 }, location.origin);
    });
    document.addEventListener("keydown", (ev) => {
      if (!(ev.metaKey || ev.ctrlKey) || ev.altKey) return;
      const k = ev.key.toLowerCase();
      if (k === "z" && !ev.shiftKey) { ev.preventDefault(); parent.postMessage({ clackcast: "undo" }, location.origin); }
      else if ((k === "z" && ev.shiftKey) || k === "y") { ev.preventDefault(); parent.postMessage({ clackcast: "redo" }, location.origin); }
      else if (k === "d") { ev.preventDefault(); parent.postMessage({ clackcast: "duplicate" }, location.origin); }
    });
    document.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      const rect = board.getBoundingClientRect();
      const boardScale = (fit && boardW && innerWidth && innerHeight)
        ? Math.min(innerWidth / boardW, innerHeight / boardH) : scale;
      const gx = (ev.clientX - rect.left) / (unit * boardScale);
      const gy = (ev.clientY - rect.top) / (unit * boardScale);
      const minBoardX = parseFloat(board.dataset.minX || "0");
      const minBoardY = parseFloat(board.dataset.minY || "0");
      const x = Math.round((gx + minBoardX - 0.5) * 50) / 50;
      const y = Math.round((gy + minBoardY - 0.5) * 50) / 50;
      const t = window.ClackI18n?.t || ((k) => k);
      showCtxMenu(ev.clientX, ev.clientY, [
        [t("ctx.addKeyHere"), () => parent.postMessage({ clackcast: "addAt", x, y }, location.origin)],
        [t("ctx.addMouseHere"), () => parent.postMessage({ clackcast: "addMouseAt", x, y }, location.origin)],
        [t("ctx.selectAll"), () => parent.postMessage({ clackcast: "pickMany", indices: views.map((v) => v.index), add: false }, location.origin)],
        [t("ctx.undo"), () => parent.postMessage({ clackcast: "undo" }, location.origin)],
        [t("ctx.redo"), () => parent.postMessage({ clackcast: "redo" }, location.origin)],
      ]);
    });
  }

  start();
})();
