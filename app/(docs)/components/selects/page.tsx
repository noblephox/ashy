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
import { DateFieldExample } from "@/components/examples/date-field"
import { MultiSelectExample } from "@/components/examples/multi-select"
import { SearchSelectExample } from "@/components/examples/search-select"
import { SelectFieldExample } from "@/components/examples/select-field"

export const metadata: Metadata = { title: "Selects and pickers" }

export default function SelectsPage() {
  return (
    <DocPage
      title="Selects and pickers"
      lead="One dropdown family on Base UI: the same trigger height, popup surface, item rows and keyboard everywhere. No native select, datalist or OS date picker anywhere; the lint refuses them."
    >
      <DocSection id="when" title="Which one">
        <UseWhen
          use={[
            <>
              One value from a short or medium list: <code>SelectField</code>{" "}
              (grows a built-in search box automatically at{" "}
              <code>searchAt</code> = 6 options).
            </>,
            <>
              One value from a long list with descriptions or custom filtering:{" "}
              <code>SearchSelect</code> (an inline combobox over the list).
            </>,
            <>
              A filter in a FilterBar, one or several values, with facet counts:{" "}
              <code>MultiSelect</code>.
            </>,
            <>
              A UTC day, or a day and a time: <code>DateField</code> /{" "}
              <code>DateTimeField</code>.
            </>,
          ]}
          avoid={[
            {
              when: "Two to four options that should all be visible.",
              instead: "RadioGroup",
              href: "/components/inputs#radio-group",
            },
            {
              when: "Switching a mode or a density.",
              instead: "Segmented",
              href: "/components/navigation#tabs",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="select-field"
        title="SelectField"
        description={
          <>
            <code>value: null</code> shows the placeholder. Options take a muted{" "}
            <code>hint</code> at the end, <code>disabled</code> and a{" "}
            <code>separator</code> above. <code>size=&quot;sm&quot;</code> (h-7)
            in dense rows and popovers, <code>mono</code> for versions and keys.
            Past <code>searchAt</code> (6 by default) it grows a search box, and
            the popup fits its content (at least trigger width, capped at 30rem).
          </>
        }
      >
        <Example file="components/examples/select-field.tsx">
          <SelectFieldExample />
        </Example>
      </DocSection>

      <DocSection
        id="search-select"
        title="SearchSelect"
        description="Inline searchable combobox trigger backed by Base UI Combobox, with filtered options in a bounded scroller. Options can carry a muted detail line."
      >
        <Example file="components/examples/search-select.tsx">
          <SearchSelectExample />
        </Example>
      </DocSection>

      <DocSection
        id="multi-select"
        title="MultiSelect"
        description={
          <>
            A filter facet: an empty value means “any”, <code>multiple</code>{" "}
            picks several (compact “EU West +1” summary inside{" "}
            <code>FilterField</code>; as a form field its picks are text,
            “finance, ops”), and each option shows its count. A count of 0 disables
            the option, so a dead filter can’t be picked. Past{" "}
            <code>searchAt</code> options it grows a search box.
          </>
        }
      >
        <Example file="components/examples/multi-select.tsx">
          <MultiSelectExample />
        </Example>
      </DocSection>

      <DocSection
        id="date-field"
        title="DateField, DateTimeField, and DateRangeField"
        description={
          <>
            Content-sized outline triggers showing “18 Nov 2026” or “10–18 Nov
            2026” that open the shared single-month Calendar in a popover.
            Values are UTC strings (<code>YYYY-MM-DD</code>,{" "}
            <code>YYYY-MM-DDTHH:MM</code>, or <code>{"{ from, to }"}</code>);
            standalone triggers include an accessible inline clear button by
            default (pass <code>clearable={"{false}"}</code> for required
            fields), and pass <code>today</code> from the server’s clock, not
            the browser’s. A time needs only its digits: “930” becomes “09:30”
            on leaving the box. All three share a single-month calendar popover with
            a left preset rail that stacks underneath on mobile.
          </>
        }
      >
        <Example file="components/examples/date-field.tsx">
          <DateFieldExample />
        </Example>
      </DocSection>

      <DocSection id="states" title="States">
        <StateList
          items={[
            {
              state: "Nothing picked",
              what: (
                <>
                  The placeholder in muted text: “Pick a category”, “Any owner”.
                </>
              ),
            },
            {
              state: "Invalid",
              what: (
                <>
                  Pass <code>invalid</code> (<code>SelectField</code>,{" "}
                  <code>DateField</code>, and <code>DateRangeField</code> also
                  accept <code>aria-invalid</code>); the trigger wears{" "}
                  <code>border-danger-line</code> at rest and a full 2px red
                  ring (<code>--danger</code>) in focus, while the FieldError
                  under it names the fix.
                </>
              ),
            },
            {
              state: "Disabled",
              what: (
                <>
                  The whole trigger is muted. Disabled options stay listed so
                  the reader sees what exists.
                </>
              ),
            },
            {
              state: "No matches",
              what: (
                <>
                  SearchSelect and a long MultiSelect say so inside the popup
                  instead of showing an empty list.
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
              "Enter / Space / ↓",
              "Opens the popup. In a SearchSelect, Space types.",
            ],
            ["↑ / ↓", "Moves between options."],
            [
              "A letter",
              "Jumps to an option in a plain SelectField. In a list with a search box it searches: the first match is lit, and Enter picks it.",
            ],
            [
              "Enter",
              "Picks the option (in a multiple MultiSelect, toggles it).",
            ],
            ["Esc", "Closes the popup and returns focus to the trigger."],
          ]}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Name a popup trigger with labelledBy (aria-labelledby).",
              why: "Point labelledBy at the FieldLabel’s id. With htmlFor a click on the label would open the popup.",
            },
            {
              rule: "A pick from many is a search, never a long list.",
              why: "SelectField and MultiSelect add a search box past searchAt (6 by default); use SearchSelect when options need inline combobox filtering or detail lines.",
            },
            {
              rule: "Dates are UTC days, printed unambiguously.",
              why: "“05 Dec 2026”, never the 05/12 an OS date input shows.",
            },
          ]}
        />
        <DesignRef section="§5 Forms, Labels & Selects" />
      </DocSection>
    </DocPage>
  )
}
