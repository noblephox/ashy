import { readFileSync } from "node:fs"
import { join } from "node:path"
import * as React from "react"
import { act, cleanup, render, renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

let mockPathname = "/demo/executions"
let mockSearch = new URLSearchParams()

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => mockPathname,
  useSearchParams: () => mockSearch,
}))

const mockItemsApi = vi.fn()
const mockExecutionsApi = vi.fn()

vi.mock("@/app/demo/_lib/api", () => ({
  demoApi: {
    items: (...args: unknown[]) => mockItemsApi(...args),
    bulkItems: vi.fn(),
  },
}))

vi.mock("@/app/demo/_lib/fleet-api", () => ({
  fleetApi: {
    executions: (...args: unknown[]) => mockExecutionsApi(...args),
    bulkExecutions: vi.fn(),
  },
}))

import { ExecutionsScreen } from "@/app/demo/(ashy)/_components/executions-screen"
import { ItemsScreen } from "@/app/demo/(ashy)/_components/items-screen"
import { ITEM_FILTER_DEFAULTS } from "@/app/demo/_lib/filters"
import { listExecutions } from "@/app/demo/_lib/fleet-store"
import { listItems } from "@/app/demo/_lib/store"
import { AshyProvider } from "@/components/kit/ashy-context"
import { useSearchState } from "@/hooks/use-search-state"
import { resolveLegacySort } from "@/lib/sort-url"

function setMockLocation(pathname: string, search: string, hash = "") {
  mockPathname = pathname
  mockSearch = new URLSearchParams(search)
  window.history.replaceState(
    null,
    "",
    `${pathname}${search ? `?${search.replace(/^\?/, "")}` : ""}${hash}`
  )
}

afterEach(() => {
  cleanup()
  mockItemsApi.mockReset()
  mockExecutionsApi.mockReset()
})

describe("resolveLegacySort (C1-7)", () => {
  it("maps legacy sort+dir pairs into signed tokens and handles omitted sort defaults", () => {
    // /demo/executions default: -firedAt
    expect(resolveLegacySort("records", "desc", "-firedAt")).toBe("-records")
    expect(resolveLegacySort("records", "asc", "-firedAt")).toBe("records")
    expect(resolveLegacySort("firedAt", "desc", "-firedAt")).toBe("-firedAt")
    expect(resolveLegacySort("firedAt", "asc", "-firedAt")).toBe("firedAt")
    expect(resolveLegacySort(undefined, "asc", "-firedAt")).toBe("firedAt")
    expect(resolveLegacySort(undefined, "desc", "-firedAt")).toBe("-firedAt")
    expect(resolveLegacySort("", "asc", "-firedAt")).toBe("firedAt")

    // /demo/items default: name
    expect(resolveLegacySort("name", "desc", "name")).toBe("-name")
    expect(resolveLegacySort("name", "asc", "name")).toBe("name")
    expect(resolveLegacySort("throughput", "desc", "name")).toBe("-throughput")
    expect(resolveLegacySort("throughput", "asc", "name")).toBe("throughput")
    expect(resolveLegacySort(undefined, "desc", "name")).toBe("-name")
    expect(resolveLegacySort(undefined, "asc", "name")).toBe("name")

    // Already signed, none, case-insensitive dir, invalid/missing dir
    expect(resolveLegacySort("-records", "desc", "-firedAt")).toBe("-records")
    expect(resolveLegacySort("-records", "asc", "-firedAt")).toBe("-records")
    expect(resolveLegacySort("none", "desc", "-firedAt")).toBe("none")
    expect(resolveLegacySort("records", "DESC", "-firedAt")).toBe("-records")
    expect(resolveLegacySort("records", "bogus", "-firedAt")).toBe("records")
    expect(resolveLegacySort("records", undefined, "-firedAt")).toBe("records")
    expect(resolveLegacySort(undefined, undefined, "-firedAt")).toBe("-firedAt")
  })
})

