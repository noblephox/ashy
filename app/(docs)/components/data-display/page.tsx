import type { Metadata } from "next"

import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  Keys,
  Rules,
  StateList,
  UseWhen,
} from "@/components/docs/doc"
import { AccessTokenExample } from "@/components/examples/access-token"
import { AccordionExample } from "@/components/examples/accordion"
import { AvatarExample } from "@/components/examples/avatar"
import { CodeBlockExample } from "@/components/examples/code-block"
import { CodeEditorExample } from "@/components/examples/code-editor"
import { DefinitionExample } from "@/components/examples/definition"
import { ErrorOutputExample } from "@/components/examples/error-output"
import { FactsExample } from "@/components/examples/facts"
import { KeyValueGridExample } from "@/components/examples/key-value-grid"
import { MetersExample } from "@/components/examples/meters"
import { ResizableScrollExample } from "@/components/examples/resizable-scroll"
import { StatsExample } from "@/components/examples/stats"
import { TimeExample } from "@/components/examples/time"

export const metadata: Metadata = { title: "Data display" }

export default function DataDisplayPage() {
  return (
    <DocPage
      title="Data display"
      lead="Figures, properties, timestamps, code blocks, and secrets. Hairline-divided cells instead of a card per fact, tabular numbers, mono identifiers, and an explicit dash for anything missing."
    >
      <DocSection id="when" title="When to use">
        <UseWhen
          use={[
            <>
              A strip of secondary figures: <code>StatGrid</code> of{" "}
              <code>Stat</code>s.
            </>,
            <>
              The figures of one record under its header: <code>Facts</code>.
            </>,
            <>
              A record’s properties: <code>DefinitionList</code> of{" "}
              <code>Definition</code>s.
            </>,
            <>
              A flat config or arguments object: <code>KeyValueGrid</code>.
            </>,
            <>
              Usage against a ceiling: <code>Meter</code>. Any timestamp:{" "}
              <code>Time</code>.
            </>,
            <>
              Read-only code or JSON snippets: <code>CodeBlock</code>; editable
              scripts or JSON in forms: <code>CodeEditor</code>; masked API
              keys: <code>SecretField</code>.
            </>,
          ]}
          avoid={[
            {
              when: "Headline figures on a dashboard.",
              instead: "KpiCardGrid",
              href: "/widgets#kpi-cards",
            },
            {
              when: "A value over time.",
              instead: "a chart",
              href: "/components/charts",
            },
            {
              when: "A small browseable collection (up to ~20 entities) with 2-4 facts each.",
              instead: "CardList + LinkCard",
              href: "/components/lists#link-card",
            },
            {
              when: "Many records with the same fields.",
              instead: "a table",
              href: "/components/tables",
            },
            {
              when: "Editable form inputs with validation.",
              instead: "Inputs",
              href: "/components/inputs",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="stats"
        title="Stat and StatGrid"
        description={
          <>
            Figures in a hairline grid adapting to its own container (
            <code>@container/stats</code>): 2 columns below 480px, 2 (for 2 or 4
            items) or 3 from 480px, and a single equal row for up to 6 items (or
            a 4-column grid for 7+) from 768px up. The hint line holds a unit or
            comparison baseline without forcing arbitrary red/green coloring. To
            make a cell linkable, wrap a <code>RowLink</code> inside a{" "}
            <code>.row-host</code> cell.
          </>
        }
      >
        <Example file="components/examples/stats.tsx">
          <StatsExample />
        </Example>
      </DocSection>

      <DocSection
        id="facts"
        title="Facts"
        description={
          <>
            The scalar summary strip under a detail page’s header, adapting to
            its own container (<code>@container/facts</code>, never viewport
            breakpoints). Keep values to concise scalars; what the thing
            belongs to stands in a last <code>wide</code> fact, as chips in an{" "}
            <code>OverflowList</code>:{" "}
            <code>n = 2</code> stays <code>50% / 50%</code> at 480px; up to 6
            items form one equal row from <code>@[48rem]</code>; 7–8 items adapt
            smoothly <code>1x8</code> (<code>@[60rem]</code>) → <code>2x4</code>{" "}
            (<code>@[36rem]</code>) → <code>4x2</code> on phones. It folds
            sooner where a label or a chip would be cut. Each fact can carry a
            muted hint.
          </>
        }
      >
        <Example file="components/examples/facts.tsx">
          <FactsExample />
        </Example>
      </DocSection>

      <DocSection
        id="definition"
        title="Definition and DefinitionList"
        description={
          <>
            Label over value in a container-aware grid (1 column in narrow
            desktop asides and 375px phones, expanding to 2 columns at{" "}
            <code>@[22rem]</code>, 3 columns at <code>@[28rem]</code> so 3-item
            metadata fits on one row in 480px dialogs, and 4 columns at{" "}
            <code>@[42rem]</code> on wide cards, capped by <code>columns</code>
            ). <code>hint</code> explains the label on hover; <code>span</code>{" "}
            takes a full row for prose, dense chip lists, or trailing odd items
            to prevent lonely orphan cells. Inside a <code>Definition</code>,
            pass <code>hideLabel</code> on{" "}
            <code>&lt;Meter variant=&quot;inline&quot; /&gt;</code> so the bar
            centers vertically with a <code>min-w-24</code> track.
          </>
        }
      >
        <Example file="components/examples/definition.tsx">
          <DefinitionExample />
        </Example>
      </DocSection>

      <DocSection
        id="key-value-grid"
        title="KeyValueGrid"
        description={
          <>
            Any flat config or inspect map: keys in <code>order</code> first,
            the rest A–Z; compact tags for lists; tight{" "}
            <code>fit-content(min(14rem, 42%))</code> label track so labels hug
            their text without a horizontal gap; <code>compare</code> marks keys
            that differ (including keys removed relative to the baseline) with a
            flush highlight; <code>raw</code> adds a “Raw
            JSON” disclosure. Automatically splits 4+ short non-diff scalars
            into a 4-track 2-column grid from <code>@[38rem]/kv</code> (pass{" "}
            <code>columns={"{1}"}</code> to opt out). Use <code>Facts</code>{" "}
            instead for small 2–8 item scalar metric strips. <code>inline</code>{" "}
            prints one line for headers and cells.
          </>
        }
      >
        <Example file="components/examples/key-value-grid.tsx">
          <KeyValueGridExample />
        </Example>
      </DocSection>

      <DocSection
        id="meters"
        title="Meter"
        description={
          <>
            Usage against a ceiling. At <code>warnAt</code> (a share of{" "}
            <code>max</code>) the bar and the value text shift to the warning
            tone together. <code>format</code> prints the value,{" "}
            <code>note</code> adds a line under it.
          </>
        }
      >
        <Example file="components/examples/meters.tsx">
          <MetersExample />
        </Example>
      </DocSection>

      <DocSection
        id="time"
        title="Time"
        description={
          <>
            <code>Time</code> prints UTC with the exact stamp in a tooltip:{" "}
            <code>slot</code> (default), <code>ago</code>, <code>day</code>,{" "}
            <code>stamp</code>. “Now” comes from <code>AshyProvider</code> (the
            server’s clock), so the server render and hydration always agree.
          </>
        }
      >
        <Example file="components/examples/time.tsx">
          <TimeExample />
        </Example>
      </DocSection>

      <DocSection
        id="code-editor"
        title="CodeEditor"
        description={
          <>
            CodeMirror 6 styled directly from CSS tokens for editable{" "}
            <code>python</code> and <code>json</code> form fields. On read-only
            detail pages, prefer <code>CodeBlock</code> over{" "}
            <code>CodeEditor readOnly</code>.
          </>
        }
      >
        <Example file="components/examples/code-editor.tsx">
          <CodeEditorExample />
        </Example>
      </DocSection>

      <DocSection
        id="access-token"
        title="SecretField"
        description="Masked token display with reveal, copy, and confirmed regeneration when displaying API credentials or webhook secrets."
      >
        <Example file="components/examples/access-token.tsx">
          <AccessTokenExample />
        </Example>
      </DocSection>

      <DocSection
        id="error-output"
        title="ErrorBlock"
        description="Raw backend output: wrapped, height-capped, copyable, labelled. On detail pages for the last error and in forms for a failed dry run."
      >
        <Example file="components/examples/error-output.tsx">
          <ErrorOutputExample />
        </Example>
      </DocSection>

      <DocSection
        id="avatar"
        title="Avatar"
        description="Compact operator and actor avatars with initials fallback, semantic status badges, and stacked AvatarGroup."
      >
        <Example file="components/examples/avatar.tsx">
          <AvatarExample />
        </Example>
      </DocSection>

      <DocSection
        id="accordion"
        title="Accordion and Disclosure"
        description={
          <>
            <code>Accordion</code> is for multi-section collapsible breakdowns
            backed by Base UI Accordion (full-bleed card rows,{" "}
            <code>AccordionTrigger</code> defaults to{" "}
            <code>items-center gap-3</code> with a trailing{" "}
            <code>size-7</code> chevron pill hover and zero row wash; unwrap a
            1-item accordion into a static card). <code>Disclosure</code>{" "}
            (reusing <code>DISCLOSURE_ROW</code>) is a single bordered toggle
            row for mid-page secondary blocks where collapsing saves space above
            primary content — never place a collapsed <code>Disclosure</code> at
            the bottom of a page or card, and never collapse 4 or fewer short
            keys.
          </>
        }
      >
        <Example file="components/examples/accordion.tsx">
          <AccordionExample />
        </Example>
      </DocSection>

      <DocSection
        id="code-block"
        title="CodeBlock"
        description="Stock shadcn code viewer with a CodeBlockHeader bottom divider (border-b border-border py-2, border-danger-edge on destructive), copy button, line numbers, and added/removed/highlighted diff lines."
      >
        <Example file="components/examples/code-block.tsx">
          <CodeBlockExample />
        </Example>
      </DocSection>

      <DocSection
        id="resizable-scroll"
        title="Resizable and ScrollArea"
        description="Draggable split panes paired with cross-browser custom scrollbars for inspectors and log viewers."
      >
        <Example file="components/examples/resizable-scroll.tsx">
          <ResizableScrollExample />
        </Example>
      </DocSection>

      <DocSection id="states" title="States">
        <StateList
          items={[
            {
              state: "Missing",
              what: (
                <>
                  Formatters print “—” for null and undefined. Unknown is never
                  zero.
                </>
              ),
            },
            {
              state: "No baseline",
              what: <>Formatters print “—” instead of inventing 0%.</>,
            },
            {
              state: "Loading",
              what: (
                <>
                  <code>PageSkeleton stats</code> reserves the StatGrid’s
                  height, so nothing jumps when figures arrive.
                </>
              ),
            },
            {
              state: "Empty record",
              what: (
                <>
                  KeyValueGrid’s <code>empty</code> line (“No values.”), not a
                  blank box.
                </>
              ),
            },
          ]}
        />
      </DocSection>

      <DocSection id="keyboard" title="Keyboard">
        <Keys
          items={[
            [
              "Tab",
              "Reaches copy buttons, reveal toggles, and KeyValueGrid’s JSON disclosure.",
            ],
            ["Enter / Space", "Opens the JSON disclosure or activates a button."],
          ]}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "A row of equal figures, no hero number.",
              why: "Operators scan a row. One giant gradient figure hides the others.",
            },
            {
              rule: "Identifiers mono, numbers tabular.",
              why: "A name reads as the exact string the API takes; digits line up in columns.",
            },
            {
              rule: "Times are UTC and say so once per page.",
              why: "The tooltip carries the full stamp; never mix local and UTC on one screen.",
            },
          ]}
        />
        <DesignRef section="§1 Typography & Fonts · §2 Layout Density & Container Wrapping" />
      </DocSection>
    </DocPage>
  )
}
