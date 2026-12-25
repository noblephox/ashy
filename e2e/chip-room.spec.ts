import { expect, test } from "@playwright/test"

/*
 * Under a small label a chip's outline stands 9px from the label's letters, in
 * a strip and in a list of definitions, and the values of a row share one
 * middle.
 */
test("a chip under a label has the same room everywhere", async ({ page }) => {
  const strip = () =>
    page.evaluate(() =>
      [
        ...document.querySelectorAll(
          "[data-slot=facts-list] > *, [data-slot=definition]"
        ),
      ].flatMap((cell) => {
        const label = cell.firstElementChild!.getBoundingClientRect()
        const value = cell.lastElementChild!
        const chip = value.querySelector(
          "[data-slot=entity-chip], [data-slot=badge], [data-slot=tag]"
        )
        const box = (
          chip ??
          value.firstElementChild ??
          value
        ).getBoundingClientRect()
        // The capitals end 4px over the foot of the label's 16px line.
        return [
          {
            row: Math.round(label.top),
            name: cell.firstElementChild!.textContent,
            chip: Boolean(chip),
            gap: box.top - (label.top + 12),
            middle: (box.top + box.bottom) / 2,
          },
        ]
      })
    )
  for (const route of [
    "/demo/policies/pol-eu-payments-canary",
    "/demo/groups/grp-eu-payments",
  ]) {
    await page.goto(route, { waitUntil: "networkidle" })
    const cells = await strip()
    const chips = cells.filter((cell) => cell.chip)
    expect(chips.length).toBeGreaterThan(1)
    for (const { name, gap } of chips)
      expect(Math.abs(gap - 9), `${route}: ${name}`).toBeLessThan(0.6)
    if (route.includes("policies"))
      for (const chip of chips)
        for (const other of cells.filter((cell) => cell.row === chip.row))
          expect(
            Math.abs(other.middle - chip.middle),
            `${other.name} beside ${chip.name}`
          ).toBeLessThan(0.6)
  }
})
