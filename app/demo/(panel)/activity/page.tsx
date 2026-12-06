import { ActivityScreen } from "@/app/demo/(panel)/_components/activity-screen"
import { serverDemoApi } from "@/app/demo/_lib/server-api"
import { DEMO_NOW } from "@/app/demo/_lib/store"

export const metadata = { title: "Activity" }

export default async function DemoActivityPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const sp = await searchParams
  const one = (key: string) => {
    const val = sp[key]
    return Array.isArray(val) ? val[0] : val
  }
  const rawScope = one("scope")
  const scope =
    rawScope === "errors" || rawScope === "changes" ? rawScope : "all"
  const initial = await serverDemoApi.activity({
    q: one("q"),
    severity: one("severity"),
    actor: one("actor"),
    scope,
    from: one("from"),
    to: one("to"),
    highImpact: one("highImpact") === "1",
    page: one("page") ? Number(one("page")) : 1,
  })
  return <ActivityScreen initial={initial} fetchedAt={Date.parse(DEMO_NOW)} />
}
