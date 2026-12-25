import type { Metadata } from "next"

import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  Rules,
} from "@/components/docs/doc"
import { ToastsExample } from "@/components/examples/toasts"
import { UndoToastExample } from "@/components/examples/undo-toast"

export const metadata: Metadata = { title: "Copy" }

const FLOW = [
  {
    where: "Menu item",
    text: "Pause item",
    note: "the verb, nothing more: no ellipsis",
  },
  {
    where: "Dialog title",
    text: "Pause catalog-sync?",
    note: "names the specific item",
  },
  { where: "Dialog button", text: "Pause item", note: "the exact same verb" },
  {
    where: "Toast",
    text: "Paused catalog-sync",
    note: "the verb in the past tense, then what it was done to",
  },
]

export default function CopyPage() {
  return (
    <DocPage
      title="Copy"
      lead="Words are the panel’s signposts. One verb per operation, the same nouns everywhere, and messages that say what happened and what to do next."
    >
      <DocSection
        id="verbs"
        title="One verb, all the way through"
        description="The verb an operator clicks is the verb the dialog asks about and the verb the toast reports. Renaming it along the way makes them wonder whether it was the same action."
      >
        <dl className="surface-divided">
          {FLOW.map((step) => (
            <div
              key={step.where}
              className="grid gap-1 bg-card px-(--surface-pad) py-3 sm:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1fr)] sm:gap-6"
            >
              <dt className="text-xs leading-5 text-muted-foreground">
                {step.where}
              </dt>
              <dd className="text-sm font-medium">{step.text}</dd>
              <dd className="text-xs leading-5 text-muted-foreground">
                {step.note}
              </dd>
            </div>
          ))}
        </dl>
      </DocSection>

      <DocSection
        id="toasts"
        title="Toasts"
        description="A toast reports a result. The title is the verb in the past tense, then the name or the count; details go in the description; there are no links in it (a toast closes on its own). A failure says what failed in the server’s words. After a delete, an Undo restores exactly what was removed."
      >
        <Example file="components/examples/toasts.tsx">
          <ToastsExample />
        </Example>
        <Example file="components/examples/undo-toast.tsx">
          <UndoToastExample />
        </Example>
      </DocSection>

      <DocSection id="pairs" title="Do and don’t">
        <Rules
          items={[
            {
              rule: "“Save item”, “Create item”",
              why: "Not “Submit” or “OK”. A button names what happens.",
            },
            {
              rule: "No ellipsis on labels",
              why: "“Delete item” both opens the confirm and, inside it, performs the action. Buttons keep their resting label with a spinner when busy (ActionButton); reserve “...” for passive placeholders (“Loading...”, “Search...”).",
            },
            {
              rule: "“Deleted catalog-sync”, “Deleted 3 items”",
              why: "Not “Success!” or “The item was deleted successfully”.",
            },
            {
              rule: "“Could not pause catalog-sync” · “catalog-sync is already paused.”",
              why: "Not “Oops, something went wrong”. Errors don’t apologise and are never vague.",
            },
            {
              rule: "Hint: “Part of a name, or a * pattern”",
              why: "Not “e.g. catalog-sync”. A placeholder with sample data reads as a value someone already typed.",
            },
            {
              rule: "One search grammar",
              why: "Every search box takes part of a name, and * / ? patterns where the server supports them. Describe it the same way on every page.",
            },
            {
              rule: "“3 items selected”, “48 items”",
              why: "Real counts with plural(): never “3 item(s)” and never a bare number without its noun. Where an s is not enough, give both forms: { one: \"policy\", other: \"policies\" }.",
            },
            {
              rule: "Nouns the panel defines keep their capital",
              why: "If a panel defines a proper domain concept, capitalize it consistently. Plain words (item, job, record) stay lower case.",
            },
            {
              rule: "“No items yet” + New item",
              why: "An empty screen invites the next action. “No data” says nothing.",
            },
            {
              rule: "Sentence case, no ALL CAPS",
              why: "Titles, buttons, menu items, and table headers.",
            },
          ]}
        />
        <DesignRef section="§8 Copy Restraint & Operator Density" />
      </DocSection>
    </DocPage>
  )
}
