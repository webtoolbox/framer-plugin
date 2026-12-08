import { framer, useIsAllowedTo } from "@framer/plugin"
import type { CustomCode } from "@framer/plugin"
import { useCallback, useEffect, useMemo, useState } from "react"
import { buildEmbedCode, buildEmbedUrl } from "./lib/embedUrl.ts"
import { installEmbed } from "./lib/installEmbed.ts"
import { classifyForumHost } from "./lib/forumHost.ts"
import { readEmbedInstallState } from "./lib/customCode.ts"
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

export function App() {
  const [forumUrl, setForumUrl] = useState("")
  const [page, setPage] = useState("")
  const [fullWidth, setFullWidth] = useState(true)
  const [status, setStatus] = useState<Status>({ kind: "idle", message: "" })
  // Add to site writes site-wide custom code, so it stops here for a
  // confirmation first — Framer's publishing checklist requires one before an
  // action that overwrites or inserts project custom code.
  const [confirming, setConfirming] = useState(false)
  const [customAcknowledged, setCustomAcknowledged] = useState(false)
  const [installing, setInstalling] = useState(false)
  const [installState, setInstallState] = useState({
    installed: false,
    disabled: false,
  })

  const preview = useMemo(
    () => buildEmbedUrl({ forumUrl, page, fullWidth }),
    [forumUrl, page, fullWidth],
  )
  // Live validation: show WHY the preview/buttons are unavailable while typing
  // (otherwise invalid input just silently hides the preview — no feedback).
  const liveError = !preview.ok && forumUrl.trim() !== "" ? preview.error : null
  // setCustomCode is a protected method: Framer's own flow is to gate the
  // control on the permission rather than call it optimistically.
  const canInstall = useIsAllowedTo("setCustomCode")
  const host = preview.ok ? classifyForumHost(preview.hostname) : null
  const customHost = host?.kind === "custom" ? host.hostname : null

  // What the site already carries. Custom code is scoped per plugin and per
  // location, so bodyEnd is the whole story, and reading it means the panel
  // never offers an install that has already happened.
  const applyCustomCode = useCallback((customCode: CustomCode | null) => {
    setInstallState(readEmbedInstallState(customCode))
  }, [])

  useEffect(() => {
    let active = true
    framer
      .getCustomCode()
      .then((customCode) => {
        if (active) applyCustomCode(customCode)
      })
      .catch(() => {
        /* Not fatal: the panel still installs and reports its own result. */
      })
    const unsubscribe = framer.subscribeToCustomCode(applyCustomCode)
    return () => {
      active = false
      unsubscribe()
    }
  }, [applyCustomCode])

  const resetForm = () => {
    setConfirming(false)
    setCustomAcknowledged(false)
  }

  const handleAddToSite = () => {
    const built = buildEmbedCode({ forumUrl, page, fullWidth })
    if (!built.ok) {
      setStatus({ kind: "error", message: built.error })
      return
    }
    setStatus({ kind: "idle", message: "" })
    setCustomAcknowledged(false)
    setConfirming(true)
  }

  const handleConfirmInstall = async () => {
    const built = buildEmbedCode({ forumUrl, page, fullWidth })
    if (!built.ok) {
      resetForm()
      setStatus({ kind: "error", message: built.error })
      return
    }
    setInstalling(true)
    // WT admin's embed snippet is a site-level <script>; Framer's official
    // slot for site-wide HTML is custom code — inject at bodyEnd so the embed
    // script runs after the page content exists. Framer gates Custom Code
    // behind a paid plan (and a limited collaborator can be refused outright),
    // so a refusal falls back to the clipboard instead of dead-ending.
    const result = await installEmbed(
      built.code,
      (code) => framer.setCustomCode({ html: code, location: "bodyEnd" }),
      (code) => navigator.clipboard.writeText(code),
    )
    setInstalling(false)
    resetForm()
    if (result.status === "installed") {
      setStatus({
        kind: "ok",
        message:
          "Forum embed added to your site's custom code (body end). " +
          "Publish your site to see the forum — custom code runs on the " +
          "published pages.",
      })
    } else if (result.status === "copied") {
      setStatus({
        kind: "error",
        message:
          `Couldn't add it to the site automatically (${result.reason}). ` +
          "The embed code is on your clipboard — paste it into an Embed " +
          "element on the page instead.",
      })
    } else {
      setStatus({
        kind: "error",
        message:
          `Couldn't add it to the site automatically (${result.reason}), and ` +
          "the clipboard is unavailable too. Copy the embed code from your " +
          "forum's admin Embed page and paste it into an Embed element.",
      })
    }
  }

  const handleCopy = async () => {
    const built = buildEmbedCode({ forumUrl, page, fullWidth })
    if (!built.ok) {
      setStatus({ kind: "error", message: built.error })
      return
    }
    try {
      await navigator.clipboard.writeText(built.code)
      setStatus({ kind: "ok", message: "Embed code copied to clipboard." })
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
        <label htmlFor="wtx-forum-url">Forum URL</label>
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

      <div className="wtbx-field">
        <label htmlFor="wtx-page">
          Page <span className="wtbx-hint">(optional)</span>
        </label>
        <input
          id="wtx-page"
          type="text"
          placeholder="topic/123"
          value={page}
          onChange={(e) => {
            setPage(e.target.value)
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

      {host?.kind === "hosted" && (
        <p className="wtbx-note">
          Website Toolbox forum on <b>{host.domain}</b>.
        </p>
      )}
      {customHost && (
        <p className="wtbx-note">
          <b>{customHost}</b> is a custom domain, which this plugin cannot
          verify from the browser — you will confirm it before anything is
          installed.
        </p>
      )}

      {installState.installed && (
        <p className={installState.disabled ? "wtbx-status-error" : "wtbx-status-ok"}>
          {installState.disabled
            ? "The forum embed is installed on this site, but it is turned off in Framer's Custom Code settings. Framer does not let a plugin switch it back on — enable it there."
            : "The forum embed is already installed on this site (Custom Code, body end). Installing again replaces it."}
        </p>
      )}

      {preview.ok && (
        <div className="wtbx-field">
          <span className="wtbx-preview-label" id="wtx-embed-url-label">
            Embed URL
          </span>
          <code
            className="wtbx-preview"
            aria-labelledby="wtx-embed-url-label"
            title={preview.embedUrl}
          >
            {preview.embedUrl}
          </code>
        </div>
      )}

      {confirming ? (
        <div className="wtbx-confirm">
          <p className="wtbx-confirm-title">
            Add the forum to your site's custom code?
          </p>
          <p className="wtbx-note">
            This adds the Website Toolbox embed script to <b>Custom Code (body
            end)</b>, so it runs on every published page of this site. Publish
            the site to see it.
          </p>
          {customHost && (
            <>
              <p className="wtbx-note">
                We could not confirm that <b>{customHost}</b> is a Website
                Toolbox forum, and the published site would load a script from
                it.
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
              onClick={handleConfirmInstall}
              disabled={installing || (customHost !== null && !customAcknowledged)}
            >
              {installing ? "Installing…" : "Confirm & install"}
            </button>
            <button onClick={resetForm} disabled={installing}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="wtbx-actions">
          <button
            className="framer-button-primary"
            onClick={handleAddToSite}
            disabled={!preview.ok || !canInstall}
            title={
              canInstall
                ? undefined
                : "Automatic install isn't available for this account — use Copy code."
            }
          >
            Add to site
          </button>
          <button onClick={handleCopy} disabled={!preview.ok}>
            Copy code
          </button>
        </div>
      )}

      {preview.ok && !canInstall && (
        <p className="wtbx-note">
          Automatic install isn't available for this account (Custom Code needs
          a paid Framer plan or edit permission) — use <b>Copy code</b> and
          paste it into an Embed element.
        </p>
      )}

      {status.kind !== "idle" && (
        <p
          className={
            status.kind === "error" ? "wtbx-status-error" : "wtbx-status-ok"
          }
        >
          {status.message}
        </p>
      )}
    </main>
  )
}
