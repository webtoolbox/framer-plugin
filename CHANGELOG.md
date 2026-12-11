# Changelog

All notable changes to this plugin are documented here.
Format: [Keep a Changelog](https://keepachangelog.com/); versioning: [SemVer](https://semver.org/).

## [0.1.0] — Unreleased

### Changed
- The **Page** input (WT admin's "Which forum page do you want to embed?") is
  removed, so the panel builds only `<forum>/js/mb/embed.js` and the embedded
  forum opens its home page. Neither the WordPress plugin nor the Shopify app
  offers a forum-page choice, so this panel doesn't either — this also drops the
  `#<path>` fragment, the `?p=` / `?wtp=` handling and their tests.
- The address field is labelled **Website Toolbox Forum Address** (was "Forum
  URL"): the panel no longer says "Website Toolbox forum on websitetoolbox.com."
  once a hosted address is recognised, and it no longer shows the embed URL — the
  user supplies the address and does not need it read back.
- Panel UI pass: grouped field spacing (a label now sits with its own control),
  and the installed-state message now says to publish the site to see the forum —
  Framer runs custom code on published pages only.
- **Add to site** now confirms before it writes: the panel states that the embed
  goes into Custom Code (body end) and runs on every published page, and the
  write happens only on **Confirm & install** (Framer's publishing checklist
  requires a confirmation before inserting or overwriting project custom code).
- The panel follows the editor's theme: the status colours respond to
  `data-framer-theme` (what framer.css itself flips `color-scheme` on) and the
  focus ring uses the host's own `--framer-color-tint`, instead of hardcoded
  colours that only read on the light panel.

### Fixed
- The panel content sat flush against the panel's edges; it now carries a
  consistent internal padding, so nothing touches the edges.
- **Add to site** is disabled when the account cannot install Custom Code, with
  a note pointing at **Copy code**, instead of failing after the click.
- `vite-plugin-mkcert` removed from the dependencies — nothing imported it after
  the dev server moved to `vite-plugin-framer`.
- A plain `http://` forum URL is refused instead of producing an `http://` script
  src on the published site (Framer's checklist: use HTTPS).
- The forum URL no longer silently chooses the script the published site loads:
  the host is checked against Website Toolbox's own hosting domains, and a custom
  domain — which the browser cannot verify — has to be confirmed in the panel
  before anything is installed.
- A custom-domain address is no longer treated as a Website Toolbox forum by a
  substring match (`notwebsitetoolbox.com` and `…websitetoolbox.com.evil.example`
  are custom domains).

### Added
- Initial plugin: the Website Toolbox forum address input and the full-width toggle.
- **Add to site** — injects the WT embed snippet via Framer `setCustomCode` (bodyEnd).
  Custom Code is gated behind a paid Framer plan, so a refused install falls back
  to copying the snippet to the clipboard and pointing at manual placement.
- **Copy code** — clipboard fallback with the WT admin-shaped snippet.
- `buildEmbedUrl`/`buildEmbedCode` pure builders byte-matched to Website-Toolbox
  `data/js/wt_global/embed.js` (`updateEmbedCode`) on origin/master, pinned by vitest suite.
- The panel reads the site's existing custom code (`framer.getCustomCode()` plus
  `subscribeToCustomCode`) and says when the embed is already installed, or when
  the user has turned it off in Framer's settings.
- **Installing…** state on the confirm button while the write is in flight.
- README: submission steps for the Framer Marketplace, the listing's required
  privacy policy and support email, and the plugin's runtime dependency.
