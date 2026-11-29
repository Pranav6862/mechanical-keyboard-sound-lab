# Sound Lab Desktop — Research & Roadmap

How the app works, why these choices, and what remains for a polished
public release. Researched November 2026.

## The problem

Browsers sandbox every webpage: a site can only read keys while it is
focused. System-wide keyboard sound therefore requires a small native
app that receives OS-level key events. Every OS provides an official,
permission-gated way to do this — Sound Lab uses only those channels.

## Architecture decision

| Option | Verdict |
|---|---|
| **Tauri 2 + Rust listener (chosen)** | ~3–5 MB installers, low idle CPU, no bundled browser engine for the worker, same web UI reused, MIT-friendly deps |
| Electron | 150 MB+ runtime for a sound utility; rejected on size/battery |
| Fully native per-OS (Swift / C#) | Best integration, but 2–3× maintenance for one person; revisit only if Tauri hits walls |
| Website hack (service worker, PWA) | Impossible — browsers cannot see keys outside the page; not a security loophole we want anyway |

Components:

- **Listener:** [`rustdesk-org/rdev`](https://github.com/rustdesk-org/rdev)
  — the maintained fork of the widely used `rdev` crate, battle-tested in
  RustDesk. The original `rdev` is unmaintained (~5 years) and has known
  macOS 14+ background-thread and Windows hook issues; our usage pattern
  (single listener thread, observe-only, no grab, no translate) avoids the
  documented pitfalls. A purpose-built alternative
  ([`keytap`](https://github.com/that-yolanda/keytap)) is a good fallback
  if we ever need clean shutdown or per-tap handles.
- **Playback:** `rodio` (CPAL) — press and release takes, rotating takes,
  gentle gain jitter, held-key auto-repeat ignored.
- **UI:** the Sound Lab web UI served from the app window; settings go to
  the native engine through Tauri commands (`get_settings`, `set_settings`,
  `preview_sound`).

## Platform permissions — what is required, honestly

### macOS
- System-wide listening requires user-approved **Input Monitoring**
  (ListenEvent). It is listen-only: apps granted it cannot modify or
  inject keystrokes. Sound Lab never requests Accessibility.
- macOS's own **Secure Input** hides typing in most password fields from
  listener apps; key events still arrive (so sounds play) but characters
  are not readable.
- Approval is always user-controlled and revocable; enterprise MDM cannot
  silently force it. Future macOS versions keep this model.
- **Distribution:** unsigned apps hit Gatekeeper ("cannot be opened" /
  right-click → Open). The polished path is Developer ID signing +
  notarization, which requires: Apple Developer Program membership
  ($99/yr), "Developer ID Application" certificate, Hardened Runtime, and
  `notarytool` submission + `stapler` stapling.
- **Mac App Store is not an option** for this category: the store requires
  App Sandbox, and sandboxed apps cannot receive Input Monitoring. Every
  keyboard-sound utility distributes outside the store; so will Sound Lab.

### Windows
- No OS permission needed for low-level key hooks in a normal user app.
- **SmartScreen** warns on unsigned downloads ("More info → Run anyway");
  a code-signing certificate (OV or EV) removes it. Windows Defender does
  not flag listen-only hook apps that do not inject input.
- Distribution: direct installer (Tauri MSI/NSIS) now; Microsoft Store
  (MSIX) possible later — hooks work from packaged desktop apps.

### Linux
- X11: global listening works unprivileged. Wayland: compositors restrict
  it; sound then works in-app only. Documented, not promised.

## Privacy & security posture

- Observe-only listener; keys mapped to samples in memory and dropped.
  No logs, no storage of keys, no analytics.
- Zero network in the audio/listener engine; UI and engine ship in one
  binary; sounds bundled → fully offline.
- Least privilege: no Accessibility, no screen recording, no files beyond
  one settings file, no auto-start unless the user enables it.
- Open source, MIT-licensed, audit-friendly diff surface (the listener is
  ~100 lines in `desktop/src-tauri/src/main.rs`).

## Release phases

1. **Phase 1 — open beta (now):** source published; users build locally;
   installers published unsigned on GitHub Releases with the permission
   guides in `docs/USER-GUIDE.md`.
2. **Phase 2 — signed release:** Apple Developer + notarization and a
   Windows signing certificate remove all OS friction. Costs are the only
   blockers ($99/yr Apple; ~$100–400/yr Windows certificate).
3. **Phase 3 — polish:** auto-start toggle, "silent in secure fields"
   mode, per-role pitch shaping in the native engine, tray control
   (pause/quit), signed auto-updates.

## Compliance checklist for release

- [x] Listen-only; no input injection anywhere in the codebase
- [x] In-memory key handling; nothing persisted but settings
- [x] No network permissions in engine or bundle
- [x] Clear permission pre-explanation in the app UI and user guide
- [x] Privacy policy (`PRIVACY.md`) covering site and app
- [x] CC0-only bundled audio with credits
- [ ] macOS notarization (needs owner's Apple Developer account)
- [ ] Windows code signing (needs owner certificate)
- [ ] Real-device verification on macOS Sequoia+, Windows 10/11, Linux X11
