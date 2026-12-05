import "server-only"

import { cache } from "react"

import {
  getItem,
  getOverview,
  getSettings,
  listItems,
  listNotifications,
  type ListItemsQuery,
} from "@/lib/demo-store"

/**
 * Server-side data access for `/demo/*` routes.
 * Reads directly from the in-process demo store so SSR never depends on a
 * loopback HTTP call during builds or standalone previews, while client
 * mutations flow through `/api/*` → `/mock-backend/*`.
 */
export const serverDemoApi = {
  now: cache(async () => Date.now()),
  overview: cache(async () => getOverview()),
  items: cache(async (query: ListItemsQuery = {}) => listItems(query)),
  item: cache(async (id: string) => getItem(id) ?? null),
  notifications: cache(async () => listNotifications()),
  settings: cache(async () => getSettings()),
}
