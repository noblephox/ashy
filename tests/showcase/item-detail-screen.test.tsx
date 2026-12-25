import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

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
  usePathname: () => "/demo/items/item-013",
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock("@/components/kit/code-editor", () => ({
  CodeEditor: ({ value }: { value: string }) => <pre>{value}</pre>,
}))

import { ItemDetailScreen } from "@/app/demo/(ashy)/_components/item-detail-screen"
import { demoApi } from "@/app/demo/_lib/api"
import { getItem, listItems, resetDemoStore } from "@/app/demo/_lib/store"
import { AshyProvider } from "@/components/kit/ashy-context"

describe("ItemDetailScreen", () => {
  beforeEach(() => {
    resetDemoStore()
    routerRefresh.mockReset()
    routerPush.mockReset()
    routerReplace.mockReset()
  })

  it("syncs displayed item fields when initial prop updates after router.refresh()", () => {
    const initial = getItem("item-013")!
    const { rerender } = render(
      <AshyProvider now={initial.updatedAt}>
        <ItemDetailScreen initial={initial} />
      </AshyProvider>
    )

    expect(screen.getByText(initial.description)).toBeInTheDocument()

    const updated = {
      ...initial,
      description: `${initial.description} [updated]`,
      updatedAt: "2026-12-12T18:00:00.000Z",
    }

    rerender(
      <AshyProvider now={updated.updatedAt}>
        <ItemDetailScreen initial={updated} />
      </AshyProvider>
    )

    expect(screen.getByText(updated.description)).toBeInTheDocument()
  })

  it("says why it is failed or degraded in one line under its figures, and nothing when it is well", () => {
    for (const [status, kind] of [
      ["failed", "danger"],
      ["degraded", "warn"],
      ["active", null],
      ["paused", null],
    ] as const) {
      const id = listItems({ status }).items[0].id
      const item = getItem(id)!
      const { unmount } = render(
        <AshyProvider now={item.updatedAt}>
          <ItemDetailScreen initial={item} />
        </AshyProvider>
      )
      const note = screen.queryByRole("note")
      if (kind) {
        const newest = item.events.find((event) => event.kind === kind)!
        expect(note).toHaveTextContent(newest.summary)
        expect(note!.querySelector("time")).not.toBeNull()
        expect(note!.querySelector("svg")).toHaveClass(`text-${kind}-icon`)
      } else expect(note).toBeNull()
      unmount()
    }
  })

  it("refreshes the router cache when pausing an item so Back to the list is fresh", async () => {
    const initial = getItem("item-013")!
    const paused = { ...initial, status: "paused" as const, throughput: 0 }
    const pauseSpy = vi
      .spyOn(demoApi, "pauseItem")
      .mockResolvedValueOnce(paused)

    render(
      <AshyProvider now={initial.updatedAt}>
        <ItemDetailScreen initial={initial} />
      </AshyProvider>
    )

    fireEvent.click(screen.getByRole("button", { name: "Pause" }))

    await waitFor(() => {
      expect(pauseSpy).toHaveBeenCalledWith(initial.id)
      expect(routerRefresh).toHaveBeenCalled()
      expect(
        screen.getByRole("button", { name: "Resume" })
      ).toBeInTheDocument()
    })

    pauseSpy.mockRestore()
  })
})
