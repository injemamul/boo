use std::{fs, path::PathBuf};

const LABEL: &str = "com.boo.ghost";

fn home_dir() -> Option<PathBuf> {
    std::env::var_os("HOME").map(PathBuf::from)
}

fn plist_path() -> Option<PathBuf> {
    home_dir().map(|home| home.join("Library/LaunchAgents").join(format!("{LABEL}.plist")))
}

/// Only the installed .app bundle can reliably be launched by launchd.
fn bundle_path() -> Option<PathBuf> {
    let executable = std::env::current_exe().ok()?;
    let app = executable.parent()?.parent()?.parent()?;
    if app.extension().and_then(|ext| ext.to_str()) == Some("app") {
        Some(app.to_path_buf())
    } else {
        None
    }
}

pub fn available() -> bool {
    bundle_path().is_some()
}

pub fn is_enabled() -> bool {
    plist_path().map(|path| path.exists()).unwrap_or(false)
}

/// Writes or removes a per-user LaunchAgent. The agent is loaded by launchd at
/// the next login; we deliberately do not bootstrap it now so that toggling the
/// setting cannot spawn a second copy of Boo.
pub fn set_enabled(enabled: bool) -> Result<(), String> {
    let path = plist_path().ok_or_else(|| "could not locate LaunchAgents".to_string())?;
    if !enabled {
        if path.exists() {
            fs::remove_file(&path).map_err(|e| format!("could not remove the login item: {e}"))?;
        }
        return Ok(());
    }

    let bundle = bundle_path().ok_or_else(|| {
        "Launch at login is available when Boo is installed as an app.".to_string()
    })?;

    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("could not create LaunchAgents: {e}"))?;
    }

    let mut dict = plist::Dictionary::new();
    dict.insert("Label".into(), plist::Value::String(LABEL.into()));
    dict.insert(
        "ProgramArguments".into(),
        plist::Value::Array(vec![
            plist::Value::String("/usr/bin/open".into()),
            plist::Value::String("-a".into()),
            plist::Value::String(bundle.to_string_lossy().into_owned()),
        ]),
    );
    dict.insert("RunAtLoad".into(), plist::Value::Boolean(true));
    dict.insert(
        "ProcessType".into(),
        plist::Value::String("Interactive".into()),
    );
    dict.insert(
        "LimitLoadToSessionType".into(),
        plist::Value::String("Aqua".into()),
    );

    plist::to_file_xml(&path, &dict).map_err(|e| format!("could not write the login item: {e}"))?;
    Ok(())
}
