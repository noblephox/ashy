/**
 * Deterministic in-memory store for the generic Workspace demo (`/demo`).
 * Fixed reference clock (`DEMO_NOW`) guarantees SSR and client hydration agree.
 */

import { DEFAULT_OPERATOR_NAME } from "@/lib/panel-meta"

export const DEMO_NOW = "2026-12-05T12:00:00.000Z"
const NOW_MS = Date.parse(DEMO_NOW)

export type ItemStatus = "active" | "degraded" | "paused" | "failed"
export type ItemCategory = "billing" | "catalog" | "sync" | "webhook"

export const ITEM_CATEGORIES: readonly ItemCategory[] = [
  "billing",
  "catalog",
  "sync",
  "webhook",
]

export const ITEM_OWNERS = [
  "Elena Vance",
  "Marcus Chen",
  "Priya Nair",
  "Tomasz Kowalski",
  "Amina Okafor",
] as const

export const ITEM_TAGS = [
  "priority",
  "scheduled",
  "audited",
  "canary",
  "self-healing",
  "rate-limited",
] as const

export type ItemEvent = {
  id: string
  at: string
  kind: "info" | "warn" | "danger" | "ok"
  summary: string
  actor: string
}

export type WorkspaceItem = {
  id: string
  name: string
  status: ItemStatus
  category: ItemCategory
  owner: string
  throughput: number
  latencyMs: number
  errorRate: number
  tags: string[]
  description: string
  updatedAt: string
  createdAt: string
  events: ItemEvent[]
}

export type DemoNotification = {
  id: string
  title: string
  detail: string
  tone: "ok" | "info" | "warn" | "danger"
  at: string
  href?: string
  read: boolean
}

export type DemoSettings = {
  workspaceName: string
  refreshIntervalSec: number
  retentionDays: number
  alertWebhook: string
  digestEnabled: boolean
  strictValidation: boolean
  defaultCategory: ItemCategory
}

export type OverviewPayload = {
  now: string
  totals: {
    all: number
    active: number
    degraded: number
    paused: number
    failed: number
    attention: number
  }
  byCategory: Array<{ category: ItemCategory; label: string; count: number }>
  attention: WorkspaceItem[]
  throughputSeries: Array<{ at: string; value: number }>
  unreadNotifications: number
}

const NAMES = [
  "invoice-dispatcher",
  "tax-reconciler",
  "sku-indexer",
  "price-normalizer",
  "inventory-mirror",
  "order-webhook",
  "refund-ledger",
  "media-transcoder",
  "search-hydrator",
  "export-bundler",
  "quota-tracker",
  "audit-archiver",
  "billing-rollup",
  "catalog-diff",
  "partner-feed",
  "event-fanout",
  "metric-compactor",
  "alert-router",
  "token-rotator",
  "schema-validator",
  "batch-importer",
  "report-builder",
  "cache-warmer",
  "digest-mailer",
  "currency-sync",
  "locale-packer",
  "tag-classifier",
  "usage-aggregator",
  "webhook-retry",
  "settlement-check",
  "asset-pruner",
  "snapshot-runner",
  "feed-sanitizer",
  "session-sweeper",
  "rule-evaluator",
  "cost-estimator",
  "label-generator",
  "policy-checker",
  "archive-verifier",
  "delta-publisher",
  "queue-balancer",
  "receipt-signer",
  "index-rebuilder",
  "rate-limiter",
  "contract-sync",
  "health-sampler",
  "metric-exporter",
  "payload-router",
] as const

const STATUS_CYCLE: readonly ItemStatus[] = [
  "active",
  "active",
  "active",
  "active",
  "active",
  "degraded",
  "paused",
  "active",
  "active",
  "failed",
  "active",
  "degraded",
]

function isoAgo(minutes: number): string {
  return new Date(NOW_MS - minutes * 60_000).toISOString()
}

const CATEGORY_CYCLE: readonly ItemCategory[] = [
  "sync",
  "catalog",
  "billing",
  "sync",
  "catalog",
  "webhook",
  "sync",
  "billing",
  "catalog",
  "sync",
  "webhook",
  "billing",
]

