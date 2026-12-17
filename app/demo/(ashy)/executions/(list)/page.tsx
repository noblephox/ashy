import { cookies } from "next/headers"

import { ExecutionsScreen } from "@/app/demo/(ashy)/_components/executions-screen"
import { EXECUTIONS_TABLE_KEY } from "@/app/demo/_lib/fleet-entities"
import { serverFleetApi } from "@/app/demo/_lib/fleet-server-api"
import { EXECUTION_SORT_FIELDS } from "@/app/demo/_lib/fleet-types"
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

export const metadata = { title: "Executions" }

export default async function DemoExecutionsPage({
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
    EXECUTIONS_TABLE_KEY
  )

  const q = one("q") ?? ""
  const filter = one("filter") ?? ""
  const sortToken = normalizeSortToken(
    resolveLegacySort(one("sort"), one("dir"), "-firedAt"),
    EXECUTION_SORT_FIELDS,
    "-firedAt"
  )
  const page = parsePageParam(one("page"))

  const [initial, allGroups, allChecks] = await Promise.all([
    serverFleetApi.executions({
      q: q || undefined,
      filter: filter || undefined,
      sort: sortToken,
      page,
      pageSize: urlPageSize ?? cookiePageSize,
    }),
    serverFleetApi.groups(),
    serverFleetApi.checks(),
  ])

  const initialQueryKey = `${q}|${filter}|${sortToken}|${page}|${initial.pageSize}`
  const groupOptions = allGroups.map((g) => ({ value: g.id, label: g.name }))
  const checkOptions = allChecks.map((c) => ({ value: c.slug, label: c.name }))

  return (
    <ExecutionsScreen
      initial={initial}
      groupOptions={groupOptions}
      checkOptions={checkOptions}
      initialQueryKey={initialQueryKey}
      urlPageSize={urlPageSize}
    />
  )
}
