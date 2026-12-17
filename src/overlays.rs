//! The user's overlays: each one is a fixed OBS link (`/overlay?o=<id>`) that
//! shows a layout with the user's own tweaks. Saved to
//! `<config>/Clackcast/overlays.json` and pushed live to open overlays.
//!
//! An overlay is a JSON object the settings page owns; the app only checks
//! its id, name, layout and size:
//!   {"id","name","layout","brand","counts","style":{...},"edits":{"<layout>":{"<item index>":{hidden,label,bind}}}}

use std::path::PathBuf;
use std::sync::Mutex;

use serde_json::{Value, json};

const MAX_BYTES: usize = 256 * 1024;
const MAX_OVERLAYS: usize = 50;

pub struct Store {
    path: Option<PathBuf>,
    list: Mutex<Vec<Value>>,
}

pub fn valid_id(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= 64
        && id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}

impl Store {
    pub fn load() -> Self {
        let path = dirs::config_dir().map(|d| d.join("Clackcast").join("overlays.json"));
        let mut list: Vec<Value> = path
            .as_ref()
            .and_then(|p| std::fs::read_to_string(p).ok())
            .and_then(|text| match serde_json::from_str::<Value>(&text) {
                Ok(v) => Some(v),
                Err(e) => {
                    log::warn!("overlays.json is not valid JSON, starting fresh: {e}");
                    None
                }
            })
            .and_then(|v| v.get("overlays").and_then(Value::as_array).cloned())
            .unwrap_or_default();
        list.retain(|o| o.get("id").and_then(Value::as_str).is_some_and(valid_id));
        if list.is_empty() {
            list.push(json!({"id": "main", "name": "Main overlay", "layout": "osu"}));
        }
        Self {
            path,
            list: Mutex::new(list),
        }
    }

    pub fn all(&self) -> Vec<Value> {
        self.list.lock().unwrap().clone()
    }

    pub fn get(&self, id: &str) -> Option<Value> {
        self.list
            .lock()
            .unwrap()
            .iter()
            .find(|o| o["id"] == id)
            .cloned()
    }

    pub fn create(&self, base: Value) -> Result<Value, &'static str> {
        let mut list = self.list.lock().unwrap();
        if list.len() >= MAX_OVERLAYS {
            return Err("too many overlays");
        }
        let id = loop {
            let n = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0);
            let id = format!("o{}", base36((n / 1000) as u64));
            if !list.iter().any(|o| o["id"] == id) {
                break id;
            }
        };
        let overlay = sanitize(&id, base, list.len() + 1)?;
        list.push(overlay.clone());
        self.save(&list);
        Ok(overlay)
    }

    pub fn update(&self, id: &str, config: Value) -> Result<Value, &'static str> {
        let mut list = self.list.lock().unwrap();
        let n = list.len();
        let slot = list
            .iter_mut()
            .find(|o| o["id"] == id)
            .ok_or("no such overlay")?;
        *slot = sanitize(id, config, n)?;
        let overlay = slot.clone();
        self.save(&list);
        Ok(overlay)
    }

    pub fn delete(&self, id: &str) -> Result<(), &'static str> {
        let mut list = self.list.lock().unwrap();
        if list.len() <= 1 {
            return Err("keep at least one overlay");
        }
        let before = list.len();
        list.retain(|o| o["id"] != id);
        if list.len() == before {
            return Err("no such overlay");
        }
        self.save(&list);
        Ok(())
    }

    /// Writes to a temporary file first so a crash never leaves half a file.
    fn save(&self, list: &[Value]) {
        let Some(path) = &self.path else { return };
        let text = match serde_json::to_string_pretty(&json!({ "overlays": list })) {
            Ok(t) => t,
            Err(e) => return log::error!("could not save overlays: {e}"),
        };
        if let Some(dir) = path.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        let tmp = path.with_extension("json.tmp");
        if let Err(e) = std::fs::write(&tmp, text).and_then(|_| std::fs::rename(&tmp, path)) {
            log::error!("could not save overlays to {}: {e}", path.display());
        }
    }
}

fn sanitize(id: &str, mut config: Value, number: usize) -> Result<Value, &'static str> {
    if !config.is_object() {
        return Err("overlay must be an object");
    }
    config["id"] = json!(id);
    let name: String = config
        .get("name")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|n| !n.is_empty())
        .map(|n| n.chars().take(60).collect())
        .unwrap_or_else(|| format!("Overlay {number}"));
    config["name"] = json!(name);
    let layout_ok = config
        .get("layout")
        .and_then(Value::as_str)
        .is_some_and(valid_id);
    if !layout_ok {
        config["layout"] = json!("osu");
    }
    if config.to_string().len() > MAX_BYTES {
        return Err("overlay is too big");
    }
    Ok(config)
}

fn base36(mut n: u64) -> String {
    const DIGITS: &[u8] = b"0123456789abcdefghijklmnopqrstuvwxyz";
    let mut out = Vec::new();
    loop {
        out.push(DIGITS[(n % 36) as usize]);
        n /= 36;
        if n == 0 {
            break;
        }
    }
    out.reverse();
    String::from_utf8(out).unwrap()
}
