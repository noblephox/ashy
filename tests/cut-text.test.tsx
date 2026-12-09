import { fireEvent, render, screen } from "@testing-library/react"
import { LayersIcon } from "lucide-react"
import { afterEach, describe, expect, it } from "vitest"

import { CutText } from "@/components/kit/cut-text"
import { EntityChip } from "@/components/kit/entity-chip"

/** jsdom has no layout: say how wide the text is and how much room it has. */
function layout(el: HTMLElement, text: number, room: number) {
  Object.defineProperty(el, "scrollWidth", { configurable: true, value: text })
  Object.defineProperty(el, "clientWidth", { configurable: true, value: room })
}

describe("CutText", () => {
  afterEach(() => document.body.replaceChildren())

  it("has no tooltip while its text is readable in full", () => {
    render(<CutText>Data pipeline</CutText>)
    const el = screen.getByText("Data pipeline")
    layout(el, 80, 120)
    fireEvent.pointerEnter(el)
    expect(el).not.toHaveAttribute("title")
  })

  it("shows the full text as a tooltip while it is cut off, and drops it when it fits again", () => {
    render(<CutText>Global Edge Gateways</CutText>)
    const el = screen.getByText("Global Edge Gateways")
    layout(el, 140, 90)
    fireEvent.pointerEnter(el)
    expect(el).toHaveAttribute("title", "Global Edge Gateways")
    layout(el, 140, 160)
    fireEvent.pointerEnter(el)
    expect(el).not.toHaveAttribute("title")
  })
})

describe("EntityChip tooltip", () => {
  it("never repeats a name that fits", () => {
    render(
      <EntityChip icon={LayersIcon} href="/groups/1">
        Data pipeline
      </EntityChip>
    )
    const chip = screen.getByRole("link")
    const name = screen.getByText("Data pipeline")
    layout(name, 80, 120)
    fireEvent.pointerEnter(name)
    expect(chip).not.toHaveAttribute("title")
    expect(name).not.toHaveAttribute("title")
  })

  it("names a cut-off chip in full, with its count", () => {
    render(
      <EntityChip icon={LayersIcon} href="/groups/1" trailing="12">
        Global Edge Gateways
      </EntityChip>
    )
    const name = screen.getByText("Global Edge Gateways")
    layout(name, 140, 60)
    fireEvent.pointerEnter(name)
    expect(name).toHaveAttribute("title", "Global Edge Gateways 12")
  })

  it("keeps a tooltip the caller wrote", () => {
    render(
      <EntityChip icon={LayersIcon} href="/groups/1" title="Owned by Payments">
        Data pipeline
      </EntityChip>
    )
    expect(screen.getByRole("link")).toHaveAttribute(
      "title",
      "Owned by Payments"
    )
  })
})
