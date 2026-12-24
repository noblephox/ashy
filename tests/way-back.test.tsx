import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const replace = vi.fn()
const refresh = vi.fn()
let path = "/items/7"
vi.mock("next/navigation", () => ({
  usePathname: () => path,
  useRouter: () => ({ replace, refresh }),
  useSearchParams: () => new URLSearchParams(),
}))

import { useWayBack } from "@/components/kit/nav-trail"
import { clearTrail, recordTrailVisit } from "@/lib/nav-trail"

const LIST = { href: "/items", label: "Items" }
const visit = (...urls: string[]) => {
  for (const url of urls) {
    path = url.split("?")[0]
    window.history.replaceState(null, "", url)
    recordTrailVisit(path, url)
  }
  return renderHook(() => useWayBack(LIST)).result
}

describe("useWayBack", () => {
  beforeEach(() => {
    clearTrail()
    replace.mockClear()
  })

  it("leads to the list as it was left, and goes there after a delete", () => {
    const back = visit("/items?status=active&page=2", "/items/7")
    expect(back.current.href).toBe("/items?status=active&page=2")
    expect(back.current.label).toBe("Items")
    act(() => back.current.leave())
    expect(replace).toHaveBeenCalledWith("/items?status=active&page=2", {
      scroll: false,
    })
  })

  it("never goes to a page of what was deleted", () => {
    const back = visit("/items?q=a", "/items/7/edit", "/rules", "/items/7")
    // The back link may name any page; the way out after a delete may not.
    act(() => back.current.leave())
    expect(replace.mock.calls[0][0]).toBe("/rules")
    replace.mockClear()
    clearTrail()
    const form = visit(
      "/items?q=a",
      "/items/8",
      "/items/8/edit",
      "/items/7/edit",
      "/items/7"
    )
    act(() => form.current.leave())
    expect(replace.mock.calls[0][0]).toBe("/items/8/edit")
  })

  it("is the parent list when the page was opened directly", () => {
    expect(visit("/items/7").current.href).toBe("/items")
  })
})
