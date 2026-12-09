"use client"

import { useState } from "react"
import { RefreshCwIcon, XIcon } from "lucide-react"

import { demoApi } from "@/app/demo/_lib/api"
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
import { CodeEditor } from "@/components/kit/code-editor"
import { DateField, DateTimeField } from "@/components/kit/date-field"
import { FormBar } from "@/components/kit/form-bar"
import { MainAside } from "@/components/kit/layout"
import { LeaveGuardDialog, useLeaveGuard } from "@/components/kit/leave-guard"
import { LinkButton } from "@/components/kit/link-button"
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { describeError, fieldErrors } from "@/lib/api"

const FIELDS = [
  "name",
  "category",
  "owner",
  "description",
  "concurrency",
  "timeoutMs",
  "policyJson",
] as const

const CATEGORY_OPTIONS = ITEM_CATEGORIES.map((c) => ({
  value: c,
  label: c[0].toUpperCase() + c.slice(1),
}))

const OWNER_OPTIONS = ITEM_OWNERS.map((o) => ({
  value: o,
  label: o,
  detail: OWNER_ROLES[o],
}))

const TAG_OPTIONS = ITEM_TAGS.map((t) => ({ value: t, label: t }))

const DEFAULT_POLICY = JSON.stringify(
  {
    concurrency: 8,
    timeoutMs: 3000,
    retries: { maxAttempts: 3, backoffMs: 500 },
    sampleRatePct: 50,
  },
  null,
  2
)

function categoryLabel(value: ItemCategory): string {
  return value[0].toUpperCase() + value.slice(1)
}

function summarizeText(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return "None"
  return trimmed.length > 28 ? `${trimmed.slice(0, 27)}...` : trimmed
}

/**
 * Edit & Create screen (`/demo/items/[id]/edit`, `/demo/items/new`) sharing
 * exact 3-card layout parity with `ItemDetailScreen` (SKILL.md §3):
 * 1. General & ownership
 * 2. Runtime & scheduling
 * 3. Credentials & JSON policy
 */
