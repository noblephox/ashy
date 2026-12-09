"use client"

import { useState } from "react"
import { RefreshCwIcon, XIcon } from "lucide-react"

import { demoApi } from "@/app/demo/_lib/api"
import {
  DEMO_NOW,
  ITEM_CATEGORIES,
  type DemoSettings,
  type ItemCategory,
} from "@/app/demo/_lib/store"
import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { DateField, DateTimeField } from "@/components/kit/date-field"
import { Disclosure } from "@/components/kit/disclosure"
import { FormBar } from "@/components/kit/form-bar"
import { KeyValueGrid } from "@/components/kit/key-value-grid"
import { MainAside } from "@/components/kit/layout"
import { LeaveGuardDialog, useLeaveGuard } from "@/components/kit/leave-guard"
import { NumberField } from "@/components/kit/number-field"
import { PageHeader } from "@/components/kit/page-header"
import { SecretField } from "@/components/kit/secret-field"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "@/components/ui/toast"
import { describeError, fieldErrors } from "@/lib/api"

const FIELDS = [
  "workspaceName",
  "refreshIntervalSec",
  "retentionDays",
  "exportBatchLimit",
  "alertWebhook",
] as const

type SettingsTab = "general" | "scheduling" | "security"

type SettingsDraft = Omit<
  DemoSettings,
  "refreshIntervalSec" | "retentionDays" | "exportBatchLimit"
> & {
  refreshIntervalSec: number | null
  retentionDays: number | null
  exportBatchLimit: number | null
}

/**
 * Multi-tab settings screen (`/demo/settings`) obeying SKILL.md §5 #2 & #5:
 * - Passes `useLeaveGuard(dirty)` (never `dirty && !saving`).
 * - Shares one draft + `FormBar` + sticky `Pending changes` diff across 3 tabs.
 * - Surfaces validation errors on inactive tabs in `FormBar` `errors` AND
 *   marks offending tab triggers so Save never fails silently.
 */
