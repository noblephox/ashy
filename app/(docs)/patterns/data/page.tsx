import type { Metadata } from "next"

import { Code, Source } from "@/components/docs/code"
import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  NextLink,
  PhoneRows,
  Rules,
} from "@/components/docs/doc"
import { FreshnessExample } from "@/components/examples/freshness"
import { PageFreshness } from "@/components/examples/page-freshness"
import { CutText } from "@/components/kit/cut-text"
import { PhoneRow } from "@/components/kit/phone-row"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { DEMO_NOW } from "@/app/demo/_lib/store"
import {
  ago,
  bytes,
  compact,
  decimal,
  dur,
  fullStamp,
  interval,
  num,
  percent,
  ratio,
  slot,
  until,
} from "@/lib/format"

export const metadata: Metadata = { title: "Data and polling" }

const DEMO_NOW_MS = Date.parse(DEMO_NOW)
const iso = (offset: number) =>
  new Date(DEMO_NOW_MS + offset * 1000).toISOString()

const SAMPLES: [string, string, string][] = [
  ["num(1284903)", num(1284903), num(null)],
  ["compact(1284903)", compact(1284903), compact(undefined)],
  ["decimal(3.14159, 2)", decimal(3.14159, 2), decimal(null)],
  ["percent(0.962)", percent(0.962), percent(Number.NaN)],
  ["bytes(73400320)", bytes(73400320), bytes(null)],
  ["dur(3905)", dur(3905), dur(null)],
  ["ratio(0.123)", ratio(0.123), ratio(null)],
  ["interval(21600)", interval(21600), interval(null)],
  ["slot(iso, now)", slot(iso(0), DEMO_NOW_MS), slot(null, DEMO_NOW_MS)],
  ["ago(−312s, now)", ago(iso(-312), DEMO_NOW_MS), ago(null, DEMO_NOW_MS)],
  ["until(+250s, now)", until(iso(250), DEMO_NOW_MS), until(iso(-5), DEMO_NOW_MS)],
  ["fullStamp(iso)", fullStamp(iso(0)), fullStamp(iso(0), "minute")],
]

