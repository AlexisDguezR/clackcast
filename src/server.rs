//! Tiny local web server: serves the overlay and settings pages, the layouts,
//! and a WebSocket that streams input events. Only reachable from this computer.

use std::path::PathBuf;
use std::sync::Arc;

use axum::Router;
use axum::body::Bytes;
use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};
use axum::extract::{DefaultBodyLimit, Path, Request, State};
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
use crate::mappings;
use crate::overlays::{self, Store};
use crate::updater::Updater;

#[derive(RustEmbed)]
#[folder = "web/"]
struct Assets;

#[derive(Clone)]
struct AppState {
    hub: Arc<Hub>,
    port: u16,
    /// Opens (or brings to the front) the settings window.
    show: Arc<dyn Fn() + Send + Sync>,
    /// Updates the tray menu language when the user switches EN/ES.
    on_lang: Arc<dyn Fn(&str) + Send + Sync>,
    /// Controls the transparent always-on-top desktop overlay window.
    desktop: Arc<dyn Fn(&str, Option<&str>, f64, f64) -> Value + Send + Sync>,
    updater: Arc<Updater>,
    overlays: Arc<Store>,
    mappings: Arc<mappings::Store>,
}

pub async fn serve(
    listener: std::net::TcpListener,
    hub: Arc<Hub>,
    port: u16,
    show: Arc<dyn Fn() + Send + Sync>,
    on_lang: Arc<dyn Fn(&str) + Send + Sync>,
    desktop: Arc<dyn Fn(&str, Option<&str>, f64, f64) -> Value + Send + Sync>,
    updater: Arc<Updater>,
) {
    listener.set_nonblocking(true).expect("nonblocking listener");
    let listener = tokio::net::TcpListener::from_std(listener)
        .expect("tokio listener")
        // Send each event immediately instead of batching small packets.
        .tap_io(|tcp| {
            let _ = tcp.set_nodelay(true);
        });

    let state = AppState {
        hub,
        port,
        show,
        on_lang,
        desktop,
        updater,
        overlays: Arc::new(Store::load()),
        mappings: Arc::new(mappings::Store::load()),
    };
    let app = Router::new()
        .route("/", get(|| async { asset("index.html") }))
        .route("/overlay", get(|| async { asset("overlay.html") }))
        .route("/tester", get(|| async { asset("tester.html") }))
        .route("/ws", get(ws_handler))
        .route("/api/info", get(info))
        .route("/api/lang", axum::routing::put(set_lang))
        .route("/api/update", get(get_update))
        .route("/api/update/check", post(check_update))
        .route("/api/update/install", post(install_update))
        .route("/api/desktop-overlay", get(get_desktop_overlay).post(post_desktop_overlay))
        .route("/api/layouts", get(list_layouts).post(import_layout))
        .route("/api/layouts/export", post(export_layout))
        .route("/api/templates", post(save_template))
        .route("/api/reveal", post(reveal_path))
        .route("/api/layouts/{id}", get(get_layout).delete(delete_layout))
        .route("/api/overlays", get(list_overlays).post(create_overlay))
        .route(
            "/api/overlays/{id}",
            get(get_overlay).put(update_overlay).delete(delete_overlay),
        )
        .route("/api/mappings", get(list_mappings))
        .route("/api/mappings/{key}", axum::routing::put(set_mapping).delete(delete_mapping))
        .route(
            "/api/art",
            post(upload_art).layer(DefaultBodyLimit::max(8 * 1024 * 1024)),
        )
        .route("/api/art/{name}", axum::routing::delete(delete_art))
        .route("/art/{name}", get(get_art))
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

fn mime_for(path: &str) -> &'static str {
    match path.rsplit('.').next() {
        Some("html") => "text/html; charset=utf-8",
        Some("js") => "text/javascript; charset=utf-8",
        Some("css") => "text/css; charset=utf-8",
        Some("json") => "application/json",
        Some("svg") => "image/svg+xml",
        Some("png") => "image/png",
        Some("webp") => "image/webp",
        Some("jpg") | Some("jpeg") => "image/jpeg",
        _ => "application/octet-stream",
    }
}

fn asset(path: &str) -> Response {
    let Some(file) = Assets::get(path) else {
        return (StatusCode::NOT_FOUND, "not found").into_response();
    };
    (
        [(header::CONTENT_TYPE, mime_for(path)), (header::CACHE_CONTROL, "no-cache")],
        file.data.into_owned(),
    )
        .into_response()
}