export function SettingsScreen({ initial }: { initial: DemoSettings }) {
  const [saved, setSaved] = useState(initial)
  const [draft, setDraft] = useState<SettingsDraft>(initial)
  const [tab, setTab] = useState<SettingsTab>("general")
  const [saving, setSaving] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formErrors, setFormErrors] = useState<string[]>([])

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)
  const guard = useLeaveGuard(dirty)

  const changes: Array<{ label: string; from: string; to: string }> = []
  if (draft.workspaceName !== saved.workspaceName) {
    changes.push({
      label: "Workspace name",
      from: saved.workspaceName,
      to: draft.workspaceName || "—",
    })
  }
  if (draft.refreshIntervalSec !== saved.refreshIntervalSec) {
    changes.push({
      label: "Refresh interval",
      from: `${saved.refreshIntervalSec}s`,
      to: draft.refreshIntervalSec === null ? "—" : `${draft.refreshIntervalSec}s`,
    })
  }
  if (draft.retentionDays !== saved.retentionDays) {
    changes.push({
      label: "Audit retention",
      from: `${saved.retentionDays}d`,
      to: draft.retentionDays === null ? "—" : `${draft.retentionDays}d`,
    })
  }
  if (draft.defaultCategory !== saved.defaultCategory) {
    changes.push({
      label: "Default category",
      from: saved.defaultCategory,
      to: draft.defaultCategory,
    })
  }
  if (draft.digestEnabled !== saved.digestEnabled) {
    changes.push({
      label: "Daily summary digest",
      from: saved.digestEnabled ? "On" : "Off",
      to: draft.digestEnabled ? "On" : "Off",
    })
  }
  if (draft.strictValidation !== saved.strictValidation) {
    changes.push({
      label: "Strict slug validation",
      from: saved.strictValidation ? "On" : "Off",
      to: draft.strictValidation ? "On" : "Off",
    })
  }
  if (draft.exportBatchLimit !== saved.exportBatchLimit) {
    changes.push({
      label: "Export batch limit",
      from: `${saved.exportBatchLimit} rows`,
      to:
        draft.exportBatchLimit === null
          ? "—"
          : `${draft.exportBatchLimit} rows`,
    })
  }
  if (draft.samplingThresholdPct !== saved.samplingThresholdPct) {
    changes.push({
      label: "Alert sampling",
      from: `${saved.samplingThresholdPct}%`,
      to: `${draft.samplingThresholdPct}%`,
    })
  }
  if (draft.maintenanceDate !== saved.maintenanceDate) {
    changes.push({
      label: "Maintenance day",
      from: saved.maintenanceDate || "None",
      to: draft.maintenanceDate || "None",
    })
  }
  if (draft.scheduledFreezeAt !== saved.scheduledFreezeAt) {
    changes.push({
      label: "Scheduled freeze",
      from: saved.scheduledFreezeAt || "None",
      to: draft.scheduledFreezeAt || "None",
    })
  }
  if (draft.alertWebhook !== saved.alertWebhook) {
    changes.push({
      label: "Alert webhook",
      from: saved.alertWebhook || "none",
      to: draft.alertWebhook || "none",
    })
  }
  if (draft.signingKey !== saved.signingKey) {
    changes.push({
      label: "Signing key",
      from: "Current",
      to: "Rotated",
    })
  }
  if (draft.maintenanceMode !== saved.maintenanceMode) {
    changes.push({
      label: "Maintenance mode",
      from: saved.maintenanceMode ? "On" : "Off",
      to: draft.maintenanceMode ? "On" : "Off",
    })
  }

  const generalHasError = Boolean(
    errors.workspaceName || errors.refreshIntervalSec || errors.retentionDays
  )
  const schedulingHasError = Boolean(errors.exportBatchLimit)
  const securityHasError = Boolean(errors.alertWebhook)

  function surfaceCrossTabErrors(
    fieldMap: Record<string, string>,
    extra: string[] = []
  ) {
    const messages = [...extra]
    for (const [field, msg] of Object.entries(fieldMap)) {
      const ownerTab: SettingsTab =
        field === "exportBatchLimit"
          ? "scheduling"
          : field === "alertWebhook"
            ? "security"
            : "general"
      if (ownerTab !== tab) {
        const tabLabel =
          ownerTab === "scheduling"
            ? "Scheduling & limits"
            : ownerTab === "security"
              ? "Security & alerts"
              : "General"
        messages.push(`${tabLabel}: ${msg}`)
      }
    }
    setFormErrors(messages)
  }

  async function save() {
    const clientErrors: Record<string, string> = {}
    if (!draft.workspaceName.trim()) {
      clientErrors.workspaceName = "Workspace name is required."
    }
    if (draft.refreshIntervalSec === null) {
      clientErrors.refreshIntervalSec = "Enter a refresh interval."
    }
    if (draft.retentionDays === null) {
      clientErrors.retentionDays =
        "Enter a retention window between 7 and 365 days."
    }
    if (draft.exportBatchLimit === null) {
      clientErrors.exportBatchLimit =
        "Enter a batch limit between 100 and 10,000 rows."
    }
    if (Object.keys(clientErrors).length > 0) {
      setConfirmOpen(false)
      setErrors(clientErrors)
      surfaceCrossTabErrors(clientErrors)
      return
    }
    setSaving(true)
    setErrors({})
    setFormErrors([])
    try {
      const next = await demoApi.updateSettings({
        ...draft,
        refreshIntervalSec: draft.refreshIntervalSec!,
        retentionDays: draft.retentionDays!,
        exportBatchLimit: draft.exportBatchLimit!,
      })
      setSaved(next)
      setDraft(next)
      setConfirmOpen(false)
      toast.add({ title: "Workspace settings saved", type: "success" })
    } catch (err) {
      const parsed = fieldErrors(err, FIELDS)
      if (parsed) {
        setConfirmOpen(false)
        setErrors(parsed.fields)
        surfaceCrossTabErrors(parsed.fields, parsed.other)
      } else {
        // Non-422 errors propagate to ConfirmDialog so it stays open with role="alert".
        throw new Error(describeError(err))
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid gap-6">
      <PageHeader title="Settings" />

      <form
        onSubmit={(e) => {
          e.preventDefault()
          setConfirmOpen(true)
        }}
        noValidate
      >
        <MainAside
          aside={
            <Card>
              <CardHeader>
                <CardTitle>Pending changes</CardTitle>
              </CardHeader>
              <CardContent className="text-sm">
                {changes.length === 0 ? (
                  <p className="text-muted-foreground">
                    No unsaved edits. Changes appear here before you apply them.
                  </p>
                ) : (
                  <dl className="grid gap-3">
                    {changes.map((c) => (
                      <div key={c.label} className="grid gap-0.5">
                        <dt className="text-xs text-muted-foreground">
                          {c.label}
                        </dt>
                        <dd className="min-w-0 font-mono text-xs break-words">
                          <span className="text-muted-foreground line-through">
                            {c.from}
                          </span>{" "}
                          <span aria-hidden>→</span>{" "}
                          <span className="font-medium text-foreground">
                            {c.to}
                          </span>
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </CardContent>
            </Card>
          }
        >
          <Tabs
            value={tab}
            onValueChange={(next) => setTab(next as SettingsTab)}
            className="grid gap-6"
          >
            <TabsList>
              <TabsTrigger value="general" className="gap-1.5">
                General
                {generalHasError ? (
                  <span
                    className="size-1.5 rounded-full bg-destructive"
                    aria-label="has errors"
                  />
                ) : null}
              </TabsTrigger>
              <TabsTrigger value="scheduling" className="gap-1.5">
                Scheduling &amp; limits
                {schedulingHasError ? (
                  <span
                    className="size-1.5 rounded-full bg-destructive"
                    aria-label="has errors"
                  />
                ) : null}
              </TabsTrigger>
              <TabsTrigger value="security" className="gap-1.5">
                Security &amp; alerts
                {securityHasError ? (
                  <span
                    className="size-1.5 rounded-full bg-destructive"
                    aria-label="has errors"
                  />
                ) : null}
              </TabsTrigger>
            </TabsList>

            {/* Tab 1: General */}
            <TabsContent value="general">
              <div className="grid gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>General</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <FieldGroup>
                      <Field
                        data-invalid={
                          Boolean(errors.workspaceName) || undefined
                        }
                      >
                        <FieldLabel htmlFor="workspace-name">
                          Workspace name
                        </FieldLabel>
                        <Input
                          id="workspace-name"
                          value={draft.workspaceName}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              workspaceName: e.target.value,
                            })
                          }
                          aria-invalid={
                            Boolean(errors.workspaceName) || undefined
                          }
                        />
                        {errors.workspaceName ? (
                          <FieldError>{errors.workspaceName}</FieldError>
                        ) : null}
                      </Field>

                      <div className="flex flex-wrap items-start gap-6">
                        <Field
                          data-invalid={
                            Boolean(errors.refreshIntervalSec) || undefined
                          }
                        >
                          <FieldLabel htmlFor="refresh-sec">
                            Refresh interval
                          </FieldLabel>
                          <NumberField
                            id="refresh-sec"
                            value={draft.refreshIntervalSec}
                            onValueChange={(next) =>
                              setDraft({
                                ...draft,
                                refreshIntervalSec: next,
                              })
                            }
                            min={5}
                            max={3600}
                            step={5}
                            unit="sec"
                            invalid={Boolean(errors.refreshIntervalSec)}
                          />
                          {errors.refreshIntervalSec ? (
                            <FieldError>{errors.refreshIntervalSec}</FieldError>
                          ) : null}
                        </Field>

                        <Field
                          data-invalid={
                            Boolean(errors.retentionDays) || undefined
                          }
                        >
                          <FieldLabel htmlFor="retention-days">
                            Audit retention
                          </FieldLabel>
                          <NumberField
                            id="retention-days"
                            value={draft.retentionDays}
                            onValueChange={(next) =>
                              setDraft({
                                ...draft,
                                retentionDays: next,
                              })
                            }
                            min={7}
                            max={365}
                            step={1}
                            unit="days"
                            invalid={Boolean(errors.retentionDays)}
                          />
                          {errors.retentionDays ? (
                            <FieldError>{errors.retentionDays}</FieldError>
                          ) : null}
                        </Field>
                      </div>

                      <FieldSet>
                        <FieldLegend variant="label">
                          Default category
                        </FieldLegend>
                        <RadioGroup
                          value={draft.defaultCategory}
                          onValueChange={(next) =>
                            setDraft({
                              ...draft,
                              defaultCategory: next as ItemCategory,
                            })
                          }
                          className="grid gap-2 sm:grid-cols-2"
                        >
                          {ITEM_CATEGORIES.map((category) => (
                            <FieldLabel
                              key={category}
                              htmlFor={`default-cat-${category}`}
                              className="cursor-pointer rounded-lg border border-input font-normal transition-colors hover:bg-muted/50 has-data-checked:border-primary/40 has-data-checked:bg-primary/5"
                            >
                              <Field orientation="horizontal">
                                <RadioGroupItem
                                  id={`default-cat-${category}`}
                                  value={category}
                                />
                                <span className="text-sm font-medium">
                                  {category[0].toUpperCase() +
                                    category.slice(1)}
                                </span>
                              </Field>
                            </FieldLabel>
                          ))}
                        </RadioGroup>
                      </FieldSet>
                    </FieldGroup>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Defaults &amp; safeguards</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <FieldGroup>
                      <Field orientation="horizontal" className="items-center!">
                        <FieldContent>
                          <FieldLabel htmlFor="digest-enabled">
                            Daily summary digest
                          </FieldLabel>
                          <FieldDescription>
                            Send a single daily rollup of degraded or failed items.
                          </FieldDescription>
                        </FieldContent>
                        <Switch
                          id="digest-enabled"
                          checked={draft.digestEnabled}
                          onCheckedChange={(checked) =>
                            setDraft({ ...draft, digestEnabled: checked })
                          }
                        />
                      </Field>

                      <Field orientation="horizontal" className="items-center!">
                        <FieldContent>
                          <FieldLabel htmlFor="strict-validation">
                            Strict slug validation
                          </FieldLabel>
                          <FieldDescription>
                            Reject names that do not match the canonical slug format.
                          </FieldDescription>
                        </FieldContent>
                        <Switch
                          id="strict-validation"
                          checked={draft.strictValidation}
                          onCheckedChange={(checked) =>
                            setDraft({ ...draft, strictValidation: checked })
                          }
                        />
                      </Field>
                    </FieldGroup>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* Tab 2: Scheduling & limits */}
            <TabsContent value="scheduling">
              <Card>
                <CardHeader>
                  <CardTitle>Scheduling &amp; limits</CardTitle>
                </CardHeader>
                <CardContent>
                  <FieldGroup>
                    <Field
                      data-invalid={
                        Boolean(errors.exportBatchLimit) || undefined
                      }
                    >
                      <FieldLabel htmlFor="export-batch-limit">
                        Export batch limit
                      </FieldLabel>
                      <NumberField
                        id="export-batch-limit"
                        value={draft.exportBatchLimit}
                        onValueChange={(next) =>
                          setDraft({ ...draft, exportBatchLimit: next })
                        }
                        min={100}
                        max={10_000}
                        step={100}
                        unit="rows"
                        invalid={Boolean(errors.exportBatchLimit)}
                      />
                      {errors.exportBatchLimit ? (
                        <FieldError>{errors.exportBatchLimit}</FieldError>
                      ) : null}
                    </Field>

                    <Field>
                      <div className="flex items-center justify-between gap-2">
                        <FieldLabel id="sampling-threshold-label">
                          Alert sampling threshold
                        </FieldLabel>
                        <span className="text-xs font-medium tabular-nums">
                          {draft.samplingThresholdPct}%
                        </span>
                      </div>
                      <Slider
                        aria-labelledby="sampling-threshold-label"
                        min={10}
                        max={100}
                        step={5}
                        value={[draft.samplingThresholdPct]}
                        onValueChange={(next) => {
                          const val = Array.isArray(next) ? next[0] : next
                          if (typeof val === "number") {
                            setDraft({ ...draft, samplingThresholdPct: val })
                          }
                        }}
                      />
                    </Field>

                    <div className="flex flex-wrap items-start gap-6">
                      <Field>
                        <FieldLabel
                          id="settings-maint-label"
                          htmlFor="settings-maint-date"
                        >
                          Next maintenance day
                        </FieldLabel>
                        <DateField
                          id="settings-maint-date"
                          labelledBy="settings-maint-label"
                          placeholder="No date"
                          direction="future"
                          today={DEMO_NOW.slice(0, 10)}
                          clearable
                          value={draft.maintenanceDate}
                          onChange={(maintenanceDate) =>
                            setDraft({ ...draft, maintenanceDate })
                          }
                        />
                      </Field>

                      <Field>
                        <FieldLabel htmlFor="settings-freeze-at">
                          Scheduled freeze (UTC)
                        </FieldLabel>
                        <div className="flex items-center gap-1.5">
                          <DateTimeField
                            id="settings-freeze-at"
                            label="Scheduled freeze (UTC)"
                            direction="future"
                            today={DEMO_NOW.slice(0, 10)}
                            value={draft.scheduledFreezeAt}
                            onChange={(scheduledFreezeAt) =>
                              setDraft({ ...draft, scheduledFreezeAt })
                            }
                          />
                          {draft.scheduledFreezeAt ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              aria-label="Clear scheduled freeze"
                              onClick={() =>
                                setDraft({ ...draft, scheduledFreezeAt: "" })
                              }
                            >
                              <XIcon aria-hidden />
                            </Button>
                          ) : null}
                        </div>
                      </Field>
                    </div>
                  </FieldGroup>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Tab 3: Security & alerts */}
            <TabsContent value="security">
              <Card>
                <CardHeader>
                  <CardTitle>Security &amp; alerts</CardTitle>
                </CardHeader>
                <CardContent>
                  <FieldGroup>
                    <Field
                      data-invalid={Boolean(errors.alertWebhook) || undefined}
                    >
                      <FieldLabel htmlFor="alert-webhook">
                        Alert webhook URL
                      </FieldLabel>
                      <Input
                        id="alert-webhook"
                        type="url"
                        value={draft.alertWebhook}
                        onChange={(e) =>
                          setDraft({ ...draft, alertWebhook: e.target.value })
                        }
                        placeholder="https://hooks.example.internal/alerts"
                        aria-invalid={Boolean(errors.alertWebhook) || undefined}
                      />
                      {errors.alertWebhook ? (
                        <FieldError>{errors.alertWebhook}</FieldError>
                      ) : null}
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="settings-signing-key">
                        Webhook signing key
                      </FieldLabel>
                      <div className="flex items-center gap-2">
                        <div className="min-w-0 flex-1">
                          <SecretField
                            id="settings-signing-key"
                            label="Webhook signing key"
                            value={draft.signingKey}
                          />
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            const suffix = Math.random()
                              .toString(16)
                              .slice(2, 10)
                            setDraft({
                              ...draft,
                              signingKey: `wk_live_rot_${suffix}9a4c2e1b`,
                            })
                          }}
                        >
                          <RefreshCwIcon data-icon="inline-start" aria-hidden />
                          Rotate
                        </Button>
                      </div>
                    </Field>

                    <Field orientation="horizontal" className="items-center!">
                      <FieldContent>
                        <FieldLabel htmlFor="maintenance-mode">
                          Workspace maintenance mode
                        </FieldLabel>
                        <FieldDescription>
                          Pause background dispatchers while applying configuration updates.
                        </FieldDescription>
                      </FieldContent>
                      <Switch
                        id="maintenance-mode"
                        checked={draft.maintenanceMode}
                        onCheckedChange={(checked) =>
                          setDraft({ ...draft, maintenanceMode: checked })
                        }
                      />
                    </Field>

                    <Disclosure
                      summary="Environment overrides"
                      meta="read-only"
                    >
                      <KeyValueGrid
                        values={{
                          region: "eu-west-1",
                          proxyTrust: "header-verified",
                          retentionFloorDays: 7,
                          maxBatchRows: 10000,
                        }}
                      />
                    </Disclosure>
                  </FieldGroup>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </MainAside>

        <FormBar
          status={dirty ? "Unsaved settings" : "Up to date"}
          errors={formErrors}
        >
          <Button
            type="button"
            variant="outline"
            disabled={!dirty || saving}
            onClick={() => {
              setDraft(saved)
              setErrors({})
              setFormErrors([])
            }}
          >
            Discard
          </Button>
          <Button type="submit" disabled={!dirty || saving}>
            {saving ? "Saving..." : "Save settings"}
          </Button>
        </FormBar>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Apply workspace settings?"
        description="Updated refresh intervals, limits, and webhook destinations take effect immediately."
        action="Apply settings"
        destructive={false}
        onConfirm={save}
      />
      <LeaveGuardDialog guard={guard} />
    </div>
  )
}
