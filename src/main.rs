// Hide the console window on Windows release builds: Clackcast lives in the tray.
#![cfg_attr(all(windows, not(debug_assertions)), windows_subsystem = "windows")]

mod hub;
mod input;
mod server;
mod tray;

use std::net::TcpListener;

pub const DEFAULT_PORT: u16 = 47311;

fn main() {
    env_logger::Builder::from_env(env_logger::Env::default().default_filter_or("info")).init();

    let port = std::env::var("CLACKCAST_PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(DEFAULT_PORT);
    let url = format!("http://127.0.0.1:{port}/");
    let quiet = std::env::args().any(|a| a == "--quiet" || a == "--background");

    // Only listen on localhost: keystrokes never leave this computer.
    // If the port is taken, Clackcast is most likely already running in the
    // tray, so just open its settings page instead of starting a second copy.
    let listener = match TcpListener::bind(("127.0.0.1", port)) {
        Ok(l) => l,
        Err(e) if e.kind() == std::io::ErrorKind::AddrInUse => {
            log::info!("Clackcast is already running, opening settings");
            let _ = open::that(&url);
            return;
        }
        Err(e) => {
            log::error!("could not listen on port {port}: {e}");
            return;
        }
    };

    let hub = hub::Hub::new();

    {
        let hub = hub.clone();
        std::thread::Builder::new()
            .name("server".into())
            .spawn(move || {
                let rt = tokio::runtime::Builder::new_current_thread()
                    .enable_all()
                    .build()
                    .expect("tokio runtime");
                rt.block_on(server::serve(listener, hub, port));
            })
            .expect("server thread");
    }

    input::spawn_all(hub);
    log::info!("Clackcast running at {url}");

    if !quiet {
        let _ = open::that(&url);
    }

    // The tray owns the main thread (required on macOS) and runs until Quit.
    tray::run(url);
}
