import { LiveStreamScreen } from "@/app/demo/(ashy)/_components/live-stream-screen"
import { serverFleetApi } from "@/app/demo/_lib/fleet-server-api"
import { withReadTime } from "@/lib/server-api"

export const metadata = { title: "Live stream" }

export const dynamic = "force-dynamic"

export default async function DemoLiveStreamPage() {
  const { data: initial, at: initialAt } = await withReadTime(
    serverFleetApi.telemetry()
  )
  return <LiveStreamScreen initial={initial} initialAt={initialAt} />
}
