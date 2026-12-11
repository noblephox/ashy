import "server-only"

import { query, segment } from "@/lib/api"
import { backend } from "@/lib/server-api"
import {
  getItem,
  getOverview,
  getSettings,
  listActivity,
  listItems,
  listNotifications,
  listRules,
  type DemoNotification,
  type DemoSettings,
  type ListActivityQuery,
  type ListActivityResponse,
  type ListItemsQuery,
  type ListItemsResponse,
  type OverviewPayload,
  type RoutingRule,
  type WorkspaceItem,
} from "@/app/demo/_lib/store"

const USE_LOCAL_FALLBACK =
  !process.env.BACKEND_URL || process.env.BACKEND_URL.includes("/mock-backend")

/**
 * Server-side data loader for `/demo` RSC pages.
 * Falls back directly to the in-memory store when `BACKEND_URL` targets the
 * local mock backend so SSR and `next build` work without a self-fetch loop.
 */
export const serverDemoApi = {
  overview: async (): Promise<OverviewPayload> => {
    if (USE_LOCAL_FALLBACK) return getOverview()
    return backend<OverviewPayload>("/overview")
  },

  items: async (params: ListItemsQuery = {}): Promise<ListItemsResponse> => {
    if (USE_LOCAL_FALLBACK) return listItems(params)
    return backend<ListItemsResponse>(
      `/items${query({
        q: params.q || undefined,
        status: params.status || undefined,
        category: params.category || undefined,
        owner: params.owner || undefined,
        tags: params.tags || undefined,
        tagsMatch: params.tagsMatch || undefined,
        from: params.from || undefined,
        to: params.to || undefined,
        attention: params.attention ? "1" : undefined,
        sort: params.sort || undefined,
        dir: params.dir || undefined,
        page: params.page,
        pageSize: params.pageSize,
      })}`
    )
  },

  item: async (id: string): Promise<WorkspaceItem | null> => {
    if (USE_LOCAL_FALLBACK) return getItem(id) ?? null
    return backend<WorkspaceItem>(`/items/${segment(id)}`)
  },

  rules: async (): Promise<RoutingRule[]> => {
    if (USE_LOCAL_FALLBACK) return listRules()
    return backend<RoutingRule[]>("/rules")
  },

  activity: async (
    params: ListActivityQuery = {}
  ): Promise<ListActivityResponse> => {
    if (USE_LOCAL_FALLBACK) return listActivity(params)
    return backend<ListActivityResponse>(
      `/activity${query({
        q: params.q || undefined,
        severity: params.severity || undefined,
        actor: params.actor || undefined,
        scope: params.scope && params.scope !== "all" ? params.scope : undefined,
        from: params.from || undefined,
        to: params.to || undefined,
        highImpact: params.highImpact ? "1" : undefined,
        page: params.page,
        pageSize: params.pageSize,
      })}`
    )
  },

  notifications: async (): Promise<DemoNotification[]> => {
    if (USE_LOCAL_FALLBACK) return listNotifications()
    return backend<DemoNotification[]>("/notifications")
  },

  settings: async (): Promise<DemoSettings> => {
    if (USE_LOCAL_FALLBACK) return getSettings()
    return backend<DemoSettings>("/settings")
  },
}
