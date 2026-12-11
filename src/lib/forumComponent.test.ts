import { describe, expect, it } from "vitest"
import {
  FORUM_COMPONENT_EXPORT,
  FORUM_COMPONENT_FILE,
  FORUM_COMPONENT_MARKER,
  findForumCodeFile,
  forumComponentIdentifier,
  forumComponentSource,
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
    // Framer code files may import only these bare specifiers without a URL import.
    const bare = [...source.matchAll(/from "([^"]+)"/g)].map((m) => m[1])
    expect(new Set(bare)).toEqual(new Set(["react", "framer"]))
  })

  it("injects the snippet shape WT's embed script looks for", () => {
    // embed_uncompiled.js reads div#wtEmbedCode and script#embedded_forum (or
    // the div's child script) to build the forum iframe inside that div.
    expect(source).toContain('holder.id = "wtEmbedCode"')
    expect(source).toContain('script.id = "embedded_forum"')
    expect(source).toContain("script.src = scriptUrl(forumUrl, fullWidth)")
    expect(source).toContain("host.appendChild(holder)")
    // No document.write: the script must not depend on the parser still running.
    expect(source).not.toContain("document.write")
  })

  it("re-injects when the address or the toggle changes, and cleans up", () => {
    expect(source).toContain("}, [forumUrl, fullWidth])")
    expect(source).toContain("host.innerHTML = \"\"")
  })

  it("carries the address as a property control, never baked into the file", () => {
    expect(source).toContain("ControlType.String")
    expect(source).toContain("ControlType.Boolean")
    // The src always comes from the prop — no address is written into the file.
    expect(source).not.toMatch(/script\.src\s*=\s*"https?:/)
  })

  it("the emitted scriptUrl is the same code the panel validates with (executed)", () => {
    // Slice the function we actually write into the user's project, strip the TS
    // annotations, and RUN it: a drift between the panel's validator and the
    // component's runtime rule would otherwise only show up on a published page.
    const emitted = source.slice(
      source.indexOf("function scriptUrl("),
      source.indexOf("addPropertyControls(WebsiteToolboxForum"),
    )
    const runnable = emitted.replace(/: string/g, "").replace(/: boolean/g, "")
    const runtimeScriptUrl = new Function(`${runnable}; return scriptUrl`)() as (
      url: string,
      fullWidth: boolean,
    ) => string
    for (const [url, fullWidth] of [
      [FORUM, true],
      [FORUM, false],
      [`${FORUM}///`, true],
      [`  ${FORUM}  `, false],
      ["acme.websitetoolbox.com", true],
      ["acme.websitetoolbox.com", false],
      ["http://acme.websitetoolbox.com", true],
    ] as Array<[string, boolean]>) {
      expect(runtimeScriptUrl(url, fullWidth), `${url} fw=${fullWidth}`).toBe(
        forumScriptUrl(url, fullWidth),
      )
      // and the scheme is always present in what lands in the DOM
      expect(runtimeScriptUrl(url, fullWidth)).toMatch(/^https?:\/\//)
    }
  })

  it("forumScriptUrl: base + fullwidth rule", () => {
    expect(forumScriptUrl(FORUM, true)).toBe(`${FORUM}/js/mb/embed.js`)
    expect(forumScriptUrl(FORUM, false)).toBe(`${FORUM}/js/mb/embed.js?fullwidth=0`)
    expect(forumScriptUrl(`${FORUM}///`, true)).toBe(`${FORUM}/js/mb/embed.js`)
    expect(forumScriptUrl(`  ${FORUM}  `, false)).toBe(`${FORUM}/js/mb/embed.js?fullwidth=0`)
  })
})

describe("recognising our file and our instances", () => {
  it("finds the code file by name, case-insensitively", () => {
    const files = [{ id: "codeFile/Abc_1", name: "Other.tsx" }, { id: "codeFile/Xyz_2", name: "websitetoolboxforum.tsx" }]
    expect(findForumCodeFile(files)?.id).toBe("codeFile/Xyz_2")
    expect(findForumCodeFile([{ id: "codeFile/1", name: "Other.tsx" }])).toBeNull()
  })

  it("matches an instance by code-file id + export, not by the whole identifier", () => {
    // Framer builds `local-module:codeFile/<fileId>:<export>` (and a
    // `module:<id>/<version>/…` form for cross-project inserts).
    const id = "codeFile/Xyz_2"
    expect(isForumInstance(forumComponentIdentifier(id), id)).toBe(true)
    expect(isForumInstance(`local-module:${forumComponentIdentifier(id)}`, id)).toBe(true)
    expect(isForumInstance("local-module:codeFile/Other_9:WebsiteToolboxForum", id)).toBe(false)
    expect(isForumInstance("local-module:codeFile/Xyz_2:OtherThing", id)).toBe(false)
    expect(isForumInstance(undefined, id)).toBe(false)
  })
})