describe("useSearchState legacySortDir (C1-7)", () => {
  it("resolves ?sort=records&dir=desc immediately and rewrites URL once with replaceState", () => {
    setMockLocation("/demo/executions", "sort=records&dir=desc&q=billing", "#top")
    window.history.replaceState(
      { __kitLeaveGuard: true },
      "",
      "/demo/executions?sort=records&dir=desc&q=billing#top"
    )
    const historyLengthBefore = window.history.length
    const replaceSpy = vi.spyOn(window.history, "replaceState")
    const pushSpy = vi.spyOn(window.history, "pushState")

    const { result, rerender } = renderHook(() =>
      useSearchState(
        { q: "", filter: "", sort: "-firedAt", page: "1" },
        { legacySortDir: true }
      )
    )

    // Resolved immediately on initial render and rewritten via replaceState (no pushState)
    expect(result.current[0].sort).toBe("-records")
    expect(result.current[0].q).toBe("billing")
    expect(window.location.search).toBe("?sort=-records&q=billing")
    expect(window.location.hash).toBe("#top")
    expect(window.history.state).toEqual({ __kitLeaveGuard: true })
    expect(window.history.length).toBe(historyLengthBefore)
    expect(replaceSpy).toHaveBeenCalledTimes(1)
    expect(pushSpy).not.toHaveBeenCalled()

    // Even before Next syncs useSearchParams, clicking sort writes cleanly without dir
    act(() => result.current[1]({ sort: "records", page: "1" }))
    expect(result.current[0].sort).toBe("records")
    expect(window.location.search).toBe("?sort=records&q=billing")

    // Once Next catches up with the rewritten URL, value stays stable
    mockSearch = new URLSearchParams("sort=records&q=billing")
    rerender()
    expect(result.current[0].sort).toBe("records")

    replaceSpy.mockRestore()
    pushSpy.mockRestore()
  })

  it("drops both sort and dir when legacy params resolve to the default sort", () => {
    setMockLocation("/demo/executions", "sort=firedAt&dir=desc")
    const { result } = renderHook(() =>
      useSearchState(
        { q: "", filter: "", sort: "-firedAt", page: "1" },
        { legacySortDir: true }
      )
    )
    expect(result.current[0].sort).toBe("-firedAt")
    expect(window.location.pathname).toBe("/demo/executions")
    expect(window.location.search).toBe("")
  })

  it("handles omitted sort with ?dir=asc on default-desc screens and ?dir=desc on default-asc screens", () => {
    setMockLocation("/demo/executions", "dir=asc")
    const execHook = renderHook(() =>
      useSearchState(
        { q: "", filter: "", sort: "-firedAt", page: "1" },
        { legacySortDir: true }
      )
    )
    expect(execHook.result.current[0].sort).toBe("firedAt")
    expect(window.location.search).toBe("?sort=firedAt")

    setMockLocation("/demo/items", "dir=desc")
    const itemsHook = renderHook(() =>
      useSearchState(ITEM_FILTER_DEFAULTS, { legacySortDir: true })
    )
    expect(itemsHook.result.current[0].sort).toBe("-name")
    expect(window.location.search).toBe("?sort=-name")
  })

  it("does not touch dir when legacySortDir is not enabled", () => {
    setMockLocation("/demo/activity", "sort=at&dir=desc")
    const replaceSpy = vi.spyOn(window.history, "replaceState")
    const { result } = renderHook(() =>
      useSearchState({ sort: "-at", page: "1" })
    )
    expect(result.current[0].sort).toBe("at")
    expect(window.location.search).toBe("?sort=at&dir=desc")
    expect(replaceSpy).not.toHaveBeenCalled()
    replaceSpy.mockRestore()
  })
})

describe("ItemsScreen and ExecutionsScreen legacy sort hydration (C1-7)", () => {
  it("ItemsScreen honors ?sort=name&dir=desc without refetching ascending and rewrites to ?sort=-name", () => {
    setMockLocation("/demo/items", "sort=name&dir=desc")
    const sortToken = resolveLegacySort("name", "desc", "name")
    const initial = listItems({ sort: sortToken, page: 1, pageSize: 20 })
    const initialQueryKey = `||||||||${sortToken}|1|${initial.pageSize}`

    const { container } = render(
      <AshyProvider now="2026-12-05T12:00:00Z">
        <ItemsScreen initial={initial} initialQueryKey={initialQueryKey} />
      </AshyProvider>
    )

    // No spurious client refetch flipping descending -> ascending
    expect(mockItemsApi).not.toHaveBeenCalled()
    // Table header reflects descending sort
    const nameHead = Array.from(container.querySelectorAll("thead th")).find(
      (th) => th.textContent?.includes("Name")
    )
    expect(nameHead?.getAttribute("aria-sort")).toBe("descending")
    // URL rewritten in place without dir
    expect(window.location.search).toBe("?sort=-name")
  })

  it("ExecutionsScreen honors ?sort=records&dir=desc without refetching ascending and rewrites to ?sort=-records", () => {
    setMockLocation("/demo/executions", "sort=records&dir=desc")
    const sortToken = resolveLegacySort("records", "desc", "-firedAt")
    const initial = listExecutions({ sort: sortToken, page: 1, pageSize: 20 })
    const initialQueryKey = `||${sortToken}|1|${initial.pageSize}`

    const { container } = render(
      <AshyProvider now="2026-12-05T12:00:00Z">
        <ExecutionsScreen
          initial={initial}
          groupOptions={[]}
          checkOptions={[]}
          initialQueryKey={initialQueryKey}
        />
      </AshyProvider>
    )

    // No spurious client refetch flipping descending -> ascending
    expect(mockExecutionsApi).not.toHaveBeenCalled()
    // Table header reflects descending sort
    const recordsHead = Array.from(container.querySelectorAll("thead th")).find(
      (th) => th.textContent?.includes("Records")
    )
    expect(recordsHead?.getAttribute("aria-sort")).toBe("descending")
    // URL rewritten in place without dir
    expect(window.location.search).toBe("?sort=-records")
  })

  it("both migrated screens and their SSR pages use the shared legacy sort helper", () => {
    const root = process.cwd()
    for (const pagePath of [
      "app/demo/(ashy)/items/(list)/page.tsx",
      "app/demo/(ashy)/executions/(list)/page.tsx",
    ]) {
      const src = readFileSync(join(root, pagePath), "utf8")
      expect(src).toContain("resolveLegacySort")
    }
    for (const screenPath of [
      "app/demo/(ashy)/_components/items-screen.tsx",
      "app/demo/(ashy)/_components/executions-screen.tsx",
    ]) {
      const src = readFileSync(join(root, screenPath), "utf8")
      expect(src).toContain("legacySortDir: true")
    }
  })
})
