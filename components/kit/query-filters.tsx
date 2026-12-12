"use client"

import * as React from "react"
import {
  ArrowLeftRightIcon,
  CheckIcon,
  CopyIcon,
  EllipsisVerticalIcon,
  ListFilterIcon,
  RotateCcwIcon,
  SearchIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  coerceValues,
  computeFieldFacetCounts,
  getOperator,
  negateRule,
  operatorsForField,
  type FilterFieldSchema,
  type FilterOperatorId,
  type FilterRule,
} from "@/lib/filter-engine"
import { cn } from "@/lib/utils"

export type QueryFilterField<Row = Record<string, unknown>> =
  FilterFieldSchema<Row> & {
    /** Leading icon rendered in the attribute menu and static chip anchor. */
    readonly icon?: React.ReactNode
  }

type AutoOpenTarget = {
  ruleId: string
  stage: "operator" | "value"
} | null

const SEGMENT_TRIGGER =
  "inline-flex h-8 items-center gap-1.5 border border-input bg-card px-2.5 text-sm whitespace-nowrap transition-colors duration-150 outline-none hover:bg-table-tint focus-visible:relative focus-visible:z-10 focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-table-tint dark:bg-input/30 dark:hover:bg-input/50 dark:aria-expanded:bg-input/50"

