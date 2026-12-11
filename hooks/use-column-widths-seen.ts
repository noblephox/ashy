"use client"

import { useState } from "react"

/**
 * The widest each column has been since the table was mounted. A table's
 * rows change under it (a poll, the next page, a filter): its columns may
 * grow to hold them, but never shrink and grow again.
 *
 * Starts from the first rows' widths, so the first paint is the answer.
 */
export function useColumnWidthsSeen(
  now: Readonly<Record<string, number>>
): Readonly<Record<string, number>> {
  const [seen, setSeen] = useState(now)
  if (now === seen) return seen
  const wider = Object.entries(now).filter(
    ([id, width]) => width > (seen[id] ?? 0)
  )
  if (!wider.length) return seen
  const next = { ...seen, ...Object.fromEntries(wider) }
  setSeen(next)
  return next
}
