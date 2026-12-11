/**
 * Installing the forum on the page the user is on.
 *
 * One page, no paste: create (or reuse) the plugin's code file, then insert an
 * instance of it on the current page and keep it selected, so pressing the
 * button again updates that instance instead of stacking a second forum on the
 * page. All Framer calls arrive through a port, so the decision is unit-testable
 * without Framer.
 */
import {
  FORUM_COMPONENT_EXPORT,
  FORUM_COMPONENT_FILE,
  findForumCodeFile,
  forumComponentSource,
  isForumInstance,
} from "./forumComponent.ts"

export interface ForumComponentExport {
  name: string
  type?: string
  insertURL?: string
}

export interface ForumCodeFile {
  id: string
  name: string
  exports: readonly ForumComponentExport[]
}

export interface ForumInstance {
  id: string
  componentIdentifier?: string
}

export interface ForumPort {
  getCodeFiles(): Promise<readonly ForumCodeFile[]>
  createCodeFile(name: string, source: string): Promise<ForumCodeFile>
  addComponentInstance(options: {
    url: string
    attributes?: { controls?: Record<string, unknown> }
  }): Promise<ForumInstance>
}

export interface ForumInput {
  forumUrl: string
  fullWidth: boolean
}

export type ForumInsertResult =
  | { status: "inserted"; codeFileId: string; nodeId: string; createdFile: boolean }
  | { status: "failed"; reason: string }

/** The component export's insertable URL, if the file actually exports one. */
export function insertURLOf(file: ForumCodeFile): string | null {
  const found = file.exports.find(
    (e) => e.name === FORUM_COMPONENT_EXPORT && typeof e.insertURL === "string" && e.insertURL,
  )
  return found?.insertURL ?? null
}

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Create or reuse the code file. An existing file is left exactly as it is —
 * the user may have edited the component, and this plugin never overwrites a
 * file it did not just create.
 */
export async function ensureForumCodeFile(
  port: ForumPort,
): Promise<{ file: ForumCodeFile; created: boolean }> {
  const existing = findForumCodeFile(await port.getCodeFiles())
  if (existing) return { file: existing, created: false }
  const file = await port.createCodeFile(FORUM_COMPONENT_FILE, forumComponentSource())
  return { file, created: true }
}

export async function insertForumIntoPage(
  port: ForumPort,
  input: ForumInput,
): Promise<ForumInsertResult> {
  if (!input.forumUrl.trim()) {
    return { status: "failed", reason: "Enter your Website Toolbox forum address first." }
  }
  try {
    const { file, created } = await ensureForumCodeFile(port)
    const url = insertURLOf(file)
    if (!url) {
      return {
        status: "failed",
        reason:
          `${FORUM_COMPONENT_FILE} exists in this project but does not export ` +
          `${FORUM_COMPONENT_EXPORT} — rename or remove that file and try again.`,
      }
    }
    const node = await port.addComponentInstance({
      url,
      attributes: {
        controls: { forumUrl: input.forumUrl, fullWidth: input.fullWidth },
      },
    })
    return { status: "inserted", codeFileId: file.id, nodeId: node.id, createdFile: created }
  } catch (error) {
    return { status: "failed", reason: reasonOf(error) }
  }
}

/** Whether a canvas node is our forum instance (so the panel updates, not stacks). */
export function findForumInstances<T extends ForumInstance>(
  nodes: readonly T[],
  codeFileId: string,
): T[] {
  return nodes.filter((n) => isForumInstance(n.componentIdentifier, codeFileId))
}
