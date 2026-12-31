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
import { NameStackExample } from "@/components/examples/name-stack"
import { QueryFiltersExample } from "@/components/examples/query-filters"

export const metadata: Metadata = { title: "Tables" }

export default function TablesPage() {
  return (
    <DocPage
      title="Tables"
      lead="The most-built screen in any panel: a bordered table of records with a filter row, whole-row links to the detail page, and a menu per row. Two tables share one look; pick by where paging happens and how many rows exist."
    >
      <DocSection
        id="which"
        title="Which table"
        description="Decide by dataset size and where filtering, sorting, and pagination execute."
      >
        <UseWhen
          use={[
            <>
              <code>DataTable</code>: bounded client datasets up to{" "}
              <strong>200 rows</strong>, sorted, filtered, and paged in the
              browser (TanStack Table).
            </>,
            <>
              <code>ListTable</code>: datasets past <strong>200 rows</strong> or
              any growing catalog, log, or audit stream where the server
              filters, sorts, and pages (numbered <code>Pager</code> +{" "}
              <code>PageSizeSelect</code> + <code>useServerTable</code> by
              default, or <code>useCursorPager</code> for cursor-only APIs).
            </>,
          ]}
          avoid={[
            {
              when: "A handful of properties of one record.",
              instead: "DefinitionList",
              href: "/components/data-display#definition",
            },
            {
              when: "More than 200 rows in browser memory.",
              instead: "ListTable with server paging",
              href: "#list-table",
            },
            {
              when: "A short unpaged preview on a dashboard or detail card (<= 30 rows).",
              instead: "CappedList",
              href: "/components/lists#capped-list",
            },
            {
              when: "A small browseable grid (up to ~20 entities) with 2-4 facts each.",
              instead: "CardList + LinkCard",
              href: "/components/lists#link-card",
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
            <code>meta</code> sets <code>align</code>, <code>priority</code>{" "}
            (the order in which columns go when there is no room: 4 first, 1
            never), <code>width</code> (<code>&quot;fit&quot;</code> or utility
            class), <code>wrap</code>, <code>label</code>, and{" "}
            <code>hideable</code>. Defaults to <code>DEFAULT_PAGE_SIZE</code>{" "}
            (20) and <code>DEFAULT_PAGE_SIZE_OPTIONS</code> (
            <code>[10, 20, 50, 100, 200]</code>); pass <code>density</code> (
            <code>&quot;default&quot;</code> or <code>&quot;compact&quot;</code>
            ), <code>urlState</code> (with automatic <code>sortFields</code>{" "}
            validation), and optional decoupled <code>pageSizeKey</code> (passes{" "}
            <code>false</code> to disable page-size persistence independently of{" "}
            <code>columnsKey</code>; persistence is automatically skipped when{" "}
            <code>showPageSize={"{false}"}</code>). Null values sort last.
          </>
        }
      >
        <Example file="components/examples/data-table.tsx" compact>
          <DataTableExample />
        </Example>
        <NextLink
          href="/demo/items"
          label="Open the full server-paged list reference"
        />
      </DocSection>

      <DocSection
        id="list-table"
        title="ListTable and Pager"
        description={
          <>
            Renders the server-fetched page it is given. <code>sort</code> is
            the signed API token (<code>-started</code>); header buttons cycle
            it through <code>onSortChange</code> with <code>sortFirst</code>{" "}
            picking the initial direction. Pair numbered <code>Pager</code>{" "}
            (jumpable, keyboard arrows, scroll-anchored) with{" "}
            <code>PageSizeSelect</code> and <code>useServerTable</code> for URL
            + cookie pagination; reserve <code>useCursorPager</code> for
            unbounded cursor-only backends that cannot report page totals.
            Columns support <code>priority</code> (1-4), <code>wrap</code> (
            <code>clamp-2</code> / <code>truncate</code>), and{" "}
            <code>width</code> (<code>fit</code> hugs the cells). An id, a chip
            or a <code>fit</code> column is never cut: the least important
            column goes first. <code>defaultSort</code> is the order the list
            opens with; nothing shows it as set. Pass <code>rowHref</code> for
            links or <code>onRowOpen</code> for drawer/dialog rows. On a phone
            every row is a <code>PhoneRow</code>, built from the columns or
            returned from <code>mobileRow</code>.
          </>
        }
      >
        <Example file="components/examples/list-table.tsx" compact>
          <ListTableExample />
        </Example>
      </DocSection>

      <DocSection
        id="sizing-and-density"
        title="Page sizes and row density"
        description={
          <>
            Every table shares one canonical paging contract exported from{" "}
            <code>components/kit/pager.tsx</code> (and{" "}
            <code>lib/page-size-prefs.ts</code>):{" "}
            <code>DEFAULT_PAGE_SIZE = 20</code>,{" "}
            <code>DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50, 100, 200]</code>, and
            one clamp range <code>[MIN_PAGE_SIZE, MAX_PAGE_SIZE]</code> (
            <code>[10, 200]</code>) across URL params, cookies, localStorage,
            and server stores.
          </>
        }
      >
        <StateList
          items={[
            {
              state: 'density="default"',
              what: (
                <>
                  <strong>44px rows, 36px head, pageSize=&#123;20&#125;</strong>
                  . Use for primary list pages, multi-column operational
                  worklists, and any table with wrapped or multiline cells.
                </>
              ),
            },
            {
              state: 'density="compact"',
              what: (
                <>
                  <strong>36px rows, 32px head, pageSize=&#123;10&#125;</strong>{" "}
                  (wires <code>.table-dense</code> on <code>DataTable</code>,{" "}
                  <code>ListTable</code>, and <code>SkeletonTable</code>). Use
                  for secondary tables embedded inside a <code>Card</code>,{" "}
                  <code>Dialog</code>, <code>Drawer</code>, or detail breakdown
                  whose cells are single-line scalars.
                </>
              ),
            },
            {
              state: "Persistence",
              what: (
                <>
                  <code>DataTable</code> persists rows-per-page under{" "}
                  <code>pageSizeKey</code> (defaulting to{" "}
                  <code>columnsKey</code> unless{" "}
                  <code>showPageSize={"{false}"}</code> or{" "}
                  <code>pageSizeKey={"{false}"}</code>). <code>ListTable</code>{" "}
                  screens use <code>useServerTable</code> to share the same
                  cookie, localStorage, URL override, and{" "}
                  <code>clampServerPage</code> math without hand-wired
                  boilerplate.
                </>
              ),
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="filter-bar"
        title="FilterBar"
        description={
          <>
            No labels above and no summary below. Every filter is always on
            screen: the search, then the pills, wrapping onto a second row when
            one is not enough. A pill shows its label while unset
            (&quot;State&quot;) and its value, in the same pill, with its own ×
            once set (&quot;Failed +1 ×&quot;): the pill is the applied-filter
            chip, and its icon still says which filter it is. Build status
            filter choices with <code>statusOptions()</code> so filter icons
            match table badges. A yes/no filter is a checkbox pill. Pills are as
            wide as their word and grow to fit their applied value. On a phone
            the bar is the search and a &quot;Filters&quot; button that opens
            them all in a Drawer. Reset (an icon and the word, framed like a
            pill) sits at the right end of the first row, shown once any filter
            is set (<code>active &gt;= 1</code>); it clears search and filters
            while keeping the column sort. Pass the bar to a table&apos;s{" "}
            <code>filters</code>.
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
            For a list that needs precise questions (is not, none of, numbers
            and ranges, dates, is empty); everything else uses a{" "}
            <code>FilterBar</code>. A <code>FilterBar</code> of joined chips (
            <code>Field | Operator | Value | ⋮</code>) in the pills&apos; frame,
            with the bar&apos;s Reset and phone Drawer: one quiet{" "}
            <code>Filters</code> pill at rest, then the operator and the value
            open in turn. Rules on different fields narrow together; one
            rule&apos;s picks widen. <code>filterRows</code> in{" "}
            <code>lib/filter-engine.ts</code> filters and counts (in the browser
            or on the server), and <code>serializeFilterRules</code> keeps the
            rules in one URL param.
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
            flash hidden columns. Hidden columns surface a single-click reset
            pill on the left of <code>TableFooter</code> (hidden where{" "}
            <code>mobileRow</code> takes over). The primary column stays{" "}
            <code>hideable: false</code>.
          </>
        }
      >
        <Example file="components/examples/column-visibility.tsx" compact>
          <ColumnVisibilityExample />
        </Example>
      </DocSection>

      <DocSection
        id="selection"
        title="Selection and bulk actions"
        description={
          <>
            <code>useRowSelection</code> plus <code>selection</code>,{" "}
            <code>selectAll</code>, and <code>bulkActions</code>: rows show no
            checkboxes until the operator right-clicks any row to enter Select
            Mode. Select Mode reveals a checkbox on each row, switches row click
            to toggle selection, tightens wrapped cells to one line, and opens
            the floating <code>BulkBar</code> over the foot of the page, so
            nothing above the table moves. Its chip (&quot;3 items
            selected&quot;) opens Select this page, Select all (when{" "}
            <code>selectAll</code> is wired on <code>ListTable</code>, automatic
            on <code>DataTable</code>
            ), and Clear selection; the actions follow, and a selection outlives
            an action. &quot;Done&quot; or Esc leaves. Pass{" "}
            <code>selectionMode=&quot;always&quot;</code> when checkboxes should
            stay visible. Delete confirms with the first ten names and how many
            more, and ends with an Undo toast that brings back exactly those
            rows. <code>bulkResult</code> words every other toast, also when
            only some went through, with the table&apos;s{" "}
            <code>selectionNoun</code>. Actions are <code>BulkButton</code>s;
            when the bar goes away, focus moves to the table.
          </>
        }
      >
        <Example file="components/examples/bulk-actions.tsx" compact>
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
            whole first, and only then does the name truncate. A sentence about
            it goes on a quiet line under the name: <code>NameStack</code>.
          </>
        }
      >
        <Example file="components/examples/name-line.tsx">
          <NameLineExample />
        </Example>
        <Example file="components/examples/name-stack.tsx">
          <NameStackExample />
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
                  loaded row&apos;s height (matching <code>density</code>).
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
                  A <code>stale</code> <code>ErrorState</code> with Retry: it
                  floats at the page&apos;s foot, and the last good rows stay.
                </>
              ),
            },
            {
              state: "Selected",
              what: (
                <>
                  The BulkBar names the count (&quot;4 items selected&quot;),
                  announces it, and its chip offers Select this page, Select all
                  and Clear selection. A filter change that clears it says
                  &quot;Selection cleared: filter changed&quot;.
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
              "Stops on each row's link (inset ring), then on the controls inside the row.",
            ],
            ["↑ / ↓", "Move between rows."],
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
            ["Esc", "Clears the selection, from the table or the bulk bar."],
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
              rule: "Use canonical page sizes only.",
              why: "Default primary tables to DEFAULT_PAGE_SIZE (20) and compact embedded tables to 10; pick only from DEFAULT_PAGE_SIZE_OPTIONS ([10, 20, 50, 100, 200]) and clamp URL/cookie inputs to [10, 200].",
            },
            {
              rule: "Match density to container role.",
              why: 'Primary list screens and multiline tables stay density="default" (44px); secondary single-line tables inside Cards, Dialogs, Drawers, or detail breakdowns use density="compact" (36px) with matching SkeletonTable density.',
            },
            {
              rule: "Never add a duplicate flat-list view tab.",
              why: "Do not add a second flat-list tab for a subset or sort order already covered by the table's own sort and filter controls, and never hand-roll a multi-column CSS grid inside CappedList to imitate a headerless table.",
            },
            {
              rule: "The row is a real link.",
              why: "RowLink keeps middle-click, open in a new tab, and keyboard navigation working. Do not also link the name cell.",
            },
            {
              rule: "Filter chips show counts and share badge icons.",
              why: "Build status filter options with statusOptions() so the filter doubles as a summary. A state with zero rows stays visible.",
            },
            {
              rule: "Numbers right-aligned, identifiers mono.",
              why: "Digits line up in columns, and an identifier reads as the exact string the API accepts.",
            },
            {
              rule: "On narrow containers, hide columns by priority rather than viewport classes.",
              why: "Set priority: 4 goes first, 1 never, and a column shows as soon as it has room. Not hidden sm:table-cell. Provide a mobileRow for phones.",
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
