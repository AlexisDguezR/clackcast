# Clackcast

A tiny input overlay for streamers. It shows your keyboard, mouse, controller,
guitar or drum presses live on stream through an OBS Browser Source.

- **Light:** one small app, about 10 MB of RAM, ~0% CPU while you play.
- **Lag-free:** it only reads a copy of your input (Windows Raw Input, macOS
  listen-only event tap). It never sits between your keyboard and the game.
- **A real app:** its own window, installer and tray icon. Close the window
  and it keeps running in the tray (the window's memory is freed). Quit from
  the tray menu.
- **Private:** only reachable from your own computer, and other websites are
  blocked from reading your input.

## Built-in layouts

| Layout | For |
|---|---|
| Custom keys | Starts empty: add any keys, mouse or controller buttons with + Add key, drag them into place |
| Rhythm: 2 keys (osu!) | Z / X + mouse buttons, keys per second, per-key counts |
| Rhythm: 5 lanes (A S J K L) | Five colored lane keys, like Fortnite Festival on keyboard |
| Rhythm: F1–F5 (Clone Hero keyboard) | F1–F5 as the five frets |
| Rhythm: 8 keys (ADOFAI / mania) | A S D F · J K L ; |
| Platformer | Arrow keys + Z X C A S D F |
| WASD + mouse | Most PC games |
| Xbox / PS5 / PS4 controller | A picture of the controller; every button, stick and trigger lights up |
| Guitar | A picture of a Guitar Hero style guitar: frets, strum, whammy, star power, notes per second |
| Controller (simple) | Xbox, PlayStation, Switch, generic. Labels follow your controller. |
| Guitar (simple) | Clone Hero style: 5 frets, strum, whammy, star power, notes per second |
| Drums | 4 pads, cymbal, kick, hits per second |

## Using it

1. Install with `Clackcast_x.y.z_x64-setup.exe` (or run `Clackcast_x.y.z_x64-portable.exe` directly with no install) and open Clackcast. Its window opens and a pink keycap icon shows up in the tray (click it to bring the window back).
2. Click **Copy** on a layout.
3. In OBS: **Sources → + → Browser**, paste the link, and set the width and height shown on the card.

Link options: `&scale=1.5` (size), `&accent=ff4fa3` (press color),
`&counts=1` (press counts), `&brand=ps` (force PlayStation labels).

## Custom layouts

Tray menu → **Open custom layouts folder**, then drop a `.json` file in it
(copy one from [`web/layouts`](web/layouts) as a start). A file with the same
name as a built-in layout replaces it.

Each item has a position (`x`, `y`, `w`, `h` in key units), a `label`, and a
`bind` that says what lights it up:

| Bind | Means |
|---|---|
| `key:KeyZ` | Keyboard key ([names](https://developer.mozilla.org/en-US/docs/Web/API/UI_Events/Keyboard_event_code_values)) |
| `mouse:left` | `left`, `right`, `middle`, `back`, `forward`, `wheelup`, `wheeldown` |
| `pad:south` | Controller button: `south` `east` `west` `north` `dpup` `leftshoulder` `start` … |
| `axis:lefttrigger>0.5` | Controller axis past a value |
| `jbtn:3`, `jhat:0:up` | Raw buttons of controllers that aren't recognized (see the settings page's live input) |

## Building

Built with [Tauri 2](https://tauri.app). Needs Rust, CMake (SDL3 is compiled in) and Node (for the Tauri CLI).

```sh
cargo run                                          # debug build, opens the window
npx --yes @tauri-apps/cli@2 build --bundles nsis   # Windows installer
npx --yes @tauri-apps/cli@2 build --bundles app    # macOS app
```

Every push to GitHub builds the Windows installer automatically (Actions → latest run → Artifacts).

On macOS the app needs **Input Monitoring** permission (System Settings → Privacy & Security).
When run from a terminal, the permission goes to the terminal app.
