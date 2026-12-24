"use client"

import { useCallback, useMemo, useState } from "react"
import {
  BellOffIcon,
  BellRingIcon,
  CircleDotIcon,
  PencilIcon,
  PlusIcon,
  ShieldAlertIcon,
  Trash2Icon,
  ZapIcon,
} from "lucide-react"

import { demoApi } from "@/app/demo/_lib/api"
import { bulkResult, toastBulkDeleted } from "@/app/demo/_lib/bulk-result"
import { demoEntities } from "@/app/demo/_lib/entities"
import { RULE_STATUS } from "@/app/demo/_lib/filters"
import {
  putInPlace,
  RULE_TRIGGERS,
  type RoutingRule,
  type RuleStatus,
  type RuleTrigger,
} from "@/app/demo/_lib/store"
import { ActionButton } from "@/components/kit/action-button"
import { BulkButton, tableHome, useBulkRunner } from "@/components/kit/bulk-bar"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { CopyButton } from "@/components/kit/copy-button"
import { DataTable, type Columns } from "@/components/kit/data-table"
import { Definition, DefinitionList } from "@/components/kit/definition"
import { FilterBar, FilterField } from "@/components/kit/filter-bar"
import { DialogError, useFormErrors } from "@/components/kit/form-errors"
import { FieldRow } from "@/components/kit/form-layout"
import { LeaveGuardDialog, useCloseGuard } from "@/components/kit/leave-guard"
import { MultiSelect } from "@/components/kit/multi-select"
import { NameLine } from "@/components/kit/name-line"
import { NumberField } from "@/components/kit/number-field"
import { PageHeader } from "@/components/kit/page-header"
import { DEFAULT_PAGE_SIZE } from "@/components/kit/pager"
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
import { EmptyState, NoMatches } from "@/components/kit/states"
import {
  StatusBadge,
  statusOf,
  statusOptions,
} from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { toastUndo } from "@/components/kit/undo-toast"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { toast } from "@/components/ui/toast"
import { useActionBusy } from "@/hooks/use-pending-phase"
import { useSearchState } from "@/hooks/use-search-state"
import { useRowSelection } from "@/hooks/use-row-selection"
import { ApiError, describeError } from "@/lib/api"
import { facet, picksOf } from "@/lib/facets"
import { formatNumber, plural, withUnit } from "@/lib/format"
import { BigNumber } from "@/components/kit/stat"
import { withMinDuration } from "@/lib/min-duration"
import { confirmNames } from "@/lib/selection"
import { DEFAULT_SORT, sortOption } from "@/lib/sort-options"

const TRIGGER_OPTIONS = RULE_TRIGGERS.map((t) => ({
  value: t,
  label: t[0].toUpperCase() + t.slice(1),
}))

const RULE_SORT_OPTIONS = [
  DEFAULT_SORT,
  sortOption("name", "Rule"),
  sortOption("-name", "Rule"),
  sortOption("status", "Status"),
  sortOption("-status", "Status"),
  sortOption("targetItemName", "Target item"),
  sortOption("-targetItemName", "Target item"),
  sortOption("channel", "Channel"),
  sortOption("-channel", "Channel"),
  sortOption("-thresholdMs", "Threshold", "number"),
  sortOption("thresholdMs", "Threshold", "number"),
  sortOption("-matches24h", "Matches", "number"),
  sortOption("matches24h", "Matches", "number"),
  sortOption("-updatedAt", "Updated", "time"),
  sortOption("updatedAt", "Updated", "time"),
]

/** The rule form: what it edits (an emptied threshold is `null`). */
type RuleDraft = Pick<
  RoutingRule,
  "name" | "trigger" | "targetItemId" | "channel" | "autoEscalate"
> & { thresholdMs: number | null }

/** Its fields, as the form names them. */
const RULE_FIELDS: [keyof RuleDraft, string][] = [
  ["name", "Rule name"],
  ["trigger", "Trigger"],
  ["channel", "Channel"],
  ["targetItemId", "Target item"],
  ["thresholdMs", "Threshold"],
  ["autoEscalate", "Auto-escalate"],
]

