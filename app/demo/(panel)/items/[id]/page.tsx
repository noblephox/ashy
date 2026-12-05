import { notFound } from "next/navigation"

import { ItemDetailScreen } from "@/app/demo/(panel)/_components/item-detail-screen"
import { serverDemoApi } from "@/lib/demo-server-api"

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
  const item = await serverDemoApi.item(id)
  if (!item) notFound()
  return <ItemDetailScreen initial={item} />
}
