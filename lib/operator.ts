// No `server-only` import: next/headers and node:crypto already keep this out
// of client bundles, and the module stays unit-testable.

import { headers } from "next/headers"

import { panelMeta } from "@/lib/panel-meta"
import { operatorFrom } from "@/lib/proxy-trust"

/**
 * Optional: who is using the panel, for displaying their identity or recording
 * audit trails. Only for panels that need it.
 *
 * The panel does no auth itself. The access proxy or auth layer in front of it
 * verifies the user (mTLS, OIDC, SSO, etc.) and puts the verified identity in
 * `panelMeta.operatorHeader` (default `X-Client-Identity`), replacing any copy
 * the client sent.
 *
 * The header counts only when the request also carries the proxy's
 * `PROXY_SECRET` (lib/proxy-trust.ts), so a process that reaches the panel's
 * port directly can't name itself. A value with a comma (a client copy the
 * proxy appended to) is refused. Reading it makes the route dynamic.
 */
export const OPERATOR_HEADER = panelMeta.operatorHeader.toLowerCase()

export async function getOperator(): Promise<string | null> {
  return operatorFrom(await headers(), OPERATOR_HEADER)
}
