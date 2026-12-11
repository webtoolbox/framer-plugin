/**
 * The paste-ready snippet, for accounts that cannot insert anything into the
 * project (plan or role). Same WT-admin-shaped markup as the admin Embed page:
 * wrapper comments, the `#wtEmbedCode` div, the script and a `<noscript>`
 * fallback — the shape Framer's Embed component accepts in HTML mode.
 */
import { forumHomeUrl, forumScriptUrl } from "./forumComponent.ts"

export function buildEmbedSnippet(forumUrl: string): string {
  const src = forumScriptUrl(forumUrl)
  const home = forumHomeUrl(forumUrl)
  return (
    "<!--Begin Website Toolbox Forum Embed Code-->\n" +
    '<div id="wtEmbedCode">' +
    `<script type="text/javascript" id="embedded_forum" src="${src}" ></script>` +
    `<noscript><a href="${home}">Forum</a></noscript>` +
    "</div>\n" +
    "<!--End Website Toolbox Forum Embed Code-->"
  )
}
