import { describe, expect, it } from "vitest"
import { WT_HOSTING_DOMAINS, classifyForumHost } from "./forumHost.ts"

describe("classifyForumHost", () => {
  it("recognises a forum on each of Website Toolbox's own hosting domains", () => {
    for (const domain of WT_HOSTING_DOMAINS) {
      const host = `acme.${domain}`
      expect(classifyForumHost(host), host).toEqual({
        kind: "hosted",
        hostname: host,
        domain,
      })
    }
  })

  it("recognises a bare hosting domain (no forum subdomain)", () => {
    expect(classifyForumHost("websitetoolbox.com")).toEqual({
      kind: "hosted",
      hostname: "websitetoolbox.com",
      domain: "websitetoolbox.com",
    })
  })

  it("is case-insensitive and ignores a trailing dot", () => {
    expect(classifyForumHost("Acme.WebsiteToolbox.com.").kind).toBe("hosted")
  })

  it("treats any other host as a custom domain", () => {
    for (const host of [
      "forum.example.com",
      "my-forum.co.uk",
      "example.org",
    ]) {
      expect(classifyForumHost(host), host).toEqual({ kind: "custom", hostname: host })
    }
  })

  it("matches on DNS label boundaries, not substrings", () => {
    // A lookalike registrable domain and a suffix-trick host must NOT pass as
    // Website Toolbox-hosted — that is the whole point of the check.
    for (const host of [
      "notwebsitetoolbox.com",
      "websitetoolbox.com.evil.example",
      "acme.websitetoolbox.com.evil.example",
      "forumchitchat.com.attacker.example",
    ]) {
      expect(classifyForumHost(host).kind, host).toBe("custom")
    }
  })
})
