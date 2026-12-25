"use client"

import { useState } from "react"

import { demoApi } from "@/app/demo/_lib/api"
import { SETTINGS_CHECKS } from "@/app/demo/_lib/field-checks"
import {
  DEMO_NOW,
  ITEM_CATEGORIES,
  type DemoSettings,
  type ItemCategory,
} from "@/app/demo/_lib/store"
import { ActionButton } from "@/components/kit/action-button"
import { ChangeList } from "@/components/kit/change-list"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { DateField, DateTimeField } from "@/components/kit/date-field"
import { FormBar } from "@/components/kit/form-bar"
import {
  FieldRow,
  FormCard,
  FormField,
  FormGrid,
} from "@/components/kit/form-layout"
import { useFormState, type FormSpec } from "@/components/kit/form-state"
import { KeyValueGrid } from "@/components/kit/key-value-grid"
import { LeaveGuardDialog, useLeaveGuard } from "@/components/kit/leave-guard"
import { NumberField } from "@/components/kit/number-field"
import { PageHeader } from "@/components/kit/page-header"
import { SecretField } from "@/components/kit/secret-field"
import { SelectField } from "@/components/kit/select-field"
import { Tag } from "@/components/kit/tag"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Slider, SliderValue } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { toast } from "@/components/ui/toast"
import { describeError, fieldErrors } from "@/lib/api"
import { plural, slot, withUnit } from "@/lib/format"

type SettingsDraft = Omit<
  DemoSettings,
  "refreshIntervalSec" | "retentionDays" | "exportBatchLimit"
> & {
  refreshIntervalSec: number | null
  retentionDays: number | null
  exportBatchLimit: number | null
}

const categoryLabel = (value: ItemCategory) =>
  value[0].toUpperCase() + value.slice(1)
const dateText = (value: string) => (value ? slot(value, DEMO_NOW) : "empty")

const FIELDS: FormSpec<SettingsDraft> = {
  workspaceName: {
    label: "Workspace name",
    check: SETTINGS_CHECKS.workspaceName,
  },
  refreshIntervalSec: {
    label: "Refresh interval",
    show: (value) => (value === null ? "empty" : withUnit(value, "s")),
    check: SETTINGS_CHECKS.refreshIntervalSec,
  },
  retentionDays: {
    label: "Audit retention",
    show: (value) => (value === null ? "empty" : plural(value, "day")),
    check: SETTINGS_CHECKS.retentionDays,
  },
  defaultCategory: { label: "Default category", show: categoryLabel },
  exportBatchLimit: {
    label: "Export batch limit",
    show: (value) => (value === null ? "empty" : plural(value, "row")),
    check: SETTINGS_CHECKS.exportBatchLimit,
  },
  samplingThresholdPct: {
    label: "Alert sampling threshold",
    show: (value) => `${value}%`,
  },
  maintenanceDate: { label: "Maintenance", show: dateText },
  scheduledFreezeAt: { label: "Freeze (UTC)", show: dateText },
  digestEnabled: { label: "Daily summary digest" },
  strictValidation: { label: "Strict slug validation" },
  alertWebhook: {
    label: "Alert webhook URL",
    check: SETTINGS_CHECKS.alertWebhook,
  },
  signingKey: {
    label: "Webhook signing key",
    show: (value, role) =>
      value ? (role === "to" ? "new key" : "current") : "empty",
  },
  maintenanceMode: { label: "Workspace maintenance mode" },
}

const CATEGORY_OPTIONS = ITEM_CATEGORIES.map((c) => ({
  value: c,
  label: categoryLabel(c),
}))

/**
 * Settings on one page (`/demo/settings`): one draft and one Save for all the
 * cards, so nothing that Save covers hides behind a tab. Save asks first,
 * with the old and new values.
 */
