import { expect, test } from "@playwright/test"

test.describe("S8 docs & CodeEditor regression guards", () => {
  test("Color docs render all declared tokens and keep Light swatches light in dark mode", async ({
    browser,
    baseURL,
  }) => {
    const collect = async (colorScheme: "light" | "dark") => {
      const ctx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        colorScheme,
      })
      const page = await ctx.newPage()
      await page.goto(`${baseURL}/foundations/color`, {
        waitUntil: "networkidle",
      })
      const data = await page.evaluate(() => {
        const out: Record<
          string,
          { name: string; light: string; dark: string }[]
        > = {}
        for (const id of [
          "surfaces",
          "controls",
          "brand",
          "highlights",
          "tones",
          "chart",
        ]) {
          out[id] = Array.from(
            document.querySelectorAll(`#${id} tbody tr`)
          ).map((tr) => {
            const name =
              tr.querySelector("td:first-child")?.textContent?.trim() ?? ""
            const l = tr.querySelector('td:nth-child(3) [role="img"]')
            const d = tr.querySelector('td:nth-child(4) [role="img"]')
            return {
              name,
              light: l ? getComputedStyle(l).backgroundColor : "",
              dark: d ? getComputedStyle(d).backgroundColor : "",
            }
          })
        }
        return out
      })
      await ctx.close()
      return data
    }

    const dark = await collect("dark")
    const light = await collect("light")

    // Every group lists its tokens, and every token has a colour in both modes.
    const least = {
      surfaces: 21,
      controls: 11,
      brand: 12,
      highlights: 9,
      tones: 33,
      chart: 6,
    }
    for (const [group, count] of Object.entries(least)) {
      expect(dark[group].length, group).toBeGreaterThanOrEqual(count)
      for (const token of dark[group]) {
        expect(token.light, token.name).not.toBe("")
        expect(token.dark, token.name).not.toBe("")
      }
    }

    // Light and Dark swatches must evaluate identically regardless of page mode.
    expect(dark).toEqual(light)
  })

  test("EntityChip example links resolve with HTTP 200", async ({ page }) => {
    await page.goto("/components/navigation", { waitUntil: "networkidle" })
    const hrefs = await page
      .locator("#entity-chip [data-slot='entity-chip']")
      .evaluateAll((els) => els.map((el) => el.getAttribute("href")))
    expect(hrefs).toHaveLength(4)
    for (const href of hrefs) {
      expect(href).toBeTruthy()
      const res = await page.request.get(href!)
      expect(res.status()).toBe(200)
    }
  })

  test("ListTable example reorders rows when sorting by Started", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/components/tables", { waitUntil: "networkidle" })
    const section = page.locator("#list-table")
    await section.scrollIntoViewIfNeeded()

    if (isMobile) {
      const getStartedTimes = () =>
        section
          .locator('[data-slot="list-table"] ul > li time')
          .evaluateAll((cells) =>
            cells.map((c) => c.textContent?.trim().replace(/\s+\d{4}\s+/, " "))
          )

      const expectedDesc = [
        "18 Nov 10:02",
        "18 Nov 09:30",
        "18 Nov 08:58",
        "18 Nov 08:26",
        "18 Nov 07:54",
        "18 Nov 07:22",
        "18 Nov 06:50",
        "18 Nov 06:18",
        "18 Nov 05:46",
        "18 Nov 05:14",
      ]
      const expectedAsc = [
        "17 Nov 21:46",
        "17 Nov 22:18",
        "17 Nov 22:50",
        "17 Nov 23:22",
        "17 Nov 23:54",
        "18 Nov 00:26",
        "18 Nov 00:58",
        "18 Nov 01:30",
        "18 Nov 02:02",
        "18 Nov 02:34",
      ]

      const sort = section
        .locator('[data-slot="table-mobile-controls"]')
        .getByRole("button", { name: /^Sort/ })
      // The order it opens with: a plain pill, marked in the list.
      await expect(sort).toHaveText("Sort")
      expect(await getStartedTimes()).toEqual(expectedDesc)

      await sort.click()
      await expect(
        page.getByRole("option", { name: "Started (newest)" })
      ).toHaveAttribute("aria-selected", "true")
      await page.getByRole("option", { name: "Started (oldest)" }).click()
      await expect(sort).toContainText("Started (oldest)")
      expect(await getStartedTimes()).toEqual(expectedAsc)
      return
    }

    const expectedDesc = [
      "18 Nov 10:02",
      "18 Nov 09:30",
      "18 Nov 08:58",
      "18 Nov 08:26",
      "18 Nov 07:54",
      "18 Nov 07:22",
      "18 Nov 06:50",
      "18 Nov 06:18",
      "18 Nov 05:46",
      "18 Nov 05:14",
    ]
    const expectedAsc = [
      "17 Nov 21:46",
      "17 Nov 22:18",
      "17 Nov 22:50",
      "17 Nov 23:22",
      "17 Nov 23:54",
      "18 Nov 00:26",
      "18 Nov 00:58",
      "18 Nov 01:30",
      "18 Nov 02:02",
      "18 Nov 02:34",
    ]

    const getStartedCells = () =>
      section
        .locator("tbody tr td:nth-child(3)")
        .evaluateAll((cells) =>
          cells.map((c) => c.textContent?.trim().replace(/\s+\d{4}\s+/, " "))
        )

    const head = section.locator("th[aria-sort]")
    await expect(head).toHaveAttribute("aria-sort", "descending")
    const before = await getStartedCells()
    expect(before).toEqual(expectedDesc)

    await head.locator("button").click()
    await expect(head).toHaveAttribute("aria-sort", "ascending")
    const after = await getStartedCells()
    expect(after).toEqual(expectedAsc)
  })

  test("CodeEditor example holds its height while CodeMirror loads", async ({
    page,
  }) => {
    await page.route(
      /codemirror|code-editor-python|code-editor-json/i,
      async (route) => {
        await new Promise((r) => setTimeout(r, 400))
        await route.continue()
      }
    )
    await page.goto("/components/inputs", { waitUntil: "domcontentloaded" })
    const example = page.locator("#code-editor [data-slot='example']")
    await example.waitFor({ state: "visible" })
    await example.scrollIntoViewIfNeeded()

    const before = await example.boundingBox()
    await page
      .locator("#code-editor .cm-editor")
      .first()
      .waitFor({ state: "visible" })
    await page.waitForTimeout(200)
    const after = await example.boundingBox()

    expect(before).not.toBeNull()
    expect(after).not.toBeNull()
    expect(
      Math.abs((after?.height ?? 0) - (before?.height ?? 0))
    ).toBeLessThanOrEqual(1)
  })

  test("Layout spacing descriptions stay inside their column on 375px phones", async ({
    browser,
    baseURL,
  }) => {
    const ctx = await browser.newContext({
      viewport: { width: 375, height: 812 },
      colorScheme: "dark",
      hasTouch: true,
      isMobile: true,
    })
    const page = await ctx.newPage()
    await page.goto(`${baseURL}/foundations/layout`, {
      waitUntil: "networkidle",
    })
    // On a phone each tier is a row with its description under it.
    const list = page.getByRole("list", { name: "Spacing tiers" })
    await expect(list.locator("p").first()).toBeVisible()
    const overflows = await list.locator("p").evaluateAll((descriptions) =>
      descriptions.map((desc) => {
        const text = document.createRange()
        text.selectNodeContents(desc)
        const row = desc.closest("li")!.getBoundingClientRect()
        return {
          text: desc.textContent?.trim(),
          past: Math.max(
            desc.scrollWidth - desc.clientWidth,
            text.getBoundingClientRect().right - row.right
          ),
        }
      })
    )
    expect(overflows).toHaveLength(4)
    for (const row of overflows)
      expect(row.past, row.text).toBeLessThanOrEqual(0)
    await ctx.close()
  })

  test("NextLink buttons wrap inside #main with zero horizontal overflow on phones", async ({
    browser,
    baseURL,
  }) => {
    const checks = [
      {
        route: "/components/tables",
        section: "#rules",
        width: 390,
        height: 844,
      },
      {
        route: "/components/tables",
        section: "#rules",
        width: 375,
        height: 812,
      },
      {
        route: "/components/feedback",
        section: "#notifications-bell",
        width: 375,
        height: 812,
      },
    ]

    for (const c of checks) {
      const ctx = await browser.newContext({
        viewport: { width: c.width, height: c.height },
        colorScheme: "dark",
        hasTouch: true,
        isMobile: true,
      })
      const page = await ctx.newPage()
      await page.goto(`${baseURL}${c.route}${c.section}`, {
        waitUntil: "domcontentloaded",
      })
      const link = page
        .locator(`${c.section} a[data-slot="button"][data-variant="outline"]`)
        .first()
      await link.waitFor({ state: "visible" })
      await link.scrollIntoViewIfNeeded()

      const metrics = await page.evaluate((section) => {
        const main = document.querySelector("#main")
        const el = document.querySelector(
          `${section} a[data-slot="button"][data-variant="outline"]`
        )
        const mr = main?.getBoundingClientRect()
        const er = el?.getBoundingClientRect()
        return {
          scrollWidth: main?.scrollWidth ?? 0,
          clientWidth: main?.clientWidth ?? 0,
          linkRight: er?.right ?? 0,
          mainRight: mr?.right ?? 0,
        }
      }, c.section)

      expect(metrics.scrollWidth, `${c.route} @ ${c.width}px`).toBe(
        metrics.clientWidth
      )
      expect(
        metrics.linkRight,
        `${c.route} @ ${c.width}px`
      ).toBeLessThanOrEqual(metrics.mainRight)
      await ctx.close()
    }
  })

  test("Same-page #hash links stay enabled in UseWhen, ListTable rows, and RowMenu", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/components/tables", { waitUntil: "networkidle" })

    const jumpLink = page.locator('#which a[href="#list-table"]')
    await expect(jumpLink).toBeVisible()
    await expect(jumpLink).not.toHaveAttribute("aria-disabled", "true")
    await jumpLink.click()
    await expect(page).toHaveURL(/#list-table$/)

    const rowSel = isMobile ? '[data-slot="list-table"] ul > li' : "tbody tr"
    for (const id of ["list-table", "columns", "selection"]) {
      const rows = page.locator(`#${id} ${rowSel}`)
      const count = await rows.count()
      expect(count, `#${id} rows`).toBeGreaterThan(0)
      await expect(page.locator(`#${id} ${rowSel}.row-host`)).toHaveCount(count)
      await expect(
        page.locator(`#${id} ${rowSel} [data-row-link]`)
      ).toHaveCount(count)
    }

    await page.goto("/components/overlays", { waitUntil: "networkidle" })
    const trigger = page
      .locator("#row-menu button[aria-label^='Actions']")
      .first()
    await trigger.scrollIntoViewIfNeeded()
    await trigger.click()
    const editItem = page.locator('[role="menuitem"][href="#invoice-2041"]')
    await expect(editItem).toBeVisible()
    await expect(editItem).not.toHaveAttribute("aria-disabled", "true")
  })

  test("UseWhen right-column text and LinkButtons wrap cleanly without clipping", async ({
    browser,
    baseURL,
  }) => {
    const cases = [
      { width: 640, height: 900, expandSidebar: false },
      { width: 700, height: 900, expandSidebar: false },
      { width: 768, height: 900, expandSidebar: true },
      { width: 900, height: 900, expandSidebar: true },
    ]

    for (const c of cases) {
      const ctx = await browser.newContext({
        viewport: { width: c.width, height: c.height },
        colorScheme: "dark",
      })
      const page = await ctx.newPage()
      await page.goto(`${baseURL}/components/charts`, {
        waitUntil: "networkidle",
      })
      if (c.expandSidebar) {
        await page.keyboard.press("Control+b")
        await page.waitForTimeout(300)
      }
      await page.locator("#when").scrollIntoViewIfNeeded()

      const check = await page.evaluate(() => {
        const card = document.querySelector("#when > div:last-child")
        const cardRect = card?.getBoundingClientRect()
        const rightCol = card?.children[1] as HTMLElement | undefined
        const items = rightCol
          ? Array.from(rightCol.querySelectorAll("li")).map((li) => {
              const span = li.querySelector("span")
              const btn = li.querySelector('[data-slot="button"]')
              return {
                spanRight: span?.getBoundingClientRect().right ?? 0,
                btnRight: btn?.getBoundingClientRect().right ?? 0,
              }
            })
          : []
        return {
          cardRight: cardRect?.right ?? 0,
          rightScrollWidth: rightCol?.scrollWidth ?? 0,
          rightClientWidth: rightCol?.clientWidth ?? 0,
          items,
        }
      })

      const label = `${c.width}px${c.expandSidebar ? "+sidebar" : ""}`
      expect(check.rightScrollWidth, label).toBeLessThanOrEqual(
        check.rightClientWidth
      )
      for (const item of check.items) {
        expect(item.spanRight, label).toBeLessThanOrEqual(check.cardRight)
        expect(item.btnRight, label).toBeLessThanOrEqual(check.cardRight)
      }
      await ctx.close()
    }
  })
})