fn art_dir() -> Option<PathBuf> {
    dirs::config_dir().map(|d| d.join("Clackcast").join("art"))
}

fn valid_art_name(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 128
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
        && !name.starts_with('.')
        && matches!(
            name.rsplit('.').next().map(|s| s.to_ascii_lowercase()).as_deref(),
            Some("png" | "webp" | "jpg" | "jpeg" | "svg")
        )
}

async fn get_art(Path(name): Path<String>) -> Response {
    if !valid_art_name(&name) {
        return (StatusCode::BAD_REQUEST, "invalid art name").into_response();
    }
    if let Some(dir) = art_dir() {
        let p = dir.join(&name);
        if let Ok(bytes) = std::fs::read(&p) {
            return (
                [(header::CONTENT_TYPE, mime_for(&name)), (header::CACHE_CONTROL, "no-cache")],
                bytes,
            )
                .into_response();
        }
    }
    asset(&format!("art/{name}"))
}

async fn upload_art(headers: HeaderMap, body: Bytes) -> Response {
    if body.is_empty() {
        return (StatusCode::BAD_REQUEST, "empty file").into_response();
    }
    let raw_name = headers
        .get("x-filename")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("skin.png");
    let ext = raw_name
        .rsplit('.')
        .next()
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_default();
    if !matches!(ext.as_str(), "png" | "webp" | "jpg" | "jpeg" | "svg") {
        return (StatusCode::BAD_REQUEST, "use png, webp, jpg or svg").into_response();
    }
    let stem: String = raw_name
        .rsplit_once('.')
        .map(|(s, _)| s)
        .unwrap_or("skin")
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '-' })
        .take(48)
        .collect();
    let clean_stem = stem.trim_matches('-');
    let clean_stem = if clean_stem.is_empty() { "skin" } else { clean_stem };
    let ts = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let filename = format!("{clean_stem}-{ts}.{ext}");
    let Some(dir) = art_dir() else {
        return (StatusCode::INTERNAL_SERVER_ERROR, "no config dir").into_response();
    };
    if let Err(e) = std::fs::create_dir_all(&dir) {
        return (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response();
    }
    let tmp = dir.join(format!(".{filename}.tmp"));
    let dst = dir.join(&filename);
    if std::fs::write(&tmp, &body).is_err() || std::fs::rename(&tmp, &dst).is_err() {
        let _ = std::fs::remove_file(&tmp);
        return (StatusCode::INTERNAL_SERVER_ERROR, "could not save image").into_response();
    }
    (StatusCode::CREATED, Json(json!({ "src": format!("/art/{filename}") }))).into_response()
}

