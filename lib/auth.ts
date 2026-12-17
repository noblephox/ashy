import { ApiError, parseErrorResponse } from "@/lib/api"
import { ashyMeta, type AuthMode } from "@/lib/ashy-meta"

/** Default same-origin login endpoint handled by the upstream auth proxy. */
export const DEFAULT_LOGIN_ENDPOINT = "/_auth/login"
/** Default same-origin logout endpoint handled by the upstream auth proxy. */
export const DEFAULT_LOGOUT_ENDPOINT = "/_auth/logout"
/** Default login page path. */
export const DEFAULT_LOGIN_URL = "/login"

export type ResolvedAuthConfig = {
  mode: AuthMode
  loginEndpoint: string
  logoutEndpoint: string
  loginUrl: string
  scope?: string
  confirmLogout: boolean
}

const VALID_AUTH_MODES = new Set<AuthMode>(["public", "headers", "proxy"])

function parseEnvBool(raw: string | undefined): boolean | undefined {
  if (raw === undefined) return undefined
  const value = raw.trim().toLowerCase()
  if (value === "1" || value === "true" || value === "yes") return true
  if (value === "0" || value === "false" || value === "no") return false
  return undefined
}

/**
 * Resolves the active authentication mode from runtime `AUTH_MODE` env,
 * falling back to `ashyMeta.auth.mode`, defaulting to `"headers"`.
 */
export function getAuthMode(): AuthMode {
  const envMode = process.env.AUTH_MODE?.trim().toLowerCase() as
    | AuthMode
    | undefined
  if (envMode && VALID_AUTH_MODES.has(envMode)) return envMode
  return ashyMeta.auth?.mode ?? "headers"
}

/**
 * Resolves the full auth contract at runtime from environment variables with
 * `ashyMeta.auth` defaults. Safe to pass from Server Component layouts into
 * `<AshyProvider auth={auth}>` and `<OperatorBadge>`.
 */
export function getAuthConfig(): ResolvedAuthConfig {
  const mode = getAuthMode()
  const base = ashyMeta.auth
  const scope = process.env.AUTH_SCOPE?.trim() || base?.scope || undefined
  const envConfirm = parseEnvBool(process.env.AUTH_CONFIRM_LOGOUT)
  return {
    mode,
    loginEndpoint:
      process.env.AUTH_LOGIN_ENDPOINT?.trim() ||
      base?.loginEndpoint ||
      DEFAULT_LOGIN_ENDPOINT,
    logoutEndpoint:
      process.env.AUTH_LOGOUT_ENDPOINT?.trim() ||
      base?.logoutEndpoint ||
      DEFAULT_LOGOUT_ENDPOINT,
    loginUrl:
      process.env.AUTH_LOGIN_URL?.trim() || base?.loginUrl || DEFAULT_LOGIN_URL,
    scope,
    confirmLogout: envConfirm ?? base?.confirmLogout ?? Boolean(scope),
  }
}

function normalizeScopeApex(scope: string | undefined): string | null {
  if (!scope) return null
  const cleaned = scope
    .trim()
    .toLowerCase()
    .replace(/^\*\./, "")
    .replace(/^\./, "")
  if (!cleaned || !cleaned.includes(".") || /[\s/\\:?#@]/.test(cleaned)) {
    return null
  }
  return cleaned
}

function hasUnsafeUrlChars(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i)
    if (code <= 0x1f || code === 0x7f || code === 0x5c) return true
  }
  return false
}

function normalizePathname(pathname: string): string {
  return pathname.replace(/\/+$/, "") || "/"
}

/**
 * Validates a `?next=` return URL to prevent open redirects:
 * - Relative same-origin paths (`/items/1?tab=logs`) are allowed when they
 *   stay on the same origin and do not match `avoidPathname`.
 * - Cross-subdomain `https://` URLs are allowed ONLY when `scope` is set
 *   (e.g. `".domain.com"` or `"*.domain.com"`), carry no embedded credentials,
 *   and match the scope apex or a subdomain of it.
 * - Everything else (control characters, backslashes, protocol-relative
 *   `//evil.com`, `javascript:`, foreign hosts) falls back to `fallback`.
 */
export function safeReturnUrl(
  next: string | null | undefined,
  options?: { fallback?: string; scope?: string; avoidPathname?: string }
): string {
  const fallback = options?.fallback ?? "/"
  if (!next || hasUnsafeUrlChars(next)) return fallback
  const trimmed = next.trim()
  if (!trimmed) return fallback

  const avoid = options?.avoidPathname
    ? normalizePathname(options.avoidPathname)
    : null

  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//")) return fallback
    let parsed: URL
    try {
      parsed = new URL(trimmed, "http://kit.invalid")
    } catch {
      return fallback
    }
    if (parsed.origin !== "http://kit.invalid") return fallback
    if (avoid && normalizePathname(parsed.pathname) === avoid) return fallback
    return trimmed
  }

  const apex = normalizeScopeApex(options?.scope)
  if (!apex) return fallback

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return fallback
  }

  if (parsed.username || parsed.password) return fallback

  const isHttps = parsed.protocol === "https:"
  const isLocalHttp =
    parsed.protocol === "http:" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
  if (!isHttps && !isLocalHttp) return fallback

  const host = parsed.hostname.toLowerCase()
  if (host === apex || host.endsWith(`.${apex}`)) {
    return parsed.toString()
  }
  return fallback
}

/** Extracts the hostname when `target` is an absolute SSO return URL, else `null`. */
export function returnHostOf(target: string): string | null {
  if (target.startsWith("/")) return null
  try {
    return new URL(target).hostname
  } catch {
    return null
  }
}

/** True when `url` is an absolute `http(s)://` URL (e.g. a dedicated SSO portal). */
export function isAbsoluteHttpUrl(url: string): boolean {
  return /^https?:\/\//i.test(url.trim())
}

/** Appends a `?next=` query param to `loginUrl` cleanly. */
export function buildLoginUrl(loginUrl: string, next: string): string {
  if (!next) return loginUrl
  const sep = loginUrl.includes("?") ? "&" : "?"
  return `${loginUrl}${sep}next=${encodeURIComponent(next)}`
}

/**
 * Submits credentials to the upstream auth proxy (`POST /_auth/login` by default).
 * The upstream verifies credentials and sets the `HttpOnly` session cookie.
 */
export async function submitLogin(
  credentials: { username: string; password: string },
  endpoint: string = DEFAULT_LOGIN_ENDPOINT
): Promise<void> {
  let response: Response
  try {
    response = await fetch(endpoint, {
      method: "POST",
      credentials: isAbsoluteHttpUrl(endpoint) ? "include" : "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials),
    })
  } catch {
    throw new ApiError(0, "Could not reach the authentication service.")
  }

  if (!response.ok) {
    const { message, detail } = await parseErrorResponse(response)
    throw new ApiError(response.status, message, detail)
  }
}

/**
 * Signs out through the upstream auth proxy (`POST /_auth/logout` by default).
 * The upstream revokes the session and clears the `HttpOnly` cookie.
 */
export async function submitLogout(
  endpoint: string = DEFAULT_LOGOUT_ENDPOINT
): Promise<void> {
  let response: Response
  try {
    response = await fetch(endpoint, {
      method: "POST",
      credentials: isAbsoluteHttpUrl(endpoint) ? "include" : "same-origin",
    })
  } catch {
    throw new ApiError(0, "Could not reach the authentication service.")
  }

  if (!response.ok) {
    const { message, detail } = await parseErrorResponse(response)
    throw new ApiError(response.status, message, detail)
  }
}
