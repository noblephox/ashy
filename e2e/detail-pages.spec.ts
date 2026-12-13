import { expect, test } from "@playwright/test"

/** The detail pages: card titles, the run page's shards, the job's bar. */

test("a card title sits at one height, with or without a control beside it", async ({
  page,
}) => {
  for (const route of [
    "/demo/reports/streams/str-001",
    "/demo/items/item-001",
  ]) {
    await page.goto(route, { waitUntil: "networkidle" })
    const tops = await page
      // Cards and chart cards (a ChartCard is a Card with its own slot name).
      .locator(
        ':is([data-slot="card"], [data-slot="chart-card"]):has([data-slot="card-title"])'
      )
      .evaluateAll((cards) =>
        cards.map((card) => {
          const title = card.querySelector('[data-slot="card-title"]')!
          return Math.round(
            title.getBoundingClientRect().top - card.getBoundingClientRect().top
          )
        })
      )
    expect(tops.length, route).toBeGreaterThan(2)
    expect([...new Set(tops)], route).toHaveLength(1)
  }
})

test("a job's progress shows only while it runs", async ({ page }) => {
  await page.goto("/demo/groups/grp-eu-payments", { waitUntil: "networkidle" })
  await expect(page.getByText("Re-evaluation job")).toBeVisible()
  await expect(page.getByRole("progressbar")).toHaveCount(0)

  await page.goto("/demo/groups/grp-canary-shadow", {
    waitUntil: "networkidle",
  })
  await expect(
    page.getByRole("progressbar", { name: "Evaluation progress" })
  ).toHaveAttribute("aria-valuenow", "64")
})

test("a run's shard table has the page's width", async ({ page, isMobile }) => {
  await page.goto("/demo/executions/AP-SOUTH/run-0238", {
    waitUntil: "networkidle",
  })
  const shards = isMobile
    ? page.getByRole("list", { name: "Execution shards" })
    : page.getByRole("table", { name: "Execution shards" })
  const facts = page.locator('[data-slot="facts"]')
  const width = (await shards.boundingBox())!.width
  expect(width).toBeGreaterThan((await facts.boundingBox())!.width - 4)
  if (page.viewportSize()!.width >= 1280) {
    for (const name of ["Records", "Errors", "p95"]) {
      await expect(shards.getByRole("columnheader", { name })).toBeVisible()
    }
  }
})

test("a fired check has the same space on every side", async ({ page }) => {
  await page.goto("/demo/executions/EU-WEST/run-0239", {
    waitUntil: "networkidle",
  })
  const gaps = await page.locator('[data-slot="accordion"]').evaluate((el) => {
    const card = el.closest('[data-slot="card"]')!.getBoundingClientRect()
    const rows = el.querySelectorAll("button > span")
    const first = rows[0].getBoundingClientRect()
    const last = rows[rows.length - 1].getBoundingClientRect()
    return {
      left: first.left - card.left,
      top: first.top - card.top,
      bottom: card.bottom - last.bottom,
    }
  })
  expect(Math.abs(gaps.top - gaps.left)).toBeLessThanOrEqual(1)
  expect(Math.abs(gaps.bottom - gaps.left)).toBeLessThanOrEqual(1)
})
