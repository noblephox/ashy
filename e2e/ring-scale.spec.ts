import { chromium, expect, test } from "@playwright/test"

/** The device's own scale, not the emulated one: emulated, borders are not cut to device pixels. */
for (const scale of [1, 1.1, 1.25, 1.75, 2, 2.2, 2.5])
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
