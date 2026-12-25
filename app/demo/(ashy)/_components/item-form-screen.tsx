"use client"

import { useState } from "react"

import { demoApi } from "@/app/demo/_lib/api"
import {
  concurrencyIssue,
  DEFAULT_POLICY,
  ITEM_NAME_RULE,
  itemNameIssue,
  policyIssue,
  timeoutIssue,
} from "@/app/demo/_lib/field-checks"
import { ITEM_STATUS } from "@/app/demo/_lib/filters"
import {
  DEMO_NOW,
  ITEM_CATEGORIES,
  ITEM_OWNERS,
  ITEM_TAGS,
  OWNER_ROLES,
  type ItemCategory,
  type WorkspaceItem,
} from "@/app/demo/_lib/store"
import { ActionButton } from "@/components/kit/action-button"
import { CodeEditor } from "@/components/kit/code-editor"
import { DateField, DateTimeField } from "@/components/kit/date-field"
import { FormBar } from "@/components/kit/form-bar"
import {
  FieldRow,
  FormCard,
  FormField,
  FormGrid,
} from "@/components/kit/form-layout"
import { useFormState, type FormSpec } from "@/components/kit/form-state"
import { LeaveGuardDialog, useLeaveGuard } from "@/components/kit/leave-guard"
import { MultiSelect } from "@/components/kit/multi-select"
import { NumberField } from "@/components/kit/number-field"
import { PageHeader } from "@/components/kit/page-header"
import { SearchSelect } from "@/components/kit/search-select"
import { SecretField } from "@/components/kit/secret-field"
import { SelectField } from "@/components/kit/select-field"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Slider, SliderValue } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { plural, slot, withUnit } from "@/lib/format"
import { MIN_ACTION_MS } from "@/lib/min-duration"

type ItemDraft = Pick<
  WorkspaceItem,
  | "name"
  | "category"
  | "owner"
  | "tags"
  | "description"
  | "webhookSecret"
  | "sampleRate"
  | "maintenanceDate"
  | "nextRunAt"
  | "autoRetry"
  | "policyJson"
> & { concurrency: number | null; timeoutMs: number | null }

const NEW_ITEM: ItemDraft = {
  name: "",
  category: "sync",
  owner: ITEM_OWNERS[0],
  tags: [],
  description: "",
  webhookSecret: "",
  concurrency: 8,
  timeoutMs: 3000,
  sampleRate: 50,
  maintenanceDate: "",
  nextRunAt: "",
  autoRetry: true,
  policyJson: DEFAULT_POLICY,
}

const categoryLabel = (value: ItemCategory) =>
  value[0].toUpperCase() + value.slice(1)
const dateText = (value: string) => (value ? slot(value, DEMO_NOW) : "empty")

const FIELDS: FormSpec<ItemDraft> = {
  name: { label: "Name", check: itemNameIssue },
  category: { label: "Category", show: categoryLabel },
  owner: { label: "Owner" },
  tags: { label: "Tags" },
  description: { label: "Description" },
  webhookSecret: {
    label: "Webhook secret",
    show: (value, role) =>
      value ? (role === "to" ? "new secret" : "current") : "empty",
  },
  concurrency: {
    label: "Concurrency",
    show: (value) => (value === null ? "empty" : plural(value, "worker")),
    check: concurrencyIssue,
  },
  timeoutMs: {
    label: "Timeout",
    show: (value) => (value === null ? "empty" : withUnit(value, "ms")),
    check: timeoutIssue,
  },
  sampleRate: { label: "Sample rate", show: (value) => `${value}%` },
  maintenanceDate: { label: "Maintenance date", show: dateText },
  nextRunAt: { label: "Next run (UTC)", show: dateText },
  autoRetry: { label: "Auto-retry" },
  policyJson: {
    label: "Routing policy",
    show: (value) => plural(value.split("\n").length, "line"),
    check: policyIssue,
  },
}

const CATEGORY_OPTIONS = ITEM_CATEGORIES.map((c) => ({
  value: c,
  label: categoryLabel(c),
}))

const OWNER_OPTIONS = ITEM_OWNERS.map((o) => ({
  value: o,
  label: o,
  detail: OWNER_ROLES[o],
}))

const TAG_OPTIONS = ITEM_TAGS.map((t) => ({ value: t, label: t }))

/**
 * New and Edit item (`/demo/items/new`, `/demo/items/[id]/edit`): what it is
 * on the left, how it runs on the right. Each field says what it was and what
 * is wrong with it; the bar counts both.
 */
