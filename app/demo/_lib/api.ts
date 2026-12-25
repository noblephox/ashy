import type { Edits } from "@/components/kit/form-state"
import { query, request, segment } from "@/lib/api"
import type {
  DemoNotification,
  DemoSettings,
  ListActivityQuery,
  ListActivityResponse,
  ListItemsQuery,
  ListItemsResponse,
  OverviewPayload,
  RoutingRule,
  SystemRuntimeStatus,
  WorkspaceItem,
} from "@/app/demo/_lib/store"

/** Browser-side API wrapper for the Workspace demo (`/demo`). */
export const demoApi = {
  overview: (signal?: AbortSignal) =>
    request<OverviewPayload>("/overview", { signal }),

  runtimeAction: (action: "toggle-maintenance" | "health-check") =>
    request<SystemRuntimeStatus>("/runtime", {
      method: "POST",
      body: JSON.stringify({ action }),
    }),

  items: (params: ListItemsQuery = {}, signal?: AbortSignal) =>
    request<ListItemsResponse>(
      `/items${query({
        q: params.q || undefined,
        status: params.status || undefined,
        category: params.category || undefined,
        owner: params.owner || undefined,
        tags: params.tags || undefined,
        from: params.from || undefined,
        to: params.to || undefined,
        attention: params.attention ? "1" : undefined,
        sort: params.sort || undefined,
        dir: params.dir || undefined,
        page: params.page,
        pageSize: params.pageSize,
      })}`,
      { signal }
    ),

  item: (id: string, signal?: AbortSignal) =>
    request<WorkspaceItem>(`/items/${segment(id)}`, { signal }),

  createItem: (payload: Partial<WorkspaceItem>) =>
    request<WorkspaceItem>("/items", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateItem: (id: string, payload: Edits<WorkspaceItem>) =>
    request<WorkspaceItem>(`/items/${segment(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  pauseItem: (id: string) =>
    request<WorkspaceItem>(`/items/${segment(id)}/pause`, {
      method: "POST",
    }),

  resumeItem: (id: string) =>
    request<WorkspaceItem>(`/items/${segment(id)}/resume`, {
      method: "POST",
    }),

  deleteItem: (id: string) =>
    request<WorkspaceItem>(`/items/${segment(id)}`, {
      method: "DELETE",
    }),

  restoreItem: (id: string) =>
    request<WorkspaceItem>(`/items/${segment(id)}/restore`, {
      method: "POST",
    }),

  bulkItems: (
    ids: string[],
    action: "pause" | "resume" | "delete" | "restore"
  ) =>
    request<{
      succeeded: string[]
      failed: Array<{ id: string; reason: string }>
    }>("/items/bulk", {
      method: "POST",
      body: JSON.stringify({ ids, action }),
    }),

  rules: (signal?: AbortSignal) =>
    request<RoutingRule[]>("/rules", { signal }),

  createRule: (payload: Partial<RoutingRule>) =>
    request<RoutingRule>("/rules", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateRule: (id: string, payload: Edits<RoutingRule>) =>
    request<RoutingRule>(`/rules/${segment(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteRule: (id: string) =>
    request<RoutingRule>(`/rules/${segment(id)}`, {
      method: "DELETE",
    }),

  restoreRule: (id: string) =>
    request<RoutingRule>(`/rules/${segment(id)}/restore`, {
      method: "POST",
    }),

  activity: (params: ListActivityQuery = {}, signal?: AbortSignal) =>
    request<ListActivityResponse>(
      `/activity${query({
        q: params.q || undefined,
        severity: params.severity || undefined,
        actor: params.actor || undefined,
        scope: params.scope && params.scope !== "all" ? params.scope : undefined,
        from: params.from || undefined,
        to: params.to || undefined,
        highImpact: params.highImpact ? "1" : undefined,
        sort: params.sort || undefined,
        page: params.page,
        pageSize: params.pageSize,
      })}`,
      { signal }
    ),

  notifications: (signal?: AbortSignal) =>
    request<DemoNotification[]>("/notifications", { signal }),

  markNotificationsRead: (id?: string, read = true) =>
    request<DemoNotification[]>("/notifications/read", {
      method: "POST",
      body: JSON.stringify({ id, read }),
    }),

  settings: (signal?: AbortSignal) =>
    request<DemoSettings>("/settings", { signal }),

  updateSettings: (payload: Edits<DemoSettings>) =>
    request<DemoSettings>("/settings", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
}
