import type { Metadata } from "next"

import { Code, Source } from "@/components/docs/code"
import { DocPage, DocSection, Rules } from "@/components/docs/doc"

export const metadata: Metadata = { title: "Access" }

export default function AccessPage() {
  return (
    <DocPage
      title="Access"
      lead="Ashy owns login presentation, safe redirects, and proxy-boundary trust; upstream proxies own verification and cookies. One runtime contract supports public, headers, single-host proxy, and scoped *.domain.com SSO flows."
    >
      <DocSection
        id="modes"
        title="Four deployment flows"
        description={
          <>
            Set <code>AUTH_MODE</code> at runtime (or <code>ashyMeta.auth</code>{" "}
            in <code>lib/ashy-meta.ts</code>) to switch between open panels,
            header-injected identity, single-host cookie login, and scoped SSO
            portals without changing panel code. See <code>docs/AUTH.md</code>{" "}
            for the full upstream HTTP contract and Caddyfile recipes.
          </>
        }
      >
        <Code
          lang="bash"
          code={`# 1. Public (no login, no OperatorBadge, identity headers ignored)
AUTH_MODE=public

# 2. Headers (default: upstream mTLS/VPN/SSO gateway sets X-Forwarded-User + X-Proxy-Secret;
#    with X-Auth-Method: sso, OperatorBadge offers Sign out and reloads after it)
AUTH_MODE=headers
PROXY_SECRET=<shared-secret>

# 3. Proxy — single-host cookie (enables /login + OperatorBadge Sign out + 401 redirect)
AUTH_MODE=proxy
PROXY_SECRET=<shared-secret>
AUTH_LOGIN_ENDPOINT=/_auth/login
AUTH_LOGOUT_ENDPOINT=/_auth/logout

# 4. Proxy + scope — SSO across *.domain.com
#   Portal (auth.domain.com):
AUTH_MODE=proxy
AUTH_SCOPE=.domain.com
#   Each panel (app1.domain.com):
AUTH_MODE=proxy
AUTH_SCOPE=.domain.com
AUTH_LOGIN_URL=https://auth.domain.com/login
PROXY_SECRET=<shared-secret>`}
        />
      </DocSection>

      <DocSection
        id="model"
        title="Proxy boundary & X-Forwarded-User"
        description={
          <>
            In <code>headers</code> and <code>proxy</code> modes, the upstream
            proxy authenticates the operator, strips client-supplied copies,
            attaches <code>X-Proxy-Secret</code> (verified in constant time
            against <code>PROXY_SECRET</code>), and passes the username in{" "}
            <code>X-Forwarded-User</code> (strictly one canonical header — no
            wildcards). In production, <code>fromProxy()</code> fails closed
            when <code>PROXY_SECRET</code> is unset unless{" "}
            <code>AUTH_MODE=public</code> or{" "}
            <code>ALLOW_UNAUTHENTICATED_PROXY=1</code> is configured.
          </>
        }
      >
        <Code
          lang="bash"
          code={`browser ──▶ reverse proxy / forward_auth ──http, 127.0.0.1:<PORT>──▶ Ashy ──BACKEND_URL──▶ backend
                /_auth/login & /_auth/logout ──▶ upstream auth service (HttpOnly cookie)
                verified requests:
                  X-Proxy-Secret: <PROXY_SECRET>
                  X-Forwarded-User: <username>
                  X-Auth-Method: sso | mtls | token   (optional)`}
        />
        <Source file="lib/proxy-trust.ts" />
      </DocSection>

      <DocSection
        id="wiring"
        title="Panel wiring (AshyProvider, OperatorBadge & /login)"
        description={
          <>
            Read <code>getAuthConfig()</code>, <code>getOperatorName()</code> and{" "}
            <code>getAuthMethod()</code> in your layout. With{" "}
            <code>auth</code> and the method, <code>&lt;AshyProvider&gt;</code>{" "}
            turns a browser <code>401</code> on <code>/api/*</code> into a fresh
            sign-in: <code>loginUrl</code> with a safe <code>?next=</code> in
            proxy mode, one reload for an SSO session behind a gateway.{" "}
            <code>signOutFor()</code> decides whether this request gets Sign
            out; without it <code>&lt;OperatorBadge&gt;</code> stays a plain
            display-only badge. Built-in <code>app/login/page.tsx</code>{" "}
            mounts <code>&lt;LoginScreen&gt;</code> automatically when{" "}
            <code>AUTH_MODE=proxy</code>.
          </>
        }
      >
        <Code
          code={`// app/(app)/layout.tsx
const auth = getAuthConfig()
const isPublic = auth.mode === "public"
const operator = isPublic ? null : await getOperatorName()
const method = isPublic ? null : await getAuthMethod()
const signOut = signOutFor(auth, method)

<AshyProvider now={new Date().toISOString()} auth={{ ...auth, method }}>
  <AppShell
    product={kitConfig.productName}
    icon={kitConfig.icon}
    logo={kitConfig.logo}
    nav={NAV}
    footer={
      isPublic ? undefined : (
        <OperatorBadge
          name={operator}
          logoutEndpoint={signOut?.logoutEndpoint}
          allowCrossOrigin={signOut?.allowCrossOrigin}
          loginUrl={signOut?.loginUrl}
          afterLogout={signOut?.afterLogout}
          logoutScope={signOut?.scope}
          logoutProduct={kitConfig.productName}
          confirmLogout={signOut?.confirmLogout}
        />
      )
    }
  >
    {children}
  </AppShell>
</AshyProvider>`}
        />
        <Source file="lib/auth.ts" />
        <Source file="components/kit/login-screen.tsx" />
        <Source file="components/kit/operator.tsx" />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Ashy never verifies passwords or signs cookies.",
              why: "Credential verification, rate limiting, and HttpOnly session cookies stay in the upstream auth service; Caddy routes /_auth/* directly to it.",
            },
            {
              rule: "Use X-Forwarded-User as the sole canonical identity header.",
              why: "No wildcard header patterns are accepted, so reverse proxies only need to strip and set X-Forwarded-User cleanly, and public mode ignores it.",
            },
            {
              rule: "Validate every ?next= return URL via safeReturnUrl().",
              why: "Single-host mode allows relative paths only; scoped SSO portals allow https:// URLs strictly matching AUTH_SCOPE (.domain.com), blocking open redirects.",
            },
            {
              rule: "Return 302 for HTML and 401 JSON for /api/* on forward_auth failure.",
              why: "Redirecting fetch() calls causes CORS/HTML parse failures; returning 401 lets AshyProvider navigate cleanly to login.",
            },
            {
              rule: "Keep PROXY_SECRET enabled in headers and proxy production deployments.",
              why: "lib/proxy-trust.ts fails closed in production so nothing reaching the panel port directly can spoof X-Forwarded-User.",
            },
            {
              rule: "Same-origin enforcement protects state-changing /api calls.",
              why: "sameOriginWrite() checks Sec-Fetch-Site (falling back to Origin against forwarded host and scheme) on every non-GET/HEAD/OPTIONS request.",
            },
          ]}
        />
      </DocSection>
    </DocPage>
  )
}
