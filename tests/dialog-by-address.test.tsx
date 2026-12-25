import { useEffect, useState } from "react"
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
    <>
      <h1>Rules</h1>
      <button>New rule</button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit p95-latency-guard</DialogTitle>
          </DialogHeader>
          <DialogBody>Threshold</DialogBody>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** The shell stays, its page changes: a link on Activity opens a rule. */
function Shell() {
  const [page, setPage] = useState("activity")
  return (
    <main id="main" tabIndex={-1}>
      {page === "rules" ? (
        <Page />
      ) : (
        <div>
          <h1>Activity</h1>
          <input aria-label="Search activity" />
          <button onClick={() => setPage("rules")}>p95-latency-guard</button>
        </div>
      )}
      <PageSetter set={setPage} />
    </main>
  )
}

let goTo: (page: string) => void
function PageSetter({ set }: { set: (page: string) => void }) {
  useEffect(() => {
    goTo = set
  }, [set])
  return null
}

afterEach(() => vi.unstubAllGlobals())

it("a dialog that an address opened gives the focus to the page's title", async () => {
  render(
    <main id="main">
      <Page />
    </main>
  )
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

/** Pressed as a link is: the skeleton had the focus on #main meanwhile. */
async function openByLink() {
  render(<Shell />)
  document.getElementById("main")!.focus()
  fireEvent.click(screen.getByRole("button", { name: "p95-latency-guard" }))
  const dialog = screen.getByRole("dialog")
  await waitFor(() =>
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
  )
}

it("a dialog that a link opened with its page gives the focus to that page's title", async () => {
  await openByLink()
  act(() => {
    fireEvent.keyDown(document.activeElement!, { key: "Escape" })
  })
  await waitFor(() =>
    expect(screen.getByRole("heading", { name: "Rules" })).toHaveFocus()
  )
})

it("Back from it leaves the focus on no control of the page returned to", async () => {
  await openByLink()
  await act(async () => goTo("activity"))
  await act(() => new Promise((done) => setTimeout(done, 50)))
  expect(screen.queryByRole("dialog")).toBeNull()
  expect(document.body).toHaveFocus()
})
