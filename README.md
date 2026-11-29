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

## Publishing to GitHub Pages

Every push to `main` builds and publishes the site to GitHub Pages automatically (`.github/workflows/pages-deploy.yml`). Asset paths resolve through `import.meta.env.BASE_URL`, so the app works locally (`/`) and on Pages (`/mechanical-keyboard-sound-lab/`). After the first successful run the site is live at `https://pranav6862.github.io/mechanical-keyboard-sound-lab/`.