/** What an existing rule's form opens with. */
const draftOf = (rule: RoutingRule): RuleDraft => ({
  name: rule.name,
  trigger: rule.trigger,
  targetItemId: rule.targetItemId,
  thresholdMs: rule.thresholdMs,
  channel: rule.channel,
  autoEscalate: rule.autoEscalate,
})

const newRule = (targetItems: SearchSelectOption[]): RuleDraft => ({
  name: "",
  trigger: "threshold",
  targetItemId: targetItems[0]?.value ?? "",
  thresholdMs: 350,
  channel: "#ops-alerts",
  autoEscalate: false,
})

/** Restores deleted rules, past a refused one. */
async function restoreRules(ids: readonly string[]) {
  const back: RoutingRule[] = []
  const failed: { reason: string }[] = []
  for (const id of ids) {
    try {
      back.push(await demoApi.restoreRule(id))
    } catch (err) {
      failed.push({ reason: describeError(err) })
      // No answer at all: the next one would wait as long.
      if (err instanceof ApiError && err.outcomeUnknown) break
    }
  }
  return { back, failed }
}

/** What the search looks at: the columns a rule is known by. */
function matchesSearch(rule: RoutingRule, q: string) {
  return [rule.name, rule.targetItemName, rule.channel].some((text) =>
    text.toLowerCase().includes(q.trim().toLowerCase())
  )
}

