mod autostart;
mod settings;

use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use serde::Serialize;
use settings::{PersistedSettings, PublicSettings, SettingsPatch, StoredPosition};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicU64, Ordering},
        Mutex,
    },
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tauri::{
    menu::{CheckMenuItemBuilder, Menu, MenuBuilder, MenuEvent, SubmenuBuilder},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    ActivationPolicy, AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, WebviewWindow,
    WindowEvent, Wry,
};

const TRAY_ID: &str = "boo-tray";
const INTERACTION_LOCK_MS: u64 = 30_000;
const HIT_RADIUS_X: f64 = 0.9;
const HIT_RADIUS_Y: f64 = 0.84;

const EMOTIONS: [(&str, &str); 15] = [
    ("idle", "Idle"),
    ("happy", "Happy"),
    ("excited", "Excited"),
    ("curious", "Curious"),
    ("surprised", "Surprised"),
    ("shy", "Shy"),
    ("sad", "Sad"),
    ("angry", "Angry"),
    ("sleepy", "Sleepy"),
    ("sleeping", "Sleeping"),
    ("laughing", "Laughing"),
    ("love", "Love"),
    ("confused", "Confused"),
    ("dizzy", "Dizzy"),
    ("mischievous", "Mischievous"),
];

#[derive(Clone, Debug)]
struct DragStart {
    cursor_x: f64,
    cursor_y: f64,
    window_x: i32,
    window_y: i32,
    scale: f64,
    moved: bool,
}

struct BooState {
    settings: Mutex<PersistedSettings>,
    emotion: Mutex<String>,
    drag: Mutex<Option<DragStart>>,
    interaction_until: AtomicU64,
    self_test: bool,
    self_test_dir: PathBuf,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct CursorPayload {
    x: f64,
    y: f64,
    inside: bool,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct EmotionPayload {
    emotion: String,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct VisibilityPayload {
    visible: bool,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct DesktopState {
    settings: PublicSettings,
    emotion: String,
    visible: bool,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct BootInfo {
    self_test: bool,
    app_version: String,
    autostart_available: bool,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let self_test = std::env::var("BOO_SELFTEST")
        .map(|value| value == "1" || value.eq_ignore_ascii_case("true"))
        .unwrap_or(false);

    let mut builder = tauri::Builder::default();
    if !self_test {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = app.emit("boo://visibility", VisibilityPayload { visible: true });
            }
        }));
    }

    builder
        .invoke_handler(tauri::generate_handler![
            get_state,
            get_boot_info,
            update_settings,
            set_emotion,
            report_emotion,
            show_menu,
            hide_menu,
            show_settings,
            hide_settings,
            set_visible,
            quit,
            begin_interaction,
            drag_to,
            end_interaction,
            move_main,
            selftest_save,
            selftest_complete
        ])
        .setup(move |app| {
            setup(app, self_test)?;
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Boo could not be started")
        .run(|app, event| {
            if matches!(event, tauri::RunEvent::Exit) {
                persist_current_position(app);
            }
        });
}

fn setup(app: &mut tauri::App, self_test: bool) -> Result<(), Box<dyn std::error::Error>> {
    prevent_app_nap();
    app.set_activation_policy(ActivationPolicy::Accessory);

    let mut stored = settings::load(app.handle());
    if autostart::available() {
        stored.launch_at_login = autostart::is_enabled();
    } else {
        stored.launch_at_login = false;
    }
    if self_test {
        stored.size = 180;
        stored.intensity = 1.0;
        stored.always_on_top = true;
        stored.auto_sleep = false;
    }
    let stored = stored.normalised();

    let self_test_dir = std::env::var("BOO_SELFTEST_DIR")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("/tmp/boo-selftest"));
    if self_test {
        let _ = fs::create_dir_all(&self_test_dir);
    }

    app.manage(BooState {
        settings: Mutex::new(stored.clone()),
        emotion: Mutex::new("idle".into()),
        drag: Mutex::new(None),
        interaction_until: AtomicU64::new(0),
        self_test,
        self_test_dir,
    });

    #[cfg(debug_assertions)]
    maybe_run_autostart_test();

    if let Some(main) = app.get_webview_window("main") {
        #[cfg(target_os = "macos")]
        {
            configure_webview_scheduling(&main);
            make_window_transparent(&main);
        }
        apply_window_size(&main, stored.size);
        if let Some(position) = stored.position.as_ref() {
            let _ = main.set_position(PhysicalPosition::new(position.x, position.y));
            clamp_and_place(&app.handle(), &main);
        } else {
            let _ = center_on_current_monitor(&app.handle(), &main);
        }
        let _ = main.set_always_on_top(stored.always_on_top);
        let _ = main.set_ignore_cursor_events(false);
        let _ = main.show();
    }

    let app_handle = app.handle().clone();
    if let Some(menu) = app.get_webview_window("menu") {
        #[cfg(target_os = "macos")]
        make_window_transparent(&menu);
        let _ = menu.hide();
        let menu_for_event = menu.clone();
        menu.on_window_event(move |event| {
            if let WindowEvent::Focused(false) = event {
                if menu_for_event.is_visible().unwrap_or(false) {
                    let _ = menu_for_event.hide();
                }
            }
        });
    }
    if let Some(settings_window) = app.get_webview_window("settings") {
        #[cfg(target_os = "macos")]
        make_window_transparent(&settings_window);
        let _ = settings_window.hide();
    }

    let public = stored.public();
    let visible = app
        .get_webview_window("main")
        .and_then(|window| window.is_visible().ok())
        .unwrap_or(true);
    let menu = build_tray_menu(&app_handle, &public, visible)?;
    let _tray = TrayIconBuilder::with_id(TRAY_ID)
        .icon_templated(tauri::include_image!("icons/tray.png"))
        .tooltip("Boo")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(on_tray_menu_event)
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                toggle_visibility(tray.app_handle());
            }
        })
        .build(app)?;

    if !self_test {
        if let Err(error) = settings::save(&app_handle, &stored) {
            eprintln!("[boo] {error}");
        }
    }

    start_cursor_tracking(app_handle.clone());

    eprintln!(
        "[boo] ready (self-test: {}, launch-at-login available: {})",
        self_test,
        autostart::available()
    );
    Ok(())
}

