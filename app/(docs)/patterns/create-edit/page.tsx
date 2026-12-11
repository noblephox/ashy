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
      lead="A form gets a page of its own, never a modal: cards in two columns that fill the page, what changed and what is wrong next to each field, a save bar that counts both, and a question before unsaved edits are lost."
    >
      <DocSection
        id="screen"
        title="The live reference screens"
        description={
          <>
            Open the Workspace demo’s create (<code>/demo/items/new</code>) and
            edit (<code>/demo/items/item-001/edit</code>) pages. Change a
            field, press its undo, empty a number and save. New, Edit and{" "}
            <code>/demo/settings</code> share one layout, <code>FormGrid</code>
            , and one state, <code>useFormState</code>: a field says what it was
            in its hint’s place, optional fields say so, and the record’s own
            facts (status, ID) stand beside the title.
          </>
        }
      >
        <div className="flex flex-wrap gap-3">
          <NextLink href="/demo/items/new" label="Open create form" />
          <NextLink href="/demo/items/item-001/edit" label="Open edit form" />
        </div>
        <Example
          file="components/examples/form-grid.tsx"
          className="pb-0 sm:pb-0"
        >
          <FormGridExample />
        </Example>
        <Example file="components/examples/form-controls.tsx">
          <FormControlsExample />
        </Example>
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
            <code>FormBar</code> sits as the page column’s last child, sticky at
            the bottom at every width. Status goes on the left (“2 fields to
            fix: Name, Owner”, each name a way to its field), then Cancel
            (leaves; Discard on a settings page) and the primary action. ⌘S / Ctrl+S submits it. <code>useLeaveGuard(dirty)</code> asks
            before a link, Back, or reload discards unsaved changes, and{" "}
            <code>guard.done(to)</code> navigates cleanly after a successful
            save.
          </>
        }
      >
        <Example
          file="components/examples/form-bar.tsx"
          className="pb-0 sm:pb-0"
        >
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
              what: "Spinner in Save, “Saving...”. Leaving still prompts while the request is in flight.",
            },
            {
              state: "Refused",
              what: "422: messages under the fields, the rest in the bar. Draft kept.",
            },
            {
              state: "Saved",
              what: "A toast in the past tense (“Item created”), then navigate to the record’s detail page.",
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
              why: "A placeholder is not a label. A switch is the one control whose label sits beside it.",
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
