import { describe, expect, it } from "vitest"
import {
  FORUM_COMPONENT_EXPORT,
  FORUM_COMPONENT_FILE,
  FORUM_COMPONENT_MARKER,
} from "./forumComponent.ts"
import {
  ensureForumCodeFile,
  findForumInstances,
  insertForumIntoPage,
  insertURLOf,
  type ForumCodeFile,
  type ForumPort,
} from "./forumInstall.ts"

const FORUM = "https://acme.websitetoolbox.com"
const FILE: ForumCodeFile = {
  id: "codeFile/Frm_1",
  name: FORUM_COMPONENT_FILE,
  exports: [{ name: FORUM_COMPONENT_EXPORT, type: "component", insertURL: "https://framer.com/m/x.js" }],
}

function port(overrides: Partial<ForumPort> = {}, files: readonly ForumCodeFile[] = []): ForumPort & {
  created: Array<{ name: string; source: string }>
  inserted: Array<{ url: string; attributes?: { controls?: Record<string, unknown> } }>
} {
  const created: Array<{ name: string; source: string }> = []
  const inserted: Array<{ url: string; attributes?: { controls?: Record<string, unknown> } }> = []
  return {
    created,
    inserted,
    getCodeFiles: async () => files,
    createCodeFile: async (name, source) => {
      created.push({ name, source })
      return { ...FILE, id: "codeFile/New_2" }
    },
    addComponentInstance: async (options) => {
      inserted.push(options)
      return { id: "node-1" }
    },
    ...overrides,
  }
}

describe("insertForumIntoPage", () => {
  it("creates the code file when the project has none, then inserts one instance", async () => {
    const p = port()
    const result = await insertForumIntoPage(p, { forumUrl: FORUM, fullWidth: false })

    expect(result).toEqual({
      status: "inserted",
      codeFileId: "codeFile/New_2",
      nodeId: "node-1",
      createdFile: true,
    })
    expect(p.created).toHaveLength(1)
    expect(p.created[0].name).toBe(FORUM_COMPONENT_FILE)
    expect(p.created[0].source).toContain(FORUM_COMPONENT_MARKER)
    // The address and the toggle ride on the instance, not in the code.
    expect(p.inserted).toEqual([
      {
        url: "https://framer.com/m/x.js",
        attributes: { controls: { forumUrl: FORUM, fullWidth: false } },
      },
    ])
  })

  it("reuses an existing code file instead of overwriting it (the user may have edited it)", async () => {
    const p = port({}, [FILE])
    const result = await insertForumIntoPage(p, { forumUrl: FORUM, fullWidth: true })
    expect(result).toMatchObject({ status: "inserted", createdFile: false, codeFileId: FILE.id })
    expect(p.created).toHaveLength(0)
  })

  it("refuses an empty address without touching the project", async () => {
    const p = port()
    const result = await insertForumIntoPage(p, { forumUrl: "  ", fullWidth: true })
    expect(result.status).toBe("failed")
    expect(p.created).toHaveLength(0)
    expect(p.inserted).toHaveLength(0)
  })

  it("fails with a named reason when the file exists but exports nothing insertable", async () => {
    const p = port({}, [{ id: "codeFile/Frm_1", name: FORUM_COMPONENT_FILE, exports: [] }])
    const result = await insertForumIntoPage(p, { forumUrl: FORUM, fullWidth: true })
    expect(result.status).toBe("failed")
    if (result.status === "failed") expect(result.reason).toContain(FORUM_COMPONENT_EXPORT)
    expect(p.inserted).toHaveLength(0)
  })

  it("surfaces a Framer refusal as a reason, not a crash", async () => {
    const p = port({
      addComponentInstance: async () => {
        throw new Error("Insufficient permissions")
      },
    })
    const result = await insertForumIntoPage(p, { forumUrl: FORUM, fullWidth: true })
    expect(result).toEqual({ status: "failed", reason: "Insufficient permissions" })
  })
})

describe("ensureForumCodeFile", () => {
  it("creates once, reuses after", async () => {
    const empty = port()
    expect(await ensureForumCodeFile(empty)).toMatchObject({ created: true })
    const existing = port({}, [FILE])
    expect(await ensureForumCodeFile(existing)).toMatchObject({ created: false })
    expect(existing.created).toHaveLength(0)
  })
})

describe("insertURLOf / findForumInstances", () => {
  it("picks the insertURL of our export only", () => {
    expect(insertURLOf(FILE)).toBe("https://framer.com/m/x.js")
    expect(
      insertURLOf({ ...FILE, exports: [{ name: "SomethingElse", insertURL: "https://framer.com/m/y.js" }] }),
    ).toBeNull()
    expect(insertURLOf({ ...FILE, exports: [{ name: FORUM_COMPONENT_EXPORT }] })).toBeNull()
  })

  it("finds our instances on the canvas, ignoring other components", () => {
    const nodes = [
      { id: "a", componentIdentifier: `local-module:codeFile/Frm_1:${FORUM_COMPONENT_EXPORT}` },
      { id: "b", componentIdentifier: "local-module:codeFile/Other:Thing" },
      { id: "c" },
    ]
    expect(findForumInstances(nodes, "codeFile/Frm_1").map((n) => n.id)).toEqual(["a"])
    expect(findForumInstances(nodes, "codeFile/Nope")).toEqual([])
  })
})
