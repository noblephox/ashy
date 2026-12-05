"use client"

import { useState } from "react"
import { toast } from "@/components/ui/toast"

import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { FormBar } from "@/components/kit/form-bar"
import { MainAside } from "@/components/kit/layout"
import { LeaveGuardDialog, useLeaveGuard } from "@/components/kit/leave-guard"
import { NumberField } from "@/components/kit/number-field"
import { PageHeader } from "@/components/kit/page-header"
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
import { Switch } from "@/components/ui/switch"
import { describeError, fieldErrors } from "@/lib/api"
import { demoApi } from "@/lib/demo-api"
import {
  ITEM_CATEGORIES,
  type DemoSettings,
  type ItemCategory,
} from "@/lib/demo-store"

const FIELDS = [
  "workspaceName",
  "refreshIntervalSec",
  "retentionDays",
  "alertWebhook",
] as const

type SettingsDraft = Omit<DemoSettings, "refreshIntervalSec" | "retentionDays"> & {
  refreshIntervalSec: number | null
  retentionDays: number | null
}

export function SettingsScreen({ initial }: { initial: DemoSettings }) {
  const [saved, setSaved] = useState(initial)
  const [draft, setDraft] = useState<SettingsDraft>(initial)
  const [saving, setSaving] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formErrors, setFormErrors] = useState<string[]>([])

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)
  const guard = useLeaveGuard(dirty && !saving)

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
  if (draft.defaultCategory !== saved.defaultCategory) {
    changes.push({
      label: "Default category",
      from: saved.defaultCategory,
      to: draft.defaultCategory,
    })
  }
  if (draft.retentionDays !== saved.retentionDays) {
    changes.push({
      label: "Audit retention",
      from: `${saved.retentionDays}d`,
      to: draft.retentionDays === null ? "—" : `${draft.retentionDays}d`,
    })
  }
  if (draft.alertWebhook !== saved.alertWebhook) {
    changes.push({
      label: "Alert webhook",
      from: saved.alertWebhook || "none",
      to: draft.alertWebhook || "none",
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

  async function save() {
    const clientErrors: Record<string, string> = {}
    if (draft.refreshIntervalSec === null) {
      clientErrors.refreshIntervalSec = "Enter a refresh interval."
    }
    if (draft.retentionDays === null) {
      clientErrors.retentionDays = "Enter a retention window between 7 and 365 days."
    }
    if (Object.keys(clientErrors).length > 0) {
      setConfirmOpen(false)
      setErrors(clientErrors)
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
      })
      setSaved(next)
      setDraft(next)
      setConfirmOpen(false)
      toast.add({ title: "Workspace settings saved", type: "success" })
    } catch (err) {
      setConfirmOpen(false)
      const parsed = fieldErrors(err, FIELDS)
      if (parsed) {
        setErrors(parsed.fields)
        setFormErrors(parsed.other)
      } else {
        setFormErrors([describeError(err)])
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
            <Card className="lg:sticky lg:top-6">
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
          <div className="grid gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>General</CardTitle>
                </CardHeader>
                <CardContent>
                  <FieldGroup>
                    <Field
                      data-invalid={Boolean(errors.workspaceName) || undefined}
                    >
                      <FieldLabel htmlFor="workspace-name">
                        Workspace name
                      </FieldLabel>
                      <Input
                        id="workspace-name"
                        value={draft.workspaceName}
                        onChange={(e) =>
                          setDraft({ ...draft, workspaceName: e.target.value })
                        }
                        aria-invalid={
                          Boolean(errors.workspaceName) || undefined
                        }
                      />
                      {errors.workspaceName ? (
                        <FieldError>{errors.workspaceName}</FieldError>
                      ) : null}
                    </Field>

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
                        className="max-w-xs"
                      />
                      {errors.refreshIntervalSec ? (
                        <FieldError>{errors.refreshIntervalSec}</FieldError>
                      ) : null}
                    </Field>

                    <FieldSet>
                      <FieldLegend variant="label">Default category</FieldLegend>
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
                                {category[0].toUpperCase() + category.slice(1)}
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
                  <CardTitle>Retention & alerts</CardTitle>
                </CardHeader>
                <CardContent>
                  <FieldGroup>
                    <Field
                      data-invalid={Boolean(errors.retentionDays) || undefined}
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
                        className="max-w-xs"
                      />
                      {errors.retentionDays ? (
                        <FieldError>{errors.retentionDays}</FieldError>
                      ) : null}
                    </Field>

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
            {saving ? "Saving…" : "Save settings"}
          </Button>
        </FormBar>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Apply workspace settings?"
        description="Updated refresh intervals and webhook destinations take effect immediately."
        action="Apply settings"
        destructive={false}
        onConfirm={save}
      />
      <LeaveGuardDialog guard={guard} />
    </div>
  )
}
