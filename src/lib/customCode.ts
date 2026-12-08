import type { CustomCode } from "@framer/plugin"

/** Marker the installed snippet carries, so the panel recognises its own work. */
export const WT_EMBED_MARKER = "Begin Website Toolbox Forum Embed Code"

export interface EmbedInstallState {
  /** Our snippet is present in the site's custom code. */
  installed: boolean
  /** The user disabled our custom code in Framer's settings. */
  disabled: boolean
}

/**
 * Whether this plugin's snippet is already in the site's custom code.
 *
 * Framer scopes custom code per plugin and per location ("a plugin can only set
 * custom code once per location"), so `bodyEnd` is the whole story and we can
 * never have clobbered the user's own snippets. A user can disable the snippet
 * in Framer's settings and the plugin cannot re-enable it, so the panel reports
 * that rather than offering an install that would appear to do nothing.
 */
export function readEmbedInstallState(
  customCode: CustomCode | null | undefined,
): EmbedInstallState {
  const bodyEnd = customCode?.bodyEnd
  return {
    installed: (bodyEnd?.html ?? "").includes(WT_EMBED_MARKER),
    disabled: bodyEnd?.disabled ?? false,
  }
}
