import { expect, test, type Page } from "@playwright/test"

/**
 * The last page of a list is emptied: the list goes to the page before it and
 * never says that there is nothing (docs/KIT_MAP.md, "Tables"). Nothing is
 * written: the test is the backend, one that clamps the page or one that
 * answers a page past the end with no rows.
 */
test.skip(({ isMobile }) => isMobile, "Select Mode by right-click")

const SIZE = 20

async function backend(page: Page, clamps: boolean) {
  const all = await page.evaluate(async () =>
    (await fetch("/api/items?page=1&pageSize=100&sort=name")).json()
  )
  let list = (all.items as { id: string }[]).slice(0, 43)
  await page.route("**/api/items/bulk", async (route) => {
    const { ids } = route.request().postDataJSON() as { ids: string[] }
    list = list.filter(({ id }) => !ids.includes(id))
    await route.fulfill({ json: { succeeded: ids, failed: [] } })
  })
  await page.route(/\/api\/items\?/, async (route) => {
    const asked = Number(new URL(route.request().url()).searchParams.get("page"))
    const last = Math.max(1, Math.ceil(list.length / SIZE))
    const at = clamps ? Math.min(asked, last) : asked
    await new Promise((done) => setTimeout(done, 500))
    await route.fulfill({
      json: {
        ...all,
        items: list.slice((at - 1) * SIZE, at * SIZE),
        total: list.length,
        page: at,
        pageSize: SIZE,
      },
    })
  })
}

for (const clamps of [false, true])
  test(`a backend that ${clamps ? "clamps" : "does not clamp"} the page`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/demo/items", { waitUntil: "networkidle" })
    await backend(page, clamps)
    const rows = page.locator("tbody tr")
    const next = page.getByRole("button", { name: /next/i })
    await next.click()
    await next.click()
    await expect(page).toHaveURL(/page=3/)
    await expect(rows).toHaveCount(3)

    await rows.first().click({ button: "right" })
    const bar = page.locator('#shell-foot [data-slot="bulk-bar"]')
    await bar.locator('[data-slot="bulk-select"]').click()
    await page.getByRole("menuitem", { name: /^Select this page/ }).click()
    // Every number of rows the list shows, frame by frame; "empty" for its message.
    await page.evaluate(() => {
      const seen: string[] = []
      Object.assign(window, { seen })
      const look = () => {
        const main = document.querySelector<HTMLElement>("#main")
        const now = /No workspace items yet/.test(main?.innerText ?? "")
          ? "empty"
          : String(main?.querySelectorAll("tbody tr").length)
        if (seen.at(-1) !== now) seen.push(now)
        requestAnimationFrame(look)
      }
      look()
    })
    await bar.getByRole("button", { name: "Delete" }).click()
    await page.getByRole("button", { name: "Delete selected" }).click()
    await expect(rows).toHaveCount(SIZE)
    await expect(page).toHaveURL(/page=2/)
    expect(
      await page.evaluate(() => (window as unknown as { seen: string[] }).seen)
    ).toEqual(["3", "20"])
  })
