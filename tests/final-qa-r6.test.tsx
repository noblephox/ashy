import { useState } from "react"
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

const push = vi.fn()
const replace = vi.fn()
const refresh = vi.fn()
let mockPathname = "/demo/settings"

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace, refresh, back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(),
}))

import { SettingsScreen } from "@/app/demo/(ashy)/_components/settings-screen"
import { getSettings, resetDemoStore } from "@/app/demo/_lib/store"
import CodeEditorImpl from "@/components/kit/code-editor-impl"
import { FormBar } from "@/components/kit/form-bar"
import { FormField } from "@/components/kit/form-layout"
import {
  useFormFieldCheck,
  useFormState,
} from "@/components/kit/form-state"
import {
  useCloseGuard,
  useLeaveGuard,
} from "@/components/kit/leave-guard"
import { LinkButton } from "@/components/kit/link-button"
import { NotificationsBell } from "@/components/kit/notifications-bell"
import { ThemeProvider, useColorTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { TooltipProvider } from "@/components/ui/tooltip"

function stubViewport(width: number) {
  const listeners = new Set<() => void>()
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  })
  window.matchMedia = vi.fn().mockImplementation((query: string) => {
    const maxMatch = query.match(/max-width:\s*(\d+)px/)
    const minMatch = query.match(/min-width:\s*(\d+)px/)
    const isWidthQuery = Boolean(maxMatch || minMatch)
    const computeMatches = () => {
      const w = window.innerWidth
      return maxMatch
        ? w <= Number(maxMatch[1])
        : minMatch
          ? w >= Number(minMatch[1])
          : false
    }
    return {
      get matches() {
        return computeMatches()
      },
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: (_type: string, cb: (event: MediaQueryListEvent) => void) => {
        if (!isWidthQuery) return
        const wrapped = () =>
          cb({
            type: "change",
            matches: computeMatches(),
            media: query,
          } as MediaQueryListEvent)
        listeners.add(wrapped)
      },
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }
  })
  return (nextWidth: number) => {
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      writable: true,
      value: nextWidth,
    })
    for (const cb of listeners) cb()
  }
}

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn()
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  }
})

