//! Input sources. Each one runs on its own thread and pushes events to the hub.
//! None of them can change, block or delay what the game receives: they only
//! get a copy of each press.

use std::sync::Arc;

use crate::hub::Hub;

mod controllers;
#[cfg(target_os = "macos")]
mod keyboard_macos;
#[cfg(windows)]
mod keyboard_windows;
#[cfg(target_os = "linux")]
mod keyboard_linux;

pub fn spawn_all(hub: Arc<Hub>) {
    {
        let hub = hub.clone();
        std::thread::Builder::new()
            .name("controllers".into())
            .spawn(move || controllers::run(hub))
            .expect("controller thread");
    }

    #[cfg(target_os = "macos")]
    std::thread::Builder::new()
        .name("keyboard".into())
        .spawn(move || keyboard_macos::run(hub))
        .expect("keyboard thread");

    #[cfg(windows)]
    std::thread::Builder::new()
        .name("keyboard".into())
        .spawn(move || keyboard_windows::run(hub))
        .expect("keyboard thread");

    #[cfg(target_os = "linux")]
    std::thread::Builder::new()
        .name("keyboard".into())
        .spawn(move || keyboard_linux::run(hub))
        .expect("keyboard thread");

    #[cfg(not(any(windows, target_os = "macos", target_os = "linux")))]
    {
        log::warn!("keyboard capture is not supported on this OS yet");
        hub.set_status("keyboard", serde_json::json!("unsupported"));
    }
}
