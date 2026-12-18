//! Controllers through SDL3: Xbox, PlayStation, Switch and generic gamepads,
//! plus guitars and drum kits. SDL knows thousands of controllers and maps
//! them to one standard layout. Devices it can't map are still reported as
//! raw buttons/axes/hats so a layout can be bound to them by hand.

use std::collections::HashMap;
use std::ffi::CStr;
use std::sync::Arc;
use std::time::Duration;

use sdl3_sys::everything::*;
use serde_json::json;

use crate::hub::Hub;

const BUTTONS: [&str; 26] = [
    "south",
    "east",
    "west",
    "north",
    "back",
    "guide",
    "start",
    "leftstick",
    "rightstick",
    "leftshoulder",
    "rightshoulder",
    "dpup",
    "dpdown",
    "dpleft",
    "dpright",
    "misc1",
    "rightpaddle1",
    "leftpaddle1",
    "rightpaddle2",
    "leftpaddle2",
    "touchpad",
    "misc2",
    "misc3",
    "misc4",
    "misc5",
    "misc6",
];
const AXES: [&str; 6] = [
    "leftx",
    "lefty",
    "rightx",
    "righty",
    "lefttrigger",
    "righttrigger",
];

enum Handle {
    Gamepad(*mut SDL_Gamepad),
    Joystick(*mut SDL_Joystick),
}

