import { notFound } from "next/navigation"

import { ItemFormScreen } from "@/app/demo/(panel)/_components/item-form-screen"
import { serverDemoApi } from "@/lib/demo-server-api"

export const metadata = { title: "Edit item" }

export default async function DemoEditItemPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const item = await serverDemoApi.item(id)
  if (!item) notFound()
  return <ItemFormScreen initial={item} />
}
