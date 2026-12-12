import { OverviewScreen } from "@/app/demo/(ashy)/_components/overview-screen"
import { serverDemoApi } from "@/app/demo/_lib/server-api"

export const metadata = { title: "Overview" }

export default async function DemoOverviewPage() {
  const initial = await serverDemoApi.overview()
  return <OverviewScreen initial={initial} />
}
