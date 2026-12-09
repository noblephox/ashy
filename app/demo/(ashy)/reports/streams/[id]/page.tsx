import { ReportStreamScreen } from "@/app/demo/(ashy)/_components/report-stream-screen"
import { serverFleetApi } from "@/app/demo/_lib/fleet-server-api"
import { orNotFound } from "@/lib/server-api"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return { title: `Stream report · ${id}` }
}

export default async function DemoReportStreamPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const stream = await orNotFound(serverFleetApi.streamReport(id))
  return <ReportStreamScreen initial={stream} />
}
