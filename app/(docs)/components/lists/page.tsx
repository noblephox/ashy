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
import { CappedListExample } from "@/components/examples/capped-list"
import { DisclosureExample } from "@/components/examples/disclosure"
import { EntityRowExample } from "@/components/examples/entity-row"
import { ItemGroupExample } from "@/components/examples/item-group"
import { LinkCardExample } from "@/components/examples/link-card"
import { OverflowListExample } from "@/components/examples/overflow-list"
import { SortableListExample } from "@/components/examples/sortable-list"
import { TreeListExample } from "@/components/examples/tree-list"

export const metadata: Metadata = { title: "Lists" }

export default function ListsPage() {
  return (
    <DocPage
      title="Lists"
      lead="No list grows without bound. Each collection surface picks an explicit cap or layout boundary: fold a row of chips, cap a short list or preview, browse side-by-side cards, navigate a hierarchy, scroll inside a fixed frame, or collapse secondary detail."
    >
      <DocSection
        id="when"
        title="Which one"
        description="Pick by item structure and maximum cardinality. For the full 9-surface cardinality table, see the Scale pattern."
      >
        <UseWhen
          use={[
            <>
              Chips or tags on one record: <code>OverflowList</code> (2 lines,
              or 1 in a table cell; searchable popover past 20).
            </>,
            <>
              A short preview or detail list (&lt;= 30 rows):{" "}
              <code>CappedList</code> — inline expand up to{" "}
              <code>maxExpand</code> (30) when no full list route exists, or{" "}
              <code>moreHref</code> + <code>total</code> for a single &quot;View
              all N&quot; link out.
            </>,
            <>
              Clickable two-line entity rows (name, badges, dot-joined facts,
              trailing figure/time): <code>EntityRow</code> inside{" "}
              <code>CappedList</code>.
            </>,
            <>
              Custom framed rows (avatars, multi-line descriptions, trailing
              buttons/badges): <code>Item</code> + <code>ItemGroup</code> (
              <code>components/ui/item.tsx</code>).
            </>,
            <>
              3-6 compact icon + title + detail + value rows inside a{" "}
              <code>Card</code>: widget <code>ItemList</code> (
              <code>components/widgets/item-list.tsx</code>; see Widgets).
            </>,
            <>
              5-8 chronological events in a card: <code>ActivityFeed</code>{" "}
              (with optional <code>cap</code> + <code>moreHref</code>; see
              Widgets).
            </>,
            <>
              Up to ~20 browseable entities with 2-4 key facts each:{" "}
              <code>CardList</code> + <code>LinkCard</code>.
            </>,
            <>
              Parent/child hierarchies (policies, folders, org units):{" "}
              <code>TreeList</code> (frames itself; never wrap in a Card).
            </>,
            <>
              A list inside a fixed frame (popover, Drawer, sticky aside, or
              bounded card body): <code>FadeScroll</code>.
            </>,
            <>
              Rows the reader puts in order (rules, steps):{" "}
              <code>SortableList</code>.
            </>,
            <>
              Mid-page secondary detail most readers skip (healthy checks, raw
              JSON): <code>Disclosure</code>.
            </>,
          ]}
          avoid={[
            {
              when: "Tabular records up to 200 rows that need sort, search, or column headers.",
              instead: "DataTable",
              href: "/components/tables#data-table",
            },
            {
              when: "Over 200 rows or any growing catalog/log the server pages.",
              instead: "ListTable with Pager and PageSizeSelect",
              href: "/components/tables#list-table",
            },
            {
              when: "Titled sections of a page.",
              instead: "Section",
              href: "/components/navigation#page-header",
            },
          ]}
        />
        <NextLink
          href="/patterns/scale#matrix"
          label="Open the 9-surface scale matrix"
        />
      </DocSection>

      <DocSection
        id="overflow-list"
        title="OverflowList"
        description={
          <>
            Measures its items and folds whatever does not fit in{" "}
            <code>lines</code> (2, or 1 in a table cell) into &quot;+N
            more&quot;, which opens the rest in a popover with search past{" "}
            <code>searchAt</code> (default 20) items. <code>max</code> caps the
            inline count as well; it never folds just one item.
          </>
        }
      >
        <Example file="components/examples/overflow-list.tsx">
          <OverflowListExample />
        </Example>
      </DocSection>

      <DocSection
        id="capped-list"
        title="CappedList and FadeScroll"
        description={
          <>
            <code>CappedList</code> renders the first <code>cap</code> rows
            (default 10; never folding a single hidden row). Without{" "}
            <code>moreHref</code>, an outline &quot;Show all N
            &lt;noun&gt;&quot; button expands inline up to{" "}
            <code>maxExpand</code> (default 30) and toggles to &quot;Show
            fewer&quot;. With <code>moreHref</code> (and optional{" "}
            <code>total</code> for pre-sliced payloads), it replaces inline
            expansion with a single &quot;View all N &lt;noun&gt;&quot;{" "}
            <code>LinkButton</code>. Pass <code>empty</code> for a zero-item
            fallback; an automatic <code>useId()</code> wires{" "}
            <code>aria-controls</code> when <code>id</code> is omitted.{" "}
            <code>FadeScroll</code> defaults to <code>max-h-72</code>, lives
            only inside a fixed frame (popover, Drawer, sticky aside, or card
            body), cuts what does not fit at its edge, and is keyboard-focusable
            when it overflows.
          </>
        }
      >
        <Example file="components/examples/capped-list.tsx">
          <CappedListExample />
        </Example>
      </DocSection>

      <DocSection
        id="entity-row"
        title="EntityRow"
        description={
          <>
            Two-line entity row for <code>CappedList</code> previews: primary{" "}
            <code>name</code> (set <code>mono</code> for identifiers) with{" "}
            <code>badges</code>, a 12px dot-joined <code>facts</code> line (2-3
            concise facts, numeric tokens in <code>tabular-nums</code>, one that
            does not fit is left out whole and the tooltip has them all), and
            optional trailing content. Passing a same-origin <code>href</code>{" "}
            makes the entire row a keyboard-navigable <code>RowLink</code>; omit{" "}
            <code>href</code> for read-only rows. Use <code>EntityRow</code> for
            structured clickable entities, <code>Item</code>/
            <code>ItemGroup</code> for custom framed rows (avatars, mixed
            actions), and widget <code>ItemList</code> only for 3-6 compact
            icon-and-value rows inside a <code>Card</code>.
          </>
        }
      >
        <Example file="components/examples/entity-row.tsx">
          <EntityRowExample />
        </Example>
      </DocSection>

      <DocSection
        id="item"
        title="Item and ItemGroup"
        description={
          <>
            Composable row primitive (<code>components/ui/item.tsx</code>:
            media, content, title, description, trailing actions) for custom
            framed feeds and non-table lists. Inside <code>ItemGroup</code>,{" "}
            <code>Item</code> automatically receives{" "}
            <code>role=&quot;listitem&quot;</code> and respects distinct{" "}
            <code>variant=&quot;row&quot;</code> <code>size</code> densities (
            <code>default</code>, <code>sm</code>, <code>xs</code>). Distinct
            from the compact card widget <code>ItemList</code> (
            <code>components/widgets/item-list.tsx</code>
            ).
          </>
        }
      >
        <Example file="components/examples/item-group.tsx">
          <ItemGroupExample />
        </Example>
      </DocSection>

      <DocSection
        id="link-card"
        title="LinkCard and CardList"
        description={
          <>
            Entry cards: a table drawn as cards, for things that read better
            side by side. <code>CardList</code> gives them what a table has (
            <code>filters</code>, the count, <code>sorts</code>, a pager, cards
            per page, <code>urlState</code>) and stands them 8px apart, as under
            the filters. Each <code>LinkCard</code> opens as a whole and carries
            a status badge, tags, a muted note, and up to four labelled facts;
            arrow keys move between cards. Cards that are a fixed set of panels
            are a <code>CardGrid</code>, 12px apart.
          </>
        }
      >
        <Example file="components/examples/link-card.tsx">
          <LinkCardExample />
        </Example>
      </DocSection>

      <DocSection
        id="tree-list"
        title="TreeList"
        description={
          <>
            Self-framed hairline hierarchy for parent/child relationships
            (policies, folders, org units) — never wrap it in a{" "}
            <code>Card</code>. Pass <code>defaultExpandDepth</code> or{" "}
            <code>defaultCollapsed</code> so deep trees stay scannable at rest,
            and wire <code>query</code> to filter matching nodes along with
            their ancestor paths.
          </>
        }
      >
        <Example file="components/examples/tree-list.tsx">
          <TreeListExample />
        </Example>
      </DocSection>

      <DocSection
        id="sortable-list"
        title="SortableList"
        description={
          <>
            Drag and drop for rows whose order means something: the first that
            matches wins, what runs first. Only the handle drags, with mouse,
            pen or finger, so rows can hold fields and a finger elsewhere
            scrolls the page. Rows may differ in height, and near the edge of
            the view the page scrolls along.
          </>
        }
      >
        <Example file="components/examples/sortable-list.tsx">
          <SortableListExample />
        </Example>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>
            It holds no state: <code>onReorder</code> gets the whole list in its
            new order. In a form, put that in the draft and save it with the
            rest; a list saved on every drop needs its own way back when saving
            fails.
          </li>
          <li>
            <code>itemKey</code> must stay the same while a row is edited: an
            id, not the text in its field, or the field loses the focus at every
            letter.
          </li>
          <li>
            <code>itemLabel</code> names the row for screen readers, in its
            handle and when it moves. Give a new, still empty row a name too.
          </li>
          <li>
            <code>last</code> is the row for everything else. It has no handle
            and nothing goes below it.
          </li>
          <li>
            Put it in a <code>CardContent</code>: its rows run from edge to edge
            of the card.
          </li>
        </ul>
      </DocSection>

      <DocSection
        id="disclosure"
        title="Disclosure"
        description={
          <>
            A full-width h-8 bordered row with a chevron that turns when open,
            so it reads as a control. Built on Base UI <code>Collapsible</code>:
            animates open and closed and announces its state via{" "}
            <code>aria-expanded</code>. <code>meta</code> adds muted bits after
            the summary; <code>DISCLOSURE_ROW</code> gives a Collapsible trigger
            the same look.
          </>
        }
      >
        <Example file="components/examples/disclosure.tsx">
          <DisclosureExample />
        </Example>
      </DocSection>

      <DocSection id="states" title="States">
        <StateList
          items={[
            {
              state: "Empty",
              what: (
                <>
                  <code>OverflowList</code>, <code>CappedList</code>,{" "}
                  <code>TreeList</code>, <code>ActivityFeed</code>, and{" "}
                  <code>ItemList</code> all accept an <code>empty</code>{" "}
                  fallback (and return <code>null</code> when omitted so no
                  hollow border shell renders).
                </>
              ),
            },
            {
              state: "Everything fits",
              what: (
                <>
                  No &quot;+N more&quot;, &quot;Show all N&quot;, or &quot;View
                  all N&quot; button: overflow controls appear only when items
                  are actually hidden.
                </>
              ),
            },
            {
              state: "Nothing to put in order",
              what: (
                <>
                  A <code>SortableList</code> with one row, or with{" "}
                  <code>disabled</code>, shows no handles; the rows keep their
                  place, so nothing shifts when a second one is added.
                </>
              ),
            },
            {
              state: "Dragging",
              what: (
                <>
                  The row is lifted off the list and the others make room.
                  Escape puts it back and does not close the dialog around it.
                  With reduced motion nothing glides.
                </>
              ),
            },
            {
              state: "Expanded",
              what: (
                <>
                  <code>ShowAllButton</code> carries <code>aria-expanded</code>{" "}
                  and <code>aria-controls</code> pointing at the list (using an
                  auto-generated id when omitted), and caps inline expansion at{" "}
                  <code>maxExpand</code>.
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
              "Enter / Space",
              "Opens '+N more', toggles Show all, expands a tree branch, or opens a Disclosure.",
            ],
            [
              "↑ / ↓ / ← / →",
              "Moves between EntityRows, LinkCards, and TreeList rows.",
            ],
            [
              "Tab",
              "Reaches a FadeScroll when overflowing; ↑ and ↓ then scroll it.",
            ],
            [
              "↑ / ↓ / Home / End on a handle",
              "Moves its row in a SortableList; the focus goes with it.",
            ],
            [
              "Esc",
              "Closes the '+N more' popover; puts a moved SortableList row back.",
            ],
          ]}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "One 'all' affordance per list.",
              why: "When a dedicated list route exists, use CappedList moreHref (or a single header LinkButton) on a pre-sliced preview. Never pair inline 'Show all N' expansion with a header 'View all' link.",
            },
            {
              rule: "One scroller per band.",
              why: "A page never stacks scrolling boxes in flow; FadeScroll lives only inside a fixed frame (popover, Drawer, sticky aside, or bounded card body).",
            },
            {
              rule: "Never build a headerless table inside CappedList.",
              why: "Multi-column grids without headers, sorting, or pagination belong in DataTable or ListTable, not CappedList.",
            },
            {
              rule: "Say how many are hidden.",
              why: "'+12 more', 'Show all 18 alerts', 'View all 48 items': the true count tells the reader whether to open it.",
            },
            {
              rule: "Drag and drop is for an order that decides something.",
              why: "Say what the order does in one line over the list ('The first path that fits counts.'). Up and down buttons beside the handle do the same thing twice: the arrow keys on the handle are the other way.",
            },
            {
              rule: "Never fold a single item.",
              why: "A '+1 more' or 'Show all' button takes the same space the remaining item would.",
            },
          ]}
        />
        <DesignRef section="§6 Standalone Lists & Activity Feeds · §2 Layout Density & Container Wrapping" />
      </DocSection>
    </DocPage>
  )
}
