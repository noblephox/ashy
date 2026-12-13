import type { Metadata } from "next"

import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  Keys,
  NextLink,
  Rules,
  StateList,
  UseWhen,
} from "@/components/docs/doc"
import { BulkActionsExample } from "@/components/examples/bulk-actions"
import { ColumnVisibilityExample } from "@/components/examples/column-visibility"
import { DataTableExample } from "@/components/examples/data-table"
import { FilterBarExample } from "@/components/examples/filter-bar"
import { ListTableExample } from "@/components/examples/list-table"
import { NameLineExample } from "@/components/examples/name-line"
import { QueryFiltersExample } from "@/components/examples/query-filters"

export const metadata: Metadata = { title: "Tables" }

export default function TablesPage() {
  return (
    <DocPage
      title="Tables"
      lead="The most-built screen in any panel: a bordered table of records with a filter row, whole-row links to the detail page, and a menu per row. Two tables share one look; pick by where the paging happens."
    >
      <DocSection
        id="which"
        title="Which table"
        description="Decide by who pages and how many rows there are."
      >
        <UseWhen
          use={[
            <>
              <code>DataTable</code>: a client list up to a few thousand rows,
              sorted, filtered, and paged in the browser (TanStack Table).
            </>,
            <>
              <code>ListTable</code>: the server sorts and pages with cursors
              (items, events, audit logs, any list that grows).
            </>,
          ]}
          avoid={[
            {
              when: "A handful of properties of one record.",
              instead: "DefinitionList",
              href: "/components/data-display#definition",
            },
            {
              when: "Past what the browser can hold.",
              instead: "ListTable with a Pager",
              href: "#list-table",
            },
            {
              when: "A short list on a card.",
              instead: "CappedList",
              href: "/components/lists#capped-list",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="data-table"
        title="DataTable"
        description={
          <>
            Columns are TanStack <code>Columns&lt;T&gt;</code>;{" "}
            <code>meta</code> sets <code>align</code>, responsive{" "}
            <code>className</code>, <code>label</code>, and{" "}
            <code>hideable</code>. <code>rowHref</code> and{" "}
            <code>rowLabel</code> make each row a link. Null values sort last (
            <code>sortUndefined</code>).
          </>
        }
      >
        <Example
          file="components/examples/data-table.tsx"
          bleed
          className="p-3 sm:p-4"
        >
          <DataTableExample />
        </Example>
        <NextLink href="/demo/items" label="Open the full items list in Workspace demo" />
      </DocSection>

      <DocSection
        id="list-table"
        title="ListTable and Pager"
        description={
          <>
            Renders the page it is given. <code>sort</code> is the API’s form (
            <code>-started</code>); header buttons cycle it through{" "}
            <code>onSortChange</code>, <code>sortFirst</code> picks the first
            direction. Columns support responsive <code>priority</code> (1–4),{" "}
            <code>wrap</code> (<code>clamp-2</code> / <code>truncate</code>),
            and <code>width</code> helpers for non-scrollable desktop budgets.
            Pass <code>rowHref</code> for links or <code>onRowOpen</code> for
            drawer/dialog rows, and <code>mobileRow</code> for phones.
          </>
        }
      >
        <Example
          file="components/examples/list-table.tsx"
          bleed
          className="p-3 sm:p-4"
        >
          <ListTableExample />
        </Example>
      </DocSection>

      <DocSection
        id="filter-bar"
        title="FilterBar"
        description={
          <>
            No labels above and no summary below. Every filter is always on
            screen: the search, then the pills, wrapping onto a second row when
            one is not enough. A pill shows its label while unset (“State”)
            and its value, in the same pill, with its own × once set (“Failed
            +1 ×”): the pill is the applied-filter chip, and its icon still
            says which filter it is. A yes/no filter is a checkbox pill. Pills
            start at a compact minimum width and grow to fit their applied
            value without truncating. On a phone the bar is the search and a
            “Filters” button that opens them all in a sheet. Reset (an
            icon and the word, framed like a pill) sits at the right end of
            the first row, shown once any filter is set; it clears search and
            filters while keeping the column sort. Pass the bar to a table’s <code>filters</code>.
          </>
        }
      >
        <Example file="components/examples/filter-bar.tsx">
          <FilterBarExample slashShortcut={false} />
        </Example>
      </DocSection>

      <DocSection
        id="query-filters"
        title="QueryFilters"
        description={
          <>
            For a list that needs precise questions (is not, none of,
            numbers and ranges, dates, is empty); everything else uses a{" "}
            <code>FilterBar</code>. A <code>FilterBar</code> of joined chips (
            <code>Field | Operator | Value | ⋮</code>) in the pills&apos;
            frame, with the bar&apos;s Reset and phone sheet: one quiet{" "}
            <code>Filters</code> pill at rest, then the operator and the value
            open in turn. Rules on different fields narrow together; one
            rule&apos;s picks widen. <code>filterRows</code> in{" "}
            <code>lib/filter-engine.ts</code> filters and counts (in the
            browser, or on the server as on the demo&apos;s Executions), and{" "}
            <code>serializeFilterRules</code> keeps the rules in one URL param.
          </>
        }
      >
        <Example file="components/examples/query-filters.tsx">
          <QueryFiltersExample />
        </Example>
      </DocSection>

      <DocSection
        id="columns"
        title="Column visibility"
        description={
          <>
            <code>columnsKey</code> enables header right-click{" "}
            <code>ColumnsContextMenu</code> and remembers hidden ids per table
            in both <code>localStorage</code> and the{" "}
            <code>ashy_cols_&lt;slug&gt;</code> SSR cookie so reloads never
            flash hidden columns. Hidden columns
            surface a single-click reset pill on the left of{" "}
            <code>TableFooter</code> (hidden where <code>mobileRow</code> takes
            over). The primary column stays <code>hideable: false</code>.
          </>
        }
      >
        <Example
          file="components/examples/column-visibility.tsx"
          bleed
          className="p-3 sm:p-4"
        >
          <ColumnVisibilityExample />
        </Example>
      </DocSection>

      <DocSection
        id="selection"
        title="Selection and bulk actions"
        description={
          <>
            <code>useRowSelection</code> plus <code>selection</code> and{" "}
            <code>bulkActions</code>: rows show no checkboxes until the
            operator right-clicks any row to enter Select Mode. Select Mode
            reveals a checkbox on each row, switches row click to toggle
            selection, tightens wrapped cells to one line, and opens the
            floating <code>BulkBar</code> over the foot of the page, so nothing
            above the table moves. Its chip (“3 items selected”) opens Select
            this page, Select all and Clear selection; the actions follow, and
            a selection outlives an action. “Done” or Esc leaves. Pass <code>selectionMode=&quot;always&quot;</code> when
            checkboxes should stay visible. Delete confirms with the names,
            asks to type the phrase past 10 rows, and ends with an Undo toast.
            Actions are <code>BulkButton</code>s; when the bar goes away, focus
            moves to the table.
          </>
        }
      >
        <Example
          file="components/examples/bulk-actions.tsx"
          bleed
          className="p-3 sm:p-4"
        >
          <BulkActionsExample />
        </Example>
      </DocSection>

      <DocSection
        id="name-line"
        title="Name cells"
        description={
          <>
            A name with an id or a tag beside it is a <code>NameLine</code>,
            never hand-written spans. When the column is narrow the id drops out
            whole first, and only then does the name truncate.
          </>
        }
      >
        <Example file="components/examples/name-line.tsx">
          <NameLineExample />
        </Example>
      </DocSection>

      <DocSection id="states" title="States">
        <StateList
          items={[
            {
              state: "First load",
              what: (
                <>
                  <code>loading</code> with no rows draws skeleton rows of the
                  loaded row’s height.
                </>
              ),
            },
            {
              state: "Refreshing",
              what: (
                <>
                  With rows, the table stays and is marked{" "}
                  <code>aria-busy</code>: a poll never blanks it.
                </>
              ),
            },
            {
              state: "Empty",
              what: (
                <>
                  No header over nothing: the <code>empty</code> message says
                  why and how to fix it.
                </>
              ),
            },
            {
              state: "No matches",
              what: (
                <>
                  <code>NoMatches</code> in the empty row; the filter bar stays
                  above it so filters can be cleared or reset.
                </>
              ),
            },
            {
              state: "Error",
              what: (
                <>
                  An <code>ErrorState</code> with Retry above the table, which
                  keeps the last good rows.
                </>
              ),
            },
            {
              state: "Selected",
              what: (
                <>
                  The BulkBar names the count (“4 items selected”), announces
                  it, and its chip offers Select this page, Select all and
                  Clear selection. A filter change that clears it says
                  “Selection cleared: filter changed”.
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
              "Stops on each row’s link (inset ring), then on the controls inside the row.",
            ],
            [
              "↑ / ↓",
              "Move between rows.",
            ],
            [
              "Enter",
              "Opens the row. ⌘/Ctrl or middle click opens it in a new tab.",
            ],
            [
              "Space",
              "Toggles a focused row checkbox; Shift+click selects a range.",
            ],
            [
              "↑ / ↓ on a checkbox",
              "Move to the checkbox of the row above or below.",
            ],
            [
              "Esc",
              "Clears the selection, from the table or the bulk bar.",
            ],
            [
              "F6",
              "Reaches the Undo toast after a bulk action; it stays open while focused.",
            ],
            ["Enter / Space", "On a header button, cycles the sort."],
          ]}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "The row is a real link.",
              why: "RowLink keeps middle-click, open in a new tab, and keyboard navigation working. Don’t also link the name cell.",
            },
            {
              rule: "Filter chips show counts.",
              why: "The filter doubles as a summary. A chip for a state with no rows stays visible.",
            },
            {
              rule: "Numbers right-aligned, identifiers mono.",
              why: "So digits line up, and a name reads as the exact string the API takes.",
            },
            {
              rule: "On narrow containers, hide columns rather than squeezing them.",
              why: "Name, state, and the main figure stay; set priority: 1..4 (container-query breakpoints on @container/table) and provide a mobileRow for phones.",
            },
            {
              rule: "Selection only with a bulk action worth having.",
              why: "A checkbox column costs width on every row.",
            },
          ]}
        />
        <NextLink
          href="/components/tables/matrix"
          label="Open the responsive table layout & stability matrix"
        />
        <DesignRef section="§6 Tables & Lists" />
      </DocSection>
    </DocPage>
  )
}
