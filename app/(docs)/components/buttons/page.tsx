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
import { ButtonsExample } from "@/components/examples/buttons"
import { ToggleGroupExample } from "@/components/examples/toggle-group"

export const metadata: Metadata = { title: "Buttons" }

export default function ButtonsPage() {
  return (
    <DocPage
      title="Buttons"
      lead={
        <p>
          <code className="font-mono text-sm">Button</code> from{" "}
          <code className="font-mono text-sm">components/ui</code> for actions,{" "}
          <code className="font-mono text-sm">LinkButton</code> for navigation
          that reads as an action,{" "}
          <code className="font-mono text-sm">CopyButton</code> for putting an
          identifier on the clipboard. Text is never clickable on its own.
        </p>
      }
    >
      <DocSection id="when" title="When to use">
        <UseWhen
          use={[
            <>
              The one main action of a view: <code>default</code> (the active
              theme’s primary accent).
            </>,
            <>
              Secondary actions: <code>outline</code>; toolbars and rows:{" "}
              <code>ghost</code>.
            </>,
            <>
              Destructive actions: <code>destructive</code> for confirmation
              dialogs and detail-header delete triggers,{" "}
              <code>outline-danger</code> for secondary destructive actions
              beside neutral buttons, and <code>ghost-danger</code> inside dense
              toolbars and bulk bars.
            </>,
            <>
              Going to another page from a header or a card:{" "}
              <code>LinkButton</code>.
            </>,
            <>
              An identifier, address or token someone will paste:{" "}
              <code>CopyButton</code> beside it.
            </>,
          ]}
          avoid={[
            {
              when: "A whole row or card that opens a record.",
              instead: "RowLink",
              href: "/components/tables#list-table",
            },
            {
              when: "Choosing a parameter such as the time range.",
              instead: "Segmented",
              href: "/components/navigation#tabs",
            },
            {
              when: "Several actions on one record in a row.",
              instead: "RowMenu",
              href: "/components/overlays#row-menu",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="variants"
        title="Variants and sizes"
        description={
          <>
            Icons go before the label with{" "}
            <code>data-icon=&quot;inline-start&quot;</code> (after it with{" "}
            <code>inline-end</code>). One size everywhere, 32px: leave{" "}
            <code>size</code> out, or say <code>icon</code> for an icon-only
            button, which always carries an <code>aria-label</code>. The kit
            draws smaller ones inside tables, fields and code blocks;{" "}
            <code>icon-xs</code> is for an icon beside a value in its line.
            There is no <code>link</code> variant.
          </>
        }
      >
        <Example file="components/examples/buttons.tsx">
          <ButtonsExample />
        </Example>
      </DocSection>

      <DocSection
        id="toggle-group"
        title="Toggle and ToggleGroup"
        description="Stateful toolbar controls for layout view switchers, density toggles, or pinned states."
      >
        <Example file="components/examples/toggle-group.tsx">
          <ToggleGroupExample />
        </Example>
      </DocSection>

      <DocSection id="states" title="States">
        <StateList
          items={[
            {
              state: "Busy",
              what: (
                <>
                  Use <code>ActionButton</code>: a <code>Spinner</code> replaces
                  the icon while the button keeps its resting label (no
                  ellipsis), sets <code>aria-busy</code>, and stays focusable
                  until the request returns.
                </>
              ),
            },
            {
              state: "Disabled",
              what: (
                <>
                  Say why next to it (a FormBar status, a hint). The default
                  variant turns muted when disabled, so it never reads as
                  available.
                </>
              ),
            },
            {
              state: "Primary only when useful",
              what: (
                <>
                  Keep Save on <code>variant=&quot;default&quot;</code> and pass{" "}
                  <code>disabled={"{!form.dirty}"}</code>: a disabled default
                  button automatically renders muted like an outline control,
                  then lights up primary as soon as the draft is dirty.
                </>
              ),
            },
            {
              state: "Copied",
              what: (
                <>
                  CopyButton’s icon becomes a check for 1.6 s; a refused
                  clipboard shows an error toast.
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
              "Reaches every button and link button, with the focus ring.",
            ],
            [
              "Enter / Space",
              "Activates a button. A LinkButton is a real link: Enter follows it.",
            ],
            [
              "⌘+Enter / Ctrl+Enter",
              "On a LinkButton, opens it in a new tab like any link.",
            ],
          ]}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "One default button per view.",
              why: "Primary is the single accent per view. Two primary buttons means neither is the main action.",
            },
            {
              rule: "Name the button by its verb and object.",
              why: "“Create item”, “Save settings”, never “Submit” or “OK”. The toast repeats the verb: “Created catalog-sync”.",
            },
            {
              rule: "No ellipsis on a label.",
              why: "“Delete item” opens a confirm, and “Delete item” inside it does the deed: the same words, no ellipsis.",
            },
            {
              rule: "Destructive only with a confirm — and never inside a red status frame.",
              why: "Destructive buttons always confirm via ConfirmDialog (or sit after a separator in a menu). Never place a destructive button inside a danger-bg Alert or ErrorState: the frame already carries the danger tone, so inner actions use outline or ghost.",
            },
          ]}
        />
        <DesignRef section="§3 Buttons & Navigation Links · §8 Copy Restraint & Operator Density" />
      </DocSection>
    </DocPage>
  )
}
