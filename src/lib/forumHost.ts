/**
 * Which hosts are Website Toolbox forums.
 *
 * A forum is either a subdomain of one of Website Toolbox's own hosting domains,
 * or a custom domain the client owns. The hosting list is the product's own
 * canonical set — Website Toolbox repo `modules/MB/Url.pm` (`forumHostRegex()`)
 * and `modules/Membership.pm` — so it stays in step with the app.
 *
 * A custom domain cannot be verified from the browser, which is why the panel
 * asks the user to confirm it instead of pretending to check it:
 *   - the forum's own `/js/mb/embed.js` answers without an
 *     `Access-Control-Allow-Origin` header (measured against a Website Toolbox
 *     host with the plugin's own origin sent), so a fetch from the plugin cannot
 *     read the response — and loading the script to see if it runs would execute
 *     the very code we are trying to vet;
 *   - the public API (`api.websitetoolbox.com/v1`) requires an `x-api-key` on
 *     every documented path, so there is no host → forum lookup to call either.
 *
 * A real check needs a Website Toolbox endpoint that allows this plugin's origin
 * (see Framer's CORS guide for the domain patterns), which is not part of this
 * branch.
 */

/** Website Toolbox's own hosting domains — a forum on one of these is ours by construction. */
export const WT_HOSTING_DOMAINS = [
  "websitetoolbox.com",
  "discussioncommunity.com",
  "discussion.community",
  "forumchatter.com",
  "forumchitchat.com",
  "foro.community",
  "messageboardchat.com",
  "supporttopics.com",
  "forumcommunity.co.uk",
  "discussionforum.co",
  "fanforum.co",
  "supportforum.co",
  "comunidad.chat",
  "community.chat",
] as const

export type ForumHost =
  | { kind: "hosted"; hostname: string; domain: string }
  | { kind: "custom"; hostname: string }

/**
 * Classify a hostname as a Website Toolbox-hosted forum or a custom domain.
 * Matching is on DNS label boundaries (`acme.websitetoolbox.com` yes,
 * `notwebsitetoolbox.com` no).
 */
export function classifyForumHost(hostname: string): ForumHost {
  const host = hostname.trim().toLowerCase().replace(/\.$/, "")
  const domain = WT_HOSTING_DOMAINS.find(
    (d) => host === d || host.endsWith(`.${d}`),
  )
  return domain
    ? { kind: "hosted", hostname: host, domain }
    : { kind: "custom", hostname: host }
}
