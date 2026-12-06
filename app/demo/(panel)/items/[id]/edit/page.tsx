import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { ItemFormScreen } from "@/app/demo/(panel)/_components/item-form-screen"
import { serverDemoApi } from "@/app/demo/_lib/server-api"
import { SetCrumb } from "@/components/kit/crumbs"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const item = await serverDemoApi.item(id)
  return { title: item ? `Edit ${item.name}` : "Edit item" }
}

export default async function DemoEditItemPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const item = await serverDemoApi.item(id)
  if (!item) notFound()
  return (
    <>
      <SetCrumb segment={item.id} label={item.name} />
      <ItemFormScreen initial={item} />
    </>
  )
}
