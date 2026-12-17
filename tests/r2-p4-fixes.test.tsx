import { readFileSync } from "node:fs"
import { join } from "node:path"
import { useState } from "react"
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import Link from "next/link"
import { PencilIcon } from "lucide-react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const routerRefresh = vi.fn()
const routerPush = vi.fn()
const routerReplace = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: routerPush,
    replace: routerReplace,
    refresh: routerRefresh,
    back: vi.fn(),
  }),
  usePathname: () => "/demo/items/item-018",
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock("@/components/kit/code-editor", () => ({
  CodeEditor: ({ value }: { value: string }) => <pre>{value}</pre>,
}))

import { ItemDetailScreen } from "@/app/demo/(ashy)/_components/item-detail-screen"
import { demoApi } from "@/app/demo/_lib/api"
import { getItem, resetDemoStore } from "@/app/demo/_lib/store"
import { ButtonsExample } from "@/components/examples/buttons"
import { StatusChipExample } from "@/components/examples/status-chip"
import { AshyProvider } from "@/components/kit/ashy-context"
import { BulkButton } from "@/components/kit/bulk-bar"
import { CopyButton } from "@/components/kit/copy-button"
import { FormBar } from "@/components/kit/form-bar"
import {
  NotificationsBell,
  type Notification,
} from "@/components/kit/notifications-bell"
import { NumberField } from "@/components/kit/number-field"
import { OverflowList } from "@/components/kit/overflow-list"
import { RowMenu } from "@/components/kit/row-menu"
import { Segmented } from "@/components/kit/segmented"
import { Tag } from "@/components/kit/tag"
import { ThemeSwitcher } from "@/components/kit/theme-switcher"
import { ThemeProvider } from "@/components/theme-provider"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button, buttonVariants } from "@/components/ui/button"
import { CodeBlockCopyButton } from "@/components/ui/code-block"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSub,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerTitle,
} from "@/components/ui/drawer"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Sidebar,
  SidebarContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "@/components/ui/sidebar"
