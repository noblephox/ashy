import { chromium, expect, test } from "@playwright/test"
import sharp from "sharp"

/** The device's own scale, not the emulated one: emulated, borders are not cut to device pixels. */
for (const scale of [1, 1.1, 1.25, 1.5, 1.75, 2, 2.2, 2.5, 3])
  test(`the hollow line of a filled button is as wide above as below at ${Math.round(scale * 100)}%`, async ({
    baseURL,
    isMobile,
  }) => {
    test.skip(isMobile, "starts a browser of its own")
    const browser = await chromium.launch({
      args: [
        `--force-device-scale-factor=${scale}`,
        "--disable-lcd-text",
        "--font-render-hinting=none",
      ],
    })
    try {
      const context = await browser.newContext({
        viewport: null,
        deviceScaleFactor: undefined,
        reducedMotion: "reduce",
        colorScheme: "light",
      })
      const page = await context.newPage()
      const uneven: string[] = []
      for (const route of ["/demo/items", "/components/buttons"]) {
        await page.goto(`${baseURL}${route}`, { waitUntil: "networkidle" })
        const button = page
          .locator("#main .fill-ring:not([disabled])")
          .filter({ visible: true })
          .first()
        await button.scrollIntoViewIfNeeded()
        const box = (await button.boundingBox())!
        const shot = (await page.screenshot()).toString("base64")
        const [above, below] = await page.evaluate(
          async ({ shot, box, scale }) => {
            const image = new Image()
            image.src = `data:image/png;base64,${shot}`
            await image.decode()
            const canvas = document.createElement("canvas")
            canvas.width = image.width
            canvas.height = image.height
            const context = canvas.getContext("2d")!
            context.drawImage(image, 0, 0)
            const x = Math.round((box.x + 20) * scale)
            const dark = (y: number) =>
              context.getImageData(x, y, 1, 1).data[0] < 140
            /** From outside in: the ground, the ring, then the gap that is counted. */
            const gap = (from: number, step: 1 | -1) => {
              let y = from
              while (!dark(y)) y += step
              while (dark(y)) y += step
              let wide = 0
              while (!dark(y)) {
                y += step
                wide++
              }
              return wide
            }
            return [
              gap(Math.floor(box.y * scale) - 3, 1),
              gap(Math.ceil((box.y + box.height) * scale) + 3, -1),
            ]
          },
          { shot, box, scale }
        )
        if (above !== below) uneven.push(`${route}: ${above} / ${below}`)
      }
      expect(uneven).toEqual([])
    } finally {
      await browser.close()
    }
  })

/**
 * A filled button is painted exactly as tall as the outlined one beside it at
 * the scales Windows laptops use. Playwright's deviceScaleFactor rounds borders
 * as a 1x screen does, so the browser is started with the scale itself.
 */
for (const scale of [1.25, 1.5, 2, 3]) {
  test(`a filled button is as tall as an outlined one at ${scale * 100}%`, async ({
    baseURL,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "the scale is a Chromium switch")
    test.skip(test.info().project.name !== "desktop", "once is enough")
    const browser = await chromium.launch({
      args: [`--force-device-scale-factor=${scale}`],
    })
    try {
      const page = await (
        await browser.newContext({
          viewport: null,
          deviceScaleFactor: undefined,
          colorScheme: "dark",
        })
      ).newPage()
      await page.goto(`${baseURL}/components/buttons`, {
        waitUntil: "networkidle",
      })
      // The two side by side on whole pixels, without their words.
      const box = await page.evaluate(() => {
        const row = document.createElement("div")
        row.style.cssText =
          "position:fixed;left:40px;top:40px;z-index:999;padding:8px;display:flex;gap:8px;background:var(--background)"
        for (const variant of ["default", "outline"]) {
          const button = [
            ...document.querySelectorAll<HTMLButtonElement>(
              `#main [data-slot=button][data-variant=${variant}]`
            ),
          ]
            .find((el) => el.offsetHeight === 32 && !el.disabled)!
            .cloneNode(true) as HTMLElement
          button.textContent = "wwwwww"
          button.style.color = "transparent"
          row.append(button)
        }
        document.body.append(row)
        const r = row.getBoundingClientRect()
        return {
          x: r.x,
          y: r.y,
          h: r.height,
          mids: [...row.children].map((el) => {
            const b = el.getBoundingClientRect()
            return b.x + b.width / 2
          }),
        }
      })
      await page.waitForTimeout(300)
      const { data, info } = await sharp(await page.screenshot())
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true })
      const at = (x: number, y: number) =>
        data[(y * info.width + x) * info.channels]!
      const top = Math.ceil(box.y * scale)
      const end = Math.floor((box.y + box.h) * scale)
      const painted = box.mids.map((mid) => {
        const x = Math.round(mid * scale)
        const rows = Array.from(
          { length: end - top },
          (_, i) => top + i
        ).filter((y) => Math.abs(at(x, y) - at(x, top)) > 12)
        return [rows[0], rows.at(-1)]
      })
      expect(painted[0]).toEqual(painted[1])
    } finally {
      await browser.close()
    }
  })
}
