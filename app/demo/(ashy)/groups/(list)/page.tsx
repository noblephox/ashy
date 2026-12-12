import { GroupsScreen } from "@/app/demo/(ashy)/_components/groups-screen"
import { serverFleetApi } from "@/app/demo/_lib/fleet-server-api"

export const metadata = { title: "Alert groups" }

export const dynamic = "force-dynamic"

export default async function DemoGroupsPage() {
  const groups = await serverFleetApi.groups()
  return <GroupsScreen initial={groups} />
}
