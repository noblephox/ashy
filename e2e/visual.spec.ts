import { expect, test } from "@playwright/test"

import { settle } from "./audit"
import { ALL_ROUTES } from "./routes"

/**
 * Before/after pictures of every route, for judging a change's blast radius
 * (see .agents/skills/ashy-fix/SKILL.md). Not a committed gold master:
 *
 *   npm run visual:base   # on the tree before the change
 *   npm run visual:diff   # after it: every route that looks different fails
 *
 * Baselines live in the git-ignored `.visual/`. A route in the diff that the
 * change was not meant to touch is a regression; one that was meant to change
 * is checked by eye in the report. Runs only with VISUAL=1.
 */
const SHOTS = [
  { name: "1440-light", width: 1440, height: 900, mode: "light" },
  { name: "1440-dark", width: 1440, height: 900, mode: "dark" },
  { name: "390-light", width: 390, height: 844, mode: "light" },
] as const

test.skip(
  () => !process.env.VISUAL,
  "run through npm run visual:base / visual:diff"
)
test.skip(({ isMobile }) => isMobile, "viewports are set per shot")

for (const route of ALL_ROUTES) {
  for (const shot of SHOTS) {
    test(`${route} ${shot.name}`, async ({ page }) => {
      await page.addInitScript((mode) => {
        document.cookie = `ashy_mode=${mode}; path=/`
      }, shot.mode)
      // The cookie is read by the server: the first visit sets it.
      await page.goto(route)
      await page.emulateMedia({ reducedMotion: "reduce" })
      await page.setViewportSize({ width: shot.width, height: shot.height })
      await page.goto(route, { waitUntil: "networkidle" })
      // The shell scrolls inside #main: grow the viewport so the picture
      // holds the whole page, not its first screen.
      const hidden = await page.evaluate(() => {
        const main = document.querySelector('[data-slot="main-scroll"]')
        return main ? main.scrollHeight - main.clientHeight : 0
      })
      if (hidden > 0)
        await page.setViewportSize({
          width: shot.width,
          height: Math.min(shot.height + hidden, 8000),
        })
      await settle(page)
      const slug = route === "/" ? "home" : route.slice(1).replaceAll("/", "__")
      await expect(page).toHaveScreenshot(`${slug}--${shot.name}.png`, {
        fullPage: true,
        animations: "disabled",
        // Clocks and live data move between two runs; they are not layout.
        mask: [
          page.locator(
            'time, [data-slot="freshness"], [data-slot="chart"], [data-visual-skip]'
          ),
        ],
        maxDiffPixelRatio: 0.0005,
      })
    })
  }
}
