import type { ProductIcon } from "@/components/kit/app-shell"
import type { PanelMeta } from "@/lib/panel-meta"

export type { PanelMeta } from "@/lib/panel-meta"

/**
 * The shape of `kit.config.ts` at the project root: extends the pure
 * server-safe `PanelMeta` (lib/panel-meta.ts) with the React `icon` component
 * used by the shell.
 */
export interface KitConfig extends PanelMeta {
  /** The product's mark (DESIGN.md › Icons): lucide first, else `bin/icon add`. */
  icon: ProductIcon
}
