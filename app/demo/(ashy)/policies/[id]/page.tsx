import type { Metadata } from "next"

import { PolicyDetailScreen } from "@/app/demo/(ashy)/_components/policy-detail-screen"
import { serverFleetApi } from "@/app/demo/_lib/fleet-server-api"
import { orNotFound } from "@/lib/server-api"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const policy = await serverFleetApi.policy(id).catch(() => null)
  return { title: policy?.name ?? "Policy" }
}

export default async function DemoPolicyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const policy = await orNotFound(serverFleetApi.policy(id))
  return <PolicyDetailScreen initial={policy} />
}
