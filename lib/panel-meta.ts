/**
 * Pure, server-safe panel metadata: zero React or icon imports so server route
 * handlers, formatters, and utilities never pull UI packages into their graph.
 *
 * `kit.config.ts` spreads `panelMeta` and adds the React `icon` component.
 */
export type PanelMeta = {
  /** The product's name, spelled as everywhere else. One line in the sidebar. */
  productName: string
  /** One sentence for `metadata.description`. */
  description: string
  numbers: {
    /** BCP 47 locale for digits, decimals and compact notation. */
    locale: string
    /**
     * The thousands separator. `null` keeps the locale's own (en-US: "2,870");
     * " " (narrow no-break space) gives "2 870" and never wraps.
     */
    groupSeparator: string | null
  }
  /**
   * The request header the access proxy puts the verified user identity in.
   * The proxy must set it on every request and drop any copy the client sent;
   * only the proxy may reach the panel's port. Header names are case-insensitive.
   */
  operatorHeader: string
  /**
   * How long the `/api` proxy and server backend helper wait for the backend
   * to start answering, in ms (default 30 000). Keep it under the browser's 60 s.
   */
  apiTimeoutMs?: number
  /**
   * Strip trailing slashes before forwarding `/api/*` requests to `BACKEND_URL`.
   * Defaults to `false` so backends that expect trailing slashes (e.g. Django/DRF)
   * work out of the box; set `true` for backends that redirect them (e.g. FastAPI).
   */
  stripTrailingSlash?: boolean
  /** Default color theme name applied by the shell. */
  defaultTheme?: string
  /** Optional brand colors for the product tile and glyph. */
  brand?: {
    tile: string
    glyph: string
  }
}

export const panelMeta: PanelMeta = {
  productName: "Panel",
  description: "Internal operations and administration panel.",
  numbers: { locale: "en-US", groupSeparator: null },
  operatorHeader: "X-Client-Identity",
  defaultTheme: "neutral",
  stripTrailingSlash: false,
}
