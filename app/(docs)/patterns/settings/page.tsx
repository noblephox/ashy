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
import { SettingsCardExample } from "@/components/examples/settings-card"

export const metadata: Metadata = { title: "Settings" }

export default function SettingsPattern() {
  return (
    <DocPage
      title="Settings"
      lead="Panel-wide values, grouped by concern and saved together: each card explains what its values do, an aside previews what a save will change, and a review dialog shows old → new before anything is written."
    >
      <DocSection
        id="screen"
        title="The live reference screen"
        description={
          <>
            Open <code>/demo/settings</code> in the Workspace demo to change
            values across grouped cards, inspect the sticky change summary aside
            with old → new diffs, discard with Undo, reset individual rows to
            defaults, and confirm changes in the review dialog.
          </>
        }
      >
        <NextLink
          href="/demo/settings"
          label="Open Settings in the Workspace demo"
        />
        <Source file="app/demo/(panel)/settings/page.tsx" />
      </DocSection>

      <DocSection
        id="rows"
        title="Rows, not forms"
        description={
          <>
            Each group is one <code>surface</code> of rows: the label and what
            the value controls on the left, the input (with units in an{" "}
            <code>InputGroup</code> addon) and one reserved note line (range and
            default) on the right, plus a “Reset to default” button while a
            value differs from its default. Every row’s control aligns on the
            same axis and stacks cleanly on narrow containers. A changed row
            marks itself “changed”; an invalid row places the reason on its note
            line while keeping range and unit visible.
          </>
        }
      >
        <Rules
          items={[
            {
              rule: "One save for the page, reviewed.",
              why: "Settings interact (retention vs history, timeouts vs retries). Showing old → new before writing catches mistakes that per-field auto-saves commit immediately.",
            },
            {
              rule: "Group by what the operator is deciding.",
              why: "Separate polling intervals, retention windows, and alert thresholds into clear cards with descriptive headings.",
            },
            {
              rule: "Every row explains its effect.",
              why: "State the operational tradeoff (“Shorter intervals surface failures faster at higher API volume”), not a restatement of the label.",
            },
            {
              rule: "Units beside the control, never inside the label.",
              why: "The label reads naturally as a phrase; the unit stays attached to the number.",
            },
            {
              rule: "The save bar is where every editor’s is.",
              why: "Pin FormBar at the bottom at every viewport width so Save and validation feedback always live in one predictable place.",
            },
            {
              rule: "The leave guard covers settings too.",
              why: "Navigating away with unsaved settings prompts first, just like create and edit forms.",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="card"
        title="A single card with its own save"
        description="For a page with one or two independent concerns (such as an access token or a single retention setting), a standalone card with its own Save and Discard controls is enough. Save enables only when the card is dirty."
      >
        <Example file="components/examples/settings-card.tsx">
          <SettingsCardExample />
        </Example>
        <DesignRef section="§5 Forms, Labels & Selects · §2 Layout, Surfaces & Spacing" />
      </DocSection>
    </DocPage>
  )
}
