import { PoliciesScreen } from "@/app/demo/(ashy)/_components/policies-screen"
import { serverFleetApi } from "@/app/demo/_lib/fleet-server-api"

export const metadata = { title: "Policies" }

export const dynamic = "force-dynamic"

export default async function DemoPoliciesPage() {
  const policies = await serverFleetApi.policies()
  return <PoliciesScreen initial={policies} />
}
