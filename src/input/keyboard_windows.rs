//! Windows keyboard and mouse capture with Raw Input.
//!
//! Raw Input hands us a copy of each press after the fact. Unlike a keyboard
//! hook (SetWindowsHookEx), it never sits between your keyboard and the game,
//! so it cannot add input lag even if this app is busy.

use std::cell::RefCell;
use std::collections::HashSet;
use std::ffi::c_void;
use std::mem::{size_of, zeroed};
use std::ptr::{null, null_mut};
use std::sync::{Arc, OnceLock};

use serde_json::json;
use windows_sys::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::UI::Input::{
    GetRawInputData, HRAWINPUT, RAWINPUT, RAWINPUTDEVICE, RAWINPUTHEADER, RID_INPUT,
    RIDEV_INPUTSINK, RIM_TYPEKEYBOARD, RIM_TYPEMOUSE, RegisterRawInputDevices,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DefWindowProcW, DispatchMessageW, GetMessageW, HWND_MESSAGE, MSG,
    RegisterClassExW, WM_INPUT, WNDCLASSEXW,
};

use crate::hub::Hub;

static HUB: OnceLock<Arc<Hub>> = OnceLock::new();

thread_local! {
    static PRESSED: RefCell<HashSet<u16>> = RefCell::new(HashSet::new());
}

const RI_KEY_BREAK: u16 = 1;
const RI_KEY_E0: u16 = 2;
const VK_PAUSE: u16 = 0x13;

const MOUSE_BUTTONS: [(u16, &str, bool); 10] = [
    (0x0001, "left", true),
    (0x0002, "left", false),
    (0x0004, "right", true),
    (0x0008, "right", false),
    (0x0010, "middle", true),
    (0x0020, "middle", false),
    (0x0040, "back", true),
    (0x0080, "back", false),
    (0x0100, "forward", true),
    (0x0200, "forward", false),
];
const RI_MOUSE_WHEEL: u16 = 0x0400;

pub fn run(hub: Arc<Hub>) {
    let _ = HUB.set(hub.clone());
    let class: Vec<u16> = "ClackcastRawInput\0".encode_utf16().collect();

    // SAFETY: standard Win32 setup of a hidden message-only window on this
    // thread; every pointer passed lives for the duration of the call.
    unsafe {
        let hinstance = GetModuleHandleW(null());
        let mut wc: WNDCLASSEXW = zeroed();
        wc.cbSize = size_of::<WNDCLASSEXW>() as u32;
        wc.lpfnWndProc = Some(wndproc);
        wc.hInstance = hinstance;
        wc.lpszClassName = class.as_ptr();
        RegisterClassExW(&wc);

        let hwnd = CreateWindowExW(
            0,
            class.as_ptr(),
            class.as_ptr(),
            0,
            0,
            0,
            0,
            0,
            HWND_MESSAGE,
            null_mut(),
            hinstance,
            null(),
        );
        if hwnd.is_null() {
            log::error!("could not create the raw input window");
            hub.set_status("keyboard", json!("error"));
            return;
        }

        // INPUTSINK: keep receiving input while a game has focus.
        let devices = [
            RAWINPUTDEVICE {
                usUsagePage: 0x01,
                usUsage: 0x06, // keyboard
                dwFlags: RIDEV_INPUTSINK,
                hwndTarget: hwnd,
            },
            RAWINPUTDEVICE {
                usUsagePage: 0x01,
                usUsage: 0x02, // mouse
                dwFlags: RIDEV_INPUTSINK,
                hwndTarget: hwnd,
            },
        ];
        if RegisterRawInputDevices(
            devices.as_ptr(),
            devices.len() as u32,
            size_of::<RAWINPUTDEVICE>() as u32,
        ) == 0
        {
            log::error!("could not register for raw input");
            hub.set_status("keyboard", json!("error"));
            return;
        }

        hub.set_status("keyboard", json!("ok"));
        log::info!("keyboard capture running");

        let mut msg: MSG = zeroed();
        while GetMessageW(&mut msg, null_mut(), 0, 0) > 0 {
            DispatchMessageW(&msg);
        }
    }
}

unsafe extern "system" fn wndproc(hwnd: HWND, msg: u32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if msg == WM_INPUT {
        handle_raw_input(lparam as HRAWINPUT);
    }
    // SAFETY: forwarding the message we were given unchanged.
    unsafe { DefWindowProcW(hwnd, msg, wparam, lparam) }
}

