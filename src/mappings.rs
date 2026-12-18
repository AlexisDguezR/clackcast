//! Button setups made with "Set up buttons" in the Clackcast window: for one
//! controller model, which raw input is which guitar part. Saved to
//! `<config>/Clackcast/mappings.json`; the pages (web/mapping.js) apply them,
//! so the input thread never does extra work.
//!
//!   {"mappings": {"<device key>": {"name", "kind", "map": {"<source>": {"to", "from"?, "at"?}}}}}
//!
//! source = what the controller sends (pad:south, jbtn:3, jhat:0:up, axis:righty, jaxis:2)
//! to     = what it stands for (pad:south = green fret, axis:rightx = whammy, ...)
//! from/at = for an axis: its resting value and its value when fully pressed.

use std::collections::BTreeMap;
use std::path::PathBuf;
use std::sync::Mutex;

use serde_json::{Map, Value, json};

const MAX_DEVICES: usize = 64;
const MAX_ENTRIES: usize = 64;

pub struct Store {
    path: Option<PathBuf>,
    all: Mutex<BTreeMap<String, Value>>,
}

/// Device keys are made by the page from vendor/product ids and the name.
pub fn valid_key(key: &str) -> bool {
    !key.trim().is_empty() && key.len() <= 160 && !key.chars().any(char::is_control)
}

/// `pad:south`, `jhat:0:up`, `jaxis:2`... with only the prefixes we send.
fn valid_input(text: &str, prefixes: &[&str]) -> bool {
    let Some((kind, rest)) = text.split_once(':') else { return false };
    prefixes.contains(&kind)
        && !rest.is_empty()
        && rest.len() <= 32
        && rest.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == ':')
}

impl Store {
    pub fn load() -> Self {
        let path = dirs::config_dir().map(|d| d.join("Clackcast").join("mappings.json"));
        let mut all = BTreeMap::new();
        let saved = path
            .as_ref()
            .and_then(|p| std::fs::read_to_string(p).ok())
            .and_then(|text| match serde_json::from_str::<Value>(&text) {
                Ok(v) => Some(v),
                Err(e) => {
                    log::warn!("mappings.json is not valid JSON, starting fresh: {e}");
                    None
                }
            });
        if let Some(Value::Object(list)) = saved.and_then(|v| v.get("mappings").cloned()) {
            for (key, value) in list {
                if let (true, Ok(m)) = (valid_key(&key), sanitize(value)) {
                    all.insert(key, m);
                }
            }
        }
        Self { path, all: Mutex::new(all) }
    }

    pub fn all(&self) -> Value {
        json!(*self.all.lock().unwrap())
    }

    pub fn set(&self, key: &str, value: Value) -> Result<(), &'static str> {
        if !valid_key(key) {
            return Err("bad device key");
        }
        let mapping = sanitize(value)?;
        let mut all = self.all.lock().unwrap();
        if !all.contains_key(key) && all.len() >= MAX_DEVICES {
            return Err("too many button setups");
        }
        all.insert(key.to_string(), mapping);
        self.save(&all);
        Ok(())
    }

    pub fn delete(&self, key: &str) {
        let mut all = self.all.lock().unwrap();
        if all.remove(key).is_some() {
            self.save(&all);
        }
    }

    /// Writes to a temporary file first so a crash never leaves half a file.
    fn save(&self, all: &BTreeMap<String, Value>) {
        let Some(path) = &self.path else { return };
        let text = match serde_json::to_string_pretty(&json!({ "mappings": all })) {
            Ok(t) => t,
            Err(e) => return log::error!("could not save button setups: {e}"),
        };
        if let Some(dir) = path.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        let tmp = path.with_extension("json.tmp");
        if let Err(e) = std::fs::write(&tmp, text).and_then(|_| std::fs::rename(&tmp, path)) {
            log::error!("could not save button setups to {}: {e}", path.display());
        }
    }
}

/// Keeps only the fields we use, checked.
fn sanitize(value: Value) -> Result<Value, &'static str> {
    let name: String = value
        .get("name")
        .and_then(Value::as_str)
        .unwrap_or("")
        .chars()
        .filter(|c| !c.is_control())
        .take(80)
        .collect();
    let kind = value.get("kind").and_then(Value::as_str).filter(|k| valid_input(&format!("k:{k}"), &["k"]));
    let Some(Value::Object(entries)) = value.get("map") else { return Err("map must be an object") };
    if entries.len() > MAX_ENTRIES {
        return Err("too many buttons");
    }
    let mut map = Map::new();
    for (source, entry) in entries {
        let to = entry.get("to").and_then(Value::as_str).unwrap_or("");
        if !valid_input(source, &["pad", "axis", "jbtn", "jaxis", "jhat"]) || !valid_input(to, &["pad", "axis"]) {
            return Err("bad button");
        }
        let mut clean = Map::new();
        clean.insert("to".into(), json!(to));
        for field in ["from", "at"] {
            if let Some(v) = entry.get(field) {
                match v.as_f64() {
                    Some(n) if n.is_finite() && n.abs() <= 1.5 => {
                        clean.insert(field.into(), json!(n));
                    }
                    _ => return Err("bad axis range"),
                }
            }
        }
        map.insert(source.clone(), Value::Object(clean));
    }
    Ok(json!({ "name": name, "kind": kind.unwrap_or("guitar"), "map": map }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_good_entries_and_rejects_bad_ones() {
        let ok = sanitize(json!({
            "name": "Guitar", "kind": "guitar", "extra": 1,
            "map": {"jbtn:3": {"to": "pad:south", "junk": true}, "jaxis:2": {"to": "axis:rightx", "from": -1, "at": 1}}
        }))
        .unwrap();
        assert_eq!(ok["map"]["jbtn:3"], json!({"to": "pad:south"}));
        assert_eq!(ok["map"]["jaxis:2"]["at"], json!(1.0));
        assert!(ok.get("extra").is_none());
        assert!(sanitize(json!({"map": {"key:KeyA": {"to": "pad:south"}}})).is_err());
        assert!(sanitize(json!({"map": {"jbtn:1": {"to": "pad:south\"x"}}})).is_err());
        assert!(sanitize(json!({"map": {"jaxis:1": {"to": "axis:rightx", "at": 9}}})).is_err());
        assert!(valid_key("045e:028e Xbox 360 Guitar"));
        assert!(!valid_key("bad\nkey"));
    }
}
