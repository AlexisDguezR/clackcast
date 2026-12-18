//! In-app updater powered by tauri-plugin-updater (GitHub Releases latest.json).

use std::sync::{Arc, Mutex};

use serde::Serialize;
use serde_json::json;
use tauri::AppHandle;
use tauri_plugin_updater::{Update, UpdaterExt};

use crate::hub::Hub;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateState {
    pub status: &'static str,
    pub version: Option<String>,
    pub notes: Option<String>,
    pub error: Option<String>,
    pub downloaded: u64,
    pub total: Option<u64>,
}

impl Default for UpdateState {
    fn default() -> Self {
        Self {
            status: "idle",
            version: None,
            notes: None,
            error: None,
            downloaded: 0,
            total: None,
        }
    }
}

pub struct Updater {
    app: AppHandle,
    hub: Arc<Hub>,
    state: Mutex<UpdateState>,
    pending: Mutex<Option<Update>>,
}

impl Updater {
    pub fn new(app: AppHandle, hub: Arc<Hub>) -> Arc<Self> {
        Arc::new(Self {
            app,
            hub,
            state: Mutex::new(UpdateState::default()),
            pending: Mutex::new(None),
        })
    }

    pub fn state(&self) -> UpdateState {
        self.state.lock().unwrap().clone()
    }

    fn set_state(&self, next: UpdateState) {
        *self.state.lock().unwrap() = next.clone();
        self.hub.send(json!({ "t": "update", "update": next }));
    }

    pub async fn check(&self) -> UpdateState {
        {
            let cur = self.state.lock().unwrap();
            if cur.status == "checking" || cur.status == "downloading" {
                return cur.clone();
            }
        }
        self.set_state(UpdateState {
            status: "checking",
            ..Default::default()
        });

        let updater = match self.app.updater() {
            Ok(u) => u,
            Err(e) => {
                let s = UpdateState {
                    status: "error",
                    error: Some(e.to_string()),
                    ..Default::default()
                };
                self.set_state(s.clone());
                return s;
            }
        };

        match updater.check().await {
            Ok(Some(update)) => {
                let version = update.version.clone();
                let notes = update.body.clone();
                *self.pending.lock().unwrap() = Some(update);
                let s = UpdateState {
                    status: "available",
                    version: Some(version),
                    notes,
                    ..Default::default()
                };
                self.set_state(s.clone());
                s
            }
            Ok(None) => {
                *self.pending.lock().unwrap() = None;
                let s = UpdateState {
                    status: "up-to-date",
                    ..Default::default()
                };
                self.set_state(s.clone());
                s
            }
            Err(e) => {
                let s = UpdateState {
                    status: "error",
                    error: Some(e.to_string()),
                    ..Default::default()
                };
                self.set_state(s.clone());
                s
            }
        }
    }

    pub async fn install(&self) -> Result<(), String> {
        let update = self.pending.lock().unwrap().take();
        let Some(update) = update else {
            return Err("no pending update".into());
        };
        let version = update.version.clone();
        let notes = update.body.clone();
        self.set_state(UpdateState {
            status: "downloading",
            version: Some(version.clone()),
            notes: notes.clone(),
            downloaded: 0,
            total: None,
            error: None,
        });

        let mut downloaded: u64 = 0;
        let res = update
            .download_and_install(
                |chunk, total| {
                    downloaded += chunk as u64;
                    self.set_state(UpdateState {
                        status: "downloading",
                        version: Some(version.clone()),
                        notes: notes.clone(),
                        downloaded,
                        total,
                        error: None,
                    });
                },
                || {},
            )
            .await;

        match res {
            Ok(()) => {
                self.app.restart();
            }
            Err(e) => {
                let msg = e.to_string();
                self.set_state(UpdateState {
                    status: "error",
                    version: Some(version),
                    notes,
                    error: Some(msg.clone()),
                    ..Default::default()
                });
                Err(msg)
            }
        }
    }
}
