import { useState } from "react"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

// next/link without the app router: a plain <a> that never navigates.
vi.mock("next/link", () => ({
  default: ({
    href,
    prefetch: _prefetch,
    onClick,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string
    prefetch?: boolean | null
  }) => {
    void _prefetch
    return (
      <a
        // eslint-disable-next-line no-restricted-syntax -- the stand-in for next/link itself
        href={href}
        {...rest}
        onClick={(event) => {
          onClick?.(event)
          event.preventDefault()
        }}
      />
    )
  },
}))

import {
  NotificationsBell,
  type Notification,
} from "@/components/kit/notifications-bell"
import { listActivity, listNotifications } from "@/app/demo/_lib/store"

const ITEMS: Notification[] = [
  { id: "n-1", title: "export-bundler failed", read: false, href: "/items/1" },
  { id: "n-2", title: "Archive verified", read: true, href: "/settings" },
]

async function openBell(
  props: Partial<Parameters<typeof NotificationsBell>[0]>
) {
  const onMarkRead = vi.fn()
  render(
    <NotificationsBell
      items={ITEMS}
      unread={1}
      onMarkRead={onMarkRead}
      {...props}
    />
  )
  fireEvent.click(screen.getByRole("button", { name: /^Notifications/ }))
  await screen.findByRole("link", { name: "Open: export-bundler failed" })
  return onMarkRead
}

describe("NotificationsBell", () => {
  it("opening an unread notice marks it read", async () => {
    const onMarkRead = await openBell({})
    await act(async () =>
      fireEvent.click(
        screen.getByRole("link", { name: "Open: export-bundler failed" })
      )
    )
    expect(onMarkRead).toHaveBeenCalledTimes(1)
    expect(onMarkRead).toHaveBeenCalledWith(ITEMS[0], true)
  })

  it("an empty list says so once, a failed one not at all", async () => {
    const bell = (error?: string) => (
      <NotificationsBell
        items={[]}
        unread={0}
        error={error}
        onMarkAllRead={() => {}}
      />
    )
    const { rerender } = render(bell())
    fireEvent.click(screen.getByRole("button", { name: /^Notifications/ }))
    expect(await screen.findByText("Nothing yet.")).toBeInTheDocument()
    expect(screen.queryByText("No notifications")).toBeNull()
    expect(screen.getByText("Mark all read").closest("button")).toHaveClass(
      "invisible"
    )
    rerender(bell("Could not load notifications"))
    expect(screen.getByRole("alert")).toBeInTheDocument()
    expect(screen.queryByText("Nothing yet.")).toBeNull()
  })

  it("a list that never came is not 'nothing unread', and Retry gives the keyboard on", async () => {
    function Bell() {
      const [items, setItems] = useState<Notification[] | null>(null)
      return (
        <NotificationsBell
          items={items}
          unread={0}
          error={items ? null : "Could not load notifications: down."}
          onRetry={() => setItems(ITEMS)}
          onMarkAllRead={() => {}}
        />
      )
    }
    render(<Bell />)
    fireEvent.click(
      screen.getByRole("button", { name: "Notifications: could not be loaded" })
    )
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load notifications: down."
    )
    const retry = screen.getByRole("button", { name: "Retry" })
    act(() => retry.focus())
    await act(async () => fireEvent.click(retry))
    await screen.findByText("export-bundler failed")
    expect(screen.queryByRole("alert")).toBeNull()
    expect(document.activeElement).not.toBe(document.body)
  })

  it("opening a read notice changes nothing", async () => {
    const onMarkRead = await openBell({})
    fireEvent.click(
      screen.getByRole("link", { name: "Open: Archive verified" })
    )
    expect(onMarkRead).not.toHaveBeenCalled()
  })

  it("markReadOnOpen={false} leaves it to the tick", async () => {
    const onMarkRead = await openBell({ markReadOnOpen: false })
    fireEvent.click(
      screen.getByRole("link", { name: "Open: export-bundler failed" })
    )
    expect(onMarkRead).not.toHaveBeenCalled()
  })

  it("keeps focus inside the popover on per-row Mark read and Mark all read", async () => {
    function StatefulBell({ delayMs = 0 }: { delayMs?: number }) {
      const [items, setItems] = useState<Notification[]>(ITEMS)
      const unread = items.filter((n) => !n.read).length
      return (
        <NotificationsBell
          items={items}
          unread={unread}
          allHref="/activity"
          allLabel="Open Activity"
          onMarkRead={async (item, read) => {
            if (delayMs) await new Promise((r) => setTimeout(r, delayMs))
            setItems((prev) =>
              prev.map((n) => (n.id === item.id ? { ...n, read } : n))
            )
          }}
          onMarkAllRead={async () => {
            if (delayMs) await new Promise((r) => setTimeout(r, delayMs))
            setItems((prev) => prev.map((n) => ({ ...n, read: true })))
          }}
        />
      )
    }

    render(<StatefulBell />)
    fireEvent.click(screen.getByRole("button", { name: /^Notifications/ }))
    const markRead = await screen.findByRole("button", { name: "Mark read" })
    const popover = markRead.closest('[data-slot="popover-content"]')!

    // Per-row Mark read keeps focus on the toggle during and after the async update.
    markRead.focus()
    fireEvent.click(markRead)
    expect(markRead).toHaveAttribute("aria-disabled", "true")
    expect(markRead).not.toHaveAttribute("disabled")
    expect(popover.contains(document.activeElement)).toBe(true)

    await vi.waitFor(
      () => {
        expect(markRead).toHaveAttribute("aria-label", "Mark unread")
        expect(markRead).not.toHaveAttribute("aria-disabled", "true")
      },
      { timeout: 1500 }
    )
    expect(popover.contains(document.activeElement)).toBe(true)
    expect(document.activeElement).toBe(markRead)

    // Toggle back to unread, then test Mark all read.
    fireEvent.click(markRead)
    const markAll = screen.getByRole("button", { name: "Mark all read" })
    await vi.waitFor(() => expect(markAll).not.toBeDisabled(), {
      timeout: 1500,
    })

    markAll.focus()
    fireEvent.click(markAll)
    expect(markAll).toHaveAttribute("aria-disabled", "true")
    expect(markAll).not.toHaveAttribute("disabled")
    expect(document.activeElement).toBe(markAll)

    await vi.waitFor(() => expect(markAll).toBeDisabled(), { timeout: 1500 })
    expect(popover.contains(document.activeElement)).toBe(true)
    expect(document.activeElement).not.toBe(document.body)
  })
})

describe("demo notices", () => {
  it("each notice is in Activity at the same time, newest first", () => {
    const entries = listActivity({ pageSize: 200 }).entries
    for (const notice of listNotifications()) {
      const event = entries.find((entry) => entry.at === notice.at)
      expect(event?.summary).toContain(notice.title)
    }
    const times = entries.map((entry) => entry.at)
    expect(times).toEqual([...times].sort().reverse())
  })
})