function seedItems(): WorkspaceItem[] {
  return NAMES.map((name, i) => {
    const status = STATUS_CYCLE[i % STATUS_CYCLE.length]
    const category = CATEGORY_CYCLE[i % CATEGORY_CYCLE.length]
    const owner = ITEM_OWNERS[i % ITEM_OWNERS.length]
    const tags = [
      ITEM_TAGS[i % ITEM_TAGS.length],
      ...(i % 3 === 0 ? [ITEM_TAGS[(i + 2) % ITEM_TAGS.length]] : []),
    ]
    const latencyMs =
      status === "failed"
        ? 820 + (i % 7) * 45
        : status === "degraded"
          ? 340 + (i % 5) * 38
          : 42 + (i % 11) * 14
    const throughput = status === "paused" ? 0 : 120 + ((i * 73) % 1450)
    const errorRate =
      status === "failed"
        ? 14.2 + (i % 5)
        : status === "degraded"
          ? 2.4 + (i % 4) * 0.6
          : (i % 4) * 0.05

    return {
      id: `item-${String(i + 1).padStart(3, "0")}`,
      name,
      status,
      category,
      owner,
      throughput,
      latencyMs,
      errorRate: Number(errorRate.toFixed(2)),
      tags,
      description: `Managed ${category} pipeline owned by ${owner}. Processes scheduled and event-driven batches with automatic retries.`,
      updatedAt: isoAgo(8 + i * 17),
      createdAt: isoAgo(60 * 24 * (14 + (i % 45))),
      events: [
        {
          id: `ev-${i}-1`,
          at: isoAgo(8 + i * 17),
          kind:
            status === "failed"
              ? "danger"
              : status === "degraded"
                ? "warn"
                : "ok",
          summary:
            status === "failed"
              ? "Batch execution failed after 3 retries (upstream 503)."
              : status === "degraded"
                ? "p95 latency exceeded 300ms threshold for 10m."
                : status === "paused"
                  ? "Paused manually before maintenance window."
                  : "Completed scheduled checkpoint with zero dropped records.",
          actor: owner,
        },
        {
          id: `ev-${i}-2`,
          at: isoAgo(180 + i * 23),
          kind: "info",
          summary: "Configuration checksum verified.",
          actor: "system",
        },
        {
          id: `ev-${i}-3`,
          at: isoAgo(640 + i * 31),
          kind: "ok",
          summary: "Promoted revision v2.4 to active.",
          actor: ITEM_OWNERS[(i + 1) % ITEM_OWNERS.length],
        },
      ],
    }
  })
}

function seedNotifications(items: WorkspaceItem[]): DemoNotification[] {
  const failed = items.find((item) => item.status === "failed")
  const degraded = items.find((item) => item.status === "degraded")
  return [
    {
      id: "n-1",
      title: `${failed?.name ?? "export-bundler"} failed 3 consecutive runs`,
      detail: "Upstream returned 503 during scheduled batch sync.",
      tone: "danger",
      at: isoAgo(12),
      href: failed ? `/demo/items/${failed.id}` : "/demo/items",
      read: false,
    },
    {
      id: "n-2",
      title: `Elevated latency on ${degraded?.name ?? "order-webhook"}`,
      detail: "p95 response time crossed 350ms over the last 15 minutes.",
      tone: "warn",
      at: isoAgo(44),
      href: degraded ? `/demo/items/${degraded.id}` : "/demo/items",
      read: false,
    },
    {
      id: "n-3",
      title: "Weekly retention archive verified",
      detail: "All 30-day audit logs passed integrity checks.",
      tone: "ok",
      at: isoAgo(210),
      href: "/demo/settings",
      read: true,
    },
  ]
}

const DEFAULT_SETTINGS: DemoSettings = {
  workspaceName: "Workspace",
  refreshIntervalSec: 30,
  retentionDays: 90,
  alertWebhook: "https://hooks.example.internal/ops-alerts",
  digestEnabled: true,
  strictValidation: true,
  defaultCategory: "sync",
}

export const DEMO_THROUGHPUT_SERIES: ReadonlyArray<{
  at: string
  value: number
}> = Array.from({ length: 24 }, (_, idx) => {
  const hourAgo = 23 - idx
  const wave = Math.sin(idx * 0.45) * 420 + Math.cos(idx * 0.9) * 180
  return {
    at: new Date(NOW_MS - hourAgo * 3_600_000).toISOString(),
    value: Math.round(1650 + wave + (idx % 3) * 65),
  }
})

