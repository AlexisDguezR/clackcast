//! Tiny local web server: serves the overlay and settings pages, the layouts,
//! and a WebSocket that streams input events. Only reachable from this computer.

use std::path::PathBuf;
use std::sync::Arc;

use axum::Router;
use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};
use axum::extract::{Path, Request, State};
use axum::http::{HeaderMap, StatusCode, header};
use axum::middleware::{self, Next};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::Json;
use axum::serve::ListenerExt;
use rust_embed::RustEmbed;
use serde_json::{Value, json};
use tokio::sync::broadcast::error::RecvError;

use crate::hub::Hub;
use crate::overlays::{self, Store};

#[derive(RustEmbed)]
#[folder = "web/"]
struct Assets;

#[derive(Clone)]
struct AppState {
    hub: Arc<Hub>,
    port: u16,
    /// Opens (or brings to the front) the settings window.
    show: Arc<dyn Fn() + Send + Sync>,
    overlays: Arc<Store>,
}

pub async fn serve(
    listener: std::net::TcpListener,
    hub: Arc<Hub>,
    port: u16,
    show: Arc<dyn Fn() + Send + Sync>,
) {
    listener.set_nonblocking(true).expect("nonblocking listener");
    let listener = tokio::net::TcpListener::from_std(listener)
        .expect("tokio listener")
        // Send each event immediately instead of batching small packets.
        .tap_io(|tcp| {
            let _ = tcp.set_nodelay(true);
        });

    let state = AppState { hub, port, show, overlays: Arc::new(Store::load()) };
    let app = Router::new()
        .route("/", get(|| async { asset("index.html") }))
        .route("/overlay", get(|| async { asset("overlay.html") }))
        .route("/ws", get(ws_handler))
        .route("/api/info", get(info))
        .route("/api/layouts", get(list_layouts))
        .route("/api/layouts/{id}", get(get_layout))
        .route("/api/overlays", get(list_overlays).post(create_overlay))
        .route(
            "/api/overlays/{id}",
            get(get_overlay).put(update_overlay).delete(delete_overlay),
        )
        // A second copy of Clackcast calls this, then exits.
        .route(
            "/api/show",
            post(|State(state): State<AppState>| async move {
                (state.show)();
                state.hub.send(json!({
                    "t": "notice",
                    "message": "Clackcast is already running"
                }));
                StatusCode::NO_CONTENT
            }),
        )
        .route("/{*path}", get(|Path(path): Path<String>| async move { asset(&path) }))
        .layer(middleware::from_fn_with_state(state.clone(), local_only))
        .with_state(state);

    if let Err(e) = axum::serve(listener, app).await {
        log::error!("server stopped: {e}");
    }
}

/// Blocks requests that don't come from our own pages. Without this, any
/// website open in your browser could connect to the WebSocket and read your
/// keystrokes, or reach the server through DNS rebinding.
async fn local_only(
    State(state): State<AppState>,
    headers: HeaderMap,
    req: Request,
    next: Next,
) -> Response {
    let allowed_hosts = [
        format!("127.0.0.1:{}", state.port),
        format!("localhost:{}", state.port),
    ];
    let host_ok = headers
        .get(header::HOST)
        .and_then(|h| h.to_str().ok())
        .is_some_and(|h| allowed_hosts.iter().any(|a| a == h));
    let origin_ok = match headers.get(header::ORIGIN).and_then(|o| o.to_str().ok()) {
        None => true,
        Some(origin) => allowed_hosts
            .iter()
            .any(|a| origin == format!("http://{a}")),
    };
    if host_ok && origin_ok {
        next.run(req).await
    } else {
        (StatusCode::FORBIDDEN, "Clackcast only accepts local connections").into_response()
    }
}

fn asset(path: &str) -> Response {
    let Some(file) = Assets::get(path) else {
        return (StatusCode::NOT_FOUND, "not found").into_response();
    };
    let mime = match path.rsplit('.').next() {
        Some("html") => "text/html; charset=utf-8",
        Some("js") => "text/javascript; charset=utf-8",
        Some("css") => "text/css; charset=utf-8",
        Some("json") => "application/json",
        Some("svg") => "image/svg+xml",
        Some("png") => "image/png",
        _ => "application/octet-stream",
    };
    (
        [(header::CONTENT_TYPE, mime), (header::CACHE_CONTROL, "no-cache")],
        file.data.into_owned(),
    )
        .into_response()
}

async fn ws_handler(ws: WebSocketUpgrade, State(state): State<AppState>) -> Response {
    ws.on_upgrade(move |socket| stream_events(socket, state.hub))
}