/// Boo is a live desktop character: it must keep drawing even while another app
/// is frontmost. Without an activity assertion macOS App Nap will suspend the
/// WebKit content process after a short while in the background. Leaking the
/// activity token keeps it alive for the entire process lifetime.
#[cfg(target_os = "macos")]
fn prevent_app_nap() {
    use objc2_foundation::{NSActivityOptions, NSProcessInfo, NSString};
    let process = NSProcessInfo::processInfo();
    let reason = NSString::from_str("Boo is a live desktop companion");
    let activity = process.beginActivityWithOptions_reason(
        NSActivityOptions::UserInitiatedAllowingIdleSystemSleep,
        &reason,
    );
    std::mem::forget(activity);
}

#[cfg(not(target_os = "macos"))]
fn prevent_app_nap() {}

/// The 3D canvas is transparent, but a WKWebView can still paint its default
/// opaque backing colour. On a frameless desktop pet that shows up as a visible
/// light rectangle around the character. Clear both the NSWindow and the WKWebView
/// backing explicitly.
#[cfg(target_os = "macos")]
fn make_window_transparent(window: &WebviewWindow) {
    if let Ok(ns_window_ptr) = window.ns_window() {
        unsafe {
            use objc2_app_kit::{NSColor, NSWindow};
            let ns_window = &*(ns_window_ptr as *const NSWindow);
            ns_window.setOpaque(false);
            ns_window.setBackgroundColor(Some(&NSColor::clearColor()));
            ns_window.setHasShadow(false);
        }
    }

    let _ = window.with_webview(|webview| unsafe {
        use objc2::msg_send;
        use objc2_foundation::{NSNumber, NSString};
        use objc2_web_kit::WKWebView;

        let wk_webview: &WKWebView = &*webview.inner().cast();
        // WKWebView exposes this private KVC key on macOS; it is the standard
        // way to stop the web view from drawing an opaque page background.
        let key = NSString::from_str("drawsBackground");
        let value = NSNumber::numberWithBool(false);
        let _: () = msg_send![wk_webview, setValue: &*value, forKey: &*key];
    });
}

