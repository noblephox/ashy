import "server-only"

import { readFile } from "node:fs/promises"
import path from "node:path"
import { codeToHtml, createCssVariablesTheme } from "shiki"

import { CodeScroll } from "@/components/docs/code-scroll"
import { CopyButton } from "@/components/kit/copy-button"
import { cn } from "@/lib/utils"

const cssVarsTheme = createCssVariablesTheme({
  name: "panel-css-vars",
  variablePrefix: "--shiki-",
  variableDefaults: {},
  fontStyle: true,
})

const PROD = process.env.NODE_ENV === "production"
const cached = <T,>(
  store: Map<string, Promise<T>>,
  key: string,
  make: () => Promise<T>
) => {
  if (!PROD) return make()
  let hit = store.get(key)
  if (!hit) {
    hit = make()
    store.set(key, hit)
    hit.catch(() => store.delete(key))
  }
  return hit
}
const highlighted = new Map<string, Promise<string>>()
const sources = new Map<string, Promise<string>>()

/**
 * Highlights on the server using CSS-variable tokens so syntax colors adapt
 * live to every active theme and color mode (light/dark) with zero hydration cost.
 */
export async function Code({
  code,
  lang = "tsx",
  caption,
  className,
}: {
  code: string
  lang?: string
  /** The header's text (a file name); defaults to the language. */
  caption?: string
  className?: string
}) {
  const html = await cached(highlighted, `${lang}\0${code}`, () =>
    codeToHtml(code.trimEnd(), {
      lang,
      theme: cssVarsTheme,
    })
  )
  return (
    <div
      className={cn(
        "grid min-w-0 grid-cols-[minmax(0,1fr)] overflow-clip rounded-lg border bg-card has-[.code-block:focus-visible]:ring-3 has-[.code-block:focus-visible]:ring-ring/50",
        className
      )}
    >
      <div className="flex h-9 items-center justify-between gap-2 border-b bg-muted/50 pr-1.5 pl-4">
        <span
          className="truncate font-mono text-xs text-muted-foreground"
          translate="no"
        >
          {caption ?? lang}
        </span>
        <CopyButton value={code} label="code" size="icon-xs" />
      </div>
      <CodeScroll label={`${caption ?? lang} code`} html={html} />
    </div>
  )
}

/** Shows a file from this repository, so the docs stay synced with the code. */
export async function Source({
  file,
  lang,
  caption,
  className,
}: {
  /** Path from the project root, e.g. "components/kit/stat.tsx". */
  file: string
  lang?: string
  /** The header's text; defaults to the file's path. */
  caption?: string
  className?: string
}) {
  const code = await cached(sources, file, () =>
    readFile(
      path.join(/*turbopackIgnore: true*/ process.cwd(), file),
      "utf8"
    )
  )
  return (
    <Code
      code={code}
      lang={lang ?? path.extname(file).slice(1)}
      caption={caption ?? file}
      className={className}
    />
  )
}
