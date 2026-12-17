import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { describe, expect, it } from "vitest"

/**
 * Kit-owned, demo-free screen guardrails (keep in downstream Ashy projects).
 *
 * Scans `app/**\/*.tsx` (excluding template docs, studio, API routes, and mock
 * backend) so every downstream panel automatically enforces Ashy's structural
 * table, filter, and breadcrumb invariants without hardcoded demo paths.
 */

const IGNORED_PREFIXES = [
  "app/(docs)/",
  "app/studio/",
  "app/api/",
  "app/mock-backend/",
]

function toPosix(p: string): string {
  return p.replaceAll("\\", "/")
}

function collectAppTsx(dir = "app"): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    const rel = toPosix(relative(process.cwd(), full))
    if (IGNORED_PREFIXES.some((prefix) => rel.startsWith(prefix))) return []
    if (statSync(full).isDirectory()) return collectAppTsx(full)
    return rel.endsWith(".tsx") ? [rel] : []
  })
}

function resolveScreenSource(filePath: string): string {
  const source = readFileSync(filePath, "utf8")
  const chunks = [source]
  for (const match of source.matchAll(/from\s+["']@\/(app\/[^"']+)["']/g)) {
    const base = match[1]
    for (const candidate of [`${base}.tsx`, `${base}.ts`, `${base}/index.tsx`]) {
      if (existsSync(candidate)) {
        chunks.push(readFileSync(candidate, "utf8"))
        break
      }
    }
  }
  return chunks.join("\n")
}

describe("Ashy screen architecture guardrails", () => {
  const screenFiles = collectAppTsx()
  const tableFiles = screenFiles.filter((file) =>
    /<(ListTable|DataTable)\b/.test(readFileSync(file, "utf8"))
  )

  it("no table combines rowHref (detail page) with RowMenu", () => {
    const mixed = tableFiles.filter((file) => {
      const source = readFileSync(file, "utf8")
      return /<RowMenu\b/.test(source) && /\browHref=/.test(source)
    })
    expect(
      mixed,
      "Detail-page lists use rowHref without RowMenu; small inline-action lists use RowMenu without rowHref."
    ).toEqual([])
  })

  it("every table with RowMenu wires bulkActions, rowMenuOpeners, and cellKind: 'menu'", () => {
    const menuTables = tableFiles.filter((file) =>
      /<RowMenu\b/.test(readFileSync(file, "utf8"))
    )
    const violations = menuTables.flatMap((file) => {
      const source = readFileSync(file, "utf8")
      const issues: string[] = []
      if (!/\bbulkActions=/.test(source)) {
        issues.push(`${file}: missing bulkActions alongside RowMenu`)
      }
      if (!/rowEvents=\{[\s\S]{0,120}rowMenuOpeners\(/.test(source)) {
        issues.push(`${file}: missing rowEvents={rowMenuOpeners(...)}`)
      }
      if (!/cellKind:\s*["']menu["']/.test(source)) {
        issues.push(`${file}: RowMenu column missing meta.cellKind: "menu"`)
      }
      return issues
    })
    expect(violations).toEqual([])
  })

  it("every screen DataTable persists view state via urlState", () => {
    const missingUrlState = screenFiles
      .filter((file) => /<DataTable\b/.test(readFileSync(file, "utf8")))
      .filter((file) => !/\burlState\b/.test(readFileSync(file, "utf8")))
    expect(
      missingUrlState,
      "Pass urlState on screen DataTables so search, filters, sort, and page survive reload."
    ).toEqual([])
  })

  it("every filtered table handles the NoMatches state", () => {
    const missingNoMatches = tableFiles
      .filter((file) => /\bfilters=/.test(readFileSync(file, "utf8")))
      .filter((file) => !/<NoMatches\b/.test(readFileSync(file, "utf8")))
    expect(
      missingNoMatches,
      "Filtered tables must render <NoMatches /> when filters yield 0 rows (distinct from EmptyState)."
    ).toEqual([])
  })

  it("every dynamic [param] route renders <SetCrumb> for readable breadcrumbs", () => {
    const dynamicPages = screenFiles.filter(
      (file) =>
        /\/\[[^.\]]+\]\/(?:[^/]+\/)*page\.tsx$/.test(file) &&
        !file.includes("[...")
    )
    const missingCrumb = dynamicPages.filter(
      (pageFile) => !/<SetCrumb\b/.test(resolveScreenSource(pageFile))
    )
    expect(
      missingCrumb,
      "Render <SetCrumb label={...} /> on dynamic [param] screens so breadcrumbs show names instead of raw IDs."
    ).toEqual([])
  })
})