/// WebKit treats a covered/inactive window's page as hidden and can suspend its
/// content process. That is correct for a browser tab, but fatal for a pet that
/// must keep floating while you work in another app. Disable both the inactive
/// scheduling policy and WebKit's window-occlusion heuristic.
#[cfg(target_os = "macos")]
fn configure_webview_scheduling(window: &WebviewWindow) {
    let _ = window.with_webview(|webview| unsafe {
        use objc2::sel;
        use objc2_foundation::NSObjectProtocol;
        use objc2_web_kit::{WKInactiveSchedulingPolicy, WKWebView};

        let wk_webview: &WKWebView = &*webview.inner().cast();
        let configuration = wk_webview.configuration();
        let preferences = configuration.preferences();
        preferences.setInactiveSchedulingPolicy(WKInactiveSchedulingPolicy::None);

        let occlusion_selector = sel!(_setWindowOcclusionDetectionEnabled:);
        if wk_webview.respondsToSelector(occlusion_selector) {
            let _: () = objc2::msg_send![wk_webview, _setWindowOcclusionDetectionEnabled: false];
        }
    });
}

/// Developer-only smoke test for the LaunchAgent written by "Launch at login".
/// Run the debug binary from inside a synthetic .app bundle with
/// BOO_TEST_AUTOSTART=1 to exercise the real bundle-path code.
#[cfg(debug_assertions)]
fn maybe_run_autostart_test() {
    if std::env::var("BOO_TEST_AUTOSTART")
        .map(|value| value == "1")
        .unwrap_or(false)
    {
        let available = autostart::available();
        let set_result = autostart::set_enabled(true);
        let is_on = autostart::is_enabled();
        let keep = std::env::var("BOO_TEST_AUTOSTART_KEEP")
            .map(|value| value == "1")
            .unwrap_or(false);
        eprintln!(
            "[boo] autostart test available={available} set_ok={} enabled={is_on} keep={keep}",
            set_result.is_ok()
        );
        if !keep {
            let _ = autostart::set_enabled(false);
        }
    }
}

// ───────────────────────── Commands ─────────────────────────

#[tauri::command]
fn get_state(app: AppHandle) -> Result<DesktopState, String> {
    let state = app.state::<BooState>();
    let settings = state.settings.lock().unwrap().public();
    let emotion = state.emotion.lock().unwrap().clone();
    let visible = app
        .get_webview_window("main")
        .and_then(|window| window.is_visible().ok())
        .unwrap_or(true);
    Ok(DesktopState {
        settings,
        emotion,
        visible,
    })
}

#[tauri::command]
fn get_boot_info(app: AppHandle) -> Result<BootInfo, String> {
    let state = app.state::<BooState>();
    Ok(BootInfo {
        self_test: state.self_test,
        app_version: app.package_info().version.to_string(),
        autostart_available: autostart::available(),
    })
}

#[tauri::command]
fn update_settings(
    app: AppHandle,
    state: tauri::State<'_, BooState>,
    patch: SettingsPatch,
) -> Result<PublicSettings, String> {
    apply_settings_patch(&app, &state, patch)
}

#[tauri::command]
fn set_emotion(app: AppHandle, state: tauri::State<'_, BooState>, emotion: String) -> Result<(), String> {
    if !EMOTIONS.iter().any(|(id, _)| *id == emotion) {
        return Err(format!("unknown emotion: {emotion}"));
    }
    *state.emotion.lock().unwrap() = emotion.clone();
    let _ = app.emit(
        "boo://emotion",
        EmotionPayload {
            emotion: emotion.clone(),
        },
    );
    Ok(())
}

#[tauri::command]
fn report_emotion(
    app: AppHandle,
    state: tauri::State<'_, BooState>,
    emotion: String,
) -> Result<(), String> {
    if !EMOTIONS.iter().any(|(id, _)| *id == emotion) {
        return Err("unknown emotion".into());
    }
    *state.emotion.lock().unwrap() = emotion.clone();
    let payload = EmotionPayload { emotion };
    // The main window already knows what it is feeling. Only the UI windows need
    // the echo, which also avoids any feedback loop into the controller.
    for label in ["menu", "settings"] {
        let _ = app.emit_to(label, "boo://emotion", payload.clone());
    }
    Ok(())
}

