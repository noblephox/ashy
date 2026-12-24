import { readFileSync } from "node:fs"
import { join } from "node:path"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { FilterBar, FilterField } from "@/components/kit/filter-bar"
import { Toaster, toast } from "@/components/ui/toast"
import { RankedList } from "@/components/widgets/ranked-list"

function mockViewport(isDesktop: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes("min-width")
      ? isDesktop
      : query.includes("max-width")
        ? !isDesktop
        : false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
}

describe("S3 studio picks guards", () => {
  it("2B: ToastViewport and Toast anchor at the top on phones (clearing safe-area and shell bar) and bottom-right on desktop", () => {
    mockViewport(false)
    const { unmount } = render(
      <Toaster>
        <div />
      </Toaster>
    )

    act(() => {
      toast.add({ title: "Saved", type: "success" })
    })

    const viewport = document.querySelector<HTMLElement>(
      '[data-slot="toast-viewport"]'
    )!
    expect(viewport).not.toBeNull()
    expect(viewport.className).toContain("safe-area-inset-top")
    expect(viewport.className).toContain("--shell-bar-h")
    expect(viewport.className).toContain("bottom-auto")
    expect(viewport.className).toContain("sm:top-auto")
    expect(viewport.className).toContain("sm:bottom-4")
    expect(viewport.className).toContain("sm:right-4")

    const toastEl = document.querySelector<HTMLElement>('[data-slot="toast"]')!
    expect(toastEl).not.toBeNull()
    expect(toastEl.className).toContain("top-0")
    expect(toastEl.className).toContain("origin-top")
    expect(toastEl.className).toContain("sm:top-auto")
    expect(toastEl.className).toContain("sm:bottom-0")
    expect(toastEl.className).toContain("sm:origin-bottom")

    // Bottom-bar toast lift must only apply at sm+ (min-width: 40rem) so phone top toasts are never shifted upward off-screen.
    const kitCss = readFileSync(join(process.cwd(), "app/kit.css"), "utf8")
    expect(kitCss).toMatch(
      /@media\s*\(min-width:\s*40rem\)\s*\{\s*body\[data-has-form-bar\]\s*\[data-slot="toast-viewport"\],\s*\[data-slot="toast-viewport"\]\[data-has-bulk-bar\]/
    )

    act(() => {
      toast.close()
    })
    unmount()
  })

  it("3B: RankedList header is plain (border-b only, no bg-table-tint)", () => {
    render(
      <RankedList
        label="Service"
        columns={["Error rate", "Failures"]}
        rows={[
          {
            key: "payments-api",
            name: "payments-api",
            values: ["4.8%", "1,420"],
          },
        ]}
      />
    )
    const table = screen.getByRole("table", { name: "Service" })
    const headerRow = table.querySelector<HTMLElement>('[role="row"]')!
    expect(headerRow.className).toContain("border-b")
    expect(headerRow.className).not.toContain("bg-table-tint")
    expect(headerRow.className).not.toContain("border-y")
  })

  it("4B: phone FilterBar drawer pins Reset and Done in the bottom DrawerFooter below the filter fields", () => {
    mockViewport(false)
    const onClear = vi.fn()
    render(
      <FilterBar active={1} onClear={onClear}>
        <FilterField id="s3-status" label="Status" active onClear={onClear}>
          <button type="button" id="s3-status">
            Degraded
          </button>
        </FilterField>
      </FilterBar>
    )

    fireEvent.click(screen.getByRole("button", { name: /Filters/ }))
    const popup = document.querySelector<HTMLElement>(
      '[data-slot="drawer-popup"]'
    )!
    const header = popup.querySelector<HTMLElement>(
      '[data-slot="drawer-header"]'
    )!
    const field = popup.querySelector<HTMLElement>(
      '[data-slot="filter-field"]'
    )!
    const footer = popup.querySelector<HTMLElement>(
      '[data-slot="drawer-footer"]'
    )!

    // DOM order: header -> fields -> footer (Reset & Done)
    expect(
      header.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    expect(
      field.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    expect(footer.textContent).toContain("Reset")
    expect(footer.textContent).toContain("Done")
    expect(header.className).toContain("border-b")
    expect(footer.className).toContain("border-t")
    expect(footer.className).toContain("mt-auto")
  })

  it("5B: PolicyDetailScreen Effective checks gives Source priority 3 so Warning and Critical stay visible on tablets", () => {
    const src = readFileSync(
      join(
        process.cwd(),
        "app/demo/(ashy)/_components/policy-detail-screen.tsx"
      ),
      "utf8"
    )
    expect(src).toMatch(
      /header:\s*"Source",\s*meta:\s*\{\s*priority:\s*3\b/
    )
    expect(src).toMatch(
      /header:\s*"Warning"[\s\S]*?priority:\s*2\b/
    )
    expect(src).toMatch(
      /header:\s*"Critical"[\s\S]*?priority:\s*2\b/
    )
  })
})
