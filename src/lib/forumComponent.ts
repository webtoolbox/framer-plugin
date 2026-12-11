/**
 * The Framer code component the plugin installs into the user's project.
 *
 * The plugin's job is to put the forum on ONE page, with no copy-paste: it
 * creates this code file and inserts an instance of it on the current page
 * (`createCodeFile` + `addComponentInstance`). The component renders the forum
 * at runtime by injecting the Website Toolbox embed snippet into its own box —
 * the same runtime injection the WordPress plugin does (`js/forum-embed.js`),
 * and the shape WT's own `embed_uncompiled.js` looks for: a `div#wtEmbedCode`
 * containing `script#embedded_forum`, whose `src` the script reads to build the
 * forum iframe inside the div.
 *
 * The address lives on the instance as a property control, so changing it is an
 * attribute write, never a code rewrite.
 */

export const FORUM_COMPONENT_FILE = "WebsiteToolboxForum.tsx"
export const FORUM_COMPONENT_EXPORT = "WebsiteToolboxForum"
export const FORUM_COMPONENT_MARKER =
  "Website Toolbox forum embed component, managed by the Website Toolbox plugin"
export const FORUM_COMPONENT_VERSION = 1

/**
 * The script URL rule — identical to WT admin's `updateEmbedCode()`, and to the
 * panel's own validator (`buildEmbedUrl`), including adding the protocol to a
 * bare host: a scheme-less src on the published page would resolve relative to
 * the site instead of the forum.
 */
export function forumScriptUrl(forumUrl: string, fullWidth: boolean): string {
  const address = forumUrl.trim()
  const lower = address.toLowerCase()
  const withProtocol =
    lower.startsWith("https://") || lower.startsWith("http://") ? address : "https://" + address
  let base = withProtocol
  while (base.endsWith("/")) base = base.slice(0, -1)
  base += "/js/mb/embed.js"
  return fullWidth ? base : base + "?fullwidth=0"
}

/**
 * The code file's source. Kept dependency-free on purpose: Framer code files may
 * import `react`, `react-dom`, `framer` and `framer-motion` and nothing else
 * without a URL import, and this component needs only React + property controls.
 */
export function forumComponentSource(): string {
  return `/**
 * ${FORUM_COMPONENT_MARKER} (v${FORUM_COMPONENT_VERSION}).
 *
 * Renders the forum by injecting the Website Toolbox embed snippet into this
 * component's own box on the published site. Set the address in this
 * component's properties (or from the plugin panel); the forum always opens at
 * that address's home page.
 */
import { useEffect, useRef } from "react"
import { addPropertyControls, ControlType } from "framer"

type Props = {
    forumUrl?: string
    fullWidth?: boolean
}

export default function ${FORUM_COMPONENT_EXPORT}({ forumUrl = "", fullWidth = true }: Props) {
    const box = useRef<HTMLDivElement>(null)

    useEffect(() => {
        const host = box.current
        if (!host || !forumUrl) return

        // WT's embed script reads div#wtEmbedCode / script#embedded_forum from
        // the DOM when it loads and renders the forum iframe inside that div,
        // so build both here before the script runs.
        const holder = document.createElement("div")
        holder.id = "wtEmbedCode"
        const script = document.createElement("script")
        script.type = "text/javascript"
        script.id = "embedded_forum"
        script.src = scriptUrl(forumUrl, fullWidth)
        holder.appendChild(script)
        host.appendChild(holder)

        return () => {
            host.innerHTML = ""
        }
    }, [forumUrl, fullWidth])

    return <div ref={box} style={{ width: "100%", height: "100%", minHeight: 700 }} />
}

function scriptUrl(forumUrl: string, fullWidth: boolean): string {
    const address = forumUrl.trim()
    const lower = address.toLowerCase()
    const withProtocol =
        lower.startsWith("https://") || lower.startsWith("http://") ? address : "https://" + address
    let base = withProtocol
    while (base.endsWith("/")) base = base.slice(0, -1)
    base += "/js/mb/embed.js"
    return fullWidth ? base : base + "?fullwidth=0"
}

addPropertyControls(${FORUM_COMPONENT_EXPORT}, {
    forumUrl: {
        type: ControlType.String,
        title: "Website Toolbox Forum Address",
        placeholder: "https://acme.websitetoolbox.com",
    },
    fullWidth: { type: ControlType.Boolean, title: "Full width", defaultValue: true },
})
`
}

export interface CodeFileRef {
  id: string
  name: string
}

/** Our code file, matched by name (the only thing we can read cheaply). */
export function findForumCodeFile<T extends CodeFileRef>(
  files: readonly T[],
): T | null {
  const wanted = FORUM_COMPONENT_FILE.toLowerCase()
  return files.find((f) => f.name.toLowerCase() === wanted) ?? null
}

/**
 * How Framer identifies an instance of a code file's export. `codeFileId` is the
 * id `getCodeFiles()` returns, which already carries its `codeFile/` prefix and
 * is stored on canvas nodes as e.g.
 * `local-module:codeFile/AbcD_23:WebsiteToolboxForum` (cross-project inserts use
 * a `module:<id>/<version>/…` prefix instead).
 */
export function forumComponentIdentifier(codeFileId: string): string {
  return `${codeFileId}:${FORUM_COMPONENT_EXPORT}`
}

/** Whether a canvas node is one of our instances. */
export function isForumInstance(
  componentIdentifier: string | undefined,
  codeFileId: string,
): boolean {
  if (!componentIdentifier) return false
  return componentIdentifier.includes(forumComponentIdentifier(codeFileId))
}
