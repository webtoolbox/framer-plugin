# Changelog

All notable changes to this plugin are documented here.
Format: [Keep a Changelog](https://keepachangelog.com/); versioning: [SemVer](https://semver.org/).

## [0.1.0] — Unreleased

### Added

- **Add forum to this page** — the plugin creates `WebsiteToolboxForum.tsx` in the
  project and inserts **one instance of it into the page the user is on**
  (Framer's `createCodeFile` + `addComponentInstance`), then selects the layer and
  sizes it to the page width.
- **No stacking.** The panel resolves the page the user is on from the selection's
  ancestor chain and each existing forum layer's own ancestors (Framer's plugin API
  has no current-page accessor). If this page already carries a forum layer, the
  action becomes **Update this forum's address** and writes the address onto that
  layer instead of adding a second forum; if a layer exists elsewhere in the
  project, the panel says so and names what the API cannot tell it.
- **The forum renders at runtime**, not from static markup: the component injects
  `div#wtEmbedCode` + `script#embedded_forum` into its own box and the forum's
  `/js/mb/embed.js` builds the forum iframe inside it — the same runtime injection
  the WordPress plugin does (`js/forum-embed.js`), and the shape WT's
  `embed_uncompiled.js` looks for.
- **Fallbacks when the forum cannot load.** The component shows a link to the forum
  if the script never renders its iframe (blocked, offline, or a wrong address)
  instead of leaving an empty box, and carries a `<noscript>` link in the markup
  for a visitor with JavaScript off (raw HTML — React drops element children of
  `<noscript>`).
- **Copy code for accounts that cannot insert.** The action is gated on Framer's
  own permission check (`createCodeFile`, `addComponentInstance`,
  `setAttributes`); without it — the plan does not include code components, or the
  role cannot add layers — the panel offers the paste-ready snippet for an Embed
  component (Insert → Embed, HTML). A refused insert reports and points at the same
  fallback, and nothing is written without the permission.
- **Address validation.** https-only, and a real FQDN check (`validateForumAddress`)
  — the browser's `URL()` accepts hosts like `https://not a url!!`, which must not
  reach a published page. A forum on one of Website Toolbox's own hosting domains
  is recognised; a custom domain, which the browser cannot verify, is stated as
  unverifiable and acknowledged before the layer is added.
- **Adding…** / **Updating…** state on the confirm button while the write is in
  flight, and a stop-for-confirmation step before anything is written.
- README: submission steps for the Framer Marketplace, the listing's required
  privacy policy and support email, and the plugin's runtime dependency.

### Changed

- The second action is named for what it does: **Update this forum's address**.
- The address field is labelled **Website Toolbox Forum Address**, and the panel no
  longer reads the embed URL or the host name back at the user.
- The panel follows the editor's theme: the status colours respond to
  `data-framer-theme` and the focus ring uses the host's own `--framer-color-tint`.
- The script-URL rule lives in one place (`forumScriptUrl`,
  `src/lib/forumComponent.ts`); the unit suite *executes* the generated component's
  own copy of it and compares it with the panel's, so a drift fails the build.

### Removed

- **The full-width toggle.** Measured against the real embed logic it changes
  nothing on Framer — identical geometry with and without it: `?fullwidth=0` is a
  website-builder container/title override, and a Framer page has no such
  container.
- **The Custom Code route** (`setCustomCode`, `bodyEnd`). It can only inject at the
  start or end of the head or body — i.e. on *every* published page — which is not
  what a forum wants. A layer on one page is the only page-scoped option the plugin
  API offers.
- **The Page input** (WT admin's "Which forum page do you want to embed?", a
  `#<path>` fragment and the `?p=` / `?wtp=` forms). The embed opens the forum home,
  matching the WordPress plugin (`//<forum>/js/mb/embed.js`) and the Shopify app
  (`<forumUrl>/js/mb/embed.js`), neither of which offers a forum-page choice.

### Fixed

- The panel content sat flush against the panel's edges; it now carries a
  consistent internal padding.
- The action is disabled when the account lacks the permissions it needs, with a
  note saying so, instead of failing after the click.
- A plain `http://` forum address is refused instead of producing an `http://`
  script src on the published site (Framer's checklist: use HTTPS).
- A custom-domain address is no longer treated as a Website Toolbox forum by a
  substring match (`notwebsitetoolbox.com` and
  `…websitetoolbox.com.evil.example` are custom domains).
- `vite-plugin-mkcert` removed from the dependencies — nothing imported it after
  the dev server moved to `vite-plugin-framer`.
