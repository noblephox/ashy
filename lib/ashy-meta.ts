/**
 * Matches generic username headers injected by an upstream auth layer:
 * `X-Auth-Username`, `X-mTLS-Auth-Username`, `X-stuff-Auth-Username`, etc.
 * Groups are intentionally NOT checked by default (opt-in per project).
 */
export const AUTH_USERNAME_HEADER_RE = /^x-(?:[a-z0-9-]+-)?auth-username$/i

/** Fallback display label when no username header is provided. */
export const DEFAULT_OPERATOR_NAME = "Anonymous"

/**
 * Pure, server-safe panel metadata: zero React or icon imports so server route
 * handlers, formatters, and utilities never pull UI packages into their graph.
 *
 * `kit.config.ts` spreads `ashyMeta` and adds the React `icon` component.
 */
export type AshyMeta = {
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
   * Canonical request header for the authenticated username (default
   * `X-Auth-Username`). At runtime `lib/operator.ts` accepts any header
   * matching `X-(*-)Auth-Username` (`X-Auth-Username`, `X-mTLS-Auth-Username`,
   * `X-stuff-Auth-Username`, ...) as well as this configured name, falling back
   * to `"Anonymous"` when absent. Group headers are opt-in only.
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
  /**
   * Default color theme (accent) name applied by the shell. The four `default*`
   * keys together must equal the first look in lib/themes.ts `LOOKS` (the
   * switcher's default look; tests/themes.test.tsx checks it).
   */
  defaultTheme?: string
  /** Default surface base applied by the shell: `mono` or `<family>-<mist|haze|deep>` (legacy `smoke` / `flint` / `carbon` still read as `mono` at contrast 3 / 5 / 7). */
  defaultBase?: string
  /** Default contrast, `"1"` (lowest) to `"7"` (highest), `"5"` standard; `low` / `standard` / `high` still read as 3 / 5 / 7. */
  defaultContrast?: string
  /** Default accent intensity (`soft`, `medium` (the calm default), `vivid`) applied by the shell. */
  defaultIntensity?: string
  /** Optional brand colors for the product tile and glyph. */
  brand?: {
    tile: string
    glyph: string
  }
}

export const ashyMeta: AshyMeta = {
  productName: "Ashy",
  description: "Ashy — internal operations and administration UI kit.",
  numbers: { locale: "en-US", groupSeparator: null },
  operatorHeader: "X-Auth-Username",
  defaultTheme: "ash",
  defaultBase: "mono",
  defaultContrast: "5",
  defaultIntensity: "medium",
  stripTrailingSlash: false,
}
