import { SettingsScreen } from "@/app/demo/(panel)/_components/settings-screen"
import { serverDemoApi } from "@/lib/demo-server-api"

export const metadata = { title: "Settings" }

export default async function DemoSettingsPage() {
  const initial = await serverDemoApi.settings()
  return <SettingsScreen initial={initial} />
}
