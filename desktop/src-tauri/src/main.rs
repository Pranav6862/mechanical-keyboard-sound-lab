#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use rdev::{listen, Event, EventType, Key};
use rodio::{Decoder, OutputStream, OutputStreamHandle, Sink};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs;
use std::io::BufReader;
use std::path::PathBuf;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Manager, State};

#[derive(Clone, Serialize, Deserialize)]
struct Settings {
    enabled: bool,
    volume: f32,
    sound: String,
}

impl Default for Settings {
    fn default() -> Self {
        Self { enabled: true, volume: 0.64, sound: "smooth".into() }
    }
}

/// (name, number of down takes, number of up takes) per bundled bank.
const BANKS: &[(&str, usize, usize)] = &[
    ("smooth", 6, 4),
    ("tactile", 6, 4),
    ("deep", 4, 4),
    ("crisp", 3, 3),
    ("rainy", 4, 3),
];

struct App {
    settings: Mutex<Settings>,
    pressed: Mutex<HashSet<String>>,
    take: AtomicUsize,
    sounds_dir: Mutex<PathBuf>,
    audio: Mutex<Option<OutputStreamHandle>>,
    _keep_alive: Mutex<Option<OutputStream>>,
}

impl App {
    fn counts(&self, sound: &str) -> (usize, usize) {
        BANKS.iter().find(|b| b.0 == sound).map(|b| (b.1, b.2)).unwrap_or((6, 4))
    }

    fn play(&self, down: bool) {
        let settings = match self.settings.lock() { Ok(s) => s.clone(), Err(_) => return };
        if !settings.enabled || settings.volume <= 0.001 { return; }
        let handle = {
            let guard = match self.audio.lock() { Ok(g) => g, Err(_) => return };
            match guard.as_ref() { Some(h) => h.clone(), None => return }
        };
        let (down_count, up_count) = self.counts(&settings.sound);
        let count = if down { down_count } else { up_count };
        if count == 0 { return; }
        let dir = match self.sounds_dir.lock() { Ok(d) => d.clone(), Err(_) => return };
        let n = self.take.fetch_add(1, Ordering::Relaxed);
        let path = if down {
            dir.join(&settings.sound).join(format!("down-{:02}.wav", n % count + 1))
        } else {
            dir.join(&settings.sound).join(format!("up-{:02}.wav", n % count + 1))
        };
        let Ok(file) = fs::File::open(&path) else { return };
        let Ok(source) = Decoder::new(BufReader::new(file)) else { return };
        if let Ok(sink) = Sink::try_new(&handle) {
            // Gentle take rotation and gain jitter keep fast typing from sounding machine-gunned.
            let jitter = 0.97 + 0.06 * (n % 7) as f32 / 6.0;
            sink.set_volume((settings.volume * jitter * if down { 1.0 } else { 0.7 }).clamp(0.0, 1.0));
            sink.append(source);
            sink.detach();
        }
    }
}

fn on_event(app: &App, event: &Event) {
    match event.event_type {
        EventType::KeyPress(key) => {
            let name = format!("{key:?}");
            let mut pressed = match app.pressed.lock() { Ok(p) => p, Err(_) => return };
            if !pressed.insert(name) { return; } // held-key auto-repeat stays silent
            drop(pressed);
            app.play(true);
        }
        EventType::KeyRelease(key) => {
            let name = format!("{key:?}");
            if let Ok(mut pressed) = app.pressed.lock() { pressed.remove(&name); }
            app.play(false);
        }
        _ => {}
    }
}

#[tauri::command]
fn get_settings(state: State<'_, Arc<App>>) -> Settings {
    let app: &Arc<App> = state.inner();
    app.settings.lock().map(|s| s.clone()).unwrap_or_default()
}

#[tauri::command]
fn set_settings(
    state: State<'_, Arc<App>>,
    handle: AppHandle,
    enabled: Option<bool>,
    volume: Option<f32>,
    sound: Option<String>,
) -> Settings {
    let app: &Arc<App> = state.inner();
    let next = {
        let mut guard = match app.settings.lock() { Ok(g) => g, Err(_) => return Settings::default() };
        if let Some(v) = enabled { guard.enabled = v; }
        if let Some(v) = volume { guard.volume = v.clamp(0.0, 1.0); }
        if let Some(v) = sound { if BANKS.iter().any(|b| b.0 == v) { guard.sound = v; } }
        guard.clone()
    };
    persist(&handle, &next);
    next
}

#[tauri::command]
fn preview_sound(state: State<'_, Arc<App>>, sound: Option<String>) {
    let app: &Arc<App> = state.inner();
    if let Some(s) = sound {
        if BANKS.iter().any(|b| b.0 == s) {
            if let Ok(mut guard) = app.settings.lock() { guard.sound = s; }
        }
    }
    app.play(true);
}

fn persist(handle: &AppHandle, settings: &Settings) {
    if let Ok(dir) = handle.path().app_data_dir() {
        let _ = fs::create_dir_all(&dir);
        if let Ok(bytes) = serde_json::to_vec(settings) {
            let _ = fs::write(dir.join("settings.json"), bytes);
        }
    }
}

fn main() {
    let state = Arc::new(App {
        settings: Mutex::new(Settings::default()),
        pressed: Mutex::new(HashSet::new()),
        take: AtomicUsize::new(0),
        sounds_dir: Mutex::new(PathBuf::new()),
        audio: Mutex::new(None),
        _keep_alive: Mutex::new(None),
    });
    tauri::Builder::default()
        .manage(state.clone())
        .invoke_handler(tauri::generate_handler![get_settings, set_settings, preview_sound])
        .setup(move |app| {
            let dir = app.path().resolve("resources/sounds", tauri::path::BaseDirectory::Resource)?;
            if let Ok((stream, handle)) = OutputStream::try_default() {
                if let Ok(mut guard) = state.audio.lock() { *guard = Some(handle); }
                if let Ok(mut guard) = state._keep_alive.lock() { *guard = Some(stream); }
            }
            let mut settings = Settings::default();
            if let Ok(data_dir) = app.path().app_data_dir() {
                if let Ok(bytes) = fs::read(data_dir.join("settings.json")) {
                    if let Ok(saved) = serde_json::from_slice::<Settings>(&bytes) { settings = saved; }
                }
            }
            if let Ok(mut guard) = state.settings.lock() { *guard = settings; }
            if let Ok(mut guard) = state.sounds_dir.lock() { *guard = dir; }
            let listener_state = state.clone();
            std::thread::spawn(move || {
                let callback = move |event: &Event| on_event(&listener_state, event);
                if listen(callback).is_err() {
                    eprintln!("Sound Lab: global key listener unavailable (grant the Input Monitoring / accessibility permission, then restart the app)");
                }
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Sound Lab");
}