async fn delete_art(Path(name): Path<String>) -> Response {
    if !valid_art_name(&name) {
        return (StatusCode::BAD_REQUEST, "invalid art name").into_response();
    }
    if let Some(dir) = art_dir() {
        let _ = std::fs::remove_file(dir.join(&name));
    }
    StatusCode::NO_CONTENT.into_response()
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

fn lang_file() -> Option<PathBuf> {
    dirs::config_dir().map(|d| d.join("Clackcast").join("lang.txt"))
}

pub fn lang_explicit() -> bool {
    lang_file().is_some_and(|p| p.exists())
}

pub fn current_lang() -> String {
    if let Some(p) = lang_file() {
        if let Ok(s) = std::fs::read_to_string(p) {
            let t = s.trim().to_ascii_lowercase();
            if t == "es" || t == "en" {
                return t;
            }
        }
    }
    for var in ["LC_ALL", "LC_MESSAGES", "LANG"] {
        if let Ok(val) = std::env::var(var) {
            if val.to_ascii_lowercase().starts_with("es") {
                return "es".into();
            }
        }
    }
    "en".into()
}

async fn set_lang(State(state): State<AppState>, Json(body): Json<Value>) -> Response {
    let Some(lang) = body.get("lang").and_then(Value::as_str) else {
        return (StatusCode::BAD_REQUEST, "missing lang").into_response();
    };
    if lang != "en" && lang != "es" {
        return (StatusCode::BAD_REQUEST, "lang must be en or es").into_response();
    }
    if let Some(p) = lang_file() {
        if let Some(dir) = p.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        let tmp = p.with_extension("txt.tmp");
        if std::fs::write(&tmp, lang).is_ok() {
            let _ = std::fs::rename(&tmp, &p);
        } else {
            let _ = std::fs::remove_file(&tmp);
        }
    }
    (state.on_lang)(lang);
    state.hub.send(json!({ "t": "lang", "lang": lang }));
    StatusCode::NO_CONTENT.into_response()
}

async fn info(State(state): State<AppState>) -> impl IntoResponse {
    axum::Json(json!({
        "version": env!("CARGO_PKG_VERSION"),
        "port": state.port,
        "platform": std::env::consts::OS,
        "layoutsDir": user_layouts_dir(),
        "lang": current_lang(),
        "langExplicit": lang_explicit(),
    }))
}

async fn get_update(State(state): State<AppState>) -> impl IntoResponse {
    Json(state.updater.state())
}

async fn check_update(State(state): State<AppState>) -> impl IntoResponse {
    Json(state.updater.check().await)
}

async fn install_update(State(state): State<AppState>) -> Response {
    match state.updater.install().await {
        Ok(()) => StatusCode::NO_CONTENT.into_response(),
        Err(e) => (StatusCode::BAD_REQUEST, e).into_response(),
    }
}

async fn get_desktop_overlay(State(state): State<AppState>) -> impl IntoResponse {
    Json((state.desktop)("status", None, 0.0, 0.0))
}

async fn post_desktop_overlay(
    State(state): State<AppState>,
    Json(body): Json<Value>,
) -> impl IntoResponse {
    let action = body.get("action").and_then(|v| v.as_str()).unwrap_or("toggle");
    let overlay_id = body.get("overlayId").and_then(|v| v.as_str());
    let dx = body.get("dx").and_then(|v| v.as_f64()).unwrap_or(0.0);
    let dy = body.get("dy").and_then(|v| v.as_f64()).unwrap_or(0.0);
    Json((state.desktop)(action, overlay_id, dx, dy))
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

// ---------- button setups ("Set up buttons") ----------

async fn list_mappings(State(state): State<AppState>) -> Response {
    Json(state.mappings.all()).into_response()
}

/// Saves a controller's button setup and pushes it to every open page.
async fn set_mapping(
    State(state): State<AppState>,
    Path(key): Path<String>,
    Json(value): Json<Value>,
) -> Response {
    match state.mappings.set(&key, value) {
        Ok(()) => {
            state.hub.send(json!({"t": "mappings", "mappings": state.mappings.all()}));
            StatusCode::NO_CONTENT.into_response()
        }
        Err(e) => (StatusCode::BAD_REQUEST, e).into_response(),
    }
}

async fn delete_mapping(State(state): State<AppState>, Path(key): Path<String>) -> Response {
    state.mappings.delete(&key);
    state.hub.send(json!({"t": "mappings", "mappings": state.mappings.all()}));
    StatusCode::NO_CONTENT.into_response()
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
            let custom = user_layouts_dir()
                .is_some_and(|d| d.join(format!("{id}.json")).exists());
            Some(json!({
                "id": id,
                "name": layout.get("name").cloned().unwrap_or(json!(id)),
                "description": layout.get("description").cloned().unwrap_or(json!("")),
                "order": layout.get("order").cloned().unwrap_or(json!(100)),
                "custom": custom,
                // Styles of one picture (e.g. two guitars) share a group.
                "group": layout.get("group").cloned().unwrap_or(Value::Null),
                "groupName": layout.get("groupName").cloned().unwrap_or(Value::Null),
                "variant": layout.get("variant").cloned().unwrap_or(Value::Null),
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

async fn delete_layout(Path(id): Path<String>) -> Response {
    if !valid_id(&id) {
        return (StatusCode::BAD_REQUEST, "invalid layout id").into_response();
    }
    if let Some(dir) = user_layouts_dir() {
        let p = dir.join(format!("{id}.json"));
        if p.exists() && std::fs::remove_file(&p).is_err() {
            return (StatusCode::INTERNAL_SERVER_ERROR, "could not delete layout").into_response();
        }
    }
    StatusCode::NO_CONTENT.into_response()
}

async fn import_layout(headers: HeaderMap, body: Bytes) -> Response {
    if body.is_empty() || body.len() > 512 * 1024 {
        return (StatusCode::BAD_REQUEST, "layout file is empty or too large").into_response();
    }
    let Ok(val) = serde_json::from_slice::<Value>(&body) else {
        return (StatusCode::BAD_REQUEST, "not valid JSON").into_response();
    };
    if !val.get("items").is_some_and(Value::is_array) {
        return (StatusCode::BAD_REQUEST, "layout must have an items array").into_response();
    }
    let raw_name = headers
        .get("x-filename")
        .and_then(|v| v.to_str().ok())
        .or_else(|| val.get("name").and_then(Value::as_str))
        .unwrap_or("custom-layout");
    let stem = raw_name.strip_suffix(".json").unwrap_or(raw_name);
    let clean: String = stem
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '-' })
        .take(48)
        .collect();
    let id = clean.trim_matches('-');
    let id = if id.is_empty() { "custom-layout" } else { id };
    if !valid_id(id) {
        return (StatusCode::BAD_REQUEST, "invalid layout id").into_response();
    }
    let Some(dir) = user_layouts_dir() else {
        return (StatusCode::INTERNAL_SERVER_ERROR, "no config dir").into_response();
    };
    if let Err(e) = std::fs::create_dir_all(&dir) {
        return (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response();
    }
    let pretty = serde_json::to_string_pretty(&val).unwrap_or_default();
    let tmp = dir.join(format!(".{id}.json.tmp"));
    let dst = dir.join(format!("{id}.json"));
    if std::fs::write(&tmp, pretty).is_err() || std::fs::rename(&tmp, &dst).is_err() {
        let _ = std::fs::remove_file(&tmp);
        return (StatusCode::INTERNAL_SERVER_ERROR, "could not save layout").into_response();
    }
    (StatusCode::CREATED, Json(json!({ "id": id }))).into_response()
}

async fn export_layout(headers: HeaderMap, body: Bytes) -> Response {
    if body.is_empty() || body.len() > 512 * 1024 {
        return (StatusCode::BAD_REQUEST, "empty or too large").into_response();
    }
    let raw_name = headers
        .get("x-filename")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("layout.json");
    let stem = raw_name.strip_suffix(".json").unwrap_or(raw_name);
    let clean: String = stem
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '-' })
        .take(48)
        .collect();
    let id = clean.trim_matches('-');
    let id = if id.is_empty() { "layout" } else { id };
    let Some(dir) = dirs::download_dir().or_else(user_layouts_dir) else {
        return (StatusCode::INTERNAL_SERVER_ERROR, "no downloads folder").into_response();
    };
    if let Err(e) = std::fs::create_dir_all(&dir) {
        return (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response();
    }
    let mut dst = dir.join(format!("{id}.json"));
    let mut n = 1;
    while dst.exists() && n < 100 {
        dst = dir.join(format!("{id}-{n}.json"));
        n += 1;
    }
    if let Err(e) = std::fs::write(&dst, &body) {
        return (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response();
    }
    (StatusCode::CREATED, Json(json!({ "path": dst }))).into_response()
}

async fn save_template(headers: HeaderMap, body: Bytes) -> Response {
    if body.is_empty() || body.len() > 8 * 1024 * 1024 {
        return (StatusCode::BAD_REQUEST, "empty or too large").into_response();
    }
    let raw_name = headers
        .get("x-filename")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("template.png");
    let stem = raw_name.strip_suffix(".png").unwrap_or(raw_name);
    let clean: String = stem
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '-' })
        .take(64)
        .collect();
    let id = clean.trim_matches('-');
    let id = if id.is_empty() { "template" } else { id };
    let Some(dir) = dirs::download_dir().or_else(user_layouts_dir) else {
        return (StatusCode::INTERNAL_SERVER_ERROR, "no downloads folder").into_response();
    };
    if let Err(e) = std::fs::create_dir_all(&dir) {
        return (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response();
    }
    let mut dst = dir.join(format!("{id}.png"));
    let mut n = 1;
    while dst.exists() && n < 100 {
        dst = dir.join(format!("{id}-{n}.png"));
        n += 1;
    }
    if let Err(e) = std::fs::write(&dst, &body) {
        return (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response();
    }
    (StatusCode::CREATED, Json(json!({ "path": dst }))).into_response()
}

async fn reveal_path(Json(body): Json<Value>) -> Response {
    let Some(raw) = body.get("path").and_then(|v| v.as_str()) else {
        return StatusCode::BAD_REQUEST.into_response();
    };
    let p = PathBuf::from(raw);
    if !p.exists() {
        return StatusCode::NOT_FOUND.into_response();
    }
    #[cfg(target_os = "macos")]
    let _ = std::process::Command::new("open").arg("-R").arg(&p).spawn();
    #[cfg(windows)]
    let _ = std::process::Command::new("explorer")
        .arg(format!("/select,{}", p.display()))
        .spawn();
    #[cfg(not(any(target_os = "macos", windows)))]
    if let Some(dir) = p.parent() {
        let _ = open::that(dir);
    }
    StatusCode::NO_CONTENT.into_response()
}
