"use client"

import { useCallback, useMemo, useState } from "react"
import {
  BellOffIcon,
  BellRingIcon,
  EyeIcon,
  CircleDotIcon,
  FilterIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react"

import { demoApi } from "@/app/demo/_lib/api"
import { demoEntities } from "@/app/demo/_lib/entities"
import { RULE_STATUS } from "@/app/demo/_lib/filters"
import {
  RULE_TRIGGERS,
  type RoutingRule,
  type RuleStatus,
  type RuleTrigger,
} from "@/app/demo/_lib/store"
import { BulkButton, tableHome, useBulkRunner } from "@/components/kit/bulk-bar"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { CopyButton } from "@/components/kit/copy-button"
import { DataTable, type Columns } from "@/components/kit/data-table"
import { Definition, DefinitionList } from "@/components/kit/definition"
import { FilterBar, FilterField } from "@/components/kit/filter-bar"
import { KeyValueGrid } from "@/components/kit/key-value-grid"
import { MultiSelect } from "@/components/kit/multi-select"
import { NameLine } from "@/components/kit/name-line"
import { NumberField } from "@/components/kit/number-field"
import { PageHeader } from "@/components/kit/page-header"
import {
  RowMenu,
  rowMenuOpeners,
  type RowMenuItem,
} from "@/components/kit/row-menu"
import { SearchInput } from "@/components/kit/search-input"
import {
  SearchSelect,
  type SearchSelectOption,
} from "@/components/kit/search-select"
import { SelectField } from "@/components/kit/select-field"
import { NoMatches } from "@/components/kit/states"
import { StatusBadge, TONE_DOT, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldContent,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { toast } from "@/components/ui/toast"
import { useSearchState } from "@/hooks/use-search-state"
import { useRowSelection } from "@/hooks/use-row-selection"
import { describeError, fieldErrors } from "@/lib/api"
import { formatNumber } from "@/lib/format"
import { offPageNote } from "@/lib/selection"

const TRIGGER_OPTIONS = RULE_TRIGGERS.map((t) => ({
  value: t,
  label: t[0].toUpperCase() + t.slice(1),
}))

/**
 * Simple-entity client-paged table (`/demo/rules`).
 * Demonstrates the complementary half of SKILL.md §4:
 * - No dedicated full-page detail route -> uses `DataTable` + `RowMenu` +
 *   whole-row right-click (`rowEvents={rowMenuOpeners(...)}`) + compact
 *   non-scrolling `Sheet` quick inspector + compact non-scrolling `Dialog` editor.
 */
export function RulesScreen({
  initialRules,
  targetItems,
  initialInspectId,
}: {
  initialRules: RoutingRule[]
  targetItems: SearchSelectOption[]
  initialInspectId: string | null
}) {
  const [rules, setRules] = useState<RoutingRule[]>(initialRules)
  // Filters live in the URL, so reload, Back and a shared link keep them.
  const [params, setParams] = useSearchState({ q: "", status: "", trigger: "" })
  const q = params.q
  const statuses = useMemo(
    () => (params.status ? (params.status.split(",") as RuleStatus[]) : []),
    [params.status]
  )
  const trigger = params.trigger
  const setQ = (next: string) => setParams({ q: next })
  const setStatuses = (next: RuleStatus[]) =>
    setParams({ status: next.join(",") })
  const setTrigger = (next: string) => setParams({ trigger: next })
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null)
  const [confirmBulkDelete, setConfirmBulkDelete] = useState<{
    ids: readonly string[]
    offPage: readonly string[]
  } | null>(null)

  // Keep last inspected rule mounted while `sheetOpen` is false so Sheet exit
  // animation finishes smoothly (SKILL.md §5 #6).
  const initialInspect = initialInspectId
    ? (initialRules.find((r) => r.id === initialInspectId) ?? null)
    : null
  const [inspected, setInspected] = useState<RoutingRule | null>(initialInspect)
  const [sheetOpen, setSheetOpen] = useState(Boolean(initialInspect))

  // Compact non-scrolling Create/Edit Dialog state.
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingRule, setEditingRule] = useState<RoutingRule | null>(null)
  const [draftName, setDraftName] = useState("")
  const [draftTrigger, setDraftTrigger] = useState<RuleTrigger>("threshold")
  const [draftTarget, setDraftTarget] = useState(targetItems[0]?.value ?? "")
  const [draftThreshold, setDraftThreshold] = useState<number | null>(350)
  const [draftChannel, setDraftChannel] = useState("#ops-alerts")
  const [draftEscalate, setDraftEscalate] = useState(false)
  const [draftErrors, setDraftErrors] = useState<Record<string, string>>({})
  const [savingRule, setSavingRule] = useState(false)

  const [confirmDelete, setConfirmDelete] = useState<RoutingRule | null>(null)

  const openCreate = () => {
    setEditingRule(null)
    setDraftName("")
    setDraftTrigger("threshold")
    setDraftTarget(targetItems[0]?.value ?? "")
    setDraftThreshold(350)
    setDraftChannel("#ops-alerts")
    setDraftEscalate(false)
    setDraftErrors({})
    setDialogOpen(true)
  }

  const openEdit = useCallback((rule: RoutingRule) => {
    setEditingRule(rule)
    setDraftName(rule.name)
    setDraftTrigger(rule.trigger)
    setDraftTarget(rule.targetItemId)
    setDraftThreshold(rule.thresholdMs)
    setDraftChannel(rule.channel)
    setDraftEscalate(rule.autoEscalate)
    setDraftErrors({})
    setDialogOpen(true)
  }, [])

  const openInspect = useCallback((rule: RoutingRule) => {
    setInspected(rule)
    setSheetOpen(true)
  }, [])

  const toggleRuleStatus = useCallback(async (rule: RoutingRule) => {
    const nextStatus: RuleStatus =
      rule.status === "enabled" ? "muted" : "enabled"
    try {
      const updated = await demoApi.updateRule(rule.id, { status: nextStatus })
      setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
      setInspected((prev) => (prev?.id === updated.id ? updated : prev))
      toast.add({
        title: `${updated.name} ${nextStatus}`,
        type: "success",
      })
    } catch (err) {
      toast.add({
        title: "Could not update rule",
        description: describeError(err),
        type: "error",
      })
    }
  }, [])

  const statusCounts = useMemo(() => {
    const counts: Record<RuleStatus, number> = {
      enabled: 0,
      muted: 0,
      draft: 0,
    }
    for (const r of rules) counts[r.status] += 1
    return counts
  }, [rules])

  const filtered = useMemo(() => {
    return rules.filter((r) => {
      if (statuses.length && !statuses.includes(r.status)) return false
      if (trigger && r.trigger !== trigger) return false
      return true
    })
  }, [rules, statuses, trigger])

  const filterKey = `${q}|${statuses.join(",")}|${trigger}`
  const selection = useRowSelection({
    rowIds: filtered.map((r) => r.id),
    resetKey: filterKey,
  })
  const bulk = useBulkRunner()

  const runBulk = useCallback(
    async (ids: readonly string[], action: "enable" | "mute" | "delete") => {
      if (!ids.length) return
      await bulk.run(action, async () => {
        try {
          if (action === "delete") {
            for (const id of ids) {
              await demoApi.deleteRule(id)
            }
            setRules((prev) => prev.filter((r) => !ids.includes(r.id)))
          } else {
            const nextStatus: RuleStatus =
              action === "enable" ? "enabled" : "muted"
            const updatedMap = new Map<string, RoutingRule>()
            for (const id of ids) {
              const u = await demoApi.updateRule(id, { status: nextStatus })
              updatedMap.set(u.id, u)
            }
            setRules((prev) => prev.map((r) => updatedMap.get(r.id) ?? r))
          }
          toast.add({
            title: `${ids.length} rule${ids.length === 1 ? "" : "s"} ${action === "delete" ? "deleted" : action === "enable" ? "enabled" : "muted"}`,
            type: "success",
          })
        } catch (err) {
          toast.add({
            title: `Could not ${action} selected rules`,
            description: describeError(err),
            type: "error",
          })
          throw err
        }
      })
    },
    [bulk]
  )

  const menuItemsFor = useCallback(
    (rule: RoutingRule): RowMenuItem[] => [
      {
        label: "Quick inspect",
        icon: EyeIcon,
        onSelect: () => openInspect(rule),
      },
      {
        label: "Edit rule",
        icon: PencilIcon,
        onSelect: () => openEdit(rule),
      },
      rule.status === "enabled"
        ? {
            label: "Mute",
            icon: BellOffIcon,
            onSelect: () => void toggleRuleStatus(rule),
          }
        : {
            label: "Enable",
            icon: BellRingIcon,
            onSelect: () => void toggleRuleStatus(rule),
          },
      {
        label: "Delete",
        icon: Trash2Icon,
        destructive: "dialog",
        onSelect: () => setConfirmDelete(rule),
      },
    ],
    [openEdit, openInspect, toggleRuleStatus]
  )

  const columns = useMemo<Columns<RoutingRule>>(
    () => [
      {
        accessorKey: "name",
        header: "Rule",
        meta: { hideable: false, priority: 1, wrap: "clamp-2" },
        cell: ({ row }) => (
          <NameLine mono wrap trailing={<Tag>{row.original.trigger}</Tag>}>
            {row.original.name}
          </NameLine>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        enableGlobalFilter: false,
        meta: { priority: 1, width: "w-24" },
        cell: ({ row }) => (
          <StatusBadge look={statusOf(RULE_STATUS, row.original.status)} />
        ),
      },
      {
        accessorKey: "targetItemName",
        header: "Target item",
        meta: { priority: 2, width: "w-48" },
        cell: ({ row }) => (
          <demoEntities.Chip
            to={{ kind: "item", id: row.original.targetItemId }}
          >
            {row.original.targetItemName}
          </demoEntities.Chip>
        ),
      },
      {
        accessorKey: "channel",
        header: "Channel",
        meta: { priority: 3, width: "w-32", wrap: "truncate" },
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.channel}
          </span>
        ),
      },
      {
        accessorKey: "thresholdMs",
        header: "Threshold",
        enableGlobalFilter: false,
        meta: { align: "end", priority: 3, width: "w-28" },
        cell: ({ row }) => `${formatNumber(row.original.thresholdMs)} ms`,
      },
      {
        accessorKey: "matches24h",
        header: "Matches (24h)",
        enableGlobalFilter: false,
        meta: { align: "end", priority: 2, width: "w-36" },
        cell: ({ row }) => formatNumber(row.original.matches24h),
      },
      {
        accessorKey: "updatedAt",
        header: "Updated",
        enableGlobalFilter: false,
        meta: { align: "end", priority: 4, width: "w-24" },
        cell: ({ row }) => (
          <Time
            iso={row.original.updatedAt}
            mode="ago"
            className="text-muted-foreground"
          />
        ),
      },
      {
        id: "actions",
        header: "",
        enableSorting: false,
        enableGlobalFilter: false,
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
            open={menuOpenId === row.original.id}
            onOpenChange={(open) =>
              setMenuOpenId(open ? row.original.id : null)
            }
            items={menuItemsFor(row.original)}
          />
        ),
      },
    ],
    [menuItemsFor, menuOpenId]
  )

  const activeFilters =
    (q ? 1 : 0) + (statuses.length ? 1 : 0) + (trigger ? 1 : 0)

  const resetFilters = () => {
    setParams({ q: "", status: "", trigger: "" })
  }

  async function saveRule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (draftThreshold === null) {
      setDraftErrors({
        thresholdMs: "Enter a threshold between 50 and 30,000 ms.",
      })
      return
    }
    setSavingRule(true)
    setDraftErrors({})
    try {
      const payload = {
        name: draftName,
        trigger: draftTrigger,
        targetItemId: draftTarget,
        thresholdMs: draftThreshold,
        channel: draftChannel,
        autoEscalate: draftEscalate,
      }
      if (editingRule) {
        const updated = await demoApi.updateRule(editingRule.id, payload)
        setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
        setInspected((prev) => (prev?.id === updated.id ? updated : prev))
        toast.add({ title: `Saved ${updated.name}`, type: "success" })
      } else {
        const created = await demoApi.createRule(payload)
        setRules((prev) => [created, ...prev])
        toast.add({ title: `Created ${created.name}`, type: "success" })
      }
      setDialogOpen(false)
    } catch (err) {
      const parsed = fieldErrors(err, ["name", "targetItemId", "thresholdMs"])
      if (parsed) setDraftErrors(parsed.fields)
      else
        toast.add({
          title: "Could not save rule",
          description: describeError(err),
          type: "error",
        })
    } finally {
      setSavingRule(false)
    }
  }

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Rules"
        actions={
          <Button type="button" variant="default" onClick={openCreate}>
            <PlusIcon aria-hidden />
            New rule
          </Button>
        }
      />

      <DataTable<RoutingRule>
        id="workspace-rules-table"
        label="Routing rules"
        columns={columns}
        data={filtered}
        globalFilter={q}
        filterKey={filterKey}
        urlState
        getRowId={(r) => r.id}
        rowEvents={(rule) =>
          rowMenuOpeners((open) => setMenuOpenId(open ? rule.id : null))
        }
        pageSize={10}
        columnsKey="demo-rules"
        filters={
          <FilterBar
            active={activeFilters}
            onClear={resetFilters}
            search={
              <SearchInput
                id="rules-search"
                aria-label="Search rules"
                value={q}
                onChange={setQ}
                placeholder="Search rules"
              />
            }
          >
            <FilterField
              id="rules-status"
              label="Status"
              active={statuses.length > 0}
              onClear={() => setStatuses([])}
            >
              <MultiSelect
                id="rules-status"
                labelledBy="rules-status-label"
                icon={<CircleDotIcon aria-hidden />}
                value={statuses}
                onChange={(next) => setStatuses(next as RuleStatus[])}
                options={(["enabled", "muted", "draft"] as const).map(
                  (status) => ({
                    value: status,
                    text: RULE_STATUS[status].label,
                    label: (
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span
                          className={`size-1.5 shrink-0 rounded-full ${TONE_DOT[RULE_STATUS[status].tone]}`}
                          aria-hidden
                        />
                        <span className="truncate">
                          {RULE_STATUS[status].label}
                        </span>
                      </span>
                    ),
                    count: statusCounts[status],
                  })
                )}
              />
            </FilterField>
            <FilterField
              id="rules-trigger"
              label="Trigger"
              active={Boolean(trigger)}
              onClear={() => setTrigger("")}
            >
              <SelectField
                id="rules-trigger"
                labelledBy="rules-trigger-label"
                icon={<FilterIcon aria-hidden />}
                value={trigger || null}
                onValueChange={(next) => setTrigger(next)}
                options={[...TRIGGER_OPTIONS]}
              />
            </FilterField>
          </FilterBar>
        }
        selection={selection}
        selectionNoun={{ one: "rule", other: "rules" }}
        bulkBusy={bulk.busy !== null}
        bulkActions={(ids, { offPage }) => (
          <>
            <BulkButton
              icon={<BellRingIcon data-icon="inline-start" aria-hidden />}
              busy={bulk.busy === "enable"}
              blocked={bulk.busy !== null && bulk.busy !== "enable"}
              onClick={() => void runBulk(ids, "enable")}
            >
              Enable
            </BulkButton>
            <BulkButton
              icon={<BellOffIcon data-icon="inline-start" aria-hidden />}
              busy={bulk.busy === "mute"}
              blocked={bulk.busy !== null && bulk.busy !== "mute"}
              onClick={() => void runBulk(ids, "mute")}
            >
              Mute
            </BulkButton>
            <BulkButton
              icon={<Trash2Icon data-icon="inline-start" aria-hidden />}
              destructive
              busy={bulk.busy === "delete"}
              blocked={bulk.busy !== null && bulk.busy !== "delete"}
              onClick={() => setConfirmBulkDelete({ ids, offPage })}
            >
              Delete
            </BulkButton>
          </>
        )}
        empty={<NoMatches what="rules" />}
      />

      {/* Compact, non-scrolling Sheet inspector (stays mounted during close) */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="font-mono">
              {inspected?.name ?? "Rule"}
            </SheetTitle>
            <SheetDescription>
              {inspected
                ? `${RULE_STATUS[inspected.status].label} · ${inspected.trigger} trigger`
                : "Rule details"}
            </SheetDescription>
          </SheetHeader>
          {inspected ? (
            <div className="grid gap-5 px-4 pb-6">
              <DefinitionList columns={1}>
                <Definition label="Status">
                  <StatusBadge look={statusOf(RULE_STATUS, inspected.status)} />
                </Definition>
                <Definition label="Target item">
                  <demoEntities.Chip
                    to={{ kind: "item", id: inspected.targetItemId }}
                  >
                    {inspected.targetItemName}
                  </demoEntities.Chip>
                </Definition>
                <Definition
                  label="Expression"
                  valueClassName="font-mono text-xs"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span>{inspected.expression}</span>
                    <CopyButton
                      value={inspected.expression}
                      label="expression"
                      size="icon-xs"
                    />
                  </span>
                </Definition>
              </DefinitionList>
              <KeyValueGrid
                values={{
                  channel: inspected.channel,
                  thresholdMs: `${formatNumber(inspected.thresholdMs)} ms`,
                  autoEscalate: inspected.autoEscalate,
                  matches24h: inspected.matches24h,
                  owner: inspected.owner,
                }}
              />
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setSheetOpen(false)
                    openEdit(inspected)
                  }}
                >
                  <PencilIcon data-icon="inline-start" aria-hidden />
                  Edit
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void toggleRuleStatus(inspected)}
                >
                  {inspected.status === "enabled" ? "Mute" : "Enable"}
                </Button>
              </div>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      {/* Compact, non-scrolling Dialog for creating / editing simple rules */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent size="default">
          <DialogHeader>
            <DialogTitle>
              {editingRule ? `Edit ${editingRule.name}` : "New routing rule"}
            </DialogTitle>
            <DialogDescription>
              Route alerts from a target item to an operational channel.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveRule} noValidate className="grid gap-4">
            <FieldGroup>
              <Field data-invalid={Boolean(draftErrors.name) || undefined}>
                <FieldLabel htmlFor="rule-name">Rule name</FieldLabel>
                <Input
                  id="rule-name"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="lowercase-rule-name"
                  className="font-mono"
                  aria-invalid={Boolean(draftErrors.name) || undefined}
                />
                {draftErrors.name ? (
                  <FieldError>{draftErrors.name}</FieldError>
                ) : null}
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="rule-trigger">Trigger</FieldLabel>
                  <SelectField
                    id="rule-trigger"
                    value={draftTrigger}
                    onValueChange={(next) =>
                      setDraftTrigger(next as RuleTrigger)
                    }
                    options={TRIGGER_OPTIONS}
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="rule-channel">Channel</FieldLabel>
                  <Input
                    id="rule-channel"
                    value={draftChannel}
                    onChange={(e) => setDraftChannel(e.target.value)}
                    placeholder="#channel"
                    className="font-mono"
                  />
                </Field>
              </div>

              <Field
                data-invalid={Boolean(draftErrors.targetItemId) || undefined}
              >
                <FieldLabel id="rule-target-label" htmlFor="rule-target">
                  Target item
                </FieldLabel>
                <SearchSelect
                  id="rule-target"
                  labelledBy="rule-target-label"
                  value={draftTarget}
                  onChange={setDraftTarget}
                  placeholder="Pick target item"
                  noun="items"
                  options={targetItems}
                />
              </Field>

              <Field
                data-invalid={Boolean(draftErrors.thresholdMs) || undefined}
              >
                <FieldLabel htmlFor="rule-threshold">Threshold</FieldLabel>
                <NumberField
                  id="rule-threshold"
                  value={draftThreshold}
                  onValueChange={setDraftThreshold}
                  min={50}
                  max={30_000}
                  step={50}
                  unit="ms"
                  invalid={Boolean(draftErrors.thresholdMs)}
                />
                {draftErrors.thresholdMs ? (
                  <FieldError>{draftErrors.thresholdMs}</FieldError>
                ) : null}
              </Field>

              <Field orientation="horizontal" className="items-center!">
                <FieldContent>
                  <FieldLabel htmlFor="rule-escalate">Auto-escalate</FieldLabel>
                </FieldContent>
                <Switch
                  id="rule-escalate"
                  checked={draftEscalate}
                  onCheckedChange={setDraftEscalate}
                />
              </Field>
            </FieldGroup>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingRule}>
                {savingRule
                  ? "Saving..."
                  : editingRule
                    ? "Save rule"
                    : "Create rule"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmDelete !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmDelete(null)
        }}
        returnFocus={() =>
          tableHome(document.getElementById("workspace-rules-table"))
        }
        title={confirmDelete ? `Delete ${confirmDelete.name}?` : "Delete rule?"}
        description="Alerts from this rule will stop immediately."
        action="Delete"
        destructive
        onConfirm={async () => {
          if (!confirmDelete) return
          const target = confirmDelete
          await demoApi.deleteRule(target.id)
          setRules((prev) => prev.filter((r) => r.id !== target.id))
          if (inspected?.id === target.id) setSheetOpen(false)
          setConfirmDelete(null)
          toast.add({ title: `Deleted ${target.name}`, type: "success" })
        }}
      />

      <ConfirmDialog
        open={confirmBulkDelete !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmBulkDelete(null)
        }}
        returnFocus={() =>
          tableHome(document.getElementById("workspace-rules-table"))
        }
        title={`Delete ${confirmBulkDelete?.ids.length ?? 0} selected rule${(confirmBulkDelete?.ids.length ?? 0) === 1 ? "" : "s"}?`}
        description={
          confirmBulkDelete && confirmBulkDelete.offPage.length > 0
            ? `Alerts from these rules will stop immediately. ${offPageNote(confirmBulkDelete.offPage)}`
            : "Alerts from these rules will stop immediately."
        }
        action="Delete selected"
        destructive
        onConfirm={async () => {
          const ids = confirmBulkDelete?.ids ?? []
          await runBulk(ids, "delete")
          setConfirmBulkDelete(null)
        }}
      />
    </div>
  )
}
