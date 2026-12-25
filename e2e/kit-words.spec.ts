import { createRequire } from "node:module"
import { expect, test } from "@playwright/test"

// Playwright cannot import kit files itself: jiti can. No page is opened.
const root = process.cwd()
const require = createRequire(`${root}/package.json`)
const load = (file: string) => {
  const { createJiti } = require("jiti")
  return createJiti(`${root}/x.js`, { alias: { "@": root }, jsx: true }).import(
    `${root}/${file}`
  )
}

test("a bulk toast can say the plural of policy and of series", async () => {
  const { bulkResult } = await load("components/kit/bulk-result.ts")
  const say = (noun: unknown) =>
    bulkResult({ did: "Paused", todo: "pause" }, noun, { done: 3, total: 3 }).title
  // As the table's own bar takes it (`selectionNoun`), or by the bare word.
  for (const [one, other] of [["policy", "policies"], ["series", "series"]])
    expect([say(one), say({ one, other })]).toContain(`Paused 3 ${other}`)
})

test("a label with an acronym keeps its capitals inside a sentence", async () => {
  const { KeyValueGrid } = await load("components/kit/key-value-grid.tsx")
  const React = require("react")
  // jiti compiles JSX to React.createElement.
  Object.assign(globalThis, { React })
  const { renderToStaticMarkup } = require("react-dom/server")
  const html = renderToStaticMarkup(
    React.createElement(KeyValueGrid, {
      inline: true,
      values: { key: "a1" },
      labels: { key: "API key" },
    })
  )
  expect(html).toContain("API key")
})

test("a negative number keeps its minus in every locale", async () => {
  const { formatNumber } = await load("lib/format.ts")
  for (const locale of ["en-US", "de-DE", "fa-IR", "ar-EG", "mr-IN"])
    expect(formatNumber(-5, {}, { locale, groupSeparator: null })).toContain("−")
})
