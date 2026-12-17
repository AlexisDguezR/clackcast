# Clackcast

A tiny input overlay for streamers. It shows your keyboard, mouse, controller,
guitar or drum presses live on stream through an OBS Browser Source.

- **Light:** one small app, about 10 MB of RAM, ~0% CPU while you play.
- **Lag-free:** it only reads a copy of your input (Windows Raw Input, macOS
  listen-only event tap). It never sits between your keyboard and the game.
- **Lives in the tray:** close the settings page and it keeps running. Quit
  from the tray menu.
- **Private:** only reachable from your own computer, and other websites are
  blocked from reading your input.

## Built-in layouts

| Layout | For |
|---|---|
| osu! | Z / X + mouse buttons, keys per second, per-key counts |
| Silksong / platformer | Arrow keys + Z X C A S D F |
| WASD + mouse | Most PC games |
| Controller | Xbox, PlayStation, Switch, generic. Labels follow your controller. |
| Guitar | Clone Hero style: 5 frets, strum, whammy, star power, notes per second |
| Drums | 4 pads, cymbal, kick, hits per second |

## Using it

1. Run `clackcast.exe`. The settings page opens and a pink keycap icon shows up in the tray.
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

Needs Rust and CMake (SDL3 is compiled in).

```sh
cargo run              # debug build, opens the settings page
cargo build --release  # target/release/clackcast(.exe)
```

Every push to GitHub builds `clackcast.exe` automatically (Actions → latest run → Artifacts).

On macOS the app needs **Input Monitoring** permission (System Settings → Privacy & Security).
When run from a terminal, the permission goes to the terminal app.
