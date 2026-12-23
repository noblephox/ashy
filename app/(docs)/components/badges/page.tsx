import type { Metadata } from "next"

import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  Rules,
  StateList,
  UseWhen,
} from "@/components/docs/doc"
import { StatusBadgesExample } from "@/components/examples/status-badges"
import { TagExample } from "@/components/examples/tag"
import { VocabularyExample } from "@/components/examples/vocabulary"

export const metadata: Metadata = { title: "Badges" }

export default function BadgesPage() {
  return (
    <DocPage
      title="Badges"
      lead="Three kinds of pill: StatusBadge for a state, Tag for a label someone typed, plain Badge for a fixed category. Each panel maps its own state words onto five shared tones once."
    >
      <DocSection id="when" title="When to use">
        <UseWhen
          use={[
            <>
              The state of a record (active, degraded, failed):{" "}
              <code>StatusBadge</code>. One form everywhere: there is no dot
              variant.
            </>,
            <>
              Free-form labels on a record (tags, owners): <code>Tag</code>.
            </>,
            <>
              A fixed category with no verdict (role, kind): plain{" "}
              <code>Badge</code>.
            </>,
          ]}
          avoid={[
            {
              when: "A filter someone clicks to narrow a list.",
              instead: "FilterBar",
              href: "/components/tables#filter-bar",
            },
            {
              when: "A link to another record.",
              instead: "EntityChip",
              href: "/components/navigation#entity-chip",
            },
            {
              when: "A shell-wide status with a popover (sync, health).",
              instead: "StatusChip",
              href: "/components/feedback#status-chip",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="status-badge"
        title="StatusBadge"
        description={
          <>
            An icon and the backend’s own word. A state that asks for a look
            has a tinted fill with a matching border (
            <code>border-{"{status}"}-edge</code>); one that is well is a
            neutral pill with a green icon. In-progress states (<code>busy</code>) spin. A badge with
            children shows a count and takes a <code>title</code> naming it.
          </>
        }
      >
        <Example file="components/examples/status-badges.tsx">
          <StatusBadgesExample />
        </Example>
      </DocSection>

      <DocSection
        id="vocabulary"
        title="Declaring a vocabulary"
        description={
          <>
            <code>defineStatuses</code> maps each state to a tone and a label
            once per project. <code>statusOf(map, value)</code> turns a state
            the backend added later into <code>UNKNOWN_STATUS</code> instead of
            breaking the row.
          </>
        }
      >
        <Example file="components/examples/vocabulary.tsx">
          <VocabularyExample />
        </Example>
      </DocSection>

      <DocSection
        id="tag"
        title="Tag and Badge"
        description={
          <>
            <code>Tag</code>, neutral <code>StatusBadge</code>,{" "}
            <code>Badge variant=&quot;secondary&quot;</code>, and folded{" "}
            <code>OverflowList</code> labels share one rounded bordered pill
            style (
            <code>rounded-full bg-pill border-border text-label-fg</code> using{" "}
            <code>--pill-bg</code>, resting steadily on{" "}
            <code>--table-hover</code> in Dark/Night and recessing on Dark/Night
            active tabs so they stay readable, with no stacked-card strips
            behind folded counts); <code>ComboboxChip</code> uses the stepped{" "}
            <code>bg-label</code> fill inside inputs, while status{" "}
            <code>StatusBadge</code> tones wear{" "}
            <code>border-{"{status}"}-edge</code>.{" "}
            <code>Tag</code> supports <code>variant=&quot;dashed&quot;</code>{" "}
            for “not the normal case” (off, expired, removed) and is never a
            link or a status colour. Plain <code>Badge</code> variants are
            distinct:{" "}
            <code>secondary</code> wears the filled pill, while{" "}
            <code>outline</code> stays transparent with crisp{" "}
            <code>border-input text-foreground</code> for categories. A state
            belongs in a StatusBadge, and primary stays reserved for actions.
          </>
        }
      >
        <Example file="components/examples/tag.tsx">
          <TagExample />
        </Example>
      </DocSection>

      <DocSection
        id="sizes"
        title="Sizes"
        description={
          <>
            Two sizes: <code>compact</code> inside table rows and lists,{" "}
            <code>regular</code> beside a title or in a definition. The size
            comes automatically from container slots in{" "}
            <code>app/kit.css</code> (<code>page-header</code>,{" "}
            <code>definition</code>, <code>card-header</code>,{" "}
            <code>dialog-header</code>, etc.) or an ancestor{" "}
            <code>data-badge-size</code> override, so you rarely pass{" "}
            <code>size</code>.
          </>
        }
      >
        <StateList
          items={[
            {
              state: "No verdict",
              what: (
                <>
                  Paused, pending, skipped, not yet observed:{" "}
                  <code>neutral</code>. A check that never ran is never green.
                </>
              ),
            },
            {
              state: "Unknown value",
              what: (
                <>
                  <code>UNKNOWN_STATUS</code>: neutral, with the label “unknown”
                  and a help icon.
                </>
              ),
            },
            {
              state: "Busy",
              what: (
                <>
                  A spinning icon (<code>busy: true</code>). Spinners remain
                  legible under reduced motion alongside the status word.
                </>
              ),
            },
            {
              state: "Empty tag list",
              what: <>Say so in muted text (“No tags”), not an empty gap.</>,
            },
          ]}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Choose the tone by what the operator should do.",
              why: "Down and failed are danger. Degraded is warn, because it still serves. Maintenance is neutral, because someone did it on purpose.",
            },
            {
              rule: "Nothing firing is neutral, not green.",
              why: "A green zero next to a list of checks reads as a claim that everything was checked.",
            },
            {
              rule: "Status tones stay separate from the theme accent.",
              why: "Warnings use the semantic warn token (generated in app/themes.css from scripts/palette/spec.mjs, identical across every accent), so a warning never looks like a selected control or primary button.",
            },
            {
              rule: "Badges are not buttons.",
              why: "A passive pill keeps the arrow cursor even inside clickable rows (while clicking through to the host RowLink so rows have no dead click zones). A filter belongs in a FilterBar, a link is an EntityChip.",
            },
          ]}
        />
        <DesignRef section="§4 Badges, Tags & Semantic Status Tones" />
      </DocSection>
    </DocPage>
  )
}
