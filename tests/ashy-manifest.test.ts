import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import { describe, expect, it } from "vitest"

import {
  buildManifest,
  compareSemver,
  CUSTOMIZABLE_FILES,
  diffAgainstManifest,
  parseSemver,
  verifyManifest,
} from "@/scripts/ashy.mjs"

const ROOT = process.cwd()

describe("Ashy manifest & versioning CLI", () => {
  it("verifies the committed ashy.manifest.json matches package.json and kit files", () => {
    const result = verifyManifest(ROOT)
    expect(result.versionMatch).toBe(true)
    expect(result.diff).toEqual({
      modified: [],
      missing: [],
      added: [],
      clean: true,
    })
    expect(result.ok).toBe(true)
  })

  it("excludes project-customizable files from strict manifest hashing", () => {
    const manifest = buildManifest(ROOT)
    for (const rel of CUSTOMIZABLE_FILES) {
      expect(manifest.customizable).toContain(rel)
      expect(Object.hasOwn(manifest.files, rel)).toBe(false)
    }
    // Includes kit code, widgets (with MIT notice), and agentic instruction files
    expect(Object.hasOwn(manifest.files, "components/kit/list-table.tsx")).toBe(
      true
    )
    expect(Object.hasOwn(manifest.files, "components/widgets/kpi-card.tsx")).toBe(
      true
    )
    expect(Object.hasOwn(manifest.files, "components/widgets/NOTICE.md")).toBe(
      true
    )
    expect(Object.hasOwn(manifest.files, ".agents/skills/ashy/SKILL.md")).toBe(
      true
    )
    expect(
      Object.hasOwn(manifest.files, ".agents/skills/ashy-fix/SKILL.md")
    ).toBe(false)
    expect(Object.hasOwn(manifest.files, "lib/tokens.ts")).toBe(false)
    expect(Object.hasOwn(manifest.files, "IMPROVE.md")).toBe(true)
    expect(Object.hasOwn(manifest.files, "scripts/ashy.mjs")).toBe(true)
  })

  it("detects modified, missing, and added kit files in a temp workspace", () => {
    const tmp = mkdtempSync(path.join(os.tmpdir(), "ashy-manifest-test-"))
    try {
      mkdirSync(path.join(tmp, "components/kit"), { recursive: true })
      mkdirSync(path.join(tmp, "lib"), { recursive: true })
      writeFileSync(
        path.join(tmp, "package.json"),
        JSON.stringify({ name: "ashy", version: "1.2.3" })
      )
      writeFileSync(path.join(tmp, "components/kit/a.tsx"), "export const a = 1\n")
      writeFileSync(path.join(tmp, "components/kit/b.tsx"), "export const b = 2\n")
      writeFileSync(path.join(tmp, "lib/ashy-meta.ts"), "export const x = 1\n")

      const manifest = buildManifest(tmp)
      expect(manifest.version).toBe("1.2.3")
      expect(Object.keys(manifest.files)).toEqual([
        "components/kit/a.tsx",
        "components/kit/b.tsx",
      ])

      // Mutating a customizable file produces zero drift
      writeFileSync(path.join(tmp, "lib/ashy-meta.ts"), "export const x = 999\n")
      expect(diffAgainstManifest(tmp, manifest).clean).toBe(true)

      // Mutating, removing, and adding kit files are all caught
      writeFileSync(path.join(tmp, "components/kit/a.tsx"), "export const a = 2\n")
      rmSync(path.join(tmp, "components/kit/b.tsx"))
      writeFileSync(path.join(tmp, "components/kit/c.tsx"), "export const c = 3\n")

      const diff = diffAgainstManifest(tmp, manifest)
      expect(diff.clean).toBe(false)
      expect(diff.modified).toEqual(["components/kit/a.tsx"])
      expect(diff.missing).toEqual(["components/kit/b.tsx"])
      expect(diff.added).toEqual(["components/kit/c.tsx"])

      // A panel has files of its own beside the kit's, and its own version
      writeFileSync(path.join(tmp, ".ashy-version.json"), "{}")
      expect(diffAgainstManifest(tmp, manifest).added).toEqual([])
      expect(diffAgainstManifest(tmp, manifest).modified).toHaveLength(1)
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  it("parses and compares SemVer versions accurately", () => {
    expect(parseSemver("1.2.3")).toEqual([1, 2, 3])
    expect(parseSemver("v2.0.10")).toEqual([2, 0, 10])
    expect(parseSemver("not-a-version")).toBeNull()

    expect(compareSemver("1.0.0", "v1.0.1")).toBe(-1)
    expect(compareSemver("1.2.0", "1.1.9")).toBe(1)
    expect(compareSemver("v1.0.0", "1.0.0")).toBe(0)
    expect(compareSemver("1.0.0", "invalid")).toBeNull()
  })
})
