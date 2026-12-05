"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { PauseIcon, PencilIcon, PlayIcon, Trash2Icon } from "lucide-react"

import { CappedList } from "@/components/kit/capped-list"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { CopyButton } from "@/components/kit/copy-button"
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
import { Avatar, AvatarBadge, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item"
import { toast } from "@/components/ui/toast"
import { describeError } from "@/lib/api"
import { demoApi } from "@/lib/demo-api"
import { ITEM_STATUS } from "@/lib/demo-filters"
import type { ItemEvent, WorkspaceItem } from "@/lib/demo-store"
import { formatNumber } from "@/lib/format"

const EVENT_DOT: Record<ItemEvent["kind"], string> = {
  ok: "bg-ok",
  info: "bg-info",
  warn: "bg-warn",
  danger: "bg-destructive",
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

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

  const eventCount = item.events.length

  return (
    <div className="grid gap-8">
      <SetCrumb segment={item.id} label={item.name} />
      <PageHeader
        title={item.name}
        mono
        back={{ href: "/demo/items", label: "Items" }}
        meta={
          <>
            <CopyButton value={item.name} label="name" size="icon-xs" />
            <StatusBadge look={statusOf(ITEM_STATUS, item.status)} />
            <Tag>{item.category}</Tag>
          </>
        }
        actions={
          <>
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
          </>
        }
      />

      <Facts
        items={[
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
              <DefinitionList columns={1}>
                <Definition label="ID" valueClassName="font-mono">
                  {item.id}
                </Definition>
                <Definition label="Category">
                  <Tag>{item.category}</Tag>
                </Definition>
                <Definition label="Owner">
                  <span className="inline-flex items-center gap-2">
                    <Avatar size="sm">
                      <AvatarFallback>{initials(item.owner)}</AvatarFallback>
                    </Avatar>
                    <span>{item.owner}</span>
                  </span>
                </Definition>
                <Definition label="Tags" span>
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
          description={`${formatNumber(eventCount)} ${eventCount === 1 ? "event" : "events"}`}
        >
          <CappedList<ItemEvent>
            items={item.events}
            cap={5}
            noun="events"
            getKey={(ev) => ev.id}
            aria-label="Recent events"
            renderItem={(ev) => (
              <Item size="sm" className="rounded-none border-0 px-4 py-3">
                <ItemMedia>
                  <Avatar size="sm">
                    <AvatarFallback>{initials(ev.actor)}</AvatarFallback>
                    <AvatarBadge
                      aria-hidden
                      className={EVENT_DOT[ev.kind]}
                    />
                  </Avatar>
                </ItemMedia>
                <ItemContent className="min-w-0">
                  <ItemTitle className="font-normal">{ev.summary}</ItemTitle>
                  <ItemDescription className="text-xs">
                    by {ev.actor}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Time
                    iso={ev.at}
                    mode="ago"
                    className="shrink-0 text-xs text-muted-foreground"
                  />
                </ItemActions>
              </Item>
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
