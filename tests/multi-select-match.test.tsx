import { useState } from "react"
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { FilterField } from "@/components/kit/filter-bar"
import { MultiSelect } from "@/components/kit/multi-select"
import { defineStatuses, statusOptions } from "@/components/kit/status-badge"
import type { FacetMatch } from "@/lib/facets"

function Tags({ start, all = false }: { start: string[]; all?: boolean }) {
  const [value, setValue] = useState(start)
  const [match, setMatch] = useState<FacetMatch>(all ? "all" : "any")
  return (
    <FilterField id="tags" label="Tags" active={value.length > 0}>
      <MultiSelect
        id="tags"
        labelledBy="tags-label"
        match={{ value: match, onChange: setMatch }}
        value={value}
        onChange={setValue}
        options={["canary", "audited", "nightly"].map((tag) => ({
          value: tag,
          label: tag,
          count: 2,
        }))}
      />
    </FilterField>
  )
}
const pill = () => document.getElementById("tags")!

describe("MultiSelect with match", () => {
  it("draws its options as tags under an Any / All switch, worked by keyboard", () => {
    render(<Tags start={["canary", "audited"]} />)
    fireEvent.click(pill())
    const any = screen.getByRole("radio", { name: "Has any of them" })
    const all = screen.getByRole("radio", { name: "Has all of them" })
    expect(any).toHaveAttribute("aria-checked", "true")
    for (const option of screen.getAllByRole("option"))
      expect(option.querySelector('[data-slot="tag"]')).not.toBeNull()

    // Up from the first option reaches the switch; down goes back.
    const first = screen.getAllByRole("option")[0]
    first.focus()
    fireEvent.keyDown(first, { key: "ArrowUp" })
    expect(document.activeElement).toBe(any)
    fireEvent.keyDown(any, { key: "ArrowRight" })
    expect(all).toHaveAttribute("aria-checked", "true")
    expect(document.activeElement).toBe(all)
    fireEvent.keyDown(all, { key: "ArrowDown" })
    expect(document.activeElement).toBe(first)
  })

  it("the pill says which: +1 for any, & for all", () => {
    const { unmount } = render(<Tags start={["canary", "audited"]} />)
    expect(pill()).toHaveTextContent("canary+1")
    unmount()
    const two = render(<Tags start={["canary", "audited"]} all />)
    expect(pill()).toHaveTextContent("canary&audited")
    expect(pill()).toHaveAccessibleName("Tags: canary & audited")
    two.unmount()
    render(<Tags start={["canary", "audited", "nightly"]} all />)
    expect(pill()).toHaveTextContent("canary&2 more")
  })

  it("a plain list has no switch", () => {
    render(
      <MultiSelect
        aria-label="Region"
        value={[]}
        onChange={() => {}}
        options={[{ value: "eu", label: "EU" }]}
      />
    )
    fireEvent.click(screen.getByRole("button", { name: "Region" }))
    expect(screen.queryByRole("radiogroup")).toBeNull()
  })
})

describe("statusOptions", () => {
  it("draws each state with its badge's icon, and counts a missing one as 0", () => {
    const map = defineStatuses({
      up: { tone: "ok", label: "Up" },
      down: { tone: "danger", label: "Down" },
    })
    const options = statusOptions(map, ["down", "up"], { down: 3 })
    expect(options.map((o) => [o.value, o.text, o.count])).toEqual([
      ["down", "Down", 3],
      ["up", "Up", 0],
    ])
    const { container } = render(<>{options[0].label}</>)
    expect(container.querySelector("svg.text-destructive")).not.toBeNull()
    expect(container).toHaveTextContent("Down")
  })
})
