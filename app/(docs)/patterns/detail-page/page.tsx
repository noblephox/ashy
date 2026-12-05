import type { Metadata } from "next"

import { Source } from "@/components/docs/code"
import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  NextLink,
  Rules,
} from "@/components/docs/doc"
import { CappedListExample } from "@/components/examples/capped-list"
import { DefinitionExample } from "@/components/examples/definition"
import { FactsExample } from "@/components/examples/facts"
import { CardGridExample, MainAsideExample } from "@/components/examples/layout"

export const metadata: Metadata = { title: "Detail page" }

export default function DetailPagePattern() {
  return (
    <DocPage
      title="Detail page"
      lead="One record: where it came from, what state it is in, what can be done to it, and what happened to it. A Server Component route with focused client leaves for actions and interactive lists."
    >
      <DocSection
        id="screen"
        title="The live reference screen"
        description={
          <>
            Open an item detail page in the Workspace demo (such as{" "}
            <code>/demo/items/item-001</code>) to see Back trail restoration, a
            mono title with status badge and actions, the facts strip, activity
            history, and a sticky properties aside.
          </>
        }
      >
        <NextLink
          href="/demo/items/item-001"
          label="Open item-001 in the Workspace demo"
        />
      </DocSection>

      <DocSection
        id="route"
        title="The route"
        description={
          <>
            Fetch the record in the Server Component so{" "}
            <code>generateMetadata</code> and the page share the same data
            lookup. When the backend returns 404, call <code>notFound()</code>{" "}
            so the route group’s <code>not-found.tsx</code> renders with a clear
            way back.
          </>
        }
      >
        <Source file="app/demo/(panel)/items/[id]/page.tsx" />
        <Source file="lib/demo-server-api.ts" />
      </DocSection>

      <DocSection
        id="facts-and-properties"
        title="Facts, properties, and history"
        description="Lead with a hairline Facts strip for the headline metrics, place properties in a DefinitionList aside, and cap event history with CappedList so a long log never pushes the page down."
      >
        <Example file="components/examples/facts.tsx">
          <FactsExample />
        </Example>
        <Example file="components/examples/definition.tsx">
          <DefinitionExample />
        </Example>
        <Example file="components/examples/capped-list.tsx">
          <CappedListExample />
        </Example>
      </DocSection>

      <DocSection
        id="layout"
        title="MainAside and CardGrid"
        description={
          <>
            <code>MainAside</code> pairs a main column with an aside that sticks
            from lg (<code>sticky={"{false}"}</code> for an aside taller than
            the window). <code>CardGrid</code> places cards side by side that
            share a row’s height and reflow by width.
          </>
        }
      >
        <Example file="components/examples/layout.tsx">
          <div className="grid gap-6">
            <MainAsideExample />
            <CardGridExample />
          </div>
        </Example>
        <Rules
          items={[
            {
              rule: "The title is the identifier, in mono, with a copy button.",
              why: "It is what operators paste into a terminal, search bar, or ticket.",
            },
            {
              rule: "Badges by the title: state first, then category.",
              why: "The state is the first thing scanned; the rest is context.",
            },
            {
              rule: "Facts, not stat cards.",
              why: "One hairline strip of label → value, wrapping on phones. No card per figure.",
            },
            {
              rule: "Edit is its own page.",
              why: "/items/<id>/edit with a FormBar and leave guard—never a modal dialog over the record.",
            },
            {
              rule: "Server first, client leaves.",
              why: "Keep data fetching on the server and isolate interactive actions and render-function lists into small client components.",
            },
          ]}
        />
        <DesignRef section="Spacing and layout › Side by side, Components › Shell and navigation" />
      </DocSection>
    </DocPage>
  )
}
