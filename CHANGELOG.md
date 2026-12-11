# Changelog

All notable changes to this plugin are documented here.
Format: [Keep a Changelog](https://keepachangelog.com/); versioning: [SemVer](https://semver.org/).

## [0.1.0] — Unreleased

### Added
- **Add forum to this page** — the plugin creates `WebsiteToolboxForum.tsx` in the
  project and inserts **one instance of it into the page the user is on**
  (Framer's `createCodeFile` + `addComponentInstance`), then selects the layer and
  sizes it to the page width. With that instance selected the action becomes
  **Update the forum on this page** and writes the new address onto the existing
  layer instead of stacking a second forum.
- The generated component renders the forum at runtime: it injects
  `div#wtEmbedCode` + `script#embedded_forum` into its own box, and the forum's
  `/js/mb/embed.js` builds the forum iframe inside it — the same runtime injection
  the WordPress plugin performs in `js/forum-embed.js`, and the shape WT's
  `embed_uncompiled.js` looks for. The address and the full-width toggle are
  property controls on the instance, so changing them rewrites no code.
- Inputs: **Website Toolbox Forum Address** (required) and **Full width**
  (unchecked → `?fullwidth=0` on the script URL).
- `buildEmbedUrl` validates the address for the panel, and `forumScriptUrl` is the
  same rule at runtime; the suite pins them to each other by executing the
  generated component's own function.
- The address is checked against Website Toolbox's own hosting domains: a forum on
  one of ours is recognised, and a custom domain — which the browser cannot verify
  — is stated as unverifiable in the panel before the layer is added.
- **Adding…** / **Updating…** state on the confirm button while the write is in
  flight.
- README: submission steps for the Framer Marketplace, the listing's required
  privacy policy and support email, and the plugin's runtime dependency.

### Changed
- The address field is labelled **Website Toolbox Forum Address**, and the panel
  no longer reads the embed URL or the host name back at the user — they supplied
  the address.
- The **Page** input (WT admin's "Which forum page do you want to embed?") is not
  offered, so the embed opens the forum home. Neither the WordPress plugin
  (`//<forum>/js/mb/embed.js`) nor the Shopify app
  (`<forumUrl>/js/mb/embed.js`) offers a forum-page choice either.
- The panel follows the editor's theme: the status colours respond to
  `data-framer-theme` (what framer.css itself flips `color-scheme` on) and the
  focus ring uses the host's own `--framer-color-tint`, instead of hardcoded
  colours that only read on the light panel.
- **Add forum to this page** stops for a confirmation first — it writes a code
  file and a layer — and is gated on Framer's own permission check
  (`createCodeFile`, `addComponentInstance`, `setAttributes`).

### Removed
- **The site-wide Custom Code install** (`setCustomCode`, `bodyEnd`). It can only
  inject at the start or end of the head or body — i.e. on *every* published page
  — which is not what a forum wants. With it went `src/lib/customCode.ts` and its
  read-back of the site's custom code.
- **The clipboard / Copy-code route** (`src/lib/installEmbed.ts`,
  `buildEmbedCode`): a manual paste is not the answer to placement either.

### Fixed
- The panel content sat flush against the panel's edges; it now carries a
  consistent internal padding, so nothing touches the edges.
- The action is disabled when the account lacks the permissions it needs, with a
  note saying so, instead of failing after the click.
- `vite-plugin-mkcert` removed from the dependencies — nothing imported it after
  the dev server moved to `vite-plugin-framer`.
- A plain `http://` forum address is refused instead of producing an `http://`
  script src on the published site (Framer's checklist: use HTTPS).
- A custom-domain address is no longer treated as a Website Toolbox forum by a
  substring match (`notwebsitetoolbox.com` and `…websitetoolbox.com.evil.example`
  are custom domains).
