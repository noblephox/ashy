import { cookies } from "next/headers"

import {
  DEFAULT_PAGE_SIZE,
  PAGE_SIZE_PREFS_COOKIE,
  readPageSizeFromCookie,
} from "@/lib/page-size-prefs"

/**
 * How many rows a list's loading.tsx draws: the rows per page the operator
 * picked for that table (the page-size cookie its page reads too), else the
 * page's default, capped at `maxRows` (default `DEFAULT_PAGE_SIZE` = 20) so
 * route skeletons stay fast and bounded even when a table is set to 100-200.
 */
export async function skeletonRows(
  tableKey: string,
  fallback: number = DEFAULT_PAGE_SIZE,
  maxRows: number = DEFAULT_PAGE_SIZE
): Promise<number> {
  const raw = (await cookies()).get(PAGE_SIZE_PREFS_COOKIE)?.value
  return Math.min(readPageSizeFromCookie(raw, tableKey) ?? fallback, maxRows)
}
