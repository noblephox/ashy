import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs"
import { join, relative } from "node:path"

import { describe, expect, it } from "vitest"

const ROOT = join(__dirname, "..")

const AGENT_INSTRUCTION_FILES = ["AGENTS.md", "CLAUDE.md", "GEMINI.md"] as const

const DEAD_NAMES = [
  "panel_cols",
  "panel_page_sizes",
  "app/(panel)",
  "lib/demo-",
  "VirtualTable",
  "@panel/",
  "noblephox/panel",
  "filter-chips",
  "overflow-row",
  "docs/archive/",
  "lib/tokens.ts",
  "12 distinct dynamic",
  "12 runtime palettes",
] as const

const PATH_CHECK_DOCS = [
  ".agents/skills/ashy/SKILL.md",
  "docs/BUILDING_WITH_ASHY.md",
  "docs/DESIGN_GUIDELINES.md",
  "docs/KIT_MAP.md",
] as const

const SECTION_REF_FILES = [
  "eslint.config.mjs",
  "docs/DESIGN_GUIDELINES.md",
  "docs/KIT_MAP.md",
  "docs/BUILDING_WITH_ASHY.md",
  ".agents/skills/ashy/SKILL.md",
  "app/(docs)/foundations/layout/page.tsx",
] as const

const LOCAL_FILE_PATH_RE =
  /(?:app|components|docs|hooks|lib|scripts|tests|e2e|\.agents)\/[A-Za-z0-9._/()[\]-]+\.(?:tsx|ts|css|mjs|md|json)\b/g

function walkTsx(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walkTsx(full))
    else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) out.push(full)
  }
  return out
}

