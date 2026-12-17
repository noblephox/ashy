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
import {
  CardGridExample,
  CardStackExample,
  MainAsideExample,
} from "@/components/examples/layout"
import { Definition, DefinitionList } from "@/components/kit/definition"
import { Facts } from "@/components/kit/facts"
import { CardGrid, MainAside } from "@/components/kit/layout"
import { Meter } from "@/components/kit/meter"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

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
            history, and a non-sticky properties aside.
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
        <Source file="app/demo/(ashy)/items/[id]/page.tsx" />
        <Source file="app/demo/_lib/server-api.ts" />
      </DocSection>

      <DocSection
        id="facts-and-properties"
        title="Facts, properties, and history"
        description={
          <>
            Lead with a hairline <code>Facts</code> strip for concise scalar
            metrics (never entity chips or <code>OverflowList</code> pills): up
            to 6 items form a single row from <code>@[48rem]</code>, while 7–8
            items adapt smoothly <code>1x8 → 2x4 → 4x2</code> via{" "}
            <code>@container/facts</code>. Place properties in a{" "}
            <code>DefinitionList</code> (<code>columns={"{3}"}</code> in wide
            main cards, responsive <code>columns={"{2}"}</code> in asides,{" "}
            <code>span</code> for prose or 5+ tags, and{" "}
            <code>{"<Meter variant=\"inline\" hideLabel />"}</code> inside a{" "}
            <code>Definition</code>). Cap event history with{" "}
            <code>CappedList</code> in a full-width <code>Section</code> below{" "}
            <code>MainAside</code> — <code>Section</code> headers are
            framed-aware: over framed surfaces (tables, cards,{" "}
            <code>CappedList</code>, <code>TreeList</code>) they apply{" "}
            <code>pl-4</code> left (and <code>pr-4</code> right for a plain{" "}
            <code>note</code> without bordered <code>actions</code>; bordered{" "}
            <code>actions</code> stay flush at <code>pr-0</code>) so the{" "}
            <code>h2</code> and note line up optically with{" "}
            <code>CardTitle</code> and table column 1; over unframed content
            they stay flush at <code>pl-0</code>.
          </>
        }
      >
        <Example file="components/examples/facts.tsx">
          <div className="grid gap-4">
            <FactsExample />
            <Facts
              items={[
                { label: "Region", value: "EU-WEST" },
                { label: "Kind", value: "worker" },
                { label: "Tier", value: "tier-1" },
                { label: "Source", value: "scheduled" },
                { label: "Records", value: 148200 },
                { label: "Error rate", value: "0.14%" },
                { label: "Duration", value: "2m 18s" },
                {
                  label: "Fired",
                  value: <Time iso="2026-12-16T08:15:00Z" mode="slot" />,
                },
              ]}
            />
          </div>
        </Example>
        <Example file="components/examples/definition.tsx">
          <div className="grid gap-4">
            <DefinitionExample />
            <MainAside
              width="md"
              label="Properties aside specimen"
              aside={
                <Card>
                  <CardHeader>
                    <CardTitle as="h3">Metadata</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <DefinitionList columns={2}>
                      <Definition label="ID" mono>
                        item-001
                      </Definition>
                      <Definition label="Owner">ops-billing</Definition>
                      <Definition label="Created" span>
                        <Time iso="2026-09-02T08:15:00Z" />
                      </Definition>
                    </DefinitionList>
                  </CardContent>
                </Card>
              }
            >
              <Card>
                <CardHeader>
                  <CardTitle as="h3">Runtime &amp; scheduling</CardTitle>
                </CardHeader>
                <CardContent>
                  <DefinitionList columns={3}>
                    <Definition label="Concurrency">8 workers</Definition>
                    <Definition label="Timeout">5,000 ms</Definition>
                    <Definition label="Sample rate">
                      <Meter
                        variant="inline"
                        hideLabel
                        label="Sample rate"
                        value={65}
                        max={100}
                      />
                    </Definition>
                    <Definition label="Tags" span>
                      <div className="flex flex-wrap gap-1.5">
                        {["billing", "eu-west", "tier-1", "pci", "webhooks"].map(
                          (tag) => (
                            <Tag key={tag}>{tag}</Tag>
                          )
                        )}
                      </div>
                    </Definition>
                  </DefinitionList>
                </CardContent>
              </Card>
            </MainAside>
          </div>
        </Example>
        <Example file="components/examples/capped-list.tsx">
          <CappedListExample />
        </Example>
      </DocSection>

      <DocSection
        id="layout"
        title="MainAside, CardGrid, and CardStack"
        description={
          <>
            <code>MainAside</code> pairs a main column with an aside from{" "}
            <code>56rem</code>, defaulting to <code>width=&quot;md&quot;</code>{" "}
            (<code>minmax(20rem, 32%)</code>) and{" "}
            <code>sticky={"{false}"}</code> so static entity metadata rails stay
            calmly anchored in document flow. Pass <code>sticky</code> only for
            live or interactive companion asides (such as a payload inspector),
            which cap to the visible page area via <code>ASIDE_CAP</code> (a
            single card scrolls its <code>CardContent</code> internally with
            header and footer pinned; a multi-card aside scrolls as one
            container). Keep main and aside height-balanced (
            <code>&lt;= 2x</code> ratio) and place full-width trailing{" "}
            <code>Section</code> blocks (framed-aware <code>pl-4</code>, with{" "}
            <code>pr-4</code> for a plain <code>note</code> and flush{" "}
            <code>pr-0</code> when bordered <code>actions</code> sit right, or{" "}
            <code>pl-0</code> over unframed content) outside{" "}
            <code>MainAside</code> and <code>CardStack</code>.{" "}
            <code>CardGrid</code> defaults to <code>min=&quot;19rem&quot;</code>{" "}
            with <code>auto-fill</code> so cards keep proportions and fit 3-up
            at 1280px, and <code>CardStack</code> stacks card bands at{" "}
            <code>--card-gap</code>.
          </>
        }
      >
        <Example file="components/examples/layout.tsx">
          <div className="grid gap-6">
            <MainAsideExample />
            <CardGrid min="19rem" cols={3}>
              {[
                ["Throughput", "14.2k / min"],
                ["Error budget", "99.94%"],
                ["Queue depth", "42 pending"],
              ].map(([title, value]) => (
                <Card key={title}>
                  <CardHeader>
                    <CardTitle as="h3">{title}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground tabular-nums">
                    {value}
                  </CardContent>
                </Card>
              ))}
            </CardGrid>
            <CardGridExample />
            <CardStackExample />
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
              rule: "Facts hold concise scalars only.",
              why: "One hairline strip of label -> value, adapting cleanly via @container/facts without truncating entity chips.",
            },
            {
              rule: "Focused edits fit a Dialog; full edits get their own page.",
              why: "Use a centred 3-zone Dialog for quick single-focus edits (like a rule or threshold override), and /items/<id>/edit with FormGrid, FormBar, and leave guard for multi-section forms.",
            },
            {
              rule: "Keep trailing sections full-width outside MainAside.",
              why: "Balances main vs aside height (<= 2x), prevents deep right-rail voids, and gives logs or sub-tables full page width.",
            },
            {
              rule: "Server first, client leaves.",
              why: "Keep data fetching on the server and isolate interactive actions and render-function lists into small client components.",
            },
          ]}
        />
        <DesignRef section="§2 Layout, Surfaces & Spacing · §4 Status Badge Placement" />
      </DocSection>
    </DocPage>
  )
}
