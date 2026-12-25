import type { Metadata } from "next"

import { Code } from "@/components/docs/code"
import { DocPage, DocSection, NextLink, Rules } from "@/components/docs/doc"

export const metadata: Metadata = { title: "Quick start" }

const STEPS = [
  {
    id: "clone",
    title: "1. Create from template and run locally",
    description:
      "Use this repository as a GitHub template (or clone it directly). Everything is self-contained: Next.js 16, Tailwind CSS v4, Base UI primitives, dynamic shadcn themes, kit components, data hooks, API proxy, and the Workspace demo.",
    code: `git clone <your-repo-url> my-panel
cd my-panel
npm install
npm run dev
# Docs at http://localhost:3000 · Workspace demo at http://localhost:3000/demo`,
    lang: "bash",
  },
  {
    id: "identity",
    title: "2. Set product metadata and icon",
    description:
      "Edit pure server-safe metadata in lib/ashy-meta.ts (product name, description, number locale, operator header, default theme, and optional brand mark colors), and choose the sidebar icon in kit.config.ts.",
    code: `// lib/ashy-meta.ts
export const ashyMeta: AshyMeta = {
  productName: "Ops Console",
  description: "Internal operations panel.",
  numbers: { locale: "en-US", groupSeparator: null },
  operatorHeader: "X-Forwarded-User",
  defaultMode: "light",
  defaultTheme: "ash",
  defaultGray: "sand",
  defaultContrast: "balanced",
  stripTrailingSlash: false,
}

// kit.config.ts
import { LayersIcon } from "lucide-react"
import { ashyMeta } from "@/lib/ashy-meta"

export const kitConfig: KitConfig = {
  ...ashyMeta,
  icon: LayersIcon,
}`,
    lang: "tsx",
  },
  {
    id: "theme",
    title: "3. Pick or add your default theme",
    description:
      "Fourteen accents (ash default, flamingo, coral, papaya, marigold, citron, kiwi, mint, lagoon, glacier, sky, cornflower, periwinkle, lavender), seven tinted bases plus graphite (graphite default, clay, sand, moss, mist, steel, dusk, heather) and three contrast levels (crisp, balanced default, soft), in Light (with the base's dark night sidebar) and Dark. Set defaultTheme, defaultGray and defaultContrast in lib/ashy-meta.ts. An accent is one number, a degree on the accent curve (Tailwind v4's hues at one step); the generator solves the rest against docs/COLOR.md.",
    code: `// scripts/palette/spec.mjs
export const ACCENTS = [
  // ...
  { id: "brand", label: "Brand", description: "Ours.", hue: 310 },
]

// npm run palette        regenerates app/themes.css and lib/palette.generated.ts
// npm run palette:check  every rule in docs/COLOR.md, for every combination`,
    lang: "ts",
  },
  {
    id: "env",
    title: "4. Configure backend proxy, auth mode, and trust headers",
    description:
      "The built-in /api/[...path] route forwards same-origin browser calls to BACKEND_URL and attaches BACKEND_TOKEN on the server. In production, requests fail closed unless PROXY_SECRET matches the X-Proxy-Secret header sent by your access proxy (or ALLOW_UNAUTHENTICATED_PROXY=1 is explicitly set). Pick AUTH_MODE (public, headers default, or proxy / scoped SSO — see docs/AUTH.md) at runtime without rebuilding.",
    code: `# .env.local (never commit secrets; never use NEXT_PUBLIC_* for tokens)
BACKEND_URL=http://127.0.0.1:8000
BACKEND_TOKEN=replace-with-backend-token
PROXY_SECRET=replace-with-shared-proxy-secret
AUTH_MODE=headers # public | headers | proxy (see docs/AUTH.md)`,
    lang: "bash",
  },
  {
    id: "vocabulary",
    title: "5. Declare your status vocabulary once",
    description:
      "Map every domain state your backend returns onto the five semantic tones (ok, info, warn, danger, neutral). Read backend strings with statusOf() so unexpected states render safely as neutral instead of breaking a row.",
    code: `// lib/statuses.ts
import { defineStatuses } from "@/components/kit/status-badge"

export const ITEM_STATUS = defineStatuses({
  active:   { tone: "ok",      label: "Active" },
  syncing:  { tone: "info",    label: "Syncing", busy: true },
  degraded: { tone: "warn",    label: "Degraded" },
  failed:   { tone: "danger",  label: "Failed" },
  paused:   { tone: "neutral", label: "Paused" },
})

// <StatusBadge look={statusOf(ITEM_STATUS, item.status)} />`,
    lang: "tsx",
  },
  {
    id: "api",
    title: "6. Type the API once for server and browser",
    description:
      "Build one typed factory over Fetcher (lib/api.ts). Browser views call it with request() through same-origin /api; Server Components call it with backend() directly against BACKEND_URL.",
    code: `// lib/items-api.ts
import { query, request, segment, type Fetcher } from "@/lib/api"

type ItemsPage = { items: { id: string; name: string }[]; total: number }

export function createItemsApi(fetcher: Fetcher) {
  return {
    list: (q: { q?: string; status?: string }, signal?: AbortSignal) =>
      fetcher<ItemsPage>(\`/items\${query(q)}\`, { signal }),
    pause: (id: string) =>
      fetcher<void>(\`/items/\${segment(id)}/pause\`, { method: "POST" }),
  }
}

export const itemsApi = createItemsApi(request)

// lib/items-server-api.ts
import "server-only"
import { createItemsApi } from "@/lib/items-api"
import { backend } from "@/lib/server-api"

export const serverItemsApi = createItemsApi(backend)`,
    lang: "tsx",
  },
  {
    id: "first-screen",
    title: "7. Build your first screen under app/(app)/",
    description:
      "Create an app/(app)/ route group with AppShell in layout.tsx, plus error.tsx and not-found.tsx. Every page has a loading.tsx of its own and the group has none, so one skeleton shows per wait. Put list pages in (list)/ subgroups so detail navigation never flashes the list skeleton. Start layout.tsx from docs/AUTH.md and take the Workspace demo under app/demo/(ashy)/ as a reference, importing nothing from it.",
    code: `app/(app)/
  layout.tsx                  <AshyProvider> + <AppShell>
  error.tsx                   <ErrorState error={error} onRetry={refresh + reset} />
  not-found.tsx               <EmptyState ... />
  (overview)/page.tsx         Overview (Server Component + overview loading.tsx)
  items/(list)/page.tsx       List: server initial fetch → client view with ListTable
  items/(list)/loading.tsx    List skeleton (isolated from detail routes)
  items/new/page.tsx          Create form with FormGrid + FormBar + useLeaveGuard
  items/[id]/(detail)/        Detail page + await orNotFound(...) on 404
  items/[id]/edit/page.tsx    Edit form matching detail card sections
  settings/page.tsx           Grouped settings with review dialog`,
    lang: "bash",
  },
  {
    id: "clean-up",
    title: "8. Remove the showcase",
    description:
      "Once your own screens stand, delete the docs, the demo, the examples and their tests. Everything that needs them is in these folders; the tests left in tests/ are the kit's own and stay. Then point BACKEND_URL in the dev and serve:start scripts of package.json at your backend (docs/BUILDING_WITH_ASHY.md has the details).",
    code: `rm -r "app/(docs)" app/demo app/mock-backend components/docs components/examples tests/showcase e2e
node scripts/ashy.mjs init-downstream   # tracks the kit's releases from here on`,
    lang: "bash",
  },
  {
    id: "verify",
    title: "9. Verify and deploy behind your proxy",
    description:
      "Run typecheck, lint, unit tests, and a production build before deploying. The included Dockerfile and compose config expose /healthz and keep the container bound to localhost behind your proxy.",
    code: `npm run typecheck && npm run lint && npm test && npm run build

# Health check once running
curl -fsS http://127.0.0.1:3000/healthz`,
    lang: "bash",
  },
]

