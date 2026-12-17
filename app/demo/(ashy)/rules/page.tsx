import { RulesScreen } from "@/app/demo/(ashy)/_components/rules-screen"
import { serverDemoApi } from "@/app/demo/_lib/server-api"
import { MAX_PAGE_SIZE } from "@/lib/page-size-prefs"

export const metadata = { title: "Rules" }

export default async function DemoRulesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const sp = await searchParams
  const inspect = Array.isArray(sp.inspect) ? sp.inspect[0] : sp.inspect
  const [rules, itemsPage] = await Promise.all([
    serverDemoApi.rules(),
    serverDemoApi.items({ pageSize: MAX_PAGE_SIZE }),
  ])
  return (
    <RulesScreen
      initialRules={rules}
      targetItems={itemsPage.items.map((item) => ({
        value: item.id,
        label: item.name,
        detail: `${item.category} · ${item.owner}`,
      }))}
      initialInspectId={inspect ?? null}
    />
  )
}