#[tauri::command]
fn show_menu(app: AppHandle) -> Result<(), String> {
    let Some(menu) = app.get_webview_window("menu") else {
        return Err("menu window is unavailable".into());
    };
    if menu.is_visible().unwrap_or(false) {
        let _ = menu.hide();
        return Ok(());
    }
    hide_window(&app, "settings");

    let cursor = app
        .cursor_position()
        .map_err(|e| format!("could not read the cursor: {e}"))?;
    let monitor = monitor_at_point(&app, cursor.x, cursor.y)
        .or_else(|| app.primary_monitor().ok().flatten());
    let Some(monitor) = monitor else {
        let _ = menu.show();
        let _ = menu.set_focus();
        return Ok(());
    };

    let work = monitor.work_area();
    let scale = monitor.scale_factor();
    let menu_size = menu
        .outer_size()
        .unwrap_or_else(|_| tauri::PhysicalSize::new((288.0 * scale) as u32, (404.0 * scale) as u32));
    let margin = (10.0 * scale) as i32;
    let mut x = cursor.x.round() as i32 + margin;
    let mut y = cursor.y.round() as i32 + margin;

    let left = work.position.x + margin;
    let top = work.position.y + margin;
    let right = work.position.x + work.size.width as i32 - menu_size.width as i32 - margin;
    let bottom = work.position.y + work.size.height as i32 - menu_size.height as i32 - margin;

    if x > right {
        x = cursor.x.round() as i32 - menu_size.width as i32 - margin;
    }
    if y > bottom {
        y = cursor.y.round() as i32 - menu_size.height as i32 - margin;
    }
    x = x.clamp(left.min(right), right.max(left));
    y = y.clamp(top.min(bottom), bottom.max(top));

    let _ = menu.set_position(PhysicalPosition::new(x, y));
    let _ = menu.show();
    let _ = menu.set_focus();
    #[cfg(debug_assertions)]
    eprintln!("[boo] context menu opened at ({x}, {y})");
    Ok(())
}

#[tauri::command]
fn hide_menu(app: AppHandle) -> Result<(), String> {
    hide_window(&app, "menu");
    Ok(())
}

#[tauri::command]
fn show_settings(app: AppHandle) -> Result<(), String> {
    hide_window(&app, "menu");
    let Some(settings_window) = app.get_webview_window("settings") else {
        return Err("settings window is unavailable".into());
    };
    center_on_window_monitor(&app, &settings_window);
    let _ = settings_window.set_always_on_top(true);
    let _ = settings_window.show();
    let _ = settings_window.set_focus();
    Ok(())
}

#[tauri::command]
fn hide_settings(app: AppHandle) -> Result<(), String> {
    hide_window(&app, "settings");
    if let Some(window) = app.get_webview_window("settings") {
        let _ = window.set_always_on_top(false);
    }
    Ok(())
}

#[tauri::command]
fn set_visible(app: AppHandle, visible: bool) -> Result<(), String> {
    let Some(window) = app.get_webview_window("main") else {
        return Err("main window is unavailable".into());
    };
    if visible {
        let settings = app.state::<BooState>().settings.lock().unwrap().clone();
        let _ = window.set_always_on_top(settings.always_on_top);
        let _ = window.show();
    } else {
        hide_window(&app, "menu");
        let _ = window.hide();
    }
    let _ = app.emit("boo://visibility", VisibilityPayload { visible });
    refresh_tray(&app);
    Ok(())
}

#[tauri::command]
fn quit(app: AppHandle) -> Result<(), String> {
    persist_current_position(&app);
    app.exit(0);
    Ok(())
}

#[tauri::command(rename_all = "camelCase")]
fn begin_interaction(
    app: AppHandle,
    state: tauri::State<'_, BooState>,
    screen_x: f64,
    screen_y: f64,
) -> Result<(), String> {
    let Some(window) = app.get_webview_window("main") else {
        return Err("main window is unavailable".into());
    };
    let position = window.outer_position().map_err(|e| e.to_string())?;
    let scale = window.scale_factor().unwrap_or(1.0);
    let native = window.cursor_position().ok();
    let cursor_x = native.as_ref().map(|c| c.x).unwrap_or(screen_x * scale);
    let cursor_y = native.as_ref().map(|c| c.y).unwrap_or(screen_y * scale);

    *state.drag.lock().unwrap() = Some(DragStart {
        cursor_x,
        cursor_y,
        window_x: position.x,
        window_y: position.y,
        scale,
        moved: false,
    });
    state
        .interaction_until
        .store(now_ms() + INTERACTION_LOCK_MS, Ordering::Relaxed);
    #[cfg(debug_assertions)]
    eprintln!("[boo] interaction begin at ({screen_x:.0}, {screen_y:.0})");
    Ok(())
}

