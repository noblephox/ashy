import { act, fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

// next/link without the app router: a plain <a> that never navigates.
vi.mock("next/link", () => ({
  default: ({
    href,
    onClick,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a
      // eslint-disable-next-line no-restricted-syntax -- the stand-in for next/link itself
      href={href}
      {...rest}
      onClick={(event) => {
        onClick?.(event)
        event.preventDefault()
      }}
    />
  ),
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
