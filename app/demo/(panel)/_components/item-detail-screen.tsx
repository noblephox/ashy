"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { PauseIcon, PencilIcon, PlayIcon, Trash2Icon } from "lucide-react"

import { CappedList } from "@/components/kit/capped-list"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { SetCrumb } from "@/components/kit/crumbs"
import { Definition, DefinitionList } from "@/components/kit/definition"
import { Facts } from "@/components/kit/facts"
import { MainAside } from "@/components/kit/layout"
import { LinkButton } from "@/components/kit/link-button"
import { PageHeader, Section } from "@/components/kit/page-header"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { toastUndo } from "@/components/kit/undo-toast"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "@/components/ui/toast"
import { describeError } from "@/lib/api"
import { demoApi } from "@/lib/demo-api"
import { ITEM_STATUS } from "@/lib/demo-filters"
import type { ItemEvent, WorkspaceItem } from "@/lib/demo-store"
import { formatNumber } from "@/lib/format"

export function ItemDetailScreen({ initial }: { initial: WorkspaceItem }) {
  const router = useRouter()
  const [item, setItem] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  async function togglePause() {
    setBusy(true)
    try {
      const next =
        item.status === "paused"
          ? await demoApi.resumeItem(item.id)
          : await demoApi.pauseItem(item.id)
      setItem(next)
      toast.add({
        title:
          next.status === "paused"
            ? `Paused ${next.name}`
            : `Resumed ${next.name}`,
        type: "success",
      })
    } catch (err) {
      toast.add({
        title: "Action failed",
        description: describeError(err),
        type: "error",
      })
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    try {
      await demoApi.deleteItem(item.id)
      setConfirmDelete(false)
      toastUndo({
        title: `Deleted ${item.name}`,
        onUndo: async () => {
          await demoApi.restoreItem(item.id)
          router.push(`/demo/items/${item.id}`)
        },
      })
      router.push("/demo/items")
    } catch (err) {
      toast.add({
        title: "Delete failed",
        description: describeError(err),
        type: "error",
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-8">
      <SetCrumb segment={item.id} label={item.name} />
      <PageHeader
        title={item.name}
        mono
        description={item.description}
        back={{ href: "/demo/items", label: "Items" }}
        status={<StatusBadge look={statusOf(ITEM_STATUS, item.status)} />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => void togglePause()}
            >
              {item.status === "paused" ? (
                <>
                  <PlayIcon aria-hidden />
                  Resume
                </>
              ) : (
                <>
                  <PauseIcon aria-hidden />
                  Pause
                </>
              )}
            </Button>
            <LinkButton
              href={`/demo/items/${item.id}/edit`}
              variant="outline"
              size="sm"
            >
              <PencilIcon aria-hidden />
              Edit
            </LinkButton>
            <Button
              variant="destructive"
              size="sm"
              disabled={busy}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2Icon aria-hidden />
              Delete
            </Button>
          </div>
        }
      />

      <Facts
        items={[
          {
            label: "Status",
            value: <StatusBadge look={statusOf(ITEM_STATUS, item.status)} />,
          },
          {
            label: "Throughput",
            value: `${formatNumber(item.throughput)}/min`,
          },
          { label: "p95 latency", value: `${formatNumber(item.latencyMs)} ms` },
          { label: "Error rate", value: `${item.errorRate}%` },
          { label: "Updated", value: <Time iso={item.updatedAt} mode="ago" /> },
        ]}
      />

      <MainAside
        aside={
          <Card>
            <CardHeader>
              <CardTitle>Metadata</CardTitle>
            </CardHeader>
            <CardContent>
              <DefinitionList>
                <Definition label="ID" valueClassName="font-mono">
                  {item.id}
                </Definition>
                <Definition label="Category">
                  <Tag>{item.category}</Tag>
                </Definition>
                <Definition label="Owner">{item.owner}</Definition>
                <Definition label="Tags">
                  {item.tags.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {item.tags.map((tag) => (
                        <Tag key={tag}>{tag}</Tag>
                      ))}
                    </div>
                  ) : (
                    "—"
                  )}
                </Definition>
                <Definition label="Created">
                  <Time iso={item.createdAt} />
                </Definition>
              </DefinitionList>
            </CardContent>
          </Card>
        }
      >
        <Section
          title="Recent activity"
          description={`${item.events.length} events`}
        >
          <CappedList<ItemEvent>
            items={item.events}
            cap={5}
            noun="events"
            getKey={(ev) => ev.id}
            aria-label="Recent events"
            renderItem={(ev) => (
              <div className="flex items-start justify-between gap-4 px-4 py-3">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm">{ev.summary}</p>
                  <p className="text-xs text-muted-foreground">by {ev.actor}</p>
                </div>
                <Time
                  iso={ev.at}
                  mode="ago"
                  className="shrink-0 text-xs text-muted-foreground"
                />
              </div>
            )}
          />
        </Section>
      </MainAside>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete ${item.name}?`}
        description="This removes the item from active workspace views."
        action="Delete"
        destructive
        onConfirm={remove}
      />
    </div>
  )
}