export default function StartPage() {
  return (
    <DocPage
      title="Quick start & project checklist"
      lead="From cloning this template to shipping your first screen. Follow these steps, then run through the release checklist below."
    >
      {STEPS.map((step) => (
        <DocSection
          key={step.id}
          id={step.id}
          title={step.title}
          description={step.description}
        >
          <Code code={step.code} lang={step.lang} />
        </DocSection>
      ))}

      <DocSection
        id="next"
        title="Explore the reference screens"
        description="Inspect the built-in themes and the live Workspace demo before writing your own routes."
      >
        <div className="flex flex-wrap gap-3">
          <NextLink href="/foundations/themes" label="Themes" />
          <NextLink href="/demo" label="Workspace demo" />
          <NextLink href="/patterns/list-page" label="List page pattern" />
        </div>
      </DocSection>

      <DocSection
        id="before-done"
        title="Before calling it done"
        description="The baseline quality checks for every panel built from this template."
      >
        <Rules
          items={[
            {
              rule: "Build, typecheck, lint, and tests pass.",
              why: "Run npm run typecheck, npm run lint, npm test, and npm run build before every merge.",
            },
            {
              rule: "Checked at 375px, 768px, and 1280px, in light and dark mode.",
              why: "Below md the sidebar becomes a sheet. Tables hide secondary columns or use mobileRow; the page itself never scrolls sideways.",
            },
            {
              rule: "Tabbed through with the keyboard.",
              why: "Every control has a visible focus ring (ring-3 ring-halo). Menus and dialogs trap and return focus cleanly.",
            },
            {
              rule: "Loading, empty, and error states designed for every screen.",
              why: "Skeleton on first load only, Freshness on refresh, and ErrorState stale beside older data rather than wiping it.",
            },
            {
              rule: "Secrets stay on the server; proxy trust stays fail-closed.",
              why: "Keep BACKEND_TOKEN and PROXY_SECRET strictly server-side; never expose credentials in NEXT_PUBLIC_* variables.",
            },
          ]}
        />
      </DocSection>
    </DocPage>
  )
}
