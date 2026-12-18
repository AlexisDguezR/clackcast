//! Linux keyboard and mouse capture via `/dev/input/event*` (`evdev`).
//! Works on both X11 and Wayland; the user only needs read access to
//! `/dev/input/event*` (typically by joining the `input` group).

use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use evdev::{Device, InputEventKind, Key, RelativeAxisType};
use serde_json::json;

use crate::hub::Hub;

pub fn run(hub: Arc<Hub>) {
    let active = Arc::new(Mutex::new(HashSet::<PathBuf>::new()));
    let mut reported_perm = false;
    let mut reported_ok = false;

    loop {
        let mut saw_perm_denied = false;
        let mut opened_any = false;

        if let Ok(entries) = fs::read_dir("/dev/input") {
            for entry in entries.flatten() {
                let path = entry.path();
                let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
                if !name.starts_with("event") {
                    continue;
                }
                if active.lock().unwrap().contains(&path) {
                    opened_any = true;
                    continue;
                }
                match Device::open(&path) {
                    Ok(dev) => {
                        let has_keys = dev.supported_keys().is_some_and(|k| {
                            k.contains(Key::KEY_A)
                                || k.contains(Key::KEY_SPACE)
                                || k.contains(Key::BTN_LEFT)
                                || k.contains(Key::BTN_RIGHT)
                        });
                        if !has_keys {
                            continue;
                        }
                        opened_any = true;
                        active.lock().unwrap().insert(path.clone());
                        let hub = hub.clone();
                        let active = active.clone();
                        std::thread::Builder::new()
                            .name(format!("evdev-{name}"))
                            .spawn(move || {
                                read_device(dev, &hub);
                                active.lock().unwrap().remove(&path);
                            })
                            .ok();
                    }
                    Err(e) if e.kind() == std::io::ErrorKind::PermissionDenied => {
                        saw_perm_denied = true;
                    }
                    Err(_) => {}
                }
            }
        }

        if opened_any {
            if !reported_ok || reported_perm {
                reported_ok = true;
                reported_perm = false;
                hub.set_status("keyboard", json!("ok"));
            }
        } else if saw_perm_denied && !reported_perm {
            reported_perm = true;
            reported_ok = false;
            log::warn!("Cannot read /dev/input/event* (add user to the 'input' group)");
            hub.set_status("keyboard", json!("needs-permission"));
        }

        std::thread::sleep(Duration::from_secs(2));
    }
}

fn read_device(mut dev: Device, hub: &Arc<Hub>) {
    let mut pressed_keys: HashMap<u16, &'static str> = HashMap::new();
    let mut pressed_mouse: HashMap<u16, &'static str> = HashMap::new();

    loop {
        let events = match dev.fetch_events() {
            Ok(ev) => ev,
            Err(_) => break,
        };
        for ev in events {
            match ev.kind() {
                InputEventKind::Key(key) => {
                    let down = match ev.value() {
                        1 => true,
                        0 => false,
                        _ => continue, // ignore key repeat (2)
                    };
                    if let Some(btn) = mouse_for(key) {
                        if down {
                            pressed_mouse.insert(key.code(), btn);
                        } else {
                            pressed_mouse.remove(&key.code());
                        }
                        hub.mouse(btn, down);
                    } else if let Some(code) = code_for(key) {
                        if down {
                            pressed_keys.insert(key.code(), code);
                        } else {
                            pressed_keys.remove(&key.code());
                        }
                        hub.key(code, down);
                    }
                }
                InputEventKind::RelAxis(RelativeAxisType::REL_WHEEL) => {
                    let v = ev.value();
                    if v != 0 {
                        let btn = if v > 0 { "wheelup" } else { "wheeldown" };
                        hub.mouse(btn, true);
                        hub.mouse(btn, false);
                    }
                }
                _ => {}
            }
        }
    }

    for (_, code) in pressed_keys {
        hub.key(code, false);
    }
    for (_, btn) in pressed_mouse {
        hub.mouse(btn, false);
    }
}

fn mouse_for(key: Key) -> Option<&'static str> {
    Some(match key {
        Key::BTN_LEFT => "left",
        Key::BTN_RIGHT => "right",
        Key::BTN_MIDDLE => "middle",
        Key::BTN_SIDE => "back",
        Key::BTN_EXTRA => "forward",
        _ => return None,
    })
}

