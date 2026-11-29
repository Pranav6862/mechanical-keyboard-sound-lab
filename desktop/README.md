# Sound Lab — Desktop (system-wide keyboard sounds)

The Sound Lab app people download: pick a feel, and your keyboard sounds
like it **in every app and website on the computer** — while you type
anywhere, not just inside the window. Free, local, private.

- Built-in packs: Smooth, Tactile, Deep, Crisp, Cocoa Rain (CC0 recordings).
- Press and release sounds, rotating takes and gentle gain jitter so fast
  typing never sounds machine-gunned.
- Held-key auto-repeat stays silent, like the web app.
- The window shows the Sound Lab UI for choosing sounds and volume; it
  writes settings straight to the native engine (withGlobalTauri).
- Keys are processed **in memory only** — never logged, stored, or sent
  anywhere. No network access at all.

## Status (honest)

This scaffold is **not compiled yet** — this machine has no Rust toolchain.
The first `cargo` build on your machine may surface small fixes; the code
is kept minimal and standard on purpose. Audio rate-shifting per key role
(deeper Space, brighter modifiers) is planned; today every key uses the
chosen bank's takes with gain variation.

## Build (one-time setup)

1. Install Rust: https://rustup.rs
2. Prerequisites per platform (Tauri docs): macOS needs Xcode Command Line
   Tools; Windows needs WebView2 (preinstalled on Windows 10/11) and
   Visual Studio Build Tools with "Desktop development with C++".
3. From this folder:

```sh
npm install
npm run icon     # generates src-tauri/icons from ../app-icon.png
npm run build    # installers appear in src-tauri/target/release/bundle/
```

macOS first run: System Settings → Privacy & Security → **Input
Monitoring** → allow **Sound Lab**, then restart the app. This permission
is what makes listening to keys outside the window possible; the app only
listens, it never inserts or changes keys.

Windows: unsigned builds may show a SmartScreen warning (More info → Run
anyway). Code signing removes it.

## Privacy

- Opt-in by design: sounds can be paused (volume to zero) or quit entirely.
- No key logging, no history, no analytics, no network permissions.
- Settings live in the OS app-data folder (`settings.json`: volume, sound,
  enabled) — nothing else is stored.
