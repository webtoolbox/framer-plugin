/**
 * The Framer code component the plugin installs into the user's project.
 *
 * The plugin's job is to put the forum on ONE page, with no copy-paste: it
 * creates this code file and inserts an instance of it on the current page
 * (`createCodeFile` + `addComponentInstance`). The component renders the forum at
 * runtime by injecting the Website Toolbox embed snippet into its own box — the
 * same runtime injection the WordPress plugin does (`js/forum-embed.js`), and the
 * shape WT's own `embed_uncompiled.js` looks for: a `div#wtEmbedCode` containing
 * `script#embedded_forum`, whose `src` the script reads to build the forum iframe
 * inside the div.
 *
 * The address lives on the instance as a property control, so changing it is an
 * attribute write, never a code rewrite.
 */

export const FORUM_COMPONENT_FILE = "WebsiteToolboxForum.tsx"
export const FORUM_COMPONENT_EXPORT = "WebsiteToolboxForum"
export const FORUM_COMPONENT_MARKER =
  "Website Toolbox forum embed component, managed by the Website Toolbox plugin"
export const FORUM_COMPONENT_VERSION = 2

/** Add the protocol a bare host needs — a scheme-less src resolves to the site. */
function withProtocol(forumUrl: string): string {
  const address = forumUrl.trim()
  const lower = address.toLowerCase()
  return lower.startsWith("https://") || lower.startsWith("http://") ? address : "https://" + address
}

/** The forum's home URL (the fallback link target, and where the embed opens). */
export function forumHomeUrl(forumUrl: string): string {
  let base = withProtocol(forumUrl)
  while (base.endsWith("/")) base = base.slice(0, -1)
  return base + "/"
}

/** The script URL rule — identical to WT admin's `updateEmbedCode()`. */
export function forumScriptUrl(forumUrl: string): string {
  return forumHomeUrl(forumUrl).replace(/\/$/, "") + "/js/mb/embed.js"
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
import { useEffect, useRef, useState } from "react"
import { addPropertyControls, ControlType } from "framer"

type Props = {
    forumUrl?: string
}

export default function ${FORUM_COMPONENT_EXPORT}({ forumUrl = "" }: Props) {
    const box = useRef<HTMLDivElement>(null)
    const slot = useRef<HTMLDivElement>(null)
    const [failed, setFailed] = useState(false)

    useEffect(() => {
        const host = slot.current
        if (!host || !forumUrl) return
        setFailed(false)

        // WT's embed script reads div#wtEmbedCode / script#embedded_forum from
        // the DOM when it loads and renders the forum iframe inside that div,
        // so build both here before the script runs.
        const holder = document.createElement("div")
        holder.id = "wtEmbedCode"
        const script = document.createElement("script")
        script.type = "text/javascript"
        script.id = "embedded_forum"
        script.src = scriptUrl(forumUrl)
        holder.appendChild(script)
        host.appendChild(holder)

        // If the forum's script never renders its iframe — blocked, offline, or
        // a wrong address — say so and give a plain way through instead of
        // leaving an empty box.
        const started = Date.now()
        const timer = window.setInterval(() => {
            if (host.querySelector('[id^="wtForumIframe"]')) {
                window.clearInterval(timer)
                return
            }
            if (Date.now() - started > 8000) {
                window.clearInterval(timer)
                setFailed(true)
            }
        }, 500)

        return () => {
            window.clearInterval(timer)
            host.innerHTML = ""
        }
    }, [forumUrl])

    return (
        <div ref={box} style={{ width: "100%", height: "100%", minHeight: 700 }}>
            <div ref={slot} />
            {failed && (
                <p style={{ font: "14px system-ui, sans-serif", padding: "0 16px 16px" }}>
                    The forum did not load.{" "}
                    <a href={forumHome(forumUrl)} target="_blank" rel="noreferrer">
                        Open the forum in a new tab
                    </a>
                </p>
            )}
            {/* React drops element children of <noscript>, so the fallback
                markup goes in as raw HTML: inert text while scripting is on,
                a real link for a visitor with JavaScript off. */}
            <noscript
                dangerouslySetInnerHTML={{
                    __html: '<a href="' + forumHome(forumUrl) + '">Website Toolbox forum</a>',
                }}
            />
        </div>
    )
}

function withProtocol(forumUrl: string): string {
    const address = forumUrl.trim()
    const lower = address.toLowerCase()
    return lower.startsWith("https://") || lower.startsWith("http://") ? address : "https://" + address
}

function forumHome(forumUrl: string): string {
    let base = withProtocol(forumUrl)
    while (base.endsWith("/")) base = base.slice(0, -1)
    return base + "/"
}

function scriptUrl(forumUrl: string): string {
    return forumHome(forumUrl).replace(/\\/$/, "") + "/js/mb/embed.js"
}

addPropertyControls(${FORUM_COMPONENT_EXPORT}, {
    forumUrl: {
        type: ControlType.String,
        title: "Website Toolbox Forum Address",
        placeholder: "https://acme.websitetoolbox.com",
    },
})
`
}

export interface CodeFileRef {
  id: string
  name: string
}

/** Our code file, matched by name (the only thing we can read cheaply). */
export function findForumCodeFile<T extends CodeFileRef>(files: readonly T[]): T | null {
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
