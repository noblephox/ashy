import { StrictMode } from "react"
import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { useServerTable } from "@/hooks/use-server-table"
import { ApiError, BACKEND_DOWN, request } from "@/lib/api"

type Answer = {
  total: number
  page: number
  pageSize: number
  items: string[]
}
type Call = {
  page: number
  key: string
  signal: AbortSignal
  answer: (items: string[], over?: Partial<Answer>) => Promise<void>
  fail: () => Promise<void>
}

const page = (items: string[], over: Partial<Answer> = {}): Answer => ({
  total: 60,
  page: 1,
  pageSize: 20,
  items,
  ...over,
})

/** The hook with a backend that answers when the test says so, abort or not. */
function setup(start: { q?: string; page?: string } = {}, initialKey?: string) {
  const calls: Call[] = []
  const errors: (string | null)[] = []
  const onPageChange = vi.fn()
  const { result, rerender, unmount } = renderHook(
    (props: { q: string; page: string }) => {
      const table = useServerTable({
        tableKey: null,
        key: props.q,
        page: props.page,
        onPageChange,
        initial: page(["first"]),
        initialKey,
        load: (paging, signal) =>
          new Promise<Answer>((resolve, reject) => {
            calls.push({
              page: paging.page,
              key: props.q,
              signal,
              answer: (items, over) =>
                act(async () => resolve(page(items, over))),
              fail: () => act(async () => reject(new ApiError(503, "503"))),
            })
          }),
      })
      errors.push(table.error)
      return table
    },
    {
      initialProps: { q: "", page: "1", ...start },
      wrapper: StrictMode,
    }
  )
  const go = (q: string, to = "1") => rerender({ q, page: to })
  const rows = () => result.current.data.items
  return { calls, errors, onPageChange, result, go, rows, unmount }
}

/** Longer than any wait there could be. */
const settle = () =>
  act(async () => {
    await new Promise((done) => setTimeout(done, 500))
  })

/** Something is saved, anywhere in the panel. */
const write = () =>
  act(async () => {
    vi.stubGlobal("fetch", async () => new Response(null, { status: 204 }))
    await request("/anything", { method: "POST" })
    vi.unstubAllGlobals()
  })

