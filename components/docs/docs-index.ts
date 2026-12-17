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
  for (const dir of ["components/kit", "components/widgets", "hooks", "lib"]) {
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

function extractMappedSections(
  code: string,
  arrayName: string
): { id: string; title: string; source: string }[] {
  const decl = new RegExp(`\\bconst\\s+${arrayName}\\b`).exec(code)
  if (!decl) return []
  // Advance past any TypeScript type annotation (`const GROUPS: { ... }[] = [`) to `= [`.
  let i = decl.index + decl[0].length
  let depth = 0
  let arrayStart = -1
  while (i < code.length) {
    const ch = code[i]
    if (ch === "{" || ch === "[" || ch === "(") depth++
    else if (ch === "}" || ch === "]" || ch === ")") depth = Math.max(0, depth - 1)
    else if (ch === "=" && depth === 0 && code[i + 1] !== ">") {
      let j = i + 1
      while (j < code.length && /\s/.test(code[j])) j++
      if (code[j] === "[") {
        arrayStart = j + 1
        break
      }
    }
    i++
  }
  if (arrayStart < 0) return []

  const results: { id: string; title: string; source: string }[] = []
  let braceDepth = 0
  let bracketDepth = 1
  let objStart = -1
  let quote: string | null = null
  for (let p = arrayStart; p < code.length && bracketDepth > 0; p++) {
    const ch = code[p]
    if (quote) {
      if (ch === "\\") {
        p++
      } else if (ch === quote) {
        quote = null
      }
      continue
    }
    if (ch === "/" && code[p + 1] === "/") {
      const nl = code.indexOf("\n", p + 2)
      if (nl < 0) break
      p = nl
      continue
    }
    if (ch === "/" && code[p + 1] === "*") {
      const end = code.indexOf("*/", p + 2)
      if (end < 0) break
      p = end + 1
      continue
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch
      continue
    }
    if (ch === "[") {
      bracketDepth++
    } else if (ch === "]") {
      bracketDepth--
    } else if (ch === "{") {
      if (bracketDepth === 1 && braceDepth === 0) objStart = p
      braceDepth++
    } else if (ch === "}") {
      braceDepth--
      if (bracketDepth === 1 && braceDepth === 0 && objStart >= 0) {
        const source = code.slice(objStart, p + 1)
        const id = /\bid:\s*"([^"]+)"/.exec(source)?.[1]
        const title = /\btitle:\s*"([^"]+)"/.exec(source)?.[1]
        if (id && title) results.push({ id, title, source })
        objStart = -1
      }
    }
  }
  return results
}

function pageTitleKeywords(code: string, itemLabel: string, extra?: readonly string[]): string[] {
  const out = new Set<string>()
  const metaTitle =
    /export const metadata\b[^=]*=\s*\{[^}]*\btitle:\s*"([^"]+)"/.exec(
      code
    )?.[1]
  const docPageMatch =
    /<DocPage\b[\s\S]{0,400}?\btitle=(?:"([^"]+)"|\{"([^"]+)"\})/.exec(code)
  const docTitle = docPageMatch?.[1] ?? docPageMatch?.[2]
  for (const alias of [metaTitle, docTitle, ...(extra ?? [])]) {
    if (alias && alias !== itemLabel) out.add(alias)
  }
  return [...out]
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
      const pageAliases = pageTitleKeywords(code, item.label, item.keywords)
      const parts = code.split("<DocSection")
      for (let i = 1; i < parts.length; i++) {
        const block = parts[i]
        const head = block.slice(0, 600)
        const id = /\bid="([^"]+)"/.exec(head)?.[1]
        const title = /\btitle=(?:"([^"]+)"|\{"([^"]+)"\})/.exec(head)
        const label = title?.[1] ?? title?.[2]
        if (id && label) {
          const body = block.split("</DocSection>")[0]
          const mentioned = new Set<string>(pageAliases)
          for (const word of body.matchAll(/\b[A-Za-z]\w{3,}\b/g))
            if (names.has(word[0])) mentioned.add(word[0])
          entries.push({
            href: `${item.href}#${id}`,
            label,
            group: item.label,
            keywords: [...mentioned],
          })
          continue
        }
        const dynId = /\bid=\{([A-Za-z_]\w*)\.id\}/.exec(head)?.[1]
        const dynTitle = /\btitle=\{([A-Za-z_]\w*)\.title\}/.exec(head)?.[1]
        if (dynId && dynId === dynTitle) {
          const prevTail = parts[i - 1].slice(-160)
          const mapMatch = new RegExp(
            `([A-Z]\\w*)\\.map\\(\\(\\s*${dynId}\\s*\\)`
          ).exec(prevTail)
          if (!mapMatch) continue
          for (const section of extractMappedSections(code, mapMatch[1])) {
            const mentioned = new Set<string>(pageAliases)
            for (const word of section.source.matchAll(/\b[A-Za-z]\w{3,}\b/g))
              if (names.has(word[0])) mentioned.add(word[0])
            entries.push({
              href: `${item.href}#${section.id}`,
              label: section.title,
              group: item.label,
              keywords: [...mentioned],
            })
          }
        }
      }
    }
  }
  return entries
}