#[tauri::command(rename_all = "camelCase")]
fn drag_to(
    app: AppHandle,
    state: tauri::State<'_, BooState>,
    screen_x: f64,
    screen_y: f64,
) -> Result<(), String> {
    let Some(window) = app.get_webview_window("main") else {
        return Ok(());
    };
    let native = window.cursor_position().ok();
    let mut drag_guard = state.drag.lock().unwrap();
    let Some(drag) = drag_guard.as_mut() else {
        return Ok(());
    };
    let cursor_x = native.as_ref().map(|c| c.x).unwrap_or(screen_x * drag.scale);
    let cursor_y = native.as_ref().map(|c| c.y).unwrap_or(screen_y * drag.scale);
    let dx = cursor_x - drag.cursor_x;
    let dy = cursor_y - drag.cursor_y;
    if dx.abs() > 0.6 || dy.abs() > 0.6 {
        drag.moved = true;
    }
    let x = (drag.window_x as f64 + dx).round() as i32;
    let y = (drag.window_y as f64 + dy).round() as i32;
    let _ = window.set_position(PhysicalPosition::new(x, y));
    drop(drag_guard);
    state
        .interaction_until
        .store(now_ms() + INTERACTION_LOCK_MS, Ordering::Relaxed);
    Ok(())
}

#[tauri::command]
fn end_interaction(app: AppHandle, state: tauri::State<'_, BooState>) -> Result<(), String> {
    let drag = state.drag.lock().unwrap().take();
    state.interaction_until.store(0, Ordering::Relaxed);
    #[cfg(debug_assertions)]
    eprintln!(
        "[boo] interaction end (moved: {})",
        drag.as_ref().map(|drag| drag.moved).unwrap_or(false)
    );
    if let Some(drag) = drag {
        if drag.moved {
            if let Some(window) = app.get_webview_window("main") {
                clamp_and_place(&app, &window);
                persist_current_position(&app);
            }
        }
    }
    Ok(())
}

#[tauri::command]
fn move_main(app: AppHandle, mode: String) -> Result<(), String> {
    let Some(window) = app.get_webview_window("main") else {
        return Err("main window is unavailable".into());
    };
    hide_window(&app, "menu");
    match mode.as_str() {
        "center" => {
            center_on_current_monitor(&app, &window);
        }
        "cursor" => {
            let cursor = app.cursor_position().map_err(|e| e.to_string())?;
            let monitor = monitor_at_point(&app, cursor.x, cursor.y)
                .or_else(|| app.primary_monitor().ok().flatten());
            if let Some(monitor) = monitor {
                let size = window.outer_size().unwrap_or_default();
                let x = cursor.x.round() as i32 - size.width as i32 / 2;
                let y = cursor.y.round() as i32 - size.height as i32 / 2;
                let clamped = clamp_to_work_area(&monitor, x, y, size.width as i32, size.height as i32);
                let _ = window.set_position(clamped);
            }
        }
        other => return Err(format!("unknown position mode: {other}")),
    }
    persist_current_position(&app);
    Ok(())
}

#[tauri::command(rename_all = "camelCase")]
fn selftest_save(
    state: tauri::State<'_, BooState>,
    file_name: String,
    data_url: String,
    report: String,
) -> Result<(), String> {
    if !state.self_test {
        return Err("self-test is disabled".into());
    }
    let safe_name = Path::new(&file_name)
        .file_name()
        .and_then(|name| name.to_str())
        .filter(|name| name.ends_with(".png"))
        .ok_or_else(|| "invalid snapshot name".to_string())?;
    let encoded = data_url
        .split_once(',')
        .map(|(_, rest)| rest)
        .ok_or_else(|| "invalid data URL".to_string())?;
    let bytes = BASE64
        .decode(encoded)
        .map_err(|e| format!("could not decode snapshot: {e}"))?;
    fs::create_dir_all(&state.self_test_dir).map_err(|e| e.to_string())?;
    fs::write(state.self_test_dir.join(safe_name), bytes).map_err(|e| e.to_string())?;
    let report_path = state
        .self_test_dir
        .join(safe_name.trim_end_matches(".png").to_string() + ".json");
    fs::write(report_path, report).map_err(|e| e.to_string())?;
    eprintln!("[boo] self-test snapshot {safe_name}");
    Ok(())
}

