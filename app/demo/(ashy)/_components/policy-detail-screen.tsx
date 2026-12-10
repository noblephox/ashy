"use client"

import { useCallback, useMemo, useState } from "react"
import { BracesIcon, SlidersHorizontalIcon } from "lucide-react"

import { fleetApi } from "@/app/demo/_lib/fleet-api"
import { CHECK_MODE_MAP, fleetEntities } from "@/app/demo/_lib/fleet-entities"
import type {
  CheckMode,
  FleetPolicy,
  PolicyRuleEntry,
} from "@/app/demo/_lib/fleet-types"
import { BulkButton, useBulkRunner } from "@/components/kit/bulk-bar"
import { CopyButton } from "@/components/kit/copy-button"
import { SetCrumb } from "@/components/kit/crumbs"
import { DataTable, type Columns } from "@/components/kit/data-table"
import { Facts } from "@/components/kit/facts"
import { NameLine } from "@/components/kit/name-line"
import { NumberField } from "@/components/kit/number-field"
import { PageHeader, Section } from "@/components/kit/page-header"
import { RowMenu, rowMenuOpeners } from "@/components/kit/row-menu"
import { Segmented } from "@/components/kit/segmented"
import { NoMatches } from "@/components/kit/states"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Button } from "@/components/ui/button"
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { toast } from "@/components/ui/toast"
import { useRowSelection } from "@/hooks/use-row-selection"
import { describeError } from "@/lib/api"
import { formatNumber } from "@/lib/format"

type ThresholdSpec = {
  unit: string
  min: number
  max: number
  step: number
}

function thresholdSpecFor(unitLabel: string): ThresholdSpec {
  if (unitLabel.includes("%")) return { unit: "%", min: 0, max: 100, step: 0.1 }
  if (unitLabel.includes("ms"))
    return { unit: "ms", min: 0, max: 10_000, step: 10 }
  if (unitLabel.includes("min") && unitLabel.includes("duration")) {
    return { unit: "min", min: 0, max: 1440, step: 1 }
  }
  if (unitLabel.includes("records/min")) {
    return { unit: "rec/m", min: 0, max: 50_000, step: 50 }
  }
  if (unitLabel.includes("runs"))
    return { unit: "runs", min: 0, max: 50, step: 1 }
  if (unitLabel.includes("msgs"))
    return { unit: "msgs", min: 0, max: 10_000, step: 5 }
  if (unitLabel.includes("x")) return { unit: "x", min: 0, max: 20, step: 0.1 }
  return { unit: unitLabel, min: 0, max: 10_000, step: 1 }
}

function formatThreshold(value: number, unitLabel: string): string {
  const { unit } = thresholdSpecFor(unitLabel)
  if (unit === "%" || unit === "x") return `${value}${unit}`
  return `${formatNumber(value)} ${unit}`
}

const MODE_OPTIONS: { value: CheckMode; label: string }[] = [
  { value: "strict", label: "Strict" },
  { value: "warn", label: "Warn only" },
  { value: "disabled", label: "Disabled" },
]

