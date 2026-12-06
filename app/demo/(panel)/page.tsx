import { OverviewScreen } from "@/app/demo/(panel)/_components/overview-screen"
import { serverDemoApi } from "@/app/demo/_lib/server-api"

export const metadata = { title: "Overview" }

export default async function DemoOverviewPage() {
  const initial = await serverDemoApi.overview()
  const fetchedAt = Date.parse(initial.now)
  return <OverviewScreen initial={initial} fetchedAt={fetchedAt} />
}
