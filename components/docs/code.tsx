import "server-only"

import { readFile, stat } from "node:fs/promises"
import path from "node:path"
import {
  createCssVariablesTheme,
  createHighlighterCore,
  type HighlighterCore,
} from "shiki/core"
import { createJavaScriptRegexEngine } from "shiki/engine/javascript"
import bash from "shiki/langs/bash.mjs"
import css from "shiki/langs/css.mjs"
import json from "shiki/langs/json.mjs"
import python from "shiki/langs/python.mjs"
import tsx from "shiki/langs/tsx.mjs"
import typescript from "shiki/langs/typescript.mjs"

import { CodeScroll } from "@/components/docs/code-scroll"
import { CopyButton } from "@/components/kit/copy-button"
import { cn } from "@/lib/utils"

const cssVarsTheme = createCssVariablesTheme({
  name: "panel-css-vars",
  variablePrefix: "--shiki-",
  variableDefaults: {},
  fontStyle: true,
})

const LANG_ALIASES: Record<string, string> = {
  tsx: "tsx",
  jsx: "tsx",
  ts: "typescript",
  typescript: "typescript",
  js: "typescript",
  mjs: "typescript",
  bash: "bash",
  sh: "bash",
  shell: "bash",
  css: "css",
  json: "json",
  py: "python",
  python: "python",
}

const MAX_CACHE_ENTRIES = 256
const PROD = process.env.NODE_ENV === "production"

let highlighterPromise: Promise<HighlighterCore> | null = null
function getHighlighter(): Promise<HighlighterCore> {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighterCore({
      themes: [cssVarsTheme],
      langs: [tsx, typescript, bash, css, json, python],
      engine: createJavaScriptRegexEngine(),
    }).catch((error) => {
      highlighterPromise = null
      throw error
    })
  }
  return highlighterPromise
}

function lruGetOrSet<T>(
  store: Map<string, Promise<T>>,
  key: string,
  make: () => Promise<T>
): Promise<T> {
  const existing = store.get(key)
  if (existing) {
    // Refresh recency for LRU eviction.
    store.delete(key)
    store.set(key, existing)
    return existing
  }
  const created = make()
  store.set(key, created)
  if (store.size > MAX_CACHE_ENTRIES) {
    const oldest = store.keys().next().value
    if (oldest !== undefined) store.delete(oldest)
  }
  created.catch(() => store.delete(key))
  return created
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
  const resolvedLang = LANG_ALIASES[lang.toLowerCase()] ?? "text"
  const trimmed = code.trimEnd()
  const html = await lruGetOrSet(
    highlighted,
    `${resolvedLang}\0${trimmed}`,
    async () => {
      const highlighter = await getHighlighter()
      return highlighter.codeToHtml(trimmed, {
        lang: resolvedLang,
        theme: "panel-css-vars",
      })
    }
  )
  return (
    <div
      className={cn(
        "grid min-w-0 grid-cols-[minmax(0,1fr)] rounded-lg border bg-card has-[.code-block:focus-visible]:ring-2 has-[.code-block:focus-visible]:ring-ring",
        className
      )}
    >
      <div className="relative z-1 flex h-9 items-center justify-between gap-2 rounded-t-[calc(var(--radius-lg)-1px)] border-b bg-subtle pr-1.5 pl-(--surface-pad)">
        <span
          className="truncate font-mono text-xs text-muted-foreground"
          translate="no"
        >
          {caption ?? lang}
        </span>
        <CopyButton value={code} label="code" size="icon-xs" />
      </div>
      <CodeScroll
        label={`${caption ?? lang} code`}
        html={html}
        className="rounded-b-[calc(var(--radius-lg)-1px)]"
      />
    </div>
  )
}

async function readSourceFile(file: string): Promise<string> {
  const fullPath = path.join(/*turbopackIgnore: true*/ process.cwd(), file)
  if (PROD) {
    return lruGetOrSet(sources, file, () => readFile(fullPath, "utf8"))
  }
  try {
    const info = await stat(fullPath)
    return await lruGetOrSet(sources, `${file}\0${info.mtimeMs}`, () =>
      readFile(fullPath, "utf8")
    )
  } catch {
    return readFile(fullPath, "utf8")
  }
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
  const code = await readSourceFile(file)
  return (
    <Code
      code={code}
      lang={lang ?? path.extname(file).slice(1)}
      caption={caption ?? file}
      className={className}
    />
  )
}