#[tauri::command]
fn selftest_complete(app: AppHandle, state: tauri::State<'_, BooState>, summary: String) -> Result<(), String> {
    if !state.self_test {
        return Err("self-test is disabled".into());
    }
    let dir = state.self_test_dir.clone();
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    fs::write(dir.join("summary.json"), summary).map_err(|e| e.to_string())?;
    persist_current_position(&app);
    let handle = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(400));
        handle.exit(0);
    });
    Ok(())
}

// ───────────────────────── Settings ─────────────────────────

fn apply_settings_patch(
    app: &AppHandle,
    state: &tauri::State<'_, BooState>,
    patch: SettingsPatch,
) -> Result<PublicSettings, String> {
    let previous = state.settings.lock().unwrap().clone();
    let mut next = previous.clone();
    patch.apply(&mut next);
    let next = next.normalised();

    if next.launch_at_login != previous.launch_at_login {
        autostart::set_enabled(next.launch_at_login)?;
    }

    if let Some(window) = app.get_webview_window("main") {
        if next.size != previous.size {
            apply_window_size(&window, next.size);
        }
        if next.always_on_top != previous.always_on_top {
            let _ = window.set_always_on_top(next.always_on_top);
        }
        if next.size != previous.size || next.always_on_top != previous.always_on_top {
            clamp_and_place(app, &window);
        }
    }

    let mut next = next;
    if let Some(window) = app.get_webview_window("main") {
        if let Ok(position) = window.outer_position() {
            next.position = Some(StoredPosition {
                x: position.x,
                y: position.y,
            });
        }
    }

    *state.settings.lock().unwrap() = next.clone();

    if let Err(error) = settings::save(app, &next) {
        eprintln!("[boo] {error}");
    }
    let public = next.public();
    let _ = app.emit("boo://settings", public.clone());

    if next.launch_at_login != previous.launch_at_login
        || next.always_on_top != previous.always_on_top
    {
        refresh_tray(app);
    }
    Ok(public)
}

fn apply_window_size(window: &WebviewWindow, width: u32) {
    let (width, height) = settings::window_size(width);
    let _ = window.set_resizable(true);
    let _ = window.set_size(LogicalSize::new(width as f64, height as f64));
    let _ = window.set_resizable(false);
}

// ───────────────────────── Positioning ─────────────────────────

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}

fn clamp_to_work_area(
    monitor: &tauri::Monitor,
    x: i32,
    y: i32,
    width: i32,
    height: i32,
) -> PhysicalPosition<i32> {
    let work = monitor.work_area();
    let min_x = work.position.x + 4;
    let min_y = work.position.y + 4;
    let max_x = work.position.x + work.size.width as i32 - width - 4;
    let max_y = work.position.y + work.size.height as i32 - height - 4;
    PhysicalPosition::new(
        x.clamp(min_x.min(max_x), max_x.max(min_x)),
        y.clamp(min_y.min(max_y), max_y.max(min_y)),
    )
}

fn monitor_at_point(app: &AppHandle, x: f64, y: f64) -> Option<tauri::Monitor> {
    let monitors = app.available_monitors().ok()?;
    monitors.into_iter().find(|monitor| {
        let area = monitor.work_area();
        x >= area.position.x as f64
            && x < (area.position.x + area.size.width as i32) as f64
            && y >= area.position.y as f64
            && y < (area.position.y + area.size.height as i32) as f64
    })
}

fn monitor_for_rect(app: &AppHandle, window: &WebviewWindow) -> Option<tauri::Monitor> {
    if let Ok(Some(monitor)) = window.current_monitor() {
        return Some(monitor);
    }
    if let Ok(position) = window.outer_position() {
        if let Some(monitor) = monitor_at_point(app, position.x as f64 + 1.0, position.y as f64 + 1.0) {
            return Some(monitor);
        }
    }
    app.primary_monitor().ok().flatten()
}

fn center_on_current_monitor(app: &AppHandle, window: &WebviewWindow) {
    let Some(monitor) = monitor_for_rect(app, window) else {
        let _ = window.center();
        return;
    };
    let work = monitor.work_area();
    let size = window.outer_size().unwrap_or_default();
    let x = work.position.x + (work.size.width as i32 - size.width as i32) / 2;
    let y = work.position.y + (work.size.height as i32 - size.height as i32) / 2;
    let clamped = clamp_to_work_area(&monitor, x, y, size.width as i32, size.height as i32);
    let _ = window.set_position(clamped);
}

