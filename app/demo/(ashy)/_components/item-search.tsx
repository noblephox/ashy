"use client"

import { ListChecksIcon, ShieldAlertIcon } from "lucide-react"

import { usePaletteSearch } from "@/hooks/use-commands"
import { demoApi } from "@/app/demo/_lib/api"
import { ITEM_STATUS, RULE_STATUS } from "@/app/demo/_lib/filters"

export function ItemSearch() {
  usePaletteSearch({
    id: "workspace-items",
    name: "Items",
    icon: <ListChecksIcon aria-hidden />,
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

  usePaletteSearch({
    id: "workspace-rules",
    name: "Rules",
    icon: <ShieldAlertIcon aria-hidden />,
    listHref: (query) => `/demo/rules?q=${encodeURIComponent(query)}`,
    search: async (query, signal) => {
      const all = await demoApi.rules(signal)
      const needle = query.trim().toLowerCase()
      return all
        .filter((rule) =>
          `${rule.name} ${rule.targetItemName} ${rule.channel}`
            .toLowerCase()
            .includes(needle)
        )
        .slice(0, 5)
        .map((rule) => ({
          id: rule.id,
          label: rule.name,
          detail: `${RULE_STATUS[rule.status].label} · ${rule.trigger} · ${rule.targetItemName}`,
          href: `/demo/rules?inspect=${rule.id}`,
        }))
    },
  })

  return null
}
