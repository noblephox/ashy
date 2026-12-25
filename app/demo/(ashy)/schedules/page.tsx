import { SchedulesScreen } from "@/app/demo/(ashy)/_components/schedules-screen"
import { serverFleetApi } from "@/app/demo/_lib/fleet-server-api"

export const metadata = { title: "Schedules" }

export const dynamic = "force-dynamic"

export default async function DemoSchedulesPage() {
  const initial = await serverFleetApi.schedules()

  return (
    <SchedulesScreen initial={initial} />
  )
}
