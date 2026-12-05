import { OverviewScreen } from "@/app/demo/(panel)/_components/overview-screen"
import { serverDemoApi } from "@/lib/demo-server-api"

export const metadata = { title: "Overview" }

export default async function DemoOverviewPage() {
  const initial = await serverDemoApi.overview()
  return <OverviewScreen initial={initial} />
}
