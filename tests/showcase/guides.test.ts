import { execFileSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { expect, it } from "vitest"

/**
 * The guides name parts, props and files. What they name has to exist: a
 * renamed component or a prop that went must take its sentence with it.
 * (What a sentence says about it is still for a reader to check.)
 */
const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard"], {
  encoding: "utf8",
})
  .trim()
  .split("\n")
  .filter((file) => existsSync(file))
const read = (file: string) => readFileSync(file, "utf8")

// VISION.md also names what must not come back.
const guides = files.filter((file) =>
  /^(README|IMPROVE|AGENTS|docs\/.+|\.agents\/skills\/ashy.*\/SKILL)\.md$/.test(
    file
  )
)
const pages = files.filter((file) =>
  /^app\/\(docs\)\/.+\/page\.tsx$/.test(file)
)
const code = files.filter(
  (file) =>
    /^(app|components|hooks|lib|scripts)\/.+\.(tsx?|mjs|css)$/.test(file) &&
    !file.startsWith("app/(docs)/")
)
const sources = new Map(code.map((file) => [file, read(file)]))
const words = new Set(
  [...sources.values()].flatMap((text) => text.match(/[A-Za-z_]\w*/g) ?? [])
)
const properties = new Set(
  [...sources.values()].flatMap((text) => text.match(/--[a-z][\w-]*/g) ?? [])
)
const owners = new Map<string, string>()
for (const text of sources.values()) {
  const names = [
    ...text.matchAll(/export (?:async )?(?:function|const) (\w+)/g),
    ...[...text.matchAll(/export \{([^}]*)\}/g)].flatMap((list) => [
      ...list[1].matchAll(/(\w+)\s*(?:,|$)/g),
    ]),
  ]
  for (const [, name] of names)
    owners.set(name, (owners.get(name) ?? "") + text)
}

/** Written in code marks: `...` in a guide, <code>...</code> on a page. */
function marked(file: string) {
  const text = read(file)
  if (file.endsWith(".md"))
    return [...text.matchAll(/`([^`\n]+)`/g)].map((match) => match[1])
  return [...text.matchAll(/<code>([^<]*)<\/code>/g)].map((match) =>
    match[1]
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
  )
}

const VALUE = String.raw`(?:"[^"]*"|\{(?:[^{}]|\{[^{}]*\})*\})`
const TAG = new RegExp(
  String.raw`<([A-Z]\w+)((?:\s+[\w-]+(?:=${VALUE})?)*)`,
  "g"
)
/** Passed on to the element by every part. */
const COMMON =
  /^(aria-|data-|on[A-Z])|^(className|id|key|ref|children|type|title|value|disabled|style|render|nativeButton)$/
/** Other packages', or a stand-in for the reader's own. */
const ELSEWHERE = new Set(["Link", "FlexRender", "ServerIcon"])

/** Of a command, not a custom property. */
const FLAGS = new Set(["--diff", "--dry-run", "--overwrite", "--copy"])

it("names no part, prop, token or file that is gone", () => {
  const gone: string[] = []
  for (const guide of [...guides, ...pages])
    for (const mark of marked(guide)) {
      const say = (what: string) =>
        gone.push(`${guide}: ${what} in \`${mark}\``)
      for (const [name] of mark.matchAll(/\b[A-Z][a-z]\w*[A-Z]\w*\b/g))
        if (!words.has(name) && !ELSEWHERE.has(name)) say(name)
      for (const [name] of mark.matchAll(
        /(?<![\w-])--[a-z][\w-]*[a-z\d](?![\w*{-])/g
      ))
        if (
          mark.startsWith("--") &&
          !mark.includes(" ") &&
          !properties.has(name) &&
          !FLAGS.has(name)
        )
          say(name)
      if (
        /^(components|hooks|lib|scripts|tests|e2e)\/[\w./-]+\.(tsx?|mjs|css)$/.test(
          mark
        ) &&
        !existsSync(mark)
      )
        say(mark)
      for (const [, name, props] of mark.matchAll(TAG)) {
        const owner = owners.get(name)
        if (!owner) {
          if (!ELSEWHERE.has(name) && !/^[A-Z_]+$/.test(name)) say(name)
          continue
        }
        for (const [, prop] of props.matchAll(
          new RegExp(`([\\w-]+)(?:=${VALUE})?`, "g")
        ))
          if (!COMMON.test(prop) && !new RegExp(`\\b${prop}\\b`).test(owner))
            say(`${name} ${prop}`)
      }
    }
  expect(gone).toEqual([])
})

it("the guide's layout names a record in its breadcrumb", () => {
  // SetCrumb, which every [param] page renders, reaches only this breadcrumb.
  const layout = readFileSync("docs/AUTH.md", "utf8")
    .split("```tsx")
    .find((block) => block.includes("function PanelLayout"))
  expect(layout).toMatch(/breadcrumb=\{\s*<AshyBreadcrumb\b/)
})
