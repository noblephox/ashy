import type { Metadata } from "next"

import { Source } from "@/components/docs/code"
import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  Rules,
  StateList,
} from "@/components/docs/doc"
import { ErrorOutputExample } from "@/components/examples/error-output"
import {
  EmptyExample,
  ErrorExample,
  LoadingExample,
  NoMatchesExample,
  SkeletonExample,
  StaleErrorExample,
} from "@/components/examples/states"
import { PageSkeleton } from "@/components/kit/states"

export const metadata: Metadata = { title: "States" }

export default function StatesPage() {
  return (
    <DocPage
      title="States"
      lead="Every screen has five states besides “full”: first load, refreshing, empty, filtered to nothing, and failed. They are designed before the screen ships, not improvised once something breaks."
    >
      <DocSection
        id="which"
        title="Which state, which component"
        description="One module, components/kit/states.tsx, one name per role."
      >
        <StateList
          items={[
            {
              state: "First load",
              what: (
                <>
                  <code>PageSkeleton</code> in loading.tsx or a Suspense
                  fallback, shaped like the page.
                </>
              ),
            },
            {
              state: "Refreshing",
              what: (
                <>
                  Keep the data; <code>Freshness</code> spins. Never a skeleton
                  again.
                </>
              ),
            },
            {
              state: "A pane loading later",
              what: (
                <>
                  <code>LoadingState</code>: a spinner and a line, inside the
                  pane.
                </>
              ),
            },
            {
              state: "Nothing exists yet",
              what: (
                <>
                  <code>EmptyState</code> with the action that creates the first
                  one.
                </>
              ),
            },
            {
              state: "Filters exclude everything",
              what: (
                <>
                  <code>NoMatches</code> in the table’s empty row (centred, the
                  header hidden); the filter bar’s Reset is the way out.
                </>
              ),
            },
            {
              state: "A request failed",
              what: (
                <>
                  <code>ErrorState</code> with the server’s message and{" "}
                  <code>onRetry</code>; over stale data as one line at the
                  page’s foot.
                </>
              ),
            },
            {
              state: "Raw output",
              what: (
                <>
                  <code>ErrorBlock</code>: a traceback or a failed command,
                  wrapped and copyable.
                </>
              ),
            },
            {
              state: "A route that doesn’t exist",
              what: (
                <>
                  not-found.tsx: an <code>EmptyState</code> whose title is the
                  page’s h1.
                </>
              ),
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="skeletons"
        title="Skeletons with exact heights"
        description={
          <>
            A skeleton earns its place only if the page lands where its bars
            were. <code>PageSkeleton</code> defaults to a 150ms CSS reveal delay
            (<code>animate-skeleton-in</code>) so warm navigations under 150ms
            never strobe a skeleton frame; the neutral <code>title</code>{" "}
            variant waits 400ms, so opening an address directly shows no lone
            bar (pass <code>delay={"{0}"}</code> only in static previews). Rows
            match real 44px heights; <code>rowHeight</code> is the content
            inside one (<code>h-6</code> one line, <code>h-9</code> two), and{" "}
            <code>sentence</code> gives rows of one line or two, by the room
            there is. Pick the variant and the parts the page really has:{" "}
            <code>actions</code>, <code>filters</code>, <code>stats</code>,{" "}
            <code>back</code>, <code>rows</code>.
          </>
        }
      >
        <Example file="components/examples/states.tsx">
          <SkeletonExample />
        </Example>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
          <figure className="grid min-w-0 grid-rows-[minmax(0,1fr)_auto] gap-2">
            <div className="rounded-xl bg-background p-4 ring-1 ring-border">
              <PageSkeleton variant="detail" actions delay={0} />
            </div>
            <figcaption className="text-xs text-muted-foreground">
              <code className="font-mono">
                variant=&quot;detail&quot; actions
              </code>
              : back, title, facts strip, a card.
            </figcaption>
          </figure>
          <figure className="grid min-w-0 grid-rows-[minmax(0,1fr)_auto] gap-2">
            <div className="rounded-xl bg-background p-4 ring-1 ring-border">
              <PageSkeleton variant="form" rows={3} delay={0} />
            </div>
            <figcaption className="text-xs text-muted-foreground">
              <code className="font-mono">
                variant=&quot;form&quot; rows={"{3}"}
              </code>
              : two-column FormGrid calm card frames with hairline footer
              reservation.
            </figcaption>
          </figure>
          <figure className="grid min-w-0 grid-rows-[minmax(0,1fr)_auto] gap-2 lg:col-span-2">
            <div className="rounded-xl bg-background p-4 ring-1 ring-border">
              <PageSkeleton actions stats filters={false} rows={3} delay={0} />
            </div>
            <figcaption className="text-xs text-muted-foreground">
              <code className="font-mono">
                actions stats filters={"{false}"}
              </code>
              : a dashboard’s header and stat strip.
            </figcaption>
          </figure>
        </div>
      </DocSection>

      <DocSection
        id="route-files"
        title="loading.tsx, error.tsx, not-found.tsx"
        description={
          <>
            Built from the same components, so a slow, broken, or missing page
            still looks like the panel. A route group has error.tsx and
            not-found.tsx; every page has a loading.tsx of its own, in its
            shape, and the group has none: two of them would show one after the
            other. error.tsx is where a backend outage lands on a
            server-rendered page: its copy comes from <code>describeError</code>{" "}
            (<code>lib/api.ts</code>), never React’s own message, with the
            digest as a reference for the server log, and Retry runs{" "}
            <code>router.refresh()</code> and <code>reset()</code> in one
            transition, so it fetches the page again (<code>reset()</code> alone
            re-renders the same failure without a request).
          </>
        }
      >
        <Source file="app/demo/(ashy)/items/(list)/loading.tsx" />
        <Source file="app/demo/(ashy)/error.tsx" />
        <Source file="app/demo/(ashy)/not-found.tsx" />
      </DocSection>

      <DocSection
        id="empty"
        title="Empty is not no-matches"
        description="Empty: nothing exists, so say what would be here and offer the action that creates it. No matches: things exist, the filters hide them, so say which filters and offer to clear them. Mixing them up tells an operator their data is gone."
      >
        {/* Stacked, each at its own height: side by side, the one-line
            empty row would sit at the top of a frame stretched to the
            EmptyState's height. */}
        <Example>
          <EmptyExample />
        </Example>
        <Example file="components/examples/states.tsx">
          <NoMatchesExample />
        </Example>
      </DocSection>

      <DocSection
        id="failed"
        title="Failed, and loading later"
        description="Say what failed, in the server’s words, and offer Retry. The full box is for when nothing loaded. When a refresh fails, the older data stays and one line says so (stale): on a page it floats over the page’s foot, one for all parts, and nothing moves; in a dialog it stands where it is written. A pane that loads after the page uses LoadingState inside the pane, never a page skeleton."
      >
        <Example>
          <div className="grid gap-6">
            <ErrorExample />
            <StaleErrorExample />
          </div>
        </Example>
        <Example>
          <LoadingExample />
        </Example>
      </DocSection>

      <DocSection
        id="raw"
        title="Raw output"
        description="A traceback or a failed command, as the backend sent it: wrapped, height-capped, copyable. On a detail page for the last error; in a form for a failed dry run."
      >
        <Example file="components/examples/error-output.tsx">
          <ErrorOutputExample />
        </Example>
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Errors don’t apologise and aren’t vague.",
              why: "“502 from the controller: upstream timed out”, not “Something went wrong”. ErrorState never renders an empty message.",
            },
            {
              rule: "401 redirects in proxy mode; otherwise errors report clearly.",
              why: "In proxy / SSO mode, AshyProvider redirects browser 401 responses to loginUrl. In public or headers mode, a 401 or 403 is reported like any other error (typically a missing or invalid BACKEND_TOKEN).",
            },
            {
              rule: "A failed confirm keeps the dialog open.",
              why: "ConfirmDialog shows the server’s message inside it, so the operator can retry or cancel without losing context.",
            },
            {
              rule: "Stale data stays, marked stale.",
              why: "An error beside the last good answer beats an empty page: the operator still sees the previous data, and knows it is old. Freshness says “update failed · 2m old” when its refresh failed.",
            },
            {
              rule: "An outage reads as an outage, not a crash.",
              why: "“The server behind this page does not answer. Try again, or check that it runs.” A reader who is offline gets “No connection to the server. Check your network, then retry.” A framework’s message (“Minified React error #441”) is never shown; the digest is, as a reference.",
            },
          ]}
        />
        <DesignRef section="§7 Required Screen States & Motion" />
      </DocSection>
    </DocPage>
  )
}