/**
 * Simple-entity client-paged table (`/demo/rules`).
 * Demonstrates the complementary half of SKILL.md §4:
 * - No dedicated full-page detail route -> uses `DataTable` + `RowMenu` +
 *   whole-row right-click (`rowEvents={rowMenuOpeners(...)}`) + one centred
 *   `Dialog`. A row opens it (`onRowOpen`) for that rule: what the rule is
 *   (status, matches, owner, expression) as read-only definitions above the
 *   form that edits it, Mute/Enable as the footer's secondary action. No side
 *   sheet: a record is previewed and edited in the same dialog.
 * - `?inspect=<id>` (entity links, reload, Back) opens that rule's dialog.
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
  const [params, setParams] = useSearchState({
    q: "",
    status: "",
    trigger: "",
    inspect: "",
  })
  const q = params.q.trim()
  const statuses = useMemo(() => picksOf(params.status), [params.status])
  const triggers = useMemo(() => picksOf(params.trigger), [params.trigger])
  const setQ = (next: string) => setParams({ q: next })
  const setStatuses = (next: string[]) => setParams({ status: next.join(",") })
  const setTriggers = (next: string[]) => setParams({ trigger: next.join(",") })
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null)
  const [confirmBulkDelete, setConfirmBulkDelete] = useState<{
    ids: readonly string[]
    names: readonly string[]
    /** How many of them are on other pages. */
    offPage: number
  } | null>(null)

  // `?inspect=<id>` opens that rule's dialog on first paint; `?inspect=new`
  // the empty one (⌘K "New rule").
  const initialRule = initialInspectId
    ? (initialRules.find((r) => r.id === initialInspectId) ?? null)
    : null

  // The one Create/Edit Dialog. The rule stays set while it closes, so the
  // exit transition keeps its content (SKILL.md §5 #6).
  const [dialogOpen, setDialogOpen] = useState(
    Boolean(initialRule) || initialInspectId === "new"
  )
  const [editingId, setEditingId] = useState<string | null>(
    initialRule?.id ?? null
  )
  // `saved`: what the form opened with, so it knows what has been changed.
  const [saved, setSaved] = useState<RuleDraft>(() =>
    initialRule ? draftOf(initialRule) : newRule(targetItems)
  )
  const [draft, setDraft] = useState<RuleDraft>(saved)
  // The rule as it is now (Mute/Enable from the dialog updates the list).
  const editingRule = editingId
    ? (rules.find((r) => r.id === editingId) ?? null)
    : null
  const showDialog = useCallback(
    (open: boolean) => {
      setDialogOpen(open)
      if (!open) setParams({ inspect: "" })
    },
    [setParams]
  )
  const saveAction = useActionBusy()
  const toggleAction = useActionBusy()
  const { formRef, errors, otherErrors, refuse, fail, clear, reset } =
    useFormErrors(["name", "channel", "targetItemId", "thresholdMs"])
  const set = <K extends keyof RuleDraft>(field: K, value: RuleDraft[K]) => {
    setDraft((prev) => ({ ...prev, [field]: value }))
    if (field in errors) clear(field as keyof typeof errors)
  }
  const changes = RULE_FIELDS.filter(
    ([field]) => draft[field] !== saved[field]
  ).map(([, label]) => label)
  const closeGuard = useCloseGuard({
    open: dialogOpen,
    onOpenChange: showDialog,
    dirty: changes.length > 0,
  })

  const [confirmDelete, setConfirmDelete] = useState<RoutingRule | null>(null)

  const openForm = useCallback(
    (rule: RoutingRule | null, from: RuleDraft) => {
      setEditingId(rule?.id ?? null)
      setSaved(from)
      setDraft(from)
      reset()
      setDialogOpen(true)
      setParams({ inspect: rule?.id ?? "new" })
    },
    // `reset` only calls state setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setParams]
  )
  const openCreate = () => openForm(null, newRule(targetItems))
  const openEdit = useCallback(
    (rule: RoutingRule) => openForm(rule, draftOf(rule)),
    [openForm]
  )
  // The same link followed while the page is open (⌘K on /demo/rules)
  // opens its dialog too; Back clearing `?inspect` closes it.
  const [seenInspect, setSeenInspect] = useState(initialInspectId ?? "")
  if (params.inspect !== seenInspect) {
    setSeenInspect(params.inspect)
    if (!params.inspect) {
      setDialogOpen(false)
    } else if (params.inspect === "new") {
      if (!dialogOpen || editingId !== null) {
        const from = newRule(targetItems)
        setEditingId(null)
        setSaved(from)
        setDraft(from)
        reset()
        setDialogOpen(true)
      }
    } else {
      const rule = rules.find((r) => r.id === params.inspect)
      if (rule) {
        if (!dialogOpen || params.inspect !== editingId) {
          const from = draftOf(rule)
          setEditingId(rule.id)
          setSaved(from)
          setDraft(from)
          reset()
          setDialogOpen(true)
        }
      } else {
        setDialogOpen(false)
      }
    }
  }

  const toggleRuleStatus = useCallback(async (rule: RoutingRule) => {
    const nextStatus: RuleStatus =
      rule.status === "enabled" ? "muted" : "enabled"
    try {
      // The menu's spinner and the toast change together.
      const updated = await withMinDuration(() =>
        demoApi.updateRule(rule.id, { status: nextStatus })
      )
      setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
      toast.add({
        title: `${nextStatus === "muted" ? "Muted" : "Enabled"} ${updated.name}`,
        type: "success",
      })
    } catch (err) {
      toast.add({
        title: `Could not ${nextStatus === "muted" ? "mute" : "enable"} ${rule.name}`,
        description: describeError(err),
        type: "error",
      })
    }
  }, [])

  const { rows: filtered, counts } = useMemo(
    () =>
      facet(
        rules.filter((r) => matchesSearch(r, q)),
        {
          status: { picked: statuses, of: (r) => r.status },
          trigger: { picked: triggers, of: (r) => r.trigger },
        }
      ),
    [rules, q, statuses, triggers]
  )

  const filterKey = `${q}|${params.status}|${params.trigger}`
  const selection = useRowSelection({
    rowIds: filtered.map((r) => r.id),
    resetKey: filterKey,
  })
  const bulk = useBulkRunner()

  /** Undoes a delete: the rules are back in the list where they stood in it. */
  const undoDelete = useCallback(
    async (ids: readonly string[], before: readonly RoutingRule[]) => {
      const { back, failed } = await restoreRules(ids)
      const order = before.map(({ id }) => id)
      setRules((now) => {
        const next = now.filter(({ id }) => !back.some((r) => r.id === id))
        for (const rule of back) putInPlace(next, rule, order)
        return next
      })
      return { succeeded: back.map(({ id }) => id), failed }
    },
    []
  )

  const runBulk = useCallback(
    async (ids: readonly string[], action: "enable" | "mute" | "delete") => {
      if (!ids.length) return
      // Enable and mute fail as a toast; delete's error shows in its dialog.
      const failed =
        action === "delete"
          ? undefined
          : `Could not ${action} ${plural(ids.length, "rule")}`
      await bulk.run(
        action,
        async () => {
          // One by one, past a refused one; null is a deleted rule.
          const done = new Map<string, RoutingRule | null>()
          let refused: unknown
          for (const id of ids) {
            try {
              if (action === "delete") {
                await demoApi.deleteRule(id)
                done.set(id, null)
              } else {
                const status = action === "enable" ? "enabled" : "muted"
                done.set(id, await demoApi.updateRule(id, { status }))
              }
            } catch (err) {
              const api = err instanceof ApiError ? err : null
              if (action === "delete" && api?.status === 404) {
                // Already gone, which is what was asked for.
                done.set(id, null)
                continue
              }
              refused ??= err
              // No answer at all: the next one would wait as long.
              if (api?.outcomeUnknown) {
                refused = err
                break
              }
            }
          }
          if (done.size === 0) throw refused
          setRules((prev) =>
            prev.flatMap((r) => {
              const now = done.get(r.id)
              return now === null ? [] : [now ?? r]
            })
          )
          const total = ids.length
          const reason = refused ? describeError(refused) : undefined
          if (action === "delete") {
            toastBulkDeleted("rule", {
              deleted: [...done.keys()].map((id) => ({
                id,
                name: rules.find((r) => r.id === id)?.name ?? id,
              })),
              total,
              reason,
              restore: (gone) => undoDelete(gone, rules),
            })
          } else {
            toast.add(
              bulkResult(action, "rule", { done: done.size, total, reason })
            )
          }
        },
        { failed }
      )
    },
    [bulk, rules, undoDelete]
  )

  const menuItemsFor = useCallback(
    (rule: RoutingRule): RowMenuItem[] => [
      {
        label: "Edit rule",
        icon: PencilIcon,
        onSelect: () => openEdit(rule),
      },
      rule.status === "enabled"
        ? {
            label: "Mute",
            icon: BellOffIcon,
            onSelect: () => toggleRuleStatus(rule),
          }
        : {
            label: "Enable",
            icon: BellRingIcon,
            onSelect: () => toggleRuleStatus(rule),
          },
      {
        label: "Delete",
        icon: Trash2Icon,
        destructive: "dialog",
        onSelect: () => setConfirmDelete(rule),
      },
    ],
    [openEdit, toggleRuleStatus, setConfirmDelete]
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
        meta: { priority: 1, width: "fit" },
        cell: ({ row }) => (
          <StatusBadge look={statusOf(RULE_STATUS, row.original.status)} />
        ),
      },
      {
        accessorKey: "targetItemName",
        header: "Target item",
        meta: { priority: 2, width: "fit", wrap: "truncate" },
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
        meta: { priority: 3, width: "fit", wrap: "truncate" },
        cell: ({ row }) => (
          <span
            translate="no"
            className="font-mono text-xs leading-5 text-muted-foreground"
          >
            {row.original.channel}
          </span>
        ),
      },
      {
        accessorKey: "thresholdMs",
        header: "Threshold",
        enableGlobalFilter: false,
        meta: { align: "end", priority: 2, width: "fit" },
        cell: ({ row }) => withUnit(row.original.thresholdMs, "ms"),
      },
      {
        accessorKey: "matches24h",
        header: "Matches (24h)",
        enableGlobalFilter: false,
        meta: { align: "end", priority: 2, width: "fit" },
        cell: ({ row }) => <BigNumber value={row.original.matches24h} />,
      },
      {
        accessorKey: "updatedAt",
        header: "Updated",
        sortDescFirst: true,
        enableGlobalFilter: false,
        meta: { align: "end", priority: 4, width: "fit" },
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
    (q ? 1 : 0) + (statuses.length ? 1 : 0) + (triggers.length ? 1 : 0)

  const resetFilters = () => {
    setParams({ q: "", status: "", trigger: "" })
  }

  async function saveRule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const { thresholdMs } = draft
    const nextErrors: Partial<
      Record<"name" | "channel" | "targetItemId" | "thresholdMs", string>
    > = {}
    const trimmedName = draft.name.trim()
    if (!trimmedName) {
      nextErrors.name = "Enter a rule name"
    } else if (!/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(trimmedName)) {
      nextErrors.name = "Use 3 to 50 lowercase letters, digits or hyphens"
    }
    if (!draft.channel.trim()) {
      nextErrors.channel = "Enter a channel"
    }
    if (!draft.targetItemId) {
      nextErrors.targetItemId = "Select a target item"
    }
    if (
      thresholdMs === null ||
      !Number.isFinite(thresholdMs) ||
      thresholdMs < 50 ||
      thresholdMs > 30_000
    ) {
      nextErrors.thresholdMs = "Enter 50 to 30,000 ms"
    }
    if (Object.keys(nextErrors).length > 0) {
      refuse(nextErrors)
      return
    }
    reset()
    try {
      const payload = {
        ...draft,
        name: trimmedName,
        channel: draft.channel.trim(),
        thresholdMs: thresholdMs!,
      }
      if (editingRule) {
        const updated = await saveAction.run("save", () =>
          demoApi.updateRule(editingRule.id, payload)
        )
        if (!updated) return
        setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
        toast.add({ title: `Saved ${updated.name}`, type: "success" })
      } else {
        const created = await saveAction.run("save", () =>
          demoApi.createRule(payload)
        )
        if (!created) return
        setRules((prev) => [created, ...prev])
        toast.add({ title: `Created ${created.name}`, type: "success" })
      }
      showDialog(false)
    } catch (err) {
      fail(err)
    }
  }

  return (
    <>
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
        filterKey={filterKey}
        urlState
        sortOptions={RULE_SORT_OPTIONS}
        getRowId={(r) => r.id}
        onRowOpen={openEdit}
        rowLabel={(rule) => `Edit ${rule.name}`}
        activeRowId={dialogOpen ? editingId : null}
        rowEvents={(rule) =>
          rowMenuOpeners((open) => setMenuOpenId(open ? rule.id : null))
        }
        pageSize={DEFAULT_PAGE_SIZE}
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
                onChange={setStatuses}
                options={statusOptions(
                  RULE_STATUS,
                  ["enabled", "muted", "draft"],
                  counts.status
                )}
              />
            </FilterField>
            <FilterField
              id="rules-trigger"
              label="Trigger"
              active={triggers.length > 0}
              onClear={() => setTriggers([])}
            >
              <MultiSelect
                id="rules-trigger"
                labelledBy="rules-trigger-label"
                icon={<ZapIcon aria-hidden />}
                value={triggers}
                onChange={setTriggers}
                options={TRIGGER_OPTIONS.map((option) => ({
                  ...option,
                  count: counts.trigger[option.value] ?? 0,
                }))}
              />
            </FilterField>
          </FilterBar>
        }
        selection={selection}
        selectionNoun={{ one: "rule", other: "rules" }}
        selectLabel={(rule) => `Select ${rule.name}`}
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
              onClick={() =>
                setConfirmBulkDelete({
                  ids,
                  names: ids.map(
                    (id) => rules.find((r) => r.id === id)?.name ?? id
                  ),
                  offPage: offPage.length,
                })
              }
            >
              Delete
            </BulkButton>
          </>
        )}
        empty={
          activeFilters > 0 ? (
            <NoMatches what="rules" />
          ) : (
            <EmptyState
              icon={ShieldAlertIcon}
              title="No rules yet"
              description="Create a rule to forward threshold or anomaly alerts to a channel."
              action={
                <Button type="button" variant="default" onClick={openCreate}>
                  <PlusIcon aria-hidden />
                  New rule
                </Button>
              }
            />
          )
        }
      />

      {/* The one rule Dialog: a row opens it for that rule, "New rule" empty */}
      <Dialog open={dialogOpen} onOpenChange={closeGuard.onOpenChange}>
        <DialogContent size="default">
          <form
            ref={formRef}
            onSubmit={saveRule}
            noValidate
            className="contents"
          >
            <DialogHeader>
              <DialogTitle>
                {editingRule ? (
                  <>
                    Edit{" "}
                    <span
                      translate="no"
                      className="font-mono text-sm leading-6"
                    >
                      {editingRule.name}
                    </span>
                  </>
                ) : (
                  "New rule"
                )}
              </DialogTitle>
              {editingRule ? (
                <DialogDescription>
                  {TRIGGER_OPTIONS.find((t) => t.value === editingRule.trigger)
                    ?.label ?? editingRule.trigger}{" "}
                  trigger · updated{" "}
                  <Time iso={editingRule.updatedAt} mode="ago" />
                </DialogDescription>
              ) : null}
            </DialogHeader>
            <DialogBody>
              {editingRule ? (
                <>
                  <DefinitionList columns={3}>
                    <Definition label="Status">
                      <StatusBadge
                        look={statusOf(RULE_STATUS, editingRule.status)}
                      />
                    </Definition>
                    <Definition label="Matches (24h)">
                      {formatNumber(editingRule.matches24h)}
                    </Definition>
                    <Definition label="Owner">{editingRule.owner}</Definition>
                    <Definition label="Expression" span mono>
                      <span className="inline-flex max-w-full min-w-0 items-center gap-1.5">
                        <span className="min-w-0 [overflow-wrap:anywhere]">
                          {editingRule.expression}
                        </span>
                        <CopyButton
                          value={editingRule.expression}
                          label="expression"
                          size="icon-xs"
                        />
                      </span>
                    </Definition>
                  </DefinitionList>
                  <Separator />
                </>
              ) : null}
              <FieldGroup className="gap-4">
                <Field data-invalid={Boolean(errors.name) || undefined}>
                  <FieldLabel htmlFor="rule-name">Rule name</FieldLabel>
                  <Input
                    id="rule-name"
                    value={draft.name}
                    onChange={(e) => set("name", e.target.value)}
                    translate="no"
                    className="font-mono"
                    aria-invalid={Boolean(errors.name) || undefined}
                  />
                  {errors.name ? <FieldError>{errors.name}</FieldError> : null}
                </Field>

                <FieldRow>
                  <Field>
                    <FieldLabel id="rule-trigger-label" htmlFor="rule-trigger">
                      Trigger
                    </FieldLabel>
                    <SelectField
                      id="rule-trigger"
                      labelledBy="rule-trigger-label"
                      value={draft.trigger}
                      onValueChange={(next) =>
                        set("trigger", next as RuleTrigger)
                      }
                      options={TRIGGER_OPTIONS}
                    />
                  </Field>

                  <Field data-invalid={Boolean(errors.channel) || undefined}>
                    <FieldLabel htmlFor="rule-channel">Channel</FieldLabel>
                    <Input
                      id="rule-channel"
                      value={draft.channel}
                      onChange={(e) => set("channel", e.target.value)}
                      translate="no"
                      className="font-mono"
                      aria-invalid={Boolean(errors.channel) || undefined}
                    />
                    {errors.channel ? (
                      <FieldError>{errors.channel}</FieldError>
                    ) : null}
                  </Field>
                </FieldRow>

                <FieldRow>
                  <Field
                    data-invalid={Boolean(errors.targetItemId) || undefined}
                  >
                    <FieldLabel id="rule-target-label" htmlFor="rule-target">
                      Target item
                    </FieldLabel>
                    <SearchSelect
                      id="rule-target"
                      labelledBy="rule-target-label"
                      value={draft.targetItemId}
                      onChange={(next) => set("targetItemId", next)}
                      invalid={Boolean(errors.targetItemId)}
                      placeholder="Select target item"
                      noun="items"
                      options={targetItems}
                    />
                    {errors.targetItemId ? (
                      <FieldError>{errors.targetItemId}</FieldError>
                    ) : null}
                  </Field>

                  <Field
                    data-invalid={Boolean(errors.thresholdMs) || undefined}
                  >
                    <FieldLabel htmlFor="rule-threshold">Threshold</FieldLabel>
                    <NumberField
                      id="rule-threshold"
                      value={draft.thresholdMs}
                      onValueChange={(next) => set("thresholdMs", next)}
                      min={50}
                      max={30_000}
                      step={50}
                      unit="ms"
                      invalid={Boolean(errors.thresholdMs)}
                    />
                    {errors.thresholdMs ? (
                      <FieldError>{errors.thresholdMs}</FieldError>
                    ) : null}
                  </Field>
                </FieldRow>

                <Field orientation="horizontal">
                  <Switch
                    id="rule-escalate"
                    aria-labelledby="rule-escalate-label"
                    checked={draft.autoEscalate}
                    onCheckedChange={(next) => set("autoEscalate", next)}
                  />
                  <FieldContent>
                    <FieldLabel
                      id="rule-escalate-label"
                      htmlFor="rule-escalate"
                    >
                      Auto-escalate
                    </FieldLabel>
                    <FieldDescription>
                      Notify secondary on-call if unacknowledged
                    </FieldDescription>
                  </FieldContent>
                </Field>
              </FieldGroup>

              <DialogError errors={otherErrors} />
            </DialogBody>

            <DialogFooter>
              {editingRule ? (
                <ActionButton
                  type="button"
                  variant="outline"
                  className="mr-auto"
                  icon={
                    editingRule.status === "enabled" ? (
                      <BellOffIcon />
                    ) : (
                      <BellRingIcon />
                    )
                  }
                  busy={toggleAction.busy === editingRule.id}
                  onClick={() =>
                    void toggleAction.run(editingRule.id, () =>
                      toggleRuleStatus(editingRule)
                    )
                  }
                >
                  {editingRule.status === "enabled" ? "Mute" : "Enable"}
                </ActionButton>
              ) : null}
              <Button
                type="button"
                variant="outline"
                onClick={closeGuard.close}
              >
                Cancel
              </Button>
              <ActionButton
                type="submit"
                busy={saveAction.busy === "save"}
                disabled={Boolean(editingRule) && changes.length === 0}
              >
                {editingRule ? "Save rule" : "Create rule"}
              </ActionButton>
            </DialogFooter>
          </form>
          <LeaveGuardDialog guard={closeGuard} changes={changes} />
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
          setConfirmDelete(null)
          toastUndo({
            title: `Deleted ${target.name}`,
            type: "success",
            onUndo: async () => {
              const { failed } = await undoDelete([target.id], rules)
              if (failed.length) throw new Error(failed[0].reason)
            },
          })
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
        title={`Delete ${plural(confirmBulkDelete?.ids.length ?? 0, "selected rule")}?`}
        description={`Alerts from ${confirmNames(confirmBulkDelete?.names ?? [], confirmBulkDelete?.offPage)} will stop immediately.`}
        action="Delete selected"
        destructive
        onConfirm={async () => {
          const ids = confirmBulkDelete?.ids ?? []
          await runBulk(ids, "delete")
          setConfirmBulkDelete(null)
        }}
      />
    </>
  )
}
