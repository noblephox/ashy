import type { Metadata } from "next"

import { Code, Source } from "@/components/docs/code"
import { DocPage, DocSection, Rules } from "@/components/docs/doc"

export const metadata: Metadata = { title: "Access" }

export default function AccessPage() {
  return (
    <DocPage
      title="Access"
      lead="Panels do no authentication themselves and make no assumption about the auth mechanism in front of them. Identity arrives in request headers, defaulting to Anonymous when absent; group checks are strictly opt-in."
    >
      <DocSection
        id="model"
        title="Header-based identity & proxy boundary"
        description={
          <>
            Whatever sits in front of the panel authenticates the user and
            passes their username in any header matching{" "}
            <code>X-(*-)Auth-Username</code> (for example{" "}
            <code>X-Auth-Username</code>, <code>X-mTLS-Auth-Username</code>, or{" "}
            <code>X-stuff-Auth-Username</code>). The proxy attaches a shared{" "}
            <code>X-Proxy-Secret</code> header (verified in constant time
            against <code>PROXY_SECRET</code>) and strips client-supplied
            copies. In production, <code>fromProxy()</code> fails closed when{" "}
            <code>PROXY_SECRET</code> is unset unless{" "}
            <code>ALLOW_UNAUTHENTICATED_PROXY=1</code> is explicitly set.
          </>
        }
      >
        <Code
          lang="bash"
          code={`browser ──▶ upstream auth / reverse proxy ──http, 127.0.0.1:<PORT>──▶ panel ──BACKEND_URL──▶ backend
                sets X-Proxy-Secret: <PROXY_SECRET>
                sets X-(*-)Auth-Username: <username>   (optional; defaults to "Anonymous")
                strips any client-supplied copies`}
        />
        <Source file="lib/proxy-trust.ts" />
      </DocSection>

      <DocSection
        id="identity"
        title="Reading the username (and Anonymous fallback)"
        description={
          <>
            <code>getOperator()</code> matches any header shaped{" "}
            <code>X-(*-)Auth-Username</code> (as well as the canonical{" "}
            <code>panelMeta.operatorHeader</code>, default{" "}
            <code>X-Auth-Username</code>) and returns <code>null</code> when no
            header is present. <code>getOperatorName()</code> resolves that to{" "}
            <code>&quot;Anonymous&quot;</code> for every UI label featuring a
            username. Groups are <strong>not</strong> inspected by default—add
            group-header checks on demand only when a specific panel needs them.
          </>
        }
      >
        <Source file="lib/operator.ts" />
      </DocSection>

      <DocSection
        id="showing"
        title="Displaying the username in the shell"
        description={
          <>
            Pass <code>&lt;OperatorBadge name=&#123;operator&#125; /&gt;</code>{" "}
            into <code>AppShell footer</code>. When no auth header is sent (for
            example in local dev or unauthenticated previews), it renders{" "}
            <code>Anonymous</code> automatically.
          </>
        }
      >
        <Source file="app/demo/(panel)/layout.tsx" />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "No built-in auth, no assumed auth protocol.",
              why: "Authentication lives in the layer in front of the panel and communicates solely through request headers (`X-(*-)Auth-Username`).",
            },
            {
              rule: "Default to Anonymous when no username header is provided.",
              why: "Every UI label showing a username stays predictable in local dev, previews, and header-optional deployments without fake placeholder emails.",
            },
            {
              rule: "Group checks are opt-in, added on demand.",
              why: "By default the panel only reads the username header and does not enforce or parse group/role headers.",
            },
            {
              rule: "Keep PROXY_SECRET enabled in production.",
              why: "lib/proxy-trust.ts fails closed in production so any container or process reaching the panel port directly cannot spoof auth headers.",
            },
            {
              rule: "Same-origin enforcement protects state-changing /api calls.",
              why: "sameOriginWrite() validates Sec-Fetch-Site (and falls back to Origin against forwarded host and scheme) on every non-GET/HEAD/OPTIONS request.",
            },
            {
              rule: "Secrets stay on the server.",
              why: "BACKEND_TOKEN and PROXY_SECRET are read only by server routes and helpers—never put credentials in NEXT_PUBLIC_* variables.",
            },
          ]}
        />
      </DocSection>
    </DocPage>
  )
}