export function ItemFormScreen({ initial }: { initial?: WorkspaceItem }) {
  const isEdit = Boolean(initial)

  const [name, setName] = useState(initial?.name ?? "")
  const [category, setCategory] = useState<ItemCategory>(
    initial?.category ?? "sync"
  )
  const [owner, setOwner] = useState(initial?.owner ?? ITEM_OWNERS[0])
  const [tags, setTags] = useState<string[]>(initial?.tags ?? [])
  const [description, setDescription] = useState(initial?.description ?? "")
  const [concurrency, setConcurrency] = useState<number | null>(
    initial?.concurrency ?? 8
  )
  const [timeoutMs, setTimeoutMs] = useState<number | null>(
    initial?.timeoutMs ?? 3000
  )
  const [sampleRate, setSampleRate] = useState<number>(
    initial?.sampleRate ?? 50
  )
  const [autoRetry, setAutoRetry] = useState<boolean>(
    initial?.autoRetry ?? true
  )
  const [maintenanceDate, setMaintenanceDate] = useState<string>(
    initial?.maintenanceDate ?? ""
  )
  const [nextRunAt, setNextRunAt] = useState<string>(initial?.nextRunAt ?? "")
  const [webhookSecret, setWebhookSecret] = useState<string>(
    initial?.webhookSecret ?? "whsec_demo_new_4b8e2f91a0c7"
  )
  const [policyJson, setPolicyJson] = useState<string>(
    initial?.policyJson ?? DEFAULT_POLICY
  )
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formErrors, setFormErrors] = useState<string[]>([])

  const changes: Array<{ label: string; from: string; to: string }> = []
  if (isEdit && initial) {
    if (name !== initial.name) {
      changes.push({ label: "Name", from: initial.name, to: name || "—" })
    }
    if (category !== initial.category) {
      changes.push({
        label: "Category",
        from: categoryLabel(initial.category),
        to: categoryLabel(category),
      })
    }
    if (owner !== initial.owner) {
      changes.push({ label: "Owner", from: initial.owner, to: owner })
    }
    if (tags.join(",") !== initial.tags.join(",")) {
      changes.push({
        label: "Tags",
        from: initial.tags.length ? initial.tags.join(", ") : "None",
        to: tags.length ? tags.join(", ") : "None",
      })
    }
    if (description !== initial.description) {
      changes.push({
        label: "Description",
        from: summarizeText(initial.description),
        to: summarizeText(description),
      })
    }
    if (concurrency !== initial.concurrency) {
      changes.push({
        label: "Concurrency",
        from: `${initial.concurrency} workers`,
        to: concurrency === null ? "—" : `${concurrency} workers`,
      })
    }
    if (timeoutMs !== initial.timeoutMs) {
      changes.push({
        label: "Timeout",
        from: `${initial.timeoutMs} ms`,
        to: timeoutMs === null ? "—" : `${timeoutMs} ms`,
      })
    }
    if (sampleRate !== initial.sampleRate) {
      changes.push({
        label: "Sample rate",
        from: `${initial.sampleRate}%`,
        to: `${sampleRate}%`,
      })
    }
    if (autoRetry !== initial.autoRetry) {
      changes.push({
        label: "Auto-retry",
        from: initial.autoRetry ? "Enabled" : "Disabled",
        to: autoRetry ? "Enabled" : "Disabled",
      })
    }
    if (maintenanceDate !== initial.maintenanceDate) {
      changes.push({
        label: "Maintenance date",
        from: initial.maintenanceDate || "None",
        to: maintenanceDate || "None",
      })
    }
    if (nextRunAt !== initial.nextRunAt) {
      changes.push({
        label: "Next run",
        from: initial.nextRunAt || "None",
        to: nextRunAt || "None",
      })
    }
    if (webhookSecret !== initial.webhookSecret) {
      changes.push({
        label: "Webhook secret",
        from: "Previous key",
        to: "Rotated",
      })
    }
    if (policyJson !== initial.policyJson) {
      changes.push({
        label: "JSON policy",
        from: `${initial.policyJson.split("\n").length} lines`,
        to: `${policyJson.split("\n").length} lines`,
      })
    }
  }

  // Track EVERY editable control in dirty (SKILL.md §5 #2).
  const dirty = isEdit
    ? changes.length > 0
    : Boolean(
        name.trim() ||
          description.trim() ||
          tags.length ||
          category !== "sync" ||
          owner !== ITEM_OWNERS[0] ||
          concurrency !== 8 ||
          timeoutMs !== 3000 ||
          sampleRate !== 50 ||
          !autoRetry ||
          maintenanceDate ||
          nextRunAt ||
          policyJson !== DEFAULT_POLICY
      )

  const guard = useLeaveGuard(dirty)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const clientIssues: Record<string, string> = {}
    if (concurrency === null) {
      clientIssues.concurrency = "Enter a worker count between 1 and 128."
    }
    if (timeoutMs === null) {
      clientIssues.timeoutMs = "Enter a timeout between 100 and 60,000 ms."
    }
    if (policyJson.trim()) {
      try {
        JSON.parse(policyJson)
      } catch {
        clientIssues.policyJson = "Policy must be valid JSON."
      }
    }
    if (Object.keys(clientIssues).length > 0) {
      setErrors(clientIssues)
      setFormErrors(Object.values(clientIssues))
      return
    }

    setSaving(true)
    setErrors({})
    setFormErrors([])
    try {
      const payload = {
        name,
        category,
        owner,
        tags,
        description,
        concurrency: concurrency!,
        timeoutMs: timeoutMs!,
        sampleRate,
        autoRetry,
        maintenanceDate,
        nextRunAt,
        webhookSecret,
        policyJson,
      }
      const saved =
        isEdit && initial
          ? await demoApi.updateItem(initial.id, payload)
          : await demoApi.createItem(payload)
      toast.add({
        title: isEdit ? `Saved ${saved.name}` : `Created ${saved.name}`,
        type: "success",
      })
      // Per SKILL.md §5 #2: navigate via guard.done(url) without immediate router.refresh().
      guard.done(`/demo/items/${saved.id}`)
    } catch (err) {
      const parsed = fieldErrors(err, FIELDS)
      if (parsed) {
        setErrors(parsed.fields)
        setFormErrors(parsed.other)
      } else {
        setFormErrors([describeError(err)])
      }
      setSaving(false)
    }
  }

  const aside =
    isEdit && initial ? (
      <Card>
        <CardHeader>
          <CardTitle>Record &amp; changes</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm">
          <dl className="grid gap-3">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-xs text-muted-foreground">Record ID</dt>
              <dd className="font-mono text-xs whitespace-nowrap">
                {initial.id}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-xs text-muted-foreground">Status</dt>
              <dd>
                <StatusBadge look={statusOf(ITEM_STATUS, initial.status)} />
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-xs text-muted-foreground">Updated</dt>
              <dd className="text-xs text-muted-foreground">
                <Time iso={initial.updatedAt} mode="ago" />
              </dd>
            </div>
          </dl>
          <Separator />
          {changes.length === 0 ? (
            <p className="text-muted-foreground">
              No unsaved edits. Field changes appear here before you save.
            </p>
          ) : (
            <dl className="grid gap-3">
              {changes.map((c) => (
                <div key={c.label} className="grid gap-0.5">
                  <dt className="text-xs text-muted-foreground">{c.label}</dt>
                  <dd className="min-w-0 font-mono text-xs break-words">
                    <span className="text-muted-foreground line-through">
                      {c.from}
                    </span>{" "}
                    <span aria-hidden>→</span>{" "}
                    <span className="font-medium text-foreground">{c.to}</span>
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </CardContent>
      </Card>
    ) : (
      <Card>
        <CardHeader>
          <CardTitle>Summary</CardTitle>
        </CardHeader>
        <CardContent className="text-sm">
          <dl className="grid gap-3">
            <div className="grid gap-0.5">
              <dt className="text-xs text-muted-foreground">Slug</dt>
              <dd className="min-w-0 font-mono text-xs break-words">
                {name.trim() || "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-xs text-muted-foreground">Initial state</dt>
              <dd>
                <StatusBadge look={statusOf(ITEM_STATUS, "active")} />
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-xs text-muted-foreground">Category</dt>
              <dd className="text-xs capitalize">{category}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-xs text-muted-foreground">Owner</dt>
              <dd className="text-xs">{owner}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-xs text-muted-foreground">Runtime</dt>
              <dd className="text-xs tabular-nums">
                {concurrency ?? "—"}w · {timeoutMs ?? "—"} ms · {sampleRate}%
              </dd>
            </div>
            <div className="grid gap-1.5">
              <dt className="text-xs text-muted-foreground">Tags</dt>
              <dd className="flex flex-wrap gap-1.5">
                {tags.length ? (
                  tags.map((tag) => <Tag key={tag}>{tag}</Tag>)
                ) : (
                  <span className="text-xs text-muted-foreground">None</span>
                )}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    )

  return (
    <div className="grid gap-6">
      <PageHeader
        title={isEdit ? `Edit ${initial?.name}` : "New item"}
        back={{
          href: isEdit && initial ? `/demo/items/${initial.id}` : "/demo/items",
          label: isEdit && initial ? initial.name : "Items",
        }}
      />

      <form onSubmit={onSubmit} noValidate>
        <MainAside width="sm" aside={aside}>
          <div className="grid gap-6">
            {/* Card 1: General & ownership (matches ItemDetailScreen Card 1) */}
            <Card>
              <CardHeader>
                <CardTitle>General &amp; ownership</CardTitle>
              </CardHeader>
              <CardContent>
                <FieldGroup>
                  <Field data-invalid={Boolean(errors.name) || undefined}>
                    <FieldLabel htmlFor="item-name">Name</FieldLabel>
                    <Input
                      id="item-name"
                      name="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="lowercase-slug"
                      aria-invalid={Boolean(errors.name) || undefined}
                      className="font-mono"
                    />
                    {errors.name ? (
                      <FieldError>{errors.name}</FieldError>
                    ) : (
                      <FieldDescription>
                        3–50 lowercase letters, digits, or hyphens.
                      </FieldDescription>
                    )}
                  </Field>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field data-invalid={Boolean(errors.category) || undefined}>
                      <FieldLabel htmlFor="item-category">Category</FieldLabel>
                      <SelectField
                        id="item-category"
                        value={category}
                        onValueChange={(next) => {
                          if (next) setCategory(next as ItemCategory)
                        }}
                        aria-invalid={Boolean(errors.category) || undefined}
                        options={CATEGORY_OPTIONS}
                      />
                      {errors.category ? (
                        <FieldError>{errors.category}</FieldError>
                      ) : null}
                    </Field>

                    <Field data-invalid={Boolean(errors.owner) || undefined}>
                      <FieldLabel id="item-owner-label" htmlFor="item-owner">
                        Owner
                      </FieldLabel>
                      <SearchSelect
                        id="item-owner"
                        labelledBy="item-owner-label"
                        value={owner}
                        onChange={setOwner}
                        placeholder="Select owner"
                        noun="owners"
                        invalid={Boolean(errors.owner)}
                        options={OWNER_OPTIONS}
                      />
                      {errors.owner ? (
                        <FieldError>{errors.owner}</FieldError>
                      ) : null}
                    </Field>
                  </div>

                  <Field>
                    <FieldLabel id="item-tags-label">Tags</FieldLabel>
                    <MultiSelect
                      multiple
                      labelledBy="item-tags-label"
                      value={tags}
                      onChange={setTags}
                      placeholder="Select tags"
                      options={TAG_OPTIONS}
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="item-description">
                      Description
                    </FieldLabel>
                    <Textarea
                      id="item-description"
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Operational purpose and ownership notes"
                    />
                  </Field>
                </FieldGroup>
              </CardContent>
            </Card>

            {/* Card 2: Runtime & scheduling (matches ItemDetailScreen Card 2) */}
            <Card>
              <CardHeader>
                <CardTitle>Runtime &amp; scheduling</CardTitle>
              </CardHeader>
              <CardContent>
                <FieldGroup>
                  <div className="flex flex-wrap items-start gap-6">
                    <Field
                      data-invalid={Boolean(errors.concurrency) || undefined}
                    >
                      <FieldLabel htmlFor="item-concurrency">
                        Concurrency
                      </FieldLabel>
                      <NumberField
                        id="item-concurrency"
                        value={concurrency}
                        onValueChange={setConcurrency}
                        min={1}
                        max={128}
                        step={1}
                        unit="workers"
                        invalid={Boolean(errors.concurrency)}
                      />
                      {errors.concurrency ? (
                        <FieldError>{errors.concurrency}</FieldError>
                      ) : null}
                    </Field>

                    <Field
                      data-invalid={Boolean(errors.timeoutMs) || undefined}
                    >
                      <FieldLabel htmlFor="item-timeout">Timeout</FieldLabel>
                      <NumberField
                        id="item-timeout"
                        value={timeoutMs}
                        onValueChange={setTimeoutMs}
                        min={100}
                        max={60_000}
                        step={100}
                        unit="ms"
                        invalid={Boolean(errors.timeoutMs)}
                      />
                      {errors.timeoutMs ? (
                        <FieldError>{errors.timeoutMs}</FieldError>
                      ) : null}
                    </Field>
                  </div>

                  <Field>
                    <div className="flex items-center justify-between gap-2">
                      <FieldLabel id="item-sample-label">Sample rate</FieldLabel>
                      <span className="text-xs font-medium tabular-nums">
                        {sampleRate}%
                      </span>
                    </div>
                    <Slider
                      aria-labelledby="item-sample-label"
                      min={0}
                      max={100}
                      step={5}
                      value={[sampleRate]}
                      onValueChange={(next) => {
                        const val = Array.isArray(next) ? next[0] : next
                        if (typeof val === "number") setSampleRate(val)
                      }}
                    />
                  </Field>

                  <div className="flex flex-wrap items-start gap-6">
                    <Field>
                      <FieldLabel
                        id="item-maintenance-label"
                        htmlFor="item-maintenance"
                      >
                        Maintenance date
                      </FieldLabel>
                      <DateField
                        id="item-maintenance"
                        labelledBy="item-maintenance-label"
                        placeholder="No date"
                        direction="future"
                        today={DEMO_NOW.slice(0, 10)}
                        clearable
                        value={maintenanceDate}
                        onChange={setMaintenanceDate}
                      />
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="item-next-run">
                        Next run (UTC)
                      </FieldLabel>
                      <div className="flex items-center gap-1.5">
                        <DateTimeField
                          id="item-next-run"
                          label="Next run (UTC)"
                          direction="future"
                          today={DEMO_NOW.slice(0, 10)}
                          value={nextRunAt}
                          onChange={setNextRunAt}
                        />
                        {nextRunAt ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="Clear next run"
                            onClick={() => setNextRunAt("")}
                          >
                            <XIcon aria-hidden />
                          </Button>
                        ) : null}
                      </div>
                    </Field>
                  </div>

                  <Field orientation="horizontal" className="items-center!">
                    <FieldContent>
                      <FieldLabel htmlFor="item-auto-retry">
                        Auto-retry on transient errors
                      </FieldLabel>
                      <FieldDescription>
                        Retry up to 3 times with exponential backoff on 5xx responses.
                      </FieldDescription>
                    </FieldContent>
                    <Switch
                      id="item-auto-retry"
                      checked={autoRetry}
                      onCheckedChange={setAutoRetry}
                    />
                  </Field>
                </FieldGroup>
              </CardContent>
            </Card>

            {/* Card 3: Credentials & JSON policy (matches ItemDetailScreen Card 3) */}
            <Card>
              <CardHeader>
                <CardTitle>Credentials &amp; JSON policy</CardTitle>
              </CardHeader>
              <CardContent>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="edit-webhook-secret">
                      Webhook signing secret
                    </FieldLabel>
                    <div className="flex items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <SecretField
                          id="edit-webhook-secret"
                          label="Webhook signing secret"
                          value={webhookSecret}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          const suffix = Math.random()
                            .toString(16)
                            .slice(2, 10)
                          setWebhookSecret(`whsec_demo_rot_${suffix}`)
                        }}
                      >
                        <RefreshCwIcon data-icon="inline-start" aria-hidden />
                        Rotate
                      </Button>
                    </div>
                  </Field>

                  <Field data-invalid={Boolean(errors.policyJson) || undefined}>
                    <FieldLabel>Routing policy (JSON)</FieldLabel>
                    <CodeEditor
                      label="Routing policy JSON"
                      language="json"
                      minHeight="10rem"
                      value={policyJson}
                      onChange={setPolicyJson}
                      invalid={Boolean(errors.policyJson)}
                    />
                    {errors.policyJson ? (
                      <FieldError>{errors.policyJson}</FieldError>
                    ) : null}
                  </Field>
                </FieldGroup>
              </CardContent>
            </Card>
          </div>
        </MainAside>

        <FormBar
          status={dirty ? "Unsaved changes" : "No changes yet"}
          errors={formErrors}
        >
          <LinkButton
            href={
              isEdit && initial ? `/demo/items/${initial.id}` : "/demo/items"
            }
            variant="outline"
            size="default"
          >
            Cancel
          </LinkButton>
          <Button type="submit" disabled={!dirty || saving}>
            {saving ? "Saving..." : isEdit ? "Save changes" : "Create item"}
          </Button>
        </FormBar>
      </form>
      <LeaveGuardDialog guard={guard} />
    </div>
  )
}