export function ItemFormScreen({ initial }: { initial?: WorkspaceItem }) {
  const [nextRunTimeError, setNextRunTimeError] = useState<string | null>(null)
  const { form, formRef } = useFormState<ItemDraft>(
    initial
      ? {
          name: initial.name,
          category: initial.category,
          owner: initial.owner,
          tags: initial.tags,
          description: initial.description,
          webhookSecret: initial.webhookSecret,
          concurrency: initial.concurrency,
          timeoutMs: initial.timeoutMs,
          sampleRate: initial.sampleRate,
          maintenanceDate: initial.maintenanceDate,
          nextRunAt: initial.nextRunAt,
          autoRetry: initial.autoRetry,
          policyJson: initial.policyJson,
        }
      : NEW_ITEM,
    {
      ...FIELDS,
      nextRunAt: {
        ...FIELDS.nextRunAt,
        check: () => nextRunTimeError,
      },
    },
    { isNew: !initial }
  )
  const [saving, setSaving] = useState(false)
  const guard = useLeaveGuard(form.dirty)
  const parent = initial ? `/demo/items/${initial.id}` : "/demo/items"

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || !form.dirty) return
    if (!form.check()) return
    const startedAt = performance.now()
    setSaving(true)
    try {
      // An untouched field is undefined here, so it is not sent.
      const { edits } = form
      const payload = {
        ...edits,
        concurrency: edits.concurrency ?? undefined,
        timeoutMs: edits.timeoutMs ?? undefined,
        // A new item has none yet: the backend makes it.
        webhookSecret: edits.webhookSecret || undefined,
      }
      const saved = initial
        ? await demoApi.updateItem(initial.id, payload)
        : await demoApi.createItem(payload)
      toast.add({
        title: initial ? `Saved ${saved.name}` : `Created ${saved.name}`,
        type: "success",
      })
      guard.done(`/demo/items/${saved.id}`)
    } catch (err) {
      const remaining = MIN_ACTION_MS - (performance.now() - startedAt)
      if (remaining > 0) {
        await new Promise<void>((resolve) => setTimeout(resolve, remaining))
      }
      form.fail(err)
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader
        title={
          initial ? (
            <>
              Edit{" "}
              <span translate="no" className="font-mono text-xl tracking-normal">
                {initial.name}
              </span>
            </>
          ) : (
            "New item"
          )
        }
        back={{ href: parent, label: initial ? initial.name : "Items" }}
        meta={
          initial ? (
            <>
              <StatusBadge look={statusOf(ITEM_STATUS, initial.status)} />
              <Tag mono>{initial.id}</Tag>
              <span className="text-xs text-muted-foreground">
                Updated <Time iso={initial.updatedAt} mode="ago" />
              </span>
            </>
          ) : undefined
        }
      />

      <form
        ref={formRef}
        // "dialog" sends nothing: before hydration, Enter would reload the page and lose the text.
        method="dialog"
        onSubmit={onSubmit}
        noValidate
      >
        <FormGrid
          left={
            <>
              <FormCard title="General">
                <FormField
                  form={form}
                  name="name"
                  id="item-name"
                  hint={ITEM_NAME_RULE}
                >
                  {({ id, value, onChange, invalid }) => (
                    <Input
                      id={id}
                      name="name"
                      value={value}
                      onChange={(e) => onChange(e.target.value)}
                      aria-invalid={invalid}
                      autoComplete="off"
                      spellCheck={false}
                      translate="no"
                      className="font-mono"
                    />
                  )}
                </FormField>

                <FieldRow>
                  <FormField form={form} name="category" id="item-category">
                    {({ id, labelId, value, onChange, invalid }) => (
                      <SelectField
                        id={id}
                        labelledBy={labelId}
                        value={value}
                        onValueChange={onChange}
                        aria-invalid={invalid}
                        options={CATEGORY_OPTIONS}
                      />
                    )}
                  </FormField>
                  <FormField form={form} name="owner" id="item-owner">
                    {({ id, labelId, value, onChange, invalid }) => (
                      <SearchSelect
                        id={id}
                        labelledBy={labelId}
                        value={value}
                        onChange={onChange}
                        placeholder="Select owner"
                        noun="owners"
                        invalid={invalid}
                        options={OWNER_OPTIONS}
                      />
                    )}
                  </FormField>
                </FieldRow>

                <FormField form={form} name="tags" id="item-tags" optional>
                  {({ id, labelId, value, onChange, invalid }) => (
                    <MultiSelect
                      multiple
                      id={id}
                      labelledBy={labelId}
                      value={value}
                      onChange={onChange}
                      placeholder="Select tags"
                      invalid={invalid}
                      options={TAG_OPTIONS}
                    />
                  )}
                </FormField>

                <FormField
                  form={form}
                  name="description"
                  id="item-description"
                  optional
                >
                  {({ id, value, onChange, invalid }) => (
                    <Textarea
                      id={id}
                      rows={3}
                      value={value}
                      onChange={(e) => onChange(e.target.value)}
                      aria-invalid={invalid}
                    />
                  )}
                </FormField>
              </FormCard>

              <FormCard title="Webhook secret">
                {initial ? (
                  <FormField
                    form={form}
                    name="webhookSecret"
                    id="edit-webhook-secret"
                    hideLabel
                    was="New secret. The old one works until you save."
                    undo={false}
                  >
                    {({ id, value, onChange }) => (
                      <SecretField
                        id={id}
                        label="Webhook secret"
                        value={value}
                        rotated={value !== initial.webhookSecret}
                        onRotate={() =>
                          onChange(
                            `whsec_demo_rot_${Math.random().toString(16).slice(2, 10)}`
                          )
                        }
                        onUndo={() => form.undo("webhookSecret")}
                      />
                    )}
                  </FormField>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Made when you create the item
                  </p>
                )}
              </FormCard>
            </>
          }
          right={
            <>
              <FormCard title="Runtime">
                <FieldRow>
                  <FormField
                    form={form}
                    name="concurrency"
                    id="item-concurrency"
                  >
                    {({ id, value, onChange, invalid }) => (
                      <NumberField
                        id={id}
                        value={value}
                        onValueChange={onChange}
                        min={1}
                        max={128}
                        step={1}
                        unit="workers"
                        invalid={invalid}
                      />
                    )}
                  </FormField>
                  <FormField form={form} name="timeoutMs" id="item-timeout">
                    {({ id, value, onChange, invalid }) => (
                      <NumberField
                        id={id}
                        value={value}
                        onValueChange={onChange}
                        min={100}
                        max={60_000}
                        step={100}
                        unit="ms"
                        invalid={invalid}
                      />
                    )}
                  </FormField>
                </FieldRow>

                <FormField form={form} name="sampleRate" id="item-sample">
                  {({ id, labelId, value, onChange }) => (
                    <div className="flex min-h-8 items-center gap-3 in-data-[slot=field]:max-sm:min-h-10 in-data-[slot=field]:pointer-coarse:min-h-10">
                      <Slider
                        id={id}
                        aria-labelledby={labelId}
                        min={0}
                        max={100}
                        step={5}
                        value={[value]}
                        onValueChange={(next) =>
                          onChange(Array.isArray(next) ? next[0] : next)
                        }
                      />
                      <SliderValue className="w-11 text-right max-sm:w-12">
                        {value}%
                      </SliderValue>
                    </div>
                  )}
                </FormField>

                <FormField
                  form={form}
                  name="autoRetry"
                  id="item-auto-retry"
                  layout="switch"
                  hint="Runs a failed batch again, as the routing policy says"
                >
                  {({ id, value, onChange, invalid }) => (
                    <Switch
                      id={id}
                      checked={value}
                      onCheckedChange={onChange}
                      aria-invalid={invalid}
                    />
                  )}
                </FormField>

                <FieldRow wide>
                  <FormField
                    form={form}
                    name="maintenanceDate"
                    id="item-maintenance"
                    optional
                  >
                    {({ id, labelId, value, onChange, invalid }) => (
                      <DateField
                        id={id}
                        labelledBy={labelId}
                        placeholder="No date"
                        direction="future"
                        today={DEMO_NOW.slice(0, 10)}
                        clearable
                        value={value}
                        onChange={onChange}
                        invalid={invalid}
                      />
                    )}
                  </FormField>
                  <FormField
                    form={form}
                    name="nextRunAt"
                    id="item-next-run"
                    error={nextRunTimeError}
                    optional
                  >
                    {({ id, value, onChange, invalid }) => (
                      <DateTimeField
                        id={id}
                        label="Next run (UTC)"
                        placeholder="No date"
                        direction="future"
                        today={DEMO_NOW.slice(0, 10)}
                        value={value}
                        onChange={onChange}
                        onTimeErrorChange={setNextRunTimeError}
                        aria-invalid={invalid}
                      />
                    )}
                  </FormField>
                </FieldRow>
              </FormCard>

              <FormCard title="Routing policy">
                <FormField
                  form={form}
                  name="policyJson"
                  id="item-policy"
                  hideLabel
                  was="Edited"
                >
                  {({ value, onChange, invalid }) => (
                    <CodeEditor
                      label="Routing policy JSON"
                      language="json"
                      minHeight="10rem"
                      value={value}
                      onChange={onChange}
                      invalid={invalid}
                    />
                  )}
                </FormField>
              </FormCard>
            </>
          }
        />

        <FormBar form={form}>
          <Button
            type="button"
            variant="outline"
            onClick={() => guard.leave(parent)}
          >
            Cancel
          </Button>
          <ActionButton
            type="submit"
            busy={saving}
            disabled={!form.dirty}
          >
            {initial ? "Save item" : "Create item"}
          </ActionButton>
        </FormBar>
      </form>
      <LeaveGuardDialog
        guard={guard}
        changes={form.changes.map((change) => change.label)}
      />
    </>
  )
}
