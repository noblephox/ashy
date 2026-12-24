import { act, cleanup, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"

import { ErrorState } from "@/components/kit/states"

/** The error goes when the answer comes: focus on its Retry goes on to the answer. */
beforeEach(() => {
  // jsdom lays nothing out: everything in the page is shown.
  vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([
    {},
  ] as unknown as DOMRectList)
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const error = <ErrorState what="rows" message="503" onRetry={() => {}} />
const table = <table tabIndex={-1} data-table-home="" aria-label="Rows" />
const page = (content: React.ReactNode) => (
  <main id="main">
    <h1 tabIndex={-1}>Rows</h1>
    <button>Other</button>
    {content}
  </main>
)
const answered = async (
  before: React.ReactNode,
  after: React.ReactNode,
  on = "Retry"
) => {
  const { rerender } = render(page(before))
  act(() => screen.getByRole("button", { name: on }).focus())
  await act(async () => rerender(page(after)))
}

it("goes to the table that took the error's place", async () => {
  await answered(<div key="error">{error}</div>, table)
  expect(screen.getByRole("table")).toHaveFocus()
})

it("goes to the page's title where there is no table", async () => {
  await answered(error, <p>Answer</p>)
  expect(screen.getByRole("heading", { level: 1 })).toHaveFocus()
})

it("stays in the card or dialog the error was in", async () => {
  const card = (content: React.ReactNode) => (
    <>
      <section data-slot="card" aria-label="Card">
        {content}
      </section>
      {table}
    </>
  )
  await answered(card(error), card(<p>Answer</p>))
  expect(screen.getByRole("region", { name: "Card" })).toHaveFocus()
})

it("takes nothing from a control elsewhere", async () => {
  await answered(error, table, "Other")
  expect(screen.getByRole("button", { name: "Other" })).toHaveFocus()
})
