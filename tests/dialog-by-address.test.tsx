import { useState } from "react"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"

import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

function Page() {
  const [open, setOpen] = useState(true)
  return (
    <main id="main">
      <h1>Rules</h1>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit p95-latency-guard</DialogTitle>
          </DialogHeader>
          <DialogBody>Threshold</DialogBody>
        </DialogContent>
      </Dialog>
    </main>
  )
}

afterEach(() => vi.unstubAllGlobals())

it("a dialog that an address opened gives the focus to the page's title", async () => {
  render(<Page />)
  const dialog = screen.getByRole("dialog")
  await waitFor(() =>
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
  )
  act(() => {
    fireEvent.keyDown(document.activeElement!, { key: "Escape" })
  })
  await waitFor(() =>
    expect(screen.getByRole("heading", { name: "Rules" })).toHaveFocus()
  )
})
