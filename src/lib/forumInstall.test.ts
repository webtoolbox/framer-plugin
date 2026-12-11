import { describe, expect, it } from "vitest"
import {
  FORUM_COMPONENT_EXPORT,
  FORUM_COMPONENT_FILE,
  FORUM_COMPONENT_MARKER,
  forumScriptUrl,
} from "./forumComponent.ts"
import {
  ensureForumCodeFile,
  findForumInstances,
  insertForumIntoPage,
  insertURLOf,
  pageOf,
  readForumPageState,
  type ForumCodeFile,
  type ForumNode,
  type ForumPort,
} from "./forumInstall.ts"
import { buildEmbedSnippet } from "./snippet.ts"

const FORUM = "https://acme.websitetoolbox.com"
const FILE: ForumCodeFile = {
  id: "codeFile/Frm_1",
  name: FORUM_COMPONENT_FILE,
  exports: [{ name: FORUM_COMPONENT_EXPORT, type: "component", insertURL: "https://framer.com/m/x.js" }],
}
const INSTANCE = { id: "node-forum", componentIdentifier: `local-module:codeFile/Frm_1:${FORUM_COMPONENT_EXPORT}` }

interface Harness extends ForumPort {
  created: Array<{ name: string; source: string }>
  inserted: Array<{ url: string; attributes?: { controls?: Record<string, unknown> } }>
}

/** A tiny canvas: page -> frame -> node, plus our instances wherever asked. */
function canvas(opts: {
  file?: boolean
  instances?: Array<{ id: string; parent: string }>
  selection?: string[]
  nodes?: Record<string, { parent: string | null; isPage?: boolean }>
} = {}): Harness {
  const created: Array<{ name: string; source: string }> = []
  const inserted: Array<{ url: string; attributes?: { controls?: Record<string, unknown> } }> = []
  const nodes = opts.nodes ?? {
    "page-1": { parent: null, isPage: true },
    "page-2": { parent: null, isPage: true },
    "frame-1": { parent: "page-1" },
    "frame-2": { parent: "page-2" },
    "node-new": { parent: "frame-1" },
  }
  const extras = opts.instances ?? []
  for (const i of extras) nodes[i.id] = { parent: i.parent }

  return {
    created,
    inserted,
    getCodeFiles: async () => (opts.file ? [FILE] : []),
    createCodeFile: async (name, source) => {
      created.push({ name, source })
      return { ...FILE, id: "codeFile/New_2" }
    },
    addComponentInstance: async (options) => {
      inserted.push(options)
      const node = { id: "node-new" }
      nodes["node-new"] = { parent: "frame-1" }
      return node
    },
    getComponentInstances: async () =>
      (opts.file ? extras : []).map((i) => ({ id: i.id, componentIdentifier: INSTANCE.componentIdentifier })),
    getParent: async (id) => {
      const n = nodes[id]
      if (!n || !n.parent) return null
      const p = nodes[n.parent]
      return { id: n.parent, isPage: !!p?.isPage }
    },
    getSelection: async () => (opts.selection ?? []).map((id) => ({ id })),
  }
}

describe("insertForumIntoPage", () => {
  it("creates the code file when the project has none, then inserts one instance", async () => {
    const p = canvas()
    const result = await insertForumIntoPage(p, { forumUrl: FORUM })
    expect(result).toEqual({
      status: "inserted",
      codeFileId: "codeFile/New_2",
      nodeId: "node-new",
      createdFile: true,
    })
    expect(p.created).toHaveLength(1)
    expect(p.created[0].name).toBe(FORUM_COMPONENT_FILE)
    expect(p.created[0].source).toContain(FORUM_COMPONENT_MARKER)
    expect(p.inserted).toEqual([
      { url: "https://framer.com/m/x.js", attributes: { controls: { forumUrl: FORUM } } },
    ])
  })

  it("reuses an existing code file instead of overwriting it (the user may have edited it)", async () => {
    const p = canvas({ file: true })
    const result = await insertForumIntoPage(p, { forumUrl: FORUM })
    expect(result).toMatchObject({ status: "inserted", createdFile: false, codeFileId: FILE.id })
    expect(p.created).toHaveLength(0)
  })

  it("refuses an empty address without touching the project", async () => {
    const p = canvas()
    const result = await insertForumIntoPage(p, { forumUrl: "  " })
    expect(result.status).toBe("failed")
    expect(p.created).toHaveLength(0)
    expect(p.inserted).toHaveLength(0)
  })

  it("fails with a named reason when the file exists but exports nothing insertable", async () => {
    const p = canvas({ file: true })
    p.getCodeFiles = async () => [{ id: "codeFile/Frm_1", name: FORUM_COMPONENT_FILE, exports: [] }]
    const result = await insertForumIntoPage(p, { forumUrl: FORUM })
    expect(result.status).toBe("failed")
    if (result.status === "failed") expect(result.reason).toContain(FORUM_COMPONENT_EXPORT)
    expect(p.inserted).toHaveLength(0)
  })

  it("surfaces a Framer refusal as a reason, not a crash", async () => {
    const p = canvas()
    p.addComponentInstance = async () => {
      throw new Error("Insufficient permissions")
    }
    const result = await insertForumIntoPage(p, { forumUrl: FORUM })
    expect(result).toEqual({ status: "failed", reason: "Insufficient permissions" })
  })
})