export function PolicyDetailScreen({ initial }: { initial: FleetPolicy }) {
  const [prevInitial, setPrevInitial] = useState(initial)
  const [policy, setPolicy] = useState<FleetPolicy>(initial)
  if (initial !== prevInitial) {
    setPrevInitial(initial)
    setPolicy(initial)
  }

  const [previewOpen, setPreviewOpen] = useState(false)
  const [menuOpenSlug, setMenuOpenSlug] = useState<string | null>(null)

  // Keep last selected entry mounted while sheet is closed so the exit
  // transition finishes cleanly (SKILL.md §5 #6).
  const [entrySheetOpen, setEntrySheetOpen] = useState(false)
  const [lastEntry, setLastEntry] = useState<PolicyRuleEntry | null>(null)
  const [draftMode, setDraftMode] = useState<CheckMode>("strict")
  const [draftWarn, setDraftWarn] = useState<number | null>(0)
  const [draftCritical, setDraftCritical] = useState<number | null>(0)
  const [draftError, setDraftError] = useState<string | null>(null)
  const [savingEntry, setSavingEntry] = useState(false)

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
        try {
          const bySlug = new Map(policy.entries.map((e) => [e.checkSlug, e]))
          let updated: FleetPolicy | null = null
          for (const slug of slugs) {
            const entry = bySlug.get(slug)
            if (!entry) continue
            updated = await fleetApi.updatePolicyEntry(policy.id, slug, {
              mode,
              warnThreshold: entry.warnThreshold,
              criticalThreshold: entry.criticalThreshold,
            })
          }
          if (updated) setPolicy(updated)
          toast.add({
            title: `Set ${formatNumber(slugs.length)} ${slugs.length === 1 ? "check" : "checks"} to ${CHECK_MODE_MAP[mode].label}`,
            type: "success",
          })
        } catch (err) {
          toast.add({
            title: "Could not change the mode",
            description: describeError(err),
            type: "error",
          })
        }
      })
    },
    [bulk, policy.entries, policy.id]
  )

  const openOverride = useCallback((entry: PolicyRuleEntry) => {
    setLastEntry(entry)
    setDraftMode(entry.mode)
    setDraftWarn(entry.warnThreshold)
    setDraftCritical(entry.criticalThreshold)
    setDraftError(null)
    setEntrySheetOpen(true)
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
        meta: { hideable: false, priority: 1, minWidth: 200 },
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
        meta: { priority: 2, minWidth: 160 },
        cell: ({ row }) =>
          row.original.overridden ? (
            <Tag>Override</Tag>
          ) : (
            <span className="truncate text-xs text-muted-foreground">
              Inherited from {row.original.inheritedFrom ?? "BasePolicy"}
            </span>
          ),
      },
      {
        accessorKey: "mode",
        header: "Mode",
        enableGlobalFilter: false,
        meta: { priority: 1, width: "w-28" },
        cell: ({ row }) => (
          <StatusBadge look={statusOf(CHECK_MODE_MAP, row.original.mode)} />
        ),
      },
      {
        accessorKey: "warnThreshold",
        header: "Warn",
        enableGlobalFilter: false,
        meta: { align: "end", priority: 2, width: "w-28" },
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums">
            {formatThreshold(row.original.warnThreshold, row.original.unit)}
          </span>
        ),
      },
      {
        accessorKey: "criticalThreshold",
        header: "Critical",
        enableGlobalFilter: false,
        meta: { align: "end", priority: 2, width: "w-28" },
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums">
            {formatThreshold(row.original.criticalThreshold, row.original.unit)}
          </span>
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
      setDraftError("Enter both warn and critical thresholds.")
      return
    }
    setSavingEntry(true)
    setDraftError(null)
    try {
      const updated = await fleetApi.updatePolicyEntry(
        policy.id,
        lastEntry.checkSlug,
        {
          mode: draftMode,
          warnThreshold: draftWarn,
          criticalThreshold: draftCritical,
        }
      )
      setPolicy(updated)
      setEntrySheetOpen(false)
      toast.add({
        title: `Overrode ${lastEntry.checkLabel}`,
        description: `${CHECK_MODE_MAP[draftMode].label} · warn ${formatThreshold(draftWarn, lastEntry.unit)} / crit ${formatThreshold(draftCritical, lastEntry.unit)}`,
        type: "success",
      })
    } catch (err) {
      setDraftError(describeError(err))
    } finally {
      setSavingEntry(false)
    }
  }

  const activeSpec = lastEntry
    ? thresholdSpecFor(lastEntry.unit)
    : { unit: "", min: 0, max: 100, step: 1 }

  return (
    <div className="grid gap-6">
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

      <Facts
        items={[
          {
            label: "Parent",
            value:
              policy.parentId && policy.parentName ? (
                <fleetEntities.Chip
                  to={{ kind: "policy", id: policy.parentId }}
                >
                  {policy.parentName}
                </fleetEntities.Chip>
              ) : (
                "Root policy"
              ),
          },
          {
            label: "Inheritance depth",
            value: `Level ${policy.depth}`,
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
            value: formatNumber(policy.groupIds.length),
          },
        ]}
      />

      <Section id="policy-checks" title="Effective checks">
        <DataTable<PolicyRuleEntry>
          id="policy-effective-checks-table"
          label="Effective checks"
          columns={columns}
          data={policy.entries}
          getRowId={(e) => e.checkSlug}
          urlState
          pageSize={20}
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
                  busy={bulk.busy === option.value}
                  blocked={bulk.busy !== null}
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
          empty={<NoMatches what="checks" />}
        />
      </Section>

      {/* Compact PreviewSheet (kept mounted so close transition completes smoothly) */}
      <Sheet open={previewOpen} onOpenChange={setPreviewOpen}>
        <SheetContent className="sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>Effective policy JSON</SheetTitle>
            <SheetDescription>
              Resolved checks for {policy.name} after inheritance.
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 px-4 pb-4">
            <CodeBlock size="sm" className="max-h-[calc(100dvh-9rem)]">
              <CodeBlockHeader>
                <CodeBlockTitle>{policy.id}.json</CodeBlockTitle>
                <CodeBlockActions>
                  <CopyButton
                    value={effectiveJson}
                    label="effective policy JSON"
                    size="icon-xs"
                  />
                </CodeBlockActions>
              </CodeBlockHeader>
              <CodeBlockContent lineNumbers>{effectiveJson}</CodeBlockContent>
            </CodeBlock>
          </div>
        </SheetContent>
      </Sheet>

      {/* Compact, non-scrolling EntrySheet (kept mounted while open={false}) */}
      <Sheet open={entrySheetOpen} onOpenChange={setEntrySheetOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              {lastEntry?.checkLabel ?? "Override threshold"}
            </SheetTitle>
            <SheetDescription>
              {lastEntry
                ? lastEntry.overridden
                  ? `Local override on ${policy.name} (${lastEntry.unit})`
                  : `Currently inherited from ${lastEntry.inheritedFrom ?? "BasePolicy"} (${lastEntry.unit})`
                : "Configure threshold override"}
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={saveEntry}
            noValidate
            className="flex flex-1 flex-col gap-5 px-4 pb-4"
          >
            <FieldGroup>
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

              <Field data-invalid={Boolean(draftError) || undefined}>
                <FieldLabel htmlFor="entry-warn-threshold">
                  Warn threshold
                </FieldLabel>
                <NumberField
                  id="entry-warn-threshold"
                  value={draftWarn}
                  onValueChange={setDraftWarn}
                  min={activeSpec.min}
                  max={activeSpec.max}
                  step={activeSpec.step}
                  unit={activeSpec.unit}
                  invalid={Boolean(draftError)}
                />
              </Field>

              <Field data-invalid={Boolean(draftError) || undefined}>
                <FieldLabel htmlFor="entry-critical-threshold">
                  Critical threshold
                </FieldLabel>
                <NumberField
                  id="entry-critical-threshold"
                  value={draftCritical}
                  onValueChange={setDraftCritical}
                  min={activeSpec.min}
                  max={activeSpec.max}
                  step={activeSpec.step}
                  unit={activeSpec.unit}
                  invalid={Boolean(draftError)}
                />
                {draftError ? <FieldError>{draftError}</FieldError> : null}
              </Field>
            </FieldGroup>

            <SheetFooter className="flex-row justify-end px-0 pb-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEntrySheetOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingEntry || !lastEntry}>
                {savingEntry ? "Saving..." : "Save override"}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  )
}
