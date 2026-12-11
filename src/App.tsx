import { framer, isComponentInstanceNode, useIsAllowedTo } from "@framer/plugin"
import type { ComponentInstanceNode } from "@framer/plugin"
import { useCallback, useEffect, useMemo, useState } from "react"
import { buildEmbedUrl } from "./lib/embedUrl.ts"
import { classifyForumHost } from "./lib/forumHost.ts"
import {
  FORUM_COMPONENT_FILE,
  findForumCodeFile,
  isForumInstance,
} from "./lib/forumComponent.ts"
import { insertForumIntoPage } from "./lib/forumInstall.ts"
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

/** The label can't say what it will touch until we know what's on the page. */
type Action =
  | { kind: "insert"; label: string }
  | { kind: "update"; label: string; nodeId: string }

async function selectedForumNode(codeFileId: string): Promise<ComponentInstanceNode | null> {
  const selection = await framer.getSelection()
  const node = selection.find(
    (n): n is ComponentInstanceNode =>
      isComponentInstanceNode(n) && isForumInstance(n.componentIdentifier, codeFileId),
  )
  return node ?? null
}

export function App() {
  const [forumUrl, setForumUrl] = useState("")
  const [fullWidth, setFullWidth] = useState(true)
  const [status, setStatus] = useState<Status>({ kind: "idle", message: "" })
  // Framer's publishing checklist wants a confirmation before an action that
  // inserts content the user may not expect — this inserts a layer onto their page.
  const [confirming, setConfirming] = useState(false)
  const [customAcknowledged, setCustomAcknowledged] = useState(false)
  const [working, setWorking] = useState(false)
  const [codeFileId, setCodeFileId] = useState<string | null>(null)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)

  const preview = useMemo(() => buildEmbedUrl({ forumUrl, fullWidth }), [forumUrl, fullWidth])
  const liveError = !preview.ok && forumUrl.trim() !== "" ? preview.error : null
  // Every write this panel makes is a protected method, so gate the control on
  // Framer's own permission check rather than calling and failing.
  const canInstall = useIsAllowedTo("createCodeFile", "addComponentInstance", "setAttributes")
  const host = preview.ok ? classifyForumHost(preview.hostname) : null
  const customHost = host?.kind === "custom" ? host.hostname : null

  // Which of our instances is selected decides whether the button inserts or
  // updates — pressing it twice must not stack two forums on one page.
  const refreshSelection = useCallback(async (fileId: string | null) => {
    if (!fileId) {
      setSelectedNodeId(null)
      return
    }
    try {
      const node = await selectedForumNode(fileId)
      setSelectedNodeId(node?.id ?? null)
    } catch {
      setSelectedNodeId(null)
    }
  }, [])

  useEffect(() => {
    let active = true
    framer
      .getCodeFiles()
      .then((files) => {
        if (!active) return
        const file = findForumCodeFile(files)
        setCodeFileId(file?.id ?? null)
        void refreshSelection(file?.id ?? null)
      })
      .catch(() => {
        /* Not fatal: the insert path reports its own failure. */
      })
    const unsubscribe = framer.subscribeToSelection((selection) => {
      if (!active) return
      setCodeFileId((fileId) => {
        if (fileId) {
          const node = selection.find(
            (n) => isComponentInstanceNode(n) && isForumInstance(n.componentIdentifier, fileId),
          )
          setSelectedNodeId(node?.id ?? null)
        }
        return fileId
      })
    })
    return () => {
      active = false
      unsubscribe()
    }
  }, [refreshSelection])

  const action: Action = selectedNodeId
    ? { kind: "update", label: "Update the forum on this page", nodeId: selectedNodeId }
    : { kind: "insert", label: "Add forum to this page" }

  const resetForm = () => {
    setConfirming(false)
    setCustomAcknowledged(false)
  }

  const handleStart = () => {
    const built = buildEmbedUrl({ forumUrl, fullWidth })
    if (!built.ok) {
      setStatus({ kind: "error", message: built.error })
      return
    }
    setStatus({ kind: "idle", message: "" })
    setCustomAcknowledged(false)
    setConfirming(true)
  }

  const handleConfirm = async () => {
    const built = buildEmbedUrl({ forumUrl, fullWidth })
    if (!built.ok) {
      resetForm()
      setStatus({ kind: "error", message: built.error })
      return
    }
    setWorking(true)
    let nextCodeFileId = codeFileId

    if (action.kind === "update") {
      // The instance is already on the page: write the new address onto it.
      try {
        const node = (await framer.getNode(action.nodeId)) as ComponentInstanceNode | null
        if (!node) throw new Error("the forum layer is no longer on this page")
        await node.setAttributes({ controls: { forumUrl, fullWidth } })
        setStatus({ kind: "ok", message: "The forum on this page now uses this address." })
        await refreshSelection(nextCodeFileId)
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
      return
    }

    const result = await insertForumIntoPage(
      {
        getCodeFiles: () => framer.getCodeFiles(),
        createCodeFile: (name, source) => framer.createCodeFile(name, source),
        addComponentInstance: (options) => framer.addComponentInstance(options),
      },
      { forumUrl, fullWidth },
    )
    setWorking(false)
    resetForm()

    if (result.status === "failed") {
      setStatus({ kind: "error", message: `Couldn't add the forum to this page: ${result.reason}` })
      return
    }

    nextCodeFileId = result.codeFileId
    setCodeFileId(result.codeFileId)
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
    setSelectedNodeId(result.nodeId)
    setStatus({
      kind: "ok",
      message: result.createdFile
        ? `Forum added to this page (as ${FORUM_COMPONENT_FILE}). Publish to see it.`
        : "Forum added to this page. Publish to see it.",
    })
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

      <label className="wtbx-checkbox">
        <input
          type="checkbox"
          checked={fullWidth}
          onChange={(e) => {
            setFullWidth(e.target.checked)
            resetForm()
          }}
        />
        Full width
      </label>

      {liveError && <p className="wtbx-status-error">{liveError}</p>}

      {customHost && (
        <p className="wtbx-note">
          <b>{customHost}</b> is a custom domain, which this plugin cannot verify
          from the browser — you will confirm it before anything is added.
        </p>
      )}

      {confirming ? (
        <div className="wtbx-confirm">
          <p className="wtbx-confirm-title">
            {action.kind === "update"
              ? "Update this page's forum?"
              : "Add the forum to this page?"}
          </p>
          <p className="wtbx-note">
            This adds a Website Toolbox forum layer to <b>the page you are on</b> —
            the forum's own page, not every page of the site. You can move or
            resize it afterwards. Publish the site to see the forum.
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
                ? action.kind === "update"
                  ? "Updating…"
                  : "Adding…"
                : action.kind === "update"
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
            disabled={!preview.ok || !canInstall}
            title={
              canInstall
                ? undefined
                : "This account can't add layers or code files to the project — ask the project owner."
            }
          >
            {action.label}
          </button>
        </div>
      )}

      {preview.ok && !canInstall && (
        <p className="wtbx-note">
          This account can't add layers or code files to a Framer project (edit
          permission is required) — ask the project owner to run this plugin.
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
