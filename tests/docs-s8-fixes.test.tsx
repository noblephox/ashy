import { fireEvent, render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { EntityChipExample } from "@/components/examples/entity-chip"
import { ListTableExample } from "@/components/examples/list-table"
import { AshyProvider } from "@/components/kit/ashy-context"
import { CodeEditor } from "@/components/kit/code-editor"
import { LinkButton } from "@/components/kit/link-button"

describe("S8 bug sweep regression guards", () => {
  it("keeps all EntityChip example links pointing to valid in-page destinations", () => {
    render(<EntityChipExample />)
    const links = screen.getAllByRole("link")
    expect(links).toHaveLength(4)
    for (const link of links) {
      const href = link.getAttribute("href") ?? ""
      expect(href.startsWith("/components/navigation")).toBe(true)
      expect(href).toContain("#entity-chip")
    }
  })

  it("reorders ListTableExample rows when toggling the Started sort header", () => {
    render(
      <AshyProvider now="2026-11-18T12:00:00Z">
        <ListTableExample />
      </AshyProvider>
    )

    const table = screen.getByRole("table", { name: "Jobs" })
    const getFirstColumnNames = () =>
      within(table)
        .getAllByRole("row")
        .slice(1)
        .map((row) => within(row).getAllByRole("cell")[0].textContent?.trim())

    const startedHead = screen.getByRole("columnheader", { name: "Started" })
    expect(startedHead).toHaveAttribute("aria-sort", "descending")
    const descNames = getFirstColumnNames()
    expect(descNames).toHaveLength(10)
    expect(descNames.slice(0, 3)).toEqual([
      "nightly-backup",
      "catalogue-sync",
      "invoice-export",
    ])

    fireEvent.click(within(startedHead).getByRole("button"))

    expect(startedHead).toHaveAttribute("aria-sort", "ascending")
    const ascNames = getFirstColumnNames()
    expect(ascNames).toHaveLength(10)
    expect(ascNames.slice(0, 3)).toEqual([
      "quota-snapshot",
      "webhook-drain",
      "search-reindex",
    ])
  })

  it("renders a hidden CSS sizer inside CodeEditor while the dynamic chunk loads", () => {
    const sample =
      'def transform(record):\n    return {**record, "price": round(record["price"], 2)}\n'
    const { container } = render(
      <CodeEditor
        label="Transform (Python)"
        language="python"
        value={sample}
        minHeight="8rem"
      />
    )
    const sizer = container.querySelector('[data-slot="code-editor-sizer"]')
    expect(sizer).not.toBeNull()
    expect(sizer).toHaveAttribute("aria-hidden", "true")
    expect((sizer as HTMLElement).style.minHeight).toBe("8rem")
    const lines = sizer?.children[1]?.children
    expect(lines?.length).toBe(3)
    expect((lines?.[1] as HTMLElement).style.getPropertyValue("--cm-pl")).toBe(
      "calc(6px + 8ch)"
    )
  })

  it("renders same-page # links in LinkButton and ListTableExample while blocking unsafe hrefs", () => {
    const { container } = render(
      <AshyProvider now="2026-11-18T12:00:00Z">
        <LinkButton href="#list-table">Jump to ListTable</LinkButton>
        <LinkButton href="javascript:alert(1)">Blocked script</LinkButton>
        <LinkButton href="//evil.example/x">Blocked protocol-relative</LinkButton>
        <ListTableExample />
      </AshyProvider>
    )

    const valid = screen.getByRole("link", { name: "Jump to ListTable" })
    expect(valid).toHaveAttribute("href", "#list-table")
    expect(valid).not.toHaveAttribute("aria-disabled")

    for (const label of ["Blocked script", "Blocked protocol-relative"]) {
      const blocked = screen.getByText(label)
      expect(blocked.tagName).toBe("SPAN")
      expect(blocked).toHaveAttribute("aria-disabled", "true")
    }

    const rowLinks = container.querySelectorAll("tbody tr [data-row-link]")
    expect(rowLinks).toHaveLength(10)
    expect(rowLinks[0]).toHaveAttribute("href", "#job-j24")
  })
})
