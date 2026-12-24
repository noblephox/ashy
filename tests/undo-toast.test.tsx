import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { toastUndo } from "@/components/kit/undo-toast"
import { Toaster, toast, toastsWaitForPage } from "@/components/ui/toast"

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const titles = () =>
  [
    ...document.querySelectorAll(
      "[data-slot=toast]:not([data-ending-style]) [data-slot=toast-title]"
    ),
  ].map((el) => el.textContent)
const press = (name: string) =>
  act(async () => {
    fireEvent.click(screen.getByRole("button", { name }))
  })

describe("toastUndo", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    render(<Toaster />)
  })
  afterEach(() => {
    act(() => toast.close())
    toastsWaitForPage(false)
    vi.useRealTimers()
  })

  it("says that it restores, then that it has, in one toast", async () => {
    let done = () => {}
    const onUndo = vi.fn(() => new Promise<void>((resolve) => (done = resolve)))
    act(() => void toastUndo({ title: "Deleted orders-sync", onUndo }))
    await press("Undo")
    expect(titles()).toEqual(["Restoring orders-sync..."])
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull()
    await wait(20_000)
    expect(titles()).toEqual(["Restoring orders-sync..."])
    done()
    await wait(400)
    expect(titles()).toEqual(["Restored orders-sync"])
    expect(onUndo).toHaveBeenCalledTimes(1)
  })

  it("says why it could not, and tries again", async () => {
    const onUndo = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error("The name is taken"))
      .mockResolvedValueOnce()
    act(() => void toastUndo({ title: "Paused 2 items", onUndo }))
    await press("Undo")
    await wait(400)
    expect(titles()).toEqual(["Could not undo"])
    expect(screen.getByText("The name is taken")).toBeInTheDocument()
    await press("Try again")
    await wait(400)
    expect(titles()).toEqual(["Undone"])
  })

  it("says when it brought back only some, and takes up the rest", async () => {
    const onUndo = vi
      .fn<() => Promise<void | { title: string; description?: string }>>()
      .mockResolvedValueOnce({
        title: "Restored 1 of 2 items",
        description: "Item is no longer recoverable.",
      })
      .mockResolvedValueOnce()
    act(() => void toastUndo({ title: "Deleted 2 items", onUndo }))
    await press("Undo")
    await wait(400)
    expect(titles()).toEqual(["Restored 1 of 2 items"])
    expect(screen.getByText(/no longer recoverable/)).toBeInTheDocument()
    await press("Try again")
    await wait(400)
    expect(titles()).toEqual(["Restored 2 items"])
  })

  it("does not say it restores 2 of 3", async () => {
    const onUndo = () => Promise.resolve()
    act(() => void toastUndo({ title: "Deleted 2 of 3 items", onUndo }))
    await press("Undo")
    expect(titles()).toEqual(["Undoing..."])
    await wait(400)
    expect(titles()).toEqual(["Undone"])
  })

  it("has its whole time again once the page behind it is there", async () => {
    act(() => void toastUndo({ title: "Deleted a", onUndo: () => {} }))
    await wait(4000)
    act(() => toastsWaitForPage(true))
    await wait(20_000)
    expect(titles()).toEqual(["Deleted a"])
    act(() => toastsWaitForPage(false))
    await wait(5000)
    expect(titles()).toEqual(["Deleted a"])
    await wait(1500)
    expect(titles()).toEqual([])
  })
})
