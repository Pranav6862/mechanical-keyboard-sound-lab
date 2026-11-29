# Privacy Policy — Sound Lab

Last updated: 2026-11-25

Sound Lab is built to be useful without ever collecting anything. This
policy covers the Sound Lab website and the Sound Lab desktop app.

## The short version

We collect **nothing**. No accounts, no analytics, no telemetry, no ads
on the GitHub project, no tracking, no cookies beyond your own browser's
local storage of your sound preferences.

## Sound Lab website

- **Audio files you upload:** processed entirely **in your browser**, in
  memory, and discarded when you close the tab. They are **never uploaded**
  to any server — there is no upload endpoint.
- **Your preferences** (chosen sound, volume, theme): stored only in your
  browser's local storage on your own device.
- **Server:** the site is static files on GitHub Pages. GitHub may keep
  standard, anonymous request logs per its own privacy terms; Sound Lab
  adds no tracking on top.

## Sound Lab desktop app

- **Keyboard events:** the app listens at the OS level to know *when* and
  *which* key is pressed, and maps that to a sound. Keys are handled **in
  memory only and never written anywhere** — no key log, no history, no
  statistics, no cache.
- **No network capability:** the desktop engine has no networking; sound
  packs are bundled inside the app. Nothing can be transmitted because
  there is nothing that transmits.
- **Settings:** one small `settings.json` (volume, chosen sound, enabled)
  in your OS app-data folder. Delete the app and it is gone.
- **Permissions:** macOS **Input Monitoring** is required for system-wide
  sound. It is a listen-only permission — Sound Lab cannot modify, insert
  or block keystrokes. Windows requires no permission. You can revoke the
  permission or quit the app at any time; listening stops immediately.
- **Open source:** every line that touches keyboard events is public in
  this repository for anyone to audit.

## Children

Sound Lab collects no data from anyone, of any age.

## Changes

Any change to this policy will be noted in the app release notes and this
file's history.

## Contact

Open an issue at
https://github.com/Pranav6862/mechanical-keyboard-sound-lab/issues
