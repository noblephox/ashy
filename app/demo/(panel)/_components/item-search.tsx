"use client"

import { BoxIcon } from "lucide-react"

import { usePaletteSearch } from "@/hooks/use-commands"
import { demoApi } from "@/lib/demo-api"
import { ITEM_STATUS } from "@/lib/demo-filters"

export function ItemSearch() {
  usePaletteSearch({
    id: "workspace-items",
    name: "Items",
    icon: <BoxIcon aria-hidden />,
    listHref: (query) => `/demo/items?q=${encodeURIComponent(query)}`,
    search: async (query, signal) => {
      const res = await demoApi.items({ q: query, pageSize: 6 }, signal)
      return res.items.map((item) => ({
        id: item.id,
        label: item.name,
        detail: `${ITEM_STATUS[item.status].label} · ${item.category} · ${item.owner}`,
        href: `/demo/items/${item.id}`,
      }))
    },
  })

  return null
}
