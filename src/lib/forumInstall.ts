/**
 * Installing the forum on the page the user is on.
 *
 * One page, no paste: create (or reuse) the plugin's code file, then insert an
 * instance of it on the current page. Two guards matter:
 *
 *  - **No stacking.** If a forum layer is already on the page the user is
 *    looking at, the action must UPDATE that layer rather than add a second
 *    forum. Framer's plugin API exposes no current-page accessor, so the current
 *    page is resolved from the selection's ancestor chain and each existing
 *    instance's own ancestor chain (both unprotected reads).
 *  - **No dead end.** An account that cannot insert (plan or role) still gets
 *    the snippet, via `snippet.ts`.
 *
 * All Framer calls arrive through a port, so the decisions are unit-testable.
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

/** A canvas node as far as this module needs to see it. */
export interface ForumNode {
  id: string
  componentIdentifier?: string
  name?: string
  /** Set by the caller for page nodes — the ancestor walk stops here. */
  isPage?: boolean
}

export interface ForumPage {
  id: string
  name?: string
}

export interface ForumPort {
  getCodeFiles(): Promise<readonly ForumCodeFile[]>
  createCodeFile(name: string, source: string): Promise<ForumCodeFile>
  addComponentInstance(options: {
    url: string
    attributes?: { controls?: Record<string, unknown> }
  }): Promise<ForumInstance>
  /** All component instances on the canvas (unprotected read). */
  getComponentInstances(): Promise<readonly ForumNode[]>
  /** The parent of a node (with its page flag), or null at the root. */
  getParent(nodeId: string): Promise<ForumNode | null>
  /** The current selection (unprotected read). */
  getSelection(): Promise<readonly ForumNode[]>
}

export interface ForumInput {
  forumUrl: string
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
 * Create or reuse the code file. An existing file is left exactly as it is — the
 * user may have edited the component, and this plugin never overwrites a file it
 * did not just create.
 */
export async function ensureForumCodeFile(
  port: ForumPort,
): Promise<{ file: ForumCodeFile; created: boolean }> {
  const existing = findForumCodeFile(await port.getCodeFiles())
  if (existing) return { file: existing, created: false }
  const file = await port.createCodeFile(FORUM_COMPONENT_FILE, forumComponentSource())
  return { file, created: true }
}

/** Walk up from a node to the page that holds it. */
export async function pageOf(port: ForumPort, nodeId: string): Promise<ForumPage | null> {
  let current = await port.getParent(nodeId)
  let guard = 0
  while (current && guard++ < 64) {
    if (current.isPage) return { id: current.id, name: current.name }
    current = await port.getParent(current.id)
  }
  return null
}

export interface ForumPageState {
  codeFileId: string | null
  /** The folder/page the selection sits on, when we can tell. */
  currentPage: ForumPage | null
  /** Our instance that is already on the current page — the update target. */
  instanceOnPage: ForumInstance | null
  /** Our instances anywhere in the project (a step above the current page). */
  instancesElsewhere: number
}

/**
 * What the panel should offer. Reads only unprotected APIs:
 * code files, all component instances, the selection, and parent links.
 */
export async function readForumPageState(port: ForumPort): Promise<ForumPageState> {
  const file = findForumCodeFile(await port.getCodeFiles())
  if (!file) return { codeFileId: null, currentPage: null, instanceOnPage: null, instancesElsewhere: 0 }

  const instances = (await port.getComponentInstances()).filter((n) =>
    isForumInstance(n.componentIdentifier, file.id),
  )
  if (instances.length === 0) {
    return { codeFileId: file.id, currentPage: null, instanceOnPage: null, instancesElsewhere: 0 }
  }

  // The page the user is looking at: from the selection when there is one (a
  // selected node's page is the visible page), else unknown.
  const selection = await port.getSelection()
  const currentPage = selection.length ? await pageOf(port, selection[0].id) : null

  let instanceOnPage: ForumInstance | null = null
  let elsewhere = 0
  for (const instance of instances) {
    const page = await pageOf(port, instance.id)
    const onCurrent =
      (currentPage && page && page.id === currentPage.id) ||
      selection.some((s) => s.id === instance.id)
    if (onCurrent) instanceOnPage = instanceOnPage ?? instance
    else elsewhere += 1
  }

  return { codeFileId: file.id, currentPage, instanceOnPage, instancesElsewhere: elsewhere }
}

/** True when the instance is one of ours, so an update can target it. */
export function isOurInstance(node: ForumNode, codeFileId: string): boolean {
  return isForumInstance(node.componentIdentifier, codeFileId)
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
      attributes: { controls: { forumUrl: input.forumUrl } },
    })
    return { status: "inserted", codeFileId: file.id, nodeId: node.id, createdFile: created }
  } catch (error) {
    return { status: "failed", reason: reasonOf(error) }
  }
}

/** Whether a list of canvas nodes holds one of our instances. */
export function findForumInstances<T extends ForumInstance>(
  nodes: readonly T[],
  codeFileId: string,
): T[] {
  return nodes.filter((n) => isForumInstance(n.componentIdentifier, codeFileId))
}
