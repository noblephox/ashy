import { useState } from "react"
import { act, fireEvent, render, screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { SortableList } from "@/components/kit/sortable-list"
import { dropIndex, moveItem, rowOffset } from "@/lib/sort-drag"

/** A low row, a high one, two low ones. */
const BOXES = [
  { top: 0, height: 40 },
  { top: 40, height: 100 },
  { top: 140, height: 40 },
  { top: 180, height: 40 },
]

describe("sort-drag", () => {
  it("moves one item and leaves the others in their order", () => {
    expect(moveItem(["a", "b", "c", "d"], 0, 2)).toEqual(["b", "c", "a", "d"])
    expect(moveItem(["a", "b", "c", "d"], 3, 1)).toEqual(["a", "d", "b", "c"])
  })

  it("takes a neighbour's place once past its middle, whatever the heights", () => {
    expect(dropIndex(BOXES, 0, 49)).toBe(0)
    expect(dropIndex(BOXES, 0, 51)).toBe(1)
    expect(dropIndex(BOXES, 1, 19)).toBe(1)
    expect(dropIndex(BOXES, 1, 21)).toBe(2)
    expect(dropIndex(BOXES, 3, -21)).toBe(2)
    expect(dropIndex(BOXES, 3, -999)).toBe(0)
  })

  it("closes the gap the row leaves and opens one where it lands", () => {
    const offsets = (from: number, to: number) =>
      BOXES.map((_, i) => rowOffset(BOXES, from, to, i))
    expect(offsets(0, 2)).toEqual([140, -40, -40, 0])
    expect(offsets(1, 0)).toEqual([100, -40, 0, 0])
    expect(offsets(2, 2)).toEqual([0, 0, 0, 0])
  })
})

function Rules({ onEscape }: { onEscape?: () => void }) {
  const [items, setItems] = useState(["/admin", "/api", "/docs"])
  return (
    <div onKeyDown={(event) => event.key === "Escape" && onEscape?.()}>
      <SortableList
        label="Rules"
        items={items}
        itemKey={(item) => item}
        itemLabel={(item) => item}
        onReorder={setItems}
        last="everything else"
      >
        {(item) => <input aria-label="Path" defaultValue={item} />}
      </SortableList>
    </div>
  )
}

const order = () =>
  within(screen.getByRole("list", { name: "Rules" }))
    .getAllByRole("textbox")
    .map((input) => (input as HTMLInputElement).value)
const handle = (name: string) => screen.getByRole("button", { name: `Move ${name}` })

const press = (...keys: string[]) =>
  keys.forEach((key) => fireEvent.keyDown(document.activeElement!, { key }))

describe("SortableList", () => {
  it("moves a row by keyboard, keeps the focus on it and says where it is", () => {
    render(<Rules />)
    act(() => handle("/admin").focus())
    press("ArrowDown")
    expect(order()).toEqual(["/api", "/admin", "/docs"])
    expect(handle("/admin")).toHaveFocus()
    expect(screen.getByText("/admin, 2 of 3")).toHaveAttribute("aria-live")
    press("End")
    expect(order()).toEqual(["/api", "/docs", "/admin"])
    press("ArrowDown")
    expect(order()).toEqual(["/api", "/docs", "/admin"])
  })

  it("puts the row back on Escape, and only then keeps the key to itself", () => {
    const outside = vi.fn()
    render(<Rules onEscape={outside} />)
    act(() => handle("/docs").focus())
    press("ArrowUp", "ArrowUp", "Escape")
    expect(order()).toEqual(["/admin", "/api", "/docs"])
    expect(handle("/docs")).toHaveFocus()
    expect(outside).not.toHaveBeenCalled()
    press("Escape")
    expect(outside).toHaveBeenCalledOnce()
  })

  it("one row has no handle and keeps no room for one", () => {
    const list = (items: string[]) => (
      <SortableList
        label="Paths"
        items={items}
        itemKey={(item) => item}
        itemLabel={(item) => item}
        onReorder={() => {}}
        last={<span>others</span>}
      >
        {(item) => <span>{item}</span>}
      </SortableList>
    )
    const { container, rerender } = render(list(["/a"]))
    const rows = () => [...container.querySelectorAll("li")].map((row) => row.children.length)
    expect(rows()).toEqual([1, 1])
    // Nothing moves on arrival; every row glides when the room opens or closes.
    const animate = vi.fn(() => ({ pause() {}, play() {} }))
    Element.prototype.animate = animate as unknown as Element["animate"]
    rerender(list(["/a", "/b"]))
    expect(rows()).toEqual([2, 2, 2])
    const from = () =>
      (animate.mock.calls as unknown as [Keyframe[]][]).flatMap(
        ([[first]]) => first.marginLeft ?? []
      )
    expect(from()).toEqual(["-32px", "-32px", "-32px"])
    animate.mockClear()
    rerender(list(["/a", "/b", "/c"]))
    expect(animate).not.toHaveBeenCalled()
    rerender(list(["/a"]))
    expect(from()).toEqual(["32px", "32px"])
    Reflect.deleteProperty(Element.prototype, "animate")
  })

  it("the last row has no handle and stays last", () => {
    render(<Rules />)
    const rows = screen.getAllByRole("listitem")
    expect(rows).toHaveLength(4)
    expect(within(rows[3]).queryByRole("button")).toBeNull()
  })

  it("a press that does not move the pointer is no drag; Escape ends one", () => {
    render(<Rules />)
    const grip = handle("/admin")
    fireEvent.pointerDown(grip, { button: 0, isPrimary: true, pointerId: 1, clientY: 10 })
    fireEvent.pointerMove(grip, { pointerId: 1, clientY: 12 })
    expect(document.querySelector("[data-lifted]")).toBeNull()
    fireEvent.pointerMove(grip, { pointerId: 1, clientY: 40 })
    expect(document.querySelector("[data-lifted]")).not.toBeNull()
    fireEvent.keyDown(window, { key: "Escape" })
    expect(document.querySelector("[data-lifted]")).toBeNull()
    expect(order()).toEqual(["/admin", "/api", "/docs"])
  })
})
