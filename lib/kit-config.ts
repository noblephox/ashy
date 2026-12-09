import type { ProductIcon } from "@/components/kit/app-shell"
import type { AshyMeta } from "@/lib/ashy-meta"

export type { AshyMeta } from "@/lib/ashy-meta"

/**
 * The shape of `kit.config.ts` at the project root: extends the pure
 * server-safe `AshyMeta` (lib/ashy-meta.ts) with the React `icon` component
 * used by the shell.
 */
export interface KitConfig extends AshyMeta {
  /** The product's mark (DESIGN.md › Icons): lucide first, else `bin/icon add`. */
  icon: ProductIcon
}