pub fn run(hub: Arc<Hub>) {
    // SAFETY: SDL is initialized and used only on this thread.
    unsafe {
        // We have no window, so ask SDL to report input even when another
        // app (the game) has focus.
        SDL_SetHint(SDL_HINT_JOYSTICK_ALLOW_BACKGROUND_EVENTS, c"1".as_ptr());
        if !SDL_Init(SDL_INIT_GAMEPAD) {
            let err = CStr::from_ptr(SDL_GetError()).to_string_lossy();
            log::error!("could not start controller support: {err}");
            hub.set_status("controllers", json!("error"));
            return;
        }
    }
    hub.set_status("controllers", json!("ok"));
    log::info!("controller capture running");

    let mut open: HashMap<u32, Handle> = HashMap::new();
    let mut last_axis: HashMap<(u32, u8), i32> = HashMap::new();
    // SAFETY: SDL_Event is a plain C union; all-zero is a valid value.
    let mut ev: SDL_Event = unsafe { std::mem::zeroed() };

    loop {
        // SAFETY: SDL_PollEvent writes a complete event into `ev`; we then
        // only read the union field that matches the event type.
        unsafe {
            while SDL_PollEvent(&mut ev) {
                let t = SDL_EventType(ev.r#type);
                if t == SDL_EVENT_JOYSTICK_ADDED {
                    let id = ev.jdevice.which;
                    if !open.contains_key(&id.0) {
                        if let Some(handle) = open_device(&hub, id) {
                            open.insert(id.0, handle);
                        }
                    }
                } else if t == SDL_EVENT_JOYSTICK_REMOVED {
                    let id = ev.jdevice.which.0;
                    if let Some(handle) = open.remove(&id) {
                        match handle {
                            Handle::Gamepad(g) => SDL_CloseGamepad(g),
                            Handle::Joystick(j) => SDL_CloseJoystick(j),
                        }
                        last_axis.retain(|(dev, _), _| *dev != id);
                        hub.device_disconnected(id);
                    }
                } else if t == SDL_EVENT_GAMEPAD_BUTTON_DOWN || t == SDL_EVENT_GAMEPAD_BUTTON_UP {
                    let b = ev.gbutton;
                    if let Some(name) = BUTTONS.get(b.button as usize) {
                        hub.send(json!({"t": "pad", "id": b.which.0, "btn": name, "down": b.down}));
                    }
                } else if t == SDL_EVENT_GAMEPAD_AXIS_MOTION {
                    let a = ev.gaxis;
                    if let Some(name) = AXES.get(a.axis as usize) {
                        let is_trigger = a.axis >= 4;
                        if let Some(v) = axis_value(&mut last_axis, a.which.0, a.axis, a.value, is_trigger) {
                            hub.send(json!({"t": "axis", "id": a.which.0, "axis": name, "v": v}));
                        }
                    }
                } else if t == SDL_EVENT_JOYSTICK_BUTTON_DOWN || t == SDL_EVENT_JOYSTICK_BUTTON_UP {
                    let b = ev.jbutton;
                    if matches!(open.get(&b.which.0), Some(Handle::Joystick(_))) {
                        hub.send(json!({"t": "jbtn", "id": b.which.0, "btn": b.button, "down": b.down}));
                    }
                } else if t == SDL_EVENT_JOYSTICK_AXIS_MOTION {
                    let a = ev.jaxis;
                    if matches!(open.get(&a.which.0), Some(Handle::Joystick(_))) {
                        // Raw axes start at 100 in the dedupe map so they never
                        // collide with gamepad axes of the same device.
                        let key = a.axis.saturating_add(100);
                        if let Some(v) = axis_value(&mut last_axis, a.which.0, key, a.value, false) {
                            hub.send(json!({"t": "jaxis", "id": a.which.0, "axis": a.axis, "v": v}));
                        }
                    }
                } else if t == SDL_EVENT_JOYSTICK_HAT_MOTION {
                    let h = ev.jhat;
                    if matches!(open.get(&h.which.0), Some(Handle::Joystick(_))) {
                        hub.send(json!({"t": "jhat", "id": h.which.0, "hat": h.hat, "v": h.value}));
                    }
                }
            }
        }

        // Rhythm games need precise timing, so poll every millisecond while a
        // controller is plugged in. With none plugged in, check for new ones
        // only a few times per second.
        let wait = if open.is_empty() { 250 } else { 1 };
        std::thread::sleep(Duration::from_millis(wait));
    }
}

/// Opens a newly plugged-in device and tells the pages about it.
unsafe fn open_device(hub: &Hub, id: SDL_JoystickID) -> Option<Handle> {
    // SAFETY: `id` comes from a JOYSTICK_ADDED event; SDL returns null on failure.
    unsafe {
        let name_ptr = SDL_GetJoystickNameForID(id);
        let name = if name_ptr.is_null() {
            "Unknown controller".to_string()
        } else {
            CStr::from_ptr(name_ptr).to_string_lossy().into_owned()
        };

        let kind = match SDL_GetJoystickTypeForID(id) {
            SDL_JOYSTICK_TYPE_GUITAR => "guitar",
            SDL_JOYSTICK_TYPE_DRUM_KIT => "drums",
            SDL_JOYSTICK_TYPE_WHEEL => "wheel",
            SDL_JOYSTICK_TYPE_ARCADE_STICK | SDL_JOYSTICK_TYPE_ARCADE_PAD => "arcade",
            SDL_JOYSTICK_TYPE_FLIGHT_STICK | SDL_JOYSTICK_TYPE_THROTTLE => "flight",
            SDL_JOYSTICK_TYPE_DANCE_PAD => "dance",
            _ => {
                let low = name.to_ascii_lowercase();
                if [
                    "guitar", "crkd", "riffmaster", "les paul", "stratocaster",
                    "x-plorer", "xplorer", "santroller", "raphnet",
                ]
                .iter()
                .any(|k| low.contains(k))
                {
                    "guitar"
                } else if low.contains("drum") {
                    "drums"
                } else {
                    "gamepad"
                }
            }
        };

        let mapped = SDL_IsGamepad(id);
        let brand = if mapped {
            match SDL_GetGamepadTypeForID(id) {
                SDL_GAMEPAD_TYPE_XBOX360 | SDL_GAMEPAD_TYPE_XBOXONE => "xbox",
                SDL_GAMEPAD_TYPE_PS3 | SDL_GAMEPAD_TYPE_PS4 | SDL_GAMEPAD_TYPE_PS5 => "ps",
                SDL_GAMEPAD_TYPE_NINTENDO_SWITCH_PRO
                | SDL_GAMEPAD_TYPE_NINTENDO_SWITCH_JOYCON_LEFT
                | SDL_GAMEPAD_TYPE_NINTENDO_SWITCH_JOYCON_RIGHT
                | SDL_GAMEPAD_TYPE_NINTENDO_SWITCH_JOYCON_PAIR
                | SDL_GAMEPAD_TYPE_GAMECUBE => "switch",
                _ => "generic",
            }
        } else {
            "generic"
        };
        let model = if mapped {
            match SDL_GetGamepadTypeForID(id) {
                SDL_GAMEPAD_TYPE_PS3 => "ps3",
                SDL_GAMEPAD_TYPE_PS4 => "ps4",
                SDL_GAMEPAD_TYPE_PS5 => "ps5",
                SDL_GAMEPAD_TYPE_XBOX360 => "xbox360",
                SDL_GAMEPAD_TYPE_XBOXONE => "xboxone",
                _ => "",
            }
        } else {
            ""
        };

        let handle = if mapped {
            let g = SDL_OpenGamepad(id);
            if g.is_null() {
                log::warn!("could not open gamepad {name}");
                return None;
            }
            Handle::Gamepad(g)
        } else {
            let j = SDL_OpenJoystick(id);
            if j.is_null() {
                log::warn!("could not open joystick {name}");
                return None;
            }
            Handle::Joystick(j)
        };

        log::info!("connected: {name} ({kind}, {brand}, mapped: {mapped})");
        hub.device_connected(
            id.0,
            json!({
                "name": name,
                "kind": kind,
                "brand": brand,
                "model": model,
                "mapped": mapped,
                "vendor": SDL_GetJoystickVendorForID(id),
                "product": SDL_GetJoystickProductForID(id),
            }),
        );
        Some(handle)
    }
}

/// Converts an SDL axis value to -1..1 (triggers 0..1), rounded to 1/100, and
/// returns None when it didn't change enough to be worth sending. This keeps
/// stick jitter from flooding the overlay.
fn axis_value(
    last: &mut HashMap<(u32, u8), i32>,
    id: u32,
    axis: u8,
    raw: i16,
    is_trigger: bool,
) -> Option<f32> {
    let mut v = (raw as f32 / 32767.0).clamp(-1.0, 1.0);
    if is_trigger {
        v = v.max(0.0);
    }
    if v.abs() < 0.04 {
        v = 0.0; // small deadzone around center
    }
    let q = (v * 100.0).round() as i32;
    if last.insert((id, axis), q) == Some(q) {
        return None;
    }
    Some(q as f32 / 100.0)
}
