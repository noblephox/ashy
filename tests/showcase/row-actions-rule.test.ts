import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

/**
 * A row menu and selection come together (.agents/skills/ashy/SKILL.md §4):
 * a table whose rows have a `RowMenu` is also selectable, with bulk actions.
 * Checked on every screen and example that draws a table.
 */
const ROOTS = ["app", "components/examples"]

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return files(path)
    return path.endsWith(".tsx") ? [path] : []
  })
}

/**
 * A list that opens a detail page (`rowHref`) has no row menu. It is
 * selectable exactly when the detail page has action buttons, and the bulk
 * actions are those same actions. Every such list is named here with its
 * detail screen, so a new one has to take a side.
 */
const SCREENS = "app/demo/(ashy)/_components"
const DETAIL_LISTS: Record<
  string,
  { detail: string; actions: boolean; why?: string }
> = {
  "items-screen.tsx": { detail: "item-detail-screen.tsx", actions: true },
  "executions-screen.tsx": {
    detail: "execution-detail-screen.tsx",
    actions: true,
  },
  "report-group-screen.tsx": {
    detail: "report-stream-screen.tsx",
    actions: true,
  },
}

const read = (name: string) => readFileSync(join(SCREENS, name), "utf8")

/** The words on each bulk button: `<BulkButton ...>Pause</BulkButton>`. */
function bulkLabels(source: string): string[] {
  return Array.from(
    source.matchAll(
      /<BulkButton\b[\s\S]*?>\s*([A-Z][^<>{}]*?)\s*<\/BulkButton>/g
    ),
    (match) => match[1].trim()
  )
}

describe("row menu and selection", () => {
  it("every table with a RowMenu also passes bulkActions", () => {
    const tables = ROOTS.flatMap(files).filter((path) =>
      /<(ListTable|DataTable)\b/.test(readFileSync(path, "utf8"))
    )
    expect(tables.length).toBeGreaterThan(5)
    const menuOnly = tables.filter((path) => {
      const source = readFileSync(path, "utf8")
      return /<RowMenu\b/.test(source) && !/\bbulkActions=/.test(source)
    })
    expect(menuOnly).toEqual([])
  })

  it("every list that opens a detail page is named with its detail screen", () => {
    const lists = readdirSync(SCREENS).filter(
      (name) => name.endsWith(".tsx") && /\browHref=/.test(read(name))
    )
    expect(lists.sort()).toEqual(Object.keys(DETAIL_LISTS).sort())
  })

  for (const [list, { detail, actions }] of Object.entries(DETAIL_LISTS)) {
    if (actions) {
      it(`${list}: selectable, and ${detail} has the same actions as buttons`, () => {
        const source = read(list)
        expect(source).toMatch(/\bselection=/)
        expect(source).not.toMatch(/<RowMenu\b/)
        const labels = bulkLabels(source)
        expect(labels.length).toBeGreaterThan(0)
        const page = read(detail)
        expect(page).toMatch(/^\s*actions=/m)
        const missing = labels.filter((label) => !page.includes(label))
        expect(missing, `bulk actions missing from ${detail}`).toEqual([])
      })
    } else {
      it(`${list}: not selectable, ${detail} has nothing to do to it`, () => {
        const source = read(list)
        expect(source).not.toMatch(/\bselection=/)
        expect(source).not.toMatch(/<RowMenu\b/)
      })
    }
  }

  it("no screen builds its own right-click menu in a cell", () => {
    // A row's actions are a RowMenu (right-click opens it: rowMenuOpeners).
    const own = files("app")
      .filter((path) => !path.startsWith("app/(docs)"))
      .filter((path) =>
        /components\/ui\/context-menu/.test(readFileSync(path, "utf8"))
      )
    expect(own).toEqual([])
  })

  it("no screen has a menu of one entry: a click on the row does that one thing", () => {
    const single = files(SCREENS).filter((path) =>
      Array.from(
        readFileSync(path, "utf8").matchAll(
          /<RowMenu\b[\s\S]*?\bitems=\{\[([\s\S]*?)\n\s*\]\}/g
        )
      ).some(([, items]) => (items.match(/\blabel:/g) ?? []).length === 1)
    )
    expect(single).toEqual([])
  })

  it("a table with a RowMenu opens it on right-click", () => {
    const menus = files(SCREENS).filter((path) =>
      /<RowMenu\b/.test(readFileSync(path, "utf8"))
    )
    expect(menus.length).toBeGreaterThan(0)
    const unwired = menus.filter(
      (path) =>
        !/rowEvents=\{[\s\S]{0,80}rowMenuOpeners\(/.test(
          readFileSync(path, "utf8")
        )
    )
    expect(unwired).toEqual([])
  })
})
