# 3D / Sculpted Keycap Style (Nice-to-Have)

Idea: Add a **Key style** option in the Look panel (`Flat` [current default], `3D Keycap`, and optionally `Isometric`) so keyboard overlays can look like physical sculpted keycaps instead of flat rectangles.

## Visual approaches (from references)

### 1. Sculpted Keycap (`keycap`) — best fit for existing layouts
Inspired by classic sculpted PBT/ABS keycap illustrations:
- **Top face:** Slightly inset/elevated dish with a subtle top highlight and concave gradient.
- **Side/front skirt:** Darker beveled skirt around the sides and thicker at the bottom, derived automatically from `--cap` using CSS `color-mix(in srgb, var(--cap) 68%, #000)` so custom key colors and opacity still work.
- **Press state (`.key.on`):** Keycap physically depresses (`transform: translateY(3px)`), bottom skirt/shadow compresses, and the top face lights up with `--accent`.
- **Scales automatically:** Works for any key size (`1u` WASD, `Shift`, `Tab`, `Ctrl`, `Spacebar`, etc.) with pure CSS — no per-key SVG needed.
- **Note on L-shaped ISO Enter:** If full-keyboard layouts are added later, an L-shaped `Enter` would need an SVG or `clip-path` variant.

### 2. Isometric 3D (`isometric`)
Inspired by angled 3D WASD keycaps:
- **Option A (CSS 3D):** Apply `transform: rotateX(55deg) rotateZ(-35deg)` to the key group with `::before` / `::after` side walls and `translateZ(-4px)` on `.key.on`.
- **Option B (SVG):** Crisp vector extruded polygons with thick outlines, better if we want a hand-drawn / cel-shaded look.
- **Trade-off:** Isometric projection changes the bounding box and drag-to-place coordinates in the editor, so **Sculpted Keycap (`keycap`)** is much easier to ship first without affecting layout coordinates.

## Where to wire it up in a dev build

1. **`web/overlay.css`**:
   - Add `.stage.style-keycap .key` styles (excluding `.shape-mouse-*` and `.art` items) using `color-mix()` on `--cap` / `--accent`, inset borders, bottom skirt shadow, and `.key.on` press travel.
2. **`web/overlay.js`**:
   - In `applyConfig()`, toggle `stage.classList.toggle("style-keycap", st.keyStyle === "keycap")`.
3. **`web/settings.js`**:
   - In `renderLook()` (when `!layout?.art`), add a `Key style` `<select>` (`flat`, `keycap`) saving to `st.keyStyle`.
4. **`web/i18n.js`**:
   - Add EN/ES labels for `look.keyStyle`, `look.keyStyleFlat`, and `look.keyStyleKeycap`.

## Performance
- Pure CSS (`color-mix`, `box-shadow`, `transform`) — 0% extra CPU and no per-frame JS work.
