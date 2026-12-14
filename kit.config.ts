import { PanelsTopLeftIcon } from "lucide-react"

import type { KitConfig } from "@/lib/kit-config"
import { ashyMeta } from "@/lib/ashy-meta"

export type { KitConfig } from "@/lib/kit-config"
export type { AshyMeta } from "@/lib/ashy-meta"

/**
 * Who this project is (shape and field docs: lib/ashy-meta.ts, lib/kit-config.ts).
 * The kit's components read it; edit panel metadata in lib/ashy-meta.ts and the
 * product icon here, never the components.
 */
export const kitConfig: KitConfig = {
  ...ashyMeta,
  icon: PanelsTopLeftIcon,
  logo: "/logo.svg",
}
