"use client"

import { LayersIcon, PlusIcon } from "lucide-react"

import { previewOnly } from "@/components/docs/preview-only"
import { ListTable, type ListColumn } from "@/components/kit/list-table"
import {
  EmptyState,
  ErrorState,
  LoadingState,
  NoMatches,
  PageSkeleton,
} from "@/components/kit/states"
import { Button } from "@/components/ui/button"

export function EmptyExample() {
  return (
    <EmptyState
      icon={LayersIcon}
      title="No items created yet"
      description="Create an item and its sync activity starts showing up here within minutes."
      action={
        <Button onClick={previewOnly}>
          <PlusIcon data-icon="inline-start" aria-hidden />
          New item
        </Button>
      }
    />
  )
}

/** Nothing could load: the full box. */
export function ErrorExample() {
  return (
    <ErrorState
      what="records"
      message="502 from the workspace API: upstream timed out."
      onRetry={previewOnly}
    />
  )
}

/** A refresh failed and the last data is still on screen: one line, on a page at its foot. */
export function StaleErrorExample() {
  return (
    <ErrorState
      stale
      what="records"
      message="502 from the workspace API: upstream timed out."
      onRetry={previewOnly}
    />
  )
}

export function SkeletonExample() {
  return <PageSkeleton rows={4} delay={0} />
}

export function LoadingExample() {
  return <LoadingState label="Loading history..." />
}

type RecordRow = { id: string; name: string }

const RECORD_COLUMNS: ListColumn<RecordRow>[] = [
  { id: "name", header: "Record", cell: (record) => record.name },
]

/** Filters hid every row: the table's own empty row, centred, no header. */
export function NoMatchesExample() {
  return (
    <ListTable
      label="Records"
      columns={RECORD_COLUMNS}
      rows={[]}
      getRowId={(record) => record.id}
      empty={<NoMatches what="records" />}
    />
  )
}
