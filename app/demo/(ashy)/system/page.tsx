import { Suspense } from "react"
import { cookies } from "next/headers"

import Loading from "@/app/demo/(ashy)/system/loading"
import { SystemScreen } from "@/app/demo/(ashy)/_components/system-screen"
import {
  SYSTEM_AUDIT_TABLE_KEY,
  SYSTEM_EVENTS_TABLE_KEY,
} from "@/app/demo/_lib/fleet-entities"
import { serverFleetApi } from "@/app/demo/_lib/fleet-server-api"
import {
  SYSTEM_AUDIT_SORT_FIELDS,
  SYSTEM_EVENTS_SORT_FIELDS,
} from "@/app/demo/_lib/fleet-types"
import {
  MAX_PAGE_SIZE,
  MIN_PAGE_SIZE,
  PAGE_SIZE_PREFS_COOKIE,
  readPageSizeFromCookie,
} from "@/lib/page-size-prefs"
import { normalizeSortToken, parsePageParam } from "@/lib/sort-url"

export const metadata = { title: "System" }

function clampPageSize(raw: string | undefined): number | undefined {
  if (!raw) return undefined
  const parsed = Number(raw)
  if (!Number.isFinite(parsed)) return undefined
  return Math.min(MAX_PAGE_SIZE, Math.max(MIN_PAGE_SIZE, Math.trunc(parsed)))
}

export default async function DemoSystemPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [sp, cookieStore] = await Promise.all([searchParams, cookies()])
  const one = (key: string) => {
    const val = sp[key]
    return Array.isArray(val) ? val[0] : val
  }

  const cookieRaw = cookieStore.get(PAGE_SIZE_PREFS_COOKIE)?.value
  const evCookieSize = readPageSizeFromCookie(
    cookieRaw,
    SYSTEM_EVENTS_TABLE_KEY
  )
  const audCookieSize = readPageSizeFromCookie(
    cookieRaw,
    SYSTEM_AUDIT_TABLE_KEY
  )

  const evUrlPageSize = clampPageSize(one("ev_pageSize"))
  const audUrlPageSize = clampPageSize(one("aud_pageSize"))

  const evQ = one("ev_q") ?? ""
  const evRegion = one("ev_region") ?? ""
  const evSeverity = one("ev_severity") ?? ""
  const evSort = normalizeSortToken(
    one("ev_sort"),
    SYSTEM_EVENTS_SORT_FIELDS,
    "-at"
  )
  const evPage = parsePageParam(one("ev_page"))

  const audQ = one("aud_q") ?? ""
  const audResourceType = one("aud_resourceType") ?? ""
  const audSort = normalizeSortToken(
    one("aud_sort"),
    SYSTEM_AUDIT_SORT_FIELDS,
    "-at"
  )
  const audPage = parsePageParam(one("aud_page"))

  const auditFiltered = Boolean(audQ.trim() || audResourceType)

  const [
    initialEvents,
    initialAudit,
    newestEvents,
    reportsHub,
    policies,
    totalAuditRes,
  ] = await Promise.all([
    serverFleetApi.systemEvents({
      q: evQ || undefined,
      region: evRegion || undefined,
      severity: evSeverity || undefined,
      sort: evSort,
      page: evPage,
      pageSize: evUrlPageSize ?? evCookieSize,
    }),
    serverFleetApi.systemAudit({
      q: audQ || undefined,
      resourceType: audResourceType || undefined,
      sort: audSort,
      page: audPage,
      pageSize: audUrlPageSize ?? audCookieSize,
    }),
    // For the cards above the logs: never searched, filtered or paged.
    serverFleetApi.systemEvents({ page: 1, pageSize: 100 }),
    serverFleetApi.reportsHub(),
    serverFleetApi.policies(),
    auditFiltered
      ? serverFleetApi.systemAudit({ page: 1, pageSize: MIN_PAGE_SIZE })
      : Promise.resolve(null),
  ])

  const levels = { ok: 0, info: 0, warn: 0, danger: 0 }
  for (const event of newestEvents.items) levels[event.severity] += 1
  const latest = [...newestEvents.items]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 5)

  const initialEventsQueryKey = `${evQ}|${evRegion}|${evSeverity}|${evSort}|${evPage}|${initialEvents.pageSize}`
  const initialAuditQueryKey = `${audQ}|${audResourceType}|${audSort}|${audPage}|${initialAudit.pageSize}`

  return (
    <Suspense fallback={<Loading />}>
      <SystemScreen
        initialEvents={initialEvents}
        initialAudit={initialAudit}
        initialEventsQueryKey={initialEventsQueryKey}
        initialAuditQueryKey={initialAuditQueryKey}
        eventsUrlPageSize={evUrlPageSize}
        auditUrlPageSize={audUrlPageSize}
        board={{ latest, levels }}
        summary={{
          evaluatedStreams: reportsHub.totals.streams,
          activePolicies: policies.length,
          totalAuditEntries: totalAuditRes?.total ?? initialAudit.total,
        }}
      />
    </Suspense>
  )
}
