<div align="center">

# Sound Lab

**Mechanical keyboard sounds — in your browser, and on your whole computer.**

Free · Open source (MIT) · No account · Nothing collected

[Open the web app](https://pranav6862.github.io/mechanical-keyboard-sound-lab/) &nbsp;·&nbsp; [Download the desktop app](../../releases/latest) &nbsp;·&nbsp; [User guide](docs/USER-GUIDE.md) &nbsp;·&nbsp; [Privacy](PRIVACY.md)

</div>

---

## What it is

Sound Lab turns your typing into gentle, realistic mechanical keyboard
sound. Twenty-six original presets across six feels — **Soft, Linear,
Tactile, Clicky, Thocky, Silent** — plus ambience, a reactive keyboard,
and support for bringing your own sound.

| | Where the sound works | Setup |
|---|---|---|
| **Web app** | while typing on the Sound Lab page | none — just visit |
| **Desktop app** | **every app and website on the computer** | install once, allow one permission |

## 🌐 Use it on the web

1. Open **[sound lab](https://pranav6862.github.io/mechanical-keyboard-sound-lab/)**.
2. Click **Click to start** and allow sound.
3. Pick a feel — try **Cocoa Rain**, a deep rainy gasket thock — and type.

Upload your own key sound (up to 5 MB / 5 s) if you like: it is processed
in your browser and never leaves your device.

## 💻 Use it everywhere (desktop app)

The companion app listens at the operating-system level and plays your
chosen feel **while you type anywhere** — editor, browser, chat, games.

1. **Download** an installer for Mac, Windows or Linux from
   [**Releases**](../../releases/latest).
2. **Install** it — about a minute.
3. **Open it** and pick a sound, set the volume.
4. **Allow once** — macOS asks for *Input Monitoring*; approve and restart
   the app. Windows needs no permission.
5. **Type anywhere.** Press and release both sound; held keys stay quiet.
6. **Quit the app** any time — listening stops completely.

> [!NOTE]
> The macOS permission is **listen-only**. Sound Lab can never change,
> insert or block a single keystroke — that would require the separate
> Accessibility permission, which the app does not request. Revoke it any
> time in System Settings → Privacy & Security → Input Monitoring.

> [!IMPORTANT]
> Early installers are not code-signed yet. macOS: right-click the app →
> **Open** (or System Settings → Privacy & Security → Open Anyway).
> Windows: **More info → Run anyway** on the SmartScreen note. These
> prompts disappear once releases are signed.

## 🔒 Privacy, plainly

> [!NOTE]
> Keys are read in memory and forgotten instantly — **no logs, no
> history, no analytics**. The desktop engine has no network capability;
> nothing can be sent because there is nothing that sends. The site is
> static files; your settings stay in your own browser. Full policy:
> [`PRIVACY.md`](PRIVACY.md).

Performance is event-driven: ~0% CPU until a key is pressed, and quitting
the app removes the listener entirely.

## 🥁 The collection

Original preset names describing acoustic styles — **Cedar Thock**,
**Hinoki Silk**, **Alabaster Quiet**, **Rain on Wood**, **Cocoa Rain**,
**Velvet Press**, **Brass Clack** and more. Every bundled recording is
**CC0 (public domain)**; full credits in
[`public/sounds/CREDITS.md`](public/sounds/CREDITS.md). Names are
original: they describe a feel, not a specific commercial product.

## 🛠 Build from source

**Website** (React + TypeScript + Vite):

```sh
npm install
npm run dev      # local development
npm run build    # production build in dist/
```

**Desktop app** (Tauri 2 + Rust — needs [rustup](https://rustup.rs)):

```sh
cd desktop
npm install
npm run icon
npm run build    # installers in src-tauri/target/release/bundle/
```

Architecture, platform-permission research and the release checklist:
[`docs/DESKTOP-ROADMAP.md`](docs/DESKTOP-ROADMAP.md).

## ☕ Support

The “Buy me a coffee” option sits beside the theme controls on the site.
It stays non-clickable until a public HTTPS support URL is configured via
`VITE_SUPPORT_URL` (see `.env.example`) — never put secrets there.

## 📄 License

Code: [MIT](LICENSE). Audio: CC0 with credited sources. Desktop plan
follows least privilege: listen-only, in-memory, no network, no
unnecessary permissions.
