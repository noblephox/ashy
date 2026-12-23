import { readFileSync } from "node:fs"
import path from "node:path"
import * as React from "react"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
  }),
  usePathname: () => "/ops/queues",
  useSearchParams: () => new URLSearchParams(),
}))

import { CommandPalette } from "@/components/kit/command-palette"
import CommandPaletteBody from "@/components/kit/command-palette-body"
import { NotificationsBell } from "@/components/kit/notifications-bell"
import { Segmented } from "@/components/kit/segmented"
import { SidebarAutoCollapse } from "@/components/kit/sidebar-auto-collapse"
import { ThemeSwitcher } from "@/components/kit/theme-switcher"
import { ThemeProvider } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sidebar,
  SidebarContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { TooltipProvider } from "@/components/ui/tooltip"
import { DEFAULT_THEME } from "@/lib/themes"

const originalMatchMedia = window.matchMedia
const originalScrollIntoView = Element.prototype.scrollIntoView

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

type MqlController = {
  setWidth: (width: number) => void
}

function installViewportMock(initialWidth: number): MqlController {
  let width = initialWidth
  const listeners = new Set<{
    query: string
    mql: MediaQueryList
    cb: (event: MediaQueryListEvent) => void
  }>()

  const evaluate = (query: string) => {
    const maxMatch = query.match(/max-width:\s*(\d+)px/)
    if (maxMatch) return width <= Number(maxMatch[1])
    const minMatch = query.match(/min-width:\s*(\d+)px/)
    if (minMatch) return width >= Number(minMatch[1])
    return false
  }

  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  })

  window.matchMedia = vi.fn().mockImplementation((query: string) => {
    const mql: MediaQueryList = {
      get matches() {
        return evaluate(query)
      },
      media: query,
      onchange: null,
      addEventListener: (
        _type: string,
        cb: EventListenerOrEventListenerObject
      ) => {
        if (typeof cb === "function") {
          listeners.add({
            query,
            mql,
            cb: cb as (event: MediaQueryListEvent) => void,
          })
        }
      },
      removeEventListener: (
        _type: string,
        cb: EventListenerOrEventListenerObject
      ) => {
        for (const entry of listeners) {
          if (entry.cb === cb && entry.mql === mql) listeners.delete(entry)
        }
      },
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }
    return mql
  })

  return {
    setWidth(next: number) {
      const prev = new Map<MediaQueryList, boolean>()
      for (const entry of listeners) {
        prev.set(entry.mql, evaluate(entry.query))
      }
      width = next
      Object.defineProperty(window, "innerWidth", {
        configurable: true,
        writable: true,
        value: width,
      })
      for (const entry of listeners) {
        const after = evaluate(entry.query)
        if (prev.get(entry.mql) !== after) {
          entry.cb({
            matches: after,
            media: entry.query,
          } as MediaQueryListEvent)
        }
      }
    },
  }
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  window.matchMedia = originalMatchMedia
  Element.prototype.scrollIntoView = originalScrollIntoView
  document.cookie = "sidebar_state=; path=/; max-age=0"
  delete document.documentElement.dataset.sidebarAutoFold
  delete document.documentElement.dataset.sidebarInstant
  delete document.documentElement.dataset.theme
  delete document.documentElement.dataset.gray
  window.localStorage.clear()
})

