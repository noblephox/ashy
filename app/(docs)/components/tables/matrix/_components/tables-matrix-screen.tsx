"use client"

import { useMemo, useState } from "react"
import {
  CopyIcon,
  FolderIcon,
  PauseIcon,
  PencilIcon,
  Trash2Icon,
  UserIcon,
} from "lucide-react"

import { BulkButton } from "@/components/kit/bulk-bar"
import { DataTable, type Columns } from "@/components/kit/data-table"
import { defineEntities } from "@/components/kit/entity-chip"
import { MainAside } from "@/components/kit/layout"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { Meter, MeterStack } from "@/components/kit/meter"
import { OverflowList } from "@/components/kit/overflow-list"
import { PageHeader, Section } from "@/components/kit/page-header"
import { RowMenu, rowMenuOpeners } from "@/components/kit/row-menu"
import { Segmented } from "@/components/kit/segmented"
import { NoMatches } from "@/components/kit/states"
import {
  StatusBadge,
  defineStatuses,
  statusOf,
} from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { VirtualTable } from "@/components/kit/virtual-table"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useRowSelection } from "@/hooks/use-row-selection"
import { DEMO_NOW } from "@/lib/demo-store"
import { formatNumber } from "@/lib/format"

const MATRIX_STATUS = defineStatuses({
  ok: { label: "OK", tone: "ok" },
  degraded: { label: "Degraded", tone: "warn" },
  failed: { label: "Failed", tone: "danger" },
  paused: { label: "Paused", tone: "neutral" },
})

const entities = defineEntities({
  service: {
    icon: FolderIcon,
    href: (s: { slug: string }) => `/demo/items/${s.slug}`,
    mono: true,
  },
  owner: {
    icon: UserIcon,
    href: (u: { id: string }) => `/demo/items?owner=${u.id}`,
  },
})

type StressRow = {
  id: string
  shortId: string
  name: string
  endpoint: string
  status: keyof typeof MATRIX_STATUS
  cpu: number
  mem: number
  owner: string
  ownerId: string
  tags: string[]
  rps: number
  updatedAt: string
}

const BASE_MS = Date.parse(DEMO_NOW)
const isoOffset = (minsAgo: number) =>
  new Date(BASE_MS - minsAgo * 60_000).toISOString()

const STRESS_ROWS: StressRow[] = [
  {
    id: "item-001",
    shortId: "ID",
    name: "Catalog Search Indexer",
    endpoint:
      "https://hooks.internal.example/v2/webhooks/delivery/9f8e7d6c5b4a3210",
    status: "ok",
    cpu: 64,
    mem: 72,
    owner: "Elena Vance",
    ownerId: "elena",
    tags: ["search", "primary", "eu-west", "v4"],
    rps: 0,
    updatedAt: isoOffset(2),
  },
  {
    id: "item-002",
    shortId: "0",
    name: "Mobile Crash Symbolicator",
    endpoint:
      "pg_live_8a2f_query_reconciliation_batch_worker_with_unspaced_identifier_60ch",
    status: "degraded",
    cpu: 91,
    mem: 86,
    owner: "Marcus Chen",
    ownerId: "marcus",
    tags: ["mobile", "symbols", "gpu"],
    rps: 14_820,
    updatedAt: isoOffset(18),
  },
  {
    id: "item-003",
    shortId: "3",
    name: "pg_live_8a2f_query",
    endpoint: "a7f3c910-4b2e-4f19-9d62-1c8e5a7b9034",
    status: "failed",
    cpu: 18,
    mem: 94,
    owner: "Priya Nair",
    ownerId: "priya",
    tags: ["postgres", "replication", "critical", "dr"],
    rps: 312,
    updatedAt: isoOffset(65),
  },
  {
    id: "item-004",
    shortId: "OK",
    name: "Multi-region Billing Reconciliation Pipeline & Invoice PDF Generator",
    endpoint: "https://api.internal.example/v3/billing/invoices/export",
    status: "ok",
    cpu: 47,
    mem: 51,
    owner: "Amina Okafor",
    ownerId: "amina",
    tags: ["billing", "pdf"],
    rps: 2_490,
    updatedAt: isoOffset(180),
  },
  {
    id: "item-005",
    shortId: "99",
    name: "Audit Digest Archiver (nightly snapshot compactor)",
    endpoint: "svc_audit_compactor_nightly_parquet_v2",
    status: "paused",
    cpu: 5,
    mem: 22,
    owner: "Tomasz Kowalski",
    ownerId: "tomasz",
    tags: ["audit", "archive", "cold-storage"],
    rps: 42,
    updatedAt: isoOffset(420),
  },
]

type VirtualRow = {
  id: string
  name: string
  slug: string
  status: keyof typeof MATRIX_STATUS
  rps: number
  updatedAt: string
}

