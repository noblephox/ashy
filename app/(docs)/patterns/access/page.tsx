import type { Metadata } from "next"

import { Code, Source } from "@/components/docs/code"
import { DesignRef, DocPage, DocSection, Rules } from "@/components/docs/doc"

export const metadata: Metadata = { title: "Access" }

export default function AccessPage() {
  return (
    <DocPage
      title="Access"
      lead="Panels are auth-agnostic by design. Authentication lives in the access proxy or auth layer in front of the app (mTLS, OIDC, SSO, or an internal reverse proxy), while the panel enforces proxy trust and same-origin write checks on the server."
    >
      <DocSection
        id="model"
        title="Proxy boundary and fail-closed trust"
        description={
          <>
            The access layer authenticates the operator before forwarding traffic
            to the panel’s loopback port, attaching a shared{" "}
            <code>X-Proxy-Secret</code> header (verified in constant time
            against <code>PROXY_SECRET</code>) and replacing any client-supplied
            identity header. In production, <code>fromProxy()</code> fails
            closed when <code>PROXY_SECRET</code> is unset unless{" "}
            <code>ALLOW_UNAUTHENTICATED_PROXY=1</code> is explicitly configured.
          </>
        }
      >
        <Code
          lang="bash"
          code={`browser ──(mTLS / OIDC / SSO)──▶ access proxy ──http, 127.0.0.1:<PORT>──▶ panel ──BACKEND_URL──▶ backend
                                  sets X-Proxy-Secret: <PROXY_SECRET>
                                  sets X-Client-Identity: <operator>
                                  strips any client-supplied copies`}
        />
        <Source file="lib/proxy-trust.ts" />
      </DocSection>

      <DocSection
        id="identity"
        title="Reading the operator identity"
        description={
          <>
            When a panel needs to display who is signed in or attribute audit
            events, <code>getOperator()</code> reads the header configured by{" "}
            <code>operatorHeader</code> in <code>lib/panel-meta.ts</code>{" "}
            (default <code>X-Client-Identity</code>). The header is accepted
            only when <code>fromProxy()</code> succeeds and the value contains
            no comma (preventing appended client copies). Reading it in a Server
            Component marks the route dynamic; locally without a proxy it
            returns <code>null</code>.
          </>
        }
      >
        <Source file="lib/operator.ts" />
      </DocSection>

      <DocSection
        id="showing"
        title="Displaying the operator in the shell"
        description={
          <>
            Pass <code>&lt;OperatorBadge name=&#123;operator&#125; /&gt;</code>{" "}
            into <code>AppShell footer</code> when you want the verified
            identity visible in the sidebar. The Workspace demo layout passes a
            stand-in string so the shell renders cleanly without a proxy.
          </>
        }
      >
        <Source file="app/demo/(panel)/layout.tsx" />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Keep auth out of the UI layer unless your deployment truly needs it.",
              why: "Delegating authentication to the access proxy avoids duplicating session logic, token refresh bugs, and weak secondary gates.",
            },
            {
              rule: "Keep PROXY_SECRET enabled in production.",
              why: "lib/proxy-trust.ts fails closed in production so any container or process reaching the panel port directly cannot spoof identity headers.",
            },
            {
              rule: "Same-origin enforcement protects state-changing /api calls.",
              why: "sameOriginWrite() validates Sec-Fetch-Site (and falls back to Origin against forwarded host and scheme) on every non-GET/HEAD/OPTIONS request.",
            },
            {
              rule: "A backend 401 or 403 is an ordinary error.",
              why: "It typically means BACKEND_TOKEN is wrong or missing on the server; surface the backend’s message clearly in ErrorState.",
            },
            {
              rule: "Secrets stay on the server.",
              why: "BACKEND_TOKEN and PROXY_SECRET are read only by server routes and helpers—never put credentials in NEXT_PUBLIC_* variables.",
            },
          ]}
        />
        <DesignRef section="Access" />
      </DocSection>
    </DocPage>
  )
}
