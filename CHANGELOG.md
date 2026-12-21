# Changelog

## v0.1.9 · 2026-12-20

- **Skin sheet check**: each sheet now carries a small black-and-white code next to the bottom-left green square. If you upload a sheet made for a different arrangement (pieces resized, hidden or moved by an app update), Clackcast tells you to download a new one instead of putting the pictures on the wrong pieces.

## v0.1.8 · 2026-12-20

- **Skin sheet**: Look → **Skin sheet** downloads one PNG with the controller body and every piece in its own box (buttons, sticks, triggers, bumpers, D-pad). Paint it, upload it back, and each piece gets its part; boxes you leave empty keep their look. Works for every controller picture.
- **Made for AI image tools**: the sheet is 3:2, has instructions printed on it, marks where the pieces sit on the body, and has green corner squares so a sheet that came back resized or shifted still lines up. **Copy AI prompt** gives you a ready prompt for Gemini, ChatGPT and others.
- **Xbox D-pad in one piece**: like the real one, it rocks on its center: the pressed side sinks and the opposite side rises. Upload one round **D-pad picture** for the whole D-pad (click any arrow).
- **Xbox bumpers**: LB and RB are now their own curved pieces on top of the body's edge, shaped like the real controller.
- **Xbox Share button**, bigger PlayStation triggers and bumpers, and a reshaped PS5 touchpad.
- **Mouse picture** in the osu! and WASD layouts: left, right, wheel and side buttons.
- **Skin cropper**: rotate the picture (slider, 0° and +90°). Templates save to your Downloads folder with a **Show in Finder / Explorer** button.

## Unreleased

- **Controller skin cutout cropper & button PNGs**: Added an interactive cutout cropper modal (pan, zoom, and silhouette clip) when uploading custom controller skins or button/stick/trigger PNGs, and enabled custom PNG faces on controller buttons, analog sticks, and triggers.
- **Transparent desktop overlay**: Added a frameless, always-on-top desktop overlay window (**Desktop overlay**) with drag-to-move, edge resize, and **Lock / Unlock** click-through mode (controlled from the overlay hover bar, Settings, or the system tray).
- **Remappable whammy & triggers**: Bar/whammy items now have a **Change…** button so you can bind the whammy bar to any analog axis, keyboard key, mouse button, or controller button.

- **Editor & UI polish**: Fixed isometric key dragging and 3D selection bounding boxes, added group sizing/color/shape/trail controls with automatic non-overlapping key spacing, converted settings into single-row collapsible sections, and added a searchable Google Fonts dropdown with a separate custom font override.
- **Linux permissions fix**: Fixed the Linux `keyboard` status indicator (`ok`) and updated the permission banner to show `sudo usermod -aG input $USER` instructions on Linux.

- **In-app auto-updater**: Added automatic startup update checks, **Check for updates** in Settings and the tray menu, one-click download/install/restart via signed GitHub Releases (`latest.json`), and MIT `LICENSE`.
- **English / Spanish localization**: Added full English and Spanish translations for Settings, Input Tester, edit-mode context menus, built-in layout descriptions, and the system tray menu, with an instant `EN / ES` switcher in the header.
- **Windows Portable (`-portable.exe`)**: Renamed the standalone Windows binary to `Clackcast_<version>_x64-portable.exe` and documented both the installer and portable options in the release notes.
- **Linux support (`.AppImage` & `.deb`)**: Added global keyboard, mouse, and scroll wheel capture via `evdev` (works on both X11 and Wayland) and automated Linux builds.
- **macOS release fix**: Fixed linking `libclang_rt.osx.a` in release/DMG builds.

## v0.1.0 · 2026-12-17

First public release of **Clackcast** — a lightweight desktop input overlay for streamers with live OBS Browser Source links.

- **Desktop app & system tray**: Single-instance Tauri app for macOS and Windows with branded DMG / NSIS installers (including automatic Visual C++ Redistributable check on Windows) and one-click OBS WebSocket source setup.
- **Inputs & devices**: Global keyboard, mouse, Xbox/PlayStation/Switch/generic controllers, Clone Hero / Rock Band guitars (with left-handed flip, rocking strum bar, whammy, and guided button setup), and drum kits.
- **Live overlay editor**:
  - Layout picker with live previews, **Record 30s** auto-layout (preserving keyboard row alignment + auto-adding a mouse silhouette), and custom `.json` layout import/export/delete.
  - Snap guides, align & spread toolbar, undo/redo (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`), drag-to-select, multi-select resize bounding box, and right-click context menu with submenus.
  - Per-key and global customization for colors, opacity, key size/shape, custom PNG/WebP controller skins, and key trails (direction, speed, length, color, and pill/bar shapes).
- **Input Tester**: Built-in keyboard & controller tester with Mac/Windows key labels, Latin American layout support, and hold-until-reset highlighting.