beforeEach(() => {
  resetDemoStore()
  mockPathname = "/demo/settings"
  push.mockClear()
  replace.mockClear()
  refresh.mockClear()
  document.documentElement.removeAttribute("data-mode")
  document.documentElement.classList.remove("dark")
  localStorage.clear()
  stubViewport(1440)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe("Round 6 QA regressions", () => {
  it("R6-1: FormBar inside a [role='dialog'] does NOT portal into #shell-foot", () => {
    render(
      <div>
        <div id="shell-foot" />
        <Dialog open>
          <DialogContent>
            <DialogTitle>Edit inside dialog</DialogTitle>
            <DialogDescription>Form bar stays inside modal.</DialogDescription>
            <form>
              <FormBar status="Unsaved edits">
                <Button type="submit">Save</Button>
              </FormBar>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    )

    const shellFoot = document.getElementById("shell-foot")!
    expect(shellFoot.querySelector('[data-slot="form-bar"]')).toBeNull()

    const dialog = screen.getByRole("dialog")
    const bar = dialog.querySelector('[data-slot="form-bar"]')
    expect(bar).not.toBeNull()
    expect(bar).not.toHaveAttribute("data-form")
  })

  it("R6-2: useFormState preserves control-level validation error when a field also defines check", () => {
    function ControlWithCheck({ issue }: { issue: string | null }) {
      useFormFieldCheck(() => issue)
      return <input aria-label="Schedule" defaultValue="2026-12-20" />
    }

    function Harness({ controlIssue }: { controlIssue: string | null }) {
      const { form, formRef } = useFormState(
        { schedule: "2026-12-20" },
        {
          schedule: {
            label: "Schedule",
            check: (value) => (value ? null : "Required"),
          },
        }
      )
      return (
        <form
          ref={formRef}
          onSubmit={(e) => {
            e.preventDefault()
            form.check()
          }}
        >
          <FormField form={form} name="schedule" id="schedule-field">
            {() => <ControlWithCheck issue={controlIssue} />}
          </FormField>
          <Button type="submit">Submit</Button>
        </form>
      )
    }

    render(<Harness controlIssue="Enter a valid time" />)
    fireEvent.click(screen.getByRole("button", { name: "Submit" }))

    expect(screen.getByText("Enter a valid time")).toBeInTheDocument()
  })

  it("R6-3: ThemeEffects 'd' hotkey is suppressed while a modal dialog is open and ignores Shift+D", () => {
    function ModeReader() {
      const { mode } = useColorTheme()
      return <output data-testid="mode">{mode}</output>
    }

    const { rerender } = render(
      <ThemeProvider initialMode="light">
        <ModeReader />
        <Dialog open>
          <DialogContent>
            <DialogTitle>Modal open</DialogTitle>
            <DialogDescription>Blocks background hotkeys.</DialogDescription>
          </DialogContent>
        </Dialog>
      </ThemeProvider>
    )

    expect(screen.getByTestId("mode")).toHaveTextContent("light")

    // Pressing 'd' on window while a modal Dialog is open must NOT toggle theme.
    fireEvent.keyDown(window, { key: "d" })
    expect(screen.getByTestId("mode")).toHaveTextContent("light")

    // Close the modal and verify Shift+D does not toggle, while bare 'd' does.
    rerender(
      <ThemeProvider initialMode="light">
        <ModeReader />
      </ThemeProvider>
    )

    fireEvent.keyDown(window, { key: "D", shiftKey: true })
    expect(screen.getByTestId("mode")).toHaveTextContent("light")

    fireEvent.keyDown(window, { key: "d" })
    expect(screen.getByTestId("mode")).toHaveTextContent("dark")
  })

  it("R6-4: PopoverContent respects onClick preventDefault while still dismissing on Next.js Link clicks", () => {
    function Harness() {
      const [open, setOpen] = useState(true)
      return (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger render={<Button variant="outline" />}>
            Trigger
          </PopoverTrigger>
          <PopoverContent
            onClick={(event) => {
              event.preventDefault()
            }}
          >
            <LinkButton href="/demo/rules">Prevented link</LinkButton>
          </PopoverContent>
        </Popover>
      )
    }

    render(<Harness />)
    expect(
      document.querySelector('[data-slot="popover-content"]')
    ).not.toBeNull()

    fireEvent.click(screen.getByRole("link", { name: "Prevented link" }))

    expect(
      document.querySelector('[data-slot="popover-content"]')
    ).not.toBeNull()
  })

  it("R6-5: Submitting SettingsScreen while untouched does NOT open 'Save 0 changes?'", () => {
    const { container } = render(
      <TooltipProvider>
        <SettingsScreen initial={getSettings()} />
      </TooltipProvider>
    )

    const form = container.querySelector("form")!
    fireEvent.submit(form)

    expect(screen.queryByRole("alertdialog")).toBeNull()
    expect(screen.queryByText(/Save 0 changes/i)).toBeNull()
  })

  it("R6-6: Nested useLeaveGuard + useCloseGuard lets only the innermost guard intercept links and Back", () => {
    window.history.replaceState(null, "", "/demo/items/item-1/edit")

    function Harness({ modalOpen }: { modalOpen: boolean }) {
      const pageGuard = useLeaveGuard(true)
      const [open, setOpen] = useState(modalOpen)
      const modalGuard = useCloseGuard({
        open: modalOpen && open,
        onOpenChange: setOpen,
        dirty: true,
      })
      return (
        <div>
          <output data-testid="page-asking">
            {String(pageGuard.asking)}
          </output>
          <output data-testid="modal-asking">
            {String(modalGuard.asking)}
          </output>
          <LinkButton href="/demo/rules">Go to rules</LinkButton>
        </div>
      )
    }

    const { rerender } = render(<Harness modalOpen />)

    // Link click: only innermost (modal) guard intercepts, NOT the outer page guard.
    const rulesLink = screen.getByRole("link", { name: "Go to rules" })
    const stopNav = (e: Event) => e.preventDefault()
    window.addEventListener("click", stopNav)
    fireEvent.click(rulesLink)
    window.removeEventListener("click", stopNav)

    expect(screen.getByTestId("modal-asking")).toHaveTextContent("true")
    expect(screen.getByTestId("page-asking")).toHaveTextContent("false")

    // Browser Back (popstate): only innermost (modal) guard intercepts.
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"))
    })
    expect(screen.getByTestId("modal-asking")).toHaveTextContent("true")
    expect(screen.getByTestId("page-asking")).toHaveTextContent("false")

    // Once the inner modal closes, the outer page guard becomes innermost and intercepts.
    rerender(<Harness modalOpen={false} />)
    window.addEventListener("click", stopNav)
    fireEvent.click(rulesLink)
    window.removeEventListener("click", stopNav)

    expect(screen.getByTestId("page-asking")).toHaveTextContent("true")
  })

  it("R6-7: CodeEditorImpl preserves aria-invalid and themed tooltip portal across mobile breakpoint resize", () => {
    const setWidth = stubViewport(1440)
    const support = { extensions: () => [], indent: 2 }

    const { container } = render(
      <CodeEditorImpl
        label="Routing policy"
        value='{"ok": true}'
        onChange={vi.fn()}
        invalid
        support={support}
      />
    )

    const cmContent = container.querySelector<HTMLElement>(".cm-content")!
    expect(cmContent).toHaveAttribute("aria-invalid", "true")
    expect(
      document.querySelector('[data-slot="cm-tooltip-portal"]')
    ).not.toBeNull()

    act(() => {
      setWidth(390)
    })

    expect(
      container.querySelector<HTMLElement>(".cm-content")
    ).toHaveAttribute("aria-invalid", "true")
    expect(
      document.querySelector('[data-slot="cm-tooltip-portal"]')
    ).not.toBeNull()
  })

  it("R6-8: NotificationsBell clears busy state without unhandled rejection when callbacks reject", async () => {
    const onMarkAllRead = vi
      .fn()
      .mockRejectedValue(new Error("mark all failed"))
    const onMarkRead = vi.fn().mockRejectedValue(new Error("mark read failed"))

    render(
      <TooltipProvider>
        <NotificationsBell
          items={[
            {
              id: "n-1",
              title: "Sync worker stalled",
              read: false,
            },
          ]}
          unread={1}
          onMarkAllRead={onMarkAllRead}
          onMarkRead={onMarkRead}
        />
      </TooltipProvider>
    )

    fireEvent.click(screen.getByRole("button", { name: /^Notifications/ }))
    const markAllBtn = screen.getByRole("button", { name: "Mark all read" })
    fireEvent.click(markAllBtn)

    await waitFor(
      () => {
        expect(onMarkAllRead).toHaveBeenCalledTimes(1)
        expect(markAllBtn).not.toHaveAttribute("aria-busy", "true")
      },
      { timeout: 1500 }
    )

    const markRowBtn = screen.getByRole("button", { name: "Mark read" })
    fireEvent.click(markRowBtn)

    await waitFor(
      () => {
        expect(onMarkRead).toHaveBeenCalledTimes(1)
        expect(markRowBtn).not.toHaveAttribute("aria-busy", "true")
      },
      { timeout: 1500 }
    )
  })
})
