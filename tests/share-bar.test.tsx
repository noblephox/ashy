import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { ShareBar } from "@/components/widgets/share-bar"

describe("ShareBar", () => {
  it("a part worth 0 is left out of the bar and of its names", () => {
    render(
      <ShareBar
        summary="3 normal."
        parts={[
          { key: "ok", label: "3 normal", share: 3 },
          { key: "critical", label: "0 critical", share: 0 },
        ]}
      />
    )
    expect(
      screen.getByRole("img", { name: "3 normal." }).children
    ).toHaveLength(1)
    expect(screen.getByText("3 normal")).toBeInTheDocument()
    expect(screen.queryByText("0 critical")).toBeNull()
  })
})
