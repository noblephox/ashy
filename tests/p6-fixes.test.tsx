import { readFileSync } from "node:fs"
import path from "node:path"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { useState } from "react"
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"

import { DemoStatusChip } from "@/app/demo/(ashy)/_components/demo-status-chip"
import { DrawerExample } from "@/components/examples/drawer"
import { BulkBar, BulkButton } from "@/components/kit/bulk-bar"
import { ColumnsContextMenu } from "@/components/kit/columns-menu"
import { CommandPalette } from "@/components/kit/command-palette"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { DateField, loadUnifiedCalendar } from "@/components/kit/date-field"
import { DateRangeField } from "@/components/kit/date-range-field"
import { formBarPadding } from "@/components/kit/form-bar"
import { LeaveGuardDialog, useCloseGuard } from "@/components/kit/leave-guard"
import { MultiSelect } from "@/components/kit/multi-select"
import { NotificationsBell } from "@/components/kit/notifications-bell"
import { Pager, PageSizeSelect } from "@/components/kit/pager"
import { RowMenu } from "@/components/kit/row-menu"
import { RowSelectContext } from "@/components/kit/row-select"
import { SearchSelect } from "@/components/kit/search-select"
import { SelectField } from "@/components/kit/select-field"
import { StatusChip } from "@/components/kit/status-chip"
import { ThemeSwitcher } from "@/components/kit/theme-switcher"
import { ThemeProvider } from "@/components/theme-provider"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { dismissShellOverlays, hasOpenModalOverlay } from "@/lib/shortcuts"

vi.mock("@/components/kit/unified-date-calendar", () => ({
  default: () => <div data-slot="mock-unified-calendar" />,
}))

let mockPathname = "/demo"

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => mockPathname,
}))

beforeAll(async () => {
  Element.prototype.scrollIntoView = vi.fn()
  if (!Element.prototype.getAnimations) {
    Element.prototype.getAnimations = () => []
  }
  if (typeof window.ResizeObserver === "undefined") {
    class StubResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    window.ResizeObserver =
      StubResizeObserver as unknown as typeof ResizeObserver
  }
  if (!window.matchMedia) {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    })
  }
  await loadUnifiedCalendar()
})

