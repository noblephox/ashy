import { readdirSync } from "node:fs"
import { join, relative, sep } from "node:path"

import { describe, expect, it } from "vitest"

import { ALL_ROUTES, CONDITIONAL_ROUTES } from "../../e2e/routes"

const REGISTERED_ROUTES: readonly string[] = [
  ...ALL_ROUTES,
  ...CONDITIONAL_ROUTES,
]

const APP = join(process.cwd(), "app")

function pages(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return pages(path)
    return entry.name === "page.tsx" ? [path] : []
  })
}

/** `app/demo/(ashy)/items/[id]/page.tsx` → `^/demo/items/[^/]+$` */
function pattern(file: string): RegExp {
  const segments = relative(APP, file)
    .split(sep)
    .slice(0, -1)
    .filter((s) => !/^\(.*\)$/.test(s))
    .map((s) => (/^\[.*\]$/.test(s) ? "[^/]+" : s))
  return new RegExp(`^/${segments.join("/")}$`)
}

describe("e2e route registry", () => {
  it("lists every app page, so no screen skips the all-routes guards", () => {
    const missing = pages(APP)
      .filter(
        (file) => !REGISTERED_ROUTES.some((route) => pattern(file).test(route))
      )
      .map((file) => relative(APP, file))
    expect(missing).toEqual([])
  })

  it("lists no route without a page", () => {
    const patterns = pages(APP).map(pattern)
    const stale = REGISTERED_ROUTES.filter(
      (route) => !patterns.some((p) => p.test(route))
    )
    expect(stale).toEqual([])
  })
})
