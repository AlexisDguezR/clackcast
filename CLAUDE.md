# Clackcast

Lightweight input overlay for streamers. A tray app reads keyboard, mouse,
controller, guitar and drum input. It streams that input over a localhost
WebSocket to HTML overlays, which the user adds to OBS as a Browser Source.

## Who it's for / how the user works

- The user develops on a **Mac** (this repo). The real target is their **Windows gaming PC**, where they only test and never program.
- The Windows `.exe` is built by GitHub Actions (`.github/workflows/build.yml`). The user downloads it from the Actions artifacts or a release.
- Guitar/drum hardware can only be tested by the user on Windows. Ask them what models they own when mapping work comes up.
- Hard requirement: **light on resources and no input lag while gaming.** Measured: ~11 MB RAM, 0% CPU idle (debug build).
- Friendly, casual tone. Explain in plain words and avoid jargon.

## Architecture

```
src/main.rs            entry: binds 127.0.0.1:47311 (CLACKCAST_PORT), starts server thread + inputs, then tray on main thread.
                       Port already in use = already running, so it opens the settings page and exits. `--quiet` skips opening the browser.
src/hub.rs             Hub: tokio broadcast of pre-serialized JSON events + current devices/status (sent as "hello" on connect).
src/server.rs          axum: / (settings), /overlay, /ws, /api/info, /api/layouts, /api/layouts/{id}, static files embedded from web/ (rust-embed).
                       `local_only` middleware: Host must be 127.0.0.1/localhost:port and Origin absent or same; blocks websites/DNS rebinding.
src/tray.rs            tao event loop + tray-icon menu (Open settings, Open custom layouts folder, Quit). Icon drawn in code.
                       macOS: Accessory policy (no Dock icon), templated icon. Windows: double-click opens settings.
src/input/controllers.rs  SDL3 via raw sdl3-sys FFI (statically built from source, needs CMake). Own thread, polls 1 ms with devices, 250 ms without.
                       Mapped gamepads emit pad/axis; unmapped devices emit jbtn/jaxis/jhat. Detects kind (guitar/drums/...) and brand (xbox/ps/switch).
src/input/keyboard_macos.rs    CGEventTap, listen-only. Needs Input Monitoring permission (asks, then waits for it).
src/input/keyboard_windows.rs  Raw Input (RIDEV_INPUTSINK) on a message-only window. Deliberately NOT SetWindowsHookEx (hooks can add lag).
web/                   overlay.html/js/css (what OBS shows), index.html + settings.js/css (settings page), layouts/*.json (built-in layouts).
```

User custom layouts: `dirs::config_dir()/Clackcast/layouts/*.json`. Same id overrides a built-in.

### Event protocol (WebSocket, JSON, field `t`)
`key{code,down}` (web KeyboardEvent.code names) · `mouse{btn,down}` (left/right/middle/back/forward/wheelup/wheeldown, wheel = down+up pulse)
· `pad{id,btn,down}` (SDL names: south/east/west/north/back/guide/start/leftstick/rightstick/leftshoulder/rightshoulder/dpup/...)
· `axis{id,axis,v}` (leftx/lefty/rightx/righty/lefttrigger/righttrigger, quantized to 0.01, deadzone 0.04)
· `jbtn/jaxis/jhat` for raw devices · `device{id,connected,name,kind,brand,model,mapped,vendor,product}` · `status{name,value}` · `hello{devices,status,version}`.
Key repeat is filtered in the backends (only the first down is sent).

### Layout JSON
`{name, description, order, unit(px), gap, counts, theme{css vars}, items:[...]}`. Item: `type` button(default)/bar/stick/kps/total,
`x,y,w,h` in units, `label` (string or per-brand object `{xbox,ps,switch,default}`), `color` (same), `shape:"round"`, `small`,
`bind` string or list: `key:KeyZ`, `mouse:left`, `pad:south`, `axis:righty>0.7`, `jbtn:3`, `jhat:0:up`, `jaxis:2>0.5`.
bar: `axis`, `range`. stick: `axes:[x,y]`. `stat:false` excludes from KPS/total. Overlay URL params: `layout, scale, accent, counts, brand, nobadge`.
The settings page computes the OBS size with the same formula as the overlay (PAD 8 px). Keep them in sync.

## Commands

```sh
cargo run                      # debug; opens settings page at http://127.0.0.1:47311/
cargo run -- --quiet           # no browser
cargo build --release          # LTO + strip
```

Check the Windows code from the Mac (SDL can't cross-compile): copy the project to the scratchpad and delete the `sdl3-sys` line in
Cargo.toml. Stub `src/input/controllers.rs` with `pub fn run(_h: std::sync::Arc<crate::hub::Hub>) {}`, then run
`cargo check --target x86_64-pc-windows-msvc` (target is installed).

## Gotchas learned

- The running app on macOS ignores SIGTERM (tao/NSApp). Stop a background run with TaskStop, or use the tray menu → Quit.
- Headless Chromium `--screenshot` never exits on these pages because the WebSocket stays open. Take the shot, then kill it gently.
  Use Playwright's Chromium (`~/Library/Caches/ms-playwright/chromium-1140`) with a scratchpad `--user-data-dir`. Never use the installed Chrome.
- Preview iframes need `color-scheme: normal`, or Chrome paints them white inside the dark settings page.
- `with_icon_templated` exists only on macOS, so gate it with `#[cfg]`.
- When run from a terminal, macOS gives the Input Monitoring permission to the terminal app (VS Code).
- Fonts: system stack only (no Inter or other web fonts). The app works offline.
- Windows release depends on the VC++ runtime (normal on gaming PCs). `crt-static` was skipped because SDL's CMake build uses /MD.

## Status (2026-12-17)

Done: project scaffold, tray, server, macOS + Windows keyboard/mouse, SDL3 controllers, 6 layouts, settings page, CI workflow, README.
Verified on Mac: builds, endpoints, security guard, WebSocket hello, settings page renders. Verified on Mac 2026-12-17: real key + mouse presses reach the settings page and overlays (osu! counts work).
Not yet verified: any controller, anything on Windows.
Git: repo initialized on `main`, **nothing committed and no remote yet**. Ask before committing, pushing or creating the GitHub repo
(user's GitHub: AlexisDguezR, `gh` is logged in). Plan is a private repo.

## Roadmap (agreed with user)

1. ✅ Core app + overlays
2. "Press each button" setup for guitars/drums/unknown controllers (PS3, RB4, Wii adapters map differently); saves a mapping.
3. Auto-switch layout per game (watch the foreground process, e.g. `osu!.exe`) + "learn mode" (play 30 s, build layout from keys used).
4. Visual layout editor, skins, Windows app icon/version info, start-with-Windows option, optional transparent always-on-top window.