async fn stream_events(mut socket: WebSocket, hub: Arc<Hub>) {
    let mut rx = hub.subscribe();
    if socket.send(Message::Text(hub.hello().into())).await.is_err() {
        return;
    }
    loop {
        tokio::select! {
            event = rx.recv() => match event {
                Ok(text) => {
                    if socket.send(Message::Text(text.as_ref().into())).await.is_err() {
                        break;
                    }
                }
                // The page fell behind (e.g. a hidden browser tab); skip ahead.
                Err(RecvError::Lagged(_)) => continue,
                Err(RecvError::Closed) => break,
            },
            incoming = socket.recv() => match incoming {
                Some(Ok(Message::Close(_))) | None | Some(Err(_)) => break,
                _ => {}
            },
        }
    }
}

/// Folder for custom layouts. A file here with the same name as a built-in
/// layout replaces it.
pub fn user_layouts_dir() -> Option<PathBuf> {
    dirs::config_dir().map(|d| d.join("Clackcast").join("layouts"))
}

async fn info(State(state): State<AppState>) -> impl IntoResponse {
    axum::Json(json!({
        "version": env!("CARGO_PKG_VERSION"),
        "port": state.port,
        "platform": std::env::consts::OS,
        "layoutsDir": user_layouts_dir(),
    }))
}

use overlays::valid_id;

// ---------- overlays ----------

async fn list_overlays(State(state): State<AppState>) -> Response {
    Json(state.overlays.all()).into_response()
}

async fn get_overlay(State(state): State<AppState>, Path(id): Path<String>) -> Response {
    match state.overlays.get(&id) {
        Some(o) => Json(o).into_response(),
        None => (StatusCode::NOT_FOUND, "overlay not found").into_response(),
    }
}

async fn create_overlay(State(state): State<AppState>, Json(base): Json<Value>) -> Response {
    match state.overlays.create(base) {
        Ok(o) => {
            state.hub.send(json!({"t": "overlays"}));
            Json(o).into_response()
        }
        Err(e) => (StatusCode::BAD_REQUEST, e).into_response(),
    }
}

/// Saves an overlay and pushes it to every open copy of it (OBS included).
async fn update_overlay(
    State(state): State<AppState>,
    Path(id): Path<String>,
    Json(config): Json<Value>,
) -> Response {
    match state.overlays.update(&id, config) {
        Ok(o) => {
            state.hub.send(json!({"t": "overlay", "id": id, "config": o}));
            Json(o).into_response()
        }
        Err(e) => (StatusCode::BAD_REQUEST, e).into_response(),
    }
}

async fn delete_overlay(State(state): State<AppState>, Path(id): Path<String>) -> Response {
    match state.overlays.delete(&id) {
        Ok(()) => {
            state.hub.send(json!({"t": "overlay", "id": id, "deleted": true}));
            state.hub.send(json!({"t": "overlays"}));
            StatusCode::NO_CONTENT.into_response()
        }
        Err(e) => (StatusCode::BAD_REQUEST, e).into_response(),
    }
}

fn load_layout(id: &str) -> Option<Value> {
    if !valid_id(id) {
        return None;
    }
    if let Some(dir) = user_layouts_dir() {
        if let Ok(text) = std::fs::read_to_string(dir.join(format!("{id}.json"))) {
            match serde_json::from_str(&text) {
                Ok(v) => return Some(v),
                Err(e) => log::warn!("custom layout {id}.json is not valid JSON: {e}"),
            }
        }
    }
    let file = Assets::get(&format!("layouts/{id}.json"))?;
    serde_json::from_slice(&file.data).ok()
}

async fn list_layouts() -> impl IntoResponse {
    let mut ids: Vec<String> = Assets::iter()
        .filter_map(|p| {
            p.strip_prefix("layouts/")
                .and_then(|f| f.strip_suffix(".json"))
                .map(str::to_string)
        })
        .collect();
    if let Some(dir) = user_layouts_dir() {
        if let Ok(entries) = std::fs::read_dir(dir) {
            for entry in entries.flatten() {
                let name = entry.file_name().to_string_lossy().to_string();
                if let Some(id) = name.strip_suffix(".json") {
                    if valid_id(id) && !ids.iter().any(|i| i == id) {
                        ids.push(id.to_string());
                    }
                }
            }
        }
    }

    let mut list: Vec<Value> = ids
        .iter()
        .filter_map(|id| {
            let layout = load_layout(id)?;
            Some(json!({
                "id": id,
                "name": layout.get("name").cloned().unwrap_or(json!(id)),
                "description": layout.get("description").cloned().unwrap_or(json!("")),
                "order": layout.get("order").cloned().unwrap_or(json!(100)),
            }))
        })
        .collect();
    list.sort_by_key(|l| l["order"].as_i64().unwrap_or(100));
    axum::Json(list)
}

async fn get_layout(Path(id): Path<String>) -> Response {
    match load_layout(&id) {
        Some(layout) => axum::Json(layout).into_response(),
        None => (StatusCode::NOT_FOUND, "layout not found").into_response(),
    }
}
