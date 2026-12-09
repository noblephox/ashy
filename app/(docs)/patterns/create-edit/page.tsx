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
import { FormControlsExample } from "@/components/examples/form-controls"

export const metadata: Metadata = { title: "Create and edit" }

export default function CreateEditPattern() {
  return (
    <DocPage
      title="Create and edit"
      lead="A form gets a page of its own, never a modal: paired with a sticky right-hand summary or diff aside (never stranded flush-left with an empty void), errors under their fields, a sticky save bar that explains why Save is disabled, and a guard that asks before unsaved edits are lost."
    >
      <DocSection
        id="screen"
        title="The live reference screens"
        description={
          <>
            Open the Workspace demo’s create (<code>/demo/items/new</code>) and
            edit (<code>/demo/items/item-001/edit</code>) routes to test client
            blur validation, server 422 field errors, sticky{" "}
            <code>FormBar</code>, and the unsaved-changes leave guard.
          </>
        }
      >
        <div className="flex flex-wrap gap-3">
          <NextLink href="/demo/items/new" label="Open create form" />
          <NextLink href="/demo/items/item-001/edit" label="Open edit form" />
        </div>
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
            Put each field’s error directly underneath it and focus the first;
            pass <code>other</code> to <code>FormBar</code>’s{" "}
            <code>errors</code> prop. Keep the draft intact. Anything other than
            a 422 becomes an error toast.
          </>
        }
      >
        <Code
          code={`try {
  const created = await demoApi.createItem(input)
  guard.done(\`/demo/items/\${created.id}\`)  // the form never stays in history
} catch (error) {
  const { fields, other } = fieldErrors(error, FIELDS)
  if (Object.keys(fields).length || other.length) {
    setServer(fields)
    setOther(other)                       // <FormBar errors={other} ...>
    if (Object.keys(fields).length) focusFirst(fields)
    else focusFormBarStatus(form)
  } else {
    toast.add({
      title: "Couldn’t create item",
      description: error instanceof Error ? error.message : "Request failed",
      type: "error",
    })
  }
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
            fix: Name, Owner.”), then Discard (on edit forms: restores saved
            values in place with an Undo toast), Cancel (leaves), and the
            primary action, which stays outline until there is something to
            save. ⌘S / Ctrl+S submits it. <code>useLeaveGuard(dirty)</code> asks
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
              what: "“No changes.” Save is outline and, on an edit form, disabled.",
            },
            {
              state: "Dirty",
              what: "“2 unsaved changes.” Save turns primary; the leave guard is armed.",
            },
            {
              state: "Discarded",
              what: "Saved values restored, focus on the status line, paired with an Undo toast.",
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
              what: "422: messages under the fields, remaining messages in the bar. Other errors: a toast, draft kept.",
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
              rule: "Never strand a narrow form flush-left inside PAGE_CONTAINER.",
              why: "Pair Create/Edit forms with a sticky <MainAside> summary or diff card and a full-width FormBar; for minimal 2–4 field forms, center both the form and FormBar with mx-auto max-w-3xl.",
            },
            {
              rule: "Labels above inputs, always visible.",
              why: "A placeholder is not a label. A switch is the one control whose label sits beside it.",
            },
            {
              rule: "Validate on blur and on submit, not per keystroke.",
              why: "An error while someone is still typing is noise.",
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
              why: "Most fields are required; “(optional)” after the label marks the exceptions.",
            },
          ]}
        />
        <DesignRef section="§5 Forms, Labels & Selects · §8 Copy Restraint & Operator Density" />
      </DocSection>
    </DocPage>
  )
}