type DemoStoreState = {
  items: WorkspaceItem[]
  deleted: Map<string, WorkspaceItem>
  notifications: DemoNotification[]
  settings: DemoSettings
  seq: number
}

const MAX_ITEMS = 200
const MAX_DELETED = 50
const MAX_EVENTS = 50

const STORE_KEY = Symbol.for("noblephox.panel.demo-store")

function getStore(): DemoStoreState {
  const g = globalThis as Record<symbol, DemoStoreState | undefined>
  if (!g[STORE_KEY]) {
    const items = seedItems()
    g[STORE_KEY] = {
      items,
      deleted: new Map(),
      notifications: seedNotifications(items),
      settings: { ...DEFAULT_SETTINGS },
      seq: items.length + 1,
    }
  }
  return g[STORE_KEY]
}

export function resetDemoStore() {
  const g = globalThis as Record<symbol, DemoStoreState | undefined>
  delete g[STORE_KEY]
}

export function getOverview(): OverviewPayload {
  const store = getStore()
  const counts = { active: 0, degraded: 0, paused: 0, failed: 0 }
  const catMap = new Map<ItemCategory, number>(
    ITEM_CATEGORIES.map((c) => [c, 0])
  )
  for (const item of store.items) {
    counts[item.status] += 1
    catMap.set(item.category, (catMap.get(item.category) ?? 0) + 1)
  }
  const attention = store.items
    .filter((i) => i.status === "failed" || i.status === "degraded")
    .sort((a, b) => (a.status === "failed" ? -1 : b.status === "failed" ? 1 : 0))

  return {
    now: DEMO_NOW,
    totals: {
      all: store.items.length,
      ...counts,
      attention: counts.failed + counts.degraded,
    },
    byCategory: ITEM_CATEGORIES.map((category) => ({
      category,
      label: category[0].toUpperCase() + category.slice(1),
      count: catMap.get(category) ?? 0,
    })),
    attention,
    throughputSeries: [...DEMO_THROUGHPUT_SERIES],
    unreadNotifications: store.notifications.filter((n) => !n.read).length,
  }
}

export type ListItemsQuery = {
  q?: string
  status?: string
  category?: string
  owner?: string
  attention?: boolean
  sort?: string
  dir?: "asc" | "desc"
  page?: number
  pageSize?: number
}

export type ListItemsResponse = {
  items: WorkspaceItem[]
  total: number
  page: number
  pageSize: number
  facets: {
    status: Record<ItemStatus, number>
    category: Record<ItemCategory, number>
  }
}