function collectActiveDocs(): string[] {
  const files = [
    "README.md",
    ...AGENT_INSTRUCTION_FILES,
    "IMPROVE.md",
  ].map((rel) => join(ROOT, rel))

  const docsDir = join(ROOT, "docs")
  for (const entry of readdirSync(docsDir, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith(".md")) {
      files.push(join(docsDir, entry.name))
    }
  }

  const skillsDir = join(ROOT, ".agents", "skills")
  for (const entry of readdirSync(skillsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const skillFile = join(skillsDir, entry.name, "SKILL.md")
    if (existsSync(skillFile)) files.push(skillFile)
  }

  files.push(...walkTsx(join(ROOT, "app", "(docs)")))

  return files.sort()
}

function extractBacktickedPaths(markdown: string): string[] {
  const found = new Set<string>()
  for (const spanMatch of markdown.matchAll(/`([^`\n]+)`/g)) {
    const span = spanMatch[1]
    if (/[<>*{}]/.test(span) || span.includes("your-app")) continue
    for (const pathMatch of span.matchAll(LOCAL_FILE_PATH_RE)) {
      found.add(pathMatch[0])
    }
  }
  return [...found].sort()
}

describe("active documentation drift guard (FIX-010)", () => {
  it("keeps AGENTS.md, CLAUDE.md, and GEMINI.md as identical real files", () => {
    const buffers = AGENT_INSTRUCTION_FILES.map((name) => {
      const fullPath = join(ROOT, name)
      const stat = lstatSync(fullPath)
      expect(stat.isSymbolicLink(), `${name} must be a real file, not a symlink`).toBe(false)
      expect(stat.isFile(), `${name} must be a regular file`).toBe(true)
      return { name, buf: readFileSync(fullPath) }
    })

    const [canonical, ...copies] = buffers
    for (const copy of copies) {
      expect(
        copy.buf.equals(canonical.buf),
        `${copy.name} must be byte-for-byte identical to ${canonical.name}`
      ).toBe(true)
    }
  })

  it("contains zero stale or removed names across active docs", () => {
    const violations: string[] = []
    for (const file of collectActiveDocs()) {
      const text = readFileSync(file, "utf8")
      const rel = relative(ROOT, file)
      for (const dead of DEAD_NAMES) {
        if (text.includes(dead)) {
          violations.push(`${rel}: contains dead name "${dead}"`)
        }
      }
    }
    expect(violations).toEqual([])
  })

  it("cites only existing local file paths in SKILL.md, BUILDING_WITH_ASHY.md, DESIGN_GUIDELINES.md, and KIT_MAP.md", () => {
    const missing: string[] = []
    for (const rel of PATH_CHECK_DOCS) {
      const text = readFileSync(join(ROOT, rel), "utf8")
      const paths = extractBacktickedPaths(text)
      expect(paths.length, `${rel} should cite at least one local file path`).toBeGreaterThan(0)
      for (const cited of paths) {
        if (!existsSync(join(ROOT, cited))) {
          missing.push(`${rel}: missing cited file "${cited}"`)
        }
      }
    }
    expect(missing).toEqual([])
  })

  it("verifies every guard test/spec path named in docs/KIT_MAP.md exists on disk (L5-27)", () => {
    const kitMap = readFileSync(join(ROOT, "docs/KIT_MAP.md"), "utf8")
    const guardPaths = new Set<string>()
    for (const match of kitMap.matchAll(
      /\b(?:tests|e2e)\/[A-Za-z0-9._/-]+\.(?:spec\.ts|test\.tsx?|ts)\b/g
    )) {
      guardPaths.add(match[0])
    }
    expect(guardPaths.size).toBeGreaterThan(10)
    const missing = [...guardPaths]
      .sort()
      .filter((rel) => !existsSync(join(ROOT, rel)))
    expect(missing).toEqual([])
  })

  it("validates docs/DESIGN_GUIDELINES.md §N cross-references and foundations/layout cited paths (L5-27)", () => {
    const guidelines = readFileSync(
      join(ROOT, "docs/DESIGN_GUIDELINES.md"),
      "utf8"
    )
    const validSections = new Set<string>(
      Array.from(guidelines.matchAll(/^## (\d+)\./gm), (m) => m[1])
    )
    expect(validSections.size).toBeGreaterThanOrEqual(8)

    const broken: string[] = []
    const sectionRefTargets = [
      ...SECTION_REF_FILES.map((rel) => join(ROOT, rel)),
      ...walkTsx(join(ROOT, "components", "ui")),
      ...walkTsx(join(ROOT, "components", "kit")),
    ]
    for (const full of sectionRefTargets) {
      const rel = relative(ROOT, full)
      const text = readFileSync(full, "utf8")
      for (const match of text.matchAll(
        /docs\/DESIGN_GUIDELINES\.md\s*§(\d+)/g
      )) {
        if (!validSections.has(match[1])) {
          broken.push(`${rel}: cites missing section §${match[1]}`)
        }
      }
    }
    expect(broken).toEqual([])

    const layoutDoc = readFileSync(
      join(ROOT, "app/(docs)/foundations/layout/page.tsx"),
      "utf8"
    )
    const missingLayoutPaths: string[] = []
    for (const match of layoutDoc.matchAll(LOCAL_FILE_PATH_RE)) {
      if (!existsSync(join(ROOT, match[0]))) {
        missingLayoutPaths.push(match[0])
      }
    }
    expect(missingLayoutPaths).toEqual([])
  })

  it("verifies every exported *Example component in components/examples is imported in app/(docs) (P5-16)", () => {
    const docsContent = walkTsx(join(ROOT, "app", "(docs)"))
      .map((file) => readFileSync(file, "utf8"))
      .join("\n")

    const exampleFiles = walkTsx(join(ROOT, "components", "examples")).sort()
    expect(exampleFiles.length).toBeGreaterThan(20)

    const unused: string[] = []
    for (const file of exampleFiles) {
      const rel = relative(ROOT, file)
      const text = readFileSync(file, "utf8")
      for (const match of text.matchAll(
        /^export\s+(?:function|const)\s+([A-Z][A-Za-z0-9]*Example)\b/gm
      )) {
        const name = match[1]
        if (!new RegExp(`\\b${name}\\b`).test(docsContent)) {
          unused.push(`${rel}: ${name}`)
        }
      }
    }
    expect(unused).toEqual([])
  })

  it("keeps /foundations/typography and docs/DESIGN_GUIDELINES.md in sync on typography invariants (typo-1 FIX-17)", () => {
    const typographyDoc = readFileSync(
      join(ROOT, "app/(docs)/foundations/typography/page.tsx"),
      "utf8"
    )
    const guidelines = readFileSync(
      join(ROOT, "docs/DESIGN_GUIDELINES.md"),
      "utf8"
    )

    // 1. Stat value is font-medium (500), never font-semibold (600).
    const statBlock =
      typographyDoc.match(/role:\s*"Stat value"[\s\S]*?sample:/)?.[0] ?? ""
    expect(statBlock).toContain("font-medium")
    expect(statBlock).not.toContain("font-semibold")
    expect(guidelines).toContain(
      "FIGURE` (`text-2xl font-medium tracking-tight tabular-nums`"
    )

    // 2. Structural headings use font-heading in both docs.
    expect(typographyDoc).toContain("font-heading")
    expect(guidelines).toContain("`font-heading`")

    // 3. Dark-mode weight compensation (450 / 540 / 630 / 720) in both docs.
    for (const weight of ["450", "540", "630", "720"]) {
      expect(typographyDoc, `typography doc missing dark weight ${weight}`).toContain(
        weight
      )
      expect(guidelines, `DESIGN_GUIDELINES missing dark weight ${weight}`).toContain(
        weight
      )
    }

    // 4. Custom theme font override vars use --theme-font-* consistently.
    for (const fontVar of [
      "--theme-font-sans",
      "--theme-font-heading",
      "--theme-font-mono",
      "--theme-font-serif",
    ]) {
      expect(typographyDoc).toContain(fontVar)
      expect(guidelines).toContain(fontVar)
    }

    // 5. DateTimeField time box documented as w-15 (not stale w-16).
    expect(guidelines).toContain("`DateTimeField` (`w-15`")
    expect(guidelines).not.toMatch(/`DateTimeField`\s*\(`w-16`/)

    // 6. TableHead uses text-foreground (primary ink) in both docs.
    expect(typographyDoc).toContain("text-foreground (TableHead)")
    expect(guidelines).toContain(
      "Table headers (`TableHead` / `SortHead`) | `text-xs font-medium whitespace-nowrap text-foreground`"
    )
  })
})
