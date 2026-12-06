import { notFound } from "next/navigation"

import { ItemDetailScreen } from "@/app/demo/(panel)/_components/item-detail-screen"
import { serverDemoApi } from "@/app/demo/_lib/server-api"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const item = await serverDemoApi.item(id)
  return { title: item?.name ?? "Item" }
}

export default async function DemoItemDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [item, allRules] = await Promise.all([
    serverDemoApi.item(id),
    serverDemoApi.rules(),
  ])
  if (!item) notFound()
  const relatedRules = allRules.filter((r) => r.targetItemId === item.id)
  return <ItemDetailScreen initial={item} relatedRules={relatedRules} />
}
