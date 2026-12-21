# Clackcast

Lightweight input overlay for streamers. A Tauri 2 tray app (like the user's CutStream) reads keyboard, mouse,
controller, guitar and drum input. It streams that input over a localhost
WebSocket to HTML overlays, which the user adds to OBS as a Browser Source.

## Who it's for / how the user works

- The user develops on a **Mac** (this repo). The real target is their **Windows gaming PC**, where they only test and never program.
- The Windows installer (`Clackcast_x.y.z_x64-setup.exe`, NSIS; asks "just me" or "everyone"; English/Spanish; sidebar/header art in `windows/*.bmp`, made like CutStream's) and portable executable (`Clackcast_x.y.z_x64-portable.exe`) are built by GitHub Actions (`.github/workflows/build.yml` and `.github/workflows/release.yml`). The user downloads them from the Actions artifacts or a release.
- Guitar/drum hardware can only be tested by the user on Windows. Ask them what models they own when mapping work comes up.
- Hard requirement: **light on resources and no input lag while gaming.** Measured: ~11 MB RAM, 0% CPU idle (debug build).
- Friendly, casual tone. Explain in plain words and avoid jargon.
- Brand (from the user's logo, 2026-12-17): magenta #e21cff → violet #7b5cff → cyan #19dff0. UI accent #c26bff, buttons
  #7a2ee0 (white text 6.4:1), overlay default press = the gradient (`--press`) until the user picks a color.

## Architecture

```
src/main.rs            entry: binds 127.0.0.1:47311 (CLACKCAST_PORT), then app::run on the main thread.
                       Port already in use = already running: POSTs /api/show to that copy (browser fallback) and exits. `--quiet` = no window.
src/hub.rs             Hub: tokio broadcast of pre-serialized JSON events + current devices/status (sent as "hello" on connect).
src/server.rs          axum: / (settings), /overlay, /ws, /api/info, /api/layouts, /api/layouts/{id}, POST /api/show,
                       /api/overlays (GET, POST) + /api/overlays/{id} (GET, PUT, DELETE), static files embedded from web/ (rust-embed).
src/overlays.rs        The user's overlays, saved to `<config>/Clackcast/overlays.json` (tmp file + rename). Default: one "main" on osu.
                       PUT broadcasts {t:"overlay",id,config} so OBS updates live; create/delete broadcast {t:"overlays"}.
                       `local_only` middleware: Host must be 127.0.0.1/localhost:port and Origin absent or same; blocks websites/DNS rebinding.
src/mappings.rs        "Set up buttons" results per controller model, saved to `<config>/Clackcast/mappings.json`.
                       Key = "vvvv:pppp Name" (hex vendor:product + name, so an Xbox guitar and pad with the same ids differ).
                       Entry map {source: {to, from?, at?}}: source pad:/jbtn:/jhat:/axis:/jaxis:, to pad:/axis: (from/at = axis rest/full).
                       GET /api/mappings, PUT/DELETE /api/mappings/{key}; changes broadcast {t:"mappings",mappings}.
                       Applied in the pages by web/mapping.js (ClackMap.translate), never in the input thread.
src/app.rs             Tauri: setup starts server thread + inputs, builds tray (Open Clackcast, Open custom layouts folder, Quit; icon drawn in code).
                       Settings window "settings" loads http://127.0.0.1:port/ (WebviewUrl::External, no Tauri IPC). Created on open and
                       destroyed on close (frees the web view while gaming); ExitRequested{code:None} is prevented so the tray keeps running.
                       Create windows off the main thread (show_settings spawns a thread). macOS: Accessory policy, Regular while the window
                       is open. Windows: left click on tray opens the window, right click = menu.
tauri.conf.json, build.rs, icons/   Tauri config at the repo root (no src-tauri/). icons/source.png = user's WASD logo on a dark
                       rounded plate; regenerate sizes with `npx @tauri-apps/cli@2 icon icons/source.png -o icons` (then delete android/ ios/ Square*).
                       icons/tray-64.png = Windows tray (color logo); macOS tray = WASD template glyph drawn in app.rs.
tools/controllers.py   Generates the picture layouts web/layouts/pad-{xbox,ps5,ps4,guitar,guitar-lp,drums}.json + web/art/pad-*.svg from one
                       description (art units, 100 = 1 layout unit). Edit there, never the generated files, and rerun it
                       (`python3 tools/controllers.py pad-xbox` rebuilds only that one). Xbox LB/RB = items shaped like the crescent that peeks above
                       the body (bumper_shape: XBOX_BUMPER_TOP over XBOX_SHOULDER); it prints their clip-path for overlay.css and settings.js XBOX_BUMPER_L/R.
src/input/controllers.rs  SDL3 via raw sdl3-sys FFI (statically built from source, needs CMake). Own thread, polls 1 ms with devices, 250 ms without.
                       Mapped gamepads emit pad/axis; unmapped devices emit jbtn/jaxis/jhat. Detects kind (guitar/drums/...) and brand (xbox/ps/switch).
src/input/keyboard_macos.rs    CGEventTap, listen-only. Needs Input Monitoring permission (asks, then waits for it).
src/input/keyboard_windows.rs  Raw Input (RIDEV_INPUTSINK) on a message-only window. Deliberately NOT SetWindowsHookEx (hooks can add lag).
web/                   overlay.html/js/css (what OBS shows), index.html + settings.js/css (settings window), layouts/*.json (built-in layouts).
                       Settings window = overlay tabs (+ New overlay), clickable preview (`/overlay?o=<id>&edit=1`, talks to the page
                       by postMessage: pick/select/config), panels: Selected key (label, rebind by pressing, show/hide), Layout (current one + "Change layout…" picker dialog #picker),
                       Look, Counters. Edits go to the preview at once and are PUT 250 ms later.
                       Multi-select: drag on an empty spot = selection box (pickMany), shift/⌘/Ctrl-click toggles (pick add:true);
                       dragging a selected key moves the group ({clackcast:"move", index, moves:[{index,x,y}]}); "select" carries indices.
                       Several picked = group panel (show/hide, remove added keys, undo changes).
                       Controllers list: "Set up buttons" on guitars and unknown devices opens a press-each-part dialog
                       (GUITAR_STEPS in settings.js: frets, strum, whammy, star power, start; axes need a push-and-release).
                       Test it without hardware: wrap window.WebSocket in an init script and call __ws.onmessage with fake events.
```

User custom layouts: `dirs::config_dir()/Clackcast/layouts/*.json`. Same id overrides a built-in.

### Event protocol (WebSocket, JSON, field `t`)
`key{code,down}` (web KeyboardEvent.code names) · `mouse{btn,down}` (left/right/middle/back/forward/wheelup/wheeldown, wheel = down+up pulse)
· `pad{id,btn,down}` (SDL names: south/east/west/north/back/guide/start/leftstick/rightstick/leftshoulder/rightshoulder/dpup/...)
· `axis{id,axis,v}` (leftx/lefty/rightx/righty/lefttrigger/righttrigger, quantized to 0.01, deadzone 0.04)
· `jbtn/jaxis/jhat` for raw devices · `mappings{mappings}` · `device{id,connected,name,kind,brand,model,mapped,vendor,product}` · `status{name,value}` · `hello{devices,status,version}`.
Key repeat is filtered in the backends (only the first down is sent).

### Layout JSON
`{name, description, order, unit(px), gap, counts, trails, trailLength, theme{css vars}, items:[...]}`.
`trails: true` = key trails on by default (rhythm layouts): presses flow up out of each button on one canvas
behind the keys (overlay.js drawTrails, rAF only while bars move); the board grows `trailLength` units upward. Item `trail:false` = no trail (guitar strum/star power). Item `rock:[upBind, downBind]` = one piece that
moves up/down with whichever bind is held (the guitar pictures' strum bar; classes rock-up/rock-down, CSS translate).
Layout `flippable: true` (the guitars) = "Flip (left-handed)" in Look (style.flip): the art gets scaleX(-1) and each item
moves to its mirrored x; kps/total move as one block (keep their order, item.flipShift); items with `mirror:false` stay
put; angled items turn around their other end. Dragging while flipped saves unflipped positions.
Xbox D-pad (items with shape `xbox-dpad-*`, only Xbox: PlayStation's arrows stay separate): overlay.js joinDpad draws
one cross (or the user's round picture, `style.dpadFace`, set from any arm's "D-pad picture") that rocks on its center
toward the pressed direction (`--dpad-tilt`); the four arms stay normal keys on top.
Skin sheet (Look → "Skin sheet", picture layouts only; settings.js sheetPlan/renderSheet/applySkinSheet): one PNG with the
body and each piece in its own box (stick = its cap, Xbox D-pad = one round box). The boxes come from the layout + edits,
so a sheet only fits the layout/sizes it was downloaded for. Upload compares each box with the empty sheet; painted
boxes are cut to the piece's shape (shapeOf) and saved as style.art / style.dpadFace / edits[i].face.
Made for AI image tools too: 3:2 sheet, English instructions printed on it (SHEET_AI_LINES), darker footprints in the
body where pieces sit (so the AI doesn't draw its own buttons there), 4 #00ff00 corner marks that findSheetMarks uses to
undo resizing/reframing, and a "Copy AI prompt" button (sheetPrompt). A strip of 12 bit-pairs next to the bottom-left
mark carries a fingerprint of the box positions (read with the mark's size as ruler); a sheet made for another
arrangement is refused (unreadable strip = applied anyway).
Picture layouts get trails only if they set `trails` (the guitars: above the frets). Layouts with the same `group`
(+ `groupName`, `variant`) show as one entry in Shows, with a "<groupName> style" select in Look (settings.js
useLayout; last style per group in localStorage). The two guitars are group "guitar" with the same item order. Item: `type` button(default)/bar/stick/kps/total,
`x,y,w,h` in units, `label` (string or per-brand object `{xbox,ps,switch,default}`), `color` (same), `shape:"round"`, `small`,
`bind` string or list: `key:KeyZ`, `mouse:left`, `pad:south`, `axis:righty>0.7`, `jbtn:3`, `jhat:0:up`, `jaxis:2>0.5`.
bar: `axis`, `range`. stick: `axes:[x,y]`. `stat:false` excludes from KPS/total.
Picture layouts add `skin:"pad"` (controller-plastic styling), `art:{src:"/art/x.svg",x,y,w,h}` (SVG inlined behind the items,
counted in the bounds; only `/art/*.svg` is loaded), `brand` (fixes labels, e.g. ps), item `shape` (dpad-*, trigger, bumper,
touchpad, pill, fret, strum, whammy → class shape-*), `angle` (degrees, turns around the item's left end) and `swing`
(extra degrees at full axis, bars only: the guitar's whammy arm), `glyph:"guide"`, `lightbar`. SVG colors come from overlay.css (.art .body
uses --body = "Controller color"). Art is our own drawing: no console-maker logos (Xbox/PS/Gibson are trademarks).
Never paste path data from downloaded SVGs (no license to ship them, e.g. seeklogo, Wikimedia). Use them only as a reference:
measure the outline into a point list (left half) and draw it with `mirror_path()` in tools/controllers.py, as PS5/PS4 do.
PS5 is two-tone: theme `part` (button color) and `panel` (dark center, clipped to the body with a clipPath).
Button sizes/centers come from measuring each enclosed shape in the reference (a thick outline rim counts as part of the
button). Stick items carry `thumb` (cap size / ring size: Xbox 0.54, PlayStation 0.62); overlay.js sizes the cap and
lets it travel to the ring's edge. References used (in ~/Downloads, not in the repo): Xbox One "Dimensions Guide" icon,
seeklogo PS5, Wikimedia DualShock 4 layout, a Noun Project Les Paul silhouette icon (single-cut; drawn
diagonally, straightened by the neck's angle before tracing), a stock vector Strat-style guitar (EPS; render with
`gs -dSAFER -dEPSCrop -sDEVICE=png16m`). Non-mirrored outlines (guitar) use `smooth_path(points)`. Overlay URL params: `o` (user overlay: fits the
window, centered, live), `edit`, or the old `layout, scale, accent, counts, brand, nobadge`.

### Overlay config (overlays.json)
`{id, name, layout, brand:"auto"|xbox|ps|switch, counts:bool, style:{accent, cap, capAlpha, text, body, bg|null, hideRest, trails, trailLength, trailSpeed, dpadFace},
edits:{<layoutId>:{<item index>:{hidden,label,bind,x,y}}}, added:{<layoutId>:[{label,bind,x,y}]}}`.
`added` = keys the user added with "+ Add key" (any layout; the "Custom keys" layout starts with only counters). They come
after the layout's items, so their index = layout.items.length + n; removing one shifts later edits down (settings.js removeKey).
Edits are per layout (switching back keeps them) and keyed by the item's index in the layout file: reordering a built-in
layout's items breaks users' edits. Hidden items are dropped and the board shrinks to the rest. The settings page's
"Sharpest OBS size" uses the same bounds formula as the overlay (PAD 8 px). Keep them in sync.

## Commands

```sh
cargo run                                        # debug; opens the settings window
cargo run -- --quiet                             # tray only
npx --yes @tauri-apps/cli@2 build --bundles app  # Clackcast.app (CI: --bundles nsis on Windows, app,dmg on macOS)
```

Check the Windows code from the Mac (SDL can't cross-compile): copy the project to the scratchpad and delete the `sdl3-sys` line in
Cargo.toml. Stub `src/input/controllers.rs` with `pub fn run(_h: std::sync::Arc<crate::hub::Hub>) {}`, then run
`cargo check --target x86_64-pc-windows-msvc` (target is installed).

## Gotchas learned

- The running app on macOS ignores SIGTERM (NSApp). Stop a background run with TaskStop, or use the tray menu → Quit.
- Headless Chromium `--screenshot` never exits on these pages because the WebSocket stays open. Take the shot, then kill it gently.
  Use Playwright's Chromium (`~/Library/Caches/ms-playwright/chromium-1140`) with a scratchpad `--user-data-dir`. Never use the installed Chrome.
- Preview iframes need `color-scheme: normal`, or Chrome paints them white inside the dark settings page.
- Tray icon: `TrayIconBuilder::icon_templated` (template on macOS, plain elsewhere); `icon_as_template` is deprecated.
- When run from a terminal, macOS gives the Input Monitoring permission to the terminal app (VS Code).
- overlay.css needs `html, body {width/height: 100%}`: with `overflow: hidden` the body clips the scaled board otherwise.
- Test the UI with Playwright (`playwright-core` in the scratchpad, Playwright's Chromium) against a copy run with
  `HOME=<scratchpad>/home CLACKCAST_PORT=47399 ./target/debug/clackcast --quiet`, so tests don't touch the user's overlays.json.
- Fonts: system stack only (no Inter or other web fonts). The app works offline.
- Windows release depends on the VC++ runtime (normal on gaming PCs). `crt-static` was skipped because SDL's CMake build uses /MD.

## Status (2026-12-17)

Done: project scaffold, tray, server, macOS + Windows keyboard/mouse, SDL3 controllers, 6 layouts, settings page, CI workflow, README.
Verified on Mac: builds, endpoints, security guard, WebSocket hello, settings page renders. Verified on Mac 2026-12-17: real key + mouse presses reach the settings page and overlays (osu! counts work).
Not yet verified: any controller, anything on Windows.
Git: private repo https://github.com/AlexisDguezR/clackcast (`origin`), first push 2026-12-17.
Day-to-day work goes on `develop` (no CI build). Merging/pushing to `main` builds the Windows installer + macOS app;
a `v*` tag also publishes a Release. `[skip ci]` in a commit message skips a build.
Ask before committing or pushing.

## Roadmap

See `ROADMAP.md` (written 2026-12-17). Keep it updated when items ship or the user reprioritizes.
