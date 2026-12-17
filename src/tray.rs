//! System tray icon and menu. Clackcast has no window of its own: closing the
//! settings page leaves it running here until you pick Quit.

use tao::event::{Event, StartCause};
use tao::event_loop::{ControlFlow, EventLoopBuilder};
use tray_icon::menu::{Menu, MenuEvent, MenuItem, PredefinedMenuItem};
use tray_icon::{Icon, MouseButton, TrayIconBuilder, TrayIconEvent};

use crate::server::user_layouts_dir;

enum UserEvent {
    Tray(TrayIconEvent),
    Menu(MenuEvent),
}

pub fn run(url: String) {
    #[cfg_attr(not(target_os = "macos"), allow(unused_mut))]
    let mut event_loop = EventLoopBuilder::<UserEvent>::with_user_event().build();

    // No Dock icon on macOS, only the menu bar item.
    #[cfg(target_os = "macos")]
    {
        use tao::platform::macos::{ActivationPolicy, EventLoopExtMacOS};
        event_loop.set_activation_policy(ActivationPolicy::Accessory);
    }

    let proxy = event_loop.create_proxy();
    TrayIconEvent::set_event_handler(Some(move |e| {
        let _ = proxy.send_event(UserEvent::Tray(e));
    }));
    let proxy = event_loop.create_proxy();
    MenuEvent::set_event_handler(Some(std::sync::Arc::new(move |e| {
        let _ = proxy.send_event(UserEvent::Menu(e));
    })));

    let title = MenuItem::new(format!("Clackcast {}", env!("CARGO_PKG_VERSION")), false, None);
    let open_settings = MenuItem::new("Open settings", true, None);
    let open_layouts = MenuItem::new("Open custom layouts folder", true, None);
    let quit = MenuItem::new("Quit Clackcast", true, None);
    let menu = Menu::new();
    let _ = menu.append(&title);
    let _ = menu.append(&PredefinedMenuItem::separator());
    let _ = menu.append(&open_settings);
    let _ = menu.append(&open_layouts);
    let _ = menu.append(&PredefinedMenuItem::separator());
    let _ = menu.append(&quit);

    let mut tray = None;

    event_loop.run(move |event, _, control_flow| {
        *control_flow = ControlFlow::Wait;
        match event {
            // The tray must be created once the event loop is running (macOS).
            Event::NewEvents(StartCause::Init) => {
                let builder = TrayIconBuilder::new()
                    .with_menu(Box::new(menu.clone()))
                    .with_tooltip("Clackcast: input overlay");
                #[cfg(target_os = "macos")]
                let builder = builder.with_icon_templated(icon());
                #[cfg(not(target_os = "macos"))]
                let builder = builder.with_icon(icon());
                let built = builder.build();
                match built {
                    Ok(t) => tray = Some(t),
                    Err(e) => log::error!("could not create tray icon: {e}"),
                }
            }
            Event::UserEvent(UserEvent::Menu(e)) => {
                if e.id == open_settings.id() {
                    let _ = open::that(&url);
                } else if e.id == open_layouts.id() {
                    if let Some(dir) = user_layouts_dir() {
                        let _ = std::fs::create_dir_all(&dir);
                        let _ = open::that(dir);
                    }
                } else if e.id == quit.id() {
                    tray.take();
                    *control_flow = ControlFlow::Exit;
                }
            }
            // Windows: double-click the tray icon to open settings.
            Event::UserEvent(UserEvent::Tray(TrayIconEvent::DoubleClick {
                button: MouseButton::Left,
                ..
            })) => {
                let _ = open::that(&url);
            }
            _ => {}
        }
    });
}

/// Draws the tray icon in code: a keycap with a dot, like a key being pressed.
/// On macOS it is a template image (black + alpha) so it follows the menu bar
/// color; on Windows it is pink so it stands out in the taskbar.
fn icon() -> Icon {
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
    Icon::from_rgba(rgba, S as u32, S as u32).expect("valid icon")
}
