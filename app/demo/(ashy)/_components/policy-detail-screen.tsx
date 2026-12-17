"use client"

import { useCallback, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  BracesIcon,
  SlidersHorizontalIcon,
} from "lucide-react"

import { fleetApi } from "@/app/demo/_lib/fleet-api"
import {
  CHECK_MODE_MAP,
  POLICY_CHECKS_TABLE_KEY,
  fleetEntities,
} from "@/app/demo/_lib/fleet-entities"
import type {
  CheckMode,
  FleetPolicy,
  PolicyRuleEntry,
} from "@/app/demo/_lib/fleet-types"
import { ActionButton } from "@/components/kit/action-button"
import { BulkButton, useBulkRunner } from "@/components/kit/bulk-bar"
import { CopyButton } from "@/components/kit/copy-button"
import { SetCrumb } from "@/components/kit/crumbs"
import { DataTable, type Columns } from "@/components/kit/data-table"
import { Definition, DefinitionList } from "@/components/kit/definition"
import { Facts } from "@/components/kit/facts"
import { DialogError, useFormErrors } from "@/components/kit/form-errors"
import { FieldRow } from "@/components/kit/form-layout"
import { CardStack } from "@/components/kit/layout"
import { LeaveGuardDialog, useCloseGuard } from "@/components/kit/leave-guard"
import { NameLine } from "@/components/kit/name-line"
import { NumberField } from "@/components/kit/number-field"
import { OverflowList } from "@/components/kit/overflow-list"
import { PageHeader, Section } from "@/components/kit/page-header"
import { RowMenu, rowMenuOpeners } from "@/components/kit/row-menu"
import { Segmented } from "@/components/kit/segmented"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@/components/ui/code-block"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { toast } from "@/components/ui/toast"
import { useActionBusy } from "@/hooks/use-pending-phase"
import { useRowSelection } from "@/hooks/use-row-selection"
import { describeError } from "@/lib/api"
import { DASH, formatNumber, num, plural, ratio, withUnit } from "@/lib/format"

type ThresholdSpec = {
  unit: string
  /** The unit after a 1, where it differs: "1 run". */
  one?: string
  min: number
  max: number
  step: number
}

/** By the words of a check's unit label, every one of which must be in it:
 *  "count (msgs)" has "msgs", and no "ms". */
const THRESHOLDS: { words: string[]; spec: ThresholdSpec }[] = [
  { words: ["%"], spec: { unit: "%", min: 0, max: 100, step: 0.1 } },
  { words: ["ms"], spec: { unit: "ms", min: 0, max: 10_000, step: 10 } },
  {
    words: ["duration", "min"],
    spec: { unit: "min", min: 0, max: 1440, step: 1 },
  },
  {
    words: ["records", "min"],
    spec: { unit: "rec/min", min: 0, max: 50_000, step: 50 },
  },
  {
    words: ["runs"],
    spec: { unit: "runs", one: "run", min: 0, max: 50, step: 1 },
  },
  {
    words: ["msgs"],
    spec: { unit: "msgs", one: "msg", min: 0, max: 10_000, step: 5 },
  },
  { words: ["x"], spec: { unit: "x", min: 0, max: 20, step: 0.1 } },
]

function thresholdSpecFor(unitLabel: string): ThresholdSpec {
  const words = new Set(unitLabel.toLowerCase().match(/[a-z]+|%/g))
  return (
    THRESHOLDS.find((known) => known.words.every((word) => words.has(word)))
      ?.spec ?? { unit: unitLabel, min: 0, max: 10_000, step: 1 }
  )
}

function formatThreshold(value: number, unitLabel: string): string {
  const { unit, one = unit } = thresholdSpecFor(unitLabel)
  if (unit === "%") return `${num(value)}%`
  if (unit === "x") return ratio(value)
  if (one !== unit) return plural(value, one, unit)
  return withUnit(value, unit)
}

const MODE_OPTIONS: { value: CheckMode; label: string }[] = [
  { value: "strict", label: "Strict" },
  { value: "warn", label: "Warn only" },
  { value: "disabled", label: "Disabled" },
]

