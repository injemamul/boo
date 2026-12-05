use serde::{Deserialize, Serialize};
use std::{fs, path::PathBuf};
use tauri::{AppHandle, Manager};

pub const MIN_WIDTH: u32 = 140;
pub const MAX_WIDTH: u32 = 300;
pub const ASPECT: f64 = 11.0 / 9.0;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct StoredPosition {
    pub x: i32,
    pub y: i32,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase", default)]
pub struct PersistedSettings {
    pub size: u32,
    pub intensity: f32,
    pub always_on_top: bool,
    pub launch_at_login: bool,
    pub auto_sleep: bool,
    pub position: Option<StoredPosition>,
}

impl Default for PersistedSettings {
    fn default() -> Self {
        Self {
            size: 180,
            intensity: 1.0,
            always_on_top: true,
            launch_at_login: false,
            auto_sleep: true,
            position: None,
        }
    }
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct PublicSettings {
    pub size: u32,
    pub intensity: f32,
    pub always_on_top: bool,
    pub launch_at_login: bool,
    pub auto_sleep: bool,
}

impl PersistedSettings {
    pub fn public(&self) -> PublicSettings {
        PublicSettings {
            size: self.size,
            intensity: self.intensity,
            always_on_top: self.always_on_top,
            launch_at_login: self.launch_at_login,
            auto_sleep: self.auto_sleep,
        }
    }

    pub fn normalised(mut self) -> Self {
        self.size = self.size.clamp(MIN_WIDTH, MAX_WIDTH);
        self.intensity = self.intensity.clamp(0.5, 1.6);
        self
    }
}

#[derive(Deserialize, Debug, Default, Clone)]
#[serde(rename_all = "camelCase")]
pub struct SettingsPatch {
    pub size: Option<u32>,
    pub intensity: Option<f32>,
    pub always_on_top: Option<bool>,
    pub launch_at_login: Option<bool>,
    pub auto_sleep: Option<bool>,
}

impl SettingsPatch {
    pub fn apply(&self, settings: &mut PersistedSettings) {
        if let Some(size) = self.size {
            settings.size = size;
        }
        if let Some(intensity) = self.intensity {
            settings.intensity = intensity;
        }
        if let Some(always_on_top) = self.always_on_top {
            settings.always_on_top = always_on_top;
        }
        if let Some(launch_at_login) = self.launch_at_login {
            settings.launch_at_login = launch_at_login;
        }
        if let Some(auto_sleep) = self.auto_sleep {
            settings.auto_sleep = auto_sleep;
        }
    }
}

pub fn window_size(width: u32) -> (u32, u32) {
    let width = width.clamp(MIN_WIDTH, MAX_WIDTH);
    let height = ((width as f64 * ASPECT).round() as u32).clamp(170, 392);
    (width, height)
}

pub fn settings_path(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|dir| dir.join("settings.json"))
}

pub fn load(app: &AppHandle) -> PersistedSettings {
    let Some(path) = settings_path(app) else {
        return PersistedSettings::default();
    };
    match fs::read_to_string(&path) {
        Ok(raw) => match serde_json::from_str::<PersistedSettings>(&raw) {
            Ok(settings) => settings.normalised(),
            Err(error) => {
                eprintln!("[boo] could not parse settings: {error}");
                PersistedSettings::default()
            }
        },
        Err(_) => PersistedSettings::default(),
    }
}

pub fn save(app: &AppHandle, settings: &PersistedSettings) -> Result<(), String> {
    let Some(path) = settings_path(app) else {
        return Err("could not locate the app config directory".into());
    };
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("could not create config directory: {e}"))?;
    }
    let serialized =
        serde_json::to_vec_pretty(settings).map_err(|e| format!("could not serialise settings: {e}"))?;
    let temporary = path.with_extension("json.tmp");
    fs::write(&temporary, serialized).map_err(|e| format!("could not write settings: {e}"))?;
    fs::rename(&temporary, &path).map_err(|e| format!("could not replace settings: {e}"))?;
    Ok(())
}
