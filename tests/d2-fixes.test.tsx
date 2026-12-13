import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

let mockPathname = "/demo/items"
let mockSearch = new URLSearchParams()

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
  }),
  usePathname: () => mockPathname,
  useSearchParams: () => mockSearch,
}))

import {
  PREVIEW_ONLY_MESSAGE,
  PreviewButton,
  previewOnly,
} from "@/components/docs/preview-only"
import { ButtonsExample } from "@/components/examples/buttons"
import { MenusExample } from "@/components/examples/menus"
import { EmptyExample, ErrorExample } from "@/components/examples/states"
import { TooltipProvider } from "@/components/ui/tooltip"
import { toast } from "@/components/ui/toast"
import {
  filterResetDefaults,
  useSearchState,
} from "@/hooks/use-search-state"

function setMockLocation(pathname: string, qs = "") {
  mockPathname = pathname
  mockSearch = new URLSearchParams(qs)
  const url = qs ? `${pathname}?${qs}` : pathname
  window.history.replaceState(null, "", url)
}

describe("D2-7: filter Reset keeps ?sort=", () => {
  beforeEach(() => {
    setMockLocation("/demo/items")
  })

  it("filterResetDefaults omits sort and any extra kept keys", () => {
    const defaults = {
      q: "",
      status: "",
      scope: "all",
      tab: "heatmap",
      sort: "-at",
      page: "1",
    }
    expect(filterResetDefaults(defaults)).toEqual({
      q: "",
      status: "",
      scope: "all",
      tab: "heatmap",
      page: "1",
    })
    expect(filterResetDefaults(defaults, ["tab"])).toEqual({
      q: "",
      status: "",
      scope: "all",
      page: "1",
    })
  })

  it("useSearchState resetFilters clears search, filters and page while preserving sort", () => {
    setMockLocation("/demo/items", "q=sync&status=failed&sort=-name&page=3")
    const { result } = renderHook(() =>
      useSearchState({
        q: "",
        status: "",
        sort: "name",
        page: "1",
      })
    )

    act(() => result.current[2]())

    expect(window.location.search).toBe("?sort=-name")
    expect(result.current[0]).toEqual({
      q: "",
      status: "",
      sort: "-name",
      page: "1",
    })
  })

  it("useSearchState resetFilters preserves prefixed sort and sibling table params", () => {
    setMockLocation(
      "/demo/system",
      "ev_q=sync&ev_severity=error&ev_sort=region&ev_page=2&aud_sort=actor"
    )
    const { result } = renderHook(() =>
      useSearchState(
        { q: "", severity: "", sort: "-at", page: "1" },
        { prefix: "ev_" }
      )
    )

    act(() => result.current[2]())

    expect(window.location.search).toBe("?ev_sort=region&aud_sort=actor")
    expect(result.current[0]).toEqual({
      q: "",
      severity: "",
      sort: "region",
      page: "1",
    })
  })
})

describe("D2-8: docs example buttons raise the shared Preview only toast", () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it("previewOnly and PreviewButton raise the shared toast wording", () => {
    const addSpy = vi.spyOn(toast, "add")
    previewOnly()
    expect(addSpy).toHaveBeenCalledWith({
      title: PREVIEW_ONLY_MESSAGE,
      type: "info",
    })

    addSpy.mockClear()
    render(<PreviewButton variant="outline">Pause</PreviewButton>)
    fireEvent.click(screen.getByRole("button", { name: "Pause" }))
    expect(addSpy).toHaveBeenCalledWith({
      title: "Preview only",
      type: "info",
    })
  })

  it("ButtonsExample non-wired buttons raise Preview only toast", () => {
    const addSpy = vi.spyOn(toast, "add")
    render(
      <TooltipProvider>
        <ButtonsExample />
      </TooltipProvider>
    )

    for (const name of ["New item", "Pause", "Resume", "Sync"]) {
      addSpy.mockClear()
      fireEvent.click(screen.getByRole("button", { name }))
      expect(addSpy).toHaveBeenCalledWith({
        title: "Preview only",
        type: "info",
      })
    }

    // Both icon and text "Delete item" buttons trigger the toast.
    for (const btn of screen.getAllByRole("button", { name: "Delete item" })) {
      addSpy.mockClear()
      fireEvent.click(btn)
      expect(addSpy).toHaveBeenCalledWith({
        title: "Preview only",
        type: "info",
      })
    }
  })

  it("MenusExample Pause, Edit, and Delete item raise Preview only toast", async () => {
    const addSpy = vi.spyOn(toast, "add")
    render(
      <TooltipProvider>
        <MenusExample />
      </TooltipProvider>
    )

    for (const label of [/^Pause$/, /^Edit/, /^Delete item$/]) {
      addSpy.mockClear()
      fireEvent.click(
        screen.getByRole("button", { name: "Actions for invoice-dispatcher" })
      )
      const item = await waitFor(() =>
        screen.getByRole("menuitem", { name: label })
      )
      fireEvent.click(item)
      expect(addSpy).toHaveBeenCalledWith({
        title: "Preview only",
        type: "info",
      })
    }
  })

  it("EmptyExample New item and ErrorExample Retry raise Preview only toast", () => {
    const addSpy = vi.spyOn(toast, "add")
    const emptyView = render(<EmptyExample />)
    fireEvent.click(screen.getByRole("button", { name: "New item" }))
    expect(addSpy).toHaveBeenCalledWith({
      title: "Preview only",
      type: "info",
    })
    emptyView.unmount()

    addSpy.mockClear()
    render(<ErrorExample />)
    fireEvent.click(screen.getByRole("button", { name: "Retry" }))
    expect(addSpy).toHaveBeenCalledWith({
      title: "Preview only",
      type: "info",
    })
  })
})
