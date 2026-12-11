import { cookies } from "next/headers"

import { ExecutionsScreen } from "@/app/demo/(ashy)/_components/executions-screen"
import { EXECUTIONS_TABLE_KEY } from "@/app/demo/_lib/fleet-entities"
import { serverFleetApi } from "@/app/demo/_lib/fleet-server-api"
import {
  PAGE_SIZE_PREFS_COOKIE,
  readPageSizeFromCookie,
} from "@/lib/page-size-prefs"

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
      ? Math.min(200, Math.max(10, Math.trunc(rawUrlSize)))
      : undefined
  const cookiePageSize = readPageSizeFromCookie(
    cookieStore.get(PAGE_SIZE_PREFS_COOKIE)?.value,
    EXECUTIONS_TABLE_KEY
  )

  const q = one("q") ?? ""
  const level = one("level") ?? ""
  const region = one("region") ?? ""
  const group = one("group") ?? ""
  const groupMatch = one("groupMatch") ?? ""
  const source = one("source") ?? ""
  const unjudged = one("unjudged") === "1"
  const sortField = one("sort") || "firedAt"
  const sortDir: "asc" | "desc" = one("dir") === "asc" ? "asc" : "desc"
  const page = Math.max(1, Number(one("page")) || 1)

  const [initial, allGroups] = await Promise.all([
    serverFleetApi.executions({
      q: q || undefined,
      level: level || undefined,
      region: region || undefined,
      group: group || undefined,
      groupMatch: groupMatch || undefined,
      source: source || undefined,
      unjudged,
      sort: sortField,
      dir: sortDir,
      page,
      pageSize: urlPageSize ?? cookiePageSize,
    }),
    serverFleetApi.groups(),
  ])

  const initialQueryKey = `${q}|${level}|${region}|${group}|${groupMatch}|${source}|${unjudged ? "1" : ""}|${sortField}|${sortDir}|${page}|${initial.pageSize}`
  const groupOptions = allGroups.map((g) => ({ value: g.id, label: g.name }))

  return (
    <ExecutionsScreen
      initial={initial}
      groupOptions={groupOptions}
      initialQueryKey={initialQueryKey}
      urlPageSize={urlPageSize}
    />
  )
}
