"use client"

import {
  ActivityIcon,
  ListChecksIcon,
  SettingsIcon,
  ShieldAlertIcon,
} from "lucide-react"

import { defineEntities } from "@/components/kit/entity-chip"

/**
 * Typed entity registry for the Workspace demo (`/demo`).
 * Every cross-entity link uses `<demoEntities.Chip to={...}>` so icon, mono
 * formatting, and URL stay consistent across Overview, Items, Rules, and Activity.
 */
export const demoEntities = defineEntities({
  item: {
    icon: ListChecksIcon,
    href: (p: { id: string }) => `/demo/items/${p.id}`,
    mono: true,
  },
  rule: {
    icon: ShieldAlertIcon,
    href: (p: { id: string }) => `/demo/rules?inspect=${p.id}`,
    mono: true,
  },
  activity: {
    icon: ActivityIcon,
    href: () => "/demo/activity",
  },
  settings: {
    icon: SettingsIcon,
    href: () => "/demo/settings",
  },
})
