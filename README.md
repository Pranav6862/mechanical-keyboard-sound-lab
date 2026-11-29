# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

## Optional support link

The “Buy me a coffee” option sits beside the theme controls. It is non-clickable until an HTTPS support-page URL is configured. To enable it locally, copy `.env.example` to `.env.local`, set `VITE_SUPPORT_URL` to your public support-page URL, and restart the Vite server. For a deployed site, set the same environment variable in the hosting provider and rebuild/redeploy. Vite embeds this value in the public website: it must be a public URL, never a secret or API key. An empty, malformed, or non-HTTPS value leaves the action non-clickable.


## Using it system-wide

Type with Sound Lab sounds in **every app and website** on your computer:
grab a ready sound pack from [`packs/`](packs/) and load it into [Mechvibes](https://mechvibes.com), or build the dedicated Sound Lab Desktop app ([`desktop/`](desktop/)). Full install, permissions, privacy and troubleshooting guide: [`docs/USER-GUIDE.md`](docs/USER-GUIDE.md).

## Sound Lab Desktop (system-wide)

A companion desktop app (see `sound-lab-desktop` in the workspace) plays the same
Sound Lab packs **system-wide** — in every app and website, while you type
anywhere. Free, local, private: keys are processed in memory only, never logged
or sent. macOS grants it Input Monitoring on first run; Windows may show a
SmartScreen note for unsigned builds.

## New in the collection

- **Cocoa Rain** — a gasket-style rainy thock (deep, cushioned, clay-soft),
  built from CC0 Gateron Black takes. Original name; inspired by an acoustic
  style, not a copy of any commercial pack.

## Search engine visibility

`robots.txt`, `sitemap.xml`, canonical URL, Open Graph/Twitter cards with
`og-image.jpg`, and JSON-LD structured data are included. After deploying,
submit the sitemap in Google Search Console and index the site with
`site:` searches to speed up discovery.
