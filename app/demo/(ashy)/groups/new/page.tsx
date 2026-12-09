import { GroupFormScreen } from "@/app/demo/(ashy)/_components/group-form-screen"
import { serverFleetApi } from "@/app/demo/_lib/fleet-server-api"

export const metadata = { title: "New alert group" }

export default async function DemoNewGroupPage() {
  const policies = await serverFleetApi.policies()
  return <GroupFormScreen policies={policies} />
}
