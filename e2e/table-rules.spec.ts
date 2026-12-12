import { expect, test } from "@playwright/test"

import { ALL_ROUTES } from "./routes"

/**
 * Two rules every table on every route keeps:
 *
 * 1. A table never scrolls on its own. Long data is paged; the page is the
 *    only vertical scroller.
 * 2. A table's filters are a FilterBar (search plus pills) or a QueryFilters
 *    (a FilterBar of query chips). No tabs, toggle groups, segmented
 *    switches or anything else beside it.
 * 3. A card's header picks what the card shows (a chart's window or metric)
 *    with pills too, never a switcher.
 */
for (const route of ALL_ROUTES) {
  test(`tables page instead of scrolling, and filter with pills only: ${route}`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "desktop layout")
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(route, { waitUntil: "networkidle" })

    // The tables matrix is a test fixture: its card header holds the switch
    // that puts the fixture into each state, which is not a filter.
    const fixture = route === "/components/tables/matrix"
    const found = await page.evaluate((fixture) => {
      const describe = (el: Element) =>
        `${el.tagName.toLowerCase()}[data-slot=${el.getAttribute("data-slot") ?? "-"}]`

      const scrollers: string[] = []
      for (const table of document.querySelectorAll("table")) {
        for (
          let el = table.parentElement;
          el && !el.matches('[data-slot="main-scroll"], body');
          el = el.parentElement
        ) {
          const flow = getComputedStyle(el).overflowY
          if (
            (flow === "auto" || flow === "scroll") &&
            el.scrollHeight > el.clientHeight + 1
          ) {
            scrollers.push(
              `${describe(el)} is ${el.clientHeight}px tall and scrolls ${el.scrollHeight}px`
            )
          }
        }
      }

      const strays: string[] = []
      for (const strip of document.querySelectorAll(
        '[data-slot="table-filters"]'
      )) {
        for (const control of strip.querySelectorAll(
          "button, input, [role=tab], [role=radio], [role=switch], [role=tablist], [role=radiogroup]"
        )) {
          if (
            !control.closest(
              '[data-slot="filter-bar"], [data-slot="query-filters"]'
            )
          ) {
            strays.push(
              `${describe(control)} "${(control.textContent ?? "").trim().slice(0, 30)}"`
            )
          }
        }
        for (const switcher of strip.querySelectorAll(
          '[role=tablist], [role=radiogroup], [role=tab], [role=switch], [data-slot="toggle-group"]'
        )) {
          strays.push(`${describe(switcher)} is a switcher, not a pill`)
        }
      }
      for (const switcher of fixture
        ? []
        : document.querySelectorAll(
            '[data-slot="card-header"] :is([role=tablist], [role=radiogroup], [data-slot="toggle-group"])'
          )) {
        strays.push(`${describe(switcher)} in a card header`)
      }
      return { scrollers, strays }
    }, fixture)

    expect(found.scrollers, "tables that scroll on their own").toEqual([])
    expect(found.strays, "filter controls that are not pills").toEqual([])
  })
}
