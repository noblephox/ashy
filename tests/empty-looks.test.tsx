import { cleanup, render, screen } from "@testing-library/react"
import { PlusIcon } from "lucide-react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, expect, it, vi } from "vitest"

import { ListTable } from "@/components/kit/list-table"
import { OverflowList } from "@/components/kit/overflow-list"
import { EmptyState, NoMatches } from "@/components/kit/states"
import { Tag } from "@/components/kit/tag"

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const table = (empty: React.ReactNode) => (
  <ListTable
    label="Rows"
    columns={[
      { id: "id", header: "ID", cell: (row: { id: string }) => row.id },
    ]}
    rows={[]}
    getRowId={(row) => row.id}
    mobileRow={(row) => row.id}
    empty={empty}
  />
)

it("a phone list says 'no match' in the box every other list has (112px)", () => {
  const alone = render(<NoMatches what="rows" />).container
  expect(alone.querySelector('[data-slot="no-matches"]')).toHaveClass("h-28")
  cleanup()
  // Below `sm`: matchMedia says no to `(min-width: 640px)`.
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: !query.includes("min-width"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  const { container } = render(table(<NoMatches what="rows" />))
  const home = container.querySelector("div[data-table-home]")
  expect(home).toHaveTextContent("No rows match these filters.")
  expect(home).toHaveClass("min-h-28")
})

it("an empty state draws a list's filled card itself, and none on a page of its own (404)", () => {
  const box = (titleAs?: "h1") =>
    render(
      <EmptyState
        icon={PlusIcon}
        title="Nothing"
        description="d"
        titleAs={titleAs}
      />
    ).container.querySelector('[data-slot="empty"]')
  expect(box()).toHaveClass("surface-alone")
  expect(box()).not.toHaveClass("border-dashed")
  expect(box("h1")).not.toHaveClass("surface-alone")
})

it("the title of an empty box has its own colour, whatever stands around it", () => {
  render(
    table(<EmptyState icon={PlusIcon} title="No rows yet" description="d" />)
  )
  for (const heading of screen.getAllByText("No rows yet"))
    expect(heading.closest('[data-slot="empty-title"]')).toHaveClass(
      "text-foreground"
    )
})

it("before it is measured, a list of tags has room for its lines as its place sizes them", () => {
  const html = renderToStaticMarkup(
    <OverflowList noun="tags">
      <Tag key="a">a</Tag>
      <Tag key="b">b</Tag>
    </OverflowList>
  )
  expect(html).toContain("max-height:calc(2 * var(--tag-h) + 4px)")
})
