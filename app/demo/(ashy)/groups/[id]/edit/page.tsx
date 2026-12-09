import type { Metadata } from "next"

import { GroupFormScreen } from "@/app/demo/(ashy)/_components/group-form-screen"
import { serverFleetApi } from "@/app/demo/_lib/fleet-server-api"
import { SetCrumb } from "@/components/kit/crumbs"
import { orNotFound } from "@/lib/server-api"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const group = await serverFleetApi.group(id).catch(() => null)
  return { title: group ? `Edit ${group.name}` : "Edit alert group" }
}

export default async function DemoEditGroupPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [group, policies] = await Promise.all([
    orNotFound(serverFleetApi.group(id)),
    serverFleetApi.policies(),
  ])
  return (
    <>
      <SetCrumb segment={group.id} label={group.name} />
      <GroupFormScreen initial={group} policies={policies} />
    </>
  )
}
