import "server-only"

import { readFile } from "node:fs/promises"
import path from "node:path"

import { DEFAULT_THEME, type ThemeId } from "@/lib/themes"

export type Token = { name: string; light: string; dark: string }

/**
 * Parses top-level CSS rule blocks and extracts custom properties (`--name: value;`)
 * for any selector list containing `targetSelector`.
 */
function parseSelectorTokens(
  css: string,
  targetSelector: string
): Map<string, string> {
  const whereSelector = `:where(${targetSelector})`
  const whereValues = new Map<string, string>()
  const values = new Map<string, string>()
  // Strip block comments before scanning selectors.
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "")
  const blockRe = /([^{}@]+)\{([^{}]+)\}/g
  for (const match of clean.matchAll(blockRe)) {
    const selectors = match[1]
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
    const isDirect = selectors.includes(targetSelector)
    const isWhere = selectors.includes(whereSelector)
    if (!isDirect && !isWhere) continue
    for (const decl of match[2].matchAll(/--([\w-]+):\s*([^;]+);/g)) {
      if (isWhere) whereValues.set(decl[1], decl[2].trim())
      if (isDirect) values.set(decl[1], decl[2].trim())
    }
  }
  return new Map([...whereValues, ...values])
}

async function readThemeCssFiles() {
  const read = (file: string) =>
    readFile(path.join(/*turbopackIgnore: true*/ process.cwd(), file), "utf8")
  const [themesCss, kitCss] = await Promise.all([
    read("app/themes.css"),
    read("app/kit.css"),
  ])
  return { themesCss, kitCss }
}

/**
 * Reads resolved light + dark CSS tokens for a given theme preset (merging
 * `:root` / `.dark` base tokens with `[data-theme="<id>"]` overrides and
 * `app/kit.css` semantic status tones).
 */
export async function readTokens(
  theme: ThemeId = DEFAULT_THEME
): Promise<Map<string, Token>> {
  const { themesCss, kitCss } = await readThemeCssFiles()
  const light = new Map<string, string>([
    ...parseSelectorTokens(themesCss, ":root"),
    ...parseSelectorTokens(kitCss, ":root"),
    ...parseSelectorTokens(themesCss, `[data-theme="${theme}"]`),
  ])
  const dark = new Map<string, string>([
    ...parseSelectorTokens(themesCss, ".dark"),
    ...parseSelectorTokens(kitCss, ".dark"),
    ...parseSelectorTokens(themesCss, `.dark[data-theme="${theme}"]`),
  ])

  const tokens = new Map<string, Token>()
  const names = new Set([...light.keys(), ...dark.keys()])
  for (const name of names) {
    const l = light.get(name) ?? dark.get(name) ?? ""
    const d = dark.get(name) ?? l
    tokens.set(name, { name, light: l, dark: d })
  }
  return tokens
}