function makeRuleId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  return `rule-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

/* -------------------------------------------------------------------------- */
/* Type-specific Value Editor Popover Body                                    */
/* -------------------------------------------------------------------------- */

function FilterValueEditor<Row>({
  field,
  operatorId,
  values,
  facetCounts,
  onCommit,
  onClose,
}: {
  field: QueryFilterField<Row>
  operatorId: FilterOperatorId
  values: readonly string[]
  facetCounts?: Record<string, number>
  onCommit: (nextValues: string[]) => void
  onClose: () => void
}) {
  const op = getOperator(operatorId)
  const arity = op?.arity ?? "single"
  const [query, setQuery] = React.useState("")
  const [draftA, setDraftA] = React.useState(values[0] ?? "")
  const [draftB, setDraftB] = React.useState(values[1] ?? "")

  // Select / Multiselect / Boolean option list
  if (
    field.kind === "select" ||
    field.kind === "multiselect" ||
    field.kind === "boolean"
  ) {
    const options =
      field.kind === "boolean"
        ? (field.options ?? [
            { value: "true", label: "Yes" },
            { value: "false", label: "No" },
          ])
        : (field.options ?? [])
    const needle = query.trim().toLowerCase()
    const visible = needle
      ? options.filter((o) => o.label.toLowerCase().includes(needle))
      : options
    const selectedSet = new Set(values)
    const isMulti = arity === "multi"

    return (
      <div data-slot="filter-editor" className="flex w-56 flex-col">
        {options.length > 6 ? (
          <div className="flex items-center gap-1.5 border-b border-border bg-overlay-band/60 px-2.5 py-1.5">
            <SearchIcon
              className="size-3.5 shrink-0 text-muted-foreground"
              aria-hidden
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${field.label.toLowerCase()}...`}
              aria-label={`Search ${field.label}`}
              className="h-6 w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
          </div>
        ) : null}
        <div
          role="listbox"
          aria-label={field.label}
          aria-multiselectable={isMulti || undefined}
          className="flex max-h-60 flex-col gap-0.5 overflow-y-auto p-1"
        >
          {visible.length === 0 ? (
            <div className="px-2 py-3 text-center text-xs text-muted-foreground">
              No matching options
            </div>
          ) : (
            visible.map((option) => {
              const selected = selectedSet.has(option.value)
              const count =
                facetCounts !== undefined
                  ? (facetCounts[option.value] ?? 0)
                  : option.count
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    if (isMulti) {
                      const next = selected
                        ? values.filter((v) => v !== option.value)
                        : [...values, option.value]
                      onCommit(next)
                    } else {
                      onCommit([option.value])
                      onClose()
                    }
                  }}
                  className={cn(
                    "flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-sm transition-colors outline-none hover:bg-accent focus-visible:bg-accent",
                    selected && "font-medium text-foreground"
                  )}
                >
                  {isMulti ? (
                    <Checkbox
                      checked={selected}
                      tabIndex={-1}
                      aria-hidden="true"
                      className="pointer-events-none"
                    />
                  ) : null}
                  {option.dotClass ? (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-2 shrink-0 rounded-full",
                        option.dotClass
                      )}
                    />
                  ) : null}
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  {count !== undefined ? (
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {count}
                    </span>
                  ) : null}
                  {!isMulti && selected ? (
                    <CheckIcon
                      className="size-3.5 shrink-0 text-foreground"
                      aria-hidden
                    />
                  ) : null}
                </button>
              )
            })
          )}
        </div>
      </div>
    )
  }

  // Range editor (number or date `between` / `not_between`)
  if (arity === "range") {
    const inputType = field.kind === "date" ? "date" : "number"
    const canCommit = Boolean(draftA.trim() && draftB.trim())
    return (
      <form
        data-slot="filter-editor"
        className="flex w-64 flex-col gap-2.5 p-2.5"
        onSubmit={(event) => {
          event.preventDefault()
          if (!canCommit) return
          onCommit([draftA.trim(), draftB.trim()])
          onClose()
        }}
      >
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
          <Input
            type={inputType}
            value={draftA}
            onChange={(e) => setDraftA(e.target.value)}
            placeholder={field.placeholder ?? "From"}
            aria-label={`${field.label} from`}
            className="h-8 tabular-nums"
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type={inputType}
            value={draftB}
            onChange={(e) => setDraftB(e.target.value)}
            placeholder={field.placeholder ?? "To"}
            aria-label={`${field.label} to`}
            className="h-8 tabular-nums"
          />
        </div>
        <div className="flex items-center justify-end gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-7 text-xs"
          >
            Discard
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={!canCommit}
            className="h-7 text-xs"
          >
            Apply
          </Button>
        </div>
      </form>
    )
  }

  // Single text / number / date editor with explicit ✓ / × commit controls
  const inputType =
    field.kind === "number"
      ? "number"
      : field.kind === "date"
        ? "date"
        : "text"
  return (
    <form
      data-slot="filter-editor"
      className="flex w-64 items-center gap-1 p-2"
      onSubmit={(event) => {
        event.preventDefault()
        const trimmed = draftA.trim()
        onCommit(trimmed ? [trimmed] : [])
        onClose()
      }}
    >
      <Input
        type={inputType}
        value={draftA}
        onChange={(e) => setDraftA(e.target.value)}
        placeholder={field.placeholder ?? `Enter ${field.label.toLowerCase()}...`}
        aria-label={field.label}
        className={cn("h-8 flex-1", field.kind !== "text" && "tabular-nums")}
      />
      <Button
        type="submit"
        variant="outline"
        size="icon"
        aria-label={`Apply ${field.label}`}
        className="size-8 shrink-0"
      >
        <CheckIcon className="size-3.5" aria-hidden />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Discard ${field.label}`}
        onClick={onClose}
        className="size-8 shrink-0 text-muted-foreground"
      >
        <XIcon className="size-3.5" aria-hidden />
      </Button>
    </form>
  )
}

/* -------------------------------------------------------------------------- */
/* Joined 4-Segment Filter Chip (`Field | Operator | Value | ⋮`)              */
/* -------------------------------------------------------------------------- */

function FilterChip<Row>({
  rule,
  index,
  focused,
  field,
  facetCounts,
  autoOpen,
  onConsumeAutoOpen,
  onRequestAutoOpen,
  onFocusIndex,
  onUpdate,
  onDuplicate,
  onRemove,
}: {
  rule: FilterRule
  index: number
  focused: boolean
  field: QueryFilterField<Row>
  facetCounts?: Record<string, number>
  autoOpen: "operator" | "value" | null
  onConsumeAutoOpen: () => void
  onRequestAutoOpen: (stage: "operator" | "value") => void
  onFocusIndex: (index: number) => void
  onUpdate: (next: FilterRule) => void
  onDuplicate: () => void
  onRemove: () => void
}) {
  const [localOpOpen, setLocalOpOpen] = React.useState(false)
  const [localValOpen, setLocalValOpen] = React.useState(false)

  const opOpen = localOpOpen || autoOpen === "operator"
  const valOpen = localValOpen || autoOpen === "value"

  const handleOpOpenChange = (next: boolean) => {
    setLocalOpOpen(next)
    if (autoOpen === "operator") onConsumeAutoOpen()
  }

  const handleValOpenChange = (next: boolean) => {
    setLocalValOpen(next)
    if (autoOpen === "value") onConsumeAutoOpen()
  }

  const operators = operatorsForField(field)
  const activeOp = getOperator(rule.operator)
  const incomplete = rule.operator === null
  const showValueSegment = !incomplete && activeOp?.arity !== "none"
  const canNegate = Boolean(activeOp?.negatesTo)

  const optionByValue = React.useMemo(
    () => new Map((field.options ?? []).map((o) => [o.value, o])),
    [field.options]
  )

  const renderValueLabel = () => {
    if (rule.values.length === 0) {
      return (
        <span className="text-muted-foreground">
          {field.placeholder ?? `any ${field.label.toLowerCase()}`}
        </span>
      )
    }

    if (activeOp?.arity === "range") {
      const suffix = field.unit ? ` ${field.unit}` : ""
      return (
        <span className="font-medium text-foreground tabular-nums">
          {rule.values[0]}
          {suffix} &ndash; {rule.values[1] ?? "..."}
          {suffix}
        </span>
      )
    }

    if (
      field.kind === "select" ||
      field.kind === "multiselect" ||
      field.kind === "boolean"
    ) {
      const selectedOptions = rule.values.map((v) => ({
        value: v,
        label:
          optionByValue.get(v)?.label ??
          (field.kind === "boolean" ? (v === "true" ? "Yes" : "No") : v),
        dotClass: optionByValue.get(v)?.dotClass,
      }))
      const dots = selectedOptions.filter((o) => o.dotClass).slice(0, 3)
      if (selectedOptions.length === 1) {
        const only = selectedOptions[0]
        return (
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
            {only.dotClass ? (
              <span
                aria-hidden="true"
                className={cn("size-2 shrink-0 rounded-full", only.dotClass)}
              />
            ) : null}
            <span className="max-w-36 truncate">{only.label}</span>
          </span>
        )
      }
      return (
        <span className="inline-flex items-center gap-1.5 font-medium text-foreground tabular-nums">
          {dots.length > 0 ? (
            <span className="inline-flex items-center gap-1" aria-hidden="true">
              {dots.map((d) => (
                <span
                  key={d.value}
                  className={cn("size-2 shrink-0 rounded-full", d.dotClass)}
                />
              ))}
            </span>
          ) : null}
          <span>{selectedOptions.length} selected</span>
        </span>
      )
    }

    const suffix = field.unit ? ` ${field.unit}` : ""
    return (
      <span
        className={cn(
          "max-w-40 truncate font-medium text-foreground",
          field.kind !== "text" && "tabular-nums"
        )}
      >
        {rule.values[0]}
        {suffix}
      </span>
    )
  }

  return (
    <ButtonGroup
      data-slot="filter-chip"
      data-rule-id={rule.id}
      data-index={index}
      data-incomplete={incomplete ? "true" : undefined}
      tabIndex={focused ? 0 : -1}
      onFocus={() => onFocusIndex(index)}
      className="h-8 max-w-full rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {/* Segment 1: Static Field anchor (never disappears) */}
      <div
        data-slot="filter-field"
        className="inline-flex h-8 cursor-default items-center gap-1.5 rounded-l-lg border border-input bg-card px-2.5 text-sm font-medium text-foreground select-none dark:bg-input/30 [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground"
      >
        {field.icon}
        <span className="truncate">{field.label}</span>
      </div>

      {/* Segment 2: Operator popover */}
      <Popover open={opOpen} onOpenChange={handleOpOpenChange}>
        <PopoverTrigger
          render={
            <button
              type="button"
              data-slot="filter-operator"
              aria-label={`${field.label} condition`}
              className={cn(
                SEGMENT_TRIGGER,
                incomplete ? "font-medium text-foreground" : "text-muted-foreground"
              )}
            />
          }
        >
          {activeOp?.label ?? "Select condition"}
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={6}
          className="w-48 p-1"
        >
          <div role="listbox" aria-label={`${field.label} operators`} className="flex flex-col gap-0.5">
            {operators.map((op) => {
              const selected = op.id === rule.operator
              return (
                <button
                  key={op.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    const nextValues = coerceValues(rule.values, op.arity)
                    onUpdate({
                      ...rule,
                      operator: op.id,
                      values: nextValues,
                    })
                    setLocalOpOpen(false)
                    if (op.arity !== "none" && nextValues.length === 0) {
                      onRequestAutoOpen("value")
                    } else if (autoOpen === "operator") {
                      onConsumeAutoOpen()
                    }
                  }}
                  className={cn(
                    "flex h-8 w-full items-center justify-between gap-2 rounded-md px-2 text-left text-sm transition-colors outline-none hover:bg-accent focus-visible:bg-accent",
                    selected ? "font-medium text-foreground" : "text-foreground/85"
                  )}
                >
                  <span>{op.label}</span>
                  {selected ? (
                    <CheckIcon className="size-3.5 shrink-0" aria-hidden />
                  ) : null}
                </button>
              )
            })}
          </div>
        </PopoverContent>
      </Popover>

      {/* Segment 3: Value popover (omitted for nullary operators like is empty) */}
      {showValueSegment && activeOp ? (
        <Popover open={valOpen} onOpenChange={handleValOpenChange}>
          <PopoverTrigger
            render={
              <button
                type="button"
                data-slot="filter-value"
                aria-label={`${field.label} value`}
                className={SEGMENT_TRIGGER}
              />
            }
          >
            {renderValueLabel()}
          </PopoverTrigger>
          <PopoverContent align="start" sideOffset={6} className="w-auto p-0">
            <FilterValueEditor
              key={`${rule.id}:${activeOp.id}:${valOpen ? "open" : "closed"}`}
              field={field}
              operatorId={activeOp.id}
              values={rule.values}
              facetCounts={facetCounts}
              onCommit={(nextValues) =>
                onUpdate({ ...rule, values: nextValues })
              }
              onClose={() => handleValOpenChange(false)}
            />
          </PopoverContent>
        </Popover>
      ) : null}

      {/* Segment 4: Chip Actions (Duplicate / Negate / Remove) */}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <button
              type="button"
              data-slot="filter-actions"
              aria-label={`${field.label} filter actions`}
              className={cn(
                SEGMENT_TRIGGER,
                "size-8 justify-center px-0 text-muted-foreground hover:text-foreground"
              )}
            />
          }
        >
          <EllipsisVerticalIcon className="size-3.5" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={6} className="min-w-36">
          <DropdownMenuItem onClick={onDuplicate}>
            <CopyIcon className="size-3.5" aria-hidden />
            Duplicate
          </DropdownMenuItem>
          {canNegate ? (
            <DropdownMenuItem
              onClick={() => {
                const negated = negateRule(rule)
                if (negated) onUpdate(negated)
              }}
            >
              <ArrowLeftRightIcon className="size-3.5" aria-hidden />
              Negate
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={onRemove}>
            <Trash2Icon className="size-3.5" aria-hidden />
            Remove
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </ButtonGroup>
  )
}

/* -------------------------------------------------------------------------- */
/* QueryFilters Toolbar                                                       */
/* -------------------------------------------------------------------------- */

/**
 * Progressive-disclosure structured query filter bar built on Base UI
 * (`Popover`, `DropdownMenu`, `ButtonGroup`) and `lib/filter-engine.ts`.
 *
 * - At rest: renders a single quiet `Filters` trigger (plus optional `leading`
 *   control such as `SearchInput` and `trailing` control such as `Columns`).
 * - Picking an attribute creates an incomplete 4-segment `FilterChip`
 *   (`Field | Operator | Value | ⋮`) and auto-advances `Operator -> Value`.
 * - Optionally accepts `rows` to compute live self-excluding cross-facet
 *   counts inside select / multi-select editors.
 */
export function QueryFilters<Row = Record<string, unknown>>({
  fields,
  rules,
  onChange,
  rows,
  leading,
  trailing,
  addLabel = "Filters",
  clearLabel = "Clear",
  className,
}: {
  fields: readonly QueryFilterField<Row>[]
  rules: readonly FilterRule[]
  onChange: (next: FilterRule[]) => void
  /** Optional dataset for live self-excluding cross-facet option counts. */
  rows?: readonly Row[]
  /** Optional leading control (e.g. pinned `SearchInput`). */
  leading?: React.ReactNode
  /** Optional trailing toolbar control (e.g. `Columns` button). */
  trailing?: React.ReactNode
  addLabel?: string
  clearLabel?: string
  className?: string
}) {
  const [pickerOpen, setPickerOpen] = React.useState(false)
  const [attrQuery, setAttrQuery] = React.useState("")
  const [autoOpen, setAutoOpen] = React.useState<AutoOpenTarget>(null)
  const [focusedIndex, setFocusedIndex] = React.useState(0)
  const toolbarRef = React.useRef<HTMLDivElement>(null)

  const fieldMap = React.useMemo(
    () => new Map(fields.map((f) => [f.id, f])),
    [fields]
  )

  const filteredFields = React.useMemo(() => {
    const needle = attrQuery.trim().toLowerCase()
    if (!needle) return fields
    return fields.filter((f) => f.label.toLowerCase().includes(needle))
  }, [fields, attrQuery])

  const facetCountsByField = React.useMemo(() => {
    if (!rows) return undefined
    const map = new Map<string, Record<string, number>>()
    for (const field of fields) {
      if (field.kind === "select" || field.kind === "multiselect") {
        map.set(field.id, computeFieldFacetCounts(rows, rules, field, fields))
      }
    }
    return map
  }, [rows, rules, fields])

  const addAttribute = (field: QueryFilterField<Row>) => {
    const id = makeRuleId()
    const nextRule: FilterRule = {
      id,
      field: field.id,
      operator: field.defaultOperator ?? null,
      values: [],
    }
    onChange([...rules, nextRule])
    setPickerOpen(false)
    setAttrQuery("")
    setAutoOpen({
      ruleId: id,
      stage: field.defaultOperator ? "value" : "operator",
    })
  }

  const updateRule = (id: string, next: FilterRule) => {
    onChange(rules.map((r) => (r.id === id ? next : r)))
  }

  const duplicateRule = (rule: FilterRule) => {
    const idx = rules.findIndex((r) => r.id === rule.id)
    const copy: FilterRule = { ...rule, id: makeRuleId() }
    const next = [...rules]
    next.splice(idx + 1, 0, copy)
    onChange(next)
  }

  const removeRule = (id: string) => {
    const idx = rules.findIndex((r) => r.id === id)
    const next = rules.filter((r) => r.id !== id)
    onChange(next)
    if (next.length > 0) {
      const nextIdx = Math.min(idx, next.length - 1)
      setFocusedIndex(nextIdx)
      requestAnimationFrame(() => {
        toolbarRef.current
          ?.querySelector<HTMLElement>(
            `[data-slot="filter-chip"][data-index="${nextIdx}"]`
          )
          ?.focus()
      })
    }
  }

  const handleToolbarKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null
    if (!target || target.dataset.slot !== "filter-chip") return
    const current = Number(target.dataset.index ?? 0)
    if (Number.isNaN(current)) return

    let nextIndex: number | null = null
    if (event.key === "ArrowRight") {
      nextIndex = (current + 1) % rules.length
    } else if (event.key === "ArrowLeft") {
      nextIndex = (current - 1 + rules.length) % rules.length
    } else if (event.key === "Home") {
      nextIndex = 0
    } else if (event.key === "End") {
      nextIndex = rules.length - 1
    } else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault()
      const rule = rules[current]
      if (rule) removeRule(rule.id)
      return
    }

    if (nextIndex !== null) {
      event.preventDefault()
      setFocusedIndex(nextIndex)
      toolbarRef.current
        ?.querySelector<HTMLElement>(
          `[data-slot="filter-chip"][data-index="${nextIndex}"]`
        )
        ?.focus()
    }
  }

  const empty = rules.length === 0
  const safeFocusIdx = Math.min(focusedIndex, Math.max(0, rules.length - 1))

  return (
    <div
      ref={toolbarRef}
      role="toolbar"
      aria-label="Query filters"
      aria-orientation="horizontal"
      data-slot="filters"
      data-empty={empty ? "true" : undefined}
      onKeyDown={handleToolbarKeyDown}
      className={cn(
        "flex flex-wrap items-center gap-2",
        className
      )}
    >
      {leading}

      {rules.map((rule, index) => {
        const field = fieldMap.get(rule.field)
        if (!field) return null
        return (
          <FilterChip
            key={rule.id}
            rule={rule}
            index={index}
            focused={index === safeFocusIdx}
            field={field}
            facetCounts={facetCountsByField?.get(field.id)}
            autoOpen={autoOpen?.ruleId === rule.id ? autoOpen.stage : null}
            onConsumeAutoOpen={() => setAutoOpen(null)}
            onRequestAutoOpen={(stage) =>
              setAutoOpen({ ruleId: rule.id, stage })
            }
            onFocusIndex={setFocusedIndex}
            onUpdate={(next) => updateRule(rule.id, next)}
            onDuplicate={() => duplicateRule(rule)}
            onRemove={() => removeRule(rule.id)}
          />
        )
      })}

      {/* Add Filter Attribute Cascader */}
      <Popover
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onOpenChangeComplete={(next) => {
          if (!next) setAttrQuery("")
        }}
      >
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="default"
              data-slot="filters-add"
              className="gap-1.5 text-muted-foreground hover:text-foreground"
            />
          }
        >
          <ListFilterIcon className="size-3.5" aria-hidden />
          <span>{addLabel}</span>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={6}
          className="w-56 p-0"
          data-slot="cascader-panel"
        >
          {fields.length > 5 ? (
            <div className="flex items-center gap-1.5 border-b border-border bg-overlay-band/60 px-2.5 py-1.5">
              <SearchIcon
                className="size-3.5 shrink-0 text-muted-foreground"
                aria-hidden
              />
              <input
                type="text"
                value={attrQuery}
                onChange={(e) => setAttrQuery(e.target.value)}
                placeholder="Search attributes..."
                aria-label="Search attributes"
                className="h-6 w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
            </div>
          ) : null}
          <div
            role="listbox"
            aria-label="Filter attributes"
            className="flex max-h-64 flex-col gap-0.5 overflow-y-auto p-1"
          >
            {filteredFields.length === 0 ? (
              <div className="px-2 py-3 text-center text-xs text-muted-foreground">
                No matching attributes
              </div>
            ) : (
              filteredFields.map((field) => (
                <button
                  key={field.id}
                  type="button"
                  role="option"
                  aria-selected={false}
                  data-slot="cascader-item"
                  onClick={() => addAttribute(field)}
                  className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-sm text-foreground transition-colors outline-none hover:bg-accent focus-visible:bg-accent [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground"
                >
                  {field.icon}
                  <span className="truncate">{field.label}</span>
                </button>
              ))
            )}
          </div>
        </PopoverContent>
      </Popover>

      {!empty ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onChange([])}
          className="h-8 gap-1.5 text-muted-foreground hover:text-foreground"
        >
          <RotateCcwIcon className="size-3.5" aria-hidden />
          {clearLabel}
        </Button>
      ) : null}

      {trailing ? <div className="ms-auto flex items-center gap-2">{trailing}</div> : null}
    </div>
  )
}
