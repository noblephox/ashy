import { useState } from "react"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

let mockPathname = "/demo/items"
const push = vi.fn()
const replace = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace, refresh: vi.fn(), back: vi.fn() }),
  usePathname: () => mockPathname,
}))

import DemoEditGroupLoading from "@/app/demo/(ashy)/groups/[id]/edit/loading"
import DemoItemEditLoading from "@/app/demo/(ashy)/items/[id]/edit/loading"
import DemoReportGroupLoading from "@/app/demo/(ashy)/reports/groups/[id]/loading"
import DemoReportStreamLoading from "@/app/demo/(ashy)/reports/streams/[id]/loading"
import { CommandPalette } from "@/components/kit/command-palette"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { DateField, loadUnifiedCalendar } from "@/components/kit/date-field"
import { DateRangeField } from "@/components/kit/date-range-field"
import { FormBar } from "@/components/kit/form-bar"
import { useFormState } from "@/components/kit/form-state"
import {
  LeaveGuardDialog,
  useCloseGuard,
  useLeaveGuard,
} from "@/components/kit/leave-guard"
import { LinkButton } from "@/components/kit/link-button"
import { MultiSelect } from "@/components/kit/multi-select"
import { NotificationsBell } from "@/components/kit/notifications-bell"
import { PageHeader } from "@/components/kit/page-header"
import { SearchSelect } from "@/components/kit/search-select"
import { SelectField } from "@/components/kit/select-field"
import { PageSkeleton, SkeletonTable } from "@/components/kit/states"
import { StatusChip } from "@/components/kit/status-chip"
import { ThemeSwitcher } from "@/components/kit/theme-switcher"
import { ThemeProvider } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Sidebar,
  SidebarContent,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { dismissShellOverlays } from "@/lib/shortcuts"

function setViewportWidth(width: number) {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  })
  window.matchMedia = vi.fn().mockImplementation((query: string) => {
    const maxMatch = query.match(/max-width:\s*(\d+)px/)
    const minMatch = query.match(/min-width:\s*(\d+)px/)
    const matches = maxMatch
      ? width <= Number(maxMatch[1])
      : minMatch
        ? width >= Number(minMatch[1])
        : false
    return {
      matches,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }
  })
}

beforeAll(async () => {
  Element.prototype.scrollIntoView = vi.fn()
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  }
  await loadUnifiedCalendar()
})

