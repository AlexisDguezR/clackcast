// Button setups ("Set up buttons" in the Clackcast window). A guitar that
// reports its frets as, say, "button 3" is translated here into the names the
// guitar layouts use (pad:south = green, axis:rightx = whammy, ...).
// Shared by overlay.js and settings.js. Saved setups come from /api/mappings
// and live {t:"mappings"} events.
window.ClackMap = (() => {
  let mappings = {};
  const DIRS = { up: 1, right: 2, down: 4, left: 8 };

  // One setup per controller model: vendor/product ids plus the name, so an
  // Xbox guitar and an Xbox gamepad that share ids still get their own setup.
  function deviceKey(d) {
    const hex = (n) => (n || 0).toString(16).padStart(4, "0");
    return `${hex(d.vendor)}:${hex(d.product)} ${d.name || ""}`.trim();
  }

  function setupFor(d) {
    return d ? mappings[deviceKey(d)] : undefined;
  }

  // The inputs an event carries, before any setup: buttons {key, down}, axes {key, v}.
  function raw(e) {
    switch (e.t) {
      case "pad": return [{ key: "pad:" + e.btn, down: e.down }];
      case "jbtn": return [{ key: "jbtn:" + e.btn, down: e.down }];
      case "axis": return [{ key: "axis:" + e.axis, v: e.v }];
      case "jaxis": return [{ key: "jaxis:" + e.axis, v: e.v }];
      case "jhat":
        return Object.entries(DIRS).map(([name, bit]) => ({ key: `jhat:${e.hat}:${name}`, down: (e.v & bit) !== 0 }));
    }
    return [];
  }

  // The inputs an event stands for, after the device's setup. Buttons also get
  // `src` (who is holding them) so two inputs can hold one button.
  function translate(e, device) {
    const map = setupFor(device)?.map;
    const out = [];
    for (const r of raw(e)) {
      const m = map?.[r.key];
      if (!m) {
        out.push(r.v === undefined ? { ...r, src: String(e.id) } : r);
        continue;
      }
      const src = `${e.id}:${r.key}`;
      if (r.v === undefined) {
        out.push({ key: m.to, down: r.down, src });
        continue;
      }
      // An axis: how far from rest (from) to fully pressed (at), 0..1.
      const from = m.from ?? 0, at = m.at ?? 1;
      const t = at === from ? 0 : Math.min(1, Math.max(0, (r.v - from) / (at - from)));
      if (m.to.startsWith("axis:")) out.push({ key: m.to, v: Math.round((t * 2 - 1) * 100) / 100 });
      else out.push({ key: m.to, down: t > 0.5, src });
    }
    return out;
  }

  return {
    set: (m) => (mappings = m && typeof m === "object" ? m : {}),
    load: () =>
      fetch("/api/mappings")
        .then((r) => (r.ok ? r.json() : {}))
        .then((m) => (mappings = m || {}))
        .catch(() => {}),
    all: () => mappings,
    deviceKey,
    setupFor,
    raw,
    translate,
  };
})();
