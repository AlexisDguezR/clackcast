//! The app itself: a Tauri window for the settings page plus the tray icon.
//! The window is created when opened and destroyed when closed, so nothing
//! of the web view stays in memory while you play. Clackcast keeps running in
//! the tray until you pick Quit.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;

use tauri::image::Image;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, RunEvent, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_notification::NotificationExt;

use crate::hub::Hub;
use crate::server::{self, user_layouts_dir};

const WINDOW: &str = "settings";
const DESKTOP_WINDOW: &str = "desktop-overlay";
static TRAY_NOTIFIED: AtomicBool = AtomicBool::new(false);
static DESKTOP_OPEN: AtomicBool = AtomicBool::new(false);
static DESKTOP_LOCKED: AtomicBool = AtomicBool::new(false);
static DESKTOP_OVERLAY_ID: std::sync::Mutex<Option<String>> = std::sync::Mutex::new(None);

pub fn run(listener: std::net::TcpListener, hub: Arc<Hub>, port: u16, url: String, quiet: bool) {
    let desktop_hub = hub.clone();
    let app = tauri::Builder::default()
        .setup(move |app| {
            // No Dock icon on macOS while only the tray is showing.
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);

            app.handle().plugin(tauri_plugin_notification::init())?;
            app.handle().plugin(tauri_plugin_updater::Builder::new().build())?;

            let handle = app.handle().clone();
            let updater = crate::updater::Updater::new(handle.clone(), hub.clone());
            let show: Arc<dyn Fn() + Send + Sync> = {
                let (handle, url) = (handle.clone(), url.clone());
                Arc::new(move || show_settings(&handle, &url))
            };

            let desktop: Arc<dyn Fn(&str, Option<&str>, f64, f64) -> serde_json::Value + Send + Sync> = {
                let (handle, hub) = (handle.clone(), hub.clone());
                Arc::new(move |action, ov_id, dx, dy| {
                    desktop_overlay_action(&handle, &hub, port, action, ov_id, dx, dy)
                })
            };

            let on_lang = build_tray(&handle, show.clone(), desktop.clone(), updater.clone())?;
            {
                let (hub, show, on_lang, desktop, updater) = (
                    hub.clone(),
                    show.clone(),
                    on_lang.clone(),
                    desktop.clone(),
                    updater.clone(),
                );
                std::thread::Builder::new()
                    .name("server".into())
                    .spawn(move || {
                        let rt = tokio::runtime::Builder::new_current_thread()
                            .enable_all()
                            .build()
                            .expect("tokio runtime");
                        let bg_updater = updater.clone();
                        rt.spawn(async move {
                            tokio::time::sleep(std::time::Duration::from_secs(5)).await;
                            let _ = bg_updater.check().await;
                        });
                        rt.block_on(server::serve(
                            listener, hub, port, show, on_lang, desktop, updater,
                        ));
                    })
                    .expect("server thread");
            }
            crate::input::spawn_all(hub.clone());
            log::info!("Clackcast running at {url}");

            if !quiet {
                show();
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("could not start Clackcast");

    app.run(move |app, event| match event {
        // Closing the settings window must not quit: Clackcast lives in the tray.
        // Quit from the tray menu passes an exit code, so it goes through.
        RunEvent::ExitRequested { code: None, api, .. } => api.prevent_exit(),
        RunEvent::WindowEvent {
            label,
            event: tauri::WindowEvent::Destroyed,
            ..
        } if label == DESKTOP_WINDOW => {
            DESKTOP_OPEN.store(false, Ordering::Relaxed);
            DESKTOP_LOCKED.store(false, Ordering::Relaxed);
            desktop_hub.send(serde_json::json!({ "t": "desktop", "open": false, "locked": false }));
        }
        RunEvent::WindowEvent {
            label,
            event: tauri::WindowEvent::Destroyed,
            ..
        } if label == WINDOW => {
            #[cfg(target_os = "macos")]
            let _ = app.set_activation_policy(tauri::ActivationPolicy::Accessory);
            if !TRAY_NOTIFIED.swap(true, Ordering::Relaxed) {
                let handle = app.clone();
                std::thread::spawn(move || {
                    let (title, body) = if server::current_lang() == "es" {
                        (
                            "Clackcast sigue en segundo plano",
                            "Puedes reabrirlo o cerrarlo desde el ícono de la bandeja.",
                        )
                    } else {
                        (
                            "Clackcast is still running in the background",
                            "You can reopen or quit it from the system tray icon.",
                        )
                    };
                    let _ = handle.notification().builder().title(title).body(body).show();
                });
            }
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
        {
            let _ = app.set_activation_policy(tauri::ActivationPolicy::Regular);
            // A bare `cargo run` binary has no app bundle, and macOS forgets the
            // icon Tauri set at startup when the policy changes: set it again.
        }

        let Ok(parsed) = url.parse() else { return };
        let built = WebviewWindowBuilder::new(&app, WINDOW, WebviewUrl::External(parsed))
            .title("Clackcast")
            .inner_size(1180.0, 820.0)
            .min_inner_size(900.0, 620.0)
            .background_color(tauri::window::Color(15, 13, 21, 255))
            .focused(true)
            .build();
        match built {
            Ok(w) => {
                let _ = w.set_focus();
                // A bare `cargo run` binary has no app bundle, so the Dock shows
                // a generic icon once Clackcast becomes a Dock app: set ours.
                // macOS can swap it back while the window finishes opening, so
                // set it again a moment later too.
                #[cfg(all(target_os = "macos", debug_assertions))]
                for wait in [0u64, 400, 1500] {
                    std::thread::sleep(std::time::Duration::from_millis(wait));
                    let _ = app.run_on_main_thread(set_dock_icon);
                }
            }
            Err(e) => log::error!("could not open the settings window: {e}"),
        }
    });
}

/// Controls the transparent, always-on-top desktop overlay window.
fn desktop_overlay_action(
    app: &AppHandle,
    hub: &Arc<Hub>,
    port: u16,
    action: &str,
    overlay_id: Option<&str>,
    dx: f64,
    dy: f64,
) -> serde_json::Value {
    if let Some(id) = overlay_id {
        *DESKTOP_OVERLAY_ID.lock().unwrap() = Some(id.to_string());
    }
    let current_id = DESKTOP_OVERLAY_ID.lock().unwrap().clone();

    match action {
        "open" | "toggle" => {
            if let Some(w) = app.get_webview_window(DESKTOP_WINDOW) {
                if action == "toggle" {
                    let _ = w.close();
                    DESKTOP_OPEN.store(false, Ordering::Relaxed);
                    DESKTOP_LOCKED.store(false, Ordering::Relaxed);
                    hub.send(serde_json::json!({ "t": "desktop", "open": false, "locked": false }));
                    return serde_json::json!({ "open": false, "locked": false, "overlayId": current_id });
                }
                if let Some(id) = overlay_id {
                    let target = format!("http://127.0.0.1:{port}/overlay?o={id}&fit=1&nobadge=1&desktop=1");
                    if let Ok(parsed) = target.parse() {
                        let _ = w.navigate(parsed);
                    }
                }
                let _ = w.show();
                DESKTOP_OPEN.store(true, Ordering::Relaxed);
            } else {
                let query = current_id
                    .as_deref()
                    .map(|id| format!("o={id}&fit=1&nobadge=1&desktop=1"))
                    .unwrap_or_else(|| "fit=1&nobadge=1&desktop=1".to_string());
                let target = format!("http://127.0.0.1:{port}/overlay?{query}");
                if let Ok(parsed) = target.parse() {
                    let built = WebviewWindowBuilder::new(app, DESKTOP_WINDOW, WebviewUrl::External(parsed))
                        .title("Clackcast Overlay")
                        .inner_size(460.0, 260.0)
                        .min_inner_size(140.0, 90.0)
                        .transparent(true)
                        .decorations(false)
                        .always_on_top(true)
                        .shadow(false)
                        .skip_taskbar(true)
                        .resizable(true)
                        .focused(false)
                        .build();
                    match built {
                        Ok(_) => {
                            DESKTOP_OPEN.store(true, Ordering::Relaxed);
                            DESKTOP_LOCKED.store(false, Ordering::Relaxed);
                        }
                        Err(e) => log::error!("could not open desktop overlay: {e}"),
                    }
                }
            }
        }
        "lock" | "unlock" | "toggle-lock" => {
            if let Some(w) = app.get_webview_window(DESKTOP_WINDOW) {
                let locked = match action {
                    "lock" => true,
                    "unlock" => false,
                    _ => !DESKTOP_LOCKED.load(Ordering::Relaxed),
                };
                if let Err(e) = w.set_ignore_cursor_events(locked) {
                    log::warn!("set_ignore_cursor_events failed: {e}");
                } else {
                    DESKTOP_LOCKED.store(locked, Ordering::Relaxed);
                    let js = if locked {
                        "document.body.classList.add('locked')"
                    } else {
                        "document.body.classList.remove('locked')"
                    };
                    let _ = w.eval(js);
                }
            }
        }
        "settings" => {
            show_settings(app, &format!("http://127.0.0.1:{port}/"));
        }
        "move" => {
            let handle = app.clone();
            let _ = app.run_on_main_thread(move || {
                if let Some(w) = handle.get_webview_window(DESKTOP_WINDOW)
                    && let (Ok(pos), Ok(scale)) = (w.outer_position(), w.scale_factor())
                {
                    let lx = pos.x as f64 / scale + dx;
                    let ly = pos.y as f64 / scale + dy;
                    let _ = w.set_position(tauri::LogicalPosition::new(lx, ly));
                }
            });
        }
        "close" => {
            if let Some(w) = app.get_webview_window(DESKTOP_WINDOW) {
                let _ = w.close();
            }
            DESKTOP_OPEN.store(false, Ordering::Relaxed);
            DESKTOP_LOCKED.store(false, Ordering::Relaxed);
        }
        _ => {}
    }

    let state = serde_json::json!({
        "open": app.get_webview_window(DESKTOP_WINDOW).is_some(),
        "locked": DESKTOP_LOCKED.load(Ordering::Relaxed),
        "overlayId": DESKTOP_OVERLAY_ID.lock().unwrap().clone(),
    });
    if matches!(action, "open" | "toggle" | "lock" | "unlock" | "toggle-lock" | "close") {
        hub.send(serde_json::json!({
            "t": "desktop",
            "open": state["open"],
            "locked": state["locked"],
        }));
    }
    state
}

fn tray_strings(lang: &str) -> (&'static str, &'static str, &'static str, &'static str, &'static str, &'static str, &'static str) {
    if lang == "es" {
        (
            "Abrir Clackcast",
            "Mostrar / ocultar overlay en pantalla",
            "Bloquear / desbloquear overlay",
            "Abrir carpeta de diseños",
            "Buscar actualizaciones",
            "Cerrar Clackcast",
            "Clackcast: overlay de entradas",
        )
    } else {
        (
            "Open Clackcast",
            "Toggle desktop overlay",
            "Lock / unlock desktop overlay",
            "Open custom layouts folder",
            "Check for updates",
            "Quit Clackcast",
            "Clackcast: input overlay",
        )
    }
}

fn build_tray(
    app: &AppHandle,
    show: Arc<dyn Fn() + Send + Sync>,
    desktop: Arc<dyn Fn(&str, Option<&str>, f64, f64) -> serde_json::Value + Send + Sync>,
    updater: Arc<crate::updater::Updater>,
) -> tauri::Result<Arc<dyn Fn(&str) + Send + Sync>> {
    let lang = server::current_lang();
    let (s_open, s_desk, s_lock, s_layouts, s_update, s_quit, s_tip) = tray_strings(&lang);

    let title = MenuItem::with_id(
        app,
        "title",
        format!("Clackcast {}", env!("CARGO_PKG_VERSION")),
        false,
        None::<&str>,
    )?;
    let open_settings = MenuItem::with_id(app, "settings", s_open, true, None::<&str>)?;
    let toggle_desktop = MenuItem::with_id(app, "desktop-toggle", s_desk, true, None::<&str>)?;
    let lock_desktop = MenuItem::with_id(app, "desktop-lock", s_lock, true, None::<&str>)?;
    let open_layouts = MenuItem::with_id(app, "layouts", s_layouts, true, None::<&str>)?;
    let check_update = MenuItem::with_id(app, "update", s_update, true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", s_quit, true, None::<&str>)?;
    let menu = Menu::with_items(
        app,
        &[
            &title,
            &PredefinedMenuItem::separator(app)?,
            &open_settings,
            &toggle_desktop,
            &lock_desktop,
            &open_layouts,
            &check_update,
            &PredefinedMenuItem::separator(app)?,
            &quit,
        ],
    )?;

    let on_menu = show.clone();
    // Template on macOS so it follows the menu bar color; pink on Windows.
    let tray = TrayIconBuilder::with_id("main")
        .icon_templated(tray_icon())
        .tooltip(s_tip)
        .menu(&menu)
        // Windows: left click opens the window, right click shows the menu.
        // macOS: a click shows the menu, as menu bar items do.
        .show_menu_on_left_click(cfg!(target_os = "macos"))
        .on_menu_event(move |app, e| match e.id.as_ref() {
            "settings" => on_menu(),
            "desktop-toggle" => {
                desktop("toggle", None, 0.0, 0.0);
            }
            "desktop-lock" => {
                desktop("toggle-lock", None, 0.0, 0.0);
            }
            "layouts" => {
                if let Some(dir) = user_layouts_dir() {
                    let _ = std::fs::create_dir_all(&dir);
                    let _ = open::that(dir);
                }
            }
            "update" => {
                on_menu();
                let updater = updater.clone();
                tauri::async_runtime::spawn(async move {
                    let _ = updater.check().await;
                });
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

    Ok(Arc::new(move |new_lang: &str| {
        let (o, d, dk, l, u, q, tip) = tray_strings(new_lang);
        let _ = open_settings.set_text(o);
        let _ = toggle_desktop.set_text(d);
        let _ = lock_desktop.set_text(dk);
        let _ = open_layouts.set_text(l);
        let _ = check_update.set_text(u);
        let _ = quit.set_text(q);
        let _ = tray.set_tooltip(Some(tip));
    }))
}

/// Tray icon. Windows: the Clackcast logo in color. macOS: a template image
/// (black + alpha, follows the menu bar color) drawn in code: the WASD key
/// cluster from the logo, with W pressed.
fn tray_icon() -> Image<'static> {
    #[cfg(not(target_os = "macos"))]
    {
        if let Ok(img) = Image::from_bytes(include_bytes!("../icons/tray-64.png")) {
            return img.to_owned();
        }
    }
    const S: usize = 64;

    // Signed distance to a rounded rectangle given by its corners.
    let rrect = |x: f32, y: f32, x0: f32, y0: f32, x1: f32, y1: f32, r: f32| {
        let (cx, cy) = ((x0 + x1) / 2.0, (y0 + y1) / 2.0);
        let (hw, hh) = ((x1 - x0) / 2.0, (y1 - y0) / 2.0);
        let qx = (x - cx).abs() - hw + r;
        let qy = (y - cy).abs() - hh + r;
        let outside = (qx.max(0.0).powi(2) + qy.max(0.0).powi(2)).sqrt();
        outside + qx.max(qy).min(0.0) - r
    };
    let coverage = |d: f32| (0.5 - d).clamp(0.0, 1.0);
    // W (filled), then A S D (outlined).
    let keys = [
        (22.0, 8.0, 42.0, 28.0, true),
        (1.0, 33.0, 21.0, 53.0, false),
        (22.0, 33.0, 42.0, 53.0, false),
        (43.0, 33.0, 63.0, 53.0, false),
    ];

    let mut rgba = vec![0u8; S * S * 4];
    for py in 0..S {
        for px in 0..S {
            let (x, y) = (px as f32 + 0.5, py as f32 + 0.5);
            let mut a: f32 = 0.0;
            for &(x0, y0, x1, y1, filled) in &keys {
                let d = rrect(x, y, x0, y0, x1, y1, 5.0);
                let k = if filled { coverage(d) } else { coverage(d.abs() - 1.75) };
                a = a.max(k);
            }
            rgba[(py * S + px) * 4 + 3] = (a * 255.0) as u8;
        }
    }
    Image::new_owned(rgba, S as u32, S as u32)
}

#[cfg(all(target_os = "macos", debug_assertions))]
fn set_dock_icon() {
    use objc2::{AllocAnyThread, MainThreadMarker};
    use objc2_app_kit::{NSApplication, NSImage};
    use objc2_foundation::NSData;
    let Some(mtm) = MainThreadMarker::new() else {
        log::warn!("dock icon: not on the main thread");
        return;
    };
    let data = NSData::with_bytes(include_bytes!("../icons/icon.png"));
    if let Some(image) = NSImage::initWithData(NSImage::alloc(), &data) {
        unsafe { NSApplication::sharedApplication(mtm).setApplicationIconImage(Some(&image)) };
        log::info!("dock icon set");
    } else {
        log::warn!("dock icon: could not read the picture");
    }
}
