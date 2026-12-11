/**
 * Facet filters over a list of rows: which rows are left, and the count to
 * show beside each option of each filter.
 *
 * - Different filters narrow together (AND).
 * - Several picks in one filter over a property a row has one of (its status,
 *   its owner) widen it: OR (`match: "any"`, the default).
 * - Over a property a row has several of (its tags), `match: "all"` keeps the
 *   rows that have every pick.
 * - An option's count is what picking it would give. In an "any" filter that
 *   leaves out the filter's own picks (ticking one option must not zero the
 *   others); in an "all" filter it is within what is already picked.
 *
 * Narrow by anything that is not a list of options (a search, a date range)
 * before calling it.
 *
 *   const { rows, counts } = facet(found, {
 *     status: { picked: statuses, of: (item) => item.status },
 *     tags: { picked: tags, of: (item) => item.tags, match: "all" },
 *   })
 *   counts.status.failed ?? 0
 */
export type FacetMatch = "any" | "all"

export type Facet<T> = {
  /** The picked values; none = the filter is off. */
  picked: readonly string[]
  /** The row's value, or values. */
  of: (row: T) => string | readonly string[]
  match?: FacetMatch
}

/** A filter's picks as the URL keeps them: a comma list. */
export function picksOf(param: string | null | undefined): string[] {
  return param ? param.split(",").filter(Boolean) : []
}

export function facet<T, K extends string>(
  rows: readonly T[],
  facets: Record<K, Facet<T>>
): { rows: T[]; counts: Record<K, Record<string, number>> } {
  const names = Object.keys(facets) as K[]
  const counts = Object.fromEntries(
    names.map((name) => [name, {} as Record<string, number>])
  ) as Record<K, Record<string, number>>
  const left: T[] = []

  for (const row of rows) {
    const values = new Map<K, readonly string[]>()
    const failed: K[] = []
    for (const name of names) {
      const { picked, of, match = "any" } = facets[name]
      const value = of(row)
      const has = typeof value === "string" ? [value] : value
      values.set(name, has)
      const passes =
        picked.length === 0 ||
        (match === "all"
          ? picked.every((pick) => has.includes(pick))
          : picked.some((pick) => has.includes(pick)))
      if (!passes) failed.push(name)
    }
    if (failed.length === 0) left.push(row)
    // A row counts for a filter's options when every other filter keeps it.
    for (const name of names) {
      const others =
        failed.length === 0 || (failed.length === 1 && failed[0] === name)
      if (!others) continue
      if (failed.length && facets[name].match === "all") continue
      const count: Record<string, number> = counts[name]
      for (const value of new Set(values.get(name))) {
        count[value] = (count[value] ?? 0) + 1
      }
    }
  }
  return { rows: left, counts }
}
