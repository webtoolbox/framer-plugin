import { describe, expect, it } from "vitest"
import {
  FORUM_COMPONENT_EXPORT,
  FORUM_COMPONENT_FILE,
  FORUM_COMPONENT_MARKER,
  findForumCodeFile,
  forumComponentIdentifier,
  forumComponentSource,
  forumHomeUrl,
  forumScriptUrl,
  isForumInstance,
} from "./forumComponent.ts"

const FORUM = "https://acme.websitetoolbox.com"

describe("the component the plugin puts in the user's project", () => {
  const source = forumComponentSource()

  it("is a Framer code component with our marker and the agreed file/export names", () => {
    expect(FORUM_COMPONENT_FILE).toBe("WebsiteToolboxForum.tsx")
    expect(source).toContain(FORUM_COMPONENT_MARKER)
    expect(source).toContain(`export default function ${FORUM_COMPONENT_EXPORT}(`)
    expect(source).toContain("addPropertyControls")
    const bare = [...source.matchAll(/from "([^"]+)"/g)].map((m) => m[1])
    expect(new Set(bare)).toEqual(new Set(["react", "framer"]))
  })

  it("injects the snippet shape WT's embed script looks for", () => {
    expect(source).toContain('holder.id = "wtEmbedCode"')
    expect(source).toContain('script.id = "embedded_forum"')
    expect(source).toContain("script.src = scriptUrl(forumUrl)")
    expect(source).toContain("host.appendChild(holder)")
    expect(source).not.toContain("document.write")
  })

  it("clears its own slot, never React's tree", () => {
    // The injected snippet goes into a dedicated slot div; clearing the outer
    // box with innerHTML would wipe the React children rendered in it.
    expect(source).toContain('const slot = useRef<HTMLDivElement>(null)')
    expect(source).toMatch(/return \(\) => \{\s*window\.clearInterval\(timer\)\s*host\.innerHTML = ""/)
  })

  it("offers a way through when the forum never loads", () => {
    // A blocked/offline script or a wrong address must not leave a blank box.
    expect(source).toContain("const [failed, setFailed] = useState(false)")
    expect(source).toContain("setFailed(true)")
    expect(source).toContain("The forum did not load.")
    expect(source).toContain("Open the forum in a new tab")
    expect(source).toMatch(/started > 8000/)
  })

  it("carries a no-JS fallback link in the published HTML", () => {
    // React drops element children of <noscript>, so it must be raw HTML.
    expect(source).toContain("<noscript")
    expect(source).toContain("dangerouslySetInnerHTML")
    expect(source).toContain(
      '__html: \'<a href="\' + forumHome(forumUrl) + \'">Website Toolbox forum</a>\'',
    )
  })

  it("no longer carries the full-width flag (inert on Framer)", () => {
    expect(source).not.toContain("fullwidth")
    expect(source).not.toContain("fullWidth")
  })

  it("carries the address as a property control, never baked into the file", () => {
    expect(source).toContain("ControlType.String")
    expect(source).not.toMatch(/script\.src\s*=\s*"https?:/)
  })

  it("the emitted URL rules are the same code the panel validates with (executed)", () => {
    const slice = (from: string, to: string) =>
      source.slice(source.indexOf(from), source.indexOf(to))
    const runnable = slice("function withProtocol", "addPropertyControls(WebsiteToolboxForum")
      .replace(/: string/g, "")
    const runtime = new Function(
      `${runnable}; return { scriptUrl, forumHome }`,
    )() as { scriptUrl: (u: string) => string; forumHome: (u: string) => string }
    for (const url of [
      FORUM,
      `${FORUM}/`,
      `  ${FORUM}  `,
      "acme.websitetoolbox.com",
      "http://acme.websitetoolbox.com",
      "https://forum.example.co.uk:8080",
    ]) {
      expect(runtime.scriptUrl(url), url).toBe(forumScriptUrl(url))
      expect(runtime.forumHome(url), url).toBe(forumHomeUrl(url))
      // a scheme-less src would resolve relative to the published site
      expect(runtime.scriptUrl(url)).toMatch(/^https?:\/\//)
    }
  })

  it("forumScriptUrl / forumHomeUrl: <forum>/js/mb/embed.js and the home link", () => {
    expect(forumScriptUrl(FORUM)).toBe(`${FORUM}/js/mb/embed.js`)
    expect(forumScriptUrl(`${FORUM}///`)).toBe(`${FORUM}/js/mb/embed.js`)
    expect(forumScriptUrl("acme.websitetoolbox.com")).toBe(`${FORUM}/js/mb/embed.js`)
    expect(forumHomeUrl(FORUM)).toBe(`${FORUM}/`)
    expect(forumHomeUrl("acme.websitetoolbox.com")).toBe(`${FORUM}/`)
  })
})

describe("recognising our file and our instances", () => {
  it("finds the code file by name, case-insensitively", () => {
    const files = [{ id: "codeFile/Abc_1", name: "Other.tsx" }, { id: "codeFile/Xyz_2", name: "websitetoolboxforum.tsx" }]
    expect(findForumCodeFile(files)?.id).toBe("codeFile/Xyz_2")
    expect(findForumCodeFile([{ id: "codeFile/1", name: "Other.tsx" }])).toBeNull()
  })

  it("matches an instance by code-file id + export, not by the whole identifier", () => {
    const id = "codeFile/Xyz_2"
    expect(isForumInstance(forumComponentIdentifier(id), id)).toBe(true)
    expect(isForumInstance(`local-module:${forumComponentIdentifier(id)}`, id)).toBe(true)
    expect(isForumInstance("local-module:codeFile/Other_9:WebsiteToolboxForum", id)).toBe(false)
    expect(isForumInstance("local-module:codeFile/Xyz_2:OtherThing", id)).toBe(false)
    expect(isForumInstance(undefined, id)).toBe(false)
  })
})
