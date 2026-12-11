# Website Toolbox Forum — Framer Plugin

Official [Website Toolbox](https://www.websitetoolbox.com) plugin for Framer.
Adds your embedded forum to a Framer site in two clicks — no manual code pasting.

## What it does

- **Add to every page** — generates a WT-admin-shaped embed snippet and injects
  it into the published site's custom code (`bodyEnd`), using Framer's official
  `setCustomCode` plugin API, so it loads on every published page (after each
  page's own content, since that is the only slot Custom Code offers). Custom
  Code is gated behind a paid Framer plan, so when the install is refused the
  snippet is copied to the clipboard instead and the panel names the Embed
  component route.
- **Copy code** — copies the same snippet for placement in a Framer **Embed
  component** (Insert → Embed, set to HTML) at the spot on the page where the
  forum should appear. This is the only way to choose a position *inside* a page:
  the Custom Code API injects at the start or end of the head or body, nothing
  finer. It is the same route the WordPress plugin gives you with an Elementor
  HTML widget (where the WP plugin itself renders the forum in the page's
  content slot, never at the end of the body).
- Inputs: **Website Toolbox Forum Address** (required) and **Full width**
  (toggle → `?fullwidth=0`). There is deliberately no forum-page picker: the
  panel only builds `<forum>/js/mb/embed.js`, so the embed opens the forum home,
  matching what the WordPress plugin (`//<forum>/js/mb/embed.js`) and the
  Shopify app (`<forumUrl>/js/mb/embed.js`) ship.

The generated URL is a **byte-match of the WT admin "Embed" page logic**
(`data/js/wt_global/embed.js` → `updateEmbedCode()` on the Website-Toolbox repo's
`origin/master`), for the inputs the panel has (address + full-width), and the
snippet reproduces the admin snippet's shape (`cgi-bin/members/mb/embed`). Both
are pinned by the unit tests in `src/lib/embedUrl.test.ts`.

## Development

```bash
npm install
npm run dev        # live-reload; open in Framer via Plugins → Open Development Plugin
npm test           # vitest — embed-URL byte-match suite
npm run lint       # eslint, zero warnings allowed
npm run typecheck  # tsc --noEmit
```

> Note: `npm run dev` serves the plugin on `http://localhost:5173` — plain HTTP,
> because `localhost` is a secure origin, so the Framer editor can embed it
> without a certificate (that is why the template's `vite-plugin-mkcert` was
> dropped). Two things can still block the editor from reaching it: an ad-blocker
> (Brave etc.) may block localhost — allow-list framer.com — and Chrome may raise
> a **Local Network Access** prompt for a public site reaching localhost, which
> must be allowed; without it the editor's fetch fails silently and no plugin
> appears.

## Testing inside Framer

The panel only runs inside the Framer editor, so the local dev server is opened
from there:

1. `npm run dev` — serves `http://localhost:5173`.
2. In Framer, open a project → **Plugins → Show developer tools**, then
   **Plugins → Open Development Plugin** (<https://framer.com/plugins/open>).
   The dialog **pre-fills `https://localhost:5173`** — change it to
   `http://localhost:5173`, because this dev server is plain HTTP. Left
   pre-filled, it fails silently and no panel appears.
3. The panel appears in the editor; publish the site to see the installed embed
   on the published pages.

**Add to site** installs the snippet as Custom Code (body end). Custom Code is a
paid-plan feature in Framer, so if the call is refused — the account lacks the
permission, or its plan does not cover Custom Code — the plugin copies the
snippet to the clipboard instead, for placement in an Embed element.

## Known limitations

- **No per-page embed.** The admin's "Which forum page do you want to embed?"
  input (a `#<path>` fragment, and the `?p=` / `?wtp=` forms behind the forum's
  `alt_embed_param` setting) is not offered here, so the embedded forum always
  opens its home page. Neither the WordPress plugin nor the Shopify app exposes
  a forum-page choice either.
- **A custom forum domain cannot be verified from the browser.** The panel knows
  a Website Toolbox forum when the host is on one of Website Toolbox's own
  hosting domains (`src/lib/forumHost.ts`); for a custom domain it says so and
  asks you to confirm the address before installing. That is deliberate: the
  forum's `/js/mb/embed.js` answers without an `Access-Control-Allow-Origin`
  header, so a fetch from the plugin cannot read it, and loading the script to
  see whether it runs would execute the very code being vetted; the public API
  needs an `x-api-key` on every path, so there is no host → forum lookup either.
  A real check needs a Website Toolbox endpoint that allows this plugin's origin.

## Runtime dependency

The plugin itself makes no network requests. What it installs does: the snippet
loads `<forum>/js/mb/embed.js` from the forum on every published page, so the
published site depends on that URL staying reachable. Framer runs custom code on
published pages only — the embed does not appear in the editor preview.

## Release

```bash
npm run pack       # → plugin.zip
```

### Submitting to the Framer Marketplace

1. **Prepare** (Framer's pre-publish list): the icon and name are correct, every
   core flow is tested, and the panel is checked in both light and dark mode.
2. Sign in to Framer with the owner's account, open the
   [Marketplace dashboard](https://framer.com/marketplace/dashboard/plugins/),
   and choose **New Plugin**.
3. `npm run pack` and upload the `plugin.zip` it writes.
4. Fill in the listing: byline, English description, screenshots, tags,
   **category = Integrations**, **price = Free**, support email, privacy-policy
   URL. Note the plugin ID the dashboard shows — it is needed for any CORS
   configuration on the Website Toolbox side.
5. Submit. For an update, upload a new zip under **New Version**; version bumps
   follow semver and are recorded in `CHANGELOG.md`.
6. Required with the listing:
   - **Privacy policy** — prominently linked, describing what the embed collects
     and how it is used (Framer Community Terms §4.4). The plugin sends nothing
     itself, but the snippet it installs loads a third-party script on the
     published site, so disclose the Website Toolbox embed.
   - **Support email** — a maintained address (Community Terms §4.1).
   - **Listing name** — "[Brand] for Framer", never "Framer …" (Framer trademark
     guidelines). The manifest name in `framer.json` is the plugin's name inside
     the editor, which is a separate field from the listing name.

**On the review step the docs disagree:** the help FAQ and Framer's launch post
say plugins are published immediately with no review, while the *Publishing* and
*CORS* developer pages describe an approval. Plan for a review.

**If a Website Toolbox endpoint is added later** (for example to verify a custom
forum domain), it must allow both Framer plugin origins —
`https://[plugin-id].plugins.framercdn.com` (all users) and
`https://[plugin-id]-[version-id].plugins.framercdn.com` (review and testing) —
per Framer's CORS guide. Getting this wrong is a common submission failure.

## Structure

| Path | Role |
|---|---|
| `src/lib/embedUrl.ts` | Pure embed-URL/snippet builder (no DOM) — single source of truth |
| `src/lib/embedUrl.test.ts` | Byte-match tests vs WT master rules |
| `src/lib/forumHost.ts` | Website Toolbox hosting domains; hosted vs custom host |
| `src/lib/customCode.ts` | Reads back whether our snippet is already installed |
| `src/lib/installEmbed.ts` | Add to site → clipboard fallback decision |
| `src/App.tsx` | Plugin UI (React) — inputs, preview, confirm, Add to site / Copy |
| `framer.json` | Plugin manifest (name, icon, canvas mode) |