beforeEach(() => {
  mockPathname = "/demo/items"
  push.mockClear()
  replace.mockClear()
  setViewportWidth(1440)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe("r2/M2 regression guards", () => {
  it("M2-1: LeaveGuard intercepts a mobile sidebar link and dismisses the mobile sidebar Sheet cleanly", () => {
    setViewportWidth(390)
    window.history.replaceState(null, "", "/demo/items/new")

    function Harness() {
      const guard = useLeaveGuard(true)
      return (
        <TooltipProvider>
          <SidebarProvider>
            <SidebarTrigger />
            <Sidebar>
              <SidebarContent>
                <LinkButton href="/demo/rules" variant="ghost">
                  Rules
                </LinkButton>
              </SidebarContent>
            </Sidebar>
            <LeaveGuardDialog guard={guard} changes={["Name"]} />
          </SidebarProvider>
        </TooltipProvider>
      )
    }

    render(<Harness />)
    fireEvent.click(screen.getByRole("button", { name: "Toggle Sidebar" }))
    const rulesLink = screen.getByRole("link", { name: "Rules" })
    expect(
      document.querySelector('[data-slot="sheet-content"][data-sidebar="sidebar"][data-mobile="true"][data-open]')
    ).not.toBeNull()

    fireEvent.click(rulesLink)

    expect(screen.getByRole("alertdialog")).toHaveTextContent(
      "Leave without saving?"
    )
    expect(
      document.querySelector('[data-slot="sheet-content"][data-sidebar="sidebar"][data-mobile="true"][data-open]')
    ).toBeNull()
  })

  it("M2-2: persistent shell overlays close on route change and shell-overlay dismissal", () => {
    setViewportWidth(390)

    function Harness() {
      return (
        <ThemeProvider>
          <TooltipProvider>
            <SidebarProvider>
              <SidebarTrigger />
              <Sidebar>
                <SidebarContent>Nav</SidebarContent>
              </Sidebar>
              <CommandPalette nav={[]} />
              <ThemeSwitcher />
              <NotificationsBell items={[]} unread={0} />
            </SidebarProvider>
          </TooltipProvider>
        </ThemeProvider>
      )
    }

    const { rerender } = render(<Harness />)

    // Open mobile sidebar Sheet and dismiss via route change signal
    fireEvent.click(screen.getByRole("button", { name: "Toggle Sidebar" }))
    expect(
      document.querySelector('[data-slot="sheet-content"][data-sidebar="sidebar"][data-mobile="true"][data-open]')
    ).not.toBeNull()
    act(() => dismissShellOverlays("route"))
    expect(
      document.querySelector('[data-slot="sheet-content"][data-sidebar="sidebar"][data-mobile="true"][data-open]')
    ).toBeNull()

    // Open CommandPalette and change pathname
    fireEvent.keyDown(window, { key: "k", metaKey: true })
    expect(
      document.querySelector('[data-slot="dialog-content"][data-open]')
    ).not.toBeNull()
    mockPathname = "/demo"
    rerender(<Harness />)
    expect(
      document.querySelector('[data-slot="dialog-content"][data-open]')
    ).toBeNull()

    // Open ThemeSwitcher and change pathname
    fireEvent.click(screen.getByRole("button", { name: /^Appearance/ }))
    expect(
      document.querySelector('[data-slot="popover-content"][aria-label="Appearance"]')
    ).not.toBeNull()
    mockPathname = "/demo/rules"
    rerender(<Harness />)
    expect(
      document.querySelector('[data-slot="popover-content"][aria-label="Appearance"]')
    ).toBeNull()

    // Open NotificationsBell and change pathname
    fireEvent.click(screen.getByRole("button", { name: /^Notifications/ }))
    expect(
      document.querySelector('[data-slot="popover-content"][aria-label="Notifications"]')
    ).not.toBeNull()
    mockPathname = "/demo/activity"
    rerender(<Harness />)
    expect(
      document.querySelector('[data-slot="popover-content"][aria-label="Notifications"]')
    ).toBeNull()
  })

  it("M2-3: form.discard() moves focus to [data-slot='form-bar-status'] instead of dropping to <body>", () => {
    function SettingsForm() {
      const { form, formRef } = useFormState(
        { workspaceName: "Ashy" },
        { workspaceName: { label: "Workspace name" } }
      )
      return (
        <form ref={formRef}>
          <input
            aria-label="Workspace name"
            value={form.draft.workspaceName}
            onChange={(e) => form.set("workspaceName", e.target.value)}
          />
          <FormBar form={form}>
            <Button
              type="button"
              variant="outline"
              disabled={!form.dirty}
              onClick={form.discard}
            >
              Discard
            </Button>
          </FormBar>
        </form>
      )
    }

    render(<SettingsForm />)
    const input = screen.getByRole("textbox", { name: "Workspace name" })
    fireEvent.change(input, { target: { value: "Edited" } })

    const discard = screen.getByRole("button", { name: "Discard" })
    expect(discard).not.toBeDisabled()
    discard.focus()
    fireEvent.click(discard)

    expect(discard).toBeDisabled()
    const status = document.querySelector<HTMLElement>(
      '[data-slot="form-bar-status"]'
    )
    expect(status).not.toBeNull()
    expect(document.activeElement).toBe(status)
  })

  it("M2-5: PageSkeleton renders meta pill and multi-action wrapping container with one calm action skeleton", () => {
    const { container } = render(
      <PageSkeleton back meta actions={3} delay={0}>
        <div>Body</div>
      </PageSkeleton>
    )
    expect(
      container.querySelector('[data-slot="skeleton-header-meta"]')
    ).not.toBeNull()
    const actions = container.querySelector<HTMLElement>(
      '[data-slot="skeleton-header-actions"]'
    )
    expect(actions).not.toBeNull()
    expect(actions!.children).toHaveLength(1)
    // The real header's row and slot, so both put the actions in one place.
    const { container: real } = render(
      <PageHeader title="Item" meta="Active" actions={<button>Edit</button>} />
    )
    const slot = real.querySelector<HTMLElement>('[data-slot="page-actions"]')!
    expect(actions!.className).toBe(slot.className)
    expect(actions!.parentElement!).toHaveClass("flex", "flex-wrap", "gap-x-6")
    expect(slot.parentElement!).toHaveClass("flex", "flex-wrap", "gap-x-6")

    const { container: tableContainer } = render(
      <SkeletonTable
        filters={false}
        rows={1}
        pager={false}
        phoneList={{ lines: 2, sort: true }}
      />
    )
    expect(
      tableContainer.querySelector('[data-slot="skeleton-phone-sort"]')
    ).toBeNull()
  })

  it("M2-4: DateField closes cleanly when resize or sidebar reflow pushes its trigger off-screen", async () => {
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      writable: true,
      value: 768,
    })
    let triggerRect = {
      top: 320,
      bottom: 352,
      left: 556,
      right: 720,
      width: 164,
      height: 32,
      x: 556,
      y: 320,
      toJSON: () => ({}),
    }
    const rafCallbacks: FrameRequestCallback[] = []
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      rafCallbacks.push(cb)
      return rafCallbacks.length
    })
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {})

    render(
      <div data-slot="main-scroll">
        <DateField
          aria-label="Maintenance"
          value="2026-11-18"
          today="2026-11-18"
        />
        <div data-slot="form-bar" />
      </div>
    )
    const trigger = screen.getByRole("button", {
      name: "Maintenance: 18 Nov 2026",
    })
    const main = document.querySelector<HTMLElement>('[data-slot="main-scroll"]')!
    const formBar = document.querySelector<HTMLElement>('[data-slot="form-bar"]')!
    vi.spyOn(trigger, "getBoundingClientRect").mockImplementation(() => triggerRect)
    vi.spyOn(main, "getBoundingClientRect").mockReturnValue({
      top: 48,
      bottom: 712,
      left: 0,
      right: 1024,
      width: 1024,
      height: 664,
      x: 0,
      y: 48,
      toJSON: () => ({}),
    })
    vi.spyOn(formBar, "getBoundingClientRect").mockReturnValue({
      top: 712,
      bottom: 768,
      left: 0,
      right: 1024,
      width: 1024,
      height: 56,
      x: 0,
      y: 712,
      toJSON: () => ({}),
    })

    fireEvent.click(trigger)
    expect(trigger).toHaveAttribute("aria-expanded", "true")

    // Reflow keeps trigger visible -> popover stays open.
    act(() => {
      window.dispatchEvent(new Event("resize"))
      while (rafCallbacks.length) rafCallbacks.shift()!(0)
    })
    expect(trigger).toHaveAttribute("aria-expanded", "true")

    // Sidebar expand pushes trigger below FormBar (top=802 >= clipBottom=712) -> closes cleanly.
    triggerRect = {
      ...triggerRect,
      top: 802,
      bottom: 834,
      y: 802,
    }
    act(() => {
      window.dispatchEvent(new Event("ashy:sidebar-settled"))
      while (rafCallbacks.length) rafCallbacks.shift()!(0)
    })
    expect(trigger).toHaveAttribute("aria-expanded", "false")
  })

  it("M2-6 & P5-10: global Cmd+B and Cmd+K never stack a second modal over Dialog, AlertDialog, Drawer, or mobile Sidebar Sheet", () => {
    setViewportWidth(390)

    function Harness({
      drawerOpen = false,
      dialogOpen = false,
      confirmOpen = false,
    }: {
      drawerOpen?: boolean
      dialogOpen?: boolean
      confirmOpen?: boolean
    }) {
      return (
        <TooltipProvider>
          <SidebarProvider>
            <SidebarTrigger />
            <Sidebar>
              <SidebarContent>Nav</SidebarContent>
            </Sidebar>
            <CommandPalette nav={[]} />
            <Drawer open={drawerOpen} onOpenChange={() => {}}>
              <DrawerContent>
                <DrawerHeader>
                  <DrawerTitle>Filters</DrawerTitle>
                  <DrawerDescription>Active filter drawer</DrawerDescription>
                </DrawerHeader>
              </DrawerContent>
            </Drawer>
            <Dialog open={dialogOpen} onOpenChange={() => {}}>
              <DialogContent>
                <DialogTitle>Inspector</DialogTitle>
                <DialogDescription>Active dialog</DialogDescription>
              </DialogContent>
            </Dialog>
            <ConfirmDialog
              open={confirmOpen}
              onOpenChange={() => {}}
              title="Delete schedule?"
              description="Cannot undo."
              action="Delete"
              onConfirm={() => {}}
            />
          </SidebarProvider>
        </TooltipProvider>
      )
    }

    const { rerender } = render(<Harness drawerOpen />)
    fireEvent.keyDown(window, { key: "b", metaKey: true })
    expect(
      document.querySelector('[data-slot="sheet-content"][data-sidebar="sidebar"][data-mobile="true"][data-open]')
    ).toBeNull()

    // Over open regular Dialog: both Cmd+B and Cmd+K are suppressed.
    rerender(<Harness dialogOpen />)
    fireEvent.keyDown(window, { key: "b", ctrlKey: true })
    expect(
      document.querySelector('[data-slot="sheet-content"][data-sidebar="sidebar"][data-mobile="true"][data-open]')
    ).toBeNull()
    fireEvent.keyDown(window, { key: "k", metaKey: true })
    expect(
      document.querySelectorAll('[data-slot="dialog-content"][data-open]')
    ).toHaveLength(1)

    // Over open AlertDialog (ConfirmDialog): both Cmd+B and Cmd+K are suppressed.
    rerender(<Harness confirmOpen />)
    fireEvent.keyDown(window, { key: "b", metaKey: true })
    expect(
      document.querySelector('[data-slot="sheet-content"][data-sidebar="sidebar"][data-mobile="true"][data-open]')
    ).toBeNull()
    fireEvent.keyDown(window, { key: "k", metaKey: true })
    expect(
      document.querySelectorAll('[data-slot="dialog-content"][data-open]')
    ).toHaveLength(0)

    // With no other modal open: Cmd+B opens mobile sidebar Sheet, and Cmd+K does not stack over it.
    rerender(<Harness />)
    fireEvent.keyDown(window, { key: "b", metaKey: true })
    expect(
      document.querySelector('[data-slot="sheet-content"][data-sidebar="sidebar"][data-mobile="true"][data-open]')
    ).not.toBeNull()
    fireEvent.keyDown(window, { key: "k", metaKey: true })
    expect(
      document.querySelector('[data-slot="dialog-content"][data-open]')
    ).toBeNull()

    // Cmd+B still toggles its own mobile sidebar Sheet closed.
    fireEvent.keyDown(window, { key: "b", metaKey: true })
    expect(
      document.querySelector('[data-slot="sheet-content"][data-sidebar="sidebar"][data-mobile="true"][data-open]')
    ).toBeNull()

    // Reverse (P5-10): Cmd+K opens CommandPalette, and Cmd+B does not stack mobile sidebar Sheet over it.
    fireEvent.keyDown(window, { key: "k", metaKey: true })
    expect(
      document.querySelectorAll('[data-slot="dialog-content"][data-open]')
    ).toHaveLength(1)
    fireEvent.keyDown(window, { key: "b", metaKey: true })
    expect(
      document.querySelector('[data-slot="sheet-content"][data-sidebar="sidebar"][data-mobile="true"][data-open]')
    ).toBeNull()

    // Cmd+K still toggles itself closed.
    fireEvent.keyDown(window, { key: "k", metaKey: true })
    expect(
      document.querySelectorAll('[data-slot="dialog-content"][data-open]')
    ).toHaveLength(0)
  })

  it("P5-11: opening CommandPalette via Cmd+K closes open top-bar popovers (ThemeSwitcher, NotificationsBell)", () => {
    render(
      <ThemeProvider>
        <TooltipProvider>
          <div data-slot="shell-actions">
            <CommandPalette nav={[]} />
            <NotificationsBell items={[]} unread={0} />
            <ThemeSwitcher />
          </div>
        </TooltipProvider>
      </ThemeProvider>
    )

    // Open ThemeSwitcher popover, then press Cmd+K -> popover closes and palette opens.
    fireEvent.click(screen.getByRole("button", { name: /^Appearance/ }))
    expect(
      document.querySelector('[data-slot="popover-content"][aria-label="Appearance"]')
    ).not.toBeNull()
    fireEvent.keyDown(window, { key: "k", metaKey: true })
    expect(
      document.querySelector('[data-slot="dialog-content"][data-open]')
    ).not.toBeNull()
    expect(
      document.querySelector('[data-slot="popover-content"][aria-label="Appearance"]')
    ).toBeNull()

    // Close CommandPalette -> ThemeSwitcher stays closed.
    fireEvent.keyDown(window, { key: "k", metaKey: true })
    expect(
      document.querySelector('[data-slot="dialog-content"][data-open]')
    ).toBeNull()
    expect(
      document.querySelector('[data-slot="popover-content"][aria-label="Appearance"]')
    ).toBeNull()

    // Same for NotificationsBell popover.
    fireEvent.click(screen.getByRole("button", { name: /^Notifications/ }))
    expect(
      document.querySelector('[data-slot="popover-content"][aria-label="Notifications"]')
    ).not.toBeNull()
    fireEvent.keyDown(window, { key: "k", ctrlKey: true })
    expect(
      document.querySelector('[data-slot="dialog-content"][data-open]')
    ).not.toBeNull()
    expect(
      document.querySelector('[data-slot="popover-content"][aria-label="Notifications"]')
    ).toBeNull()
  })

  it("M2-8: mobile Cmd+B dismisses open ThemeSwitcher and NotificationsBell popovers", () => {
    setViewportWidth(390)
    render(
      <ThemeProvider>
        <TooltipProvider>
          <SidebarProvider>
            <SidebarTrigger />
            <Sidebar>
              <SidebarContent>Nav</SidebarContent>
            </Sidebar>
            <div data-slot="shell-actions">
              <NotificationsBell items={[]} unread={0} />
              <ThemeSwitcher />
            </div>
          </SidebarProvider>
        </TooltipProvider>
      </ThemeProvider>
    )

    const sheetSel =
      '[data-slot="sheet-content"][data-sidebar="sidebar"][data-mobile="true"][data-open]'

    fireEvent.click(screen.getByRole("button", { name: /^Appearance/ }))
    expect(
      document.querySelector('[data-slot="popover-content"][aria-label="Appearance"][data-open]')
    ).not.toBeNull()
    fireEvent.keyDown(window, { key: "b", metaKey: true })
    expect(document.querySelector(sheetSel)).not.toBeNull()
    expect(
      document.querySelector('[data-slot="popover-content"][aria-label="Appearance"][data-open]')
    ).toBeNull()
    fireEvent.keyDown(window, { key: "b", metaKey: true })
    expect(
      document.querySelector('[data-slot="popover-content"][aria-label="Appearance"][data-open]')
    ).toBeNull()

    fireEvent.click(screen.getByRole("button", { name: /^Notifications/ }))
    expect(
      document.querySelector('[data-slot="popover-content"][aria-label="Notifications"][data-open]')
    ).not.toBeNull()
    fireEvent.keyDown(window, { key: "b", metaKey: true })
    expect(document.querySelector(sheetSel)).not.toBeNull()
    expect(
      document.querySelector('[data-slot="popover-content"][aria-label="Notifications"][data-open]')
    ).toBeNull()
  })

  it("M2-9: Cmd+K and LeaveGuard Browser Back dismiss open page-level form popups and menus", () => {
    window.history.replaceState(null, "", "/demo/items/new")

    function Harness() {
      const guard = useLeaveGuard(true)
      const [date, setDate] = useState("2026-11-18")
      const [range, setRange] = useState({ from: "", to: "" })
      const [tags, setTags] = useState<string[]>([])
      const [owner, setOwner] = useState("alice")
      const [cat, setCat] = useState("sync")
      return (
        <ThemeProvider>
          <TooltipProvider>
            <CommandPalette nav={[]} />
            <DateField aria-label="Maint date" value={date} onChange={setDate} today="2026-11-18" />
            <DateRangeField aria-label="Updated range" value={range} onChange={setRange} today="2026-11-18" />
            <MultiSelect
              aria-label="Tags"
              value={tags}
              onChange={setTags}
              options={[
                { value: "a", label: "Alpha" },
                { value: "b", label: "Beta" },
              ]}
            />
            <SearchSelect
              aria-label="Owner"
              placeholder="Select owner"
              value={owner}
              onChange={setOwner}
              options={[
                { value: "alice", label: "Alice" },
                { value: "bob", label: "Bob" },
              ]}
            />
            <SelectField
              aria-label="Category"
              value={cat}
              onValueChange={setCat}
              options={[
                { value: "sync", label: "Sync" },
                { value: "batch", label: "Batch" },
              ]}
            />
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button type="button">Row actions</Button>} />
              <DropdownMenuContent>
                <DropdownMenuItem>Edit item</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <LeaveGuardDialog guard={guard} changes={["Name"]} />
          </TooltipProvider>
        </ThemeProvider>
      )
    }

    render(<Harness />)

    const assertCmdKCloses = (popupSel: string, openFn: () => void) => {
      openFn()
      expect(document.querySelectorAll(popupSel)).toHaveLength(1)
      fireEvent.keyDown(window, { key: "k", metaKey: true })
      expect(
        document.querySelectorAll('[data-slot="dialog-content"][data-open]')
      ).toHaveLength(1)
      expect(document.querySelectorAll(popupSel)).toHaveLength(0)
      fireEvent.keyDown(window, { key: "k", metaKey: true })
      expect(document.querySelectorAll(popupSel)).toHaveLength(0)
    }

    assertCmdKCloses('[data-slot="popover-content"][data-open]', () =>
      fireEvent.click(screen.getByRole("button", { name: /^Maint date/ }))
    )
    assertCmdKCloses('[data-slot="popover-content"][data-open]', () =>
      fireEvent.click(screen.getByRole("button", { name: /^Updated range/ }))
    )
    assertCmdKCloses('[data-slot="select-content"][data-open]', () =>
      fireEvent.click(screen.getByRole("button", { name: /^Tags/ }))
    )
    assertCmdKCloses('[data-slot="select-content"][data-open]', () =>
      fireEvent.click(document.querySelector<HTMLElement>('[aria-label="Category"]')!)
    )
    assertCmdKCloses('[data-slot="combobox-content"][data-open]', () => {
      const input = screen.getByRole("combobox", { name: "Owner" })
      fireEvent.focus(input)
      fireEvent.keyDown(input, { key: "ArrowDown" })
    })
    assertCmdKCloses('[data-slot="dropdown-menu-content"][data-open]', () =>
      fireEvent.click(screen.getByRole("button", { name: "Row actions" }))
    )

    // LeaveGuard Browser Back dismisses DateField & MultiSelect
    fireEvent.click(screen.getByRole("button", { name: /^Maint date/ }))
    expect(
      document.querySelectorAll('[data-slot="popover-content"][data-open]')
    ).toHaveLength(1)
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"))
    })
    expect(document.querySelectorAll('[role="alertdialog"]')).toHaveLength(1)
    expect(
      document.querySelectorAll('[data-slot="popover-content"][data-open]')
    ).toHaveLength(0)
    fireEvent.click(screen.getByRole("button", { name: "Keep editing" }))

    fireEvent.click(screen.getByRole("button", { name: /^Tags/ }))
    expect(
      document.querySelectorAll('[data-slot="select-content"][data-open]')
    ).toHaveLength(1)
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"))
    })
    expect(
      document.querySelectorAll('[data-slot="select-content"][data-open]')
    ).toHaveLength(0)
  })

  it("M2-10: MultiSelect, searchable SelectField, short SelectField, and SearchSelect auto-close when reflow pushes trigger off-screen", () => {
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      writable: true,
      value: 768,
    })
    const rafCallbacks: FrameRequestCallback[] = []
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      rafCallbacks.push(cb)
      return rafCallbacks.length
    })
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {})

    let rect = {
      top: 320,
      bottom: 352,
      left: 556,
      right: 720,
      width: 164,
      height: 32,
      x: 556,
      y: 320,
      toJSON: () => ({}),
    }

    function FormControls() {
      const [tags, setTags] = useState<string[]>([])
      const [owner, setOwner] = useState("alice")
      const [cat, setCat] = useState("sync")
      const [manyCat, setManyCat] = useState("o1")
      return (
        <div data-slot="main-scroll">
          <MultiSelect
            id="m210-tags"
            aria-label="Tags"
            value={tags}
            onChange={setTags}
            options={[
              { value: "a", label: "Alpha" },
              { value: "b", label: "Beta" },
            ]}
          />
          <SearchSelect
            id="m210-owner"
            aria-label="Owner"
            placeholder="Owner"
            value={owner}
            onChange={setOwner}
            options={[
              { value: "alice", label: "Alice" },
              { value: "bob", label: "Bob" },
            ]}
          />
          <SelectField
            id="m210-cat"
            aria-label="Category"
            value={cat}
            onValueChange={setCat}
            options={[
              { value: "sync", label: "Sync" },
              { value: "batch", label: "Batch" },
            ]}
          />
          <SelectField
            id="m210-manycat"
            aria-label="Many categories"
            value={manyCat}
            onValueChange={setManyCat}
            options={Array.from({ length: 8 }, (_, i) => ({
              value: `o${i + 1}`,
              label: `Opt ${i + 1}`,
            }))}
          />
          <div data-slot="form-bar" />
        </div>
      )
    }

    render(<FormControls />)
    const main = document.querySelector<HTMLElement>('[data-slot="main-scroll"]')!
    const formBar = document.querySelector<HTMLElement>('[data-slot="form-bar"]')!
    vi.spyOn(main, "getBoundingClientRect").mockReturnValue({
      top: 48,
      bottom: 712,
      left: 0,
      right: 1024,
      width: 1024,
      height: 664,
      x: 0,
      y: 48,
      toJSON: () => ({}),
    })
    vi.spyOn(formBar, "getBoundingClientRect").mockReturnValue({
      top: 712,
      bottom: 768,
      left: 0,
      right: 1024,
      width: 1024,
      height: 56,
      x: 0,
      y: 712,
      toJSON: () => ({}),
    })

    const assertReflowCloses = (
      id: string,
      popupSel: string,
      openAction: (el: HTMLElement) => void
    ) => {
      rect = { ...rect, top: 320, bottom: 352, y: 320 }
      const el = document.getElementById(id)!
      const spy = vi.spyOn(el, "getBoundingClientRect").mockImplementation(() => rect)
      openAction(el)
      expect(document.querySelectorAll(popupSel)).toHaveLength(1)
      rect = { ...rect, top: 802, bottom: 834, y: 802 }
      act(() => {
        window.dispatchEvent(new Event("ashy:sidebar-settled"))
        while (rafCallbacks.length) rafCallbacks.shift()!(0)
      })
      expect(document.querySelectorAll(popupSel)).toHaveLength(0)
      spy.mockRestore()
    }

    assertReflowCloses(
      "m210-tags",
      '[data-slot="select-content"][data-open]',
      (el) => fireEvent.click(el)
    )
    assertReflowCloses(
      "m210-manycat",
      '[data-slot="select-content"][data-open]',
      (el) => fireEvent.click(el)
    )
    assertReflowCloses(
      "m210-owner",
      '[data-slot="combobox-content"][data-open]',
      (el) => {
        fireEvent.focus(el)
        fireEvent.keyDown(el, { key: "ArrowDown" })
      }
    )
    assertReflowCloses(
      "m210-cat",
      '[data-slot="select-content"][data-open]',
      (el) => fireEvent.click(el)
    )

    // Short SelectField remains uncontrolled so closed-trigger letter typeahead still opens it.
    const shortCat = document.getElementById("m210-cat")!
    shortCat.focus()
    fireEvent.keyDown(shortCat, { key: "b" })
    expect(
      document.querySelectorAll('[data-slot="select-content"][data-open]')
    ).toHaveLength(1)
  })

  it("M2-11: LeaveGuardDialog Keep editing returns focus inside an open dirty Sheet form", async () => {
    window.history.replaceState(null, "", "/demo/items")

    function DirtySheetHarness() {
      const [open, setOpen] = useState(true)
      const [val, setVal] = useState("edited")
      const guard = useCloseGuard({ open, onOpenChange: setOpen, dirty: val !== "" })
      return (
        <div id="main">
          <h1 tabIndex={-1}>Items</h1>
          <Sheet open={open} onOpenChange={guard.onOpenChange}>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Edit item</SheetTitle>
                <SheetDescription>Sheet form</SheetDescription>
              </SheetHeader>
              <input
                id="m211-sheet-input"
                value={val}
                onChange={(e) => setVal(e.target.value)}
              />
              <Button type="button" onClick={guard.close}>
                Cancel
              </Button>
              <LeaveGuardDialog guard={guard} changes={["Name"]} />
            </SheetContent>
          </Sheet>
        </div>
      )
    }

    render(<DirtySheetHarness />)
    ;(document.activeElement as HTMLElement | null)?.blur()
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"))
    })
    fireEvent.click(screen.getByRole("button", { name: "Keep editing" }))
    await new Promise((r) => setTimeout(r, 30))

    const active = document.activeElement as HTMLElement | null
    expect(active?.id).toBe("m211-sheet-input")
    expect(Boolean(active?.closest('[data-slot="sheet-content"]'))).toBe(true)
  })

  it("M2-12: report detail loading skeletons render PageSkeleton meta matching 3-item PageHeader meta rows", () => {
    const groupView = render(<DemoReportGroupLoading />)
    expect(
      groupView.container.querySelector('[data-slot="skeleton-header-meta"]')
    ).not.toBeNull()
    cleanup()

    const streamView = render(<DemoReportStreamLoading />)
    expect(
      streamView.container.querySelector('[data-slot="skeleton-header-meta"]')
    ).not.toBeNull()
    expect(
      streamView.container.querySelector('[data-slot="skeleton-header-actions"]')
    ).not.toBeNull()
  })

  it("M2-13: short SelectField opened via closed-trigger letter typeahead runs onOpenChange and auto-closes on off-screen reflow", () => {
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      writable: true,
      value: 768,
    })
    const rafCallbacks: FrameRequestCallback[] = []
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      rafCallbacks.push(cb)
      return rafCallbacks.length
    })
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {})

    let rect = {
      top: 320,
      bottom: 352,
      left: 556,
      right: 720,
      width: 164,
      height: 32,
      x: 556,
      y: 320,
      toJSON: () => ({}),
    }

    function Harness() {
      const [cat, setCat] = useState("sync")
      return (
        <div data-slot="main-scroll">
          <SelectField
            id="m213-cat"
            aria-label="Category"
            value={cat}
            onValueChange={setCat}
            options={[
              { value: "sync", label: "Sync" },
              { value: "batch", label: "Batch" },
            ]}
          />
          <div data-slot="form-bar" />
        </div>
      )
    }

    render(<Harness />)
    const main = document.querySelector<HTMLElement>('[data-slot="main-scroll"]')!
    const formBar = document.querySelector<HTMLElement>('[data-slot="form-bar"]')!
    const trigger = document.getElementById("m213-cat")!
    vi.spyOn(trigger, "getBoundingClientRect").mockImplementation(() => rect)
    vi.spyOn(main, "getBoundingClientRect").mockReturnValue({
      top: 48,
      bottom: 712,
      left: 0,
      right: 1024,
      width: 1024,
      height: 664,
      x: 0,
      y: 48,
      toJSON: () => ({}),
    })
    vi.spyOn(formBar, "getBoundingClientRect").mockReturnValue({
      top: 712,
      bottom: 768,
      left: 0,
      right: 1024,
      width: 1024,
      height: 56,
      x: 0,
      y: 712,
      toJSON: () => ({}),
    })

    // Open via closed-trigger letter typeahead
    trigger.focus()
    fireEvent.keyDown(trigger, { key: "b" })
    expect(
      document.querySelectorAll('[data-slot="select-content"][data-open]')
    ).toHaveLength(1)

    // Reflow moves trigger below FormBar -> closes cleanly because onOpenChange wired useFormPopoverLayout
    rect = { ...rect, top: 802, bottom: 834, y: 802 }
    act(() => {
      window.dispatchEvent(new Event("ashy:sidebar-settled"))
      while (rafCallbacks.length) rafCallbacks.shift()!(0)
    })
    expect(
      document.querySelectorAll('[data-slot="select-content"][data-open]')
    ).toHaveLength(0)
  })

  it("M2-14: FormBar Cmd+S never submits behind open modals even with focus on body, and works consistently across form dropdowns", () => {
    window.history.replaceState(null, "", "/demo/settings")
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault())

    function Harness() {
      const guard = useLeaveGuard(true)
      const [date, setDate] = useState("2026-11-18")
      const [cat, setCat] = useState("sync")
      const [owner, setOwner] = useState("alice")
      return (
        <ThemeProvider>
          <TooltipProvider>
            <CommandPalette nav={[]} />
            <form onSubmit={onSubmit}>
              <input id="m214-name" aria-label="Name" defaultValue="Edited" />
              <DateField
                aria-label="Date"
                value={date}
                onChange={setDate}
                today="2026-11-18"
              />
              <SelectField
                id="m214-cat"
                aria-label="Category"
                value={cat}
                onValueChange={setCat}
                options={[
                  { value: "sync", label: "Sync" },
                  { value: "batch", label: "Batch" },
                ]}
              />
              <SearchSelect
                id="m214-owner"
                aria-label="Owner"
                placeholder="Owner"
                value={owner}
                onChange={setOwner}
                options={[
                  { value: "alice", label: "Alice" },
                  { value: "bob", label: "Bob" },
                ]}
              />
              <FormBar status="1 change">
                <Button type="submit">Save</Button>
              </FormBar>
            </form>
            <LeaveGuardDialog guard={guard} changes={["Name"]} />
          </TooltipProvider>
        </ThemeProvider>
      )
    }

    render(<Harness />)
    const formBar = document.querySelector<HTMLElement>('[data-slot="form-bar"]')!
    vi.spyOn(formBar, "getClientRects").mockReturnValue([
      {
        top: 844,
        bottom: 900,
        left: 0,
        right: 1440,
        width: 1440,
        height: 56,
        x: 0,
        y: 844,
        toJSON: () => ({}),
      },
    ] as unknown as DOMRectList)

    // 1. LeaveGuardDialog open + focus on <body> (backdrop click) -> Cmd+S blocked
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"))
    })
    expect(document.querySelectorAll('[role="alertdialog"]')).toHaveLength(1)
    ;(document.activeElement as HTMLElement | null)?.blur()
    fireEvent.keyDown(document.body, { key: "s", metaKey: true })
    fireEvent.keyDown(document.body, { key: "s", ctrlKey: true })
    expect(onSubmit).toHaveBeenCalledTimes(0)
    fireEvent.click(screen.getByRole("button", { name: "Keep editing" }))

    // 2. CommandPalette open + focus on <body> -> Cmd+S blocked
    fireEvent.keyDown(window, { key: "k", metaKey: true })
    expect(
      document.querySelectorAll('[data-slot="dialog-content"][data-open]')
    ).toHaveLength(1)
    ;(document.activeElement as HTMLElement | null)?.blur()
    fireEvent.keyDown(document.body, { key: "s", metaKey: true })
    expect(onSubmit).toHaveBeenCalledTimes(0)
    fireEvent.keyDown(window, { key: "k", metaKey: true })

    // 3. Open DateField (non-modal popover) -> Cmd+S submits and closes popup consistently
    fireEvent.click(screen.getByRole("button", { name: /^Date/ }))
    const datePopup = document.querySelector<HTMLElement>(
      '[data-slot="popover-content"][data-open]'
    )
    expect(datePopup).not.toBeNull()
    const dateInner = datePopup!.querySelector<HTMLElement>("button") ?? datePopup!
    dateInner.focus()
    fireEvent.keyDown(dateInner, { key: "s", metaKey: true })
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(
      document.querySelectorAll('[data-slot="popover-content"][data-open]')
    ).toHaveLength(0)

    // 4. Open SelectField -> Cmd+S submits and closes popup
    const catTrigger = document.getElementById("m214-cat")!
    fireEvent.click(catTrigger)
    const selectPopup = document.querySelector<HTMLElement>(
      '[data-slot="select-content"][data-open]'
    )
    expect(selectPopup).not.toBeNull()
    fireEvent.keyDown(selectPopup!, { key: "s", metaKey: true })
    expect(onSubmit).toHaveBeenCalledTimes(2)
    expect(
      document.querySelectorAll('[data-slot="select-content"][data-open]')
    ).toHaveLength(0)

    // 5. Open SearchSelect -> Cmd+S submits and closes popup
    const ownerInput = document.getElementById("m214-owner")!
    fireEvent.focus(ownerInput)
    fireEvent.keyDown(ownerInput, { key: "ArrowDown" })
    expect(
      document.querySelectorAll('[data-slot="combobox-content"][data-open]')
    ).toHaveLength(1)
    fireEvent.keyDown(ownerInput, { key: "s", metaKey: true })
    expect(onSubmit).toHaveBeenCalledTimes(3)
    expect(
      document.querySelectorAll('[data-slot="combobox-content"][data-open]')
    ).toHaveLength(0)
  })

  it("M2-15: plain-clicking a same-pathname link inside a Popover returns focus to the trigger instead of body", async () => {
    // 1. NotificationsBell on /demo/activity clicking Open Activity (/demo/activity)
    mockPathname = "/demo/activity"
    window.history.replaceState(null, "", "/demo/activity")
    const bellView = render(
      <TooltipProvider>
        <NotificationsBell
          items={[{ id: "n1", title: "Alert", read: false, href: "/demo/items/1" }]}
          unread={1}
          allHref="/demo/activity"
          allLabel="Open Activity"
        />
      </TooltipProvider>
    )
    const bellTrigger = screen.getByRole("button", { name: /^Notifications/ })
    fireEvent.click(bellTrigger)
    const openActivity = document.querySelector<HTMLAnchorElement>("[data-bell-all]")!
    expect(openActivity).not.toBeNull()
    openActivity.addEventListener("click", (e) => e.preventDefault())
    openActivity.focus()
    fireEvent.click(openActivity)
    await act(async () => {})
    expect(
      document.querySelectorAll('[data-slot="popover-content"][data-open]')
    ).toHaveLength(0)
    expect(document.activeElement).toBe(bellTrigger)
    bellView.unmount()

    // 2. StatusChip on /demo/items clicking Issues (/demo/items?attention=1)
    mockPathname = "/demo/items"
    window.history.replaceState(null, "", "/demo/items")
    const chipView = render(
      <StatusChip
        tone="warn"
        label="Degraded"
        title="Runtime"
        actions={
          <LinkButton href="/demo/items?attention=1" size="sm">
            Issues
          </LinkButton>
        }
      >
        <p>2 degraded</p>
      </StatusChip>
    )
    const chipTrigger = screen.getByRole("button", { name: /Degraded/ })
    fireEvent.click(chipTrigger)
    const issuesLink = screen.getByRole("link", { name: "Issues" })
    issuesLink.addEventListener("click", (e) => e.preventDefault())
    issuesLink.focus()
    fireEvent.click(issuesLink)
    await act(async () => {})
    expect(
      document.querySelectorAll('[data-slot="popover-content"][data-open]')
    ).toHaveLength(0)
    expect(document.activeElement).toBe(chipTrigger)
    chipView.unmount()

    // 3. Cross-pathname link inside StatusChip suppresses finalFocus (does not return to trigger)
    const crossView = render(
      <StatusChip
        tone="warn"
        label="Degraded"
        title="Runtime"
        actions={
          <LinkButton href="/demo/activity" size="sm">
            Activity
          </LinkButton>
        }
      >
        <p>2 degraded</p>
      </StatusChip>
    )
    const crossTrigger = screen.getByRole("button", { name: /Degraded/ })
    fireEvent.click(crossTrigger)
    const actLink = screen.getByRole("link", { name: "Activity" })
    actLink.addEventListener("click", (e) => e.preventDefault())
    actLink.focus()
    fireEvent.click(actLink)
    await act(async () => {})
    expect(
      document.querySelectorAll('[data-slot="popover-content"][data-open]')
    ).toHaveLength(0)
    expect(document.activeElement).not.toBe(crossTrigger)
    crossView.unmount()
  })

  it("M2-16: edit form loading skeletons render PageSkeleton meta matching 3-item PageHeader meta rows", () => {
    const itemEditView = render(<DemoItemEditLoading />)
    expect(
      itemEditView.container.querySelector('[data-slot="skeleton-header-meta"]')
    ).not.toBeNull()
    cleanup()

    const groupEditView = render(<DemoEditGroupLoading />)
    expect(
      groupEditView.container.querySelector('[data-slot="skeleton-header-meta"]')
    ).not.toBeNull()
  })
})
