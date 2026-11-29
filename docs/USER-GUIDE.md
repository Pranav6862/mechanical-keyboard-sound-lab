# Sound Lab — Install & Use Guide

System-wide mechanical keyboard sounds for **Windows, macOS and Linux**.
Type anywhere — in any app, any website — and hear your chosen Sound Lab
feel. Free, local and private.

---

## Pick your route

| Route | What you get | Effort |
|---|---|---|
| **A. Website** | Sounds while typing *on the Sound Lab page* | None — just visit |
| **B. Mechvibes + Sound Lab packs** | Sounds **everywhere on your computer, today** | ~3 minutes |
| **C. Sound Lab Desktop app** | Same, with Sound Lab's own UI and branding | Download & install (after first release) |

---

## Route A — Website (zero setup)

1. Open **https://pranav6862.github.io/mechanical-keyboard-sound-lab/**
2. Click **Click to start** — the browser asks to enable sound; allow it.
3. Pick a feel (try **Cocoa Rain** for a deep rainy thock), type on the page.
4. Optional: upload your own key sound (max 5 MB / 5 s) — it stays on your
   device and is never uploaded anywhere.

Works on Mac, Windows, Linux, Android and iOS browsers. No account.

---

## Route B — Sounds everywhere, today (Mechvibes + our packs)

Mechvibes is a free, open-source app that already contains the global key
listener; our sound packs plug straight into it.

1. **Download the pack** (from this repository's `packs/` folder):
   - `sound-lab-mechvibes-pack.zip` — Cedar Thock (warm, woody)
   - `sound-lab-cocoa-rain-mechvibes-pack.zip` — Cocoa Rain (deep, rainy, gasket-style)
2. **Install Mechvibes** for your system from **https://mechvibes.com**
   (Windows installer / macOS app / Linux package).
3. **Import the pack:** Mechvibes → Import soundpack → choose the zip.
   (Manual alternative: unzip into the soundpacks folder —
   Windows `%APPDATA%\Mechvibes\soundpacks\keyboard\`,
   macOS `~/Library/Application Support/Mechvibes/soundpacks/keyboard/`,
   Linux `~/.local/share/mechvibes/soundpacks/keyboard/`.)
4. **Select "Sound Lab — Cocoa Rain"** in Mechvibes' pack list.
5. Type anywhere — notes app, browser, chat, game. Press **and** release
   sounds play; Space is deeper, modifiers brighter, held keys stay silent.

**macOS step 5:** on first launch macOS asks to allow Mechvibes under
**Input Monitoring** — see Permissions below.

---

## Route C — Sound Lab Desktop (our own app)

The dedicated app bundles the same five packs with Sound Lab's UI in a
small (~5 MB) window. When the first installers are published on the
GitHub Releases page, installing is:

1. Download `Sound-Lab.dmg` (Mac) or the `.msi`/`.exe` (Windows) from
   **Releases**.
2. Mac: drag to Applications → open → approve the Input Monitoring prompt.
   Windows: run the installer → if SmartScreen appears, click
   **More info → Run anyway** (this disappears once builds are signed).
3. In the window: choose a sound, set volume, done. Close the window and
   sounds keep playing; quit the app and listening stops completely.

### Building it yourself (developers, until first release)

```sh
# one-time: install Rust from https://rustup.rs
cd sound-lab-desktop
npm install
npm run icon
npm run build
# installers appear in src-tauri/target/release/bundle/
```

---

## Permissions — what the OS asks and why

### macOS — "Input Monitoring"
- **You will see:** *"Sound Lab would like to receive input events from
  your keyboard…"* — appearing the first time system-wide listening starts.
- **To allow:** System Settings → Privacy & Security → **Input
  Monitoring** → toggle the app on → restart the app. (The prompt also
  offers Open System Settings directly.)
- **Why it's needed:** macOS blocks every app from observing keys outside
  its own window unless you approve this. It is a *listen-only* permission
  — the app can see which keys are pressed but **cannot change, insert or
  block any typing** (that would be the separate "Accessibility"
  permission, which Sound Lab never requests).
- **You stay in control:** revoke it anytime in the same settings page and
  the app simply stops hearing keys.

### Windows — no special permission
- Windows allows low-level key listening for normal user apps. There is no
  permission prompt. The only friction is **SmartScreen** on *unsigned*
  downloads (More info → Run anyway). Signing removes it.

### Linux
- Works on X11 sessions. On Wayland the desktop restricts global key
  listeners; sound may only work inside the app window depending on your
  compositor.

---

## Performance & battery

- **Event-driven, not polling:** the app sits idle at ~0% CPU until a key
  is pressed — no background loops, no wake locks, no measurable battery
  cost while you're not typing.
- **Per keystroke cost:** playing a 75 ms sample costs a few milliseconds
  of CPU — far less than the app you're typing in.
- **Memory:** the desktop app is small (no browser engine bloat beyond the
  settings window; sounds are tiny WAVs bundled inside).
- **No startup impact:** nothing runs until you launch the app; quitting
  it removes the listener entirely.

## Privacy — by architecture, not promise

- Keys are read **in memory only** and forgotten immediately: the listener
  maps a key name to a sample and plays it. There is no key log, no
  history, no statistics.
- **No network access at all** — the desktop engine has no networking
  permissions; sounds are bundled. Nothing is "telemetry" because nothing
  is transmitted.
- **Open source:** every line that touches keys is public in this repo.
- **Always escapable:** mute the volume, or quit the app — listening stops
  instantly. Uninstalling deletes everything (settings live in one small
  `settings.json`).
- **Honest note:** sounds will also play while typing in password fields.
  If you prefer silence there, pause the app first. (A "silent in secure
  fields" mode is planned.)

## Side effects — none on your typing

- The listener is read-only: it cannot slow, alter or drop keystrokes.
  Keyboard shortcuts, gaming anti-cheat and accessibility tools are
  unaffected.
- If a screen recorder or meeting app complains about key listeners, quit
  Sound Lab for that session.

---

## Troubleshooting — no sound?

1. **macOS:** Input Monitoring allowed *and app restarted* after allowing?
   (The most common fix.)
2. Right output device? AirPods/Bluetooth may route sound elsewhere.
3. Volume slider above zero, correct pack selected?
4. Mechvibes running with the Sound Lab pack chosen?
5. Browser (website route): click the page once, then press **Test sound**
   in the footer's *Sound help*; use "Use alternate audio" if your device
   blocks Web Audio.

---

*All keyboard recordings are CC0 (public domain): el_boss, handygaber,
humi74, UberBosser via Mechanify; full credits in
`public/sounds/CREDITS.md`. Sound Lab preset names are original and
describe an acoustic style, not a specific commercial product.*