function modeIcon(mode: CheckMode): React.ReactNode {
  const Icon = CHECK_MODE_MAP[mode].icon
  return Icon ? <Icon data-icon="inline-start" aria-hidden /> : null
}

const MODE_ICON: Record<CheckMode, React.ReactNode> = {
  strict: modeIcon("strict"),
  warn: modeIcon("warn"),
  disabled: modeIcon("disabled"),
}

const CHECK_SORT_OPTIONS = [
  { value: "none", label: "Default" },
  { value: "checkLabel", label: "Check (A–Z)" },
  { value: "-checkLabel", label: "Check (Z–A)" },
  { value: "source", label: "Source" },
  { value: "mode", label: "Mode" },
  { value: "-warnThreshold", label: "Warning (high)" },
  { value: "warnThreshold", label: "Warning (low)" },
  { value: "-criticalThreshold", label: "Critical (high)" },
  { value: "criticalThreshold", label: "Critical (low)" },
]

export function PolicyDetailScreen({ initial }: { initial: FleetPolicy }) {
  const router = useRouter()
  const [prevInitial, setPrevInitial] = useState(initial)
  const [policy, setPolicy] = useState<FleetPolicy>(initial)
  if (initial !== prevInitial) {
    setPrevInitial(initial)
    setPolicy(initial)
  }

  const [previewOpen, setPreviewOpen] = useState(false)
  const jsonCodeRef = useRef<HTMLPreElement>(null)
  const [menuOpenSlug, setMenuOpenSlug] = useState<string | null>(null)

  // Keep last selected entry mounted while the dialog is closed so the exit
  // transition finishes cleanly (SKILL.md §5 #6).
  const [entryOpen, setEntryOpen] = useState(false)
  const [lastEntry, setLastEntry] = useState<PolicyRuleEntry | null>(null)
  const [draftMode, setDraftMode] = useState<CheckMode>("strict")
  const [draftWarn, setDraftWarn] = useState<number | null>(0)
  const [draftCritical, setDraftCritical] = useState<number | null>(0)
  const saveAction = useActionBusy()
  const { formRef, errors, otherErrors, refuse, fail, clears, reset } =
    useFormErrors(["warnThreshold", "criticalThreshold"])
  const entryChanges = lastEntry
    ? [
        draftMode !== lastEntry.mode && "Mode",
        draftWarn !== lastEntry.warnThreshold && "Warning threshold",
        draftCritical !== lastEntry.criticalThreshold && "Critical threshold",
      ].filter((label) => label !== false)
    : []
  const entryGuard = useCloseGuard({
    open: entryOpen,
    onOpenChange: setEntryOpen,
    dirty: entryChanges.length > 0,
  })

  // A row has a menu, so rows are selectable too (SKILL.md §4): the mode is
  // the part of an override that makes sense for many checks at once.
  const rowIds = useMemo(
    () => policy.entries.map((entry) => entry.checkSlug),
    [policy.entries]
  )
  const selection = useRowSelection({ rowIds })
  const bulk = useBulkRunner()
  const setModeFor = useCallback(
    async (slugs: readonly string[], mode: CheckMode) => {
      if (!slugs.length) return
      await bulk.run(mode, async () => {
        const bySlug = new Map(policy.entries.map((e) => [e.checkSlug, e]))
        let updated: FleetPolicy | null = null
        try {
          for (const slug of slugs) {
            const entry = bySlug.get(slug)
            if (!entry) continue
            updated = await fleetApi.updatePolicyEntry(policy.id, slug, {
              mode,
              warnThreshold: entry.warnThreshold,
              criticalThreshold: entry.criticalThreshold,
            })
          }
          toast.add({
            title: `Set ${plural(slugs.length, "check")} to ${CHECK_MODE_MAP[mode].label}`,
            type: "success",
          })
        } catch (err) {
          toast.add({
            title: "Could not change the mode",
            description: describeError(err),
            type: "error",
          })
        } finally {
          if (updated) {
            setPolicy(updated)
            router.refresh()
          }
        }
      })
    },
    [bulk, policy.entries, policy.id, router]
  )

  const openOverride = useCallback((entry: PolicyRuleEntry) => {
    setLastEntry(entry)
    setDraftMode(entry.mode)
    setDraftWarn(entry.warnThreshold)
    setDraftCritical(entry.criticalThreshold)
    reset()
    setEntryOpen(true)
    // `reset` only calls state setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const effectiveJson = useMemo(
    () =>
      JSON.stringify(
        {
          id: policy.id,
          name: policy.name,
          parentId: policy.parentId,
          depth: policy.depth,
          checks: Object.fromEntries(
            policy.entries.map((entry) => [
              entry.checkSlug,
              {
                mode: entry.mode,
                warn: entry.warnThreshold,
                critical: entry.criticalThreshold,
                source: entry.overridden
                  ? "override"
                  : (entry.inheritedFrom ?? "BasePolicy"),
              },
            ])
          ),
        },
        null,
        2
      ),
    [policy]
  )

  const columns = useMemo<Columns<PolicyRuleEntry>>(
    () => [
      {
        accessorKey: "checkLabel",
        header: "Check",
        meta: { hideable: false, priority: 1, minWidth: 200, grow: 2.2 },
        cell: ({ row }) => (
          <NameLine secondary={row.original.unit}>
            {row.original.checkLabel}
          </NameLine>
        ),
      },
      {
        id: "source",
        accessorFn: (entry) =>
          entry.overridden
            ? "Override"
            : `Inherited from ${entry.inheritedFrom ?? "BasePolicy"}`,
        header: "Source",
        meta: { priority: 3, minWidth: 140, grow: 1.5, wrap: "truncate" },
        cell: ({ row }) =>
          row.original.overridden ? (
            <Tag>Override</Tag>
          ) : (
            <span className="truncate text-muted-foreground">
              Inherited from {row.original.inheritedFrom ?? "BasePolicy"}
            </span>
          ),
      },
      {
        accessorKey: "mode",
        header: "Mode",
        enableGlobalFilter: false,
        meta: { priority: 1, width: "fit" },
        cell: ({ row }) => (
          <StatusBadge look={statusOf(CHECK_MODE_MAP, row.original.mode)} />
        ),
      },
      {
        accessorKey: "warnThreshold",
        header: "Warning",
        enableGlobalFilter: false,
        meta: { align: "end", priority: 2, minWidth: 104, grow: 0.8 },
        cell: ({ row }) =>
          formatThreshold(row.original.warnThreshold, row.original.unit),
      },
      {
        accessorKey: "criticalThreshold",
        header: "Critical",
        enableGlobalFilter: false,
        meta: { align: "end", priority: 2, minWidth: 104, grow: 0.8 },
        cell: ({ row }) =>
          formatThreshold(row.original.criticalThreshold, row.original.unit),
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
            label={`Actions for ${row.original.checkLabel}`}
            open={menuOpenSlug === row.original.checkSlug}
            onOpenChange={(open) =>
              setMenuOpenSlug(open ? row.original.checkSlug : null)
            }
            items={[
              {
                label: "Override threshold",
                icon: SlidersHorizontalIcon,
                onSelect: () => openOverride(row.original),
              },
            ]}
          />
        ),
      },
    ],
    [menuOpenSlug, openOverride]
  )

  async function saveEntry(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!lastEntry) return
    if (draftWarn === null || draftCritical === null) {
      refuse({
        ...(draftWarn === null && {
          warnThreshold: "Enter a warning threshold",
        }),
        ...(draftCritical === null && {
          criticalThreshold: "Enter a critical threshold",
        }),
      })
      return
    }
    reset()
    try {
      const updated = await saveAction.run("entry", () =>
        fleetApi.updatePolicyEntry(policy.id, lastEntry.checkSlug, {
          mode: draftMode,
          warnThreshold: draftWarn,
          criticalThreshold: draftCritical,
        })
      )
      if (!updated) return
      setPolicy(updated)
      setEntryOpen(false)
      router.refresh()
      toast.add({
        title: `Overrode ${lastEntry.checkLabel}`,
        description: `${CHECK_MODE_MAP[draftMode].label} · warn ${formatThreshold(draftWarn, lastEntry.unit)} / crit ${formatThreshold(draftCritical, lastEntry.unit)}`,
        type: "success",
      })
    } catch (err) {
      fail(err)
    }
  }

  const activeSpec = lastEntry
    ? thresholdSpecFor(lastEntry.unit)
    : { unit: "", min: 0, max: 100, step: 1 }

  return (
    <>
      <SetCrumb segment={policy.id} label={policy.name} />
      <PageHeader
        title={policy.name}
        back={{ href: "/demo/policies", label: "Policies" }}
        meta={policy.isDefault ? <Tag>Default</Tag> : undefined}
        actions={
          <Button
            type="button"
            variant="outline"
            onClick={() => setPreviewOpen(true)}
          >
            <BracesIcon aria-hidden />
            Preview effective JSON
          </Button>
        }
      />

      <CardStack>
        <Facts
          items={[
            {
              label: "Inheritance depth",
              value: policy.depth,
            },
            {
              label: "Own overrides",
              value: `${formatNumber(policy.ownOverrides)} of ${formatNumber(policy.entries.length)}`,
            },
            {
              label: "Enabled checks",
              value: `${formatNumber(policy.enabledCount)} of ${formatNumber(policy.entries.length)}`,
            },
            {
              label: "Attached groups",
              tone: policy.groupIds.length === 0 ? "muted" : undefined,
              value: policy.groupIds.length,
            },
          ]}
        />

        <Card>
          <CardHeader>
            <CardTitle as="h2">Inheritance &amp; scope</CardTitle>
          </CardHeader>
          <CardContent>
            <DefinitionList columns={2}>
              <Definition label="Parent policy">
                {policy.parentId && policy.parentName ? (
                  <fleetEntities.Chip
                    to={{ kind: "policy", id: policy.parentId }}
                  >
                    {policy.parentName}
                  </fleetEntities.Chip>
                ) : (
                  "Root policy"
                )}
              </Definition>
              <Definition label="Attached groups">
                <OverflowList
                  noun="alert groups"
                  texts={policy.groupIds.map(
                    (gid, idx) => policy.groupNames[idx] ?? gid
                  )}
                  empty={DASH}
                >
                  {policy.groupIds.map((gid, idx) => (
                    <fleetEntities.Chip
                      key={gid}
                      to={{ kind: "group", id: gid }}
                    >
                      {policy.groupNames[idx] ?? gid}
                    </fleetEntities.Chip>
                  ))}
                </OverflowList>
              </Definition>
            </DefinitionList>
          </CardContent>
        </Card>
      </CardStack>

      <Section
        id="policy-checks"
        title="Effective checks"
        note={plural(policy.entries.length, "check")}
      >
        <DataTable<PolicyRuleEntry>
          id="policy-effective-checks-table"
          label="Effective checks"
          columns={columns}
          data={policy.entries}
          getRowId={(e) => e.checkSlug}
          urlState
          columnsKey={POLICY_CHECKS_TABLE_KEY}
          sortOptions={CHECK_SORT_OPTIONS}
          pageSize={10}
          showPageSize={false}
          selection={selection}
          selectionNoun={{ one: "check", other: "checks" }}
          selectLabel={(entry) => `Select ${entry.checkLabel}`}
          bulkBusy={bulk.busy !== null}
          bulkActions={(slugs) => (
            <>
              {MODE_OPTIONS.map((option) => (
                <BulkButton
                  key={option.value}
                  icon={MODE_ICON[option.value]}
                  busy={bulk.busy === option.value}
                  blocked={bulk.busy !== null && bulk.busy !== option.value}
                  onClick={() => void setModeFor(slugs, option.value)}
                >
                  {option.label}
                </BulkButton>
              ))}
            </>
          )}
          rowEvents={(entry) =>
            rowMenuOpeners((open) =>
              setMenuOpenSlug(open ? entry.checkSlug : null)
            )
          }
          empty="No checks configured."
        />
      </Section>

      {/* Effective JSON: 3-zone dialog; header and footer stay pinned while CodeBlockContent scrolls. */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent size="lg" initialFocus={jsonCodeRef}>
          <DialogHeader>
            <DialogTitle>Effective policy JSON</DialogTitle>
            <DialogDescription>
              Resolved checks for {policy.name} after inheritance.
            </DialogDescription>
          </DialogHeader>
          <DialogBody scrollable={false}>
            <CodeBlock size="sm" className="min-h-0 flex-1">
              <CodeBlockHeader>
                <CodeBlockTitle translate="no">{policy.id}.json</CodeBlockTitle>
                <CodeBlockActions>
                  <CopyButton
                    value={effectiveJson}
                    label="effective policy JSON"
                    size="icon-xs"
                  />
                </CodeBlockActions>
              </CodeBlockHeader>
              <CodeBlockContent
                ref={jsonCodeRef}
                lineNumbers
                className="min-h-0 flex-1"
              >
                {effectiveJson}
              </CodeBlockContent>
            </CodeBlock>
          </DialogBody>
          <DialogFooter showCloseButton />
        </DialogContent>
      </Dialog>

      {/* The check override: 3-zone centred dialog (kept mounted while closed) */}
      <Dialog open={entryOpen} onOpenChange={entryGuard.onOpenChange}>
        <DialogContent>
          <form
            ref={formRef}
            onSubmit={saveEntry}
            noValidate
            className="contents"
          >
            <DialogHeader>
              <DialogTitle>
                {lastEntry?.checkLabel ?? "Override threshold"}
              </DialogTitle>
              <DialogDescription>
                {lastEntry
                  ? lastEntry.overridden
                    ? `Set on ${policy.name}`
                    : `Inherited from ${lastEntry.inheritedFrom ?? "BasePolicy"}`
                  : "Configure threshold override"}
              </DialogDescription>
            </DialogHeader>

            <DialogBody>
              <FieldGroup className="gap-4">
                <Field>
                  <FieldLabel id="entry-mode-label">Mode</FieldLabel>
                  <Segmented<CheckMode>
                    labelledBy="entry-mode-label"
                    label="Check mode"
                    value={draftMode}
                    onChange={setDraftMode}
                    options={MODE_OPTIONS}
                  />
                </Field>

                <FieldRow>
                  <Field
                    data-invalid={Boolean(errors.warnThreshold) || undefined}
                  >
                    <FieldLabel htmlFor="entry-warn-threshold">
                      Warning threshold
                    </FieldLabel>
                    <NumberField
                      id="entry-warn-threshold"
                      value={draftWarn}
                      onValueChange={clears("warnThreshold", setDraftWarn)}
                      min={activeSpec.min}
                      max={activeSpec.max}
                      step={activeSpec.step}
                      unit={activeSpec.unit}
                      invalid={Boolean(errors.warnThreshold)}
                    />
                    {errors.warnThreshold ? (
                      <FieldError>{errors.warnThreshold}</FieldError>
                    ) : null}
                  </Field>

                  <Field
                    data-invalid={
                      Boolean(errors.criticalThreshold) || undefined
                    }
                  >
                    <FieldLabel htmlFor="entry-critical-threshold">
                      Critical threshold
                    </FieldLabel>
                    <NumberField
                      id="entry-critical-threshold"
                      value={draftCritical}
                      onValueChange={clears(
                        "criticalThreshold",
                        setDraftCritical
                      )}
                      min={activeSpec.min}
                      max={activeSpec.max}
                      step={activeSpec.step}
                      unit={activeSpec.unit}
                      invalid={Boolean(errors.criticalThreshold)}
                    />
                    {errors.criticalThreshold ? (
                      <FieldError>{errors.criticalThreshold}</FieldError>
                    ) : null}
                  </Field>
                </FieldRow>
              </FieldGroup>

              <DialogError errors={otherErrors} />
            </DialogBody>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={entryGuard.close}
              >
                Cancel
              </Button>
              <ActionButton
                type="submit"
                busy={saveAction.busy === "entry"}
                disabled={
                  !lastEntry ||
                  (lastEntry.overridden && entryChanges.length === 0)
                }
              >
                Save override
              </ActionButton>
            </DialogFooter>
          </form>
          <LeaveGuardDialog guard={entryGuard} changes={entryChanges} />
        </DialogContent>
      </Dialog>
    </>
  )
}