fn code_for(key: Key) -> Option<&'static str> {
    Some(match key {
        Key::KEY_ESC => "Escape",
        Key::KEY_1 => "Digit1",
        Key::KEY_2 => "Digit2",
        Key::KEY_3 => "Digit3",
        Key::KEY_4 => "Digit4",
        Key::KEY_5 => "Digit5",
        Key::KEY_6 => "Digit6",
        Key::KEY_7 => "Digit7",
        Key::KEY_8 => "Digit8",
        Key::KEY_9 => "Digit9",
        Key::KEY_0 => "Digit0",
        Key::KEY_MINUS => "Minus",
        Key::KEY_EQUAL => "Equal",
        Key::KEY_BACKSPACE => "Backspace",
        Key::KEY_TAB => "Tab",
        Key::KEY_Q => "KeyQ",
        Key::KEY_W => "KeyW",
        Key::KEY_E => "KeyE",
        Key::KEY_R => "KeyR",
        Key::KEY_T => "KeyT",
        Key::KEY_Y => "KeyY",
        Key::KEY_U => "KeyU",
        Key::KEY_I => "KeyI",
        Key::KEY_O => "KeyO",
        Key::KEY_P => "KeyP",
        Key::KEY_LEFTBRACE => "BracketLeft",
        Key::KEY_RIGHTBRACE => "BracketRight",
        Key::KEY_ENTER => "Enter",
        Key::KEY_LEFTCTRL => "ControlLeft",
        Key::KEY_A => "KeyA",
        Key::KEY_S => "KeyS",
        Key::KEY_D => "KeyD",
        Key::KEY_F => "KeyF",
        Key::KEY_G => "KeyG",
        Key::KEY_H => "KeyH",
        Key::KEY_J => "KeyJ",
        Key::KEY_K => "KeyK",
        Key::KEY_L => "KeyL",
        Key::KEY_SEMICOLON => "Semicolon",
        Key::KEY_APOSTROPHE => "Quote",
        Key::KEY_GRAVE => "Backquote",
        Key::KEY_LEFTSHIFT => "ShiftLeft",
        Key::KEY_BACKSLASH => "Backslash",
        Key::KEY_Z => "KeyZ",
        Key::KEY_X => "KeyX",
        Key::KEY_C => "KeyC",
        Key::KEY_V => "KeyV",
        Key::KEY_B => "KeyB",
        Key::KEY_N => "KeyN",
        Key::KEY_M => "KeyM",
        Key::KEY_COMMA => "Comma",
        Key::KEY_DOT => "Period",
        Key::KEY_SLASH => "Slash",
        Key::KEY_RIGHTSHIFT => "ShiftRight",
        Key::KEY_KPASTERISK => "NumpadMultiply",
        Key::KEY_LEFTALT => "AltLeft",
        Key::KEY_SPACE => "Space",
        Key::KEY_CAPSLOCK => "CapsLock",
        Key::KEY_F1 => "F1",
        Key::KEY_F2 => "F2",
        Key::KEY_F3 => "F3",
        Key::KEY_F4 => "F4",
        Key::KEY_F5 => "F5",
        Key::KEY_F6 => "F6",
        Key::KEY_F7 => "F7",
        Key::KEY_F8 => "F8",
        Key::KEY_F9 => "F9",
        Key::KEY_F10 => "F10",
        Key::KEY_NUMLOCK => "NumLock",
        Key::KEY_SCROLLLOCK => "ScrollLock",
        Key::KEY_KP7 => "Numpad7",
        Key::KEY_KP8 => "Numpad8",
        Key::KEY_KP9 => "Numpad9",
        Key::KEY_KPMINUS => "NumpadSubtract",
        Key::KEY_KP4 => "Numpad4",
        Key::KEY_KP5 => "Numpad5",
        Key::KEY_KP6 => "Numpad6",
        Key::KEY_KPPLUS => "NumpadAdd",
        Key::KEY_KP1 => "Numpad1",
        Key::KEY_KP2 => "Numpad2",
        Key::KEY_KP3 => "Numpad3",
        Key::KEY_KP0 => "Numpad0",
        Key::KEY_KPDOT => "NumpadDecimal",
        Key::KEY_102ND => "IntlBackslash",
        Key::KEY_F11 => "F11",
        Key::KEY_F12 => "F12",
        Key::KEY_KPENTER => "NumpadEnter",
        Key::KEY_RIGHTCTRL => "ControlRight",
        Key::KEY_KPSLASH => "NumpadDivide",
        Key::KEY_SYSRQ => "PrintScreen",
        Key::KEY_RIGHTALT => "AltRight",
        Key::KEY_HOME => "Home",
        Key::KEY_UP => "ArrowUp",
        Key::KEY_PAGEUP => "PageUp",
        Key::KEY_LEFT => "ArrowLeft",
        Key::KEY_RIGHT => "ArrowRight",
        Key::KEY_END => "End",
        Key::KEY_DOWN => "ArrowDown",
        Key::KEY_PAGEDOWN => "PageDown",
        Key::KEY_INSERT => "Insert",
        Key::KEY_DELETE => "Delete",
        Key::KEY_PAUSE => "Pause",
        Key::KEY_LEFTMETA => "MetaLeft",
        Key::KEY_RIGHTMETA => "MetaRight",
        Key::KEY_COMPOSE => "ContextMenu",
        _ => return None,
    })
}
