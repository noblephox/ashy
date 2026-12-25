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
import { CodeEditorExample } from "@/components/examples/code-editor"
import { FormControlsExample } from "@/components/examples/form-controls"
import { NumberFieldExample } from "@/components/examples/number-field"
import { RadioGroupExample } from "@/components/examples/radio-group"
import { SearchInputExample } from "@/components/examples/search-input"

export const metadata: Metadata = { title: "Inputs" }

export default function InputsPage() {
  return (
    <DocPage
      title="Inputs"
      lead={
        <p>
          Every control sits in a shadcn{" "}
          <code className="font-mono text-sm">Field</code> with a visible{" "}
          <code className="font-mono text-sm">FieldLabel</code> above it. The
          kit adds <code className="font-mono text-sm">SearchInput</code>,{" "}
          <code className="font-mono text-sm">NumberField</code>,{" "}
          <code className="font-mono text-sm">SecretField</code> and{" "}
          <code className="font-mono text-sm">CodeEditor</code>.
        </p>
      }
    >
      <DocSection id="when" title="When to use">
        <UseWhen
          use={[
            <>
              Free text, numbers, addresses: <code>Input</code> (units in an{" "}
              <code>InputGroup</code> addon).
            </>,
            <>
              On/off that applies on save: <code>Switch</code>; one of a few
              visible options: <code>RadioGroup</code> or <code>Segmented</code>.
            </>,
            <>
              Filtering a list by text: <code>SearchInput</code>.
            </>,
            <>
              A secret shown back to the reader: <code>SecretField</code>.
            </>,
            <>
              Python or JSON someone edits: <code>CodeEditor</code>.
            </>,
          ]}
          avoid={[
            {
              when: "Picking one value from a list.",
              instead: "SelectField",
              href: "/components/selects#select-field",
            },
            {
              when: "A date or a time.",
              instead: "DateField",
              href: "/components/selects#date-field",
            },
            {
              when: "Raw output nobody edits.",
              instead: "ErrorBlock",
              href: "/components/data-display#error-output",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="form-controls"
        title="Field and the basic controls"
        description={
          <>
            Label above, hint under (<code>FieldDescription</code>), the error
            replaces the hint (<code>FieldError</code>) and the field gets{" "}
            <code>data-invalid</code> plus <code>aria-invalid</code> on the
            control. Identifiers and JSON are mono with spellcheck off. A switch
            stands before its label, as a checkbox and a radio button do; every
            other control stands under its label.
          </>
        }
      >
        <Example file="components/examples/form-controls.tsx">
          <FormControlsExample />
        </Example>
      </DocSection>

      <DocSection
        id="search-input"
        title="SearchInput"
        description={
          <>
            Debounced (250 ms), owns its text so fast typing never loses a key,
            and takes a new <code>value</code> when the URL changes under it
            (Clear filters, Back). One per page claims <code>/</code>.
          </>
        }
      >
        <Example file="components/examples/search-input.tsx">
          <SearchInputExample />
        </Example>
      </DocSection>

      <DocSection
        id="secret-field"
        title="SecretField"
        description="Masked by default, with reveal and copy buttons. Regenerating goes through a ConfirmDialog that says what breaks."
      >
        <Example file="components/examples/access-token.tsx">
          <AccessTokenExample />
        </Example>
      </DocSection>

      <DocSection
        id="number-field"
        title="NumberField"
        description={
          <>
            Built on Base UI <code>NumberField</code> with theme-matched
            decrement/increment buttons, min/max clamping, optional inline{" "}
            <code>unit</code>, and Shift/Alt stepping — replacing native{" "}
            <code>input type=&quot;number&quot;</code> steppers.
          </>
        }
      >
        <Example file="components/examples/number-field.tsx">
          <NumberFieldExample />
        </Example>
      </DocSection>

      <DocSection
        id="radio-group"
        title="RadioGroup"
        description="Use when 2–5 mutually exclusive choices benefit from visible labels and hints instead of hiding inside a SelectField."
      >
        <Example file="components/examples/radio-group.tsx">
          <RadioGroupExample />
        </Example>
      </DocSection>

      <DocSection
        id="code-editor"
        title="CodeEditor"
        description={
          <>
            CodeMirror 6, coloured from the tokens, <code>python</code> or{" "}
            <code>json</code>. It loads in its own chunk only on screens that
            render one; the frame holds its final height while it loads.{" "}
            <code>readOnly</code> for built-ins and published versions.
          </>
        }
      >
        <Example file="components/examples/code-editor.tsx">
          <CodeEditorExample />
        </Example>
      </DocSection>

      <DocSection id="states" title="States">
        <StateList
          items={[
            {
              state: "Invalid",
              what: (
                <>
                  Red border (<code>border-danger-line</code>) at rest and a
                  full 2px red ring (<code>--danger</code>) in focus, the
                  message under the field in the hint’s place, and focus moved
                  to the first invalid field on submit.
                </>
              ),
            },
            {
              state: "Disabled",
              what: (
                <>
                  Only when the reason is on screen (a hint, the FormBar
                  status). Prefer read-only text for values that can never
                  change.
                </>
              ),
            },
            {
              state: "Loading",
              what: (
                <>
                  CodeEditor shows skeleton lines in its frame; nothing below it
                  moves when the editor arrives.
                </>
              ),
            },
            {
              state: "Empty",
              what: (
                <>
                  Placeholders describe the shape (“Part of a name”), never a
                  sample value, and never replace the label.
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
              "/",
              <>
                Focuses the page’s SearchInput, except while typing or inside a
                menu or dialog.
              </>,
            ],
            ["Esc", "Clears a SearchInput that has text."],
            [
              "Enter",
              "Applies a SearchInput’s text at once, without waiting for the debounce.",
            ],
            [
              "Tab",
              "Leaves CodeEditor and moves focus to the next field.",
            ],
            [
              "⌘+] / Ctrl+]",
              <>
                In CodeEditor indents; <code>⌘+[</code> / <code>Ctrl+[</code>{" "}
                outdents.
              </>,
            ],
            [
              "⌘+S / Ctrl+S",
              <>
                In CodeEditor calls <code>onSave</code>.
              </>,
            ],
          ]}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Label every field, above the input.",
              why: "Placeholders are examples of shape, not labels. They vanish as soon as someone types.",
            },
            {
              rule: "Hints never show sample data.",
              why: "“Part of a name, or a * pattern” says how to search. A sample value gets copied as if it were real.",
            },
            {
              rule: "No native date, time or colour inputs.",
              why: "Their pickers are the OS’s and differ per browser; the lint rule refuses them.",
            },
            {
              rule: "Validate on the client, trust the server.",
              why: "Client checks are for speed. The server’s 422 lands under its field through fieldErrors().",
            },
          ]}
        />
        <DesignRef section="§5 Forms, Labels & Selects · §8 Copy Restraint & Operator Density" />
      </DocSection>
    </DocPage>
  )
}