afterEach(() => {
  mockPathname = "/demo"
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("r2/P6 regression guards", () => {
  it("P6-1: BulkBar locks chip and Done onto row 1 on phone via CSS grid so a long off-page note never wraps Done", () => {
    render(
      <BulkBar
        variant="sticky"
        active
        count={48}
        offPage={28}
        noun={{ one: "item", other: "items" }}
        onClear={() => {}}
        trailing={
          <Button type="button" variant="outline" data-slot="select-mode-done">
            Done
          </Button>
        }
      >
        <BulkButton onClick={() => {}}>Pause</BulkButton>
      </BulkBar>
    )

    const bar = document.querySelector<HTMLElement>('[data-slot="bulk-bar"]')!
    const chip = document.querySelector<HTMLElement>(
      '[data-slot="bulk-select"]'
    )!
    const actions = document.querySelector<HTMLElement>(
      '[data-slot="bulk-actions"]'
    )!
    const trailing = document.querySelector<HTMLElement>(
      '[data-slot="bulk-trailing"]'
    )!

    expect(bar.className).toContain("max-sm:grid")
    expect(bar.className).toContain("grid-cols-[minmax(0,1fr)_auto]")
    expect(chip.className).toContain("col-start-1")
    expect(chip.className).toContain("row-start-1")
    expect(trailing.className).toContain("col-start-2")
    expect(trailing.className).toContain("row-start-1")
    expect(actions.className).toContain("col-span-full")
    expect(actions.className).toContain("row-start-2")
  })

  it("P6-2 / M2-6: CommandPalette suppresses Cmd/Ctrl+K while any modal (ConfirmDialog/AlertDialog, modal Drawer, or Dialog) is open", () => {
    function Harness({
      mode,
    }: {
      mode: "none" | "dialog" | "confirm" | "drawer"
    }) {
      return (
        <>
          <CommandPalette nav={[]} />
          <Dialog open={mode === "dialog"} onOpenChange={() => {}}>
            <DialogContent>
              <DialogTitle>Modal dialog</DialogTitle>
              <DialogDescription>Active task</DialogDescription>
            </DialogContent>
          </Dialog>
          <ConfirmDialog
            open={mode === "confirm"}
            onOpenChange={() => {}}
            title="Delete item?"
            description="Cannot undo."
            action="Delete"
            onConfirm={() => {}}
          />
          <Drawer open={mode === "drawer"} onOpenChange={() => {}}>
            <DrawerContent>
              <DrawerHeader>
                <DrawerTitle>Filters</DrawerTitle>
                <DrawerDescription>Active drawer</DrawerDescription>
              </DrawerHeader>
            </DrawerContent>
          </Drawer>
        </>
      )
    }

    const { rerender } = render(<Harness mode="confirm" />)
    fireEvent.keyDown(window, { key: "k", ctrlKey: true })
    expect(
      document.querySelectorAll('[data-slot="dialog-content"][data-open]')
    ).toHaveLength(0)

    rerender(<Harness mode="drawer" />)
    fireEvent.keyDown(window, { key: "k", ctrlKey: true })
    expect(
      document.querySelectorAll('[data-slot="dialog-content"][data-open]')
    ).toHaveLength(0)

    // Global ⌘K never stacks a second modal over an already-open Dialog.
    rerender(<Harness mode="dialog" />)
    fireEvent.keyDown(window, { key: "k", metaKey: true })
    expect(
      document.querySelectorAll('[data-slot="dialog-content"][data-open]')
    ).toHaveLength(1)

    rerender(<Harness mode="none" />)
    fireEvent.keyDown(window, { key: "k", ctrlKey: true })
    expect(
      document.querySelectorAll('[data-slot="dialog-content"][data-open]')
    ).toHaveLength(1)

    // Still toggles closed via Cmd/Ctrl+K while already open.
    fireEvent.keyDown(window, { key: "k", ctrlKey: true })
    expect(
      document.querySelectorAll('[data-slot="dialog-content"][data-open]')
    ).toHaveLength(0)
  })

  it("P6-3: PopoverContent scrolls vertically when capped by max-h-(--available-height)", () => {
    render(
      <Popover open>
        <PopoverTrigger render={<Button variant="outline" />}>
          Open
        </PopoverTrigger>
        <PopoverContent>
          <div>Tall content</div>
        </PopoverContent>
      </Popover>
    )
    const popup = document.querySelector<HTMLElement>(
      '[data-slot="popover-content"]'
    )!
    expect(popup.className).toContain("max-h-(--available-height)")
    expect(popup.className).toContain("overflow-y-auto")
    expect(popup.className).toContain("overflow-x-hidden")
    expect(popup.className).toContain("overscroll-contain")
  })

  it("P6-5: Escape dismisses an open Tooltip before closing a parent Popover, and closing a Popover suppresses outer Tooltip focus-return pop", () => {
    const onPopoverChange = vi.fn()
    render(
      <TooltipProvider delay={0}>
        <Popover open onOpenChange={onPopoverChange}>
          <PopoverTrigger render={<Button variant="outline" />}>
            Bell
          </PopoverTrigger>
          <PopoverContent>
            <Tooltip defaultOpen>
              <TooltipTrigger render={<Button variant="ghost" />}>
                Mark read
              </TooltipTrigger>
              <TooltipContent>Mark read</TooltipContent>
            </Tooltip>
          </PopoverContent>
        </Popover>
      </TooltipProvider>
    )

    expect(
      document.querySelector('[data-slot="tooltip-content"][data-open]')
    ).not.toBeNull()

    // First Escape closes only the inner tooltip; Popover stays open.
    fireEvent.keyDown(document, { key: "Escape" })
    expect(onPopoverChange).not.toHaveBeenCalled()

    // Second Escape (no open tooltip) closes the Popover.
    fireEvent.keyDown(document, { key: "Escape" })
    expect(onPopoverChange).toHaveBeenCalledWith(false, expect.anything())
  })

  it("P6-5: Tooltip re-enabled when its paired Popover closes suppresses immediate trigger-focus reopening", () => {
    const onTooltipOpen = vi.fn()
    function Paired() {
      const [open, setOpen] = useState(true)
      return (
        <TooltipProvider delay={0}>
          <Tooltip disabled={open} onOpenChange={onTooltipOpen}>
            <TooltipTrigger
              render={
                <Button type="button" onClick={() => setOpen((v) => !v)}>
                  Toggle
                </Button>
              }
            />
            <TooltipContent>Outer tip</TooltipContent>
          </Tooltip>
          <button type="button" onClick={() => setOpen(false)}>
            Close popover
          </button>
        </TooltipProvider>
      )
    }

    render(<Paired />)
    const trigger = screen.getByRole("button", { name: "Toggle" })
    const origMatches = trigger.matches.bind(trigger)
    vi.spyOn(trigger, "matches").mockImplementation((sel) =>
      sel === ":focus-visible" ? true : origMatches(sel)
    )

    fireEvent.click(screen.getByRole("button", { name: "Close popover" }))
    fireEvent.focus(trigger)
    expect(onTooltipOpen).not.toHaveBeenCalledWith(true, expect.anything())
  })

  it("P6-6: ConfirmDialog falls back to tableHome when opened from an inert BulkBar without explicit returnFocus", async () => {
    vi.useFakeTimers()
    function Harness() {
      const [count, setCount] = useState(1)
      const [confirming, setConfirming] = useState(false)
      return (
        <div data-slot="list-table">
          <table tabIndex={-1} data-table-home="" aria-label="Workspace items">
            <tbody>
              <tr>
                <td>Row 1</td>
              </tr>
            </tbody>
          </table>
          <BulkBar
            variant="sticky"
            active
            count={count}
            onClear={() => setCount(0)}
          >
            <BulkButton destructive onClick={() => setConfirming(true)}>
              Delete
            </BulkButton>
          </BulkBar>
          <ConfirmDialog
            open={confirming}
            onOpenChange={setConfirming}
            title="Delete 1 item?"
            description="Permanent."
            action="Delete item"
            onConfirm={() => {
              setCount(0)
            }}
          />
        </div>
      )
    }

    render(<Harness />)
    const table = screen.getByRole("table", { name: "Workspace items" })
    const deleteBtn = screen.getByRole("button", { name: "Delete" })
    const rect = {
      width: 100,
      height: 32,
      top: 0,
      left: 0,
      right: 100,
      bottom: 32,
      x: 0,
      y: 0,
      toJSON: () => {},
    } as DOMRect
    vi.spyOn(table, "getClientRects").mockReturnValue([rect] as unknown as DOMRectList)
    vi.spyOn(deleteBtn, "getClientRects").mockReturnValue([rect] as unknown as DOMRectList)

    deleteBtn.focus()
    fireEvent.click(deleteBtn)

    const confirmBtn = screen.getByRole("button", { name: "Delete item" })
    confirmBtn.focus()
    fireEvent.click(confirmBtn)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500)
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100)
    })
    expect(document.activeElement).toBe(table)
  })

  it("P6-7: DrawerHeader uses clean left-aligned default and DrawerExample keeps DrawerFooter full-width", () => {
    render(<DrawerExample />)
    fireEvent.click(screen.getByRole("button", { name: "Open swipe drawer" }))

    const header = document.querySelector<HTMLElement>(
      '[data-slot="drawer-header"]'
    )!
    const footer = document.querySelector<HTMLElement>(
      '[data-slot="drawer-footer"]'
    )!
    const content = document.querySelector<HTMLElement>(
      '[data-slot="drawer-content"]'
    )!

    expect(header.className).toContain("text-left")
    expect(header.className).not.toContain("text-center")
    expect(footer.parentElement).toBe(content)
  })

  it("P6-10: PopoverContent instances share rounded-xl and scale transition across ThemeSwitcher, NotificationsBell, DateField, and DateRangeField", () => {
    render(
      <ThemeProvider>
        <TooltipProvider>
          <ThemeSwitcher />
          <NotificationsBell items={[]} unread={0} />
          <DateField aria-label="Single date" today="2026-12-05" />
          <DateRangeField aria-label="Range date" today="2026-12-05" />
        </TooltipProvider>
      </ThemeProvider>
    )

    fireEvent.click(screen.getByRole("button", { name: /^Appearance/ }))
    const themePop = document.querySelector<HTMLElement>(
      '[data-slot="popover-content"][aria-label="Appearance"]'
    )!
    expect(themePop.className).toContain("rounded-xl")
    expect(themePop.className).not.toContain("rounded-lg")
    expect(themePop.className).toContain("transition-[opacity,translate,scale]")

    fireEvent.click(screen.getByRole("button", { name: /^Notifications/ }))
    const bellPop = document.querySelector<HTMLElement>(
      '[data-slot="popover-content"][aria-label="Notifications"]'
    )!
    expect(bellPop.className).toContain("rounded-xl")
    expect(bellPop.className).not.toContain("rounded-lg")

    fireEvent.click(screen.getByRole("button", { name: /^Single date/ }))
    const datePops = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="popover-content"]')
    )
    const datePop = datePops.at(-1)!
    expect(datePop.className).toContain("rounded-xl")
    expect(datePop.className).toContain("transition-[opacity,translate,scale]")
    expect(datePop.className).not.toContain("scale-100")

    fireEvent.click(screen.getByRole("button", { name: /^Range date/ }))
    const rangePop = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot="popover-content"]')
    ).at(-1)!
    expect(rangePop.className).toContain("rounded-xl")
    expect(rangePop.className).toContain("transition-[opacity,translate,scale]")
    expect(rangePop.className).not.toContain("scale-100")
  })

  it("P6-12: Pager jump popover preserves data-slot='popover-content' on PopoverContent and marks its inner form with data-slot='pager-jump-popover'", () => {
    render(
      <Pager
        total={48}
        offset={0}
        count={20}
        page={1}
        pageSize={20}
        hasPrev={false}
        hasNext
        onPrev={() => {}}
        onNext={() => {}}
        onPageChange={() => {}}
      />
    )
    fireEvent.click(document.querySelector<HTMLElement>("[data-pager-jump]")!)
    const popup = document.querySelector<HTMLElement>(
      '[data-slot="popover-content"]'
    )
    const form = document.querySelector<HTMLElement>(
      '[data-slot="pager-jump-popover"]'
    )
    expect(popup).not.toBeNull()
    expect(form).not.toBeNull()
    expect(popup?.contains(form)).toBe(true)
  })

  it("P6-13: BulkBar publishes its live --bulk-bar-height to body and kit.css computes --bulk-bar-clearance from it so wrapped bars never collide with Toasts", () => {
    const kitCss = readFileSync(
      path.join(process.cwd(), "app/kit.css"),
      "utf8"
    )
    expect(kitCss).toContain(
      "--bulk-bar-clearance: max(4.5rem, calc(var(--bulk-bar-height, 0px) + 1.5rem))"
    )
    expect(kitCss).toContain(
      "--bulk-bar-clearance: max(8.5rem, calc(var(--bulk-bar-height, 0px) + 1.5rem))"
    )

    // Without an observer it measures by itself, on every change.
    const origRO = window.ResizeObserver
    window.ResizeObserver = undefined as unknown as typeof ResizeObserver
    let currentHeight = 86
    const offsetHeightSpy = vi
      .spyOn(HTMLElement.prototype, "offsetHeight", "get")
      .mockImplementation(function (this: HTMLElement) {
        return this.getAttribute("data-slot") === "bulk-bar" ? currentHeight : 0
      })

    const { rerender, unmount } = render(
      <BulkBar
        variant="sticky"
        active
        count={49}
        offPage={29}
        noun={{ one: "item", other: "items" }}
        onClear={() => {}}
      >
        <BulkButton onClick={() => {}}>Pause</BulkButton>
      </BulkBar>
    )

    expect(document.body.dataset.hasBulkBar).toBe("true")
    expect(document.body.style.getPropertyValue("--bulk-bar-height")).toBe(
      "86px"
    )

    // When the bar shrinks back to 1 row (48px), clearance tracks the new height.
    currentHeight = 48
    rerender(
      <BulkBar
        variant="sticky"
        active
        count={1}
        offPage={0}
        noun={{ one: "item", other: "items" }}
        onClear={() => {}}
      >
        <BulkButton onClick={() => {}}>Pause</BulkButton>
      </BulkBar>
    )
    expect(document.body.style.getPropertyValue("--bulk-bar-height")).toBe(
      "48px"
    )

    // Closing clears both dataset and --bulk-bar-height immediately.
    rerender(
      <BulkBar
        variant="sticky"
        active={false}
        count={0}
        offPage={0}
        noun={{ one: "item", other: "items" }}
        onClear={() => {}}
      >
        <BulkButton onClick={() => {}}>Pause</BulkButton>
      </BulkBar>
    )
    expect(document.body.dataset.hasBulkBar).toBeUndefined()
    expect(document.body.style.getPropertyValue("--bulk-bar-height")).toBe("")

    unmount()
    offsetHeightSpy.mockRestore()
    window.ResizeObserver = origRO
  })

  it("P6-14: Escape on an open inner Tooltip dismisses only the Tooltip and keeps Dialog, AlertDialog/ConfirmDialog, Sheet, and Drawer open", () => {
    const cases: Array<{
      name: string
      renderModal: (
        onOpenChange: (next: boolean) => void,
        inner: React.ReactNode
      ) => React.ReactElement
    }> = [
      {
        name: "Dialog",
        renderModal: (onOpenChange, inner) => (
          <Dialog open onOpenChange={onOpenChange}>
            <DialogContent>
              <DialogTitle>Preview JSON</DialogTitle>
              <DialogDescription>Effective policy</DialogDescription>
              {inner}
            </DialogContent>
          </Dialog>
        ),
      },
      {
        name: "AlertDialog",
        renderModal: (onOpenChange, inner) => (
          <AlertDialog open onOpenChange={onOpenChange}>
            <AlertDialogContent>
              <AlertDialogTitle>Confirm</AlertDialogTitle>
              <AlertDialogDescription>Action</AlertDialogDescription>
              {inner}
            </AlertDialogContent>
          </AlertDialog>
        ),
      },
      {
        name: "ConfirmDialog",
        renderModal: (onOpenChange, inner) => (
          <ConfirmDialog
            open
            onOpenChange={onOpenChange}
            title="Delete item?"
            description={inner}
            action="Delete item"
            onConfirm={() => {}}
          />
        ),
      },
      {
        name: "Sheet",
        renderModal: (onOpenChange, inner) => (
          <Sheet open onOpenChange={onOpenChange}>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Details</SheetTitle>
                <SheetDescription>Inspect item</SheetDescription>
              </SheetHeader>
              {inner}
            </SheetContent>
          </Sheet>
        ),
      },
      {
        name: "Drawer",
        renderModal: (onOpenChange, inner) => (
          <Drawer open onOpenChange={onOpenChange}>
            <DrawerContent>
              <DrawerHeader>
                <DrawerTitle>Filters</DrawerTitle>
                <DrawerDescription>Filter items</DrawerDescription>
              </DrawerHeader>
              {inner}
            </DrawerContent>
          </Drawer>
        ),
      },
    ]

    for (const c of cases) {
      const onOpenChange = vi.fn()
      const { unmount } = render(
        <TooltipProvider delay={0}>
          {c.renderModal(
            onOpenChange,
            <div>
              <button type="button">Other control</button>
              <Tooltip defaultOpen>
                <TooltipTrigger render={<Button variant="ghost" />}>
                  Copy
                </TooltipTrigger>
                <TooltipContent>Copy tooltip ({c.name})</TooltipContent>
              </Tooltip>
            </div>
          )}
        </TooltipProvider>
      )

      expect(
        document.querySelector('[data-slot="tooltip-content"][data-open]')
      ).not.toBeNull()

      // Focus an unrelated control inside the modal (matching P6-14's repro).
      const other = screen.getByRole("button", { name: "Other control" })
      other.focus()

      // First Escape closes only the inner tooltip; modal stays open.
      fireEvent.keyDown(other, { key: "Escape", bubbles: true })
      expect(onOpenChange, `${c.name}: 1st Escape`).not.toHaveBeenCalled()
      expect(
        document.querySelector('[data-slot="tooltip-content"][data-open]'),
        `${c.name}: tooltip dismissed`
      ).toBeNull()

      // Second Escape (no open tooltip) closes the modal.
      fireEvent.keyDown(other, { key: "Escape", bubbles: true })
      expect(onOpenChange, `${c.name}: 2nd Escape`).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0]?.[0], `${c.name}: 2nd Escape arg`).toBe(
        false
      )

      unmount()
    }
  })

  it("P6-15: closing the mobile sidebar Sheet via Escape suppresses SidebarTrigger's Tooltip on focus return", () => {
    const origMatchMedia = window.matchMedia
    const origInnerWidth = window.innerWidth
    try {
      Object.defineProperty(window, "innerWidth", {
        configurable: true,
        writable: true,
        value: 390,
      })
      window.matchMedia = vi.fn().mockImplementation((query: string) => {
        const maxMatch = query.match(/max-width:\s*(\d+)px/)
        const minMatch = query.match(/min-width:\s*(\d+)px/)
        const matches = maxMatch
          ? 390 <= Number(maxMatch[1])
          : minMatch
            ? 390 >= Number(minMatch[1])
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

      render(
        <TooltipProvider delay={0}>
          <SidebarProvider>
            <SidebarTrigger />
            <Sidebar>
              <SidebarContent>Nav</SidebarContent>
            </Sidebar>
          </SidebarProvider>
        </TooltipProvider>
      )

      const trigger = screen.getByRole("button", { name: "Toggle Sidebar" })
      const origMatches = trigger.matches.bind(trigger)
      vi.spyOn(trigger, "matches").mockImplementation((sel) =>
        sel === ":focus-visible" ? true : origMatches(sel)
      )

      // Open mobile sidebar Sheet
      fireEvent.click(trigger)
      const sheet = document.querySelector<HTMLElement>(
        '[data-sidebar="sidebar"][data-mobile="true"][data-open]'
      )
      expect(sheet).not.toBeNull()

      // Closing via Escape returns focus to SidebarTrigger without popping its desktop Tooltip
      fireEvent.keyDown(sheet!, { key: "Escape", bubbles: true })
      fireEvent.focus(trigger)
      expect(
        document.querySelector('[data-slot="tooltip-content"][data-open]')
      ).toBeNull()

      // On desktop, SidebarTrigger's Tooltip still opens normally on focus-visible.
      Object.defineProperty(window, "innerWidth", {
        configurable: true,
        writable: true,
        value: 1440,
      })
      window.matchMedia = vi.fn().mockImplementation((query: string) => {
        const maxMatch = query.match(/max-width:\s*(\d+)px/)
        const minMatch = query.match(/min-width:\s*(\d+)px/)
        const matches = maxMatch
          ? 1440 <= Number(maxMatch[1])
          : minMatch
            ? 1440 >= Number(minMatch[1])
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
      const { unmount: unmountDesktop } = render(
        <TooltipProvider delay={0}>
          <SidebarProvider>
            <SidebarTrigger aria-label="Desktop Toggle Sidebar" />
            <Sidebar>
              <SidebarContent>Nav</SidebarContent>
            </Sidebar>
          </SidebarProvider>
        </TooltipProvider>
      )
      const desktopTrigger = screen.getByRole("button", {
        name: "Desktop Toggle Sidebar",
      })
      const origDesktopMatches = desktopTrigger.matches.bind(desktopTrigger)
      vi.spyOn(desktopTrigger, "matches").mockImplementation((sel) =>
        sel === ":focus-visible" ? true : origDesktopMatches(sel)
      )
      fireEvent.focus(desktopTrigger)
      expect(
        document.querySelector('[data-slot="tooltip-content"][data-open]')
      ).not.toBeNull()
      unmountDesktop()
    } finally {
      Object.defineProperty(window, "innerWidth", {
        configurable: true,
        writable: true,
        value: origInnerWidth,
      })
      window.matchMedia = origMatchMedia
    }
  })

  it("P6-17: ColumnsContextMenu and MobileSidebarSheet preserve their primitive's canonical data-slot", () => {
    // 1. ColumnsContextMenu keeps data-slot="dropdown-menu-content" on the popup
    //    and blocks Pager's fallback ArrowRight navigation via canonical overlay detection.
    const onNext = vi.fn()
    const { unmount: unmountCols } = render(
      <>
        <Pager
          total={48}
          offset={0}
          count={20}
          page={1}
          pageSize={20}
          hasPrev={false}
          hasNext
          onPrev={() => {}}
          onNext={onNext}
          onPageChange={() => {}}
        />
        <ColumnsContextMenu
          open={{ x: 100, y: 100 }}
          onClose={() => {}}
          visibility={{
            columns: [
              { id: "name", label: "Name", hideable: false },
              { id: "owner", label: "Owner" },
            ],
            hidden: new Set(),
            customised: false,
            isVisible: () => true,
            setVisible: () => {},
            reset: () => {},
          }}
        />
      </>
    )
    const colsPopup = document.querySelector<HTMLElement>(
      '[data-slot="dropdown-menu-content"][data-columns-menu][data-open]'
    )
    expect(colsPopup).not.toBeNull()
    expect(
      document.querySelector('[data-slot="columns-context-menu"]')
    ).toBeNull()
    expect(
      colsPopup?.querySelector('[data-slot="dropdown-menu-group"]')
    ).not.toBeNull()
    fireEvent.keyDown(document.body, { key: "ArrowRight" })
    expect(onNext).not.toHaveBeenCalled()
    unmountCols()

    // 2. MobileSidebarSheet keeps data-slot="sheet-content" and omits hidden close button
    const origMatchMedia = window.matchMedia
    const origInnerWidth = window.innerWidth
    try {
      Object.defineProperty(window, "innerWidth", {
        configurable: true,
        writable: true,
        value: 390,
      })
      window.matchMedia = vi.fn().mockImplementation((query: string) => {
        const maxMatch = query.match(/max-width:\s*(\d+)px/)
        const minMatch = query.match(/min-width:\s*(\d+)px/)
        const matches = maxMatch
          ? 390 <= Number(maxMatch[1])
          : minMatch
            ? 390 >= Number(minMatch[1])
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

      render(
        <TooltipProvider delay={0}>
          <SidebarProvider>
            <SidebarTrigger />
            <Sidebar>
              <SidebarContent>Nav</SidebarContent>
            </Sidebar>
          </SidebarProvider>
        </TooltipProvider>
      )

      fireEvent.click(screen.getByRole("button", { name: "Toggle Sidebar" }))
      const mobileSheet = document.querySelector<HTMLElement>(
        '[data-slot="sheet-content"][data-sidebar="sidebar"][data-mobile="true"][data-open]'
      )
      expect(mobileSheet).not.toBeNull()
      expect(
        document.querySelector('[data-slot="sidebar"][data-mobile="true"]')
      ).toBeNull()
      expect(
        mobileSheet?.querySelector('[data-slot="sheet-close"]')
      ).toBeNull()
      expect(hasOpenModalOverlay()).toBe(true)
      expect(hasOpenModalOverlay(mobileSheet)).toBe(false)
    } finally {
      Object.defineProperty(window, "innerWidth", {
        configurable: true,
        writable: true,
        value: origInnerWidth,
      })
      window.matchMedia = origMatchMedia
    }
  })

  it("P6-18: StatusChip and DemoStatusChip close on Cmd+K, dismissShellOverlays, pathname change, and plain link clicks (while keeping focus off body after palette Esc)", async () => {
    // 1. Cmd+K closes StatusChip immediately and Esc returns focus to its trigger.
    {
      const { unmount } = render(
        <ThemeProvider>
          <TooltipProvider>
            <div data-slot="shell-actions">
              <CommandPalette nav={[]} />
              <StatusChip
                tone="ok"
                label="Synced"
                title="Sync"
                actions={<Button size="sm">Sync now</Button>}
              >
                <p>Details</p>
              </StatusChip>
            </div>
          </TooltipProvider>
        </ThemeProvider>
      )
      const trigger = screen.getByRole("button", { name: /Synced/ })
      fireEvent.click(trigger)
      expect(
        document.querySelectorAll('[data-slot="popover-content"][data-open]')
      ).toHaveLength(1)
      const actionBtn = screen.getByRole("button", { name: "Sync now" })
      actionBtn.focus()

      fireEvent.keyDown(window, { key: "k", ctrlKey: true })
      expect(
        document.querySelectorAll('[data-slot="popover-content"][data-open]')
      ).toHaveLength(0)
      expect(
        document.querySelectorAll('[data-slot="dialog-content"][data-open]')
      ).toHaveLength(1)

      const dlg = document.querySelector<HTMLElement>(
        '[data-slot="dialog-content"][data-open]'
      )!
      dlg.focus()
      fireEvent.keyDown(dlg, { key: "Escape", bubbles: true })
      await act(async () => {})
      expect(
        document.querySelectorAll('[data-slot="popover-content"][data-open]')
      ).toHaveLength(0)
      expect(
        document.querySelectorAll('[data-slot="dialog-content"][data-open]')
      ).toHaveLength(0)
      expect(document.activeElement).toBe(trigger)
      unmount()
    }

    // 2. dismissShellOverlays('guard' | 'route') and pathname change close StatusChip.
    {
      const { rerender, unmount } = render(
        <StatusChip tone="ok" label="Synced" title="Sync">
          <p>Details</p>
        </StatusChip>
      )
      fireEvent.click(screen.getByRole("button", { name: /Synced/ }))
      expect(
        document.querySelectorAll('[data-slot="popover-content"][data-open]')
      ).toHaveLength(1)
      act(() => dismissShellOverlays("guard"))
      expect(
        document.querySelectorAll('[data-slot="popover-content"][data-open]')
      ).toHaveLength(0)

      fireEvent.click(screen.getByRole("button", { name: /Synced/ }))
      expect(
        document.querySelectorAll('[data-slot="popover-content"][data-open]')
      ).toHaveLength(1)
      mockPathname = "/demo/items"
      rerender(
        <StatusChip tone="ok" label="Synced" title="Sync">
          <p>Details</p>
        </StatusChip>
      )
      expect(
        document.querySelectorAll('[data-slot="popover-content"][data-open]')
      ).toHaveLength(0)
      unmount()
    }

    // 3. DemoStatusChip closes on plain Issues link click and stays open on modifier-click.
    {
      const { unmount } = render(
        <DemoStatusChip
          initial={{
            healthy: 10,
            degraded: 2,
            failed: 1,
            paused: 0,
            maintenanceMode: false,
            lastCheckAt: "2026-12-05T10:00:00Z",
          }}
        />
      )
      fireEvent.click(screen.getByRole("button", { name: /Workspace runtime/ }))
      const issuesLink = screen.getByRole("link", { name: /Issues/ })
      fireEvent.click(issuesLink, { metaKey: true })
      expect(
        document.querySelectorAll('[data-slot="popover-content"][data-open]')
      ).toHaveLength(1)
      fireEvent.click(issuesLink)
      expect(
        document.querySelectorAll('[data-slot="popover-content"][data-open]')
      ).toHaveLength(0)
      unmount()
    }
  })

  it("P6-19: opening CommandPalette dismisses every open non-modal popup (Popover, DropdownMenu, ContextMenu, Select, Combobox) and returns focus cleanly on Escape", async () => {
    // Pager jump Popover + Esc focus return
    {
      const { unmount } = render(
        <ThemeProvider>
          <TooltipProvider>
            <CommandPalette nav={[]} />
            <Pager
              total={48}
              offset={0}
              count={20}
              page={1}
              pageSize={20}
              hasPrev={false}
              hasNext
              onPrev={() => {}}
              onNext={() => {}}
              onPageChange={() => {}}
            />
          </TooltipProvider>
        </ThemeProvider>
      )
      const trigger = document.querySelector<HTMLElement>("[data-pager-jump]")!
      fireEvent.click(trigger)
      const input = document.querySelector<HTMLElement>(
        '[data-slot="pager-jump-popover"] input'
      )!
      input.focus()
      fireEvent.keyDown(window, { key: "k", ctrlKey: true })
      expect(
        document.querySelectorAll('[data-slot="popover-content"][data-open]')
      ).toHaveLength(0)
      expect(
        document.querySelectorAll('[data-slot="dialog-content"][data-open]')
      ).toHaveLength(1)
      const dlg = document.querySelector<HTMLElement>(
        '[data-slot="dialog-content"][data-open]'
      )!
      dlg.focus()
      fireEvent.keyDown(dlg, { key: "Escape", bubbles: true })
      await act(async () => {})
      expect(document.activeElement).toBe(trigger)
      unmount()
    }

    // DateField, MultiSelect, ColumnsContextMenu, RowMenu, PageSizeSelect, SearchSelect, ContextMenu
    const cases: Array<{
      name: string
      selector: string
      run: () => () => void
    }> = [
      {
        name: "DateField",
        selector: '[data-slot="popover-content"][data-open]',
        run: () => {
          const { unmount } = render(
            <ThemeProvider>
              <TooltipProvider>
                <CommandPalette nav={[]} />
                <DateField aria-label="Start date" today="2026-12-05" />
              </TooltipProvider>
            </ThemeProvider>
          )
          fireEvent.click(screen.getByRole("button", { name: /^Start date/ }))
          return unmount
        },
      },
      {
        name: "MultiSelect",
        selector: '[data-slot="select-content"][data-open]',
        run: () => {
          const { unmount } = render(
            <ThemeProvider>
              <TooltipProvider>
                <CommandPalette nav={[]} />
                <MultiSelect
                  aria-label="Status"
                  options={[
                    { value: "ok", label: "Healthy" },
                    { value: "warn", label: "Degraded" },
                  ]}
                  value={[]}
                  onChange={() => {}}
                />
              </TooltipProvider>
            </ThemeProvider>
          )
          fireEvent.click(screen.getByRole("button", { name: "Status" }))
          return unmount
        },
      },
      {
        name: "RowMenu",
        selector: '[data-slot="dropdown-menu-content"][data-open]',
        run: () => {
          const { unmount } = render(
            <ThemeProvider>
              <TooltipProvider>
                <CommandPalette nav={[]} />
                <RowMenu
                  label="Row actions"
                  items={[
                    { label: "Edit", onSelect: () => {} },
                    { label: "Pause", onSelect: () => {} },
                  ]}
                />
              </TooltipProvider>
            </ThemeProvider>
          )
          fireEvent.click(screen.getByRole("button", { name: "Row actions" }))
          return unmount
        },
      },
      {
        name: "ColumnsContextMenu",
        selector: '[data-slot="dropdown-menu-content"][data-open]',
        run: () => {
          function ControlledCols() {
            const [pos, setPos] = useState<{ x: number; y: number } | null>({
              x: 100,
              y: 100,
            })
            return (
              <ThemeProvider>
                <TooltipProvider>
                  <CommandPalette nav={[]} />
                  <ColumnsContextMenu
                    open={pos}
                    onClose={() => setPos(null)}
                    visibility={{
                      columns: [
                        { id: "name", label: "Name", hideable: false },
                        { id: "owner", label: "Owner" },
                      ],
                      hidden: new Set(),
                      customised: false,
                      isVisible: () => true,
                      setVisible: () => {},
                      reset: () => {},
                    }}
                  />
                </TooltipProvider>
              </ThemeProvider>
            )
          }
          const { unmount } = render(<ControlledCols />)
          return unmount
        },
      },
      {
        name: "PageSizeSelect",
        selector: '[data-slot="select-content"][data-open]',
        run: () => {
          const { unmount } = render(
            <ThemeProvider>
              <TooltipProvider>
                <CommandPalette nav={[]} />
                <PageSizeSelect value={20} onChange={() => {}} />
              </TooltipProvider>
            </ThemeProvider>
          )
          fireEvent.click(
            screen.getByRole("combobox", { name: "Rows per page" })
          )
          return unmount
        },
      },
      {
        name: "SearchSelect",
        selector: '[data-slot="combobox-content"][data-open]',
        run: () => {
          const { unmount } = render(
            <ThemeProvider>
              <TooltipProvider>
                <CommandPalette nav={[]} />
                <SearchSelect
                  aria-label="Target item"
                  placeholder="Pick item"
                  options={[
                    { value: "a", label: "Alpha" },
                    { value: "b", label: "Beta" },
                  ]}
                  value="a"
                  onChange={() => {}}
                />
              </TooltipProvider>
            </ThemeProvider>
          )
          fireEvent.click(screen.getByRole("button", { name: "Show options" }))
          return unmount
        },
      },
      {
        name: "ContextMenu",
        selector: '[data-slot="context-menu-content"][data-open]',
        run: () => {
          const { unmount } = render(
            <ThemeProvider>
              <TooltipProvider>
                <CommandPalette nav={[]} />
                <ContextMenu>
                  <ContextMenuTrigger>Right click zone</ContextMenuTrigger>
                  <ContextMenuContent>
                    <ContextMenuItem>Copy ID</ContextMenuItem>
                  </ContextMenuContent>
                </ContextMenu>
              </TooltipProvider>
            </ThemeProvider>
          )
          fireEvent.contextMenu(screen.getByText("Right click zone"))
          return unmount
        },
      },
    ]

    for (const c of cases) {
      const unmount = c.run()
      expect(
        document.querySelectorAll(c.selector).length,
        `${c.name}: open before Cmd+K`
      ).toBe(1)
      fireEvent.keyDown(window, { key: "k", ctrlKey: true })
      expect(
        document.querySelectorAll(c.selector).length,
        `${c.name}: closed on Cmd+K`
      ).toBe(0)
      expect(
        document.querySelectorAll('[data-slot="dialog-content"][data-open]')
          .length,
        `${c.name}: palette open`
      ).toBe(1)
      unmount()
    }
  })

  it("P6-20: formBarPadding() accounts for floating BulkBar bottom offset while keeping bottom-flush FormBar unchanged and ignoring inline BulkBar", () => {
    const origInnerHeight = window.innerHeight
    try {
      Object.defineProperty(window, "innerHeight", {
        configurable: true,
        writable: true,
        value: 900,
      })

      // 1. Floating BulkBar (48px tall, bottom-4 = 16px above viewport bottom -> top=836, bottom=884)
      const bulk = document.createElement("div")
      bulk.dataset.slot = "bulk-bar"
      bulk.dataset.variant = "footer"
      bulk.dataset.state = "open"
      document.body.appendChild(bulk)
      vi.spyOn(bulk, "getBoundingClientRect").mockReturnValue({
        top: 836,
        bottom: 884,
        height: 48,
        width: 500,
        left: 470,
        right: 970,
        x: 470,
        y: 836,
        toJSON: () => {},
      } as DOMRect)
      expect(formBarPadding().bottom).toBe(72)

      // Wrapped floating BulkBar (86px tall, top=798, bottom=884 -> needs 110px)
      vi.spyOn(bulk, "getBoundingClientRect").mockReturnValue({
        top: 798,
        bottom: 884,
        height: 86,
        width: 500,
        left: 70,
        right: 570,
        x: 70,
        y: 798,
        toJSON: () => {},
      } as DOMRect)
      expect(formBarPadding().bottom).toBe(110)

      // Inline BulkBar is ignored (default 8px padding)
      bulk.dataset.variant = "inline"
      expect(formBarPadding().bottom).toBe(8)
      bulk.remove()

      // 2. Bottom-flush FormBar (56px tall, top=844, bottom=900 -> 64px)
      const formBar = document.createElement("div")
      formBar.dataset.slot = "form-bar"
      document.body.appendChild(formBar)
      vi.spyOn(formBar, "getBoundingClientRect").mockReturnValue({
        top: 844,
        bottom: 900,
        height: 56,
        width: 1440,
        left: 0,
        right: 1440,
        x: 0,
        y: 844,
        toJSON: () => {},
      } as DOMRect)
      expect(formBarPadding().bottom).toBe(64)
      formBar.remove()
    } finally {
      Object.defineProperty(window, "innerHeight", {
        configurable: true,
        writable: true,
        value: origInnerHeight,
      })
    }
  })

  it("P6-21: Escape on an open Tooltip dismisses only the Tooltip and keeps DropdownMenu, ColumnsContextMenu, ContextMenu, Select, and Combobox open", () => {
    // 1. ColumnsContextMenu (modal=false)
    {
      const onClose = vi.fn()
      const { unmount } = render(
        <TooltipProvider delay={0}>
          <Tooltip defaultOpen>
            <TooltipTrigger render={<Button variant="ghost" />}>
              Sidebar
            </TooltipTrigger>
            <TooltipContent>Toggle sidebar</TooltipContent>
          </Tooltip>
          <ColumnsContextMenu
            open={{ x: 100, y: 100 }}
            onClose={onClose}
            visibility={{
              columns: [
                { id: "name", label: "Name", hideable: false },
                { id: "owner", label: "Owner" },
              ],
              hidden: new Set(),
              customised: false,
              isVisible: () => true,
              setVisible: () => {},
              reset: () => {},
            }}
          />
        </TooltipProvider>
      )
      fireEvent.keyDown(document, { key: "Escape" })
      expect(
        document.querySelector('[data-slot="tooltip-content"][data-open]')
      ).toBeNull()
      expect(onClose).not.toHaveBeenCalled()
      fireEvent.keyDown(document, { key: "Escape" })
      expect(onClose).toHaveBeenCalledTimes(1)
      unmount()
    }

    // 2. DropdownMenu
    {
      const onOpenChange = vi.fn()
      const { unmount } = render(
        <TooltipProvider delay={0}>
          <Tooltip defaultOpen>
            <TooltipTrigger render={<Button variant="ghost" />}>
              TipBtn
            </TooltipTrigger>
            <TooltipContent>Outer tip</TooltipContent>
          </Tooltip>
          <DropdownMenu open onOpenChange={onOpenChange}>
            <DropdownMenuTrigger render={<Button />}>Menu</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>Action 1</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </TooltipProvider>
      )
      fireEvent.keyDown(document, { key: "Escape" })
      expect(
        document.querySelector('[data-slot="tooltip-content"][data-open]')
      ).toBeNull()
      expect(onOpenChange).not.toHaveBeenCalled()
      fireEvent.keyDown(document, { key: "Escape" })
      expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything())
      unmount()
    }

    // 3. ContextMenu
    {
      const { unmount } = render(
        <TooltipProvider delay={0}>
          <Tooltip defaultOpen>
            <TooltipTrigger render={<Button variant="ghost" />}>
              TipBtn
            </TooltipTrigger>
            <TooltipContent>Outer tip</TooltipContent>
          </Tooltip>
          <ContextMenu>
            <ContextMenuTrigger>Right click zone</ContextMenuTrigger>
            <ContextMenuContent>
              <ContextMenuItem>Copy ID</ContextMenuItem>
            </ContextMenuContent>
          </ContextMenu>
        </TooltipProvider>
      )
      fireEvent.contextMenu(screen.getByText("Right click zone"))
      fireEvent.keyDown(document, { key: "Escape" })
      expect(
        document.querySelector('[data-slot="tooltip-content"][data-open]')
      ).toBeNull()
      expect(
        document.querySelector('[data-slot="context-menu-content"][data-open]')
      ).not.toBeNull()
      fireEvent.keyDown(document, { key: "Escape" })
      expect(
        document.querySelector('[data-slot="context-menu-content"][data-open]')
      ).toBeNull()
      unmount()
    }

    // 4. SelectField (Base UI Select)
    {
      const { unmount } = render(
        <TooltipProvider delay={0}>
          <Tooltip defaultOpen>
            <TooltipTrigger render={<Button variant="ghost" />}>
              TipBtn
            </TooltipTrigger>
            <TooltipContent>Outer tip</TooltipContent>
          </Tooltip>
          <SelectField
            aria-label="Region"
            value="us"
            onValueChange={() => {}}
            options={[
              { value: "us", label: "US" },
              { value: "eu", label: "EU" },
            ]}
          />
        </TooltipProvider>
      )
      fireEvent.click(screen.getByRole("combobox", { name: "Region" }))
      fireEvent.keyDown(document, { key: "Escape" })
      expect(
        document.querySelector('[data-slot="tooltip-content"][data-open]')
      ).toBeNull()
      expect(
        document.querySelector('[data-slot="select-content"][data-open]')
      ).not.toBeNull()
      fireEvent.keyDown(document, { key: "Escape" })
      expect(
        document.querySelector('[data-slot="select-content"][data-open]')
      ).toBeNull()
      unmount()
    }

    // 5. SearchSelect (Base UI Combobox)
    {
      const { unmount } = render(
        <TooltipProvider delay={0}>
          <Tooltip defaultOpen>
            <TooltipTrigger render={<Button variant="ghost" />}>
              TipBtn
            </TooltipTrigger>
            <TooltipContent>Outer tip</TooltipContent>
          </Tooltip>
          <SearchSelect
            aria-label="Target item"
            placeholder="Pick item"
            options={[
              { value: "a", label: "Alpha" },
              { value: "b", label: "Beta" },
            ]}
            value="a"
            onChange={() => {}}
          />
        </TooltipProvider>
      )
      fireEvent.click(screen.getByRole("button", { name: "Show options" }))
      fireEvent.keyDown(document, { key: "Escape" })
      expect(
        document.querySelector('[data-slot="tooltip-content"][data-open]')
      ).toBeNull()
      expect(
        document.querySelector('[data-slot="combobox-content"][data-open]')
      ).not.toBeNull()
      fireEvent.keyDown(document, { key: "Escape" })
      expect(
        document.querySelector('[data-slot="combobox-content"][data-open]')
      ).toBeNull()
      unmount()
    }
  })

  it("P6-22: LeaveGuardDialog Keep editing returns focus inside an open dirty Sheet or Drawer instead of #main h1", async () => {
    vi.useFakeTimers()

    function DirtySheetHarness() {
      const [open, setOpen] = useState(true)
      const guard = useCloseGuard({ open, onOpenChange: setOpen, dirty: true })
      return (
        <main id="main">
          <h1 tabIndex={-1}>Page heading</h1>
          <Sheet open={open} onOpenChange={guard.onOpenChange}>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Edit sheet</SheetTitle>
                <SheetDescription>Dirty sheet</SheetDescription>
              </SheetHeader>
              <input aria-label="Sheet input" defaultValue="changed" />
              <LeaveGuardDialog guard={guard} changes={["Sheet input"]} />
            </SheetContent>
          </Sheet>
        </main>
      )
    }

    const { unmount } = render(<DirtySheetHarness />)
    document.body.focus()
    fireEvent.keyDown(document, { key: "Escape" })
    const keepBtn = screen.getByRole("button", { name: "Keep editing" })
    keepBtn.focus()
    fireEvent.click(keepBtn)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500)
    })
    const sheet = document.querySelector('[data-slot="sheet-content"]')
    expect(sheet?.contains(document.activeElement)).toBe(true)
    expect(document.activeElement).toBe(screen.getByLabelText("Sheet input"))
    unmount()

    function DirtyDrawerHarness() {
      const [open, setOpen] = useState(true)
      const guard = useCloseGuard({ open, onOpenChange: setOpen, dirty: true })
      return (
        <main id="main">
          <h1 tabIndex={-1}>Page heading</h1>
          <Drawer open={open} onOpenChange={guard.onOpenChange}>
            <DrawerContent>
              <DrawerHeader>
                <DrawerTitle>Edit drawer</DrawerTitle>
                <DrawerDescription>Dirty drawer</DrawerDescription>
              </DrawerHeader>
              <input aria-label="Drawer input" defaultValue="changed" />
              <LeaveGuardDialog guard={guard} changes={["Drawer input"]} />
            </DrawerContent>
          </Drawer>
        </main>
      )
    }

    const { unmount: unmountDrawer } = render(<DirtyDrawerHarness />)
    document.body.focus()
    fireEvent.keyDown(document, { key: "Escape" })
    const keepDrawerBtn = screen.getByRole("button", { name: "Keep editing" })
    keepDrawerBtn.focus()
    fireEvent.click(keepDrawerBtn)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500)
    })
    const drawer = document.querySelector('[data-slot="drawer-popup"]')
    expect(drawer?.contains(document.activeElement)).toBe(true)
    expect(document.activeElement).toBe(screen.getByLabelText("Drawer input"))
    unmountDrawer()
  })

  it("P6-23: BulkBar mounted open with variant='footer' re-attaches its --bulk-bar-height ResizeObserver to the live portaled bar in #shell-foot", () => {
    const callbacks = new Map<Element, Set<ResizeObserverCallback>>()
    const origRO = window.ResizeObserver
    class MockRO {
      cb: ResizeObserverCallback
      els = new Set<Element>()
      constructor(cb: ResizeObserverCallback) {
        this.cb = cb
      }
      observe(el: Element) {
        this.els.add(el)
        if (!callbacks.has(el)) callbacks.set(el, new Set())
        callbacks.get(el)!.add(this.cb)
      }
      unobserve(el: Element) {
        this.els.delete(el)
        callbacks.get(el)?.delete(this.cb)
      }
      disconnect() {
        for (const el of this.els) callbacks.get(el)?.delete(this.cb)
        this.els.clear()
      }
    }
    window.ResizeObserver = MockRO as unknown as typeof ResizeObserver

    let currentHeight = 48
    const offsetHeightSpy = vi
      .spyOn(HTMLElement.prototype, "offsetHeight", "get")
      .mockImplementation(function (this: HTMLElement) {
        return this.getAttribute("data-slot") === "bulk-bar" ? currentHeight : 0
      })

    const foot = document.createElement("div")
    foot.id = "shell-foot"
    document.body.appendChild(foot)

    try {
      const { unmount } = render(
        <BulkBar variant="footer" active count={2} onClear={() => {}}>
          <BulkButton onClick={() => {}}>Pause</BulkButton>
        </BulkBar>
      )
      const liveBar = foot.querySelector<HTMLElement>('[data-slot="bulk-bar"]')!
      // The browser's first call, before the first paint.
      act(() => {
        for (const cb of callbacks.get(liveBar) ?? [])
          cb([], {} as ResizeObserver)
      })
      expect(document.body.style.getPropertyValue("--bulk-bar-height")).toBe(
        "48px"
      )
      currentHeight = 86
      act(() => {
        for (const cb of callbacks.get(liveBar) ?? []) {
          cb([], {} as ResizeObserver)
        }
      })
      expect(document.body.style.getPropertyValue("--bulk-bar-height")).toBe(
        "86px"
      )
      unmount()
    } finally {
      foot.remove()
      offsetHeightSpy.mockRestore()
      window.ResizeObserver = origRO
    }
  })

  it("P6-24: RowMenu with 1 item inside RowSelectContext renders a DropdownMenu containing both the item and Select", () => {
    const selectRow = vi.fn()
    render(
      <TooltipProvider>
        <RowSelectContext value={selectRow}>
          <RowMenu
            label="Actions for row 1"
            items={[{ label: "Edit", onSelect: () => {} }]}
          />
        </RowSelectContext>
      </TooltipProvider>
    )
    const trigger = document.querySelector<HTMLElement>('[data-slot="row-menu"]')
    expect(trigger).not.toBeNull()
    expect(document.querySelector('[data-slot="row-action"]')).toBeNull()

    fireEvent.click(trigger!)
    expect(screen.getByRole("menuitem", { name: "Edit" })).toBeInTheDocument()
    const selectItem = screen.getByRole("menuitem", { name: "Select" })
    expect(selectItem).toBeInTheDocument()
    fireEvent.click(selectItem)
    expect(selectRow).toHaveBeenCalledTimes(1)
  })

  it("E1-2: switching directly from one open MultiSelect to a sibling MultiSelect does not yank focus back and close the new popup", async () => {
    const { unmount } = render(
      <div>
        <MultiSelect
          id="e1-category"
          aria-label="Category"
          value={[]}
          onChange={() => {}}
          options={[
            { value: "billing", label: "Billing" },
            { value: "auth", label: "Auth" },
          ]}
        />
        <MultiSelect
          id="e1-status"
          aria-label="Status"
          value={[]}
          onChange={() => {}}
          options={[
            { value: "active", label: "Active" },
            { value: "paused", label: "Paused" },
          ]}
        />
      </div>
    )

    const catTrigger = document.getElementById("e1-category")!
    const statusTrigger = document.getElementById("e1-status")!

    // Open Category first.
    fireEvent.click(catTrigger)
    expect(catTrigger).toHaveAttribute("aria-expanded", "true")
    expect(screen.getByRole("option", { name: "Billing" })).toBeInTheDocument()

    // Click Status directly while Category is open (pointerdown + mouseup + click).
    await act(async () => {
      fireEvent.pointerDown(statusTrigger)
      fireEvent.mouseDown(statusTrigger)
      statusTrigger.focus()
      fireEvent.pointerUp(statusTrigger)
      fireEvent.mouseUp(statusTrigger)
      fireEvent.click(statusTrigger)
      await Promise.resolve()
      await Promise.resolve()
    })

    // Category closed without yanking focus back; Status opened and stayed open
    // with its canonical data-slot="select-content".
    expect(catTrigger).toHaveAttribute("aria-expanded", "false")
    expect(statusTrigger).toHaveAttribute("aria-expanded", "true")
    const openPopup = document.querySelector<HTMLElement>(
      '[data-slot="select-content"][data-open]'
    )
    expect(openPopup).not.toBeNull()
    expect(screen.getByRole("option", { name: "Active" })).toBeInTheDocument()
    unmount()
  })
})
