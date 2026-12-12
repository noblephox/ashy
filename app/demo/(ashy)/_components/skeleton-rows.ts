import { cookies } from "next/headers"

import {
  PAGE_SIZE_PREFS_COOKIE,
  readPageSizeFromCookie,
} from "@/lib/page-size-prefs"

/**
 * How many rows a list's loading.tsx draws: the rows per page the operator
 * picked for that table (the page-size cookie its page reads too), else the
 * page's default, so the pager stands where the page will put it.
 */
export async function skeletonRows(
  tableKey: string,
  fallback: number
): Promise<number> {
  const raw = (await cookies()).get(PAGE_SIZE_PREFS_COOKIE)?.value
  return readPageSizeFromCookie(raw, tableKey) ?? fallback
}
