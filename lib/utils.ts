import { panelMeta } from "@/lib/panel-meta"

export { cn } from "cn"

/** "My Panel 2" → "my-panel-2"; "panel" when nothing is left. */
export function slugOf(name: string): string {
  return (
    name
      .normalize("NFKD")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "panel"
  )
}

/**
 * Browser-storage keys are per panel: several panels on one origin (one host,
 * different paths or ports behind one proxy name) would otherwise share and
 * overwrite each other's column choices, trail and scroll positions.
 * `panelStorageKey("trail")` → `"kit:<product-slug>:trail"`, the slug made
 * from `panelMeta.productName`.
 */
export const PANEL_STORAGE_PREFIX = `kit:${slugOf(panelMeta.productName)}:`
export const panelStorageKey = (name: string): string =>
  PANEL_STORAGE_PREFIX + name
