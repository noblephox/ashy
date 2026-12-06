import { SettingsScreen } from "@/app/demo/(panel)/_components/settings-screen"
import { serverDemoApi } from "@/app/demo/_lib/server-api"

export const metadata = { title: "Settings" }

export default async function DemoSettingsPage() {
  const initial = await serverDemoApi.settings()
  return <SettingsScreen initial={initial} />
}
