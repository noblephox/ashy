import { StrictMode } from "react"
import { act, cleanup, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { useLive } from "@/hooks/use-live"
import { usePoll } from "@/hooks/use-poll"

/** Who asked: the reader (`loading`) or the clock (`polling`). */
beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const EVERY = 10_000
const ANSWER = 900
const wait = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms))
/** Answers after 900ms, or fails while `down`. */
function backend() {
  const state = { down: false, calls: 0 }
  const fetcher = async () => {
    const call = ++state.calls
    await new Promise((done) => setTimeout(done, ANSWER))
    if (state.down) throw new Error("down")
    return `answer ${call}`
  }
  return { state, fetcher }
}
const who = (poll: { loading: boolean; polling: boolean }) =>
  poll.loading && poll.polling
    ? "both"
    : poll.loading
      ? "reader"
      : poll.polling
        ? "clock"
        : "nobody"

describe("usePoll", () => {
  const setup = () => {
    const { state, fetcher } = backend()
    const view = renderHook(
      ({ key, every }) =>
        usePoll(fetcher, { key, every, keepPreviousData: true }),
      { initialProps: { key: "a", every: EVERY }, wrapper: StrictMode }
    )
    return { state, ...view, now: () => who(view.result.current) }
  }

  it("the first load is the reader's, the next one the clock's", async () => {
    const { now } = setup()
    expect(now()).toBe("reader")
    await wait(ANSWER)
    expect(now()).toBe("nobody")
    await wait(EVERY - ANSWER)
    expect(now()).toBe("clock")
    await wait(ANSWER)
    expect(now()).toBe("nobody")
  })

  it("a new key and reload are the reader's, also in the middle of a poll", async () => {
    const { now, rerender, result } = setup()
    await wait(EVERY)
    expect(now()).toBe("clock")
    rerender({ key: "b", every: EVERY })
    expect(now()).toBe("reader")
    await wait(ANSWER)
    expect(now()).toBe("nobody")
    await wait(EVERY - ANSWER)
    expect(now()).toBe("clock")
    act(() => result.current.reload())
    expect(now()).toBe("reader")
    await wait(ANSWER)
    expect(now()).toBe("nobody")
  })

  it("a question stays one until its answer, and a failure ends it", async () => {
    const { now, rerender, state } = setup()
    await wait(100)
    rerender({ key: "a", every: 5_000 })
    expect(now()).toBe("reader")
    state.down = true
    await wait(ANSWER)
    expect(now()).toBe("nobody")
    await wait(5_000 - ANSWER)
    expect(now()).toBe("clock")
  })
})

it("useLive: reading the server's old seed again is quiet, a filter is not", async () => {
  const { fetcher } = backend()
  const { result, rerender } = renderHook(
    ({ key }) =>
      useLive(fetcher, { key, initial: "seed", keepPreviousData: true }),
    { initialProps: { key: "all" }, wrapper: StrictMode }
  )
  expect(result.current.data).toBe("seed")
  expect(who(result.current)).toBe("clock")
  await wait(ANSWER)
  rerender({ key: "failed" })
  expect(who(result.current)).toBe("reader")
})
