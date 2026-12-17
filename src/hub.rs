//! The hub: every input source pushes events here, and every connected
//! overlay or settings page receives them over a WebSocket.
//!
//! Event format (one JSON object per message, `t` is the type):
//!   {"t":"key","code":"KeyZ","down":true}          keyboard, web `KeyboardEvent.code` names
//!   {"t":"mouse","btn":"left","down":true}         left/right/middle/back/forward/wheelup/wheeldown
//!   {"t":"pad","id":3,"btn":"south","down":true}   gamepad button, SDL standard names
//!   {"t":"axis","id":3,"axis":"leftx","v":-0.42}   gamepad axis, -1..1 (triggers 0..1)
//!   {"t":"jbtn","id":3,"btn":7,"down":true}        raw joystick button (devices SDL can't map)
//!   {"t":"jaxis","id":3,"axis":2,"v":0.5}          raw joystick axis
//!   {"t":"jhat","id":3,"hat":0,"v":1}              raw joystick hat bitmask (1 up, 2 right, 4 down, 8 left)
//!   {"t":"device","id":3,"connected":true,...}     controller plugged in / removed
//!   {"t":"status","name":"keyboard","value":"ok"}  capture status (e.g. missing permission)

use std::collections::BTreeMap;
use std::sync::{Arc, Mutex};

use serde_json::{Value, json};
use tokio::sync::broadcast;

pub struct Hub {
    tx: broadcast::Sender<Arc<str>>,
    devices: Mutex<BTreeMap<u32, Value>>,
    status: Mutex<BTreeMap<String, Value>>,
}

impl Hub {
    pub fn new() -> Arc<Self> {
        let (tx, _) = broadcast::channel(1024);
        Arc::new(Self {
            tx,
            devices: Mutex::default(),
            status: Mutex::default(),
        })
    }

    pub fn subscribe(&self) -> broadcast::Receiver<Arc<str>> {
        self.tx.subscribe()
    }

    /// Sends an event to every connected page. Costs nothing when no page is open.
    pub fn send(&self, event: Value) {
        if self.tx.receiver_count() > 0 {
            let _ = self.tx.send(event.to_string().into());
        }
    }

    pub fn key(&self, code: &str, down: bool) {
        self.send(json!({"t": "key", "code": code, "down": down}));
    }

    pub fn mouse(&self, btn: &str, down: bool) {
        self.send(json!({"t": "mouse", "btn": btn, "down": down}));
    }

    pub fn device_connected(&self, id: u32, info: Value) {
        let mut event = info;
        event["t"] = json!("device");
        event["id"] = json!(id);
        event["connected"] = json!(true);
        self.devices.lock().unwrap().insert(id, event.clone());
        self.send(event);
    }

    pub fn device_disconnected(&self, id: u32) {
        self.devices.lock().unwrap().remove(&id);
        self.send(json!({"t": "device", "id": id, "connected": false}));
    }

    pub fn set_status(&self, name: &str, value: Value) {
        self.status
            .lock()
            .unwrap()
            .insert(name.to_string(), value.clone());
        self.send(json!({"t": "status", "name": name, "value": value}));
    }

    /// First message a page receives: what is connected right now.
    pub fn hello(&self) -> String {
        let devices: Vec<Value> = self.devices.lock().unwrap().values().cloned().collect();
        let status = self.status.lock().unwrap().clone();
        json!({
            "t": "hello",
            "version": env!("CARGO_PKG_VERSION"),
            "devices": devices,
            "status": status,
        })
        .to_string()
    }
}
