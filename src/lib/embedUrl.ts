/**
 * Embed-URL builder — pure string logic, no DOM / Framer API.
 *
 * Source of truth: Website Toolbox repo `data/js/wt_global/embed.js`
 * (`embed.updateEmbedCode()` on origin/master) and the admin embed page
 * (`cgi-bin/members/mb/embed`).
 *
 * Only the rules the panel's own inputs can produce are reproduced: the
 * `<forum>/js/mb/embed.js` script URL and the admin's "show forum in full width"
 * toggle. The admin page's per-page embed ("Which forum page do you want to
 * embed?" → a `#<path>` fragment) is deliberately NOT offered here: neither the
 * WordPress plugin (`websitetoolbox.php`: `//<forum>/js/mb/embed.js`) nor the
 * Shopify app (`extensions/storefront-integration/assets/forum-storefront.js`)
 * exposes a forum-page choice, so this panel doesn't either.
 */

export interface EmbedUrlInput {
  /** Forum address, e.g. "https://acme.websitetoolbox.com" (trailing slash ok). */
  forumUrl: string
  /** false → append fullwidth=0 (WT admin "show forum in full width" unchecked). */
  fullWidth?: boolean
}

export type EmbedUrlResult =
  | {
      ok: true
      embedUrl: string
      /** The forum's hostname, for the Website Toolbox host check. */
      hostname: string
    }
  | { ok: false; error: string }

/**
 * Real-host check. Browser `new URL()` is WHATWG-lenient: "https://not a url!!"
 * PARSES there (host "not%20a%20url!!") and "https://!!!" parses — while node
 * throws, so unit tests alone miss it (proven on Chrome 149 vs node 22,
 * 2026-10-30). A WT forum is always an FQDN: ≥2 dot-separated DNS labels,
 * [a-z0-9-] only per label, no leading/trailing hyphen (punycode "xn--" ok).
 */
const HOSTNAME_RE =
  /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i

/** Trim trailing slashes so "/js/mb/embed.js" never gets a "//" seam. */
function normalizeForumUrl(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ""
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  return withProto.replace(/\/+$/, "")
}

/**
 * Build the embed script URL.
 *
 * WT master rules (`updateEmbedCode`), for the inputs this panel has:
 *   embedUrl = forumUrl + "/js/mb/embed.js"
 *   !fullWidth → append "?fullwidth=0"
 */
export function buildEmbedUrl(input: EmbedUrlInput): EmbedUrlResult {
  const forumUrl = normalizeForumUrl(input.forumUrl)
  if (!forumUrl) {
    return { ok: false, error: "Enter your Website Toolbox forum address (e.g. https://acme.websitetoolbox.com)." }
  }
  let parsed: URL
  try {
    parsed = new URL(forumUrl)
  } catch {
    return { ok: false, error: `"${input.forumUrl}" is not a valid URL.` }
  }
  if (parsed.protocol !== "https:") {
    return {
      ok: false,
      error: `"${input.forumUrl}" must be an https address — a Website Toolbox forum is always served over https, and the embed is only installed over https.`,
    }
  }
  if (!HOSTNAME_RE.test(parsed.hostname)) {
    return {
      ok: false,
      error: `"${input.forumUrl}" doesn't look like a forum address — expected e.g. acme.websitetoolbox.com.`,
    }
  }

  let embedUrl = forumUrl + "/js/mb/embed.js"

  // WT master appends "?fullwidth=0" when the admin's "show forum in full
  // width" is unchecked. With full width the URL is byte-identical to the
  // admin snippet (pinned by tests).
  if (input.fullWidth === false) {
    embedUrl += "?fullwidth=0"
  }

  return { ok: true, embedUrl, hostname: parsed.hostname }
}

export type EmbedCodeResult =
  | { ok: true; embedUrl: string; code: string }
  | { ok: false; error: string }

/**
 * Full paste-ready snippet, matching the WT admin embed code shape
 * (cgi-bin/members/mb/embed on master): wrapper comment, #wtEmbedCode div,
 * script#embedded_forum, noscript fallback.
 */
export function buildEmbedCode(input: EmbedUrlInput): EmbedCodeResult {
  const result = buildEmbedUrl(input)
  if (!result.ok) return result

  const forumHome = normalizeForumUrl(input.forumUrl) + "/"
  const code =
    "<!--Begin Website Toolbox Forum Embed Code-->\n" +
    '<div id="wtEmbedCode">' +
    `<script type="text/javascript" id="embedded_forum" src="${result.embedUrl}" ></script>` +
    `<noscript><a href="${forumHome}">Forum</a></noscript>` +
    "</div>\n" +
    "<!--End Website Toolbox Forum Embed Code-->"
  return { ...result, code }
}
