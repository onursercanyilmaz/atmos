use serde::Serialize;
use std::sync::Mutex;
use std::time::Duration;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Emitter, LogicalPosition, LogicalSize, Manager, State, WebviewUrl, WebviewWindowBuilder, WindowEvent};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

struct ShortcutStateStore {
    current: Mutex<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct MonitorInfo {
    index: usize,
    label: String,
    name: String,
    width: u32,
    height: u32,
    taskbar_height: f64,
}

fn collect_monitors(app: &tauri::AppHandle) -> Vec<MonitorInfo> {
    let Ok(monitors) = app.available_monitors() else {
        return Vec::new();
    };
    monitors
        .into_iter()
        .enumerate()
        .map(|(index, m)| {
            let scale = m.scale_factor();
            let full_h = m.size().height as f64 / scale;
            let work_h = m.work_area().size.height as f64 / scale;
            let diff = (full_h - work_h).max(0.0);
            let taskbar_height = if diff > 4.0 && diff < 120.0 {
                diff
            } else {
                48.0
            };
            let name = m
                .name()
                .cloned()
                .unwrap_or_else(|| format!("Display {}", index + 1));
            MonitorInfo {
                index,
                label: format!("overlay-{}", index),
                name,
                width: (m.size().width as f64 / scale).round() as u32,
                height: full_h.round() as u32,
                taskbar_height,
            }
        })
        .collect()
}

fn sync_monitor_overlays(app: &tauri::AppHandle) -> Vec<MonitorInfo> {
    let Ok(monitors) = app.available_monitors() else {
        return Vec::new();
    };
    let count = monitors.len();

    // Close overlays for disconnected monitors
    for (label, win) in app.webview_windows() {
        if let Some(rest) = label.strip_prefix("overlay-") {
            if let Ok(idx) = rest.parse::<usize>() {
                if idx >= count {
                    let _ = win.close();
                }
            }
        }
    }

    // Create or reposition overlay windows for every connected monitor
    for (index, monitor) in monitors.into_iter().enumerate() {
        let label = format!("overlay-{}", index);
        let scale = monitor.scale_factor();
        let pos = monitor.position();
        let size = monitor.size();
        let lx = pos.x as f64 / scale;
        let ly = pos.y as f64 / scale;
        let lw = size.width as f64 / scale;
        let lh = size.height as f64 / scale;

        if let Some(existing) = app.get_webview_window(&label) {
            let _ = existing.set_position(LogicalPosition::new(lx, ly));
            let _ = existing.set_size(LogicalSize::new(lw, lh));
            let _ = existing.set_ignore_cursor_events(true);
            continue;
        }

        let builder = WebviewWindowBuilder::new(app, &label, WebviewUrl::App("index.html".into()))
            .title(format!("Atmos Overlay {}", index + 1))
            .transparent(true)
            .decorations(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .shadow(false)
            .focused(false)
            .resizable(false)
            .position(lx, ly)
            .inner_size(lw, lh);

        if let Ok(win) = builder.build() {
            let _ = win.set_ignore_cursor_events(true);
            let _ = win.show();
        }
    }

    collect_monitors(app)
}

#[tauri::command]
fn list_monitors(app: tauri::AppHandle) -> Vec<MonitorInfo> {
    collect_monitors(&app)
}

#[tauri::command]
fn refresh_monitors(app: tauri::AppHandle) -> Vec<MonitorInfo> {
    sync_monitor_overlays(&app)
}

#[tauri::command]
fn get_taskbar_height(app: tauri::AppHandle, index: Option<usize>) -> f64 {
    let monitors = collect_monitors(&app);
    if let Some(i) = index {
        if let Some(m) = monitors.get(i) {
            return m.taskbar_height;
        }
    }
    monitors.first().map(|m| m.taskbar_height).unwrap_or(48.0)
}

#[tauri::command]
fn set_layer_mode(app: tauri::AppHandle, mode: String) {
    for (label, w) in app.webview_windows() {
        if label.starts_with("overlay-") {
            if mode == "behind" {
                let _ = w.set_always_on_top(false);
                let _ = w.set_always_on_bottom(true);
            } else {
                let _ = w.set_always_on_bottom(false);
                let _ = w.set_always_on_top(true);
            }
        }
    }
}

#[tauri::command]
fn get_autostart() -> bool {
    #[cfg(target_os = "windows")]
    {
        let output = std::process::Command::new("reg")
            .args([
                "query",
                r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run",
                "/v",
                "Atmos",
            ])
            .output();
        return matches!(output, Ok(o) if o.status.success());
    }
    #[cfg(not(target_os = "windows"))]
    {
        false
    }
}

#[tauri::command]
fn set_autostart(enabled: bool) -> bool {
    #[cfg(target_os = "windows")]
    {
        let key = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";
        if enabled {
            if let Ok(exe) = std::env::current_exe() {
                let value = format!("\"{}\"", exe.display());
                let res = std::process::Command::new("reg")
                    .args(["add", key, "/v", "Atmos", "/t", "REG_SZ", "/d", &value, "/f"])
                    .output();
                return matches!(res, Ok(o) if o.status.success());
            }
            return false;
        } else {
            let _ = std::process::Command::new("reg")
                .args(["delete", key, "/v", "Atmos", "/f"])
                .output();
            return true;
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = enabled;
        false
    }
}

#[tauri::command]
fn set_toggle_shortcut(
    app: tauri::AppHandle,
    store: State<'_, ShortcutStateStore>,
    shortcut: String,
) -> Result<String, String> {
    let trimmed = shortcut.trim().to_string();
    if trimmed.is_empty() {
        return Err("Shortcut cannot be empty".to_string());
    }
    let parsed: Shortcut = trimmed
        .parse()
        .map_err(|e| format!("Invalid shortcut '{}': {}", trimmed, e))?;

    let gs = app.global_shortcut();
    let old_str = store.current.lock().unwrap().clone();
    if let Ok(old_sc) = old_str.parse::<Shortcut>() {
        let _ = gs.unregister(old_sc);
    }

    if let Err(e) = gs.register(parsed) {
        // Restore previous shortcut if new one fails
        if let Ok(old_sc) = old_str.parse::<Shortcut>() {
            let _ = gs.register(old_sc);
        }
        return Err(format!("Failed to register shortcut: {}", e));
    }

    *store.current.lock().unwrap() = trimmed.clone();
    Ok(trimmed)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let args: Vec<String> = std::env::args().collect();
    let is_screensaver = args.iter().any(|a| {
        let low = a.to_lowercase();
        low == "/s" || low == "--screensaver"
    });
    let is_config_only = args.iter().any(|a| a.to_lowercase().starts_with("/c"));

    let default_shortcut = "CommandOrControl+Shift+W".to_string();

    tauri::Builder::default()
        .manage(ShortcutStateStore {
            current: Mutex::new(default_shortcut.clone()),
        })
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        eprintln!("[atmos] hotkey pressed: {}", shortcut);
                        // Directly toggle overlay window visibility in Rust so it works
                        // reliably even when the control window is hidden or throttled.
                        let any_visible = app
                            .webview_windows()
                            .iter()
                            .filter(|(l, _)| l.starts_with("overlay-"))
                            .any(|(_, w)| w.is_visible().unwrap_or(false));
                        let show_next = !any_visible;
                        for (label, w) in app.webview_windows() {
                            if label.starts_with("overlay-") {
                                if show_next {
                                    let _ = w.show();
                                    let _ = w.set_ignore_cursor_events(true);
                                } else {
                                    let _ = w.hide();
                                }
                            }
                        }
                        let _ = app.emit(
                            "atmos://tray-action",
                            if show_next { "set_enabled:true" } else { "set_enabled:false" },
                        );
                    }
                })
                .build(),
        )
        .setup(move |app| {
            match default_shortcut.parse::<Shortcut>() {
                Ok(sc) => match app.global_shortcut().register(sc) {
                    Ok(()) => eprintln!("[atmos] registered global shortcut: {}", default_shortcut),
                    Err(e) => eprintln!(
                        "[atmos] ERROR: could not register global shortcut '{}': {}",
                        default_shortcut, e
                    ),
                },
                Err(e) => eprintln!("[atmos] ERROR: invalid default shortcut: {}", e),
            }
            let _ = sync_monitor_overlays(app.handle());

            if is_screensaver {
                if let Some(ctrl) = app.get_webview_window("control") {
                    let _ = ctrl.hide();
                }
                // Exit screensaver cleanly when cursor moves significantly after initial grace period
                let handle = app.handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(Duration::from_millis(1500));
                    let start = handle.cursor_position().ok();
                    loop {
                        std::thread::sleep(Duration::from_millis(120));
                        if let (Some(s), Ok(cur)) = (start, handle.cursor_position()) {
                            let dx = (cur.x - s.x).abs();
                            let dy = (cur.y - s.y).abs();
                            if dx > 14.0 || dy > 14.0 {
                                handle.exit(0);
                                break;
                            }
                        }
                    }
                });
                return Ok(());
            }

            if is_config_only {
                if let Some(ctrl) = app.get_webview_window("control") {
                    let _ = ctrl.show();
                    let _ = ctrl.set_focus();
                }
            }

            // Quick theme submenu inside system tray
            let t_rain = MenuItem::with_id(app, "theme:rain", "Midnight Rain", true, None::<&str>)?;
            let t_snow = MenuItem::with_id(app, "theme:snow", "Winter Snow", true, None::<&str>)?;
            let t_xmas = MenuItem::with_id(app, "theme:christmas", "Cozy Christmas", true, None::<&str>)?;
            let t_autumn = MenuItem::with_id(app, "theme:autumn", "Autumn Breeze", true, None::<&str>)?;
            let t_sakura = MenuItem::with_id(app, "theme:sakura", "Sakura", true, None::<&str>)?;
            let t_fire = MenuItem::with_id(app, "theme:fireflies", "Fireflies", true, None::<&str>)?;
            let themes_sub = Submenu::with_items(
                app,
                "Switch Theme",
                true,
                &[&t_rain, &t_snow, &t_xmas, &t_autumn, &t_sakura, &t_fire],
            )?;

            let show_item = MenuItem::with_id(app, "show", "Open Atmos", true, None::<&str>)?;
            let toggle_item =
                MenuItem::with_id(app, "toggle_overlay", "Pause / Resume", true, None::<&str>)?;
            let clear_snow_item =
                MenuItem::with_id(app, "clear_snow", "Clear Snow", true, None::<&str>)?;
            let refresh_item =
                MenuItem::with_id(app, "refresh_monitors", "Refresh Screens", true, None::<&str>)?;
            let sep = PredefinedMenuItem::separator(app)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;

            let menu = Menu::with_items(
                app,
                &[
                    &show_item,
                    &toggle_item,
                    &themes_sub,
                    &clear_snow_item,
                    &refresh_item,
                    &sep,
                    &quit_item,
                ],
            )?;

            let mut tray_builder = TrayIconBuilder::with_id("atmos-tray")
                .menu(&menu)
                .tooltip("Atmos — Desktop Weather Overlay")
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| {
                    let id = event.id.as_ref();
                    if let Some(theme) = id.strip_prefix("theme:") {
                        let _ = app.emit("atmos://tray-action", format!("theme:{}", theme));
                        return;
                    }
                    match id {
                        "show" => {
                            if let Some(w) = app.get_webview_window("control") {
                                let _ = w.show();
                                let _ = w.set_focus();
                            }
                        }
                        "toggle_overlay" => {
                            let any_visible = app
                                .webview_windows()
                                .iter()
                                .filter(|(l, _)| l.starts_with("overlay-"))
                                .any(|(_, w)| w.is_visible().unwrap_or(false));
                            for (label, w) in app.webview_windows() {
                                if label.starts_with("overlay-") {
                                    if any_visible {
                                        let _ = w.hide();
                                    } else {
                                        let _ = w.show();
                                        let _ = w.set_ignore_cursor_events(true);
                                    }
                                }
                            }
                        }
                        "clear_snow" => {
                            let _ = app.emit("atmos://clear-snow", ());
                        }
                        "refresh_monitors" => {
                            let _ = sync_monitor_overlays(app);
                            let _ = app.emit("atmos://tray-action", "refresh_monitors");
                        }
                        "quit" => {
                            app.exit(0);
                        }
                        _ => {}
                    }
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(w) = app.get_webview_window("control") {
                            if w.is_visible().unwrap_or(false) {
                                let _ = w.hide();
                            } else {
                                let _ = w.show();
                                let _ = w.set_focus();
                            }
                        }
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            let tray = tray_builder.build(app)?;
            app.manage(tray);

            // Broadcast OS cursor position (~30 Hz) to every visible click-through monitor overlay
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                let mut last_x = -9999.0_f64;
                let mut last_y = -9999.0_f64;
                loop {
                    std::thread::sleep(Duration::from_millis(33));
                    if let Ok(pos) = handle.cursor_position() {
                        if (pos.x - last_x).abs() <= 1.0 && (pos.y - last_y).abs() <= 1.0 {
                            continue;
                        }
                        last_x = pos.x;
                        last_y = pos.y;

                        for (label, overlay) in handle.webview_windows() {
                            if !label.starts_with("overlay-") {
                                continue;
                            }
                            if !overlay.is_visible().unwrap_or(false) {
                                continue;
                            }
                            let scale = overlay.scale_factor().unwrap_or(1.0);
                            let (ox, oy) = overlay
                                .outer_position()
                                .map(|p| (p.x as f64, p.y as f64))
                                .unwrap_or((0.0, 0.0));
                            let lx = (pos.x - ox) / scale;
                            let ly = (pos.y - oy) / scale;
                            let _ = overlay.emit("atmos://cursor", (lx, ly));
                        }
                    }
                }
            });

            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() == "control" {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    let _ = window.hide();
                    api.prevent_close();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            list_monitors,
            refresh_monitors,
            get_taskbar_height,
            set_layer_mode,
            get_autostart,
            set_autostart,
            set_toggle_shortcut
        ])
        .run(tauri::generate_context!())
        .expect("error while running Atmos");
}
