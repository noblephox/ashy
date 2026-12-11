import { cookies } from "next/headers"

import { ItemsScreen } from "@/app/demo/(ashy)/_components/items-screen"
import { serverDemoApi } from "@/app/demo/_lib/server-api"
import {
  PAGE_SIZE_PREFS_COOKIE,
  readPageSizeFromCookie,
} from "@/lib/page-size-prefs"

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
      ? Math.min(200, Math.max(5, Math.trunc(rawUrlSize)))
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
  const tagsMatch = one("tagsMatch") ?? ""
  const from = one("from") ?? ""
  const to = one("to") ?? ""
  const attention = one("attention") === "1"
  const sortField = one("sort") || "name"
  const sortDir: "asc" | "desc" = one("dir") === "desc" ? "desc" : "asc"
  const page = Math.max(1, Number(one("page")) || 1)
  const initial = await serverDemoApi.items({
    q: q || undefined,
    status: status || undefined,
    category: category || undefined,
    owner: owner || undefined,
    tags: tags || undefined,
    tagsMatch: tagsMatch || undefined,
    from: from || undefined,
    to: to || undefined,
    attention,
    sort: sortField,
    dir: sortDir,
    page,
    pageSize: urlPageSize ?? cookiePageSize,
  })
  const initialQueryKey = `${q}|${status}|${category}|${owner}|${tags}|${tagsMatch}|${from}|${to}|${attention ? "1" : ""}|${sortField}|${sortDir}|${page}|${initial.pageSize}`
  return (
    <ItemsScreen
      initial={initial}
      initialQueryKey={initialQueryKey}
      urlPageSize={urlPageSize}
    />
  )
}