fn center_on_window_monitor(app: &AppHandle, window: &WebviewWindow) {
    let main = app.get_webview_window("main");
    let monitor = main
        .as_ref()
        .and_then(|main| monitor_for_rect(app, main))
        .or_else(|| app.primary_monitor().ok().flatten());
    let Some(monitor) = monitor else {
        let _ = window.center();
        return;
    };
    let work = monitor.work_area();
    let size = window.outer_size().unwrap_or_default();
    let x = work.position.x + (work.size.width as i32 - size.width as i32) / 2;
    let y = work.position.y + (work.size.height as i32 - size.height as i32) / 2;
    let clamped = clamp_to_work_area(&monitor, x, y, size.width as i32, size.height as i32);
    let _ = window.set_position(clamped);
}

fn clamp_and_place(app: &AppHandle, window: &WebviewWindow) {
    let Ok(position) = window.outer_position() else {
        return;
    };
    let Some(monitor) = monitor_for_rect(app, window) else {
        return;
    };
    let size = window.outer_size().unwrap_or_default();
    let clamped = clamp_to_work_area(
        &monitor,
        position.x,
        position.y,
        size.width as i32,
        size.height as i32,
    );
    if clamped.x != position.x || clamped.y != position.y {
        let _ = window.set_position(clamped);
    }
}

fn persist_current_position(app: &AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let Ok(position) = window.outer_position() else {
        return;
    };
    let state = app.state::<BooState>();
    let snapshot = {
        let mut settings = state.settings.lock().unwrap();
        let next = Some(StoredPosition {
            x: position.x,
            y: position.y,
        });
        if settings.position == next {
            None
        } else {
            settings.position = next;
            Some(settings.clone())
        }
    };
    if let Some(settings) = snapshot {
        if let Err(error) = settings::save(app, &settings) {
            eprintln!("[boo] {error}");
        }
    }
}

// ───────────────────────── Visibility & tray ─────────────────────────

fn hide_window(app: &AppHandle, label: &str) {
    if let Some(window) = app.get_webview_window(label) {
        let _ = window.hide();
    }
}

fn toggle_visibility(app: &AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let visible = window.is_visible().unwrap_or(true);
    if visible {
        hide_window(app, "menu");
        let _ = window.hide();
        let _ = app.emit("boo://visibility", VisibilityPayload { visible: false });
    } else {
        let settings = app.state::<BooState>().settings.lock().unwrap().clone();
        let _ = window.set_always_on_top(settings.always_on_top);
        let _ = window.show();
        let _ = app.emit("boo://visibility", VisibilityPayload { visible: true });
    }
    refresh_tray(app);
}

fn build_tray_menu(
    app: &AppHandle,
    settings: &PublicSettings,
    visible: bool,
) -> tauri::Result<Menu<Wry>> {
    let mut moods = SubmenuBuilder::new(app, "Change Mood");
    for (id, label) in EMOTIONS {
        moods = moods.text(format!("emotion:{id}"), label);
    }
    let moods = moods.build()?;

    let always_on_top = CheckMenuItemBuilder::with_id("always_on_top", "Always on Top")
        .checked(settings.always_on_top)
        .build(app)?;
    let launch_at_login = CheckMenuItemBuilder::with_id("launch_at_login", "Launch at Login")
        .checked(settings.launch_at_login)
        .build(app)?;

    MenuBuilder::new(app)
        .text("toggle_visible", if visible { "Hide Boo" } else { "Show Boo" })
        .item(&moods)
        .separator()
        .text("move_center", "Center on Screen")
        .text("move_cursor", "Come to Cursor")
        .separator()
        .item(&always_on_top)
        .item(&launch_at_login)
        .separator()
        .text("settings", "Settings…")
        .text("quit", "Quit Boo")
        .build()
}

fn refresh_tray(app: &AppHandle) {
    let (settings, visible) = {
        let state = app.state::<BooState>();
        let settings = state.settings.lock().unwrap().public();
        let visible = app
            .get_webview_window("main")
            .and_then(|window| window.is_visible().ok())
            .unwrap_or(true);
        (settings, visible)
    };
    if let Ok(menu) = build_tray_menu(app, &settings, visible) {
        if let Some(tray) = app.tray_by_id(TRAY_ID) {
            let _ = tray.set_menu(Some(menu));
        }
    }
}

