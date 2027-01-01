import { cookies } from "next/headers"

import { activityScopes } from "@/app/demo/_lib/activity-scopes"
import { ActivityScreen } from "@/app/demo/(ashy)/_components/activity-screen"
import { serverDemoApi } from "@/app/demo/_lib/server-api"
import { ACTIVITY_SORT_FIELDS } from "@/app/demo/_lib/store"
import {
  MAX_PAGE_SIZE,
  MIN_PAGE_SIZE,
  PAGE_SIZE_PREFS_COOKIE,
  readPageSizeFromCookie,
} from "@/lib/page-size-prefs"
import { normalizeSortToken, parsePageParam } from "@/lib/sort-url"

export const metadata = { title: "Activity" }

export default async function DemoActivityPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [sp, cookieStore] = await Promise.all([searchParams, cookies()])
  const one = (key: string) => {
    const val = sp[key]
    return Array.isArray(val) ? val[0] : val
  }
  const scope = activityScopes(one("scope")).join(",")
  const rawUrlSize = one("pageSize") ? Number(one("pageSize")) : undefined
  const urlPageSize =
    rawUrlSize && Number.isFinite(rawUrlSize)
      ? Math.min(MAX_PAGE_SIZE, Math.max(MIN_PAGE_SIZE, Math.trunc(rawUrlSize)))
      : undefined
  const cookiePageSize = readPageSizeFromCookie(
    cookieStore.get(PAGE_SIZE_PREFS_COOKIE)?.value,
    "demo-activity"
  )
  const q = one("q") ?? ""
  const severity = one("severity") ?? ""
  const actor = one("actor") ?? ""
  const from = one("from") ?? ""
  const to = one("to") ?? ""
  const highImpact = one("highImpact") === "1"
  const sort = normalizeSortToken(one("sort"), ACTIVITY_SORT_FIELDS, "-at")
  const page = parsePageParam(one("page"))
  const initial = await serverDemoApi.activity({
    q: q || undefined,
    severity: severity || undefined,
    actor: actor || undefined,
    scope: scope || undefined,
    from: from || undefined,
    to: to || undefined,
    highImpact,
    sort,
    page,
    pageSize: urlPageSize ?? cookiePageSize,
  })
  const initialQueryKey = `${q}|${severity}|${actor}|${scope}|${from}|${to}|${highImpact ? "1" : ""}|${sort}|${page}|${initial.pageSize}`
  return (
    <ActivityScreen
      initial={initial}
      initialQueryKey={initialQueryKey}
      urlPageSize={urlPageSize}
    />
  )
}
