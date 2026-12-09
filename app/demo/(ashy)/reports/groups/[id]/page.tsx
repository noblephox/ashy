import { ReportGroupScreen } from "@/app/demo/(ashy)/_components/report-group-screen"
import { serverFleetApi } from "@/app/demo/_lib/fleet-server-api"
import { orNotFound } from "@/lib/server-api"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return { title: `Group report · ${id}` }
}

export default async function DemoReportGroupPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const report = await orNotFound(serverFleetApi.groupReport(id))
  return <ReportGroupScreen report={report} />
}
