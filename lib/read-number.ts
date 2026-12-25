/**
 * Reads a number someone typed or pasted, the counterpart of `lib/format.ts`:
 * what a table prints ("2 870", "−1,395", "2,500 ms") goes back into a field as
 * the same number, and what is not surely one number is `null`, never a guess.
 *
 * - Spaces of any kind and apostrophes only group digits.
 * - A comma or a dot groups only where groups can be: "1,395" and "1.500.000".
 *   Anywhere else it is the decimal sign: "0,5" is a half, "1.500,75" has both.
 *   A single dot is the decimal sign wherever the locale writes one so.
 */

const SPACES = /[\s\p{Zs}]+/gu
const MARKS = /\p{Cf}/gu

type Signs = { decimal: string; group: string; sizes: string; affixes: string[] }

function signsOf(locale: string, format?: Intl.NumberFormatOptions): Signs {
  const plain = new Intl.NumberFormat(locale).formatToParts(1234567890.5)
  const find = (type: string) => plain.find((p) => p.type === type)?.value
  const whole = plain.filter((p) => p.type === "integer")
  const inner = whole.at(-2)?.value.length ?? 3
  return {
    decimal: find("decimal") ?? ".",
    group: find("group") ?? "",
    // Groups of three, or as the locale prints them (en-IN: 12,34,567).
    sizes: `[1-9]\\d{0,2}(?:G\\d{3})+${inner === 3 ? "" : `|[1-9]\\d{0,${inner - 1}}(?:G\\d{${inner}})*G\\d{3}`}`,
    affixes: new Intl.NumberFormat(locale, format)
      .formatToParts(1)
      .filter((p) => ["currency", "percentSign", "unit"].includes(p.type))
      .map((p) => p.value),
  }
}

/** What the locale prints between groups of digits. */
export const groupSign = (locale: string) => signsOf(locale).group

/** Without what stands around the figure: the field's unit, its currency. */
function bare(text: string, affixes: readonly string[]): string {
  let rest = text
  for (const affix of affixes) {
    const word = affix.toLowerCase()
    if (!word) continue
    if (rest.toLowerCase().endsWith(word)) rest = rest.slice(0, -affix.length)
    else if (rest.toLowerCase().startsWith(word)) rest = rest.slice(affix.length)
    rest = rest.trim()
  }
  return rest
}

/**
 * The number in `text` as plain digits with the locale's decimal sign
 * ("-1234.5"), or `null`.
 *
 * `ownGroups`: the locale's group signs in it were printed by the field, and
 * only digits were edited since ("25,000" less a zero is "25,00"): they group
 * wherever they stand now.
 */
export function readNumber(
  text: string,
  {
    locale,
    format,
    unit,
    ownGroups = false,
  }: {
    locale: string
    format?: Intl.NumberFormatOptions
    /** The unit the field shows; it may stand behind the figure. */
    unit?: string
    ownGroups?: boolean
  }
): string | null {
  const signs = signsOf(locale, format)
  let rest = text.replace(MARKS, "").replace(SPACES, " ").trim()
  rest = bare(rest, [unit ?? "", ...signs.affixes])
  const sign = /^[-−－‒–—﹣+＋﹢]/u.exec(rest)?.[0]
  if (sign) rest = bare(rest.slice(1).trim(), signs.affixes)
  rest = rest
    .replace(/[٠-٩۰-۹０-９]/g, (digit) => String(digit.charCodeAt(0) % 16))
    .replace(/[．٫]/g, signs.decimal)
    .replace(/[，٬]/g, signs.group || ",")
    .replace(/’/g, "'")
  const group = signs.group.replace(/[\s\p{Zs}]/u, " ").replace("’", "'")
  if (ownGroups && group) rest = rest.split(group).join("")
  // Still being typed, or the end of a sentence: "1," and "2500."
  rest = rest.replace(/(\d)[.,]$/, "$1")
  if (!/^[\d., ']*\d$/.test(rest)) return null

  const dots = rest.split(".").length - 1
  const commas = rest.split(",").length - 1
  const groups = (figure: string, by: string) =>
    new RegExp(`^(?:${signs.sizes.replaceAll("G", `[${by}]`)})$`).test(figure)
  let decimal = ""
  if (dots && commas) {
    decimal = rest.lastIndexOf(".") > rest.lastIndexOf(",") ? "." : ","
  } else if (dots + commas === 1) {
    const only = dots ? "." : ","
    if (only !== group || !groups(rest, only)) decimal = only
  }

  const [whole, fraction = "", ...more] = decimal ? rest.split(decimal) : [rest]
  if (more.length || !/^\d*$/.test(fraction)) return null
  const by = /[., ']/.exec(whole)?.[0]
  if (by && !groups(whole, by)) return null
  const digits = whole.replace(/[., ']/g, "") || "0"
  return `${sign && !/[+＋﹢]/.test(sign) ? "-" : ""}${digits}${fraction ? signs.decimal + fraction : ""}`
}
