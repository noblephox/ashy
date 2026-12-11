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
      lead="Panel-wide values, grouped by concern and saved together: the same two columns as any form, a changed field says what it was, and Save shows old → new before anything is written."
    >
      <DocSection
        id="screen"
        title="The live reference screen"
        description={
          <>
            Open <code>/demo/settings</code> in the Workspace demo to change
            values across the cards, undo one from under its field or all of
            them with Discard, and review the rest in the question Save asks.
          </>
        }
      >
        <NextLink
          href="/demo/settings"
          label="Open Settings in the Workspace demo"
        />
        <Source file="app/demo/(ashy)/settings/page.tsx" />
      </DocSection>

      <DocSection
        id="rows"
        title="The same layout as any form"
        description={
          <>
            A <code>FormGrid</code> of cards, one per concern, with the fields
            of a create or edit page (<code>FormField</code>,{" "}
            <code>FieldRow</code>). One line under a field says what is wrong
            with it, else what it was before the edit, else its hint.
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
              rule: "A hint says what the value does.",
              why: "State the operational tradeoff (“Shorter intervals surface failures faster at higher API volume”), not the label again.",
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
