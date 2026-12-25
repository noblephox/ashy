"use client"

import {
  GitBranchIcon,
  LayersIcon,
  ListChecksIcon,
  PlayCircleIcon,
  PlusIcon,
  ShieldAlertIcon,
} from "lucide-react"

import { useCommands, usePaletteSearch } from "@/hooks/use-commands"
import { request } from "@/lib/api"
import { demoApi } from "@/app/demo/_lib/api"
import { createFleetApi } from "@/app/demo/_lib/fleet-api"
import { GROUP_STATUS_MAP } from "@/app/demo/_lib/fleet-entities"
import { ITEM_STATUS, RULE_STATUS } from "@/app/demo/_lib/filters"
import { LEVELS } from "@/app/demo/_lib/levels"

/** The fleet API with the palette's abort signal on every request. */
const fleetWith = (signal: AbortSignal) =>
  createFleetApi((path, init) => request(path, { ...init, signal }))

/** Every word typed appears in one of `fields` (case-insensitive). */
function matches(query: string, ...fields: string[]) {
  const hay = fields.join(" ").toLowerCase()
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => hay.includes(word))
}

/**
 * The demo's ⌘K: its entities, found by name and id (usePaletteSearch), and
 * its app-wide actions (useCommands, group "Actions"). Mounted once in the
 * panel layout (`AppShell effects`), so both work from every page.
 */
export function ItemSearch() {
  useCommands([
    {
      id: "demo:new-item",
      label: "New item",
      group: "Actions",
      keywords: ["create", "add"],
      icon: <PlusIcon aria-hidden />,
      href: "/demo/items/new",
    },
    {
      id: "demo:new-group",
      label: "New alert group",
      group: "Actions",
      keywords: ["create", "add"],
      icon: <PlusIcon aria-hidden />,
      href: "/demo/groups/new",
    },
    {
      id: "demo:new-rule",
      label: "New rule",
      group: "Actions",
      keywords: ["create", "add", "routing"],
      icon: <PlusIcon aria-hidden />,
      href: "/demo/rules?inspect=new",
    },
  ])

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
        secondary: item.id,
        detail: `${ITEM_STATUS[item.status].label} · ${item.category} · ${item.owner}`,
        href: `/demo/items/${item.id}`,
      }))
    },
  })

  usePaletteSearch({
    id: "fleet-executions",
    name: "Executions",
    icon: <PlayCircleIcon aria-hidden />,
    listHref: (query) => `/demo/executions?q=${encodeURIComponent(query)}`,
    search: async (query, signal) => {
      const res = await fleetWith(signal).executions({
        q: query.trim(),
        pageSize: 5,
      })
      return res.items.map((run) => ({
        id: `${run.region}/${run.key}`,
        label: run.service,
        secondary: run.key,
        detail: `${LEVELS[run.level].label} · ${run.region}`,
        href: `/demo/executions/${run.region}/${run.key}`,
      }))
    },
  })

  usePaletteSearch({
    id: "fleet-groups",
    name: "Alert groups",
    icon: <LayersIcon aria-hidden />,
    listHref: (query) => `/demo/groups?q=${encodeURIComponent(query)}`,
    search: async (query, signal) => {
      const all = await fleetWith(signal).groups()
      return all
        .filter((group) => matches(query, group.name, group.id))
        .slice(0, 5)
        .map((group) => ({
          id: group.id,
          label: group.name,
          secondary: group.id,
          detail: `${GROUP_STATUS_MAP[group.status].label} · ${group.region === "ALL" ? "All regions" : group.region} · ${group.policyName}`,
          href: `/demo/groups/${group.id}`,
        }))
    },
  })

  usePaletteSearch({
    id: "fleet-policies",
    name: "Policies",
    icon: <GitBranchIcon aria-hidden />,
    listHref: (query) => `/demo/policies?q=${encodeURIComponent(query)}`,
    search: async (query, signal) => {
      const all = await fleetWith(signal).policies()
      return all
        .filter((policy) => matches(query, policy.name, policy.id))
        .slice(0, 5)
        .map((policy) => ({
          id: policy.id,
          label: policy.name,
          secondary: policy.id,
          detail: policy.parentName
            ? `Inherits ${policy.parentName}`
            : "Root policy",
          href: `/demo/policies/${policy.id}`,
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
      return all
        .filter((rule) =>
          matches(query, rule.name, rule.id, rule.targetItemName, rule.channel)
        )
        .slice(0, 5)
        .map((rule) => ({
          id: rule.id,
          label: rule.name,
          secondary: rule.id,
          detail: `${RULE_STATUS[rule.status].label} · ${rule.trigger} · ${rule.targetItemName}`,
          href: `/demo/rules?inspect=${rule.id}`,
        }))
    },
  })

  return null
}
