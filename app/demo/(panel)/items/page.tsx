import { ItemsScreen } from "@/app/demo/(panel)/_components/items-screen"
import { serverDemoApi } from "@/app/demo/_lib/server-api"

export const metadata = { title: "Items" }

export default async function DemoItemsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const sp = await searchParams
  const one = (key: string) => {
    const val = sp[key]
    return Array.isArray(val) ? val[0] : val
  }
  const initial = await serverDemoApi.items({
    q: one("q"),
    status: one("status"),
    category: one("category"),
    owner: one("owner"),
    from: one("from"),
    to: one("to"),
    attention: one("attention") === "1",
    sort: one("sort"),
    dir: one("dir") === "desc" ? "desc" : "asc",
    page: one("page") ? Number(one("page")) : 1,
  })
  return <ItemsScreen initial={initial} />
}
