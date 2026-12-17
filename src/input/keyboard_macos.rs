//! macOS keyboard and mouse capture with a listen-only event tap.
//! Needs the "Input Monitoring" permission (System Settings > Privacy & Security).

use std::collections::HashSet;
use std::ffi::c_void;
use std::sync::atomic::{AtomicPtr, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use core_foundation::base::TCFType;
use core_foundation::runloop::{CFRunLoop, kCFRunLoopCommonModes};
use core_graphics::event::{
    CGEventFlags, CGEventTap, CGEventTapLocation, CGEventTapOptions, CGEventTapPlacement,
    CGEventType, CallbackResult, EventField,
};
use serde_json::json;

use crate::hub::Hub;

unsafe extern "C" {
    fn CGPreflightListenEventAccess() -> bool;
    fn CGRequestListenEventAccess() -> bool;
    fn CGEventTapEnable(tap: *mut c_void, enable: bool);
}

/// The tap's mach port, so the callback can switch the tap back on if macOS
/// disables it.
static TAP_PORT: AtomicPtr<c_void> = AtomicPtr::new(std::ptr::null_mut());

struct State {
    pressed: HashSet<i64>,
    last_wheel: Option<(bool, Instant)>,
}

pub fn run(hub: Arc<Hub>) {
    // SAFETY: plain CoreGraphics calls with no arguments.
    unsafe {
        if !CGPreflightListenEventAccess() {
            log::warn!("Input Monitoring permission missing; asking macOS for it");
            hub.set_status("keyboard", json!("needs-permission"));
            CGRequestListenEventAccess();
            while !CGPreflightListenEventAccess() {
                std::thread::sleep(Duration::from_secs(2));
            }
        }
    }

    let state = Mutex::new(State {
        pressed: HashSet::new(),
        last_wheel: None,
    });
    let cb_hub = hub.clone();

    let tap = CGEventTap::new(
        CGEventTapLocation::Session,
        CGEventTapPlacement::TailAppendEventTap,
        CGEventTapOptions::ListenOnly,
        vec![
            CGEventType::KeyDown,
            CGEventType::KeyUp,
            CGEventType::FlagsChanged,
            CGEventType::LeftMouseDown,
            CGEventType::LeftMouseUp,
            CGEventType::RightMouseDown,
            CGEventType::RightMouseUp,
            CGEventType::OtherMouseDown,
            CGEventType::OtherMouseUp,
            CGEventType::ScrollWheel,
        ],
        move |_proxy, etype, event| {
            let hub = &cb_hub;
            let mut st = state.lock().unwrap();
            match etype {
                CGEventType::KeyDown | CGEventType::KeyUp => {
                    let kc = event.get_integer_value_field(EventField::KEYBOARD_EVENT_KEYCODE);
                    if let Some(code) = code_for(kc) {
                        if matches!(etype, CGEventType::KeyDown) {
                            // Ignore key repeat while held.
                            if st.pressed.insert(kc) {
                                hub.key(code, true);
                            }
                        } else {
                            st.pressed.remove(&kc);
                            hub.key(code, false);
                        }
                    }
                }
                CGEventType::FlagsChanged => {
                    let kc = event.get_integer_value_field(EventField::KEYBOARD_EVENT_KEYCODE);
                    if let Some(code) = code_for(kc) {
                        if kc == 0x39 {
                            // Caps Lock reports a toggle, not press/release.
                            hub.key(code, true);
                            hub.key(code, false);
                        } else {
                            let flag_on = modifier_flag(kc)
                                .is_some_and(|f| event.get_flags().contains(f));
                            let down = flag_on && !st.pressed.contains(&kc);
                            if down {
                                st.pressed.insert(kc);
                            } else {
                                st.pressed.remove(&kc);
                            }
                            hub.key(code, down);
                        }
                    }
                }
                CGEventType::LeftMouseDown => hub.mouse("left", true),
                CGEventType::LeftMouseUp => hub.mouse("left", false),
                CGEventType::RightMouseDown => hub.mouse("right", true),
                CGEventType::RightMouseUp => hub.mouse("right", false),
                CGEventType::OtherMouseDown | CGEventType::OtherMouseUp => {
                    let down = matches!(etype, CGEventType::OtherMouseDown);
                    let n = event.get_integer_value_field(EventField::MOUSE_EVENT_BUTTON_NUMBER);
                    let btn = match n {
                        2 => "middle",
                        3 => "back",
                        4 => "forward",
                        _ => return CallbackResult::Keep,
                    };
                    hub.mouse(btn, down);
                }
                CGEventType::ScrollWheel => {
                    let dy = event
                        .get_integer_value_field(EventField::SCROLL_WHEEL_EVENT_DELTA_AXIS_1);
                    if dy != 0 {
                        let up = dy > 0;
                        // Trackpads send dozens of scroll events per second;
                        // one flash every 50 ms per direction is plenty.
                        let now = Instant::now();
                        let recent = st.last_wheel.is_some_and(|(dir, t)| {
                            dir == up && now.duration_since(t) < Duration::from_millis(50)
                        });
                        if !recent {
                            st.last_wheel = Some((up, now));
                            let btn = if up { "wheelup" } else { "wheeldown" };
                            hub.mouse(btn, true);
                            hub.mouse(btn, false);
                        }
                    }
                }
                CGEventType::TapDisabledByTimeout | CGEventType::TapDisabledByUserInput => {
                    let port = TAP_PORT.load(Ordering::Relaxed);
                    if !port.is_null() {
                        // SAFETY: the port belongs to the tap, which lives as
                        // long as the run loop below.
                        unsafe { CGEventTapEnable(port, true) };
                    }
                }
                _ => {}
            }
            CallbackResult::Keep
        },
    );

    let tap = match tap {
        Ok(t) => t,
        Err(()) => {
            log::error!("could not create the keyboard event tap");
            hub.set_status("keyboard", json!("error"));
            return;
        }
    };

    let source = tap
        .mach_port()
        .create_runloop_source(0)
        .expect("run loop source");
    // SAFETY: kCFRunLoopCommonModes is a constant provided by CoreFoundation.
    CFRunLoop::get_current().add_source(&source, unsafe { kCFRunLoopCommonModes });
    TAP_PORT.store(
        tap.mach_port().as_concrete_TypeRef() as *mut c_void,
        Ordering::Relaxed,
    );
    tap.enable();
    hub.set_status("keyboard", json!("ok"));
    log::info!("keyboard capture running");
    CFRunLoop::run_current();
}

fn modifier_flag(kc: i64) -> Option<CGEventFlags> {
    Some(match kc {
        0x38 | 0x3C => CGEventFlags::CGEventFlagShift,
        0x3B | 0x3E => CGEventFlags::CGEventFlagControl,
        0x3A | 0x3D => CGEventFlags::CGEventFlagAlternate,
        0x37 | 0x36 => CGEventFlags::CGEventFlagCommand,
        0x3F => CGEventFlags::CGEventFlagSecondaryFn,
        _ => return None,
    })
}

/// macOS virtual key code -> web `KeyboardEvent.code` name (layout independent).
fn code_for(kc: i64) -> Option<&'static str> {
    Some(match kc {
        0x00 => "KeyA",
        0x01 => "KeyS",
        0x02 => "KeyD",
        0x03 => "KeyF",
        0x04 => "KeyH",
        0x05 => "KeyG",
        0x06 => "KeyZ",
        0x07 => "KeyX",
        0x08 => "KeyC",
        0x09 => "KeyV",
        0x0A => "IntlBackslash",
        0x0B => "KeyB",
        0x0C => "KeyQ",
        0x0D => "KeyW",
        0x0E => "KeyE",
        0x0F => "KeyR",
        0x10 => "KeyY",
        0x11 => "KeyT",
        0x12 => "Digit1",
        0x13 => "Digit2",
        0x14 => "Digit3",
        0x15 => "Digit4",
        0x16 => "Digit6",
        0x17 => "Digit5",
        0x18 => "Equal",
        0x19 => "Digit9",
        0x1A => "Digit7",
        0x1B => "Minus",
        0x1C => "Digit8",
        0x1D => "Digit0",
        0x1E => "BracketRight",
        0x1F => "KeyO",
        0x20 => "KeyU",
        0x21 => "BracketLeft",
        0x22 => "KeyI",
        0x23 => "KeyP",
        0x24 => "Enter",
        0x25 => "KeyL",
        0x26 => "KeyJ",
        0x27 => "Quote",
        0x28 => "KeyK",
        0x29 => "Semicolon",
        0x2A => "Backslash",
        0x2B => "Comma",
        0x2C => "Slash",
        0x2D => "KeyN",
        0x2E => "KeyM",
        0x2F => "Period",
        0x30 => "Tab",
        0x31 => "Space",
        0x32 => "Backquote",
        0x33 => "Backspace",
        0x35 => "Escape",
        0x36 => "MetaRight",
        0x37 => "MetaLeft",
        0x38 => "ShiftLeft",
        0x39 => "CapsLock",
        0x3A => "AltLeft",
        0x3B => "ControlLeft",
        0x3C => "ShiftRight",
        0x3D => "AltRight",
        0x3E => "ControlRight",
        0x3F => "Fn",
        0x40 => "F17",
        0x41 => "NumpadDecimal",
        0x43 => "NumpadMultiply",
        0x45 => "NumpadAdd",
        0x47 => "NumLock",
        0x4B => "NumpadDivide",
        0x4C => "NumpadEnter",
        0x4E => "NumpadSubtract",
        0x4F => "F18",
        0x50 => "F19",
        0x51 => "NumpadEqual",
        0x52 => "Numpad0",
        0x53 => "Numpad1",
        0x54 => "Numpad2",
        0x55 => "Numpad3",
        0x56 => "Numpad4",
        0x57 => "Numpad5",
        0x58 => "Numpad6",
        0x59 => "Numpad7",
        0x5A => "F20",
        0x5B => "Numpad8",
        0x5C => "Numpad9",
        0x60 => "F5",
        0x61 => "F6",
        0x62 => "F7",
        0x63 => "F3",
        0x64 => "F8",
        0x65 => "F9",
        0x67 => "F11",
        0x69 => "F13",
        0x6A => "F16",
        0x6B => "F14",
        0x6D => "F10",
        0x6F => "F12",
        0x71 => "F15",
        0x72 => "Insert",
        0x73 => "Home",
        0x74 => "PageUp",
        0x75 => "Delete",
        0x76 => "F4",
        0x77 => "End",
        0x78 => "F2",
        0x79 => "PageDown",
        0x7A => "F1",
        0x7B => "ArrowLeft",
        0x7C => "ArrowRight",
        0x7D => "ArrowDown",
        0x7E => "ArrowUp",
        _ => return None,
    })
}
