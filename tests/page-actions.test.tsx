import { PauseIcon, PencilIcon, RefreshCwIcon, Trash2Icon } from "lucide-react"
import { fireEvent, render, screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { PageActions, type PageAction } from "@/components/kit/page-actions"
import { PageHeader } from "@/components/kit/page-header"
import { StatusBadge } from "@/components/kit/status-badge"

const pause: PageAction = { label: "Pause", icon: PauseIcon, onSelect: () => {} }
const check: PageAction = {
  label: "Re-evaluate",
  icon: RefreshCwIcon,
  onSelect: () => {},
}
const remove: PageAction = {
  label: "Delete",
  icon: Trash2Icon,
  destructive: true,
  onSelect: () => {},
}
const edit: PageAction = {
  label: "Edit",
  icon: PencilIcon,
  href: "/items/1/edit",
  main: true,
}

/** What a phone shows, in order: folded buttons are hidden below `sm`, the dots from `sm`. */
function onPhone(actions: PageAction[]) {
  const { container, unmount } = render(<PageActions actions={actions} />)
  const shown = Array.from(container.children)
    .filter((el) => !el.classList.contains("max-sm:hidden"))
    .map((el) => el.getAttribute("aria-label") ?? el.textContent)
  const all = Array.from(container.children).filter(
    (el) => !el.classList.contains("sm:hidden")
  ).length
  unmount()
  expect(all).toBe(actions.length)
  return shown
}

describe("PageHeader actions on a phone", () => {
  it("leaves two, or three that fit in one row, as they are, the main one last", () => {
    expect(onPhone([edit, pause])).toEqual(["Pause", "Edit"])
    expect(onPhone([pause, remove, edit])).toEqual(["Pause", "Delete", "Edit"])
  })

  it("keeps the main action and its safe neighbour, the rest behind the dots at the end", () => {
    expect(onPhone([check, pause, remove, edit])).toEqual([
      "Pause",
      "Edit",
      "More actions",
    ])
  })

  it("never folds a single action: of three too wide only the main one stays", () => {
    const wide = { ...check, label: "Re-evaluate every matched stream" }
    expect(onPhone([wide, pause, edit])).toEqual(["Edit", "More actions"])
  })

  it("folds with the same handler, last and red when destructive, and holds the others back while one runs", async () => {
    const onSelect = vi.fn()
    const actions = (busy: boolean) => [
      { ...remove, onSelect },
      { ...check, busy },
      pause,
      edit,
    ]
    const { rerender } = render(<PageActions actions={actions(false)} />)
    fireEvent.click(screen.getByRole("button", { name: "More actions" }))
    const menu = await screen.findByRole("menu")
    const items = within(menu).getAllByRole("menuitem")
    expect(items.map((item) => item.textContent)).toEqual([
      "Re-evaluate",
      "Delete",
    ])
    expect(items[1]).toHaveAttribute("data-variant", "destructive")
    fireEvent.click(items[1])
    expect(onSelect).toHaveBeenCalledOnce()

    rerender(<PageActions actions={actions(true)} />)
    const button = (name: string) =>
      screen.getByRole("button", { name, hidden: true })
    expect(button("More actions")).toHaveAttribute("aria-busy", "true")
    expect(button("Pause")).toHaveAttribute("aria-disabled", "true")
  })
})

describe("PageHeader copy button", () => {
  it("follows the title it copies, before the badges, and leaves the heading its name", () => {
    render(
      <PageHeader
        title="alert-router"
        mono
        copy="name"
        meta={<StatusBadge look={{ label: "Active", tone: "ok" }} />}
      />
    )
    const heading = screen.getByRole("heading", { name: "alert-router" })
    const button = screen.getByRole("button", { name: "Copy name" })
    expect(heading.nextElementSibling).toContainElement(button)
    expect(
      button.compareDocumentPosition(screen.getByText("Active")) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })
})
