import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

const mockNotFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND")
})
vi.mock("next/navigation", () => ({
  notFound: () => mockNotFound(),
}))

import { FolderIcon } from "lucide-react"

import { DataTable, type Columns } from "@/components/kit/data-table"
import { DateField } from "@/components/kit/date-field"
import {
  DateRangeField,
  formatDateRange,
} from "@/components/kit/date-range-field"
import { defineEntities } from "@/components/kit/entity-chip"
import { FilterBar, FilterField, FilterToggle } from "@/components/kit/filter-bar"
import { KeyValueGrid } from "@/components/kit/key-value-grid"
import { VIEWPORT_FLOORS } from "@/components/kit/layout"
import { LinkButton } from "@/components/kit/link-button"
import { ListTable } from "@/components/kit/list-table"
import { Meter, MeterStack } from "@/components/kit/meter"
import { MultiSelect } from "@/components/kit/multi-select"
import { NumberField } from "@/components/kit/number-field"
import { OverflowRow } from "@/components/kit/overflow-row"
import { Section } from "@/components/kit/page-header"
import { Pager } from "@/components/kit/pager"
import { SearchInput } from "@/components/kit/search-input"
import { SIDEBAR_AUTO_COLLAPSE_BELOW } from "@/components/kit/sidebar-auto-collapse"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useLive } from "@/hooks/use-live"
import { usePoll } from "@/hooks/use-poll"
import { ApiError } from "@/lib/api"
import { orNotFound } from "@/lib/server-api"

afterEach(() => {
  cleanup()
  mockNotFound.mockClear()
})

describe("orNotFound (lib/server-api)", () => {
  it("returns resolved value on success", async () => {
    await expect(orNotFound(Promise.resolve({ ok: true }))).resolves.toEqual({
      ok: true,
    })
  })

  it("calls notFound() on ApiError 404 and rethrows other errors", async () => {
    await expect(
      orNotFound(Promise.reject(new ApiError(404, "Missing")))
    ).rejects.toThrow("NEXT_NOT_FOUND")
    expect(mockNotFound).toHaveBeenCalledTimes(1)

    await expect(
      orNotFound(Promise.reject(new ApiError(500, "Boom")))
    ).rejects.toThrow("Boom")
    expect(mockNotFound).toHaveBeenCalledTimes(1)
  })
})

describe("usePoll & useLive keepPreviousData", () => {
  it("keeps previous data mounted while fetching a new key", async () => {
    let resolveSecond!: (value: string) => void
    const fetcher = vi
      .fn<(signal: AbortSignal) => Promise<string>>()
      .mockResolvedValueOnce("page-1")
      .mockImplementationOnce(
        () =>
          new Promise<string>((resolve) => {
            resolveSecond = resolve
          })
      )

    const { result, rerender } = renderHook(
      ({ k }) => usePoll(fetcher, { key: k, keepPreviousData: true }),
      { initialProps: { k: "a" } }
    )
    await waitFor(() => expect(result.current.data).toBe("page-1"))

    rerender({ k: "b" })
    // Previous data stays mounted while "b" is in flight.
    expect(result.current.data).toBe("page-1")
    expect(result.current.initial).toBe(false)

    act(() => resolveSecond("page-2"))
    await waitFor(() => expect(result.current.data).toBe("page-2"))
  })

  it("useLive with keepPreviousData keeps SSR seed while first filter change loads", async () => {
    let resolveNext!: (value: string) => void
    const fetcher = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveNext = resolve
        })
    )

    const { result, rerender } = renderHook(
      ({ k }) =>
        useLive(fetcher, {
          key: k,
          initial: "ssr-seed",
          initialKey: "all",
          initialAt: Date.now(),
          every: 30_000,
          keepPreviousData: true,
        }),
      { initialProps: { k: "all" } }
    )
    expect(result.current.data).toBe("ssr-seed")

    rerender({ k: "failed" })
    expect(result.current.data).toBe("ssr-seed")

    act(() => resolveNext("failed-rows"))
    await waitFor(() => expect(result.current.data).toBe("failed-rows"))
  })

  it("useLive with keepPreviousData does not leak a mismatched SSR initialKey on mount", () => {
    const fetcher = vi.fn(() => new Promise<string>(() => {}))
    const { result } = renderHook(() =>
      useLive(fetcher, {
        key: "failed",
        initial: "all-rows-seed",
        initialKey: "all",
        initialAt: Date.now(),
        every: 30_000,
        keepPreviousData: true,
      })
    )
    expect(result.current.data).toBeUndefined()
    expect(result.current.seeded).toBe(false)
  })
})

