import { PanelsTopLeftIcon } from "lucide-react"

import type { KitConfig } from "@/lib/kit-config"
import { panelMeta } from "@/lib/panel-meta"

export type { KitConfig } from "@/lib/kit-config"
export type { PanelMeta } from "@/lib/panel-meta"

/**
 * Who this project is (shape and field docs: lib/panel-meta.ts, lib/kit-config.ts).
 * The kit's components read it; edit panel metadata in lib/panel-meta.ts and the
 * product icon here, never the components.
 */
export const kitConfig: KitConfig = {
  ...panelMeta,
  icon: PanelsTopLeftIcon,
}