describe("r2/P5 regression guards", () => {
  it("P5-1: collapsed offcanvas sidebar marks its container inert/aria-hidden and disables rail tooltips, while icon rail stays focusable", () => {
    installViewportMock(1440)

    const { container, rerender } = render(
      <TooltipProvider delay={0}>
        <SidebarProvider defaultOpen={false}>
          <Sidebar collapsible="offcanvas">
            <SidebarContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    tooltip="Overview"
                    render={<a href="#overview" />}
                  >
                    <span>Overview</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarContent>
          </Sidebar>
          <SidebarTrigger />
        </SidebarProvider>
      </TooltipProvider>
    )

    const offcanvasContainer = container.querySelector<HTMLElement>(
      '[data-slot="sidebar-container"]'
    )!
    expect(offcanvasContainer.hasAttribute("inert")).toBe(true)
    expect(offcanvasContainer.getAttribute("aria-hidden")).toBe("true")

    const link = offcanvasContainer.querySelector<HTMLElement>("a")!
    fireEvent.focus(link)
    expect(document.querySelector('[data-slot="tooltip-content"]')).toBeNull()

    // Expanding clears inert and aria-hidden.
    fireEvent.click(screen.getByRole("button", { name: "Toggle Sidebar" }))
    expect(offcanvasContainer.hasAttribute("inert")).toBe(false)
    expect(offcanvasContainer.getAttribute("aria-hidden")).toBeNull()

    // Collapsed icon rail stays interactive (not inert, not aria-hidden).
    rerender(
      <TooltipProvider delay={0}>
        <SidebarProvider defaultOpen={false}>
          <Sidebar collapsible="icon">
            <SidebarContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    tooltip="Overview"
                    render={<a href="#overview" />}
                  >
                    <span>Overview</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarContent>
          </Sidebar>
          <SidebarTrigger />
        </SidebarProvider>
      </TooltipProvider>
    )
    // Collapse back to icon rail (provider keeps internal state open from click above).
    fireEvent.click(screen.getByRole("button", { name: "Toggle Sidebar" }))
    const iconContainer = container.querySelector<HTMLElement>(
      '[data-slot="sidebar-container"]'
    )!
    expect(iconContainer.hasAttribute("inert")).toBe(false)
    expect(iconContainer.getAttribute("aria-hidden")).toBeNull()
  })

  it("P5-2: SidebarAutoCollapse preserves manual expand/collapse toggles across the 1280px boundary while still auto-restoring untouched folds", () => {
    function Probe() {
      const { open, toggleSidebar } = useSidebar()
      return (
        <div>
          <span data-testid="sidebar-open">{String(open)}</span>
          <button type="button" onClick={toggleSidebar}>
            Toggle
          </button>
        </div>
      )
    }

    // Repro 1: manual collapse at 1440 -> resize 1024 -> manual expand -> resize 1440 stays expanded.
    const vp1 = installViewportMock(1440)
    render(
      <SidebarProvider defaultOpen>
        <SidebarAutoCollapse />
        <Probe />
      </SidebarProvider>
    )
    expect(screen.getByTestId("sidebar-open")).toHaveTextContent("true")

    fireEvent.click(screen.getByRole("button", { name: "Toggle" }))
    expect(screen.getByTestId("sidebar-open")).toHaveTextContent("false")
    expect(document.cookie).toContain("sidebar_state=false")

    act(() => vp1.setWidth(1024))
    expect(screen.getByTestId("sidebar-open")).toHaveTextContent("false")

    fireEvent.click(screen.getByRole("button", { name: "Toggle" }))
    expect(screen.getByTestId("sidebar-open")).toHaveTextContent("true")
    expect(document.cookie).toContain("sidebar_state=true")

    act(() => vp1.setWidth(1440))
    expect(screen.getByTestId("sidebar-open")).toHaveTextContent("true")
    expect(document.cookie).toContain("sidebar_state=true")

    cleanup()

    // Repro 2: auto-collapse at 1024 -> manual expand -> manual collapse -> resize 1440 stays collapsed.
    const vp2 = installViewportMock(1440)
    render(
      <SidebarProvider defaultOpen>
        <SidebarAutoCollapse />
        <Probe />
      </SidebarProvider>
    )
    act(() => vp2.setWidth(1024))
    expect(screen.getByTestId("sidebar-open")).toHaveTextContent("false")
    expect(document.cookie).toContain("sidebar_state=true")

    fireEvent.click(screen.getByRole("button", { name: "Toggle" }))
    expect(screen.getByTestId("sidebar-open")).toHaveTextContent("true")
    fireEvent.click(screen.getByRole("button", { name: "Toggle" }))
    expect(screen.getByTestId("sidebar-open")).toHaveTextContent("false")
    expect(document.cookie).toContain("sidebar_state=false")

    act(() => vp2.setWidth(1440))
    expect(screen.getByTestId("sidebar-open")).toHaveTextContent("false")
    expect(document.cookie).toContain("sidebar_state=false")

    cleanup()

    // Untouched auto-collapse still restores when growing back above 1280px.
    const vp3 = installViewportMock(1440)
    render(
      <SidebarProvider defaultOpen>
        <SidebarAutoCollapse />
        <Probe />
      </SidebarProvider>
    )
    act(() => vp3.setWidth(1024))
    expect(screen.getByTestId("sidebar-open")).toHaveTextContent("false")
    act(() => vp3.setWidth(1440))
    expect(screen.getByTestId("sidebar-open")).toHaveTextContent("true")
  })

  it("SidebarAutoCollapse keeps the pre-paint fold mark until its frame, also when StrictMode runs the effect twice", () => {
    installViewportMock(1024)
    const root = document.documentElement
    const frames: FrameRequestCallback[] = []
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) =>
      frames.push(cb)
    )
    root.dataset.sidebarAutoFold = "1"
    try {
      render(
        <React.StrictMode>
          <SidebarProvider defaultOpen>
            <SidebarAutoCollapse />
          </SidebarProvider>
        </React.StrictMode>
      )
      expect(root.dataset.sidebarAutoFold).toBe("1")
      act(() => {
        while (frames.length) frames.shift()!(0)
      })
      expect(root.dataset.sidebarAutoFold).toBeUndefined()
    } finally {
      delete root.dataset.sidebarAutoFold
      delete root.dataset.sidebarInstant
    }
  })

  it("P5-4: Segmented scrolls keyboard-selected options into view on overflowing tracks", () => {
    const scrollSpy = vi.fn()
    Element.prototype.scrollIntoView = scrollSpy
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      cb(0)
      return 1
    })

    function Harness() {
      const [val, setVal] = React.useState("normal")
      return (
        <Segmented
          label="List state"
          value={val}
          onChange={setVal}
          options={[
            { value: "normal", label: "Normal" },
            { value: "empty", label: "Empty" },
            { value: "refreshing", label: "Refreshing" },
          ]}
        />
      )
    }

    render(<Harness />)
    const normal = screen.getByRole("radio", { name: "Normal" })
    const refreshing = screen.getByRole("radio", { name: "Refreshing" })
    normal.focus()

    fireEvent.keyDown(normal, { key: "End" })
    expect(document.activeElement).toBe(refreshing)
    expect(scrollSpy).toHaveBeenCalledWith({
      inline: "nearest",
      block: "nearest",
    })
  })

  it("P5-5 & P5-6: feedback and navigation docs match rendered NotificationsBell, Tabs, autoCollapse, BreadcrumbLink, and ThemeToggle behavior", () => {
    const feedbackDoc = readFileSync(
      path.join(process.cwd(), "app/(docs)/components/feedback/page.tsx"),
      "utf8"
    )
    expect(feedbackDoc).not.toContain("numeric badge on the trigger")
    expect(feedbackDoc).not.toContain("an Open button to where the change is")
    expect(feedbackDoc).toContain("unread dot on the trigger")

    const navDoc = readFileSync(
      path.join(process.cwd(), "app/(docs)/components/navigation/page.tsx"),
      "utf8"
    )
    expect(navDoc).not.toContain("between md and lg")
    expect(navDoc).toContain("between md and xl")
    expect(navDoc).not.toContain("ghost-button links (a surface on")
    expect(navDoc).toContain("muted links that brighten on")
    expect(navDoc).not.toContain("compact light/dark")
    expect(navDoc).toContain("Move focus inside horizontal Tabs")
  })

  it("P5-7: ThemeSwitcher trigger aria-label uses visible mode names (Light, Dark)", () => {
    installViewportMock(1440)
    render(
      <ThemeProvider initialTheme={DEFAULT_THEME}>
        <TooltipProvider>
          <ThemeSwitcher />
        </TooltipProvider>
      </ThemeProvider>
    )

    const trigger = screen.getByRole("button", { name: /^Appearance/ })
    expect(trigger).toHaveAccessibleName("Appearance (Ash, Light)")

    fireEvent.click(trigger)
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }))
    expect(trigger).toHaveAccessibleName("Appearance (Ash, Dark)")

    fireEvent.click(screen.getByRole("radio", { name: "Light" }))
    expect(trigger).toHaveAccessibleName("Appearance (Ash, Light)")
  })

  it("P5-8: the selected tab fills itself (no sliding indicator to hand off to after hydration) on a raised rail", () => {
    render(
      <Tabs defaultValue="a">
        <TabsList>
          <TabsTrigger value="a">Alpha</TabsTrigger>
          <TabsTrigger value="b">Beta</TabsTrigger>
        </TabsList>
        <TabsContent value="a">Panel A</TabsContent>
        <TabsContent value="b">Panel B</TabsContent>
      </Tabs>
    )

    const trigger = screen.getByRole("tab", { name: "Alpha" })
    const cls = trigger.className
    // Only the selected tab has a fill; hover only brightens the text.
    expect(cls.split(/\s+/)).toContain("data-active:bg-segment-pill")
    expect(cls).not.toMatch(/(^|\s)\S*hover:bg-/)
    expect(document.querySelector('[data-slot="tabs-indicator"]')).toBeNull()
    const list = document.querySelector<HTMLElement>('[data-slot="tabs-list"]')!
    expect(list.className.split(/\s+/)).toContain("bg-segment-track")
    expect(cls).not.toContain("shadow")
  })

  it("P5-9: Tabs and ToggleGroup forward orientation to Base UI so vertical ArrowUp/ArrowDown navigation works", async () => {
    render(
      <div>
        <Tabs orientation="vertical" defaultValue="a">
          <TabsList>
            <TabsTrigger value="a">Tab A</TabsTrigger>
            <TabsTrigger value="b">Tab B</TabsTrigger>
            <TabsTrigger value="c">Tab C</TabsTrigger>
          </TabsList>
          <TabsContent value="a">Panel A</TabsContent>
          <TabsContent value="b">Panel B</TabsContent>
          <TabsContent value="c">Panel C</TabsContent>
        </Tabs>

        <ToggleGroup orientation="vertical" defaultValue={["one"]}>
          <ToggleGroupItem value="one">One</ToggleGroupItem>
          <ToggleGroupItem value="two">Two</ToggleGroupItem>
          <ToggleGroupItem value="three">Three</ToggleGroupItem>
        </ToggleGroup>
      </div>
    )

    const tablist = screen.getByRole("tablist")
    expect(tablist).toHaveAttribute("aria-orientation", "vertical")

    const tabA = screen.getByRole("tab", { name: "Tab A" })
    const tabB = screen.getByRole("tab", { name: "Tab B" })
    tabA.focus()
    fireEvent.keyDown(tabA, { key: "ArrowRight" })
    await act(async () => {})
    expect(document.activeElement).toBe(tabA)
    fireEvent.keyDown(tabA, { key: "ArrowDown" })
    await act(async () => {})
    expect(document.activeElement).toBe(tabB)
    fireEvent.keyDown(tabB, { key: "ArrowUp" })
    await act(async () => {})
    expect(document.activeElement).toBe(tabA)

    const itemOne = screen.getByRole("button", { name: "One" })
    const itemTwo = screen.getByRole("button", { name: "Two" })
    itemOne.focus()
    fireEvent.keyDown(itemOne, { key: "ArrowRight" })
    await act(async () => {})
    expect(document.activeElement).toBe(itemOne)
    fireEvent.keyDown(itemOne, { key: "ArrowDown" })
    await act(async () => {})
    expect(document.activeElement).toBe(itemTwo)
    fireEvent.keyDown(itemTwo, { key: "ArrowUp" })
    await act(async () => {})
    expect(document.activeElement).toBe(itemOne)
  })

  it("P5-12: Segmented scrolls clicked options into view on overflowing tracks", () => {
    const scrollSpy = vi.fn()
    Element.prototype.scrollIntoView = scrollSpy

    function Harness() {
      const [val, setVal] = React.useState("normal")
      return (
        <Segmented
          label="Lab fixture"
          value={val}
          onChange={setVal}
          options={[
            { value: "normal", label: "Normal" },
            { value: "legacy", label: "Legacy CSS" },
          ]}
        />
      )
    }

    render(<Harness />)
    const legacy = screen.getByRole("radio", { name: "Legacy CSS" })
    fireEvent.click(legacy)
    expect(legacy).toHaveAttribute("aria-checked", "true")
    expect(scrollSpy).toHaveBeenCalledTimes(1)
    expect(scrollSpy.mock.instances[0]).toBe(legacy)
    expect(scrollSpy).toHaveBeenCalledWith({
      inline: "nearest",
      block: "nearest",
    })
  })

  it("P5-13 & P5-14: mobile Cmd+B dismisses open popovers, menus, and selects and returns focus cleanly on Sheet close", () => {
    installViewportMock(390)

    render(
      <ThemeProvider>
        <TooltipProvider>
          <SidebarProvider>
            <SidebarTrigger />
            <Sidebar>
              <SidebarContent>Nav</SidebarContent>
            </Sidebar>
            <div data-slot="shell-actions">
              <CommandPalette nav={[]} />
              <NotificationsBell items={[]} unread={0} />
              <ThemeSwitcher />
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button>Open Menu</Button>} />
              <DropdownMenuContent>
                <DropdownMenuItem>Edit</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Select defaultValue="a">
              <SelectTrigger aria-label="Metric">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="a">Alpha</SelectItem>
                <SelectItem value="b">Beta</SelectItem>
              </SelectContent>
            </Select>
            <Popover>
              <PopoverTrigger render={<Button>Columns</Button>} />
              <PopoverContent>Column options</PopoverContent>
            </Popover>
          </SidebarProvider>
        </TooltipProvider>
      </ThemeProvider>
    )

    const sheetSel =
      '[data-slot="sheet-content"][data-sidebar="sidebar"][data-mobile="true"][data-open]'

    // ThemeSwitcher + mobile Cmd+B
    const appearanceBtn = screen.getByRole("button", { name: /^Appearance/ })
    fireEvent.click(appearanceBtn)
    expect(
      document.querySelector(
        '[data-slot="popover-content"][aria-label="Appearance"]'
      )
    ).not.toBeNull()
    screen.getByRole("radio", { name: "Dark" }).focus()
    fireEvent.keyDown(window, { key: "b", metaKey: true })
    expect(document.querySelector(sheetSel)).not.toBeNull()
    expect(
      document.querySelector(
        '[data-slot="popover-content"][aria-label="Appearance"]'
      )
    ).toBeNull()
    fireEvent.keyDown(window, { key: "b", metaKey: true })
    expect(document.querySelector(sheetSel)).toBeNull()
    expect(
      document.querySelector(
        '[data-slot="popover-content"][aria-label="Appearance"]'
      )
    ).toBeNull()

    // NotificationsBell + mobile Cmd+B
    fireEvent.click(screen.getByRole("button", { name: /^Notifications/ }))
    expect(
      document.querySelector(
        '[data-slot="popover-content"][aria-label="Notifications"]'
      )
    ).not.toBeNull()
    fireEvent.keyDown(window, { key: "b", metaKey: true })
    expect(document.querySelector(sheetSel)).not.toBeNull()
    expect(
      document.querySelector(
        '[data-slot="popover-content"][aria-label="Notifications"]'
      )
    ).toBeNull()
    fireEvent.keyDown(window, { key: "b", metaKey: true })

    // DropdownMenu + mobile Cmd+B
    fireEvent.click(screen.getByRole("button", { name: "Open Menu" }))
    expect(
      document.querySelector('[data-slot="dropdown-menu-content"]')
    ).not.toBeNull()
    fireEvent.keyDown(window, { key: "b", metaKey: true })
    expect(document.querySelector(sheetSel)).not.toBeNull()
    expect(
      document.querySelector('[data-slot="dropdown-menu-content"]')
    ).toBeNull()
    fireEvent.keyDown(window, { key: "b", metaKey: true })

    // Select + mobile Cmd+B
    fireEvent.click(screen.getByRole("combobox", { name: "Metric" }))
    expect(
      document.querySelector('[data-slot="select-content"]')
    ).not.toBeNull()
    fireEvent.keyDown(window, { key: "b", metaKey: true })
    expect(document.querySelector(sheetSel)).not.toBeNull()
    expect(document.querySelector('[data-slot="select-content"]')).toBeNull()
    fireEvent.keyDown(window, { key: "b", metaKey: true })

    // Generic Popover + mobile Cmd+B
    fireEvent.click(screen.getByRole("button", { name: "Columns" }))
    expect(
      document.querySelector('[data-slot="popover-content"]')
    ).not.toBeNull()
    fireEvent.keyDown(window, { key: "b", metaKey: true })
    expect(document.querySelector(sheetSel)).not.toBeNull()
    expect(document.querySelector('[data-slot="popover-content"]')).toBeNull()
    fireEvent.keyDown(window, { key: "b", metaKey: true })
  })

  it("P5-15: CommandPaletteBody flattens NavItem.children (NavSubItem) routes instead of listing the non-link parent trigger", () => {
    installViewportMock(1440)
    const navWithChildren = [
      {
        label: "Operations",
        items: [
          {
            href: "/ops",
            label: "Operations",
            children: [
              { href: "/ops/queues", label: "Queues" },
              { href: "/ops/workers", label: "Workers" },
            ],
          },
          { href: "/settings", label: "Settings" },
        ],
      },
    ]

    render(
      <ThemeProvider>
        <TooltipProvider>
          <CommandPaletteBody nav={navWithChildren} open onClose={() => {}} />
        </TooltipProvider>
      </ThemeProvider>
    )

    const navValues = Array.from(document.querySelectorAll("[cmdk-item]"))
      .map((el) => el.getAttribute("data-value"))
      .filter((v): v is string => Boolean(v?.startsWith("nav:")))

    expect(navValues).toContain("nav:/ops/queues")
    expect(navValues).toContain("nav:/ops/workers")
    expect(navValues).toContain("nav:/settings")
    expect(navValues).not.toContain("nav:/ops")
  })

  it("P5-16: TabsList scrolls past its 3px inset and TabsTrigger scrolls into view on keyboard navigation and click", async () => {
    const scrollSpy = vi.fn()
    Element.prototype.scrollIntoView = scrollSpy

    render(
      <Tabs defaultValue="t1">
        <TabsList>
          <TabsTrigger value="t1">Tab 1</TabsTrigger>
          <TabsTrigger value="t2">Tab 2</TabsTrigger>
          <TabsTrigger value="t3">Tab 3</TabsTrigger>
        </TabsList>
        <TabsContent value="t1">P1</TabsContent>
        <TabsContent value="t2">P2</TabsContent>
        <TabsContent value="t3">P3</TabsContent>
      </Tabs>
    )

    const list = document.querySelector<HTMLElement>('[data-slot="tabs-list"]')!
    expect(list.className.split(/\s+/)).toEqual(
      expect.arrayContaining(["p-[3px]", "scroll-px-[3px]"])
    )

    const t1 = screen.getByRole("tab", { name: "Tab 1" })
    const t3 = screen.getByRole("tab", { name: "Tab 3" })
    t1.focus()
    scrollSpy.mockClear()

    fireEvent.keyDown(t1, { key: "End" })
    await act(async () => {})
    expect(document.activeElement).toBe(t3)
    expect(scrollSpy).toHaveBeenCalledWith({
      inline: "nearest",
      block: "nearest",
    })
    expect(scrollSpy.mock.instances.at(-1)).toBe(t3)

    scrollSpy.mockClear()
    fireEvent.click(t1)
    expect(scrollSpy).toHaveBeenCalledWith({
      inline: "nearest",
      block: "nearest",
    })
    expect(scrollSpy.mock.instances.at(-1)).toBe(t1)
  })
})