fn handle_raw_input(handle: HRAWINPUT) {
    let Some(hub) = HUB.get() else { return };

    // SAFETY: RAWINPUT is large enough for keyboard and mouse data, the only
    // devices we registered; GetRawInputData writes at most `size` bytes.
    let raw: RAWINPUT = unsafe {
        let mut raw: RAWINPUT = zeroed();
        let mut size = size_of::<RAWINPUT>() as u32;
        let read = GetRawInputData(
            handle,
            RID_INPUT,
            &mut raw as *mut RAWINPUT as *mut c_void,
            &mut size,
            size_of::<RAWINPUTHEADER>() as u32,
        );
        if read == u32::MAX {
            return;
        }
        raw
    };

    match raw.header.dwType {
        RIM_TYPEKEYBOARD => {
            // SAFETY: dwType says this union holds keyboard data.
            let kb = unsafe { raw.data.keyboard };
            if kb.VKey == 0xFF {
                return; // fake key sent as part of an escape sequence
            }
            let up = kb.Flags & RI_KEY_BREAK != 0;
            let e0 = kb.Flags & RI_KEY_E0 != 0;
            let code = if kb.VKey == VK_PAUSE {
                Some("Pause")
            } else {
                code_for(kb.MakeCode, e0)
            };
            let Some(code) = code else { return };
            let id = kb.MakeCode | if e0 { 0x100 } else { 0 };
            PRESSED.with(|p| {
                let mut p = p.borrow_mut();
                if up {
                    p.remove(&id);
                    hub.key(code, false);
                } else if p.insert(id) {
                    // Only the first press: Windows repeats while held.
                    hub.key(code, true);
                }
            });
        }
        RIM_TYPEMOUSE => {
            // SAFETY: dwType says this union holds mouse data.
            let (flags, data) = unsafe {
                let b = raw.data.mouse.Anonymous.Anonymous;
                (b.usButtonFlags, b.usButtonData)
            };
            if flags == 0 {
                return; // movement only
            }
            for (bit, btn, down) in MOUSE_BUTTONS {
                if flags & bit != 0 {
                    hub.mouse(btn, down);
                }
            }
            if flags & RI_MOUSE_WHEEL != 0 {
                let delta = data as i16;
                if delta != 0 {
                    let btn = if delta > 0 { "wheelup" } else { "wheeldown" };
                    hub.mouse(btn, true);
                    hub.mouse(btn, false);
                }
            }
        }
        _ => {}
    }
}

/// Scan code (set 1) -> web `KeyboardEvent.code` name. Scan codes are the
/// physical key position, so this works the same on any keyboard language.
fn code_for(make: u16, e0: bool) -> Option<&'static str> {
    if e0 {
        return Some(match make {
            0x1C => "NumpadEnter",
            0x1D => "ControlRight",
            0x35 => "NumpadDivide",
            0x37 => "PrintScreen",
            0x38 => "AltRight",
            0x47 => "Home",
            0x48 => "ArrowUp",
            0x49 => "PageUp",
            0x4B => "ArrowLeft",
            0x4D => "ArrowRight",
            0x4F => "End",
            0x50 => "ArrowDown",
            0x51 => "PageDown",
            0x52 => "Insert",
            0x53 => "Delete",
            0x5B => "MetaLeft",
            0x5C => "MetaRight",
            0x5D => "ContextMenu",
            _ => return None, // includes the fake shifts Windows sends with E0
        });
    }
    Some(match make {
        0x01 => "Escape",
        0x02 => "Digit1",
        0x03 => "Digit2",
        0x04 => "Digit3",
        0x05 => "Digit4",
        0x06 => "Digit5",
        0x07 => "Digit6",
        0x08 => "Digit7",
        0x09 => "Digit8",
        0x0A => "Digit9",
        0x0B => "Digit0",
        0x0C => "Minus",
        0x0D => "Equal",
        0x0E => "Backspace",
        0x0F => "Tab",
        0x10 => "KeyQ",
        0x11 => "KeyW",
        0x12 => "KeyE",
        0x13 => "KeyR",
        0x14 => "KeyT",
        0x15 => "KeyY",
        0x16 => "KeyU",
        0x17 => "KeyI",
        0x18 => "KeyO",
        0x19 => "KeyP",
        0x1A => "BracketLeft",
        0x1B => "BracketRight",
        0x1C => "Enter",
        0x1D => "ControlLeft",
        0x1E => "KeyA",
        0x1F => "KeyS",
        0x20 => "KeyD",
        0x21 => "KeyF",
        0x22 => "KeyG",
        0x23 => "KeyH",
        0x24 => "KeyJ",
        0x25 => "KeyK",
        0x26 => "KeyL",
        0x27 => "Semicolon",
        0x28 => "Quote",
        0x29 => "Backquote",
        0x2A => "ShiftLeft",
        0x2B => "Backslash",
        0x2C => "KeyZ",
        0x2D => "KeyX",
        0x2E => "KeyC",
        0x2F => "KeyV",
        0x30 => "KeyB",
        0x31 => "KeyN",
        0x32 => "KeyM",
        0x33 => "Comma",
        0x34 => "Period",
        0x35 => "Slash",
        0x36 => "ShiftRight",
        0x37 => "NumpadMultiply",
        0x38 => "AltLeft",
        0x39 => "Space",
        0x3A => "CapsLock",
        0x3B => "F1",
        0x3C => "F2",
        0x3D => "F3",
        0x3E => "F4",
        0x3F => "F5",
        0x40 => "F6",
        0x41 => "F7",
        0x42 => "F8",
        0x43 => "F9",
        0x44 => "F10",
        0x45 => "NumLock",
        0x46 => "ScrollLock",
        0x47 => "Numpad7",
        0x48 => "Numpad8",
        0x49 => "Numpad9",
        0x4A => "NumpadSubtract",
        0x4B => "Numpad4",
        0x4C => "Numpad5",
        0x4D => "Numpad6",
        0x4E => "NumpadAdd",
        0x4F => "Numpad1",
        0x50 => "Numpad2",
        0x51 => "Numpad3",
        0x52 => "Numpad0",
        0x53 => "NumpadDecimal",
        0x56 => "IntlBackslash",
        0x57 => "F11",
        0x58 => "F12",
        _ => return None,
    })
}
