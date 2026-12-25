import { existsSync } from "node:fs"
import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { DOCS_NAV } from "@/components/docs/nav"

const ROOT = process.cwd()

async function walk(dir: string): Promise<string[]> {
  const out: string[] = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      out.push(...(await walk(full)))
    } else if (/\.(ts|tsx|css|md)$/.test(entry.name)) {
      out.push(full)
    }
  }
  return out
}

const BANNED_RE =
  /\b(edgeboard|wireguard|ams-edge|lon-edge|fra-edge|bom-edge|sfo-edge|eu-residential|b5fybI|quadbrand|marshfox|stratum|Raspberry|FleetNode|DEMO_NODES)\b|bin\/new-panel|kit-sync|kit\.manifest/

describe("template neutrality and documentation integrity", () => {
  it("keeps AGENTS.md, CLAUDE.md, and GEMINI.md byte-for-byte identical", async () => {
    const [agents, claude, gemini] = await Promise.all([
      readFile(path.join(ROOT, "AGENTS.md"), "utf8"),
      readFile(path.join(ROOT, "CLAUDE.md"), "utf8"),
      readFile(path.join(ROOT, "GEMINI.md"), "utf8"),
    ])
    expect(claude).toBe(agents)
    expect(gemini).toBe(agents)
  })

  it("contains zero legacy domain or internal brand leaks across source and docs", async () => {
    const dirs = ["app", "components", "hooks", "lib", "docs", "e2e"]
    const files = (
      await Promise.all(dirs.map((d) => walk(path.join(ROOT, d))))
    ).flat()

    const hits: string[] = []
    for (const file of files) {
      const text = await readFile(file, "utf8")
      const match = text.match(BANNED_RE)
      if (match) {
        hits.push(`${path.relative(ROOT, file)}: ${match[0]}`)
      }
    }
    expect(hits).toEqual([])
  })

  it("maps every DOCS_NAV href to an existing page under app/(docs)", () => {
    const missing: string[] = []
    for (const group of DOCS_NAV) {
      for (const item of group.items) {
        const rel =
          item.href === "/"
            ? "app/(docs)/page.tsx"
            : `app/(docs)${item.href}/page.tsx`
        if (!existsSync(path.join(ROOT, rel))) {
          missing.push(`${item.href} -> ${rel}`)
        }
      }
    }
    expect(missing).toEqual([])
  })

  it("resolves every <Example file=...> and <Source file=...> in app/(docs)", async () => {
    const pages = await walk(path.join(ROOT, "app/(docs)"))
    const missing: string[] = []
    const filePropRe = /<(?:Example|Source)\b[^>]*\bfile="([^"]+)"/g

    for (const page of pages) {
      const text = await readFile(page, "utf8")
      for (const match of text.matchAll(filePropRe)) {
        const target = match[1]
        if (!existsSync(path.join(ROOT, target))) {
          missing.push(`${path.relative(ROOT, page)} -> ${target}`)
        }
      }
    }
    expect(missing).toEqual([])
  })

  it("enforces strict separation: kit layers (lib, hooks, components/kit, components/ui) never contain or import demo/docs code", async () => {
    const kitDirs = ["lib", "hooks", "components/kit", "components/ui"]
    const kitFiles = (
      await Promise.all(kitDirs.map((d) => walk(path.join(ROOT, d))))
    ).flat()

    const demoFileInLib = kitFiles
      .map((f) => path.relative(ROOT, f))
      .filter((rel) => rel.startsWith("lib/demo-"))
    expect(demoFileInLib).toEqual([])

    const forbiddenImport =
      /from\s+["']@\/(?:app\/demo|app\/\(docs\)|app\/mock-backend|components\/docs|components\/examples)/
    const violations: string[] = []
    for (const file of kitFiles) {
      const text = await readFile(file, "utf8")
      if (forbiddenImport.test(text)) {
        violations.push(path.relative(ROOT, file))
      }
    }
    expect(violations).toEqual([])
  })
})
