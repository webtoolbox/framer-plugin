import { framer, isWebPageNode, useIsAllowedTo } from "@framer/plugin"
import type { ComponentInstanceNode } from "@framer/plugin"
import { useCallback, useEffect, useMemo, useState } from "react"
import { validateForumAddress } from "./lib/embedUrl.ts"
import { classifyForumHost } from "./lib/forumHost.ts"
import { FORUM_COMPONENT_FILE } from "./lib/forumComponent.ts"
import {
  insertForumIntoPage,
  readForumPageState,
  type ForumPageState,
  type ForumPort,
} from "./lib/forumInstall.ts"
import { buildEmbedSnippet } from "./lib/snippet.ts"
import "./App.css"

framer.showUI({
  position: "top right",
  width: 300,
  height: 360,
})

interface Status {
  kind: "idle" | "ok" | "error"
  message: string
}

/**
 * The Framer calls this panel is allowed to make, in the shape the install
 * module wants. `isComponentInstanceNode` / `isWebPageNode` are the public type
 * guards for the node classes.
 */
function readPort(): ForumPort {
  return {
    getCodeFiles: () => framer.getCodeFiles(),
    createCodeFile: (name, source) => framer.createCodeFile(name, source),
    addComponentInstance: (options) => framer.addComponentInstance(options),
    getComponentInstances: async () =>
      (await framer.getNodesWithType("ComponentInstanceNode")).map((n) => ({
        id: n.id,
        componentIdentifier: n.componentIdentifier,
      })),
    getParent: async (id) => {
      const parent = await framer.getParent(id)
      if (!parent) return null
      return {
        id: parent.id,
        name: (parent as unknown as { name?: string }).name,
        // The ancestor walk stops at the page that holds the node.
        isPage: isWebPageNode(parent),
      }
    },
    getSelection: async () =>
      (await framer.getSelection()).map((n) => ({
        id: n.id,
        name: (n as unknown as { name?: string }).name,
      })),
  }
}