describe("readForumPageState — the anti-stacking guard", () => {
  it("no code file: nothing to add to, nothing to update", async () => {
    const state = await readForumPageState(canvas())
    expect(state).toEqual({ codeFileId: null, currentPage: null, instanceOnPage: null, instancesElsewhere: 0 })
  })

  it("file but no instances: a plain add", async () => {
    const state = await readForumPageState(canvas({ file: true }))
    expect(state.instanceOnPage).toBeNull()
    expect(state.instancesElsewhere).toBe(0)
  })

  it("an instance on the SELECTED node's page is the update target", async () => {
    const state = await readForumPageState(
      canvas({
        file: true,
        instances: [{ id: "node-forum", parent: "frame-1" }],
        selection: ["frame-1"],      // a node on page-1
      }),
    )
    expect(state.instanceOnPage?.id).toBe("node-forum")
    expect(state.currentPage?.id).toBe("page-1")
    expect(state.instancesElsewhere).toBe(0)
  })

  it("the selected node BEING the instance also updates (we select what we insert)", async () => {
    const state = await readForumPageState(
      canvas({ file: true, instances: [{ id: "node-forum", parent: "frame-1" }], selection: ["node-forum"] }),
    )
    expect(state.instanceOnPage?.id).toBe("node-forum")
  })

  it("an instance on ANOTHER page is not the update target — it is reported as elsewhere", async () => {
    const state = await readForumPageState(
      canvas({ file: true, instances: [{ id: "node-other", parent: "frame-2" }], selection: ["frame-1"] }),
    )
    expect(state.instanceOnPage).toBeNull()
    expect(state.currentPage?.id).toBe("page-1")
    expect(state.instancesElsewhere).toBe(1)
  })

  it("nothing selected: the page is unknown, so an existing instance is 'elsewhere'", async () => {
    const state = await readForumPageState(
      canvas({ file: true, instances: [{ id: "node-forum", parent: "frame-1" }] }),
    )
    expect(state.currentPage).toBeNull()
    expect(state.instanceOnPage).toBeNull()
    expect(state.instancesElsewhere).toBe(1)
  })

  it("two instances on two pages: one is the target, the other reported", async () => {
    const state = await readForumPageState(
      canvas({
        file: true,
        instances: [
          { id: "node-a", parent: "frame-1" },
          { id: "node-b", parent: "frame-2" },
        ],
        selection: ["frame-1"],
      }),
    )
    expect(state.instanceOnPage?.id).toBe("node-a")
    expect(state.instancesElsewhere).toBe(1)
  })
})

describe("small helpers", () => {
  it("pageOf walks parents to the page flag", async () => {
    const p = canvas()
    expect(await pageOf(p, "node-new")).toEqual({ id: "page-1" })
    expect(await pageOf(p, "frame-1")).toEqual({ id: "page-1" })
    expect(await pageOf({ ...p, getParent: async () => null }, "x")).toBeNull()
  })

  it("ensureForumCodeFile creates once, reuses after", async () => {
    expect(await ensureForumCodeFile(canvas())).toMatchObject({ created: true })
    expect(await ensureForumCodeFile(canvas({ file: true }))).toMatchObject({ created: false })
  })

  it("insertURLOf / findForumInstances", () => {
    expect(insertURLOf(FILE)).toBe("https://framer.com/m/x.js")
    expect(insertURLOf({ ...FILE, exports: [{ name: "Other", insertURL: "https://framer.com/m/y.js" }] })).toBeNull()
    const nodes: ForumNode[] = [
      { id: "a", componentIdentifier: `local-module:codeFile/Frm_1:${FORUM_COMPONENT_EXPORT}` },
      { id: "b", componentIdentifier: "local-module:codeFile/Other:Thing" },
      { id: "c" },
    ]
    expect(findForumInstances(nodes, "codeFile/Frm_1").map((n) => n.id)).toEqual(["a"])
    expect(findForumInstances(nodes, "codeFile/Nope")).toEqual([])
  })
})

describe("the clipboard fallback snippet (accounts that cannot insert)", () => {
  it("is the WT admin shape, byte-pinned", () => {
    expect(buildEmbedSnippet(FORUM)).toBe(
      "<!--Begin Website Toolbox Forum Embed Code-->\n" +
        '<div id="wtEmbedCode">' +
        `<script type="text/javascript" id="embedded_forum" src="${forumScriptUrl(FORUM)}" ></script>` +
        `<noscript><a href="${FORUM}/">Forum</a></noscript>` +
        "</div>\n" +
        "<!--End Website Toolbox Forum Embed Code-->",
    )
  })

  it("normalises a bare host before it goes on the clipboard", () => {
    expect(buildEmbedSnippet("acme.websitetoolbox.com")).toContain(`${FORUM}/js/mb/embed.js`)
  })
})