describe("Meter variant='inline' & MeterStack", () => {
  it("renders compact single-line accessible meters inside MeterStack without clamping overflow text", () => {
    const { container } = render(
      <MeterStack>
        <Meter variant="inline" label="CPU" value={64} max={100} warnAt={0.85} />
        <Meter variant="inline" label="Memory" value={120} max={100} warnAt={0.85} />
      </MeterStack>
    )
    expect(
      container.querySelector('[data-slot="meter-stack"]')
    ).toHaveClass("gap-1")
    const meters = screen.getAllByRole("meter")
    expect(meters).toHaveLength(2)
    expect(meters[0]).toHaveAttribute("aria-valuenow", "64")
    expect(screen.getByText("64%")).toBeInTheDocument()
    expect(screen.getByText("120%")).toHaveClass("text-warn-fg")
    expect(screen.getByText("Memory")).not.toHaveClass("w-8")
  })
})

describe("DateField clearable & DateRangeField", () => {
  it("formats smart ranges compactly and normalizes inverted ranges", () => {
    expect(formatDateRange("2026-11-10", "2026-11-18")).toBe("Nov 10 – 18, 2026")
    expect(formatDateRange("2026-11-18", "2026-11-10")).toBe("Nov 10 – 18, 2026")
    expect(formatDateRange("2026-10-28", "2026-11-04")).toBe(
      "Oct 28 – Nov 4, 2026"
    )
    expect(formatDateRange("2026-12-28", "2027-01-04")).toBe(
      "Dec 28, 2026 – Jan 4, 2027"
    )
  })

  it("DateField clearable clears value via sibling 24px button and returns focus to trigger", () => {
    const onChange = vi.fn()
    render(
      <DateField
        aria-label="Due"
        value="2026-11-18"
        today="2026-11-18"
        clearable
        onChange={onChange}
      />
    )
    const trigger = screen.getByRole("button", { name: "Due: Nov 18, 2026" })
    const clearBtn = screen.getByRole("button", { name: "Clear Due" })
    expect(clearBtn.parentElement?.tagName).toBe("DIV")
    expect(clearBtn).toHaveClass("size-6")
    fireEvent.click(clearBtn)
    expect(onChange).toHaveBeenCalledWith("")
    expect(document.activeElement).toBe(trigger)
  })

  it("DateRangeField uses a single calendar with Apply/Clear/Cancel draft flow, direction, and minDays/maxDays limits", async () => {
    const onChange = vi.fn()
    const { rerender } = render(
      <DateRangeField
        aria-label="Window"
        value={{ from: "2026-11-10", to: "2026-11-18" }}
        today="2026-11-18"
        onChange={onChange}
      />
    )
    const trigger = screen.getByRole("button", {
      name: "Window: Nov 10 – 18, 2026",
    })
    expect(trigger).toBeInTheDocument()

    // Open single-month range picker: staging a preset does not commit until Apply.
    fireEvent.click(trigger)
    const presetBtn = await waitFor(
      () => screen.getByRole("button", { name: "Last 7d" }),
      { timeout: 4000 }
    )
    expect(
      document.querySelectorAll('[data-slot="calendar-header"]')
    ).toHaveLength(1)
    fireEvent.click(presetBtn)
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: "Apply" }))
    expect(onChange).toHaveBeenCalledWith({
      from: "2026-11-12",
      to: "2026-11-18",
    })

    // Clear -> Apply clears the committed range; Cancel discards draft.
    onChange.mockClear()
    fireEvent.click(trigger)
    const clearBtn = await waitFor(() =>
      screen.getByRole("button", { name: "Clear" })
    )
    fireEvent.click(clearBtn)
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(onChange).not.toHaveBeenCalled()

    fireEvent.click(trigger)
    fireEvent.click(
      await waitFor(() => screen.getByRole("button", { name: "Clear" }))
    )
    fireEvent.click(screen.getByRole("button", { name: "Apply" }))
    expect(onChange).toHaveBeenCalledWith({ from: "", to: "" })

    // Single-day committed range with minDays=3 & maxDays=7 disables invalid end dates while picking.
    onChange.mockClear()
    rerender(
      <DateRangeField
        aria-label="Window"
        value={{ from: "2026-11-18", to: "2026-11-18" }}
        today="2026-11-18"
        direction="future"
        minDays={3}
        maxDays={7}
        onChange={onChange}
      />
    )
    fireEvent.click(
      screen.getByRole("button", { name: "Window: Nov 18, 2026" })
    )
    const day18 = await waitFor(
      () => {
        const el = document.querySelector<HTMLButtonElement>(
          'button[data-day="2026-11-18"]'
        )
        expect(el).not.toBeNull()
        return el!
      },
      { timeout: 4000 }
    )
    // Past day disabled by direction="future"; Today preset disabled by minDays=3.
    expect(
      document.querySelector('button[data-day="2026-11-17"]')
    ).toBeDisabled()
    expect(screen.getByRole("button", { name: "Today" })).toBeDisabled()

    fireEvent.click(day18)
    // While picking end: day19 (2 days < minDays 3) and day26 (9 days > maxDays 7) are disabled.
    expect(
      document.querySelector('button[data-day="2026-11-19"]')
    ).toBeDisabled()
    expect(
      document.querySelector('button[data-day="2026-11-26"]')
    ).toBeDisabled()
    expect(screen.getByRole("button", { name: "Apply" })).toBeDisabled()

    const day20 = document.querySelector<HTMLButtonElement>(
      'button[data-day="2026-11-20"]'
    )!
    expect(day20).not.toBeDisabled()
    fireEvent.click(day20)
    fireEvent.click(screen.getByRole("button", { name: "Apply" }))
    expect(onChange).toHaveBeenCalledWith({
      from: "2026-11-18",
      to: "2026-11-20",
    })
  })
})

