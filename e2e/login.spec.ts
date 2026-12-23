import { expect, test } from "@playwright/test"

test("signing in before the scripts load keeps the password out of the address", async ({
  page,
}) => {
  await page.route(/\.js(\?|$)/, (route) => route.abort())
  await page.goto("/demo/login?next=/demo/items")
  const before = page.url()
  const requests: string[] = []
  page.on("request", (request) => requests.push(request.url()))

  const password = page.locator("input[name=password]")
  await page.locator("input[name=username]").fill("operator")
  await password.fill("made-up")
  await password.press("Enter")
  await page.locator("button[type=submit]").click()
  await page.locator("form").evaluate((form: HTMLFormElement) => form.submit())
  await page.waitForTimeout(500)

  expect(page.url()).toBe(before)
  expect(requests.filter((url) => url.includes("made-up"))).toEqual([])
  await expect(password).toHaveValue("made-up")
})
