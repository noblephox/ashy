import { act, render, screen } from "@testing-library/react"
import * as React from "react"
import { describe, expect, it } from "vitest"

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

// Firefox is not in the Playwright projects, so its order of events is
// replayed here: mousedown, the focus going out with it (unless prevented),
// mouseup and click, all in one go. A finger is `mozInputSource` 5, a mouse 1.
async function press(target: Element, source: number | undefined) {
  const at = { bubbles: true, cancelable: true, button: 0, detail: 1 }
  const down = new MouseEvent("mousedown", at)
  if (source) Object.defineProperty(down, "mozInputSource", { value: source })
  let kept = false
  await act(async () => {
    const pen = { ...at, pointerType: source === 5 ? "touch" : "mouse" }
    target.dispatchEvent(new PointerEvent("pointerdown", pen))
    target.dispatchEvent(new PointerEvent("pointerup", pen))
    kept = !target.dispatchEvent(down)
    if (!kept) (document.activeElement as HTMLElement | null)?.blur()
    target.dispatchEvent(new MouseEvent("mouseup", at))
    target.dispatchEvent(new MouseEvent("click", at))
    await new Promise((done) => setTimeout(done, 20))
  })
  return kept
}

function Example({ kind }: { kind: "dialog" | "sheet" | "drawer" }) {
  const [open, setOpen] = React.useState(true)
  const field = <input aria-label="Name" />
  if (kind === "dialog")
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Popup</DialogTitle>
          </DialogHeader>
          {field}
        </DialogContent>
      </Dialog>
    )
  if (kind === "sheet")
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Popup</SheetTitle>
          </SheetHeader>
          {field}
        </SheetContent>
      </Sheet>
    )
  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Popup</DrawerTitle>
        </DrawerHeader>
        {field}
      </DrawerContent>
    </Drawer>
  )
}

const BESIDE = {
  dialog: "[data-slot=dialog-overlay]",
  sheet: "[data-slot=sheet-overlay]",
  // The drawer's viewport lies over its shade.
  drawer: "[data-slot=drawer-viewport]",
} as const

describe("a tap beside an open popup in Firefox", () => {
  for (const kind of ["dialog", "sheet", "drawer"] as const) {
    it(`closes a ${kind} at the first tap`, async () => {
      render(<Example kind={kind} />)
      act(() => screen.getByLabelText("Name").focus())
      await press(document.querySelector(BESIDE[kind])!, 5)
      expect(screen.queryByRole("dialog")).toBeNull()
    })
  }

  it("leaves a mouse, other browsers and a press inside alone", async () => {
    render(<Example kind="dialog" />)
    const field = screen.getByLabelText("Name")
    act(() => field.focus())
    expect(await press(field, 5)).toBe(false)
    expect(await press(field, 1)).toBe(false)
    const shade = document.querySelector(BESIDE.dialog)!
    expect(await press(shade, 1)).toBe(false)
    expect(await press(shade, undefined)).toBe(false)
  })

  it("leaves a second dialog on top alone", async () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Under</DialogTitle>
          <Dialog open>
            <DialogContent>
              <DialogTitle>Over</DialogTitle>
              <input aria-label="Above" />
            </DialogContent>
          </Dialog>
        </DialogContent>
      </Dialog>
    )
    expect(await press(screen.getByLabelText("Above"), 5)).toBe(false)
  })
})