export default function DataPage() {
  return (
    <DocPage
      title="Data and polling"
      lead="How a screen gets its data: rendered on the server first, then kept fresh in the browser, with the URL as the source of truth. One typed fetch wrapper, one polling hook, and one set of formatters."
    >
      <DocSection
        id="flow"
        title="Server first, then the browser"
        description={
          <>
            The route page is a Server Component: it reads the URL, awaits the
            initial payload through <code>serverDemoApi</code> (backed by{" "}
            <code>backend()</code> straight to <code>BACKEND_URL</code>), and
            passes it to a client view. The view hands that payload to{" "}
            <code>useServerTable</code> as <code>initial</code>: the first paint
            has real data and no skeleton, and the browser asks again only when
            a filter, the sort or the page changes. A view that has to refresh by
            itself polls with <code>useLive</code>, which takes the same{" "}
            <code>initial</code>.
          </>
        }
      >
        <Code
          lang="bash"
          code={`page.tsx (server)   await serverDemoApi.items(query)       →  first page, rendered
   └ <ItemsScreen initial={first}>                          (client)
        useSearchState                            →  filters in the URL
        useServerTable({ key, initial, load })    →  /api/items on a change
        <ListTable /> <Pager /> <PageSizeSelect />`}
        />
        <Source file="app/demo/(ashy)/items/(list)/page.tsx" />
        <NextLink href="/patterns/list-page" label="List page pattern" />
      </DocSection>

      <DocSection
        id="api"
        title="One typed API, two fetchers"
        description={
          <>
            <code>createFleetApi(fetcher)</code> defines every fleet endpoint
            once. The browser calls it over <code>request</code> (same-origin{" "}
            <code>/api</code>, forwarded by the proxy route to{" "}
            <code>BACKEND_URL</code>); Server Components call it over{" "}
            <code>backend</code>. Wrap detail-page server reads in{" "}
            <code>orNotFound()</code> (<code>lib/server-api.ts</code>) to map
            404s to Next.js <code>notFound()</code> without JSX inside{" "}
            <code>try/catch</code>. <code>request()</code> handles JSON encoding,
            combines your AbortSignal with a request timeout, normalizes
            structured 422 details into readable messages, and preserves field
            details for <code>fieldErrors()</code>.
          </>
        }
      >
        <Source file="app/demo/_lib/fleet-api.ts" />
        <Source file="app/demo/_lib/fleet-server-api.ts" />
        <Source file="lib/api.ts" />
      </DocSection>

      <DocSection
        id="poll"
        title="usePoll and useLive"
        description={
          <>
            Polling, not sockets. <code>usePoll</code> keeps the last good value
            during a refresh, aborts superseded requests, ignores out-of-order
            answers, pauses in hidden tabs, and reports <code>updatedAt</code>{" "}
            for Freshness and <code>requestedAt</code> for reconciling local
            optimistic edits. Pass <code>keepPreviousData: true</code> so filter
            or sort <code>key</code> changes keep existing rows mounted instead
            of flashing empty. <code>loading</code> is what the reader asked for
            and dims the old rows; <code>polling</code> is the quiet refresh:{" "}
            <code>Freshness</code> spins, the list is <code>aria-busy</code>,
            nothing dims. Pass both on. <code>useLive</code> seeds it with the server’s
            payload while the key still matches.
          </>
        }
      >
        <Example file="components/examples/freshness.tsx">
          <FreshnessExample />
        </Example>
        <Source file="hooks/use-poll.ts" />
        <Source file="hooks/use-live.ts" />
      </DocSection>

      <DocSection
        id="server-freshness"
        title="Freshness on a server-rendered page"
        description={
          <>
            A page with no client fetch of its own (such as the dashboard
            overview) refreshes via <code>router.refresh()</code>: the server
            re-renders while client state stays intact, and the copyable{" "}
            <code>PageFreshness</code> pattern (
            <code>components/examples/page-freshness.tsx</code>) tracks when the
            refresh landed.
          </>
        }
      >
        <Example file="components/examples/page-freshness.tsx">
          <PageFreshness />
        </Example>
      </DocSection>

      <DocSection
        id="url"
        title="The URL is the state"
        description={
          <>
            Filters, sort, and page live in the URL so Back, reload, and shared
            links restore the view. <code>useSearchState</code> updates via{" "}
            <code>history.replaceState</code> (no history spam per keystroke, no
            scroll jump) and reflects written values immediately while{" "}
            <code>useSearchParams</code> catches up. Server pages parse the same
            parameters (<code>app/demo/_lib/filters.ts</code>) so server and client
            ask the same question. Pair <code>useSearchState</code> with{" "}
            <code>useServerTable</code> for loading, numbered pagination, persisted
            rows-per-page (<code>[10, 200]</code>), and{" "}
            <code>?pageSize=</code> URL overrides; reserve{" "}
            <code>useCursorPager(filtersKey)</code> for cursor-only backends
            without total page counts.
          </>
        }
      >
        <Source file="hooks/use-search-state.ts" />
        <Source file="app/demo/_lib/filters.ts" />
      </DocSection>

      <DocSection
        id="format"
        title="lib/format.ts"
        description="Each formatter handles both normal values and missing inputs. Unknown is never printed as zero."
      >
        <div className="overflow-clip surface">
          <PhoneRows label="Formatter examples">
            {SAMPLES.map(([call, value, missing]) => (
              <PhoneRow
                key={call}
                mono
                name={call}
                badge={value}
                facts={[`Missing / edge: ${missing}`]}
              />
            ))}
          </PhoneRows>
          <div className="max-sm:hidden">
            <Table aria-label="Formatter examples" className="table-fixed">
              <TableHeader>
                <TableRow>
                  <TableHead>Call</TableHead>
                  <TableHead className="w-48 text-right">Value</TableHead>
                  <TableHead className="w-44 text-right">
                    Missing / edge
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {SAMPLES.map(([call, value, missing]) => (
                  <TableRow key={call}>
                    <TableCell>
                      <CutText
                        as="div"
                        text={call}
                        translate="no"
                        className="font-mono text-xs"
                      >
                        {call}
                      </CutText>
                    </TableCell>
                    <TableCell className="text-right">
                      <CutText as="div" text={value}>
                        {value}
                      </CutText>
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      <CutText as="div" text={missing}>
                        {missing}
                      </CutText>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Never call Date.now() during render.",
              why: "Measure relative times against AshyProvider’s server clock (DEMO_NOW in the demo), or SSR and hydration will disagree.",
            },
            {
              rule: "Pick a poll interval to match how fast the data changes.",
              why: "Dashboards and active lists every 15–30s, rarely changing settings never. Hidden tabs pause automatically.",
            },
            {
              rule: "Pass the AbortSignal through.",
              why: "usePoll hands a signal to your fetcher: pass it to request() so superseded or unmounted polls cancel cleanly.",
            },
            {
              rule: "Types live next to the API, in one place.",
              why: "Mirror the backend’s contract in one module the factory imports, or generate it; never re-declare response shapes per screen.",
            },
          ]}
        />
        <DesignRef section="§1 Numbers & Formatting · §7 Required Screen States & Motion" />
      </DocSection>
    </DocPage>
  )
}
