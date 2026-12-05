import { query, request, segment, type Fetcher, type RequestOptions } from "@/lib/api"
import type {
  DemoNotification,
  DemoSettings,
  ListItemsQuery,
  ListItemsResponse,
  OverviewPayload,
  WorkspaceItem,
} from "@/lib/demo-store"

function jsonInit(
  body: unknown,
  method: "POST" | "PATCH" | "PUT"
): RequestOptions {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }
}

export function createDemoApi(fetcher: Fetcher) {
  return {
    overview: (signal?: AbortSignal) =>
      fetcher<OverviewPayload>("/overview", { signal }),
    items: (q: ListItemsQuery = {}, signal?: AbortSignal) =>
      fetcher<ListItemsResponse>(
        `/items${query({
          q: q.q || undefined,
          status: q.status || undefined,
          category: q.category || undefined,
          owner: q.owner || undefined,
          attention: q.attention ? "1" : undefined,
          sort: q.sort || undefined,
          dir: q.dir || undefined,
          page: q.page,
          pageSize: q.pageSize,
        })}`,
        { signal }
      ),
    item: (id: string, signal?: AbortSignal) =>
      fetcher<WorkspaceItem>(`/items/${segment(id)}`, { signal }),
    createItem: (body: Partial<WorkspaceItem>) =>
      fetcher<WorkspaceItem>("/items", jsonInit(body, "POST")),
    updateItem: (id: string, body: Partial<WorkspaceItem>) =>
      fetcher<WorkspaceItem>(`/items/${segment(id)}`, jsonInit(body, "PATCH")),
    pauseItem: (id: string) =>
      fetcher<WorkspaceItem>(`/items/${segment(id)}/pause`, { method: "POST" }),
    resumeItem: (id: string) =>
      fetcher<WorkspaceItem>(`/items/${segment(id)}/resume`, {
        method: "POST",
      }),
    deleteItem: (id: string) =>
      fetcher<WorkspaceItem>(`/items/${segment(id)}`, { method: "DELETE" }),
    restoreItem: (id: string) =>
      fetcher<WorkspaceItem>(`/items/${segment(id)}/restore`, {
        method: "POST",
      }),
    bulkItems: (ids: string[], action: "pause" | "resume" | "delete") =>
      fetcher<{
        succeeded: string[]
        failed: Array<{ id: string; reason: string }>
      }>("/items/bulk", jsonInit({ ids, action }, "POST")),
    notifications: (signal?: AbortSignal) =>
      fetcher<DemoNotification[]>("/notifications", { signal }),
    markRead: (id?: string, read = true) =>
      fetcher<DemoNotification[]>(
        "/notifications/read",
        jsonInit(id ? { id, read } : { read }, "POST")
      ),
    settings: (signal?: AbortSignal) =>
      fetcher<DemoSettings>("/settings", { signal }),
    updateSettings: (body: Partial<DemoSettings>) =>
      fetcher<DemoSettings>("/settings", jsonInit(body, "PATCH")),
  }
}

export const demoApi = createDemoApi(request)
