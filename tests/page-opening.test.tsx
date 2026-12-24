import {
  createElement,
  startTransition,
  Suspense,
  use,
  useEffect,
  useState,
} from "react"
import { act, fireEvent, render } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("next/navigation", () => ({ usePathname: () => "/items" }))

import { PageOpening } from "@/components/kit/page-opening"
import nextConfig from "@/next.config"
import { onRouterTransitionStart } from "@/lib/page-opening"

/** Opens a page as Next's router does: the hook and a state that waits, in one transition. */
let open: (href: string, answer: Promise<string>) => void

function Router() {
  const [page, setPage] = useState<string | Promise<string>>("list")
  useEffect(() => {
    open = (href, answer) =>
      startTransition(() => {
        onRouterTransitionStart(href, "push")
        setPage(answer)
      })
  }, [])
  return <p>{typeof page === "string" ? page : use(page)}</p>
}

const setup = () => {
  const view = render(
    <Suspense>
      <PageOpening />
      <Router />
      {["one", "two"].map((id) => (
        <div key={id} className="row-host">
          {createElement("a", {
            href: `/items/${id}`,
            "aria-label": `Open ${id}`,
          })}
        </div>
      ))}
    </Suspense>
  )
  const [one, two] = view.container.querySelectorAll("a")
  return {
    one,
    two,
    phase: () =>
      view.container
        .querySelector("[data-slot=page-opening]")
        ?.getAttribute("data-phase") ?? "idle",
    lit: () =>
      [...view.container.querySelectorAll("[data-opening] a")].map((a) =>
        a.getAttribute("href")
      ),
    said: () => view.container.querySelector("[role=status]")?.textContent,
  }
}
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const never = new Promise<string>(() => {})

describe("PageOpening", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/items")
    vi.useFakeTimers()
  })
  afterEach(() => vi.useRealTimers())

  it("is told by Next of every page that is opened", () => {
    expect(nextConfig.instrumentationClientInject).toContain(
      "./lib/page-opening.ts"
    )
  })

  it("draws after 150ms, lights the pressed row, says it once, and ends with the page", async () => {
    const page = setup()
    let answer: (page: string) => void = () => {}
    const waiting = new Promise<string>((resolve) => (answer = resolve))
    fireEvent.click(page.one)
    await act(async () => open("/items/one", waiting))
    await wait(100)
    expect(page.phase()).toBe("delayed")
    expect(page.lit()).toEqual([])
    await wait(60)
    expect(page.phase()).toBe("visible")
    expect(page.lit()).toEqual(["/items/one"])
    expect(page.said()).toBe("")
    await wait(1000)
    expect(page.said()).toBe("Opening one")
    await act(async () => answer("one"))
    await wait(20)
    expect(page.phase()).toBe("exiting")
    expect(page.lit()).toEqual([])
    await wait(300)
    expect(page.phase()).toBe("idle")
    expect(page.said()).toBe("")
  })

  it("ignores a second press on the same link; another one takes over", async () => {
    const page = setup()
    fireEvent.click(page.one)
    await act(async () => open("/items/one", never))
    await wait(200)
    // fireEvent returns false when the click was cancelled.
    expect(fireEvent.click(page.one)).toBe(false)
    expect(fireEvent.click(page.two)).toBe(true)
    await act(async () => open("/items/two", never))
    expect(page.lit()).toEqual(["/items/two"])
  })

  it("stays still when the list changes on its own page", async () => {
    const page = setup()
    await act(async () => open("/items?page=2", never))
    await wait(400)
    expect(page.phase()).toBe("idle")
  })
})
