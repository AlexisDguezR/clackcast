// Hide the console window on Windows release builds.
#![cfg_attr(all(windows, not(debug_assertions)), windows_subsystem = "windows")]

mod app;
mod hub;
mod input;
mod mappings;
mod overlays;
mod server;
mod updater;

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
            log::info!("Clackcast is already running on {url}; showing the existing window");
            eprintln!("Clackcast is already running ({url}).");
            if !ask_running_copy_to_show(port) {
                let _ = open::that(&url);
            }
            return;
        }
        Err(e) => {
            log::error!("could not listen on port {port}: {e}");
            return;
        }
    };

    // The app owns the main thread (required on macOS) and runs until Quit.
    app::run(listener, hub::Hub::new(), port, url, quiet);
}

/// Asks the copy of Clackcast already running on `port` to show its window.
fn ask_running_copy_to_show(port: u16) -> bool {
    use std::io::{Read, Write};
    use std::time::Duration;
    let Ok(mut s) = std::net::TcpStream::connect_timeout(
        &(std::net::Ipv4Addr::LOCALHOST, port).into(),
        Duration::from_secs(2),
    ) else {
        return false;
    };
    let _ = s.set_read_timeout(Some(Duration::from_secs(2)));
    let req = format!(
        "POST /api/show HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
    );
    let mut reply = [0u8; 16];
    s.write_all(req.as_bytes()).is_ok()
        && s.read(&mut reply).is_ok_and(|n| reply[..n].starts_with(b"HTTP/1.1 204"))
}
