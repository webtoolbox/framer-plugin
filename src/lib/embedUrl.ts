/**
 * Address validation for the panel.
 *
 * The URL rule itself lives in one place — `forumScriptUrl` in `forumComponent.ts`
 * — so the panel validates exactly what the installed component will load at
 * runtime (that file's test executes the generated copy of the rule against this
 * one). This module only decides whether an address is usable at all:
 * https-only, and a real FQDN.
 */
import { forumScriptUrl } from "./forumComponent.ts"

export interface ForumAddress {
  /** Normalised address: protocol added, trailing slashes stripped. */
  address: string
  hostname: string
  /** The script the published page will load. */
  scriptUrl: string
}

export type ForumAddressResult = ({ ok: true } & ForumAddress) | { ok: false; error: string }

/**
 * Real-host check. Browser `new URL()` is WHATWG-lenient: "https://not a url!!"
 * PARSES there (host "not%20a%20url!!") and "https://!!!" parses — while node
 * throws, so unit tests alone miss it (proven on Chrome 149 vs node 22,
 * 2026-10-30). A WT forum is always an FQDN: ≥2 dot-separated DNS labels,
 * [a-z0-9-] only per label, no leading/trailing hyphen (punycode "xn--" ok).
 */
const HOSTNAME_RE =
  /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i

export function validateForumAddress(raw: string): ForumAddressResult {
  const trimmed = raw.trim()
  if (!trimmed) {
    return {
      ok: false,
      error: "Enter your Website Toolbox forum address (e.g. https://acme.websitetoolbox.com).",
    }
  }
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  let parsed: URL
  try {
    parsed = new URL(withProtocol)
  } catch {
    return { ok: false, error: `"${raw}" is not a valid URL.` }
  }
  if (parsed.protocol !== "https:") {
    return {
      ok: false,
      error: `"${raw}" must be an https address — a Website Toolbox forum is always served over https, and the embed is only added over https.`,
    }
  }
  if (!HOSTNAME_RE.test(parsed.hostname)) {
    return {
      ok: false,
      error: `"${raw}" doesn't look like a forum address — expected e.g. acme.websitetoolbox.com.`,
    }
  }
  return {
    ok: true,
    address: withProtocol.replace(/\/+$/, ""),
    hostname: parsed.hostname,
    scriptUrl: forumScriptUrl(trimmed),
  }
}
