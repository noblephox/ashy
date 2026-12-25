import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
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

it("is on Retry again when the whole page failed again", async () => {
  await answered(<div key="first">{error}</div>, <div key="again">{error}</div>)
  expect(screen.getByRole("button", { name: "Retry" })).toHaveFocus()
})

const bare = (content: React.ReactNode) => <main id="main">{content}</main>
const title = <h1 tabIndex={-1}>Rows</h1>

it("waits for a page that comes after its skeleton, and stays through a second drawing", async () => {
  const { rerender } = render(bare(error))
  act(() => screen.getByRole("button", { name: "Retry" }).focus())
  await act(async () => rerender(bare(<div aria-hidden="true">{title}</div>)))
  expect(document.body).toHaveFocus()
  await act(async () => rerender(bare(<div key="a">{title}</div>)))
  expect(screen.getByRole("heading", { level: 1 })).toHaveFocus()
  await act(async () => rerender(bare(<div key="b">{title}</div>)))
  expect(screen.getByRole("heading", { level: 1 })).toHaveFocus()
})

it("does not come after a reader who has moved on", async () => {
  const { rerender } = render(bare(error))
  act(() => screen.getByRole("button", { name: "Retry" }).focus())
  await act(async () => rerender(bare(<p>Loading</p>)))
  fireEvent.keyDown(document.body, { key: "Tab" })
  await act(async () => rerender(bare(title)))
  expect(document.body).toHaveFocus()
})

it("takes nothing from a control elsewhere", async () => {
  await answered(error, table, "Other")
  expect(screen.getByRole("button", { name: "Other" })).toHaveFocus()
})
