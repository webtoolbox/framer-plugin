import { describe, expect, it } from "vitest"
import type { CustomCode } from "@framer/plugin"
import { WT_EMBED_MARKER, readEmbedInstallState } from "./customCode.ts"

function customCode(bodyEndHtml: string | null, disabled = false): CustomCode {
  const empty = { html: null, disabled: false }
  return {
    headStart: { ...empty },
    headEnd: { ...empty },
    bodyStart: { ...empty },
    bodyEnd: { html: bodyEndHtml, disabled },
  }
}

describe("readEmbedInstallState", () => {
  it("reports installed when our snippet is in the site's bodyEnd custom code", () => {
    const html = `<!--${WT_EMBED_MARKER}-->\n<div id="wtEmbedCode"></div>`
    expect(readEmbedInstallState(customCode(html))).toEqual({
      installed: true,
      disabled: false,
    })
  })

  it("passes through the user-disabled flag, so the panel can say so", () => {
    const html = `<!--${WT_EMBED_MARKER}-->`
    expect(readEmbedInstallState(customCode(html, true))).toEqual({
      installed: true,
      disabled: true,
    })
  })

  it("is not installed for empty, absent or someone else's custom code", () => {
    expect(readEmbedInstallState(customCode(null))).toEqual({
      installed: false,
      disabled: false,
    })
    expect(readEmbedInstallState(customCode("")).installed).toBe(false)
    expect(readEmbedInstallState(customCode("<script src=\"https://x/a.js\"></script>")).installed).toBe(false)
    expect(readEmbedInstallState(null).installed).toBe(false)
    expect(readEmbedInstallState(undefined).installed).toBe(false)
  })
})
