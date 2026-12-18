(() => {
  const { t, applyDom, setLang, onChange } = window.ClackI18n;
  applyDom();
  const isMac = /Mac/i.test(navigator.platform || navigator.userAgent);
  const bottomRow = isMac
    ? [["ControlLeft","Ctrl",1.25],["AltLeft","Option",1.25],["MetaLeft","Cmd",1.25],["Space","Space",4.75],["MetaRight","Cmd",1.25],["AltRight","Option",1.25],["ArrowLeft","←",1],["ArrowDown","↓",1],["ArrowRight","→",1]]
    : [["ControlLeft","Ctrl",1.25],["MetaLeft","Win",1.25],["AltLeft","Alt",1.25],["Space","Space",4.75],["AltRight","Alt",1.25],["ControlRight","Ctrl",1.25],["ArrowLeft","←",1],["ArrowDown","↓",1],["ArrowRight","→",1]];
  const ROWS = [
    [["Escape","Esc",1], null, ["F1","F1",1],["F2","F2",1],["F3","F3",1],["F4","F4",1], null, ["F5","F5",1],["F6","F6",1],["F7","F7",1],["F8","F8",1], null, ["F9","F9",1],["F10","F10",1],["F11","F11",1],["F12","F12",1]],
    [["Backquote","`",1],["Digit1","1",1],["Digit2","2",1],["Digit3","3",1],["Digit4","4",1],["Digit5","5",1],["Digit6","6",1],["Digit7","7",1],["Digit8","8",1],["Digit9","9",1],["Digit0","0",1],["Minus","-",1],["Equal","=",1],["Backspace","⌫",2]],
    [["Tab","Tab",1.5],["KeyQ","Q",1],["KeyW","W",1],["KeyE","E",1],["KeyR","R",1],["KeyT","T",1],["KeyY","Y",1],["KeyU","U",1],["KeyI","I",1],["KeyO","O",1],["KeyP","P",1],["BracketLeft","[",1],["BracketRight","]",1],["Backslash","\\",1.5]],
    [["CapsLock","Caps",1.75],["KeyA","A",1],["KeyS","S",1],["KeyD","D",1],["KeyF","F",1],["KeyG","G",1],["KeyH","H",1],["KeyJ","J",1],["KeyK","K",1],["KeyL","L",1],["Semicolon",";",1],["Quote","'",1],["Enter","Enter",2.25]],
    [["ShiftLeft","Shift",2.25],["KeyZ","Z",1],["KeyX","X",1],["KeyC","C",1],["KeyV","V",1],["KeyB","B",1],["KeyN","N",1],["KeyM","M",1],["Comma",",",1],["Period",".",1],["Slash","/",1],["ShiftRight","Shift",1.75],["ArrowUp","↑",1],["","",1]],
    bottomRow,
  ];

  const kb = document.getElementById("kb");
  const kbLayoutEl = document.getElementById("kb-layout");
  const lastEv = document.getElementById("last-ev");
  const latchEl = document.getElementById("latch");
  const byBind = new Map();
  const held = new Map();
  const latched = new Set();
  const devices = new Map();
  const rawState = new Map();
  let activeDevId = null;

  const LAYOUT_LABELS = {
    us: {},
    latam: { Backquote: "|", Minus: "'", Equal: "¿", BracketLeft: "´", BracketRight: "+", Semicolon: "Ñ", Quote: "{", Backslash: "}", IntlBackslash: "<>", Slash: "-" },
    es: { Backquote: "º", Minus: "'", Equal: "¡", BracketLeft: "`", BracketRight: "+", Semicolon: "Ñ", Quote: "´", Backslash: "Ç", IntlBackslash: "<>", Slash: "-" },
  };

  function buildKeyboard(mode) {
    kb.innerHTML = "";
    for (const [k, els] of byBind.entries()) {
      if (k.startsWith("key:")) byBind.delete(k);
    }
    const labels = LAYOUT_LABELS[mode] || {};
    const iso = mode === "latam" || mode === "es";
    const rows = ROWS.map((r, ri) => {
      if (!iso) return r;
      if (ri === 2) return [...r.slice(0, -1), ["Enter","Enter",1.5]];
      if (ri === 3) return [...r.slice(0, -1), ["Backslash","}",1], ["Enter","↵",1.25]];
      if (ri === 4) return [["ShiftLeft","Shift",1.25], ["IntlBackslash","<>",1], ...r.slice(1)];
      return r;
    });
    for (const row of rows) {
      const r = document.createElement("div");
      r.className = "kb-row";
      for (const cell of row) {
        if (!cell) {
          const g = document.createElement("div");
          g.className = "gap";
          r.appendChild(g);
          continue;
        }
        const [code, defLabel, flex] = cell;
        const d = document.createElement("div");
        d.className = "k";
        d.style.flex = String(flex);
        if (!code) {
          d.style.visibility = "hidden";
          r.appendChild(d);
          continue;
        }
        d.textContent = labels[code] || defLabel;
        const bind = "key:" + code;
        d.dataset.bind = bind;
        if (!byBind.has(bind)) byBind.set(bind, []);
        byBind.get(bind).push(d);
        r.appendChild(d);
      }
      kb.appendChild(r);
    }
    for (const k of byBind.keys()) paint(k);
  }

  for (const el of document.querySelectorAll("[data-bind]")) {
    const b = el.dataset.bind;
    if (!byBind.has(b)) byBind.set(b, []);
    byBind.get(b).push(el);
  }

  const savedLayout = localStorage.getItem("clackcast.testerLayout");
  const langs = (navigator.languages || [navigator.language || ""]).map((l) => l.toLowerCase());
  const autoLayout = langs.some((l) => l.startsWith("es-419") || l === "es-mx") ? "latam"
    : langs.some((l) => l.startsWith("es")) ? "es" : "us";
  kbLayoutEl.value = savedLayout || autoLayout;
  buildKeyboard(kbLayoutEl.value);
  kbLayoutEl.addEventListener("change", () => {
    localStorage.setItem("clackcast.testerLayout", kbLayoutEl.value);
    buildKeyboard(kbLayoutEl.value);
  });
  if (!savedLayout) {
    if (navigator.keyboard?.getLayoutMap) {
      navigator.keyboard.getLayoutMap().then((m) => {
        if (m.get("Semicolon") === "ñ") {
          kbLayoutEl.value = m.get("Quote") === "{" ? "latam" : "es";
          buildKeyboard(kbLayoutEl.value);
        }
      }).catch(() => {});
    }
    // In macOS WKWebView, navigator.keyboard isn't exposed and system language
    // may be English while the keyboard input source is Latin American / Spanish.
    document.addEventListener("keydown", (ev) => {
      if (localStorage.getItem("clackcast.testerLayout")) return;
      const k = (ev.key || "").toLowerCase();
      if ((ev.code === "Semicolon" && k === "ñ") || (ev.code === "Quote" && (k === "{" || k === "[")) || (ev.code === "Equal" && k === "¿")) {
        kbLayoutEl.value = "latam";
        buildKeyboard("latam");
      } else if (ev.code === "Backslash" && k === "ç") {
        kbLayoutEl.value = "es";
        buildKeyboard("es");
      }
    });
  }

  function paint(key) {
    const on = (held.get(key)?.size || 0) > 0;
    const isLatched = latchEl.checked && latched.has(key);
    for (const el of byBind.get(key) || []) {
      el.classList.toggle("on", on || isLatched);
      el.classList.toggle("latched", !on && isLatched);
    }
  }

  function setHeld(key, down, src = "1") {
    let s = held.get(key);
    if (!s) held.set(key, (s = new Set()));
    if (down) {
      s.add(src);
      if (latchEl.checked) latched.add(key);
      lastEv.textContent = key;
    } else {
      s.delete(src);
    }
    paint(key);
  }

  document.getElementById("clear").addEventListener("click", () => {
    latched.clear();
    rawState.clear();
    renderRaw();
    for (const k of byBind.keys()) paint(k);
    lastEv.textContent = t("tester.reset");
  });

  latchEl.addEventListener("change", () => {
    if (!latchEl.checked) latched.clear();
    for (const k of byBind.keys()) paint(k);
  });

  function updatePadView() {
    const dev = devices.get(activeDevId);
    const pickMode = document.getElementById("pad-mode").value;
    const detected = (dev && (ClackMap.setupFor(dev)?.kind || dev.kind)) || "gamepad";
    const mode = pickMode === "auto"
      ? (detected === "guitar" || detected === "drums" ? detected : "gamepad")
      : pickMode;
    document.getElementById("view-gamepad").hidden = mode !== "gamepad";
    document.getElementById("view-guitar").hidden = mode !== "guitar";
    document.getElementById("view-drums").hidden = mode !== "drums";
  }

  document.getElementById("pad-mode").addEventListener("change", updatePadView);

  function renderDevices() {
    const pick = document.getElementById("dev-pick");
    const empty = document.getElementById("pad-empty");
    const view = document.getElementById("pad-view");
    const list = [...devices.values()];
    pick.hidden = list.length <= 1;
    empty.hidden = list.length > 0;
    view.hidden = list.length === 0;
    if (!list.length) { activeDevId = null; return; }
    if (!devices.has(activeDevId)) activeDevId = list[0].id;
    pick.replaceChildren(...list.map((d) => {
      const o = document.createElement("option");
      o.value = String(d.id);
      o.textContent = d.name;
      return o;
    }));
    pick.value = String(activeDevId);
    updatePadView();
  }

  document.getElementById("dev-pick").addEventListener("change", (e) => {
    activeDevId = Number(e.target.value);
    rawState.clear();
    renderRaw();
    updatePadView();
  });

  function renderRaw() {
    const box = document.getElementById("raw-chips");
    if (!rawState.size) {
      box.innerHTML = `<span class="muted">${t("tester.noneYet")}</span>`;
      return;
    }
    box.replaceChildren(...[...rawState.entries()].map(([k, v]) => {
      const s = document.createElement("span");
      s.className = "raw-chip";
      s.textContent = `${k} = ${v}`;
      return s;
    }));
  }

  onChange(() => renderRaw());

  const axes = new Map();
  function updateAxis(key, v) {
    axes.set(key, v);
    if (key === "axis:lefttrigger" || key === "axis:righttrigger") {
      const name = key.slice(5);
      const tVal = Math.min(1, Math.max(0, v));
      document.getElementById("ax-" + name).style.transform = `scaleX(${tVal})`;
      document.getElementById("val-" + name).textContent = tVal.toFixed(2);
    }
    if (key === "axis:leftx" || key === "axis:lefty") {
      const x = axes.get("axis:leftx") || 0, y = axes.get("axis:lefty") || 0;
      document.getElementById("st-left").style.transform = `translate(${x * 16}px, ${y * 16}px)`;
      document.getElementById("val-ls").textContent = `${x.toFixed(2)}, ${y.toFixed(2)}`;
    }
    if (key === "axis:rightx" || key === "axis:righty") {
      const x = axes.get("axis:rightx") || 0, y = axes.get("axis:righty") || 0;
      document.getElementById("st-right").style.transform = `translate(${x * 16}px, ${y * 16}px)`;
      document.getElementById("val-rs").textContent = `${x.toFixed(2)}, ${y.toFixed(2)}`;
      if (key === "axis:rightx") {
        const tVal = Math.min(1, Math.max(0, (x + 1) / 2));
        document.getElementById("ax-whammy").style.transform = `scaleX(${tVal})`;
        document.getElementById("val-whammy").textContent = x.toFixed(2);
      }
    }
  }

  function handle(e) {
    switch (e.t) {
      case "hello":
        devices.clear();
        for (const d of e.devices || []) devices.set(d.id, d);
        renderDevices();
        ClackMap.load().then(updatePadView);
        break;
      case "lang":
        setLang(e.lang, { sync: false });
        break;
      case "mappings":
        ClackMap.set(e.mappings);
        updatePadView();
        break;
      case "device":
        if (e.connected) devices.set(e.id, e);
        else devices.delete(e.id);
        renderDevices();
        break;
      case "key":
        setHeld("key:" + e.code, e.down, "kb");
        break;
      case "mouse":
        setHeld("mouse:" + e.btn, e.down, "mouse");
        break;
      case "pad":
      case "axis":
      case "jbtn":
      case "jaxis":
      case "jhat":
        if (activeDevId != null && e.id !== activeDevId) break;
        for (const r of ClackMap.raw(e)) {
          if (r.key.startsWith("j")) {
            if (r.v === undefined) {
              if (r.down) rawState.set(r.key, t("tester.pressed"));
              else rawState.delete(r.key);
            } else if (Math.abs(r.v) > 0.1) {
              rawState.set(r.key, r.v.toFixed(2));
            } else {
              rawState.delete(r.key);
            }
            renderRaw();
          }
        }
        for (const r of ClackMap.translate(e, devices.get(e.id))) {
          if (r.v === undefined) setHeld(r.key, r.down, r.src);
          else updateAxis(r.key, r.v);
        }
        break;
    }
  }

  function connect() {
    const ws = new WebSocket(`ws://${location.host}/ws`);
    ws.onmessage = (m) => handle(JSON.parse(m.data));
    ws.onclose = () => setTimeout(connect, 1000);
  }
  connect();
})();