const VIRTUAL_ROWS: VirtualRow[] = Array.from({ length: 1_200 }, (_, i) => {
  const sample = STRESS_ROWS[i % STRESS_ROWS.length]
  return {
    id: `v-${String(i + 1).padStart(4, "0")}`,
    name: `${sample.name} #${i + 1}`,
    slug: sample.endpoint,
    status: sample.status,
    rps: (i * 37) % 19_000,
    updatedAt: isoOffset((i % 720) + 1),
  }
})

export function TablesMatrixScreen() {
  const [listMode, setListMode] = useState<
    "normal" | "multiline" | "empty" | "loading" | "refreshing"
  >("normal")
  const [asideWidth, setAsideWidth] = useState<"sm" | "md" | "lg">("md")
  const [sort, setSort] = useState("-rps")
  const [lastOpened, setLastOpened] = useState<string | null>(null)
  const [contextRowId, setContextRowId] = useState<string | null>(null)

  const fullSelection = useRowSelection({
    rowIds: STRESS_ROWS.map((r) => r.id),
  })
  const asideSelection = useRowSelection({
    rowIds: STRESS_ROWS.map((r) => r.id),
  })

  const listColumns = useMemo<ListColumn<StressRow>[]>(
    () => [
      {
        id: "name",
        header: "Service",
        sort: "name",
        hideable: false,
        priority: 1,
        wrap: "clamp-2",
        cell: (row) => (
          <div className="cell-line">
            <span className="min-w-0 font-medium">{row.name}</span>
            <Tag className="shrink-0">{row.shortId}</Tag>
          </div>
        ),
      },
      {
        id: "status",
        header: "Status",
        sort: "status",
        priority: 1,
        width: "w-24",
        cell: (row) => (
          <StatusBadge look={statusOf(MATRIX_STATUS, row.status)} />
        ),
      },
      {
        id: "util",
        header: "Utilization",
        priority: 2,
        width: "w-36",
        cell: (row) => (
          <MeterStack>
            <Meter
              variant="inline"
              label="CPU"
              value={row.cpu}
              max={100}
              warnAt={0.85}
            />
            <Meter
              variant="inline"
              label="Mem"
              value={row.mem}
              max={100}
              warnAt={0.85}
            />
          </MeterStack>
        ),
      },
      {
        id: "endpoint",
        header: "Endpoint / Slug",
        priority: 3,
        width: "w-44",
        wrap: "truncate",
        cell: (row) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.endpoint}
          </span>
        ),
      },
      {
        id: "owner",
        header: "Owner",
        priority: 4,
        width: "w-32",
        cell: (row) => (
          <entities.Chip to={{ kind: "owner", id: row.ownerId }}>
            {row.owner}
          </entities.Chip>
        ),
      },
      {
        id: "tags",
        header: "Tags",
        priority: 4,
        width: "w-40",
        cell: (row) => (
          <OverflowList noun="tags" lines={1} max={2}>
            {row.tags.map((t) => (
              <Tag key={t}>{t}</Tag>
            ))}
          </OverflowList>
        ),
      },
      {
        id: "rps",
        header: "Req/s",
        align: "end",
        sort: "rps",
        sortFirst: "desc",
        priority: 2,
        width: "w-24",
        cell: (row) => formatNumber(row.rps),
      },
      {
        id: "updatedAt",
        header: "Updated",
        align: "end",
        sort: "updatedAt",
        sortFirst: "desc",
        priority: 3,
        width: "w-24",
        cell: (row) => (
          <Time
            iso={row.updatedAt}
            mode="ago"
            className="text-muted-foreground"
          />
        ),
      },
      {
        id: "actions",
        header: "",
        align: "end",
        hideable: false,
        priority: 1,
        width: "w-11",
        cellKind: "menu",
        cell: (row) => (
          <RowMenu
            label={`Actions for ${row.name}`}
            items={[
              {
                label: "Inspect",
                icon: PencilIcon,
                onSelect: () => setLastOpened(row.id),
              },
              {
                label: "Copy endpoint",
                icon: CopyIcon,
                onSelect: () => setLastOpened(`copy:${row.id}`),
              },
              {
                label: "Pause",
                icon: PauseIcon,
                destructive: "dialog",
                onSelect: () => setLastOpened(`pause:${row.id}`),
              },
            ]}
          />
        ),
      },
    ],
    []
  )

  const dataColumns = useMemo<Columns<StressRow>>(
    () => [
      {
        accessorKey: "name",
        header: "Service",
        meta: { hideable: false, priority: 1, wrap: "clamp-2" },
        cell: ({ row }) => (
          <div className="cell-line">
            <span className="min-w-0 font-medium">{row.original.name}</span>
            <Tag className="shrink-0">{row.original.shortId}</Tag>
          </div>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        meta: { priority: 1, width: "w-24" },
        cell: ({ row }) => (
          <StatusBadge look={statusOf(MATRIX_STATUS, row.original.status)} />
        ),
      },
      {
        accessorKey: "endpoint",
        header: "Endpoint",
        meta: { priority: 2, width: "w-44", wrap: "truncate" },
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.endpoint}
          </span>
        ),
      },
      {
        accessorKey: "rps",
        header: "Req/s",
        meta: { align: "end", priority: 2, width: "w-24" },
        cell: ({ row }) => formatNumber(row.original.rps),
      },
      {
        accessorKey: "owner",
        header: "Owner",
        meta: { priority: 3, width: "w-28", wrap: "truncate" },
        cell: ({ row }) => (
          <span className="text-muted-foreground">{row.original.owner}</span>
        ),
      },
      {
        id: "actions",
        header: "",
        enableSorting: false,
        meta: {
          align: "end",
          hideable: false,
          priority: 1,
          width: "w-11",
          cellKind: "menu",
        },
        cell: ({ row }) => (
          <RowMenu
            label={`Actions for ${row.original.name}`}
            open={contextRowId === row.original.id}
            onOpenChange={(next) =>
              setContextRowId(next ? row.original.id : null)
            }
            items={[
              {
                label: "Inspect",
                icon: PencilIcon,
                onSelect: () => setLastOpened(row.original.id),
              },
              {
                label: "Delete",
                icon: Trash2Icon,
                destructive: "dialog",
                onSelect: () => setLastOpened(`delete:${row.original.id}`),
              },
            ]}
          />
        ),
      },
    ],
    [contextRowId]
  )

  const virtualColumns = useMemo<Columns<VirtualRow>>(
    () => [
      {
        accessorKey: "name",
        header: "Service",
        meta: { hideable: false, priority: 1, wrap: "truncate" },
        cell: ({ row }) => (
          <span className="font-medium">{row.original.name}</span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        meta: { priority: 1, width: "w-24" },
        cell: ({ row }) => (
          <StatusBadge look={statusOf(MATRIX_STATUS, row.original.status)} />
        ),
      },
      {
        accessorKey: "slug",
        header: "Endpoint / Slug",
        meta: { priority: 2, width: "w-48", wrap: "truncate" },
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.slug}
          </span>
        ),
      },
      {
        accessorKey: "rps",
        header: "Req/s",
        meta: { align: "end", priority: 2, width: "w-24" },
        cell: ({ row }) => formatNumber(row.original.rps),
      },
      {
        accessorKey: "updatedAt",
        header: "Updated",
        meta: { align: "end", priority: 3, width: "w-24" },
        cell: ({ row }) => (
          <Time
            iso={row.original.updatedAt}
            mode="ago"
            className="text-muted-foreground"
          />
        ),
      },
    ],
    []
  )

  const activeRows =
    listMode === "empty" || listMode === "loading" ? [] : STRESS_ROWS
  const isLoading = listMode === "loading" || listMode === "refreshing"

  return (
    <div className="grid gap-8">
      <PageHeader
        title="Table Layout Matrix"
        description="Stress fixture covering ListTable, DataTable, and VirtualTable across container contexts, cell shapes, and Select Mode."
        actions={
          lastOpened ? (
            <span
              data-slot="matrix-last-opened"
              className="font-mono text-xs text-muted-foreground"
            >
              Opened: {lastOpened}
            </span>
          ) : null
        }
      />

      {/* Context 1: Full-width PAGE_CONTAINER ListTable */}
      <Section
        id="matrix-full-list"
        title="Full-width ListTable (Select Mode + Compound Cells)"
        actions={
          <Segmented
            label="List state"
            value={listMode}
            onChange={(v) =>
              setListMode(
                v as "normal" | "multiline" | "empty" | "loading" | "refreshing"
              )
            }
            options={[
              { value: "normal", label: "Normal" },
              { value: "multiline", label: "Multiline" },
              { value: "empty", label: "Empty" },
              { value: "loading", label: "Loading" },
              { value: "refreshing", label: "Refreshing" },
            ]}
          />
        }
      >
        <ListTable
          id="matrix-full-list-table"
          label="Full-width stress services"
          columns={listColumns}
          rows={activeRows}
          getRowId={(r) => r.id}
          rowHref={(r) => `/demo/items/${r.id}`}
          rowLabel={(r) => `Open ${r.name}`}
          sort={sort}
          onSortChange={setSort}
          loading={isLoading}
          multiline={listMode === "multiline"}
          columnsKey="matrix-full-list-v1"
          selection={fullSelection}
          selectLabel={(r) => `Select ${r.name}`}
          bulkActions={(ids) => (
            <BulkButton onClick={() => setLastOpened(`bulk:${ids.length}`)}>
              Restart ({ids.length})
            </BulkButton>
          )}
          empty={<NoMatches what="services" />}
          mobileRow={(row) => (
            <div className="grid min-w-0 gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-medium">{row.name}</span>
                <StatusBadge look={statusOf(MATRIX_STATUS, row.status)} />
              </div>
              <span className="truncate font-mono text-xs text-muted-foreground">
                {row.endpoint}
              </span>
            </div>
          )}
        />
      </Section>

      {/* Context 2: MainAside (sm/md/lg) + nested Tabs */}
      <Section
        id="matrix-main-aside"
        title="MainAside + Nested Tabs"
        actions={
          <Segmented
            label="Aside width"
            value={asideWidth}
            onChange={(v) => setAsideWidth(v as "sm" | "md" | "lg")}
            options={[
              { value: "sm", label: "sm" },
              { value: "md", label: "md" },
              { value: "lg", label: "lg" },
            ]}
          />
        }
      >
        <MainAside
          width={asideWidth}
          label="Metadata"
          aside={
            <Card>
              <CardHeader>
                <CardTitle>Metadata</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2 text-sm text-muted-foreground">
                <p>Sticky aside ({asideWidth}) constraining the main column.</p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setLastOpened("aside-action")}
                >
                  Trigger aside check
                </Button>
              </CardContent>
            </Card>
          }
        >
          <Tabs defaultValue="aside-list">
            <TabsList>
              <TabsTrigger value="aside-list">ListTable (onRowOpen)</TabsTrigger>
              <TabsTrigger value="aside-data">DataTable</TabsTrigger>
            </TabsList>
            <TabsContent value="aside-list">
              <ListTable
                id="matrix-aside-list-table"
                label="MainAside ListTable"
                columns={listColumns}
                rows={STRESS_ROWS}
                getRowId={(r) => r.id}
                onRowOpen={(r) => setLastOpened(`drawer:${r.id}`)}
                rowLabel={(r) => `Inspect ${r.name}`}
                selection={asideSelection}
                selectLabel={(r) => `Select ${r.name}`}
                bulkActions={(ids) => (
                  <BulkButton onClick={() => setLastOpened(`aside-bulk:${ids.length}`)}>
                    Drain ({ids.length})
                  </BulkButton>
                )}
                empty={<NoMatches what="services" />}
              />
            </TabsContent>
            <TabsContent value="aside-data">
              <DataTable
                id="matrix-aside-data-table"
                label="MainAside DataTable"
                columns={dataColumns}
                data={STRESS_ROWS}
                getRowId={(r) => r.id}
                onRowOpen={(r) => setLastOpened(`data-drawer:${r.id}`)}
                rowLabel={(r) => `Inspect ${r.name}`}
                columnsKey="matrix-aside-data-v1"
                empty={<NoMatches what="services" />}
              />
            </TabsContent>
          </Tabs>
        </MainAside>
      </Section>

      {/* Context 3: Standalone Card DataTable & Full-width Card Tabs VirtualTable */}
      <Section id="matrix-card-virtual" title="Card DataTable & VirtualTable (1,200 rows)">
        <Card>
          <CardHeader>
            <CardTitle>Standalone Card · DataTable</CardTitle>
          </CardHeader>
          <CardContent>
            <DataTable
              id="matrix-card-data-table"
              label="Card DataTable"
              columns={dataColumns}
              data={STRESS_ROWS}
              getRowId={(r) => r.id}
              rowHref={(r) => `/demo/items/${r.id}`}
              rowLabel={(r) => `Open ${r.name}`}
              rowEvents={(r) => rowMenuOpeners(() => setContextRowId(r.id))}
              columnsKey="matrix-card-data-v1"
              empty={<NoMatches what="services" />}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Card Tabs · VirtualTable (1,200 rows)</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="virtual">
              <TabsList>
                <TabsTrigger value="virtual">VirtualTable (1,200)</TabsTrigger>
                <TabsTrigger value="summary">Summary</TabsTrigger>
              </TabsList>
              <TabsContent value="virtual">
                <VirtualTable
                  label="Virtualized stress services"
                  columns={virtualColumns}
                  data={VIRTUAL_ROWS}
                  getRowId={(r) => r.id}
                  onRowOpen={(r) => setLastOpened(`virtual:${r.id}`)}
                  rowLabel={(r) => `Inspect ${r.name}`}
                  height={360}
                  columnsKey="matrix-virtual-v1"
                  empty={<NoMatches what="services" />}
                />
              </TabsContent>
              <TabsContent value="summary">
                <p className="text-sm text-muted-foreground">
                  1,200 rows rendered through @tanstack/react-virtual with
                  container-aware column priorities and sticky header alignment.
                </p>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </Section>
    </div>
  )
}
