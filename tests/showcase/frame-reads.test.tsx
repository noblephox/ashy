import { act, fireEvent, render, screen } from "@testing-library/react"
import { notFound, redirect } from "next/navigation"
import { afterEach, describe, expect, it, vi } from "vitest"

import { DemoBell } from "@/app/demo/(ashy)/_components/demo-bell"
import { listNotifications } from "@/app/demo/_lib/store"
import { ApiError, BACKEND_DOWN } from "@/lib/api"
import { orNull } from "@/lib/server-api"

vi.mock("next/navigation", async (real) => ({
  ...(await real<typeof import("next/navigation")>()),
  usePathname: () => "/demo",
}))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("what the frame reads itself", () => {
  it("one read that fails is null and leaves the others alone", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {})
    const reads = await Promise.all([
      orNull(Promise.reject(new ApiError(500, "down"))),
      orNull(Promise.reject(new ApiError(401, "Authentication required."))),
      orNull(Promise.resolve(7)),
    ])
    expect(reads).toEqual([null, null, 7])
    expect(log).toHaveBeenCalledTimes(2)
  })

  it("a redirect and a 404 go through", async () => {
    const signal = (leave: () => never) => orNull((async () => leave())())
    await expect(signal(() => redirect("/login"))).rejects.toThrow()
    await expect(signal(() => notFound())).rejects.toThrow()
  })

  it("the bell asks itself, says why it has nothing, and Retry brings the list", async () => {
    let up = false
    vi.stubGlobal("fetch", async () =>
      up
        ? Response.json(listNotifications())
        : new Response(null, { status: 503 })
    )
    await act(async () => render(<DemoBell initial={null} />))
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Notifications: could not be loaded",
      })
    )
    expect(await screen.findByRole("alert")).toHaveTextContent(
      `Could not load notifications: ${BACKEND_DOWN}`
    )
    up = true
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Retry" }))
    )
    expect(
      await screen.findByText(listNotifications()[0].title)
    ).toBeInTheDocument()
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it("the bell takes the list of the layout's next render", async () => {
    vi.stubGlobal("fetch", async () => new Response(null, { status: 503 }))
    let view!: ReturnType<typeof render>
    await act(async () => {
      view = render(<DemoBell initial={null} />)
    })
    view.rerender(<DemoBell initial={listNotifications()} />)
    expect(
      screen.getByRole("button", { name: /^Notifications: \d+ unread/ })
    ).toBeInTheDocument()
  })
})
