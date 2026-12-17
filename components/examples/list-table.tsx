"use client"

import { useMemo, useState } from "react"

import { ListTable, type ListColumn } from "@/components/kit/list-table"
import { NameLine } from "@/components/kit/name-line"
import {
  DEFAULT_PAGE_SIZE_OPTIONS,
  PageSizeSelect,
  Pager,
} from "@/components/kit/pager"
import { NoMatches } from "@/components/kit/states"
import { StatusBadge, defineStatuses } from "@/components/kit/status-badge"
import { Time } from "@/components/kit/time"
import { clampServerPage } from "@/hooks/use-server-table-state"
import { dur, num } from "@/lib/format"

type Job = {
  id: string
  name: string
  state: "done" | "failed" | "running"
  started: string
  seconds: number
}

const JOB_STATES = defineStatuses({
  done: { tone: "ok", label: "done" },
  failed: { tone: "danger", label: "failed" },
  running: { tone: "info", label: "running", busy: true },
})

const JOB_NAMES = [
  "nightly-backup",
  "catalogue-sync",
  "invoice-export",
  "cleanup",
  "ledger-rollup",
  "search-reindex",
  "webhook-drain",
  "quota-snapshot",
] as const

const JOB_CYCLE: Job["state"][] = ["running", "failed", "done", "done", "done", "done"]

const JOBS: Job[] = Array.from({ length: 24 }, (_, index) => {
  const baseMs = Date.parse("2026-11-18T10:02:00Z")
  const started = new Date(baseMs - index * 32 * 60_000).toISOString()
  return {
    id: `j${24 - index}`,
    name: JOB_NAMES[index % JOB_NAMES.length],
    state: JOB_CYCLE[index % JOB_CYCLE.length],
    started,
    seconds: 35 + ((index * 197) % 1140),
  }
})

const columns: ListColumn<Job>[] = [
  {
    id: "name",
    header: "Job",
    hideable: false,
    priority: 1,
    cell: (job) => <NameLine mono>{job.name}</NameLine>,
  },
  {
    id: "state",
    header: "State",
    priority: 1,
    width: "fit",
    cell: (job) => <StatusBadge look={JOB_STATES[job.state]} />,
  },
  {
    id: "started",
    header: "Started",
    sort: "started",
    sortFirst: "desc",
    priority: 1,
    width: "fit",
    cell: (job) => <Time iso={job.started} />,
  },
  {
    id: "took",
    header: "Took",
    align: "end",
    priority: 2,
    width: "fit",
    cell: (job) => dur(job.seconds),
  },
]

/**
 * Primary server-paged table pattern: numbered `Pager` (jumpable, keyboard
 * arrows, scroll-anchored) paired with `PageSizeSelect` (`DEFAULT_PAGE_SIZE_OPTIONS`).
 * Production screens wire `useServerTableState` + `useSearchState` so URL and
 * cookie preferences stay in sync; use `useCursorPager` only for unbounded
 * cursor-only APIs without total page counts.
 */
export function ListTableExample() {
  const [sort, setSort] = useState("-started")
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const ordered = useMemo(
    () => (sort === "started" ? [...JOBS].reverse() : JOBS),
    [sort]
  )
  const metrics = clampServerPage(ordered.length, page, pageSize)
  const slice = ordered.slice(metrics.offset, metrics.offset + pageSize)

  return (
    <ListTable
      label="Jobs"
      columns={columns}
      rows={slice}
      getRowId={(job) => job.id}
      rowHref={(job) => `#job-${job.id}`}
      rowLabel={(job) => `Open ${job.name}`}
      sort={sort}
      onSortChange={(next) => {
        setSort(next)
        setPage(1)
      }}
      empty={<NoMatches what="jobs" />}
      mobileRow={(job) => (
        <>
          <span className="flex min-w-0 items-center justify-between gap-2">
            <span translate="no" className="truncate font-mono font-medium">
              {job.name}
            </span>
            <StatusBadge look={JOB_STATES[job.state]} />
          </span>
          <span className="flex justify-between gap-2 text-xs text-muted-foreground">
            <Time iso={job.started} />
            <span className="tabular-nums">{dur(job.seconds)}</span>
          </span>
        </>
      )}
      pager={
        <Pager
          total={ordered.length}
          summary={`${num(ordered.length)} jobs`}
          page={metrics.page}
          pageSize={pageSize}
          totalPages={metrics.totalPages}
          offset={metrics.offset}
          count={slice.length}
          hasPrev={metrics.hasPrev}
          hasNext={metrics.hasNext}
          onPrev={() => setPage(metrics.page - 1)}
          onNext={() => setPage(metrics.page + 1)}
          onPageChange={setPage}
        />
      }
      rowsPerPage={
        <PageSizeSelect
          value={pageSize}
          options={DEFAULT_PAGE_SIZE_OPTIONS}
          onChange={(next) => {
            setPageSize(next)
            setPage(1)
          }}
        />
      }
    />
  )
}