describe("OverflowRow", () => {
  it("collapses trailing items into More (+N) when width tightens", () => {
    const origClientWidth = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "clientWidth"
    )
    const origRect = HTMLElement.prototype.getBoundingClientRect
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get() {
        return this.dataset?.slot === "overflow-row" ? 360 : 120
      },
    })
    HTMLElement.prototype.getBoundingClientRect = function () {
      const w =
        this.dataset?.overflowItem !== undefined
          ? 120
          : this.dataset?.slot === "overflow-row-trigger"
            ? 100
            : 360
      return {
        width: w,
        height: 32,
        top: 0,
        left: 0,
        right: w,
        bottom: 32,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }
    }
    try {
      render(
        <OverflowRow gap={8}>
          <button type="button">Filter A</button>
          <button type="button">Filter B</button>
          <button type="button">Filter C</button>
          <button type="button">Filter D</button>
        </OverflowRow>
      )
      expect(screen.getByRole("button", { name: "Filter A" })).toBeInTheDocument()
      expect(
        screen.queryByRole("button", { name: "Filter D" })
      ).not.toBeInTheDocument()
      const more = screen.getByRole("button", { name: /More \(2 more\)/ })
      fireEvent.click(more)
      expect(screen.getByRole("button", { name: "Filter C" })).toBeInTheDocument()
      expect(screen.getByRole("button", { name: "Filter D" })).toBeInTheDocument()
    } finally {
      if (origClientWidth)
        Object.defineProperty(
          HTMLElement.prototype,
          "clientWidth",
          origClientWidth
        )
      HTMLElement.prototype.getBoundingClientRect = origRect
    }
  })
})

