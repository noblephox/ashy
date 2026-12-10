import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { FolderIcon, UserIcon } from "lucide-react"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("next/link", () => ({
  default: ({
    href,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    // eslint-disable-next-line no-restricted-syntax -- the stand-in for next/link itself
    <a href={href} {...rest} />
  ),
}))

import { EntityChip, defineEntities } from "@/components/kit/entity-chip"
import { FilterBar, FilterField, FilterToggle } from "@/components/kit/filter-bar"
import * as filterContext from "@/components/kit/filter-context"
import { orderedKeys, valueText } from "@/components/kit/key-value-grid"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { MultiSelect } from "@/components/kit/multi-select"
import { OverflowList } from "@/components/kit/overflow-list"
import { Pager } from "@/components/kit/pager"
import { BulkBar } from "@/components/kit/bulk-bar"
import { Freshness } from "@/components/kit/freshness"
import { Meter } from "@/components/kit/meter"
import { OperatorBadge } from "@/components/kit/operator"
import { PageHeader } from "@/components/kit/page-header"
import { SearchSelect } from "@/components/kit/search-select"
import { SelectField } from "@/components/kit/select-field"
import { ErrorState, LoadingState, NoMatches } from "@/components/kit/states"
import { Select, SelectItem, SelectTrigger, SelectContent } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"

describe("defineEntities / EntityChip", () => {
  const entities = defineEntities({
    project: {
      icon: FolderIcon,
      href: (p: { slug: string }) => `/projects/${p.slug}`,
      mono: true,
    },
    user: { icon: UserIcon, href: (p: { id: number }) => `/users/${p.id}` },
  })

  it("builds URLs and icons from the panel's registry", () => {
    expect(entities.hrefFor({ kind: "user", id: 7 })).toBe("/users/7")
    expect(entities.iconFor("project")).toBe(FolderIcon)
  })

  it("renders a typed chip as one link, mono when the kind says so", () => {
    render(
      <entities.Chip to={{ kind: "project", slug: "billing" }}>
        billing
      </entities.Chip>
    )
    const link = screen.getByRole("link", { name: "billing" })
    expect(link).toHaveAttribute("href", "/projects/billing")
    expect(link.querySelector(".font-mono")).not.toBeNull()
  })

  it("takes any icon and href for a section chip", () => {
    render(
      <EntityChip icon={UserIcon} href="/users?role=admin" trailing={3}>
        Admins
      </EntityChip>
    )
    const link = screen.getByRole("link")
    expect(link).toHaveAttribute("href", "/users?role=admin")
    // The name is readable in full: no tooltip repeating it.
    expect(link).not.toHaveAttribute("title")
  })
})

describe("KeyValueGrid helpers", () => {
  it("orders the given keys first, the rest A–Z, skipping absent ones", () => {
    expect(
      orderedKeys({ z: 1, b: 2, mode: 3, limit: 4 }, [
        "mode",
        "limit",
        "missing",
      ])
    ).toEqual(["mode", "limit", "b", "z"])
  })

  it("prints values as text", () => {
    expect(valueText(true)).toBe("Yes")
    expect(valueText(false)).toBe("No")
    expect(valueText([])).toBe("—")
    expect(valueText(null)).toBe("—")
    expect(valueText(["a", "b"])).toBe("a, b")
    expect(valueText({ max: 3 })).toBe('{"max":3}')
    expect(valueText(500)).toBe("500")
    expect(valueText(2000)).toBe("2,000")
  })
})

describe("states", () => {
  it("ErrorState gets a Retry button from onRetry", () => {
    const retry = vi.fn()
    render(<ErrorState title="Couldn’t load" message="502" onRetry={retry} />)
    fireEvent.click(screen.getByRole("button", { name: "Retry" }))
    expect(retry).toHaveBeenCalledOnce()
    expect(screen.getByRole("alert")).toHaveTextContent("502")
  })

  it("NoMatches is one line naming what is filtered", () => {
    render(<NoMatches what="jobs" />)
    expect(screen.getByText("No jobs match these filters.")).toBeInTheDocument()
  })
})

describe("ListTable", () => {
  type Row = { id: string; name: string }
  const columns: ListColumn<Row>[] = [
    { id: "name", header: "Name", sort: "name", cell: (r) => r.name },
    {
      id: "at",
      header: "When",
      sort: "at",
      sortFirst: "desc",
      cell: () => "x",
    },
  ]
  const rows = [{ id: "1", name: "alpha" }]

  it("cycles a server sort: first click per sortFirst, then flips", () => {
    const onSort = vi.fn()
    const { rerender } = render(
      <ListTable
        label="Rows"
        columns={columns}
        rows={rows}
        getRowId={(r) => r.id}
        empty="none"
        onSortChange={onSort}
      />
    )
    fireEvent.click(screen.getByRole("button", { name: /Name/ }))
    expect(onSort).toHaveBeenLastCalledWith("name")
    fireEvent.click(screen.getByRole("button", { name: /When/ }))
    expect(onSort).toHaveBeenLastCalledWith("-at")
    rerender(
      <ListTable
        label="Rows"
        columns={columns}
        rows={rows}
        getRowId={(r) => r.id}
        empty="none"
        sort="name"
        onSortChange={onSort}
      />
    )
    expect(screen.getByRole("columnheader", { name: /Name/ })).toHaveAttribute(
      "aria-sort",
      "ascending"
    )
    fireEvent.click(screen.getByRole("button", { name: /Name/ }))
    expect(onSort).toHaveBeenLastCalledWith("-name")
  })

  it("shows the empty message without a header, and links whole rows", () => {
    const { rerender } = render(
      <ListTable
        label="Rows"
        columns={columns}
        rows={[]}
        getRowId={(r) => r.id}
        empty="Nothing yet"
      />
    )
    expect(screen.queryByRole("columnheader")).toBeNull()
    expect(screen.getByText("Nothing yet")).toBeInTheDocument()
    rerender(
      <ListTable
        label="Rows"
        columns={columns}
        rows={rows}
        getRowId={(r) => r.id}
        empty="none"
        rowHref={(r) => `/rows/${r.id}`}
        rowLabel={(r) => `Open ${r.name}`}
      />
    )
    expect(screen.getByRole("link", { name: "Open alpha" })).toHaveAttribute(
      "href",
      "/rows/1"
    )
  })
})

describe("Pager", () => {
  it("is hidden when everything fits and counts the range otherwise", () => {
    const noop = () => {}
    const { container, rerender } = render(
      <Pager
        total={3}
        offset={0}
        count={3}
        hasPrev={false}
        hasNext={false}
        onPrev={noop}
        onNext={noop}
      />
    )
    expect(container).toBeEmptyDOMElement()
    rerender(
      <Pager
        total={199}
        offset={50}
        count={50}
        hasPrev
        hasNext
        onPrev={noop}
        onNext={noop}
      />
    )
    expect(screen.getByRole("navigation")).toHaveTextContent("51–100 of 199")
  })
})

describe("OverflowList measuring", () => {
  const restore: (() => void)[] = []
  afterEach(() => restore.splice(0).forEach((undo) => undo()))

  /** Lay the probe out: `perLine` items per 24px line, each 40px wide; host 200px. */
  function fakeLayout(perLine: number) {
    const proto = HTMLElement.prototype
    const index = (el: HTMLElement) =>
      el.parentElement ? Array.from(el.parentElement.children).indexOf(el) : 0
    const top = Object.getOwnPropertyDescriptor(proto, "offsetTop")
    const left = Object.getOwnPropertyDescriptor(proto, "offsetLeft")
    const rect = proto.getBoundingClientRect
    Object.defineProperty(proto, "offsetTop", {
      configurable: true,
      get(this: HTMLElement) {
        return Math.floor(index(this) / perLine) * 24
      },
    })
    Object.defineProperty(proto, "offsetLeft", {
      configurable: true,
      get(this: HTMLElement) {
        return (index(this) % perLine) * 44
      },
    })
    proto.getBoundingClientRect = function (this: HTMLElement) {
      const width = this.dataset.slot === "overflow-wrap" ? 200 : 40
      return {
        width,
        height: 24,
        top: 0,
        left: 0,
        right: width,
        bottom: 24,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }
    }
    restore.push(() => {
      if (top) Object.defineProperty(proto, "offsetTop", top)
      if (left) Object.defineProperty(proto, "offsetLeft", left)
      proto.getBoundingClientRect = rect
    })
  }

  const tags = (n: number) =>
    Array.from({ length: n }, (_, i) => <span key={`t${i}`}>tag {i}</span>)

  // The hidden stand-ins for the first-paint script are not on screen.
  const visible = () =>
    Array.from(
      document.querySelectorAll<HTMLElement>("[data-slot=overflow-list] > li")
    )
      .filter((li) => li.style.display !== "none")
      .map((li) => li.textContent)

  it("shows everything when it fits in the allowed lines", () => {
    fakeLayout(4)
    render(<OverflowList noun="tags">{tags(6)}</OverflowList>)
    expect(visible()).toHaveLength(6)
    expect(screen.queryByRole("button", { name: /more/ })).toBeNull()
  })

  it("folds what wraps past `lines` and keeps room for +N more", () => {
    fakeLayout(4)
    render(<OverflowList noun="tags">{tags(12)}</OverflowList>)
    // 8 on two lines; the 8th (x=132+40) leaves no room for the 40px button
    // in 199px with the 4px gap, so it gives way: 7 shown, "+5 more".
    expect(visible().slice(0, -1)).toHaveLength(7)
    expect(screen.getByText("+5 more")).toBeInTheDocument()
  })

  it("falls back to `max` when layout can't be measured (no wrapping seen)", () => {
    // jsdom's own layout: every box at 0,0 with no width, one line.
    render(
      <OverflowList noun="tags" max={3}>
        {tags(6)}
      </OverflowList>
    )
    expect(visible().slice(0, -1)).toHaveLength(3)
    expect(screen.getByText("+3 more")).toBeInTheDocument()
  })

  it("never folds a single item behind a button (max + 1 shows all)", () => {
    render(
      <OverflowList noun="tags" max={3}>
        {tags(4)}
      </OverflowList>
    )
    expect(visible()).toHaveLength(4)
  })

  const more = () =>
    document.querySelector<HTMLElement>(
      "[data-slot=overflow-list] [data-overflow-more]"
    )

  it("folds labels behind a label that opens on click too", () => {
    fakeLayout(4)
    render(
      <OverflowList noun="tags" max={3}>
        {tags(6)}
      </OverflowList>
    )
    expect(more()).toHaveAttribute("data-overflow-more", "label")
    // Still a real control: keyboard and touch reach what hover shows.
    expect(more()?.tagName).toBe("BUTTON")
    fireEvent.click(more()!)
    expect(screen.getByText("All 6 tags")).toBeInTheDocument()
  })

  it("folds clickable items behind a button", () => {
    fakeLayout(4)
    render(
      <OverflowList noun="groups" max={3}>
        {Array.from({ length: 6 }, (_, i) => (
          <button key={`g${i}`} type="button">
            group {i}
          </button>
        ))}
      </OverflowList>
    )
    expect(more()).toHaveAttribute("data-overflow-more", "button")
  })
})

describe("web interface guidelines (review fixes)", () => {
  it("formats numbers through lib/format, not toLocaleString", () => {
    render(<Meter label="Sessions" value={12840} max={20000} />)
    expect(screen.getByRole("meter")).toHaveAttribute(
      "aria-valuetext",
      "12,840 of 20,000"
    )
    render(
      <BulkBar count={1200} onClear={() => {}}>
        {null}
      </BulkBar>
    )
    expect(screen.getByRole("status")).toHaveTextContent("1,200 rows selected")
  })

  it("loading labels end with an ellipsis; a spinner inside a live region is hidden", () => {
    render(<Spinner />)
    expect(screen.getByRole("status")).toHaveAccessibleName("Loading...")
    cleanup()
    render(<LoadingState label="Loading items..." />)
    const region = screen.getByRole("status")
    expect(region).toHaveTextContent("Loading items...")
    expect(region.querySelector("[data-slot=spinner]")).toHaveAttribute(
      "aria-hidden",
      "true"
    )
  })

  it("Freshness keeps its refresh button focusable while refreshing", () => {
    render(<Freshness updatedAt={null} loading onRefresh={() => {}} />)
    const button = screen.getByRole("button", { name: "Refresh now" })
    expect(button).toHaveAttribute("aria-disabled", "true")
    expect(button).not.toHaveAttribute("disabled")
  })

  it("mono titles and chip names are never machine-translated", () => {
    render(<PageHeader title="catalog-sync" mono />)
    expect(screen.getByRole("heading", { level: 1 })).toHaveAttribute(
      "translate",
      "no"
    )
  })

  it("OperatorBadge falls back to Anonymous when no username is provided", () => {
    render(<OperatorBadge name={null} />)
    expect(screen.getByText("Anonymous")).toBeInTheDocument()
    cleanup()
    render(<OperatorBadge name="alice" />)
    expect(screen.getByText("alice")).toBeInTheDocument()
  })
})

describe("Pass #15 filter and select kit fixes", () => {
  afterEach(() => cleanup())

  it("GEN-103: active FilterField triggers announce label and value via aria-label", () => {
    const { rerender } = render(
      <FilterField id="owner" label="Owner" active={false}>
        <SelectField
          id="owner"
          labelledBy="owner-label"
          value="all"
          onValueChange={() => {}}
          options={[
            { value: "all", label: "All owners" },
            { value: "alice", label: "Alice" },
          ]}
        />
      </FilterField>
    )
    const selectTrigger = document.getElementById("owner")!
    expect(selectTrigger).toHaveAttribute("aria-labelledby", "owner-label")
    expect(selectTrigger).not.toHaveAttribute("aria-label")
    expect(selectTrigger).toHaveAccessibleName("Owner")

    rerender(
      <FilterField id="owner" label="Owner" active onClear={() => {}}>
        <SelectField
          id="owner"
          labelledBy="owner-label"
          value="alice"
          onValueChange={() => {}}
          options={[
            { value: "all", label: "All owners" },
            { value: "alice", label: "Alice" },
          ]}
        />
      </FilterField>
    )
    expect(selectTrigger).not.toHaveAttribute("aria-labelledby")
    expect(selectTrigger).toHaveAttribute("aria-label", "Owner: Alice")
    expect(selectTrigger).toHaveAccessibleName("Owner: Alice")

    cleanup()
    const { rerender: rerenderMulti } = render(
      <FilterField id="state" label="State" active={false}>
        <MultiSelect
          id="state"
          labelledBy="state-label"
          value={[]}
          onChange={() => {}}
          options={[
            { value: "degraded", label: "Degraded" },
            { value: "failed", label: "Failed" },
          ]}
        />
      </FilterField>
    )
    const multiTrigger = document.getElementById("state")!
    expect(multiTrigger).toHaveAttribute("aria-labelledby", "state-label")
    expect(multiTrigger).not.toHaveAttribute("aria-label")
    expect(multiTrigger).toHaveAccessibleName("State")

    rerenderMulti(
      <FilterField id="state" label="State" active onClear={() => {}}>
        <MultiSelect
          id="state"
          labelledBy="state-label"
          value={["degraded", "failed"]}
          onChange={() => {}}
          options={[
            { value: "degraded", label: "Degraded" },
            { value: "failed", label: "Failed" },
          ]}
        />
      </FilterField>
    )
    expect(multiTrigger).not.toHaveAttribute("aria-labelledby")
    expect(multiTrigger).toHaveAttribute("aria-label", "State: Degraded +1")
    expect(multiTrigger).toHaveAccessibleName("State: Degraded +1")
  })

  it("GEN-104: SelectField inside unset FilterField keeps aria-selected and checkmark on default option", () => {
    render(
      <FilterField id="scope" label="Scope" active={false}>
        <SelectField
          id="scope"
          labelledBy="scope-label"
          value="all"
          onValueChange={() => {}}
          options={[
            { value: "all", label: "All" },
            { value: "errors", label: "Errors" },
          ]}
        />
      </FilterField>
    )
    fireEvent.click(document.getElementById("scope")!)
    const allOption = screen.getByRole("option", { name: "All" })
    expect(allOption).toHaveAttribute("aria-selected", "true")
    expect(allOption.querySelector("svg")).not.toBeNull()
    expect(screen.getByRole("option", { name: "Errors" })).toHaveAttribute(
      "aria-selected",
      "false"
    )
  })

  it("GEN-106: standalone SelectTrigger, SelectField, and MultiSelect use py-0 instead of py-2", () => {
    const { container } = render(
      <div>
        <Select value="a" onValueChange={() => {}}>
          <SelectTrigger aria-label="Standalone UI select">A</SelectTrigger>
          <SelectContent>
            <SelectItem value="a">A</SelectItem>
          </SelectContent>
        </Select>
        <SelectField
          aria-label="Long select"
          value="1"
          onValueChange={() => {}}
          options={Array.from({ length: 8 }, (_, i) => ({
            value: String(i + 1),
            label: `Item ${i + 1}`,
          }))}
        />
        <MultiSelect
          aria-label="Standalone multi"
          value={[]}
          onChange={() => {}}
          options={[{ value: "a", label: "Alpha" }]}
        />
      </div>
    )
    const uiTrigger = screen.getByRole("combobox", {
      name: "Standalone UI select",
    })
    const fieldTrigger = screen.getByRole("button", { name: "Long select" })
    const multiTrigger = screen.getByRole("button", {
      name: "Standalone multi",
    })
    for (const el of [uiTrigger, fieldTrigger, multiTrigger]) {
      const classes = el.className.split(/\s+/)
      expect(classes).toContain("py-0")
      expect(classes).not.toContain("py-2")
    }
    expect(container).toBeTruthy()
  })

  it("GEN-107: SelectField and MultiSelect popovers inside FilterField size to --anchor-width", () => {
    render(
      <div>
        <FilterField id="ff-select" label="Type" active={false}>
          <SelectField
            id="ff-select"
            labelledBy="ff-select-label"
            value="all"
            onValueChange={() => {}}
            options={[
              { value: "all", label: "All" },
              { value: "one", label: "One" },
            ]}
          />
        </FilterField>
        <FilterField id="ff-multi" label="Status" active={false}>
          <MultiSelect
            id="ff-multi"
            labelledBy="ff-multi-label"
            value={[]}
            onChange={() => {}}
            options={[{ value: "ok", label: "OK" }]}
          />
        </FilterField>
      </div>
    )

    fireEvent.click(document.getElementById("ff-select")!)
    let content = document.querySelector("[data-slot=select-content]")!
    expect(content.className.split(/\s+/)).toContain("w-max")
    expect(content.className).toContain("min-w-(--anchor-width)")
    expect(content.className).toContain("max-w-[min(22rem,calc(100vw-2rem))]")
    expect(content.className.split(/\s+/)).not.toContain("w-52")
    expect(content.className.split(/\s+/)).not.toContain("w-72")
    fireEvent.click(document.getElementById("ff-select")!)

    fireEvent.click(document.getElementById("ff-multi")!)
    content = document.querySelector("[data-slot=select-content]")!
    expect(content.className.split(/\s+/)).toContain("w-max")
    expect(content.className).toContain("min-w-(--anchor-width)")
    expect(content.className).toContain("max-w-[min(22rem,calc(100vw-2rem))]")
    expect(content.className.split(/\s+/)).not.toContain("w-52")
    expect(content.className.split(/\s+/)).not.toContain("w-72")
  })

  it("GEN-108: FilterField, FilterToggle, and desktop Reset scale to h-10 on coarse pointers", () => {
    const { container } = render(
      <FilterBar onClear={() => {}}>
        <FilterField id="env" label="Env" active onClear={() => {}}>
          <SelectField
            id="env"
            labelledBy="env-label"
            value="prod"
            onValueChange={() => {}}
            options={[{ value: "prod", label: "Prod" }]}
          />
        </FilterField>
        <FilterToggle checked onCheckedChange={() => {}}>
          Has errors
        </FilterToggle>
      </FilterBar>
    )
    const field = container.querySelector("[data-slot=filter-field]")!
    const toggle = container.querySelector("[data-slot=filter-toggle]")!
    const reset = container.querySelector("[data-slot=filter-reset]")!
    const clear = container.querySelector("[data-slot=filter-clear]")!

    expect(field.className.split(/\s+/)).toContain("pointer-coarse:h-10")
    expect(toggle.className.split(/\s+/)).toContain("pointer-coarse:h-10")
    expect(reset.className.split(/\s+/)).toContain("pointer-coarse:h-10")
    expect(clear.className.split(/\s+/)).toContain("pointer-coarse:size-7")
    expect(clear.className.split(/\s+/)).toContain("pointer-coarse:mr-[5px]")
  })

  it("GEN-112: MultiSelect with pinned options filters pinned items and suppresses bogus No matches", () => {
    render(
      <MultiSelect
        aria-label="Projects"
        value={[]}
        onChange={() => {}}
        searchAt={2}
        options={[
          { value: "unassigned", label: "Unassigned" },
          { value: "alpha", label: "Alpha", separator: true },
          { value: "beta", label: "Beta" },
          { value: "gamma", label: "Gamma" },
        ]}
      />
    )
    fireEvent.click(screen.getByRole("button", { name: "Projects" }))
    const search = screen.getByRole("searchbox")

    // Matches pinned option only: no "No matches." and no separator
    fireEvent.change(search, { target: { value: "unass" } })
    expect(
      screen.getByRole("option", { name: "Unassigned" })
    ).toBeInTheDocument()
    expect(screen.queryByText("No matches.")).toBeNull()
    expect(screen.queryByRole("separator")).toBeNull()

    // Matches rest option only: pinned option hidden, no separator, no "No matches."
    fireEvent.change(search, { target: { value: "beta" } })
    expect(screen.queryByRole("option", { name: "Unassigned" })).toBeNull()
    expect(screen.getByRole("option", { name: "Beta" })).toBeInTheDocument()
    expect(screen.queryByText("No matches.")).toBeNull()
    expect(screen.queryByRole("separator")).toBeNull()

    // Matches neither pinned nor rest: shows "No matches."
    fireEvent.change(search, { target: { value: "zzzzz" } })
    expect(screen.getByText("No matches.")).toBeInTheDocument()
  })

  it("GEN-113: SearchSelect omits native title on open option rows", () => {
    render(
      <SearchSelect
        options={[
          { value: "1", label: "Ozon Tier-1", detail: "12 series" },
          { value: "2", label: "EU Core", detail: "8 series" },
        ]}
        value="1"
        onChange={() => {}}
        placeholder="Pick squad"
      />
    )
    fireEvent.click(screen.getByRole("button", { name: "Show options" }))
    const options = screen.getAllByRole("option")
    expect(options.length).toBe(2)
    for (const opt of options) {
      expect(opt).not.toHaveAttribute("title")
    }
  })

  it("GUIDE-08: dead FilterSizer export is removed from filter-context", () => {
    expect("FilterSizer" in filterContext).toBe(false)
  })
})