fn on_tray_menu_event(app: &AppHandle, event: MenuEvent) {
    let id = event.id().as_ref();
    match id {
        "toggle_visible" => toggle_visibility(app),
        "settings" => {
            let _ = show_settings(app.clone());
        }
        "quit" => {
            persist_current_position(app);
            app.exit(0);
        }
        "move_center" => {
            let _ = move_main(app.clone(), "center".into());
        }
        "move_cursor" => {
            let _ = move_main(app.clone(), "cursor".into());
        }
        "always_on_top" => {
            let current = app
                .state::<BooState>()
                .settings
                .lock()
                .unwrap()
                .always_on_top;
            let patch = SettingsPatch {
                always_on_top: Some(!current),
                ..Default::default()
            };
            if let Err(error) = apply_settings_patch(app, &app.state::<BooState>(), patch) {
                eprintln!("[boo] {error}");
            }
            refresh_tray(app);
        }
        "launch_at_login" => {
            let current = app
                .state::<BooState>()
                .settings
                .lock()
                .unwrap()
                .launch_at_login;
            let patch = SettingsPatch {
                launch_at_login: Some(!current),
                ..Default::default()
            };
            if let Err(error) = apply_settings_patch(app, &app.state::<BooState>(), patch) {
                eprintln!("[boo] {error}");
            }
            refresh_tray(app);
        }
        other if other.starts_with("emotion:") => {
            let emotion = other.trim_start_matches("emotion:");
            if let Ok(()) = set_emotion(app.clone(), app.state::<BooState>(), emotion.to_string()) {
                if let Some(window) = app.get_webview_window("main") {
                    if !window.is_visible().unwrap_or(false) {
                        let _ = window.show();
                        let _ = app.emit("boo://visibility", VisibilityPayload { visible: true });
                    }
                }
                refresh_tray(app);
            }
        }
        _ => {}
    }
}

// ───────────────────────── Cursor tracking ─────────────────────────

fn start_cursor_tracking(app: AppHandle) {
    std::thread::spawn(move || {
        let mut last_inside: Option<bool> = None;
        let mut last_ignore: Option<bool> = None;
        let mut last_payload: Option<(f64, f64, bool)> = None;

        loop {
            std::thread::sleep(Duration::from_millis(32));
            let Some(window) = app.get_webview_window("main") else {
                continue;
            };
            if !window.is_visible().unwrap_or(false) {
                continue;
            }
            let Ok(cursor) = window.cursor_position() else {
                continue;
            };
            let Ok(position) = window.inner_position() else {
                continue;
            };
            let Ok(size) = window.inner_size() else {
                continue;
            };
            if size.width == 0 || size.height == 0 {
                continue;
            }

            let nx = ((cursor.x - position.x as f64) / size.width as f64 - 0.5) * 2.0;
            let ny = (0.5 - (cursor.y - position.y as f64) / size.height as f64) * 2.0;

            let previous_inside = last_inside.unwrap_or(false);
            let expand = if previous_inside { 0.05 } else { 0.0 };
            let rx = HIT_RADIUS_X + expand;
            let ry = HIT_RADIUS_Y + expand;
            let inside = (nx / rx).powi(2) + (ny / ry).powi(2) <= 1.0;

            let state = app.state::<BooState>();
            let locked = state.interaction_until.load(Ordering::Relaxed) > now_ms();
            let interactive = inside || locked;
            last_inside = Some(inside);

            let ignore = !interactive;
            if last_ignore != Some(ignore) {
                if window.set_ignore_cursor_events(ignore).is_ok() {
                    last_ignore = Some(ignore);
                }
            }

            let changed = match last_payload {
                Some((px, py, p_inside)) => {
                    (px - nx).abs() > 0.002
                        || (py - ny).abs() > 0.002
                        || p_inside != inside
                }
                None => true,
            };
            if changed {
                let payload = CursorPayload {
                    x: nx,
                    y: ny,
                    inside,
                };
                let _ = app.emit_to("main", "boo://cursor", payload);
                last_payload = Some((nx, ny, inside));
            }
        }
    });
}
