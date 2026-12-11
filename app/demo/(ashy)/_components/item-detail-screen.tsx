"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { PauseIcon, PencilIcon, PlayIcon, Trash2Icon } from "lucide-react"

import { demoApi } from "@/app/demo/_lib/api"
import { demoEntities } from "@/app/demo/_lib/entities"
import { ITEM_STATUS } from "@/app/demo/_lib/filters"
import type {
  ItemEvent,
  RoutingRule,
  WorkspaceItem,
} from "@/app/demo/_lib/store"
import { CappedList } from "@/components/kit/capped-list"
import { CodeEditor } from "@/components/kit/code-editor"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { CopyButton } from "@/components/kit/copy-button"
import { SetCrumb } from "@/components/kit/crumbs"
import { Definition, DefinitionList } from "@/components/kit/definition"
import { Disclosure } from "@/components/kit/disclosure"
import { Facts } from "@/components/kit/facts"
import { KeyValueGrid } from "@/components/kit/key-value-grid"
import { CardStack, MainAside } from "@/components/kit/layout"
import { LinkButton } from "@/components/kit/link-button"
import { Meter, MeterStack } from "@/components/kit/meter"
import { PageHeader, Section } from "@/components/kit/page-header"
import { SecretField } from "@/components/kit/secret-field"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { toastUndo } from "@/components/kit/undo-toast"
import { Avatar, AvatarBadge, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item"
import { Separator } from "@/components/ui/separator"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"
import { describeError } from "@/lib/api"
import { DASH, decimal, formatNumber, plural, withUnit } from "@/lib/format"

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

/**
 * Strictly read-only View screen (`/demo/items/[id]`) with exact 3-card
 * section parity to `ItemFormScreen` (SKILL.md §3):
 * 1. General & ownership
 * 2. Runtime & scheduling
 * 3. Credentials & JSON policy (read-only SecretField + read-only CodeEditor)
 */
export function ItemDetailScreen({
  initial,
  relatedRules = [],
}: {
  initial: WorkspaceItem
  relatedRules?: RoutingRule[]
}) {
  const router = useRouter()
  const [item, setItem] = useState(initial)
  const [busy, setBusy] = useState<"pause" | "delete" | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  async function togglePause() {
    setBusy("pause")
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
      setBusy(null)
    }
  }

  async function remove() {
    setBusy("delete")
    try {
      await demoApi.deleteItem(item.id)
      toastUndo({
        title: `Deleted ${item.name}`,
        onUndo: async () => {
          await demoApi.restoreItem(item.id)
          router.push(`/demo/items/${item.id}`)
        },
      })
      router.replace("/demo/items")
    } finally {
      setBusy(null)
    }
  }

  const eventCount = item.events.length

  return (
    <div className="grid gap-6">
      <SetCrumb segment={item.id} label={item.name} />
      <PageHeader
        title={item.name}
        mono
        back={{ href: "/demo/items", label: "Items" }}
        meta={
          <>
            <StatusBadge look={statusOf(ITEM_STATUS, item.status)} />
            <Tag>{item.category}</Tag>
            <CopyButton value={item.name} label="name" size="icon-xs" />
          </>
        }
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={busy !== null}
              focusableWhenDisabled
              aria-busy={busy === "pause" || undefined}
              onClick={() => void togglePause()}
            >
              {busy === "pause" ? (
                <>
                  <Spinner data-icon="inline-start" aria-hidden />
                  {item.status === "paused" ? "Resuming..." : "Pausing..."}
                </>
              ) : item.status === "paused" ? (
                <>
                  <PlayIcon data-icon="inline-start" aria-hidden />
                  Resume
                </>
              ) : (
                <>
                  <PauseIcon data-icon="inline-start" aria-hidden />
                  Pause
                </>
              )}
            </Button>
            <LinkButton href={`/demo/items/${item.id}/edit`} variant="default">
              <PencilIcon data-icon="inline-start" aria-hidden />
              Edit
            </LinkButton>
            <Button
              type="button"
              variant="destructive"
              disabled={busy !== null}
              focusableWhenDisabled
              aria-busy={busy === "delete" || undefined}
              onClick={() => setConfirmDelete(true)}
            >
              {busy === "delete" ? (
                <Spinner data-icon="inline-start" aria-hidden />
              ) : (
                <Trash2Icon data-icon="inline-start" aria-hidden />
              )}
              Delete
            </Button>
          </>
        }
      />

      <CardStack>
        <Facts
          items={[
            {
              label: "Throughput",
              value: `${formatNumber(item.throughput)}/min`,
            },
            {
              label: "p95 latency",
              value: withUnit(item.latencyMs, "ms"),
            },
            { label: "Error rate", value: `${decimal(item.errorRate, 2)}%` },
            {
              label: "Updated",
              value: <Time iso={item.updatedAt} mode="ago" />,
            },
          ]}
        />

        <MainAside
          width="sm"
          label="Item metadata"
          aside={
            <Card>
              <CardHeader>
                <CardTitle as="h2">Metadata</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4">
                <DefinitionList columns={1}>
                  <Definition
                    label="ID"
                    valueClassName="font-mono whitespace-nowrap"
                  >
                    {item.id}
                  </Definition>
                  <Definition label="Owner">
                    <span className="inline-flex items-center gap-2">
                      <Avatar size="sm">
                        <AvatarFallback>
                          {initials(item.owner)}
                        </AvatarFallback>
                      </Avatar>
                      <span>{item.owner}</span>
                    </span>
                  </Definition>
                  <Definition label="Created">
                    <Time iso={item.createdAt} />
                  </Definition>
                </DefinitionList>

                <Separator />

                <MeterStack>
                  <Meter
                    variant="inline"
                    label="CPU"
                    value={item.cpuPct}
                    max={100}
                    warnAt={0.75}
                  />
                  <Meter
                    variant="inline"
                    label="Memory"
                    value={item.memPct}
                    max={100}
                    warnAt={0.8}
                  />
                </MeterStack>

                {relatedRules.length > 0 ? (
                  <>
                    <Separator />
                    <div className="grid gap-2">
                      <span className="text-xs leading-4 text-muted-foreground">
                        Attached rules
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {relatedRules.map((rule) => (
                          <demoEntities.Chip
                            key={rule.id}
                            to={{ kind: "rule", id: rule.id }}
                          >
                            {rule.name}
                          </demoEntities.Chip>
                        ))}
                      </div>
                    </div>
                  </>
                ) : null}
              </CardContent>
            </Card>
          }
        >
          <CardStack>
            {/* Card 1: General (Name/Category live in header, Owner in aside) */}
            <Card>
              <CardHeader>
                <CardTitle as="h2">General</CardTitle>
              </CardHeader>
              <CardContent>
                <DefinitionList columns={2}>
                  <Definition label="Tags" span>
                    {item.tags.length ? (
                      <div className="flex flex-wrap gap-1.5">
                        {item.tags.map((tag) => (
                          <Tag key={tag}>{tag}</Tag>
                        ))}
                      </div>
                    ) : (
                      DASH
                    )}
                  </Definition>
                  <Definition label="Description" span>
                    {item.description || DASH}
                  </Definition>
                </DefinitionList>
              </CardContent>
            </Card>

            {/* Card 2: Runtime & scheduling (matches ItemFormScreen Card 2) */}
            <Card>
              <CardHeader>
                <CardTitle as="h2">Runtime &amp; scheduling</CardTitle>
              </CardHeader>
              <CardContent>
                <DefinitionList columns={2}>
                  <Definition label="Concurrency" valueClassName="tabular-nums">
                    {plural(item.concurrency, "worker")}
                  </Definition>
                  <Definition label="Timeout" valueClassName="tabular-nums">
                    {withUnit(item.timeoutMs, "ms")}
                  </Definition>
                  <Definition label="Sample rate">
                    <Meter
                      variant="inline"
                      label="Rate"
                      value={item.sampleRate}
                      max={100}
                      className="max-w-44"
                    />
                  </Definition>
                  <Definition label="Auto-retry">
                    {item.autoRetry ? "Enabled" : "Disabled"}
                  </Definition>
                  <Definition label="Maintenance date">
                    <Time iso={item.maintenanceDate} />
                  </Definition>
                  <Definition label="Next run (UTC)">
                    <Time iso={item.nextRunAt} />
                  </Definition>
                </DefinitionList>
              </CardContent>
            </Card>

            {/* Card 3: Credentials & JSON policy (strictly read-only in View mode) */}
            <Card>
              <CardHeader>
                <CardTitle as="h2">Credentials &amp; JSON policy</CardTitle>
                <CardAction>
                  <CopyButton
                    value={item.policyJson}
                    label="JSON policy"
                    text="Copy JSON"
                    variant="outline"
                    size="sm"
                  />
                </CardAction>
              </CardHeader>
              <CardContent className="grid gap-4">
                <div className="grid gap-1.5">
                  <span className="text-xs leading-4 text-muted-foreground">
                    Webhook secret
                  </span>
                  <SecretField
                    id="view-webhook-secret"
                    label="Webhook secret"
                    value={item.webhookSecret}
                  />
                </div>
                <div className="grid gap-1.5">
                  <span className="text-xs leading-4 text-muted-foreground">
                    Routing policy (read-only)
                  </span>
                  <CodeEditor
                    label="Routing policy"
                    language="json"
                    readOnly
                    minHeight="10rem"
                    value={item.policyJson}
                  />
                </div>
                <Disclosure summary="Runtime labels & checksums" meta="4 keys">
                  <KeyValueGrid
                    order={["recordId", "category", "autoRetry", "checksum"]}
                    labels={{
                      recordId: "Record ID",
                      category: "Category",
                      autoRetry: "Auto-retry",
                      checksum: "Checksum",
                    }}
                    values={{
                      recordId: item.id,
                      category: item.category,
                      autoRetry: item.autoRetry,
                      checksum: `sha256:9d4f2c8b7a1e305f6a82d1c4e9b703a5f2d8e1c6b4a907d3${item.id.slice(-3)}`,
                    }}
                  />
                </Disclosure>
              </CardContent>
            </Card>

            <Section
              title="Recent activity"
              note={plural(eventCount, "event")}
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
                      <ItemTitle>{ev.summary}</ItemTitle>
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
          </CardStack>
        </MainAside>
      </CardStack>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete ${item.name}?`}
        description={
          relatedRules.length > 0
            ? `This removes the item from active workspace views and affects ${plural(relatedRules.length, "attached routing rule")} (${relatedRules.map((r) => r.name).join(", ")}).`
            : "This removes the item from active workspace views."
        }
        typeToConfirm={relatedRules.length > 0 ? item.name : undefined}
        action="Delete"
        destructive
        onConfirm={remove}
      />
    </div>
  )
}