import {
  SEGMENTED_IDLE,
  SEGMENTED_ITEM,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import { Toggle, toggleVariants } from "@/components/ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { TooltipProvider } from "@/components/ui/tooltip"
import { TreeList } from "@/components/widgets/tree-list"
import { DEFAULT_THEME } from "@/lib/themes"

const ROOT = join(__dirname, "..")

describe("r2 P4 fixes (buttons and clickable chips)", () => {
  beforeEach(() => {
    resetDemoStore()
    routerRefresh.mockReset()
    routerPush.mockReset()
    routerReplace.mockReset()
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("P4-1: Button nativeButton={false} with Link/a render preserves semantic <a> without role='button' or Space activation", () => {
    const onLinkClick = vi.fn((e: React.MouseEvent) => e.preventDefault())
    const onAnchorClick = vi.fn((e: React.MouseEvent) => e.preventDefault())

    render(
      <TooltipProvider>
        <Button
          variant="outline"
          nativeButton={false}
          onClick={onLinkClick}
          render={<Link href="/demo/items" />}
        >
          Open items
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          nativeButton={false}
          aria-label="Link to Clone"
          onClick={onAnchorClick}
          render={<a href="#clone" />}
        >
          #
        </Button>
        <RowMenu
          label="Actions for item-1"
          items={[
            {
              label: "Edit item",
              icon: PencilIcon,
              href: "/demo/items/item-1/edit",
            },
          ]}
        />
      </TooltipProvider>
    )

    const linkBtn = screen.getByRole("link", { name: "Open items" })
    expect(linkBtn.tagName).toBe("A")
    expect(linkBtn).not.toHaveAttribute("role")
    expect(linkBtn).toHaveAttribute("href", "/demo/items")
    expect(linkBtn).toHaveAttribute("data-slot", "button")
    expect(linkBtn).toHaveAttribute("data-variant", "outline")

    // Space does not activate semantic links (it scrolls instead).
    fireEvent.keyDown(linkBtn, { key: " " })
    fireEvent.keyUp(linkBtn, { key: " " })
    expect(onLinkClick).not.toHaveBeenCalled()

    const anchorBtn = screen.getByRole("link", { name: "Link to Clone" })
    expect(anchorBtn.tagName).toBe("A")
    expect(anchorBtn).not.toHaveAttribute("role")
    expect(anchorBtn).toHaveAttribute("href", "#clone")
    fireEvent.keyDown(anchorBtn, { key: " " })
    fireEvent.keyUp(anchorBtn, { key: " " })
    expect(onAnchorClick).not.toHaveBeenCalled()

    const rowActionLink = screen.getByRole("link", { name: "Edit item" })
    expect(rowActionLink.tagName).toBe("A")
    expect(rowActionLink).not.toHaveAttribute("role")
    expect(rowActionLink).toHaveAttribute("href", "/demo/items/item-1/edit")
    expect(rowActionLink).toHaveAttribute("data-slot", "row-action")
  })

  it("P4-2: TreeList fold button and OverflowList label-kind '+N more' apply touch-hit with decorative stack on wrapper", () => {
    render(
      <div>
        <TreeList
          label="Policies"
          nodes={[
            { key: "root", parent: null, title: "BasePolicy", href: "/p/root" },
            { key: "child", parent: "root", title: "ChildPolicy", href: "/p/child" },
          ]}
        />
        <OverflowList noun="tags" max={2}>
          {Array.from({ length: 5 }, (_, i) => (
            <Tag key={i}>tag-{i}</Tag>
          ))}
        </OverflowList>
      </div>
    )

    const foldBtn = screen.getByRole("button", { name: "Fold BasePolicy" })
    expect(foldBtn.className.split(/\s+/)).toContain("touch-hit")
    expect(foldBtn.className.split(/\s+/)).toContain("relative")

    const labelMore = document.querySelector<HTMLElement>(
      '[data-slot="overflow-list"] [data-overflow-more="label"]'
    )!
    expect(labelMore).toBeTruthy()
    expect(labelMore.className.split(/\s+/)).toContain("touch-hit")
    expect(labelMore.className.split(/\s+/)).toContain("relative")

    const kitCss = readFileSync(join(ROOT, "app/kit.css"), "utf8")
    expect(kitCss).not.toContain('li:has(> [data-overflow-more="label"])::before')
    expect(kitCss).not.toContain('li:has(> [data-overflow-more="label"])::after')
    expect(kitCss).not.toContain('[data-overflow-more="label"]::after')
    expect(labelMore.className).toContain("bg-pill")
    expect(labelMore.className).toContain("border-border")
  })

  it("P4-3: CopyButton and CodeBlockCopyButton keep their tooltip open on click to show 'Copied'", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    })

    render(
      <TooltipProvider delay={0}>
        <CopyButton value="item-001" label="item ID" />
        <CodeBlockCopyButton value="{}" label="settings.json" />
      </TooltipProvider>
    )

    const copyBtn = screen.getByRole("button", { name: "Copy item ID" })
    fireEvent.focus(copyBtn)
    await waitFor(() => {
      expect(screen.getByText("Copy item ID")).toBeInTheDocument()
    })
    fireEvent.click(copyBtn)
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith("item-001")
      expect(screen.getByText("Copied")).toBeInTheDocument()
    })

    cleanup()
    render(
      <TooltipProvider delay={0}>
        <CodeBlockCopyButton value="{}" label="settings.json" />
      </TooltipProvider>
    )
    const cbBtn = screen.getByRole("button", { name: "Copy settings.json" })
    fireEvent.focus(cbBtn)
    await waitFor(() => {
      expect(screen.getByText("Copy settings.json")).toBeInTheDocument()
    })
    fireEvent.click(cbBtn)
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith("{}")
      expect(screen.getByText("Copied")).toBeInTheDocument()
    })
  })

  it("P4-4 & P4-5: Button and Toggle share cursor-pointer / disabled:cursor-not-allowed and Toggle includes touch-hit", () => {
    const btnClasses = buttonVariants()
    expect(btnClasses.split(/\s+/)).toContain("cursor-pointer")
    expect(btnClasses.split(/\s+/)).toContain("disabled:cursor-not-allowed")
    expect(btnClasses.split(/\s+/)).toContain("aria-disabled:cursor-not-allowed")
    expect(btnClasses.split(/\s+/)).not.toContain("disabled:pointer-events-none")

    const toggleClasses = toggleVariants()
    expect(toggleClasses.split(/\s+/)).toContain("touch-hit")
    expect(toggleClasses.split(/\s+/)).toContain("relative")
    expect(toggleClasses.split(/\s+/)).toContain("cursor-pointer")
    expect(toggleClasses.split(/\s+/)).toContain("disabled:cursor-not-allowed")

    render(
      <div>
        <ToggleGroup variant="outline" size="sm" defaultValue={["table"]}>
          <ToggleGroupItem value="table" aria-label="Table view">
            Table
          </ToggleGroupItem>
        </ToggleGroup>
        <Toggle variant="outline" size="sm" aria-label="Pin">
          Pin
        </Toggle>
      </div>
    )
    const item = screen.getByRole("button", { name: "Table view" })
    const pin = screen.getByRole("button", { name: "Pin" })
    for (const el of [item, pin]) {
      expect(el.className.split(/\s+/)).toContain("touch-hit")
      expect(el.className.split(/\s+/)).toContain("relative")
      expect(el.className.split(/\s+/)).toContain("cursor-pointer")
    }
  })

  it("P4-6: StatusChipExample 'Sync now' uses ActionButton (stable label, aria-busy, retains focus)", async () => {
    render(<StatusChipExample />)
    fireEvent.click(screen.getByRole("button", { name: /Synced/i }))
    const syncBtn = await screen.findByRole("button", { name: "Sync now" })
    syncBtn.focus()
    expect(document.activeElement).toBe(syncBtn)

    fireEvent.click(syncBtn)
    expect(syncBtn).toHaveTextContent("Sync now")
    expect(syncBtn).toHaveAttribute("aria-busy", "true")
    expect(syncBtn).toHaveAttribute("aria-disabled", "true")
    expect(syncBtn).not.toHaveAttribute("disabled")
    expect(document.activeElement).toBe(syncBtn)
  })

  it("P4-7: ItemDetailScreen defers router.refresh() until after action.run() settles so Pause/Resume never flips mid-spin", async () => {
    vi.useFakeTimers()
    const initial = getItem("item-018")!
    const resumed = { ...initial, status: "active" as const }
    const resumeSpy = vi
      .spyOn(demoApi, "resumeItem")
      .mockResolvedValueOnce(resumed)

    render(
      <AshyProvider now={initial.updatedAt}>
        <ItemDetailScreen initial={{ ...initial, status: "paused" }} />
      </AshyProvider>
    )

    const btn = screen.getByRole("button", { name: "Resume" })
    fireEvent.click(btn)

    // Let the API promise resolve while still inside MIN_ACTION_MS (350ms).
    await act(async () => {
      await Promise.resolve()
      await vi.advanceTimersByTimeAsync(120)
    })

    expect(resumeSpy).toHaveBeenCalledWith(initial.id)
    expect(btn).toHaveAttribute("aria-busy", "true")
    expect(btn).toHaveTextContent("Resume")
    expect(routerRefresh).not.toHaveBeenCalled()

    // Once MIN_ACTION_MS completes, state updates and router.refresh() fires atomically.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300)
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })

    expect(routerRefresh).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("button", { name: "Pause" })).not.toHaveAttribute(
      "aria-busy"
    )
  })

  it("P4-9: Badges and Lists docs match live StatusBadge UNKNOWN_STATUS and Disclosure Collapsible implementations", () => {
    const badgesPage = readFileSync(
      join(ROOT, "app/(docs)/components/badges/page.tsx"),
      "utf8"
    )
    expect(badgesPage).not.toContain("raw value as")
    expect(badgesPage).toContain("unknown")

    const listsPage = readFileSync(
      join(ROOT, "app/(docs)/components/lists/page.tsx"),
      "utf8"
    )
    expect(listsPage).not.toContain("Native <code>details</code>")
    expect(listsPage).toContain("Base UI <code>Collapsible</code>")
  })

  it("P4-10: destructive BulkButton guards danger hover classes with not-aria-disabled", () => {
    const onClick = vi.fn()
    render(
      <BulkButton destructive blocked onClick={onClick}>
        Delete
      </BulkButton>
    )
    const btn = screen.getByRole("button", { name: "Delete" })
    expect(btn).toHaveAttribute("aria-disabled", "true")
    const tokens = btn.className.split(/\s+/)
    const hoverTokens = tokens.filter((t) => t.includes("hover:"))
    expect(hoverTokens.length).toBeGreaterThan(0)
    for (const token of hoverTokens) {
      expect(token).toContain("not-aria-disabled:")
    }
    fireEvent.click(btn)
    expect(onClick).not.toHaveBeenCalled()
  })

  it("P4-11: ThemeSwitcher mode radios, TabsTrigger, Segmented, AccordionTrigger, and disabled TreeList fold share P4-4 cursor rules", async () => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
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
    const segItemTokens = SEGMENTED_ITEM.split(/\s+/)
    expect(segItemTokens).toContain("cursor-pointer")
    expect(segItemTokens).toContain("disabled:cursor-not-allowed")
    expect(segItemTokens).toContain("aria-disabled:cursor-not-allowed")
    expect(segItemTokens).not.toContain("disabled:pointer-events-none")
    for (const token of SEGMENTED_IDLE.split(/\s+/)) {
      if (token.includes("hover:")) {
        expect(token).toContain("not-disabled:not-aria-disabled:")
      }
    }

    render(
      <ThemeProvider initialTheme={DEFAULT_THEME} initialGray="graphite">
        <TooltipProvider>
          <ThemeSwitcher />
          <Tabs defaultValue="a">
            <TabsList>
              <TabsTrigger value="a">Overview</TabsTrigger>
              <TabsTrigger value="b" disabled>
                Locked
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <Segmented
            label="Range"
            value="24h"
            onChange={vi.fn()}
            options={[
              { value: "24h", label: "24h" },
              { value: "7d", label: "7 days", disabled: true },
            ]}
          />
          <Accordion>
            <AccordionItem value="one">
              <AccordionTrigger>Retry policy</AccordionTrigger>
              <AccordionContent>Details</AccordionContent>
            </AccordionItem>
          </Accordion>
          <TreeList
            label="Policies"
            query="Child"
            nodes={[
              { key: "root", parent: null, title: "BasePolicy", href: "/p/root" },
              { key: "child", parent: "root", title: "ChildPolicy", href: "/p/child" },
            ]}
          />
        </TooltipProvider>
      </ThemeProvider>
    )

    fireEvent.click(screen.getByRole("button", { name: /^Appearance/ }))
    const lightRadio = await screen.findByRole("radio", { name: "Light" })
    expect(lightRadio.className.split(/\s+/)).toContain("cursor-pointer")

    const tab = screen.getByRole("tab", { name: "Overview" })
    const lockedTab = screen.getByRole("tab", { name: "Locked" })
    for (const el of [tab, lockedTab]) {
      const cls = el.className.split(/\s+/)
      expect(cls).toContain("cursor-pointer")
      expect(cls).toContain("disabled:cursor-not-allowed")
      expect(cls).toContain("aria-disabled:cursor-not-allowed")
      expect(cls).not.toContain("aria-disabled:pointer-events-none")
      expect(cls).not.toContain("disabled:pointer-events-none")
    }

    const seg = screen.getByRole("radio", { name: "24h" })
    expect(seg.className.split(/\s+/)).toContain("cursor-pointer")
    expect(seg.className.split(/\s+/)).toContain("disabled:cursor-not-allowed")

    const acc = screen.getByRole("button", { name: "Retry policy" })
    const accCls = acc.className.split(/\s+/)
    expect(accCls).toContain("cursor-pointer")
    expect(accCls).toContain("disabled:cursor-not-allowed")
    expect(accCls).toContain("aria-disabled:cursor-not-allowed")
    expect(accCls).not.toContain("aria-disabled:pointer-events-none")

    const foldBtn = screen.getByRole("button", { name: "Fold BasePolicy" })
    expect(foldBtn).toBeDisabled()
    expect(foldBtn.className.split(/\s+/)).toContain("cursor-not-allowed")
    expect(foldBtn.className.split(/\s+/)).not.toContain("cursor-default")
  })

  it("P4-12: NotificationsBell Mark read / unread tooltip stays open on click and swaps label", async () => {
    function StatefulBell() {
      const [items, setItems] = useState<Notification[]>([
        { id: "n-1", title: "Job failed", read: false, href: "/items/1" },
      ])
      return (
        <TooltipProvider delay={0}>
          <NotificationsBell
            items={items}
            unread={items.filter((i) => !i.read).length}
            onMarkRead={(item, read) => {
              setItems((prev) =>
                prev.map((n) => (n.id === item.id ? { ...n, read } : n))
              )
            }}
          />
        </TooltipProvider>
      )
    }

    render(<StatefulBell />)
    fireEvent.click(screen.getByRole("button", { name: /^Notifications/ }))
    const markBtn = await screen.findByRole("button", { name: "Mark read" })
    fireEvent.focus(markBtn)
    await waitFor(() => {
      expect(screen.getByText("Mark read")).toBeInTheDocument()
    })
    fireEvent.click(markBtn)
    await waitFor(() => {
      expect(markBtn).toHaveAttribute("aria-label", "Mark unread")
      expect(screen.getByText("Mark unread")).toBeInTheDocument()
    })
  })

  it("P4-13: docs Code avoids clipping CopyButton touch-hit and Example summary expands to 40px on coarse pointers", () => {
    const codeSrc = readFileSync(join(ROOT, "components/docs/code.tsx"), "utf8")
    expect(codeSrc).not.toContain("overflow-clip")
    expect(codeSrc).toContain("relative z-1")
    expect(codeSrc).toContain("rounded-t-[calc(var(--radius-lg)-1px)]")
    expect(codeSrc).toContain("rounded-b-[calc(var(--radius-lg)-1px)]")

    const docSrc = readFileSync(join(ROOT, "components/docs/doc.tsx"), "utf8")
    expect(docSrc).toContain("pointer-coarse:min-h-10")

    const buttonsExampleSrc = readFileSync(
      join(ROOT, "components/examples/buttons.tsx"),
      "utf8"
    )
    expect(buttonsExampleSrc).toContain("pointer-coarse:gap-3")
  })

  it("P4-14: Buttons docs and ButtonsExample follow ActionButton busy contract with no ellipsis", () => {
    render(
      <TooltipProvider>
        <ButtonsExample />
      </TooltipProvider>
    )
    expect(screen.queryByRole("button", { name: "Saving..." })).toBeNull()
    const busyBtn = screen.getByRole("button", { name: "Save" })
    expect(busyBtn).toHaveAttribute("aria-busy", "true")
    expect(busyBtn).toHaveAttribute("aria-disabled", "true")
    expect(busyBtn).not.toHaveAttribute("disabled")

    const buttonsPage = readFileSync(
      join(ROOT, "app/(docs)/components/buttons/page.tsx"),
      "utf8"
    )
    expect(buttonsPage).not.toContain("Saving...")
    expect(buttonsPage).toContain("ActionButton")
    expect(buttonsPage).toContain("aria-busy")
  })

  it("P4-11 & P4-13 (F5): NumberField steppers follow P4-4 cursor rules and unclipped 40px coarse-pointer touch-hit", () => {
    const onChange = vi.fn()
    const { container } = render(
      <NumberField
        id="f5-qty"
        aria-label="Quantity"
        defaultValue={1}
        min={1}
        max={10}
        step={1}
        onValueChange={onChange}
      />
    )

    const group = container.querySelector<HTMLElement>(
      '[data-slot="number-field-group"]'
    )!
    const dec = container.querySelector<HTMLButtonElement>(
      '[data-slot="number-field-decrement"]'
    )!
    const inc = container.querySelector<HTMLButtonElement>(
      '[data-slot="number-field-increment"]'
    )!

    // P4-13: group drops overflow-clip so 40x40 ::after touch-hit clears the 1px border;
    // inner ends stay rounded to match the outer border radius.
    expect(group.className.split(/\s+/)).not.toContain("overflow-clip")
    expect(dec.className.split(/\s+/)).toContain(
      "rounded-l-[max(0px,calc(var(--radius-lg)-1px))]"
    )
    expect(inc.className.split(/\s+/)).toContain(
      "rounded-r-[max(0px,calc(var(--radius-lg)-1px))]"
    )

    // P4-11 & P4-13: cursor rules + guarded hover + touch-hit on both steppers.
    for (const btn of [dec, inc]) {
      const cls = btn.className.split(/\s+/)
      expect(cls).toContain("touch-hit")
      expect(cls).toContain("relative")
      expect(cls).toContain("cursor-pointer")
      expect(cls).toContain("disabled:cursor-not-allowed")
      expect(cls).toContain("aria-disabled:cursor-not-allowed")
      expect(cls).not.toContain("disabled:pointer-events-none")
      const hoverTokens = cls.filter((t) => t.includes("hover:"))
      expect(hoverTokens.length).toBeGreaterThan(0)
      for (const token of hoverTokens) {
        expect(token).toContain("not-disabled:not-aria-disabled:not-data-readonly:")
      }
    }

    // At min=1, Decrement is disabled (click is a no-op) while Increment steps cleanly.
    expect(dec).toBeDisabled()
    expect(inc).not.toBeDisabled()
    fireEvent.click(dec)
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.click(inc)
    expect(onChange).toHaveBeenLastCalledWith(2)
  })

  it("P4-16: DrawerFooter, DialogFooter, AlertDialogFooter, and SheetFooter size Close/Cancel/Action wrappers to h-10 px-4 on coarse pointers", () => {
    render(
      <>
        <Drawer open onOpenChange={() => {}}>
          <DrawerContent>
            <DrawerTitle>Drawer</DrawerTitle>
            <DrawerDescription>Desc</DrawerDescription>
            <DrawerFooter>
              <Button>Save</Button>
              <DrawerClose render={<Button variant="outline" />}>
                Close
              </DrawerClose>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
        <Dialog open onOpenChange={() => {}}>
          <DialogContent>
            <DialogTitle>Dialog</DialogTitle>
            <DialogDescription>Desc</DialogDescription>
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>
                Cancel
              </DialogClose>
              <Button>Save</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <AlertDialog open onOpenChange={() => {}}>
          <AlertDialogContent>
            <AlertDialogTitle>Confirm</AlertDialogTitle>
            <AlertDialogDescription>Desc</AlertDialogDescription>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction>Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <Sheet open onOpenChange={() => {}}>
          <SheetContent>
            <SheetTitle>Sheet</SheetTitle>
            <SheetDescription>Desc</SheetDescription>
            <SheetFooter>
              <SheetClose render={<Button variant="outline" />}>
                Cancel
              </SheetClose>
              <Button>Apply</Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </>
    )

    const iconGuard =
      ":not([data-size^=icon]):not([class~=size-6]):not([class~=size-7]):not([class~=size-8]):not([class~=size-9])"

    const drawerFooter = document.querySelector<HTMLElement>(
      '[data-slot="drawer-footer"]'
    )!
    expect(drawerFooter.className).toContain(
      "pointer-coarse:[&_[data-slot=drawer-close]]:h-10"
    )
    expect(drawerFooter.className).toContain(
      `pointer-coarse:[&_[data-slot=drawer-close]${iconGuard}]:px-4`
    )

    const dialogFooter = document.querySelector<HTMLElement>(
      '[data-slot="dialog-footer"]'
    )!
    expect(dialogFooter.className).toContain(
      "pointer-coarse:[&_[data-slot=dialog-close]]:h-10"
    )
    expect(dialogFooter.className).toContain(
      `pointer-coarse:[&_[data-slot=dialog-close]${iconGuard}]:px-4`
    )

    const alertFooter = document.querySelector<HTMLElement>(
      '[data-slot="alert-dialog-footer"]'
    )!
    expect(alertFooter.className).toContain(
      "pointer-coarse:[&_[data-slot=alert-dialog-cancel]]:h-10"
    )
    expect(alertFooter.className).toContain(
      `pointer-coarse:[&_[data-slot=alert-dialog-cancel]${iconGuard}]:px-4`
    )
    expect(alertFooter.className).toContain(
      "pointer-coarse:[&_[data-slot=alert-dialog-action]]:h-10"
    )
    expect(alertFooter.className).toContain(
      `pointer-coarse:[&_[data-slot=alert-dialog-action]${iconGuard}]:px-4`
    )

    const sheetFooter = document.querySelector<HTMLElement>(
      '[data-slot="sheet-footer"]'
    )!
    expect(sheetFooter.className).toContain(
      "pointer-coarse:[&_[data-slot=sheet-close]]:h-10"
    )
    expect(sheetFooter.className).toContain(
      `pointer-coarse:[&_[data-slot=sheet-close]${iconGuard}]:px-4`
    )
  })

  it("P4-17: single-item disabled RowMenu icon button is keyboard-focusable so its hint tooltip is reachable", async () => {
    const onSelect = vi.fn()
    render(
      <TooltipProvider delay={0}>
        <RowMenu
          label="Actions for archived-job"
          items={[
            {
              label: "Run job",
              icon: PencilIcon,
              disabled: true,
              hint: "Archived: nothing to run",
              onSelect,
            },
          ]}
        />
      </TooltipProvider>
    )

    const btn = screen.getByRole("button", { name: "Run job" })
    expect(btn).not.toHaveAttribute("disabled")
    expect(btn).toHaveAttribute("aria-disabled", "true")

    btn.focus()
    expect(document.activeElement).toBe(btn)
    fireEvent.click(btn)
    expect(onSelect).not.toHaveBeenCalled()

    await waitFor(() => {
      expect(screen.getByText("Archived: nothing to run")).toBeInTheDocument()
    })
  })

  it("P4-18: DropdownMenuItem, ContextMenuItem, collapsible SidebarMenuButton, and FormBar field-jump buttons use cursor-pointer (and FormBar jumps have touch-hit)", () => {
    render(
      <TooltipProvider>
        <DropdownMenu open onOpenChange={() => {}}>
          <DropdownMenuTrigger render={<Button>Menu</Button>} />
          <DropdownMenuContent>
            <DropdownMenuItem>Reset columns</DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>More</DropdownMenuSubTrigger>
            </DropdownMenuSub>
          </DropdownMenuContent>
        </DropdownMenu>
        <ContextMenu open onOpenChange={() => {}}>
          <ContextMenuTrigger>
            <span>Area</span>
          </ContextMenuTrigger>
          <ContextMenuContent>
            <ContextMenuItem>Copy</ContextMenuItem>
            <ContextMenuSub>
              <ContextMenuSubTrigger>Share</ContextMenuSubTrigger>
            </ContextMenuSub>
          </ContextMenuContent>
        </ContextMenu>
        <SidebarProvider>
          <Sidebar collapsible="none">
            <SidebarContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton>Operations</SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarContent>
          </Sidebar>
        </SidebarProvider>
        <form>
          <FormBar
            form={{
              isNew: false,
              changes: ["Name"],
              problems: [{ name: "name", label: "Name" }],
              otherErrors: [],
            }}
          >
            <Button type="submit">Save</Button>
          </FormBar>
        </form>
      </TooltipProvider>
    )

    const ddItem = document.querySelector<HTMLElement>(
      '[data-slot="dropdown-menu-item"]'
    )!
    const ddSub = document.querySelector<HTMLElement>(
      '[data-slot="dropdown-menu-sub-trigger"]'
    )!
    const cmItem = document.querySelector<HTMLElement>(
      '[data-slot="context-menu-item"]'
    )!
    const cmSub = document.querySelector<HTMLElement>(
      '[data-slot="context-menu-sub-trigger"]'
    )!
    const sidebarBtn = document.querySelector<HTMLElement>(
      'button[data-slot="sidebar-menu-button"]'
    )!
    const formJump = document.querySelector<HTMLElement>("[data-form-jump]")!

    for (const el of [ddItem, ddSub, cmItem, cmSub, sidebarBtn, formJump]) {
      const cls = el.className.split(/\s+/)
      expect(cls).toContain("cursor-pointer")
      expect(cls).not.toContain("cursor-default")
    }
    const jumpCls = formJump.className.split(/\s+/)
    expect(jumpCls).toContain("touch-hit")
    expect(jumpCls).toContain("relative")
  })
})
