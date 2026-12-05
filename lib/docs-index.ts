import "server-only"

import { readdir, readFile } from "node:fs/promises"
import path from "node:path"

import { DOCS_NAV } from "@/components/docs/nav"
import type { PaletteEntry } from "@/lib/commands"

/*
 * The docs' ⌘K index, read from this repo's sources: every <DocSection id title>
 * of every page in DOCS_NAV, with the names of the kit's exports (components,
 * hooks, helpers) the section mentions as its keywords.
 */
let cached: Promise<PaletteEntry[]> | null = null

export function docsIndex(): Promise<PaletteEntry[]> {
  if (!cached) {
    cached = buildDocsIndex().catch((error) => {
      // Never poison the cache permanently on a transient filesystem error.
      cached = null
      throw error
    })
  }
  return cached
}

const root = () => /*turbopackIgnore: true*/ process.cwd()

async function kitNames(): Promise<Set<string>> {
  const names = new Set<string>()
  for (const dir of ["components/kit", "hooks", "lib"]) {
    const files = await readdir(
      path.join(/*turbopackIgnore: true*/ root(), dir)
    )
    for (const file of files) {
      if (!/\.tsx?$/.test(file) || file.startsWith("demo-")) continue
      const code = await readFile(
        path.join(/*turbopackIgnore: true*/ root(), dir, file),
        "utf8"
      )
      for (const match of code.matchAll(
        /export (?:async )?(?:function|const|class) ([A-Za-z]\w{3,})/g
      ))
        names.add(match[1])
    }
  }
  return names
}

async function buildDocsIndex(): Promise<PaletteEntry[]> {
  const names = await kitNames()
  const entries: PaletteEntry[] = []
  for (const group of DOCS_NAV) {
    for (const item of group.items) {
      const file = path.join(
        /*turbopackIgnore: true*/ root(),
        "app/(docs)",
        item.href === "/" ? "" : item.href,
        "page.tsx"
      )
      let code: string
      try {
        code = await readFile(file, "utf8")
      } catch {
        continue
      }
      const blocks = code.split("<DocSection").slice(1)
      for (const block of blocks) {
        const head = block.slice(0, 600)
        const id = /\bid="([^"]+)"/.exec(head)?.[1]
        const title = /\btitle=(?:"([^"]+)"|\{"([^"]+)"\})/.exec(head)
        const label = title?.[1] ?? title?.[2]
        if (!id || !label) continue
        const body = block.split("</DocSection>")[0]
        const mentioned = new Set<string>()
        for (const word of body.matchAll(/\b[A-Za-z]\w{3,}\b/g))
          if (names.has(word[0])) mentioned.add(word[0])
        entries.push({
          href: `${item.href}#${id}`,
          label,
          group: item.label,
          keywords: [...mentioned],
        })
      }
    }
  }
  return entries
}