export function App() {
  const [forumUrl, setForumUrl] = useState("")
  const [status, setStatus] = useState<Status>({ kind: "idle", message: "" })
  // Framer's publishing checklist wants a confirmation before an action that
  // inserts content the user may not expect — this inserts a layer onto their page.
  const [confirming, setConfirming] = useState(false)
  const [customAcknowledged, setCustomAcknowledged] = useState(false)
  const [working, setWorking] = useState(false)
  const [pageState, setPageState] = useState<ForumPageState>({
    codeFileId: null,
    currentPage: null,
    instanceOnPage: null,
    instancesElsewhere: 0,
  })

  const address = useMemo(() => validateForumAddress(forumUrl), [forumUrl])
  const liveError = !address.ok && forumUrl.trim() !== "" ? address.error : null
  // Every write this panel makes is a protected method, so gate the controls on
  // Framer's own permission check rather than calling and failing.
  const canInstall = useIsAllowedTo("createCodeFile", "addComponentInstance", "setAttributes")
  const host = address.ok ? classifyForumHost(address.hostname) : null
  const customHost = host?.kind === "custom" ? host.hostname : null

  const refreshState = useCallback(async () => {
    try {
      setPageState(await readForumPageState(readPort()))
    } catch {
      /* Non-fatal: the panel then offers the plain add path. */
    }
  }, [])

  useEffect(() => {
    void refreshState()
    const unsubscribe = framer.subscribeToSelection(() => {
      void refreshState()
    })
    return unsubscribe
  }, [refreshState])

  const updating = pageState.instanceOnPage !== null
  const actionLabel = updating ? "Update this forum's address" : "Add forum to this page"

  const resetForm = () => {
    setConfirming(false)
    setCustomAcknowledged(false)
  }

  const handleStart = () => {
    const built = validateForumAddress(forumUrl)
    if (!built.ok) {
      setStatus({ kind: "error", message: built.error })
      return
    }
    setStatus({ kind: "idle", message: "" })
    setCustomAcknowledged(false)
    setConfirming(true)
  }

  const handleConfirm = async () => {
    const built = validateForumAddress(forumUrl)
    if (!built.ok) {
      resetForm()
      setStatus({ kind: "error", message: built.error })
      return
    }
    setWorking(true)

    if (updating && pageState.instanceOnPage) {
      // The page already carries a forum layer: write the address onto it rather
      // than stacking a second forum.
      try {
        const node = (await framer.getNode(pageState.instanceOnPage.id)) as ComponentInstanceNode | null
        if (!node) throw new Error("the forum layer is no longer on this page")
        await node.setAttributes({ controls: { forumUrl: built.address } })
        setStatus({ kind: "ok", message: "This page's forum now uses that address." })
      } catch (error) {
        setStatus({
          kind: "error",
          message: `Couldn't update the forum layer: ${
            error instanceof Error ? error.message : String(error)
          }`,
        })
      }
      setWorking(false)
      resetForm()
      await refreshState()
      return
    }

    const result = await insertForumIntoPage(readPort(), { forumUrl: built.address })
    setWorking(false)
    resetForm()

    if (result.status === "failed") {
      setStatus({
        kind: "error",
        message:
          `Couldn't add the forum to this page: ${result.reason}. ` +
          "Use Copy code and paste it into an Embed component instead.",
      })
      return
    }

    try {
      const node = (await framer.getNode(result.nodeId)) as ComponentInstanceNode | null
      // Fill the page width, and give the forum a usable height before the embed
      // script starts resizing itself.
      await node?.setAttributes({ width: "100%", height: 700 })
      await framer.setSelection([result.nodeId])
      await framer.zoomIntoView([result.nodeId])
    } catch {
      /* Sizing/selection are conveniences; the layer is already inserted. */
    }
    setStatus({
      kind: "ok",
      message: result.createdFile
        ? `Forum added to this page (as ${FORUM_COMPONENT_FILE}). Publish to see it.`
        : "Forum added to this page. Publish to see it.",
    })
    await refreshState()
  }

  const handleCopy = async () => {
    const built = validateForumAddress(forumUrl)
    if (!built.ok) {
      setStatus({ kind: "error", message: built.error })
      return
    }
    try {
      await navigator.clipboard.writeText(buildEmbedSnippet(built.address))
      setStatus({
        kind: "ok",
        message:
          "Embed code copied — paste it into an Embed component (Insert → Embed, HTML).",
      })
    } catch (e) {
      setStatus({
        kind: "error",
        message: `Couldn't copy to the clipboard: ${
          e instanceof Error ? e.message : String(e)
        }.`,
      })
    }
  }

  return (
    <main className="wtbx-plugin">
      <div className="wtbx-field">
        <label htmlFor="wtx-forum-url">Website Toolbox Forum Address</label>
        <input
          id="wtx-forum-url"
          type="url"
          placeholder="https://acme.websitetoolbox.com"
          value={forumUrl}
          onChange={(e) => {
            setForumUrl(e.target.value)
            resetForm()
          }}
        />
      </div>

      {liveError && <p className="wtbx-status-error">{liveError}</p>}

      {customHost && (
        <p className="wtbx-note">
          <b>{customHost}</b> is a custom domain, which this plugin cannot verify
          from the browser — you will confirm it before anything is added.
        </p>
      )}

      {updating && !confirming && (
        <p className="wtbx-status-ok">
          This page already has a Website Toolbox forum layer — this action changes
          its address instead of adding a second forum.
        </p>
      )}

      {!updating && pageState.instancesElsewhere > 0 && !confirming && (
        <p className="wtbx-note">
          A Website Toolbox forum layer already exists in this project, and Framer
          doesn't tell a plugin which page it is on. Select that layer to update
          it, or continue to add the forum to the page you are on.
        </p>
      )}

      {confirming ? (
        <div className="wtbx-confirm">
          <p className="wtbx-confirm-title">
            {updating ? "Update this forum's address?" : "Add the forum to this page?"}
          </p>
          <p className="wtbx-note">
            {updating ? (
              <>
                This writes the new address onto the forum layer that is already on{" "}
                <b>this page</b>. Publish the site to see it.
              </>
            ) : (
              <>
                This adds a Website Toolbox forum layer to <b>the page you are on</b> —
                the forum's own page, not every page of the site. You can move or
                resize it afterwards. Publish the site to see the forum.
              </>
            )}
          </p>
          {customHost && (
            <>
              <p className="wtbx-note">
                We could not confirm that <b>{customHost}</b> is a Website Toolbox
                forum, and the published page would load a script from it.
              </p>
              <label className="wtbx-checkbox">
                <input
                  type="checkbox"
                  checked={customAcknowledged}
                  onChange={(e) => setCustomAcknowledged(e.target.checked)}
                />
                I have confirmed this is my forum's address
              </label>
            </>
          )}
          <div className="wtbx-actions">
            <button
              className="framer-button-primary"
              onClick={handleConfirm}
              disabled={working || (customHost !== null && !customAcknowledged)}
            >
              {working
                ? updating
                  ? "Updating…"
                  : "Adding…"
                : updating
                  ? "Confirm & update"
                  : "Confirm & add"}
            </button>
            <button onClick={resetForm} disabled={working}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="wtbx-actions">
          <button
            className="framer-button-primary"
            onClick={handleStart}
            disabled={!address.ok || !canInstall}
            title={
              canInstall
                ? undefined
                : "This account can't add layers or code files to the project — use Copy code."
            }
          >
            {actionLabel}
          </button>
          {!canInstall && (
            <button onClick={handleCopy} disabled={!address.ok}>
              Copy code
            </button>
          )}
        </div>
      )}

      {!canInstall && (
        <p className="wtbx-note">
          This account can't add layers or code files to a Framer project (the plan
          or the role doesn't allow it). Use <b>Copy code</b> and paste the snippet
          into an <b>Embed</b> component on the page instead — Insert → Embed, then
          set it to HTML.
        </p>
      )}

      {status.kind !== "idle" && (
        <p className={status.kind === "error" ? "wtbx-status-error" : "wtbx-status-ok"}>
          {status.message}
        </p>
      )}
    </main>
  )
}
