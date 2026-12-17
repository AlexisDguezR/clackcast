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

    #[cfg(not(any(windows, target_os = "macos")))]
    {
        log::warn!("keyboard capture is not supported on this OS yet");
        hub.set_status("keyboard", serde_json::json!("unsupported"));
    }
}
