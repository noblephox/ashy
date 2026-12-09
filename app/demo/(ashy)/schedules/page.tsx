import { Suspense } from "react"
import { cookies } from "next/headers"

import { SchedulesScreen } from "@/app/demo/(ashy)/_components/schedules-screen"
import { SCHEDULES_TABLE_KEY } from "@/app/demo/_lib/fleet-entities"
import { serverFleetApi } from "@/app/demo/_lib/fleet-server-api"
import { PageSkeleton } from "@/components/kit/states"
import {
  PAGE_SIZE_PREFS_COOKIE,
  readPageSizeFromCookie,
} from "@/lib/page-size-prefs"

export const metadata = { title: "Schedules" }

export const dynamic = "force-dynamic"

export default async function DemoSchedulesPage() {
  const [initial, cookieStore] = await Promise.all([
    serverFleetApi.schedules(),
    cookies(),
  ])
  const cookiePageSize = readPageSizeFromCookie(
    cookieStore.get(PAGE_SIZE_PREFS_COOKIE)?.value,
    SCHEDULES_TABLE_KEY
  )

  return (
    <Suspense fallback={<PageSkeleton actions filters rows={8} />}>
      <SchedulesScreen
        initial={initial}
        initialPageSize={cookiePageSize ?? 20}
      />
    </Suspense>
  )
}
