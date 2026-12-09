import { ExecutionDetailScreen } from "@/app/demo/(ashy)/_components/execution-detail-screen"
import { serverFleetApi } from "@/app/demo/_lib/fleet-server-api"
import { orNotFound } from "@/lib/server-api"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ region: string; key: string }>
}) {
  const { key } = await params
  return { title: `Execution ${key}` }
}

export default async function DemoExecutionDetailPage({
  params,
}: {
  params: Promise<{ region: string; key: string }>
}) {
  const { region, key } = await params
  const execution = await orNotFound(serverFleetApi.execution(region, key))
  return <ExecutionDetailScreen execution={execution} />
}