export function listItems(query: ListItemsQuery = {}): ListItemsResponse {
  const store = getStore()
  const q = query.q?.trim().toLowerCase() ?? ""
  const statuses = query.status
    ? query.status.split(",").filter(Boolean)
    : []
  const categories = query.category
    ? query.category.split(",").filter(Boolean)
    : []

  const filtered = store.items.filter((item) => {
    if (query.attention && item.status !== "failed" && item.status !== "degraded") {
      return false
    }
    if (statuses.length && !statuses.includes(item.status)) return false
    if (categories.length && !categories.includes(item.category)) return false
    if (query.owner && item.owner !== query.owner) return false
    if (q) {
      const hay = `${item.name} ${item.id} ${item.owner} ${item.category} ${item.tags.join(" ")}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })

  const statusFacets: Record<ItemStatus, number> = {
    active: 0,
    degraded: 0,
    paused: 0,
    failed: 0,
  }
  const categoryFacets: Record<ItemCategory, number> = {
    billing: 0,
    catalog: 0,
    sync: 0,
    webhook: 0,
  }
  for (const item of store.items) {
    statusFacets[item.status] += 1
    categoryFacets[item.category] += 1
  }

  const dir = query.dir === "desc" ? -1 : 1
  const sorted = [...filtered].sort((a, b) => {
    switch (query.sort) {
      case "throughput":
        return (a.throughput - b.throughput) * dir
      case "latencyMs":
        return (a.latencyMs - b.latencyMs) * dir
      case "status":
        return a.status.localeCompare(b.status) * dir
      case "updatedAt":
        return a.updatedAt.localeCompare(b.updatedAt) * dir
      case "name":
      default:
        return a.name.localeCompare(b.name) * dir
    }
  })

  const pageSize = Math.min(Math.max(query.pageSize ?? 15, 5), 100)
  const page = Math.max(query.page ?? 1, 1)
  const start = (page - 1) * pageSize
  return {
    items: sorted.slice(start, start + pageSize),
    total: sorted.length,
    page,
    pageSize,
    facets: { status: statusFacets, category: categoryFacets },
  }
}

export function getItem(id: string): WorkspaceItem | undefined {
  return getStore().items.find((item) => item.id === id || item.name === id)
}

export type ValidationIssue = { field: string; message: string }

function validateItemInput(
  input: Partial<WorkspaceItem>,
  excludeId?: string
): ValidationIssue[] {
  const store = getStore()
  const issues: ValidationIssue[] = []
  const name = input.name?.trim() ?? ""
  if (!name) {
    issues.push({ field: "name", message: "Name is required." })
  } else if (!/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(name)) {
    issues.push({
      field: "name",
      message: "Use 3–50 lowercase letters, digits, or hyphens.",
    })
  } else if (
    store.items.some((item) => item.name === name && item.id !== excludeId)
  ) {
    issues.push({
      field: "name",
      message: `An item named "${name}" already exists.`,
    })
  }

  if (
    !input.category ||
    !ITEM_CATEGORIES.includes(input.category as ItemCategory)
  ) {
    issues.push({ field: "category", message: "Select a valid category." })
  }
  if (!input.owner?.trim()) {
    issues.push({ field: "owner", message: "Owner is required." })
  }
  return issues
}

export function createItem(
  input: Partial<WorkspaceItem>
): { ok: true; item: WorkspaceItem } | { ok: false; issues: ValidationIssue[] } {
  const issues = validateItemInput(input)
  if (issues.length) return { ok: false, issues }

  const store = getStore()
  const id = `item-${String(store.seq++).padStart(3, "0")}`
  const now = new Date().toISOString()
  const item: WorkspaceItem = {
    id,
    name: input.name!.trim(),
    status: "active",
    category: input.category as ItemCategory,
    owner: input.owner!.trim(),
    throughput: 250,
    latencyMs: 64,
    errorRate: 0,
    tags: Array.isArray(input.tags) ? input.tags.filter(Boolean) : [],
    description: input.description?.trim() ?? "",
    createdAt: now,
    updatedAt: now,
    events: [
      {
        id: `ev-${id}-init`,
        at: now,
        kind: "ok",
        summary: "Item created and activated.",
        actor: input.owner!.trim(),
      },
    ],
  }
  store.items.unshift(item)
  if (store.items.length > MAX_ITEMS) store.items.length = MAX_ITEMS
  return { ok: true, item }
}

export function updateItem(
  id: string,
  input: Partial<WorkspaceItem>
):
  | { ok: true; item: WorkspaceItem }
  | { ok: false; notFound?: true; issues?: ValidationIssue[] } {
  const store = getStore()
  const idx = store.items.findIndex((item) => item.id === id)
  if (idx === -1) return { ok: false, notFound: true }
  const existing = store.items[idx]
  const merged = { ...existing, ...input }
  const issues = validateItemInput(merged, id)
  if (issues.length) return { ok: false, issues }

  const now = new Date().toISOString()
  const updated: WorkspaceItem = {
    ...existing,
    name: merged.name.trim(),
    category: merged.category,
    owner: merged.owner.trim(),
    tags: Array.isArray(merged.tags) ? merged.tags.filter(Boolean) : existing.tags,
    description: merged.description?.trim() ?? "",
    updatedAt: now,
    events: [
      {
        id: `ev-${id}-${Date.now()}`,
        at: now,
        kind: "info" as const,
        summary: "Configuration updated.",
        actor: merged.owner.trim(),
      },
      ...existing.events,
    ].slice(0, MAX_EVENTS),
  }
  store.items[idx] = updated
  return { ok: true, item: updated }
}

export function transitionItem(
  id: string,
  action: "pause" | "resume" | "delete" | "restore",
  actor: string = DEFAULT_OPERATOR_NAME
): { ok: true; item: WorkspaceItem } | { ok: false; status: number; message: string } {
  const store = getStore()
  if (action === "restore") {
    const restored = store.deleted.get(id)
    if (!restored) {
      return { ok: false, status: 404, message: "Item is no longer recoverable." }
    }
    store.deleted.delete(id)
    store.items.unshift(restored)
    if (store.items.length > MAX_ITEMS) store.items.length = MAX_ITEMS
    return { ok: true, item: restored }
  }

  const idx = store.items.findIndex((item) => item.id === id)
  if (idx === -1) return { ok: false, status: 404, message: "Item not found." }
  const item = store.items[idx]

  if (action === "delete") {
    store.items.splice(idx, 1)
    store.deleted.delete(item.id)
    store.deleted.set(item.id, item)
    if (store.deleted.size > MAX_DELETED) {
      const oldest = store.deleted.keys().next().value
      if (oldest !== undefined) store.deleted.delete(oldest)
    }
    return { ok: true, item }
  }

  const nextStatus: ItemStatus = action === "pause" ? "paused" : "active"
  const now = new Date().toISOString()
  const updated: WorkspaceItem = {
    ...item,
    status: nextStatus,
    throughput: nextStatus === "paused" ? 0 : Math.max(item.throughput, 280),
    updatedAt: now,
    events: [
      {
        id: `ev-${id}-${Date.now()}`,
        at: now,
        kind: (nextStatus === "active" ? "ok" : "info") as ItemEvent["kind"],
        summary:
          nextStatus === "paused"
            ? `Paused by ${actor}.`
            : "Resumed and serving traffic.",
        actor,
      },
      ...item.events,
    ].slice(0, MAX_EVENTS),
  }
  store.items[idx] = updated
  return { ok: true, item: updated }
}

export function bulkActionItems(
  ids: string[],
  action: "pause" | "resume" | "delete",
  actor: string = DEFAULT_OPERATOR_NAME
): {
  succeeded: string[]
  failed: Array<{ id: string; reason: string }>
} {
  const succeeded: string[] = []
  const failed: Array<{ id: string; reason: string }> = []
  for (const id of ids) {
    const existing = getItem(id)
    if (!existing) {
      failed.push({ id, reason: "Item no longer exists." })
      continue
    }
    if (action === "pause" && existing.status === "paused") {
      failed.push({ id, reason: "Already paused." })
      continue
    }
    const res = transitionItem(id, action, actor)
    if (res.ok) succeeded.push(id)
    else failed.push({ id, reason: res.message })
  }
  return { succeeded, failed }
}

export function listNotifications(): DemoNotification[] {
  return [...getStore().notifications]
}

export function markNotificationsRead(
  id?: string,
  read = true
): DemoNotification[] {
  const store = getStore()
  store.notifications = store.notifications.map((n) =>
    !id || n.id === id ? { ...n, read } : n
  )
  return [...store.notifications]
}

export function getSettings(): DemoSettings {
  return { ...getStore().settings }
}

export function updateSettings(
  input: Partial<DemoSettings>
): { ok: true; settings: DemoSettings } | { ok: false; issues: ValidationIssue[] } {
  const store = getStore()
  const next = { ...store.settings, ...input }
  const issues: ValidationIssue[] = []

  if (!next.workspaceName.trim()) {
    issues.push({
      field: "workspaceName",
      message: "Workspace name is required.",
    })
  }
  if (
    !Number.isFinite(next.refreshIntervalSec) ||
    next.refreshIntervalSec < 5 ||
    next.refreshIntervalSec > 3600
  ) {
    issues.push({
      field: "refreshIntervalSec",
      message: "Refresh interval must be between 5 and 3600 seconds.",
    })
  }
  if (
    !Number.isFinite(next.retentionDays) ||
    next.retentionDays < 7 ||
    next.retentionDays > 365
  ) {
    issues.push({
      field: "retentionDays",
      message: "Retention must be between 7 and 365 days.",
    })
  }
  if (
    next.alertWebhook.trim() &&
    !/^https?:\/\/\S+$/i.test(next.alertWebhook.trim())
  ) {
    issues.push({
      field: "alertWebhook",
      message: "Webhook URL must start with http:// or https://.",
    })
  }

  if (issues.length) return { ok: false, issues }
  store.settings = {
    ...next,
    workspaceName: next.workspaceName.trim(),
    alertWebhook: next.alertWebhook.trim(),
  }
  return { ok: true, settings: { ...store.settings } }
}
