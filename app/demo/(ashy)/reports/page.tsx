import { ReportsHubScreen } from "@/app/demo/(ashy)/_components/reports-hub-screen"
import { serverFleetApi } from "@/app/demo/_lib/fleet-server-api"

export const metadata = { title: "Reports" }

export const dynamic = "force-dynamic"

export default async function DemoReportsPage() {
  const hub = await serverFleetApi.reportsHub()
  return <ReportsHubScreen hub={hub} />
}
