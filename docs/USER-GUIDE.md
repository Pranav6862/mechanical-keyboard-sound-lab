# Sound Lab — User Guide

Mechanical keyboard sounds for **Windows, macOS and Linux** — on the Sound
Lab website, and (with the Sound Lab app) **in every app and website on
your computer**: type anywhere, hear Sound Lab.

---

## 1. Sound Lab on the web (no install)

1. Open **https://pranav6862.github.io/mechanical-keyboard-sound-lab/**
2. Click **Click to start** and allow sound.
3. Pick a feel — try **Cocoa Rain** for a deep rainy gasket thock — and
   type on the page.
4. Optional: upload your own key sound (max 5 MB / 5 s). It stays on your
   device and is never uploaded anywhere.

The browser can only hear keys while the Sound Lab page is focused — that
is a browser security rule, not a missing feature. For sound **everywhere**,
use the Sound Lab app (next).

## 2. Sound Lab app — sounds in every app and website

The app is a small, free, open-source companion that listens to key presses
at the operating-system level and plays the chosen Sound Lab feel as you
type — in your editor, browser, chat, games, everywhere.

**Status:** source code is complete in [`desktop/`](../desktop/) and the
first public installers are being prepared on the
[Releases](../../releases) page. Until then you can build it yourself:

```sh
# one-time: install Rust from https://rustup.rs
cd desktop
npm install
npm run icon
npm run build
# installers appear in src-tauri/target/release/bundle/
```

### Using the app

1. Open Sound Lab. The window is the Sound Lab UI: choose a sound, set the
   volume with the dial.
2. Type anywhere. Press and release both sound; Space lands deeper,
   modifiers brighter; held keys do not machine-gun.
3. Close the window or quit the app and listening stops completely.

### macOS: the one permission you will approve

- On first run, macOS shows: *“Sound Lab would like to receive input
  events from your keyboard.”* Choose **Open System Settings** → toggle
  **Sound Lab** on under **Input Monitoring** → **restart the app**.
- If you missed the prompt: System Settings → Privacy & Security →
  **Input Monitoring** → enable Sound Lab → restart the app.
- This permission is **listen-only**: Sound Lab can never change, insert
  or block a single keystroke (that would be the separate Accessibility
  permission, which Sound Lab does not request). Revoke it anytime and the
  app simply stops hearing keys.
- On un-notarized early builds: if macOS says the app "cannot be opened",
  right-click the app → **Open** → Open once, or System Settings → Privacy
  & Security → **Open Anyway**. This prompt disappears once builds are
  signed and notarized.

### Windows: nothing special needed

- No permission prompt exists for key listening on Windows.
- Unsigned builds may show a **SmartScreen** note — click
  **More info → Run anyway**. This disappears once builds are code-signed.

### Linux

- Works on X11 sessions. On Wayland, desktop security may restrict global
  key listening; sound then works inside the app window only.

## Privacy

See [PRIVACY.md](../PRIVACY.md) for the plain-English policy. Summary:
keys are read in memory and forgotten instantly; nothing is logged,
stored or sent; the app has no network capability; open source so you can
verify every line. Mute or quit anytime. macOS already hides most password
fields from apps via Secure Input; for full silence in secure fields,
pause the app first.

## Performance

- Event-driven: ~0% CPU until a key is pressed; a few milliseconds per
  keystroke; no background network, no polling loops, no measurable
  battery cost when idle. Quitting removes the listener entirely.

## Troubleshooting — no sound?

1. **macOS:** did you restart the app *after* allowing Input Monitoring?
   (The most common fix.)
2. Correct output device? Bluetooth headphones may route sound elsewhere.
3. Volume above zero and the pack you expect selected?
4. Website route: click the page once, then press **Test sound** in the
   footer's *Sound help*; use *Use alternate audio* if your device blocks
   Web Audio.
5. Still stuck: [open an issue](../../issues).

---

*All recordings are CC0 (public domain); credits in
`public/sounds/CREDITS.md`. Preset names are original and describe an
acoustic style, not a specific commercial product.*
