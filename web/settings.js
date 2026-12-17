// Clackcast settings page: overlay links with live previews, connected
// controllers, and a live feed of every input.

(() => {
  const $ = (id) => document.getElementById(id);
  const origin = location.origin;
  const PAD = 8;
  const devices = new Map();

  function overlaySize(layout) {
    const unit = layout.unit || 64;
    let maxX = 0, maxY = 0;
    for (const it of layout.items || []) {
      maxX = Math.max(maxX, (it.x || 0) + (it.w || 1));
      maxY = Math.max(maxY, (it.y || 0) + (it.h || 1));
    }
    return { w: Math.ceil(maxX * unit + PAD * 2), h: Math.ceil(maxY * unit + PAD * 2) };
  }

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    Object.assign(node, props);
    for (const c of children) node.append(c);
    return node;
  }

  async function loadCards() {
    const cards = $("cards");
    const list = await (await fetch("/api/layouts")).json();
    cards.innerHTML = "";

    for (const entry of list) {
      const layout = await (await fetch(`/api/layouts/${entry.id}`)).json();
      const size = overlaySize(layout);
      const url = `${origin}/overlay?layout=${entry.id}`;

      const preview = el("div", { className: "preview" });
      const input = el("input", { value: url, readOnly: true, ariaLabel: `${entry.name} overlay link` });
      input.addEventListener("focus", () => input.select());
      const copy = el("button", { type: "button", textContent: "Copy" });
      copy.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(url);
        } catch {
          input.select();
          document.execCommand("copy");
        }
        copy.textContent = "Copied";
        copy.classList.add("done");
        setTimeout(() => {
          copy.textContent = "Copy";
          copy.classList.remove("done");
        }, 1400);
      });

      const card = el(
        "article",
        { className: "card" },
        preview,
        el(
          "div",
          { className: "card-body" },
          el("h3", { textContent: entry.name }),
          el("p", { className: "desc", textContent: entry.description }),
          el("div", { className: "url-row" }, input, copy),
          el("span", { className: "size", textContent: `OBS size: ${size.w} × ${size.h}` }),
        ),
      );
      cards.append(card);

      // Live preview, scaled to fit the card.
      const areaW = preview.clientWidth - 24;
      const areaH = preview.clientHeight - 24;
      const scale = Math.min(1, areaW / size.w, areaH / size.h);
      const frame = el("iframe", {
        src: `/overlay?layout=${entry.id}&scale=${scale.toFixed(3)}&nobadge`,
        title: `${entry.name} preview`,
        loading: "lazy",
      });
      frame.width = Math.ceil(size.w * scale);
      frame.height = Math.ceil(size.h * scale);
      preview.append(frame);
    }
  }

  async function loadInfo() {
    const info = await (await fetch("/api/info")).json();
    $("version").textContent = "v" + info.version;
    if (info.layoutsDir) {
      $("layouts-dir").innerHTML = "";
      $("layouts-dir").append(
        "Custom layouts: put .json files in ",
        el("code", { textContent: info.layoutsDir }),
        " (tray menu → Open custom layouts folder).",
      );
    }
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
    if (!devices.size) {
      ul.append(el("li", { className: "empty", textContent: "None plugged in" }));
    }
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
    const chip = el("span", { className: `chip ${kind}`, textContent: text });
    log.prepend(chip);
    while (log.children.length > 24) log.lastChild.remove();
  }

  function pretty(code) {
    return code.replace(/^Key/, "").replace(/^Digit/, "").replace(/^Arrow/, "Arrow ");
  }

  function handle(e) {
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
      case "device":
        if (e.connected) devices.set(e.id, e);
        else devices.delete(e.id);
        renderDevices();
        break;
      case "key":
        if (e.down) addChip(pretty(e.code), "key");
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

  loadInfo().catch(console.error);
  loadCards().catch(console.error);
  connect();
})();
