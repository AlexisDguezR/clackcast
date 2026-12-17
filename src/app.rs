//! The app itself: a Tauri window for the settings page plus the tray icon.
//! The window is created when opened and destroyed when closed, so nothing
//! of the web view stays in memory while you play. Clackcast keeps running in
//! the tray until you pick Quit.

use std::sync::Arc;

use tauri::image::Image;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, RunEvent, WebviewUrl, WebviewWindowBuilder};

use crate::hub::Hub;
use crate::server::{self, user_layouts_dir};

const WINDOW: &str = "settings";

pub fn run(listener: std::net::TcpListener, hub: Arc<Hub>, port: u16, url: String, quiet: bool) {
    let app = tauri::Builder::default()
        .setup(move |app| {
            // No Dock icon on macOS while only the tray is showing.
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);

            let handle = app.handle().clone();
            let show: Arc<dyn Fn() + Send + Sync> = {
                let (handle, url) = (handle.clone(), url.clone());
                Arc::new(move || show_settings(&handle, &url))
            };

            {
                let (hub, show) = (hub.clone(), show.clone());
                std::thread::Builder::new()
                    .name("server".into())
                    .spawn(move || {
                        let rt = tokio::runtime::Builder::new_current_thread()
                            .enable_all()
                            .build()
                            .expect("tokio runtime");
                        rt.block_on(server::serve(listener, hub, port, show));
                    })
                    .expect("server thread");
            }
            crate::input::spawn_all(hub.clone());
            log::info!("Clackcast running at {url}");

            build_tray(&handle, show.clone())?;
            if !quiet {
                show();
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("could not start Clackcast");

    app.run(|_app, event| match event {
        // Closing the settings window must not quit: Clackcast lives in the tray.
        // Quit from the tray menu passes an exit code, so it goes through.
        RunEvent::ExitRequested { code: None, api, .. } => api.prevent_exit(),
        #[cfg(target_os = "macos")]
        RunEvent::WindowEvent {
            event: tauri::WindowEvent::Destroyed,
            ..
        } => {
            let _ = _app.set_activation_policy(tauri::ActivationPolicy::Accessory);
        }
        _ => {}
    });
}

/// Opens the settings window, or brings it to the front if it is already open.
/// Safe to call from any thread.
fn show_settings(app: &AppHandle, url: &str) {
    let (app, url) = (app.clone(), url.to_string());
    // Window creation waits on the main thread, so never do it from there.
    std::thread::spawn(move || {
        if let Some(w) = app.get_webview_window(WINDOW) {
            let _ = w.unminimize();
            let _ = w.show();
            let _ = w.set_focus();
            return;
        }
        // While the window is open Clackcast shows in the Dock and app switcher.
        #[cfg(target_os = "macos")]
        let _ = app.set_activation_policy(tauri::ActivationPolicy::Regular);

        let Ok(parsed) = url.parse() else { return };
        let built = WebviewWindowBuilder::new(&app, WINDOW, WebviewUrl::External(parsed))
            .title("Clackcast")
            .inner_size(1180.0, 820.0)
            .min_inner_size(720.0, 520.0)
            .background_color(tauri::window::Color(15, 13, 21, 255))
            .focused(true)
            .build();
        match built {
            Ok(w) => {
                let _ = w.set_focus();
            }
            Err(e) => log::error!("could not open the settings window: {e}"),
        }
    });
}

fn build_tray(app: &AppHandle, show: Arc<dyn Fn() + Send + Sync>) -> tauri::Result<()> {
    let title = MenuItem::with_id(
        app,
        "title",
        format!("Clackcast {}", env!("CARGO_PKG_VERSION")),
        false,
        None::<&str>,
    )?;
    let open_settings = MenuItem::with_id(app, "settings", "Open Clackcast", true, None::<&str>)?;
    let open_layouts =
        MenuItem::with_id(app, "layouts", "Open custom layouts folder", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit Clackcast", true, None::<&str>)?;
    let menu = Menu::with_items(
        app,
        &[
            &title,
            &PredefinedMenuItem::separator(app)?,
            &open_settings,
            &open_layouts,
            &PredefinedMenuItem::separator(app)?,
            &quit,
        ],
    )?;

    let on_menu = show.clone();
    // Template on macOS so it follows the menu bar color; pink on Windows.
    TrayIconBuilder::with_id("main")
        .icon_templated(tray_icon())
        .tooltip("Clackcast: input overlay")
        .menu(&menu)
        // Windows: left click opens the window, right click shows the menu.
        // macOS: a click shows the menu, as menu bar items do.
        .show_menu_on_left_click(cfg!(target_os = "macos"))
        .on_menu_event(move |app, e| match e.id.as_ref() {
            "settings" => on_menu(),
            "layouts" => {
                if let Some(dir) = user_layouts_dir() {
                    let _ = std::fs::create_dir_all(&dir);
                    let _ = open::that(dir);
                }
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(move |_tray, e| {
            if cfg!(not(target_os = "macos"))
                && let TrayIconEvent::Click {
                    button: MouseButton::Left,
                    button_state: MouseButtonState::Up,
                    ..
                } = e
            {
                show();
            }
        })
        .build(app)?;
    Ok(())
}

/// Draws the tray icon in code: a keycap with a dot, like a key being pressed.
/// On macOS it is a template image (black + alpha) so it follows the menu bar
/// color; on Windows it is pink so it stands out in the taskbar.
fn tray_icon() -> Image<'static> {
    const S: usize = 64;
    let mac = cfg!(target_os = "macos");
    let (cap, dot) = if mac {
        ([0u8, 0, 0], [0u8, 0, 0])
    } else {
        ([255u8, 79, 163], [255u8, 255, 255])
    };

    // Signed distance to a rounded rectangle centered at (cx, cy).
    let rrect = |x: f32, y: f32, cx: f32, cy: f32, hw: f32, hh: f32, r: f32| {
        let qx = (x - cx).abs() - hw + r;
        let qy = (y - cy).abs() - hh + r;
        let outside = (qx.max(0.0).powi(2) + qy.max(0.0).powi(2)).sqrt();
        outside + qx.max(qy).min(0.0) - r
    };
    let coverage = |d: f32| (0.5 - d).clamp(0.0, 1.0);

    let mut rgba = vec![0u8; S * S * 4];
    for py in 0..S {
        for px in 0..S {
            let (x, y) = (px as f32 + 0.5, py as f32 + 0.5);
            let d_cap = rrect(x, y, 32.0, 32.0, 27.0, 25.0, 12.0);
            // Outline ring of the keycap (mac) or filled keycap (Windows).
            let ring = if mac {
                coverage(d_cap.abs() - 2.75)
            } else {
                coverage(d_cap)
            };
            let d_dot = ((x - 32.0).powi(2) + (y - 32.0).powi(2)).sqrt() - 9.0;
            let dot_a = coverage(d_dot);

            let i = (py * S + px) * 4;
            for c in 0..3 {
                let v = cap[c] as f32 * (1.0 - dot_a) + dot[c] as f32 * dot_a;
                rgba[i + c] = v as u8;
            }
            rgba[i + 3] = (ring.max(dot_a) * 255.0) as u8;
        }
    }
    Image::new_owned(rgba, S as u32, S as u32)
}
