"use client"

import { useState } from "react"
import { toast } from "@/components/ui/toast"

import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { FormBar } from "@/components/kit/form-bar"
import { MainAside } from "@/components/kit/layout"
import { useLeaveGuard } from "@/components/kit/leave-guard"
import { PageHeader } from "@/components/kit/page-header"
import { SelectField } from "@/components/kit/select-field"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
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

export function SettingsScreen({ initial }: { initial: DemoSettings }) {
  const [saved, setSaved] = useState(initial)
  const [draft, setDraft] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formErrors, setFormErrors] = useState<string[]>([])

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)
  useLeaveGuard(dirty && !saving)

  async function save() {
    setSaving(true)
    setErrors({})
    setFormErrors([])
    try {
      const next = await demoApi.updateSettings(draft)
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
      <PageHeader
        title="Settings"
        description="Configure polling cadence, retention windows, and alert delivery."
      />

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
                <CardTitle>About changes</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                <p>
                  Settings apply immediately to the in-memory demo store for
                  this server session.
                </p>
                <p>
                  Try entering an invalid webhook URL or a retention window
                  below 7 days to inspect inline 422 validation errors.
                </p>
              </CardContent>
            </Card>
          }
        >
          <div className="grid gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>General</CardTitle>
                  <CardDescription>
                    Default labels and polling intervals for workspace screens.
                  </CardDescription>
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

                    <div className="grid gap-5 sm:grid-cols-2">
                      <Field
                        data-invalid={
                          Boolean(errors.refreshIntervalSec) || undefined
                        }
                      >
                        <FieldLabel htmlFor="refresh-sec">
                          Refresh interval (seconds)
                        </FieldLabel>
                        <Input
                          id="refresh-sec"
                          type="number"
                          value={draft.refreshIntervalSec}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              refreshIntervalSec: Number(e.target.value),
                            })
                          }
                          aria-invalid={
                            Boolean(errors.refreshIntervalSec) || undefined
                          }
                        />
                        {errors.refreshIntervalSec ? (
                          <FieldError>{errors.refreshIntervalSec}</FieldError>
                        ) : null}
                      </Field>

                      <Field>
                        <FieldLabel htmlFor="default-category">
                          Default category
                        </FieldLabel>
                        <SelectField
                          id="default-category"
                          value={draft.defaultCategory}
                          onValueChange={(next) => {
                            if (next) {
                              setDraft({
                                ...draft,
                                defaultCategory: next as ItemCategory,
                              })
                            }
                          }}
                          options={ITEM_CATEGORIES.map((c) => ({
                            value: c,
                            label: c[0].toUpperCase() + c.slice(1),
                          }))}
                        />
                      </Field>
                    </div>
                  </FieldGroup>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Retention & alerts</CardTitle>
                  <CardDescription>
                    Audit history window and outbound webhook destination.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <FieldGroup>
                    <Field
                      data-invalid={Boolean(errors.retentionDays) || undefined}
                    >
                      <FieldLabel htmlFor="retention-days">
                        Audit retention (days)
                      </FieldLabel>
                      <Input
                        id="retention-days"
                        type="number"
                        value={draft.retentionDays}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            retentionDays: Number(e.target.value),
                          })
                        }
                        aria-invalid={
                          Boolean(errors.retentionDays) || undefined
                        }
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

                    <Field orientation="horizontal">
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

                    <Field orientation="horizontal">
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
    </div>
  )
}