describe("REVIEW.md Pass #10 structural fixes", () => {
  it("Tabs root and TabsContent carry min-w-0, Switch has align-middle, NumberField uses compact width, Section locks header row", () => {
    const { container } = render(
      <div>
        <Tabs defaultValue="a">
          <TabsList>
            <TabsTrigger value="a">Tab A</TabsTrigger>
          </TabsList>
          <TabsContent value="a">Content</TabsContent>
        </Tabs>
        <Switch aria-label="Toggle" />
        <NumberField aria-label="Days" defaultValue={30} />
        <Section title="Activity">
          <div>Body</div>
        </Section>
      </div>
    )
    expect(container.querySelector('[data-slot="tabs"]')).toHaveClass("min-w-0")
    expect(container.querySelector('[data-slot="tabs-content"]')).toHaveClass(
      "min-w-0"
    )
    expect(container.querySelector('[data-slot="switch"]')).toHaveClass(
      "align-middle"
    )
    expect(container.querySelector('[data-slot="number-field"]')).toHaveClass(
      "w-40"
    )
    const section = container.querySelector("section")
    expect(section).toHaveClass("content-start")
    expect(section).toHaveClass("grid-rows-[auto_minmax(0,1fr)]")
  })

  it("ListTable keeps <th> headers whitespace-nowrap even when column sets wrap='clamp-2'", () => {
    render(
      <ListTable
        label="Services"
        columns={[
          {
            id: "name",
            header: "Service name",
            wrap: "clamp-2",
            cell: (r: { id: string; name: string }) => r.name,
          },
        ]}
        rows={[{ id: "1", name: "alpha" }]}
        getRowId={(r) => r.id}
        empty="none"
      />
    )
    const th = screen.getByRole("columnheader", { name: "Service name" })
    expect(th).toHaveClass("whitespace-nowrap")
    expect(th).not.toHaveClass("whitespace-normal")
  })

  it("TODO #2/#3: exports viewport floors, earlier sidebar collapse (1280px), KeyValueGrid wrap safety, and DialogContent size presets", () => {
    expect(VIEWPORT_FLOORS).toEqual({
      mobile: 375,
      desktop: 1024,
      ultrawide: [1920, 2560, 3440],
    })
    expect(SIDEBAR_AUTO_COLLAPSE_BELOW).toBe(1280)

    const { container } = render(
      <>
        <KeyValueGrid
          values={{
            signature:
              "t=1796561200,v1=4f9a8e7d6c5b4a3210fedcba9876543210fedcba9876543210",
          }}
        />
        <Dialog open>
          <DialogContent size="lg">
            <DialogTitle>Inspection</DialogTitle>
            <div>Details</div>
          </DialogContent>
        </Dialog>
      </>
    )
    const dl = container.querySelector("dl")
    expect(dl).toHaveClass("grid-cols-[minmax(7rem,auto)_minmax(0,1fr)]")
    const valSpan = container.querySelector("dd span")
    expect(valSpan).toHaveClass("[overflow-wrap:anywhere]")

    const popup = document.querySelector('[data-slot="dialog-content"]')
    expect(popup).toHaveAttribute("data-size", "lg")
    expect(popup).toHaveClass("sm:max-w-2xl")
  })

  it("REVIEW.md Pass #12 (GEN-83 & GEN-86): LinkButton h-8 default, SearchInput optional id/aria-label, defineEntities zero-arg href, NumberField step='any'", () => {
    const entities = defineEntities({
      overview: { icon: FolderIcon, href: () => "/demo" },
      item: {
        icon: FolderIcon,
        href: (p: { id: string }) => `/demo/items/${p.id}`,
      },
    })
    expect(entities.hrefFor({ kind: "overview" })).toBe("/demo")
    expect(entities.hrefFor({ kind: "item", id: "abc" })).toBe("/demo/items/abc")

    const { container } = render(
      <form>
        <LinkButton href="/demo">Open</LinkButton>
        <SearchInput
          value=""
          onChange={() => {}}
          aria-label="Filter items"
          placeholder="Filter"
        />
        <entities.Chip to={{ kind: "overview" }}>Overview</entities.Chip>
        <NumberField
          aria-label="Batch size"
          name="batch"
          min={10}
          max={1000}
          step={50}
          value={500}
        />
      </form>
    )

    expect(screen.getByRole("link", { name: "Open" })).toHaveClass("h-8")
    const search = screen.getByRole("searchbox", { name: "Filter items" })
    expect(search.id).not.toBe("")
    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute(
      "href",
      "/demo"
    )

    const hiddenNumber = container.querySelector<HTMLInputElement>(
      'input[type="number"]'
    )!
    expect(hiddenNumber.step).toBe("any")
    expect(hiddenNumber.checkValidity()).toBe(true)
  })

  it("TODO #1/#2 & REVIEW Pass #13: joined-stepper top Pager jump popover, FilterBar chips + FilterToggle button, content-sized date triggers, MultiSelect title, NumberField auto-width", () => {
    const onPageChange = vi.fn()
    const onRemoveCategory = vi.fn()
    const onResetAll = vi.fn()
    const onToggleErrors = vi.fn()

    const { container } = render(
      <div>
        <Pager
          total={64}
          offset={0}
          count={8}
          page={1}
          pageSize={8}
          totalPages={8}
          hasPrev={false}
          hasNext
          onPrev={() => {}}
          onNext={() => {}}
          onPageChange={onPageChange}
        />
        <FilterBar
          active={1}
          activeFilters={[
            {
              key: "category",
              label: "Category",
              value: "Compute",
              onRemove: onRemoveCategory,
            },
          ]}
          onClear={onResetAll}
        >
          <FilterField id="ms-test" label="Tags">
            <MultiSelect
              id="ms-test"
              labelledBy="ms-test-label"
              value={["prod", "eu-west"]}
              onChange={() => {}}
              options={[
                { value: "prod", label: "prod" },
                { value: "eu-west", label: "eu-west" },
              ]}
            />
          </FilterField>
          <FilterToggle
            label="Health"
            checked={false}
            onCheckedChange={onToggleErrors}
          >
            Has errors
          </FilterToggle>
        </FilterBar>
        <DateField aria-label="Due" value="2026-11-18" today="2026-11-18" />
        <DateRangeField
          aria-label="Window"
          value={{ from: "2026-11-10", to: "2026-11-18" }}
          today="2026-11-18"
        />
        <NumberField
          aria-label="Rows limit"
          min={10}
          max={10000}
          unit="rows"
          value={10000}
        />
      </div>
    )

    // 1. Joined-stepper Pager jump-to-page popover submits clamped page number.
    const jumpTrigger = container.querySelector<HTMLButtonElement>("[data-pager-jump]")!
    expect(jumpTrigger).not.toBeNull()
    fireEvent.click(jumpTrigger)
    const pageInput = screen.getByLabelText("Page number")
    fireEvent.change(pageInput, { target: { value: "5" } })
    fireEvent.click(screen.getByRole("button", { name: "Go" }))
    expect(onPageChange).toHaveBeenCalledWith(5)

    // 2. Active filter chips row + individual × reset + auto-ghost Reset.
    fireEvent.click(screen.getByRole("button", { name: "Remove Category filter" }))
    expect(onRemoveCategory).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole("button", { name: "Reset" }))
    expect(onResetAll).toHaveBeenCalledTimes(1)

    // 3. FilterToggle is a pressable toggle button.
    const toggleBtn = container.querySelector<HTMLButtonElement>(
      '[data-slot="filter-toggle"]'
    )!
    expect(toggleBtn.tagName).toBe("BUTTON")
    expect(toggleBtn).toHaveAttribute("aria-pressed", "false")
    fireEvent.click(toggleBtn)
    expect(onToggleErrors).toHaveBeenCalledWith(true)

    // 4. GEN-87: MultiSelect trigger does not attach a native title attribute.
    const msTrigger = document.getElementById("ms-test")!
    expect(msTrigger).not.toHaveAttribute("title")

    // 5. GEN-88 / TODO #1: Date triggers are content-sized (w-auto, no fixed/min-w-36/40).
    const dueTrigger = screen.getByRole("button", { name: "Due: Nov 18, 2026" })
    expect(dueTrigger).toHaveClass("w-auto")
    expect(dueTrigger).not.toHaveClass("w-36", "min-w-36")
    const rangeTrigger = screen.getByRole("button", {
      name: "Window: Nov 10 – 18, 2026",
    })
    expect(rangeTrigger).toHaveClass("w-auto")
    expect(rangeTrigger).not.toHaveClass("min-w-40")

    // 6. GEN-89: NumberField auto-computes minWidth for wide formatted max + unit.
    const nf = container.querySelector<HTMLElement>('[data-slot="number-field"]')!
    expect(nf.style.minWidth).toContain("ch")
  })

  it("DataTable renders top-only attached controls cap with equal p-3 padding and manual page jump", () => {
    type R = { id: string; name: string }
    const cols: Columns<R> = [{ accessorKey: "name", header: "Name" }]
    const rows: R[] = Array.from({ length: 15 }, (_, i) => ({
      id: `r-${i + 1}`,
      name: `Row ${i + 1}`,
    }))
    const { container } = render(
      <DataTable label="Sample" columns={cols} data={rows} pageSize={5} empty="none" />
    )
    const toolbar = container.querySelector<HTMLElement>('[data-slot="table-toolbar"]')!
    expect(toolbar).toHaveAttribute("data-attached", "true")
    expect(toolbar).toHaveClass("p-3")
    // Strictly one top pager, zero bottom pagers.
    expect(container.querySelectorAll('[data-pager="top"]')).toHaveLength(1)
    expect(container.querySelectorAll('[data-pager="bottom"]')).toHaveLength(0)

    // Jump to page 3 via middle button popover.
    fireEvent.click(container.querySelector("[data-pager-jump]")!)
    fireEvent.change(screen.getByLabelText("Page number"), {
      target: { value: "3" },
    })
    fireEvent.click(screen.getByRole("button", { name: "Go" }))
    expect(screen.getByText("Row 11")).toBeInTheDocument()
  })
})
