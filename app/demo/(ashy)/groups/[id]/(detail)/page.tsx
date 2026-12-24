import type { Metadata } from "next"

import { GroupDetailScreen } from "@/app/demo/(ashy)/_components/group-detail-screen"
import { serverFleetApi } from "@/app/demo/_lib/fleet-server-api"
import { orNotFound } from "@/lib/server-api"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const group = await serverFleetApi.group(id).catch(() => null)
  return { title: group?.name ?? "Alert group" }
}

export default async function DemoGroupDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const report = await orNotFound(serverFleetApi.groupReport(id))
  return <GroupDetailScreen initial={report.group} streams={report.streams} />
}
