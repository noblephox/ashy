import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import {
  SidebarMenuButton,
  SidebarMenuSubButton,
  SidebarProvider,
} from "@/components/ui/sidebar"

const mouse = { pointerType: "mouse", button: 0 }

/** A menu item around a project's own link; jsdom opens no pages. */
function show(link: React.ComponentProps<"a">) {
  const onClick = vi.fn((event: React.MouseEvent) => event.preventDefault())
  render(
    <SidebarProvider>
      <SidebarMenuButton
        render={<a href="/jobs" onClick={onClick} {...link} />}
      >
        Jobs
      </SidebarMenuButton>
    </SidebarProvider>
  )
  return { onClick, item: screen.getByText("Jobs") }
}

describe("openOnPress", () => {
  it("clicks a project's own link as a mouse goes down, and not again as it comes up", () => {
    const { onClick, item } = show({})
    for (const times of [1, 2]) {
      fireEvent.pointerDown(item, mouse)
      expect(onClick).toHaveBeenCalledTimes(times)
      expect(fireEvent.mouseDown(item)).toBe(false)
      fireEvent.click(item, { detail: 1 })
      expect(onClick).toHaveBeenCalledTimes(times)
    }
    // Let go outside the window: no click came, and the next one counts.
    fireEvent.pointerDown(item, mouse)
    fireEvent.pointerDown(document.body, mouse)
    fireEvent.click(item, { detail: 1 })
    expect(onClick).toHaveBeenCalledTimes(4)
    // A click without a press (keyboard, screen reader) counts.
    fireEvent.click(item)
    expect(onClick).toHaveBeenCalledTimes(5)
  })

  it("takes in what a field holds before the click", () => {
    const order: string[] = []
    const { item } = show({
      onClick: (event) => {
        event.preventDefault()
        order.push("click")
      },
    })
    const field = document.createElement("input")
    field.addEventListener("blur", () => order.push("blur"))
    document.body.append(field)
    field.focus()
    fireEvent.pointerDown(item, mouse)
    expect(order).toEqual(["blur", "click"])
    field.remove()
  })

  it.each([
    ["a finger", {}, { pointerType: "touch" }],
    ["a pen", {}, { pointerType: "pen" }],
    ["the middle button", {}, { button: 1 }],
    ["Ctrl", {}, { ctrlKey: true }],
    ["Command", {}, { metaKey: true }],
    ["Shift", {}, { shiftKey: true }],
    ["Alt", {}, { altKey: true }],
    ["a link to a new tab", { target: "_blank" }, {}],
    ["a download", { download: "jobs.csv" }, {}],
    [
      "a project that said no",
      { onPointerDown: (e: React.PointerEvent) => e.preventDefault() },
      {},
    ],
  ])("leaves %s to the click", (_, link, press) => {
    const { onClick, item } = show(link)
    fireEvent.pointerDown(item, { ...mouse, ...press })
    expect(onClick).not.toHaveBeenCalled()
  })

  it("covers sub items, and leaves a button (a group, a menu) to the click", () => {
    const sub = vi.fn((event: React.MouseEvent) => event.preventDefault())
    const group = vi.fn()
    render(
      <SidebarProvider>
        <SidebarMenuSubButton href="/jobs/failed" onClick={sub}>
          Failed
        </SidebarMenuSubButton>
        <SidebarMenuButton onClick={group}>Group</SidebarMenuButton>
      </SidebarProvider>
    )
    fireEvent.pointerDown(screen.getByText("Failed"), mouse)
    expect(sub).toHaveBeenCalledTimes(1)
    fireEvent.pointerDown(screen.getByText("Group"), mouse)
    expect(group).not.toHaveBeenCalled()
  })
})
