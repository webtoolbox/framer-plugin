import { describe, expect, it } from "vitest"
import { validateForumAddress } from "./embedUrl.ts"
import { forumScriptUrl } from "./forumComponent.ts"

const FORUM = "https://acme.websitetoolbox.com"

describe("validateForumAddress", () => {
  it("accepts a forum address and reports the script the page will load", () => {
    const r = validateForumAddress(FORUM)
    expect(r).toEqual({
      ok: true,
      address: FORUM,
      hostname: "acme.websitetoolbox.com",
      scriptUrl: `${FORUM}/js/mb/embed.js`,
    })
  })

  it("normalizes: trailing slashes stripped, missing protocol added", () => {
    for (const raw of [`${FORUM}///`, `  ${FORUM}  `, "acme.websitetoolbox.com"]) {
      const r = validateForumAddress(raw)
      expect(r.ok, raw).toBe(true)
      if (r.ok) {
        expect(r.address).toBe(FORUM)
        expect(r.scriptUrl).toBe(`${FORUM}/js/mb/embed.js`)
      }
    }
  })

  it("the reported script URL is the component's own rule (one source of truth)", () => {
    for (const raw of [FORUM, `${FORUM}/`, "acme.websitetoolbox.com", "http://acme.websitetoolbox.com"]) {
      const r = validateForumAddress(raw)
      if (r.ok) expect(r.scriptUrl).toBe(forumScriptUrl(raw))
    }
  })

  it("rejects garbage the browser WHATWG URL() would accept (host sanity)", () => {
    for (const bad of [
      "https://not a url!!",
      "https://exa mple.com",
      "https://!!!",
      "https://http",
      "https://a..b",
      "ftp://files.websitetoolbox.com",
    ]) {
      expect(validateForumAddress(bad).ok, bad).toBe(false)
    }
  })

  it("accepts real hosts: subdomains, punycode, explicit port", () => {
    for (const good of [
      "https://beta38.websitetoolbox.com",
      "https://forum.example.co.uk:8080",
      "https://xn--fsq.com",
    ]) {
      expect(validateForumAddress(good).ok, good).toBe(true)
    }
  })

  it("https only: a plain http address is refused, never emitted", () => {
    for (const bad of ["http://acme.websitetoolbox.com", "http://forum.example.co.uk:8080"]) {
      const r = validateForumAddress(bad)
      expect(r.ok, bad).toBe(false)
      if (!r.ok) expect(r.error).toContain("https")
    }
  })

  it("empty address → guidance error naming the field", () => {
    const r = validateForumAddress("   ")
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toContain("Website Toolbox forum address")
  })

  it("garbage URL → invalid URL error", () => {
    expect(validateForumAddress("http://").ok).toBe(false)
  })

  it("does not carry a full-width flag any more (it was inert on Framer)", () => {
    const r = validateForumAddress(FORUM)
    expect(r.ok && r.scriptUrl).not.toContain("fullwidth")
  })
})
