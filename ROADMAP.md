# Clackcast roadmap

Clackcast shows what you press, live on stream. It's a small tray app that
reads your keyboard, mouse, controllers, guitars and drums and sends those
presses to overlays in OBS. This page lists what's done, what's next, and
ideas for later.

## Rules every feature has to follow

- **No lag, light on the PC.** It only reads a copy of your input and never
  sits between you and the game. Nothing heavy runs while you play: about
  25 MB and 0% CPU when idle.
- **Works offline, stays private.** Everything runs on your own computer.
  Websites can't read your keys. Anything online, like Twitch, is optional.
- **One OBS link per overlay.** You set it once in OBS and change everything
  else from Clackcast.

---

## ✅ Done (v0.1)

- Tray app with its own window, Windows installer and app icon (Tauri).
- Keyboard and mouse on Windows and Mac. Controllers through SDL (Xbox,
  PlayStation, Switch, generic, guitars, drums).
- Overlays you create and keep, each with a link that never changes. They fit
  any OBS box and update live.
- Click any key to rename it, rebind it by pressing the new one, or hide it.
  You can also change colors, the background and the counters.
- Key trails for rhythm layouts: taps make short bars, holds long ones; length and speed sliders.
- Custom keys: "+ Add key" on any layout (press anything), drag to place, remove.
- Layouts: rhythm games (osu! 2 keys, 5 lanes A S J K L, F1–F5, 8 keys for
  ADOFAI / mania), platformer, WASD + mouse, plus pictures of an Xbox, PS5 and PS4
  controller, two guitars (double-cut and Les Paul style single-cut, with a
  swinging whammy arm) and a drum kit. Simple controller, simple guitar and drums too.
- Controller and guitar pictures redrawn from measured references (2026-12-17).
- Clackcast logo, brand colors, Windows and macOS builds on GitHub.

## 🔜 Now: make it solid on the gaming PC

| | What | Why |
|---|---|---|
| 1 | **Test on Windows**: keyboard, mouse, a controller, the guitar | Nothing has run on the real target PC yet |
| 2 | **Pictures check on stream**: see the Xbox, PS5, PS4 and guitar pictures in OBS with real input | Redrawn from references; still to be seen live |
| 3 | **"Press each button" setup**: guitar version built (2026-12-17), test with the real Les Paul on Windows. Drums next | PS3, Rock Band 4 and Wii adapters report buttons differently |
| 4 | **Start with Windows** option + **auto-updates** (like CutStream) | So it's always there and up to date without reinstalling |
| 5 | **Drums picture polish** (first version added by Antigravity; not yet measured from a reference) | Match the guitar and controller pictures |

## ⏭️ Next: smarter overlays

- **Auto-switch per game.** Clackcast sees which game is in front (say,
  `osu!.exe` or `Clone Hero.exe`) and switches the overlay to its layout by
  itself. The OBS link stays the same.
- **Learn mode.** Play for 30 seconds and Clackcast builds a layout from the
  keys you actually used.
- **Layout editor.** Drag keys around, resize them, and add or remove them in
  the preview. Today you can only edit what a layout already has.
- **Show one controller per overlay.** In couch co-op, player 1's and player 2's
  controllers each get their own overlay.
- **Share layouts.** Export and import an overlay as a file or a short code,
  so other streamers can use yours.
- **3D / sculpted keycap style.** Optional physical keycap look (beveled skirt,
  top dish, and press-down travel) in addition to the default flat keys
  ([design notes](docs/3d-keycaps.md)).

## 💡 Ideas this foundation makes possible

The core of Clackcast is a stream of every press, with exact timing, available
to any page. That opens up more than key overlays.

### For streams
- **Input history** (like fighting-game training mode): a scrolling list of
  your last inputs (↓↘→ + P) with timing. Big for fighting-game and speedrun
  streamers.
- **Stats overlay**: actions per minute, peak keys per second, presses this
  stream, longest streak. "Record KPS today: 14.2" makes good content.
- **End-of-stream recap**: a shareable image of total presses, top keys,
  a heatmap of the keyboard and a KPS graph. Saved after each stream.
- **Mouse movement**: an aim trail or mousepad view for FPS and osu!. Needs
  mouse movement capture, so it has to be watched for CPU use.
- **Racing wheel and pedals**: steering angle plus gas, brake and clutch bars.
  SDL already detects wheels.
- **Arcade stick / hitbox** pictures for fighting games.

### Twitch and OBS
- **One-click "Add to OBS"**: Clackcast tells OBS to create the browser source
  itself through OBS's own remote control (obs-websocket). No copying links.
- **Chat commands**: `!kps` or `!presses` answers in chat with live stats.
- **Channel points → overlay effects**: a viewer redeems "rainbow keys" or
  "confetti on every press" for a minute.

### With CutStream
- **Input log for clips**: Clackcast saves a timestamped log of presses while
  you stream. CutStream reads it and burns the overlay into the vertical clips
  it makes, so viewers see the inputs behind the play. Clackcast already has
  the exact timing, so this mostly needs a file format both apps agree on.

### Practice tools (off stream)
- **Timing trainer**: rhythm and tapping tests (osu! stream speed, tap
  consistency) using the same input stream.
- **Session history**: how your KPS and accuracy change over weeks.

---

## How we decide what's next

1. Does it work on the user's Windows gaming PC? That comes first.
2. Does it keep the PC light and the input lag-free? If not, it doesn't ship.
3. Does it make the stream better to watch? Prefer things viewers can see.