export function SettingsScreen({ initial }: { initial: DemoSettings }) {
  const [freezeTimeError, setFreezeTimeError] = useState<string | null>(null)
  const { form, formRef } = useFormState<SettingsDraft>(initial, {
    ...FIELDS,
    scheduledFreezeAt: {
      ...FIELDS.scheduledFreezeAt,
      check: () => freezeTimeError,
    },
  })
  const [saving, setSaving] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const guard = useLeaveGuard(form.dirty)
  const { edits, changes } = form

  /** Checked before asking to save: never two clicks to learn of one mistake. */
  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || !form.dirty) return
    if (form.check()) setConfirmOpen(true)
  }

  async function save() {
    setSaving(true)
    try {
      const next = await demoApi.updateSettings({
        // An untouched field is undefined here, so it is not sent.
        ...edits,
        refreshIntervalSec: edits.refreshIntervalSec ?? undefined,
        retentionDays: edits.retentionDays ?? undefined,
        exportBatchLimit: edits.exportBatchLimit ?? undefined,
      })
      form.saveAs(next)
      setConfirmOpen(false)
      toast.add({ title: "Saved settings", type: "success" })
    } catch (err) {
      const { fields, other } = fieldErrors(err, Object.keys(FIELDS))
      // Anything but a 422 is the ConfirmDialog's to show: it stays open.
      if (Object.keys(fields).length === 0 && other.length === 0)
        throw new Error(describeError(err))
      setConfirmOpen(false)
      form.fail(err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader title="Settings" />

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
                <FormField form={form} name="workspaceName" id="workspace-name">
                  {({ id, value, onChange, invalid }) => (
                    <Input
                      id={id}
                      value={value}
                      onChange={(e) => onChange(e.target.value)}
                      aria-invalid={invalid}
                      autoComplete="off"
                    />
                  )}
                </FormField>

                <FieldRow>
                  <FormField
                    form={form}
                    name="refreshIntervalSec"
                    id="refresh-sec"
                  >
                    {({ id, value, onChange, invalid }) => (
                      <NumberField
                        id={id}
                        value={value}
                        onValueChange={onChange}
                        min={5}
                        max={3600}
                        step={5}
                        unit="s"
                        invalid={invalid}
                      />
                    )}
                  </FormField>
                  <FormField
                    form={form}
                    name="retentionDays"
                    id="retention-days"
                  >
                    {({ id, value, onChange, invalid }) => (
                      <NumberField
                        id={id}
                        value={value}
                        onValueChange={onChange}
                        min={7}
                        max={365}
                        step={1}
                        unit="days"
                        invalid={invalid}
                      />
                    )}
                  </FormField>
                </FieldRow>

                <FormField
                  form={form}
                  name="defaultCategory"
                  id="default-category"
                >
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
              </FormCard>

              <FormCard title="Security &amp; alerts">
                <FormField
                  form={form}
                  name="alertWebhook"
                  id="alert-webhook"
                  optional
                >
                  {({ id, value, onChange, invalid }) => (
                    <Input
                      id={id}
                      type="url"
                      translate="no"
                      value={value}
                      onChange={(e) => onChange(e.target.value)}
                      aria-invalid={invalid}
                    />
                  )}
                </FormField>

                <FormField
                  form={form}
                  name="signingKey"
                  id="settings-signing-key"
                  was="New key. The old one works until you save."
                  undo={false}
                >
                  {({ id, value, onChange }) => (
                    <SecretField
                      id={id}
                      label="Webhook signing key"
                      value={value}
                      rotated={value !== form.saved.signingKey}
                      onRotate={() =>
                        onChange(
                          `wk_live_rot_${Math.random().toString(16).slice(2, 10)}9a4c2e1b`
                        )
                      }
                      onUndo={() => form.undo("signingKey")}
                    />
                  )}
                </FormField>

                <FormField
                  form={form}
                  name="maintenanceMode"
                  id="maintenance-mode"
                  layout="switch"
                  hint="Pause background dispatchers while you change the setup"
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
              </FormCard>
            </>
          }
          right={
            <>
              <FormCard title="Scheduling &amp; limits">
                <FieldRow>
                  <FormField
                    form={form}
                    name="exportBatchLimit"
                    id="export-batch-limit"
                  >
                    {({ id, value, onChange, invalid }) => (
                      <NumberField
                        id={id}
                        value={value}
                        onValueChange={onChange}
                        min={100}
                        max={10_000}
                        step={100}
                        unit="rows"
                        invalid={invalid}
                      />
                    )}
                  </FormField>
                  <FormField
                    form={form}
                    name="samplingThresholdPct"
                    id="sampling-threshold"
                  >
                    {({ id, labelId, value, onChange }) => (
                      <div className="flex min-h-8 items-center gap-3 in-data-[slot=field]:max-sm:min-h-10 in-data-[slot=field]:pointer-coarse:min-h-10">
                        <Slider
                          id={id}
                          aria-labelledby={labelId}
                          min={10}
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
                </FieldRow>

                <FieldRow wide>
                  <FormField
                    form={form}
                    name="maintenanceDate"
                    id="settings-maint-date"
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
                    name="scheduledFreezeAt"
                    id="settings-freeze-at"
                    error={freezeTimeError}
                    optional
                  >
                    {({ id, value, onChange, invalid }) => (
                      <DateTimeField
                        id={id}
                        label="Freeze (UTC)"
                        placeholder="No date"
                        direction="future"
                        today={DEMO_NOW.slice(0, 10)}
                        value={value}
                        onChange={onChange}
                        onTimeErrorChange={setFreezeTimeError}
                        aria-invalid={invalid}
                      />
                    )}
                  </FormField>
                </FieldRow>
              </FormCard>

              <FormCard title="Defaults &amp; safeguards">
                <FormField
                  form={form}
                  name="digestEnabled"
                  id="digest-enabled"
                  layout="switch"
                  hint="Send one daily rollup of degraded or failed items"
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
                <FormField
                  form={form}
                  name="strictValidation"
                  id="strict-validation"
                  layout="switch"
                  hint="Reject names that are not a plain slug"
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
              </FormCard>

              <Card>
                <CardHeader>
                  <CardTitle as="h2">Environment overrides</CardTitle>
                  <CardAction>
                    <Tag>Read-only</Tag>
                  </CardAction>
                </CardHeader>
                <CardContent>
                  <KeyValueGrid
                    order={[
                      "region",
                      "proxyTrust",
                      "retentionFloorDays",
                      "maxBatchRows",
                    ]}
                    labels={{
                      region: "Region",
                      proxyTrust: "Proxy trust",
                      retentionFloorDays: "Retention floor (days)",
                      maxBatchRows: "Max batch rows",
                    }}
                    mono={["region"]}
                    values={{
                      region: "eu-west-1",
                      proxyTrust: "header-verified",
                      retentionFloorDays: 7,
                      maxBatchRows: 10000,
                    }}
                  />
                </CardContent>
              </Card>
            </>
          }
        />

        <FormBar form={form}>
          <Button
            type="button"
            variant="outline"
            disabled={!form.dirty || saving}
            onClick={form.discard}
          >
            Discard
          </Button>
          <ActionButton
            type="submit"
            busy={saving}
            disabled={!form.dirty}
          >
            Save settings
          </ActionButton>
        </FormBar>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        className="sm:max-w-md"
        title={`Save ${plural(changes.length, "change")}?`}
        description={
          <ChangeList
            changes={changes.map((change) =>
              change.name === "alertWebhook"
                ? { ...change, mono: true }
                : change
            )}
          />
        }
        action="Save settings"
        destructive={false}
        onConfirm={save}
      />
      <LeaveGuardDialog
        guard={guard}
        changes={changes.map((change) => change.label)}
      />
    </>
  )
}
