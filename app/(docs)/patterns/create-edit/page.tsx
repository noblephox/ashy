import type { Metadata } from "next"

import { Code, Source } from "@/components/docs/code"
import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  NextLink,
  Rules,
  StateList,
} from "@/components/docs/doc"
import { FormBarExample } from "@/components/examples/form-bar"
import { FormGridExample } from "@/components/examples/form-grid"
import { FormControlsExample } from "@/components/examples/form-controls"

export const metadata: Metadata = { title: "Create and edit" }

export default function CreateEditPattern() {
  return (
    <DocPage
      title="Create and edit"
      lead="Multi-section create and edit forms get a page of their own (quick focused edits can live in a centred 3-zone Dialog): cards in two columns that fill the page, a uniform 16px field rhythm, what changed and what is wrong next to each field, a save bar that counts both, and a question before unsaved edits are lost."
    >
      <DocSection
        id="screen"
        title="The live reference screens"
        description={
          <>
            Open the Workspace demo’s create (<code>/demo/items/new</code>) and
            edit (<code>/demo/items/item-001/edit</code>) pages. Change a
            field, press its undo, empty a number and save. New, Edit and{" "}
            <code>/demo/settings</code> share one layout, <code>FormGrid</code>,
            and one state, <code>useFormState</code>: <code>FormField</code>{" "}
            renders its note line conditionally (only when a field carries a
            hint, edit notice, or validation error, or explicit{" "}
            <code>reserveNote</code>), keeping a uniform 16px (
            <code>gap-4</code>) vertical rhythm across <code>FormCard</code>,{" "}
            <code>FieldRow</code> (<code>12rem</code>, or{" "}
            <code>13.25rem</code> with <code>wide</code>), and dialog forms.
            Optional fields say so, a switch stands before its label,
            top-aligned (<code>items-start</code>, 0px jump on toggle even with
            2-line hints), <code>Slider</code> readouts reserve{" "}
            <code>w-11</code> so 100% never shifts the track, and the record’s
            own facts (status, ID) stand beside the title. Never mix{" "}
            <code>layout=&quot;stack&quot;</code> and{" "}
            <code>layout=&quot;switch&quot;</code> inside one{" "}
            <code>FieldRow</code>.
          </>
        }
      >
        <div className="flex flex-wrap gap-3">
          <NextLink href="/demo/items/new" label="Open create form" />
          <NextLink href="/demo/items/item-001/edit" label="Open edit form" />
        </div>
        <Example file="components/examples/form-grid.tsx">
          <FormGridExample />
        </Example>
        <Example file="components/examples/form-controls.tsx">
          <FormControlsExample />
        </Example>
      </DocSection>

      <DocSection
        id="save"
        title="What a save sends"
        description={
          <>
            <code>form.edits</code> holds the changed fields by name, the ones
            the bar counts. Send those, never the whole{" "}
            <code>form.draft</code>: it would also put back what someone else
            changed since the form was opened. Your backend keeps every field
            it was not sent (<code>PATCH</code>) and answers with the record as
            it is now. When two people change the same field, the later save
            wins; if that must not happen, send the version the form opened
            with and answer 409 when it is an old one:{" "}
            <code>form.fail</code> shows the answer’s <code>detail</code> in the
            bar and keeps the draft.
          </>
        }
      >
        <Code
          code={`// Typed as Edits<Item>, form.draft does not compile here.
updateItem: (id: string, edits: Edits<Item>) =>
  request<Item>(\`/items/\${segment(id)}\`, {
    method: "PATCH",
    body: JSON.stringify(edits),
  }),

await api.updateItem(item.id, form.edits)
await api.createItem(form.draft)     // a new record: every field

// A dialog that keeps its own draft
await api.updateRule(rule.id, editsOf(draft, saved))`}
        />
      </DocSection>

      <DocSection
        id="errors"
        title="Field errors from the server"
        description={
          <>
            Structured 422 responses (arrays of <code>{"{ loc, msg }"}</code>)
            are split by <code>fieldErrors(error, FIELDS)</code> into{" "}
            <code>fields</code> (one message per field you name; a nested{" "}
            <code>tags.0</code> lands on <code>tags</code>) and{" "}
            <code>other</code> (form-level errors that no single input owns).
            <code>form.fail(error)</code> does it all: each message goes under
            its field, the rest into the bar, the cursor into the first wrong
            field, and the draft stays. Run <code>form.check()</code> first: it
            marks every wrong field in one go, so nobody learns of their
            mistakes one save at a time.
          </>
        }
      >
        <Code
          code={`if (!form.check()) return          // every wrong field, at once
try {
  const created = await demoApi.createItem(form.draft)
  guard.done(\`/demo/items/\${created.id}\`)  // the form never stays in history
} catch (error) {
  form.fail(error)                     // a 422 lands on its fields
}`}
        />
        <Source file="app/demo/(ashy)/items/new/page.tsx" />
      </DocSection>

      <DocSection
        id="form-bar"
        title="FormBar and the leave guard"
        description={
          <>
            <code>FormBar</code> portals into <code>#shell-foot</code> so submit
            buttons stay pinned at the bottom of the viewport at every width
            (keeping its content aligned with <code>PAGE_CONTAINER</code>).
            Status goes on the left (“2 fields to fix: Name, Owner”, each name a
            way to its field), then Cancel (leaves; Discard on a settings page)
            and the primary action. ⌘S / Ctrl+S submits it.{" "}
            <code>useLeaveGuard(dirty)</code> asks before a link, Back, or
            reload discards unsaved changes; Cancel is{" "}
            <code>guard.leave(to)</code>, and <code>guard.done(to)</code>{" "}
            navigates cleanly after a successful save. Both go back when{" "}
            <code>to</code> is the page before, so Back never opens the form
            again.
          </>
        }
      >
        <Example file="components/examples/form-bar.tsx">
          <FormBarExample />
        </Example>
        <StateList
          items={[
            {
              state: "Pristine",
              what: "“No changes yet”. Save is disabled.",
            },
            {
              state: "Dirty",
              what: "“2 changes”; each edited field says what it was, with an undo. The leave guard is armed.",
            },
            {
              state: "Discarded",
              what: "Saved values are back in place.",
            },
            {
              state: "Invalid",
              what: "The status names the fields to fix; submit focuses the first invalid field.",
            },
            {
              state: "Saving",
              what: "Spinner in Save (keeps its resting label, no ellipsis). Leaving still prompts via LeaveGuardDialog while the request is in flight.",
            },
            {
              state: "Refused",
              what: "422: messages under the fields, the rest in the bar. Draft kept.",
            },
            {
              state: "Saved",
              what: "A toast in the past tense (“Created catalog-sync”), then navigate to the record’s detail page.",
            },
          ]}
        />
        <Rules
          items={[
            {
              rule: "Cards in a FormGrid, no side card.",
              why: "You say which cards go left and which go right, so nothing reshuffles and Tab goes down one column, then the other. A summary beside the form only repeats what was just typed.",
            },
            {
              rule: "Labels above inputs, always visible.",
              why: "A placeholder is not a label. Only a switch and a checkbox stand beside their label, right before it.",
            },
            {
              rule: "Validate on submit, not per keystroke.",
              why: "An error while someone is still typing is noise. One press marks every wrong field.",
            },
            {
              rule: "Hints explain what the field is for, never sample data.",
              why: "Describe the format or constraint clearly instead of placing fake values that look already filled in.",
            },
            {
              rule: "Name the button by the action.",
              why: "“Create item”, “Save item”. The toast repeats the verb in the past tense.",
            },
            {
              rule: "Uniform 16px (gap-4) field rhythm, no empty note spacers.",
              why: "FormField mounts its note track only when a hint, change, or error is present (opt-in reserveNote for rare zero-shift fields), preventing oversized gaps and bottom card voids.",
            },
            {
              rule: "Never mix stacked fields and switches in one FieldRow.",
              why: "Keep every FieldRow same-orientation so controls share one vertical axis; switches always top-align (items-start) with 0px jump on toggle, and SliderValue readouts reserve width (w-11 / 44px for 2-digit values).",
            },
            {
              rule: "Mark optional fields, not required ones.",
              why: "Most fields are required; “optional” beside the label marks the exceptions.",
            },
          ]}
        />
        <DesignRef section="§5 Forms, Labels & Selects · §8 Copy Restraint & Operator Density" />
      </DocSection>
    </DocPage>
  )
}
