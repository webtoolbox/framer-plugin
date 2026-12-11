import { describe, expect, it } from "vitest"
import { buildEmbedCode, buildEmbedUrl } from "./embedUrl.ts"

const FORUM = "https://acme.websitetoolbox.com"

describe("buildEmbedUrl — WT master updateEmbedCode() byte-match rules", () => {
  it("base rule: <forum>/js/mb/embed.js, full width default", () => {
    const r = buildEmbedUrl({ forumUrl: FORUM })
    expect(r).toEqual({
      ok: true,
      embedUrl: `${FORUM}/js/mb/embed.js`,
      hostname: "acme.websitetoolbox.com",
    })
  })

  it("normalizes: trailing slashes stripped, missing protocol added", () => {
    const a = buildEmbedUrl({ forumUrl: "https://acme.websitetoolbox.com///" })
    const b = buildEmbedUrl({ forumUrl: "acme.websitetoolbox.com" })
    expect(a.ok && a.embedUrl).toBe(`${FORUM}/js/mb/embed.js`)
    expect(b.ok && b.embedUrl).toBe(`${FORUM}/js/mb/embed.js`)
  })

  it("no page rule: a forum page is not part of the panel's URL", () => {
    // The panel deliberately offers no per-page embed (neither the WordPress
    // plugin nor the Shopify app does), so the builder cannot emit a "#<path>"
    // fragment at all — the embed always opens the forum home.
    const r = buildEmbedUrl({ forumUrl: FORUM })
    expect(r.ok && r.embedUrl).not.toContain("#")
  })

  it("rejects garbage the browser WHATWG URL() would accept (host sanity)", () => {
    // Chrome parses these (percent-encoding / bare punctuation hosts) while
    // node throws — the hostname check must reject them in BOTH runtimes.
    for (const bad of [
      "https://not a url!!",
      "https://exa mple.com",
      "https://!!!",
      "https://http",
      "https://a..b",
      "ftp://files.websitetoolbox.com",
    ]) {
      const r = buildEmbedUrl({ forumUrl: bad })
      expect(r.ok, bad).toBe(false)
    }
  })

  it("accepts real hosts: subdomains, punycode, explicit port", () => {
    for (const good of [
      "https://beta38.websitetoolbox.com",
      "https://forum.example.co.uk:8080",
      "https://xn--fsq.com",
    ]) {
      expect(buildEmbedUrl({ forumUrl: good }).ok, good).toBe(true)
    }
  })

  it("https only: a plain http forum URL is refused, never emitted", () => {
    // The published site's custom code must not carry an http script src.
    for (const bad of [
      "http://acme.websitetoolbox.com",
      "http://forum.example.co.uk:8080",
    ]) {
      const r = buildEmbedUrl({ forumUrl: bad })
      expect(r.ok, bad).toBe(false)
      if (!r.ok) expect(r.error).toContain("https")
    }
  })

  it("https only: a bare host is normalized to https, not left protocol-relative", () => {
    const r = buildEmbedUrl({ forumUrl: "acme.websitetoolbox.com" })
    expect(r.ok && r.embedUrl).toBe(`${FORUM}/js/mb/embed.js`)
  })

  it("fullwidth rule: unchecked → ?fullwidth=0 appended", () => {
    const r = buildEmbedUrl({ forumUrl: FORUM, fullWidth: false })
    expect(r.ok && r.embedUrl).toBe(`${FORUM}/js/mb/embed.js?fullwidth=0`)
  })

  it("fullwidth rule: checked (the default) → no query at all", () => {
    const r = buildEmbedUrl({ forumUrl: FORUM, fullWidth: true })
    expect(r.ok && r.embedUrl).toBe(`${FORUM}/js/mb/embed.js`)
  })

  it("empty Website Toolbox forum address → guidance error", () => {
    const r = buildEmbedUrl({ forumUrl: "   " })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toContain("Website Toolbox forum address")
  })

  it("garbage forum URL → invalid URL error", () => {
    const r = buildEmbedUrl({ forumUrl: "http://" })
    expect(r.ok).toBe(false)
  })
})

describe("buildEmbedCode — WT admin snippet shape", () => {
  it("wraps script in #wtEmbedCode div with comments + noscript (master shape)", () => {
    const r = buildEmbedCode({ forumUrl: FORUM, fullWidth: false })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.code).toContain("<!--Begin Website Toolbox Forum Embed Code-->")
      expect(r.code).toContain('<div id="wtEmbedCode">')
      expect(r.code).toContain(
        `<script type="text/javascript" id="embedded_forum" src="${FORUM}/js/mb/embed.js?fullwidth=0" ></script>`,
      )
      expect(r.code).toContain(`<noscript><a href="${FORUM}/">Forum</a></noscript>`)
      expect(r.code).toContain("<!--End Website Toolbox Forum Embed Code-->")
    }
  })

  it("propagates builder errors", () => {
    const r = buildEmbedCode({ forumUrl: "" })
    expect(r.ok).toBe(false)
  })

  it("pins the snippet bytes (WT admin shape, so a refactor cannot drift it)", () => {
    const r = buildEmbedCode({ forumUrl: FORUM, fullWidth: false })
    expect(r.ok && r.code).toBe(
      "<!--Begin Website Toolbox Forum Embed Code-->\n" +
        '<div id="wtEmbedCode">' +
        `<script type="text/javascript" id="embedded_forum" src="${FORUM}/js/mb/embed.js?fullwidth=0" ></script>` +
        `<noscript><a href="${FORUM}/">Forum</a></noscript>` +
        "</div>\n" +
        "<!--End Website Toolbox Forum Embed Code-->",
    )
  })
})