describe("useServerTable", () => {
  // Also forgets the answers of the test before.
  beforeEach(write)

  it("asks nothing for the page the server sent", () => {
    const { calls, rows, result } = setup()
    expect(calls).toHaveLength(0)
    expect(rows()).toEqual(["first"])
    expect(result.current.loading).toBe(false)
  })

  it("asks at once when the server's page is for something else", async () => {
    const { calls, rows } = setup({}, "other|1|20")
    await calls.at(-1)!.answer(["right"])
    expect(rows()).toEqual(["right"])
  })

  it("says that a request runs from its first moment to its answer, and no longer", async () => {
    const { calls, go, result } = setup()
    go("a")
    expect(result.current.loading).toBe(true)
    await calls[0].answer(["a"])
    expect(result.current.loading).toBe(false)
    act(() => void result.current.reload())
    expect(result.current.loading).toBe(true)
    await calls[1].fail()
    expect(result.current.loading).toBe(false)
  })

  it("a filter taken back before its answer ends the request and the dimming", async () => {
    const { calls, result, go, rows } = setup()
    go("a")
    await settle()
    expect(result.current.loading).toBe(true)
    go("")
    expect(calls[0].signal.aborted).toBe(true)
    await settle()
    expect(result.current.loading).toBe(false)
    await calls[0].answer(["late"])
    expect(rows()).toEqual(["first"])
    expect(calls).toHaveLength(1)
  })

  it("a filter that failed and is taken back leaves no error", async () => {
    const { calls, result, go, rows } = setup()
    go("a")
    await calls[0].fail()
    expect(result.current.error).toBe(BACKEND_DOWN)
    expect(rows()).toEqual(["first"])
    go("")
    expect(result.current.error).toBeNull()
    expect(calls).toHaveLength(1)
  })

  it("a retry that lands after the filter was cleared is dropped", async () => {
    const { calls, result, go, rows } = setup()
    go("a")
    await calls[0].fail()
    act(() => void result.current.reload())
    expect(calls).toHaveLength(2)
    go("")
    await calls[1].answer(["filtered"])
    expect(rows()).toEqual(["first"])
    expect(result.current.error).toBeNull()
    expect(calls).toHaveLength(2)
  })

  it("the error does not blink between two filters that both fail", async () => {
    const { calls, errors, go, result } = setup()
    go("a")
    await calls[0].fail()
    errors.length = 0
    go("ab")
    await settle()
    expect(result.current.loading).toBe(true)
    await calls[1].fail()
    expect(new Set(errors)).toEqual(new Set([BACKEND_DOWN]))
    go("abc")
    await calls[2].answer(["good"])
    expect(result.current.error).toBeNull()
  })

  it("answers out of order: the newest request wins", async () => {
    const { calls, go, rows } = setup()
    go("a")
    go("ab")
    await calls[1].answer(["ab"])
    await calls[0].answer(["a"])
    expect(rows()).toEqual(["ab"])
  })

  it("a page past the end turns to the last one without asking again", async () => {
    const { calls, go, onPageChange, result, rows } = setup()
    go("", "9")
    await calls[0].answer(["last"], { page: 3 })
    expect(onPageChange).toHaveBeenLastCalledWith(3)
    go("", "3")
    expect(calls).toHaveLength(1)
    expect(rows()).toEqual(["last"])
    expect(result.current.pager).toMatchObject({
      page: 3,
      totalPages: 3,
      offset: 40,
      hasNext: false,
    })
  })

  it("a backend that does not clamp is asked for the last page", async () => {
    const { calls, go, onPageChange } = setup()
    go("", "9")
    await calls[0].answer([], { page: 9 })
    expect(onPageChange).toHaveBeenLastCalledWith(3)
    go("", "3")
    expect(calls[1].page).toBe(3)
  })

  it("a page that is gone never says that there are no rows, and the old ones go", async () => {
    const { calls, go, onPageChange, result, rows } = setup()
    go("", "3")
    await calls[0].answer(["third"], { page: 3 })
    act(() => void result.current.reload())
    await calls[1].answer([], { page: 3, total: 40 })
    expect(onPageChange).toHaveBeenLastCalledWith(2)
    expect(rows()).toEqual(["third"])
    expect(result.current.loading).toBe(true)
    go("", "2")
    expect(result.current.loading).toBe(true)
    await calls[2].answer(["second"], { page: 2, total: 40 })
    expect(rows()).toEqual(["second"])
    expect(result.current.loading).toBe(false)
  })

  it("the page on screen is asked for again when the one after it is gone", async () => {
    const { calls, go, onPageChange, result } = setup()
    go("", "2")
    await calls[0].answer([], { page: 2, total: 15 })
    expect(onPageChange).toHaveBeenLastCalledWith(1)
    go("", "1")
    expect(result.current.loading).toBe(true)
    expect(calls[1].page).toBe(1)
  })

  it("a last page that fails to come keeps the old rows and says why", async () => {
    const { calls, go, result, rows } = setup()
    go("", "9")
    await calls[0].answer([], { page: 9 })
    go("", "3")
    await calls[1].fail()
    expect(rows()).toEqual(["first"])
    expect(result.current.error).toBe(BACKEND_DOWN)
    expect(result.current.loading).toBe(false)
  })

  it("the server's own page past the end counts as loading until the last one is there", async () => {
    const calls: number[] = []
    const onPageChange = vi.fn()
    const { result } = renderHook(() =>
      useServerTable({
        tableKey: null,
        key: "",
        page: "9",
        onPageChange,
        initial: page([], { page: 9 }),
        load: async ({ page: to }) => {
          calls.push(to)
          return page(["last"], { page: 3 })
        },
      })
    )
    expect(onPageChange).toHaveBeenLastCalledWith(3)
    expect(result.current.loading).toBe(true)
    expect(calls).toEqual([])
  })

  it("no rows at all is an answer: a total of 0 is not past the end", async () => {
    const { calls, result, rows } = setup()
    act(() => void result.current.reload())
    await calls[0].answer([], { total: 0 })
    expect(rows()).toEqual([])
    expect(result.current.loading).toBe(false)
  })

  it("every press counts from the page asked for, and the range stays with the rows", async () => {
    const { calls, go, onPageChange, result } = setup()
    const pager = () => result.current.pager
    pager().onNext()
    expect(onPageChange).toHaveBeenLastCalledWith(2)
    go("", "2")
    pager().onNext()
    expect(onPageChange).toHaveBeenLastCalledWith(3)
    go("", "3")
    expect(pager()).toMatchObject({ page: 3, offset: 0, hasNext: false })
    pager().onPrev()
    expect(onPageChange).toHaveBeenLastCalledWith(2)
    await calls.at(-1)!.answer(["third"], { page: 3 })
    expect(pager()).toMatchObject({ page: 3, offset: 40, hasNext: false })
    go("sorted", "1")
    pager().onNext()
    expect(onPageChange).toHaveBeenLastCalledWith(2)
    expect(pager()).toMatchObject({ offset: 40, hasPrev: false })
  })

  it("after a failure Next and the jump ask for the failed page again, Previous goes back", async () => {
    const { calls, go, onPageChange, result } = setup()
    go("", "3")
    await calls[0].fail()
    expect(result.current.pager.hasNext).toBe(true)
    act(() => result.current.pager.onNext())
    expect(calls[1].page).toBe(3)
    await calls[1].fail()
    act(() => result.current.pager.onPageChange(3))
    expect(calls).toHaveLength(3)
    await calls[2].fail()
    expect(onPageChange).not.toHaveBeenCalled()
    act(() => result.current.pager.onPrev())
    expect(onPageChange).toHaveBeenLastCalledWith(2)
  })

  it("after a filter that failed Next asks for its first page, not its second", async () => {
    const { calls, go, onPageChange, result } = setup()
    go("a")
    await calls[0].fail()
    expect(result.current.pager.hasPrev).toBe(false)
    act(() => result.current.pager.onNext())
    expect(calls[1]).toMatchObject({ key: "a", page: 1 })
    expect(onPageChange).not.toHaveBeenCalled()
  })

  it("rows from before a write are never taken for current", async () => {
    const { calls, go, rows, result } = setup()
    act(() => void result.current.reload())
    go("a")
    go("")
    expect(calls.map((call) => call.key)).toEqual(["", "a", ""])
    await calls[0].answer(["old"])
    expect(rows()).toEqual(["first"])
    await calls[2].answer(["new"])
    expect(rows()).toEqual(["new"])
  })

  it("reload hands back its answer, or null when it failed", async () => {
    const { calls, result } = setup()
    let given: Promise<Answer | null>
    act(() => void (given = result.current.reload()))
    await calls[0].answer(["again"])
    expect((await given!)?.items).toEqual(["again"])
    act(() => void (given = result.current.reload()))
    await calls[1].fail()
    expect(await given!).toBeNull()
    expect(result.current.error).toBe(BACKEND_DOWN)
  })

  it("leaving the page aborts the request", () => {
    const { calls, go, unmount } = setup()
    go("a")
    unmount()
    expect(calls[0].signal.aborted).toBe(true)
  })

  /** Page 2 was turned to and left; the router still has page 1 for its address. */
  const leavePage2 = async () => {
    const { calls, go, unmount } = setup({}, "|1|20")
    go("", "2")
    await calls[0].answer(["second"], { page: 2 })
    unmount()
  }
  const back = (to = "2") => setup({ page: to }, "|1|20")

  it("back on a turned list its rows are there at once, and are asked for again", async () => {
    await leavePage2()
    const { calls, result, rows } = back()
    expect(rows()).toEqual(["second"])
    expect(result.current.loading).toBe(false)
    const shown = result.current.data
    await calls.at(-1)!.answer(["second"], { page: 2 })
    expect(result.current.data).toBe(shown)
    act(() => void result.current.reload())
    await calls.at(-1)!.answer(["changed"], { page: 2 })
    expect(rows()).toEqual(["changed"])
  })

  it("quietly asking again changes the rows when the answer is another one", async () => {
    await leavePage2()
    const { calls, result, rows } = back()
    await calls.at(-1)!.answer(["changed"], { page: 2 })
    expect(rows()).toEqual(["changed"])
    expect(result.current.loading).toBe(false)
  })

  it("a write forgets the answers, one that was on its way too", async () => {
    await leavePage2()
    await write()
    const first = back()
    expect(first.rows()).toEqual(["first"])
    expect(first.result.current.loading).toBe(true)
    await write()
    await first.calls.at(-1)!.answer(["from before the write"], { page: 2 })
    first.unmount()
    expect(back().rows()).toEqual(["first"])
  })

  it("only the last twenty answers are kept", async () => {
    const { calls, go, unmount } = setup({}, "|1|20")
    for (let to = 2; to <= 22; to++) {
      go("", String(to))
      await calls.at(-1)!.answer([`page ${to}`], { page: to, total: 9999 })
    }
    unmount()
    expect(back("2").rows()).toEqual(["first"])
    expect(back("3").rows()).toEqual(["page 3"])
  })
})
