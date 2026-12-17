import { cookies } from "next/headers"

import { ItemsScreen } from "@/app/demo/(ashy)/_components/items-screen"
import { serverDemoApi } from "@/app/demo/_lib/server-api"
import { ITEM_SORT_FIELDS } from "@/app/demo/_lib/store"
import {
  MAX_PAGE_SIZE,
  MIN_PAGE_SIZE,
  PAGE_SIZE_PREFS_COOKIE,
  readPageSizeFromCookie,
} from "@/lib/page-size-prefs"
import {
  normalizeSortToken,
  parsePageParam,
  resolveLegacySort,
} from "@/lib/sort-url"

export const metadata = { title: "Items" }

export default async function DemoItemsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [sp, cookieStore] = await Promise.all([searchParams, cookies()])
  const one = (key: string) => {
    const val = sp[key]
    return Array.isArray(val) ? val[0] : val
  }
  const rawUrlSize = one("pageSize") ? Number(one("pageSize")) : undefined
  const urlPageSize =
    rawUrlSize && Number.isFinite(rawUrlSize)
      ? Math.min(MAX_PAGE_SIZE, Math.max(MIN_PAGE_SIZE, Math.trunc(rawUrlSize)))
      : undefined
  const cookiePageSize = readPageSizeFromCookie(
    cookieStore.get(PAGE_SIZE_PREFS_COOKIE)?.value,
    "demo-items"
  )
  const q = one("q") ?? ""
  const status = one("status") ?? ""
  const category = one("category") ?? ""
  const owner = one("owner") ?? ""
  const tags = one("tags") ?? ""
  const from = one("from") ?? ""
  const to = one("to") ?? ""
  const attention = one("attention") === "1"
  const sortToken = normalizeSortToken(
    resolveLegacySort(one("sort"), one("dir"), "name"),
    ITEM_SORT_FIELDS,
    "name"
  )
  const page = parsePageParam(one("page"))
  const initial = await serverDemoApi.items({
    q: q || undefined,
    status: status || undefined,
    category: category || undefined,
    owner: owner || undefined,
    tags: tags || undefined,
    from: from || undefined,
    to: to || undefined,
    attention,
    sort: sortToken,
    page,
    pageSize: urlPageSize ?? cookiePageSize,
  })
  const initialQueryKey = `${q}|${status}|${category}|${owner}|${tags}|${from}|${to}|${attention ? "1" : ""}|${sortToken}|${page}|${initial.pageSize}`
  return (
    <ItemsScreen
      initial={initial}
      initialQueryKey={initialQueryKey}
      urlPageSize={urlPageSize}
    />
  )
}
