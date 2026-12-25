"use client"

import { useMemo, useState } from "react"

import { fleetApi } from "@/app/demo/_lib/fleet-api"
import { GROUP_STATUS_MAP } from "@/app/demo/_lib/fleet-entities"
import {
  FLEET_REGIONS,
  SERVICE_KINDS,
  type AlertGroup,
  type FleetPolicy,
  type FleetRegion,
  type GroupStatus,
  type ServiceKind,
} from "@/app/demo/_lib/fleet-types"
import { DEMO_NOW, ITEM_OWNERS, OWNER_ROLES } from "@/app/demo/_lib/store"
import { ActionButton } from "@/components/kit/action-button"
import { DateTimeField } from "@/components/kit/date-field"
import { FormBar } from "@/components/kit/form-bar"
import {
  FieldRow,
  FormCard,
  FormField,
  FormGrid,
} from "@/components/kit/form-layout"
import { useFormState } from "@/components/kit/form-state"
import { LeaveGuardDialog, useLeaveGuard } from "@/components/kit/leave-guard"
import { MultiSelect } from "@/components/kit/multi-select"
import { PageHeader } from "@/components/kit/page-header"
import { SearchSelect } from "@/components/kit/search-select"
import { SelectField } from "@/components/kit/select-field"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { num, plural, slot } from "@/lib/format"
import { MIN_ACTION_MS } from "@/lib/min-duration"

type GroupDraft = {
  name: string
  description: string
  owner: string
  status: GroupStatus
  expiresAt: string
  region: FleetRegion | "ALL"
  serviceKinds: string[]
  excludedServices: string[]
  policyId: string
  channels: string[]
}

const DEFAULT_EXCLUDED_SERVICES = [
  "ledger_legacy",
  "catalog_legacy",
  "invoice_legacy",
  "metrics_legacy",
  "checkout_legacy",
  "settlement_legacy",
  "billing_legacy",
] as const

const DEFAULT_CHANNELS = [
  "#ops-critical",
  "#platform-alerts",
  "#billing-oncall",
  "#data-pipelines",
  "#edge-reliability",
  "pagerduty-primary",
] as const

const regionLabel = (region: FleetRegion | "ALL") =>
  region === "ALL" ? "All regions" : region

const REGION_OPTIONS = (["ALL", ...FLEET_REGIONS] as const).map((r) => ({
  value: r as FleetRegion | "ALL",
  label: regionLabel(r),
}))

const SERVICE_KIND_OPTIONS = SERVICE_KINDS.map((k) => ({ value: k, label: k }))

function toDateTimeInput(iso: string | null | undefined): string {
  return iso && iso.length >= 16 ? iso.slice(0, 16) : ""
}

function toIsoTimestamp(value: string): string | null {
  if (!value) return null
  return value.length === 16 ? `${value}:00.000Z` : value
}

/**
 * New and Edit alert group (`/demo/groups/new`, `/demo/groups/[id]/edit`):
 * what it is on the left, what it watches and whom it tells on the right.
 */
export function GroupFormScreen({
  initial,
  policies,
}: {
  initial?: AlertGroup
  policies: FleetPolicy[]
}) {
  const [expiresTimeError, setExpiresTimeError] = useState<string | null>(null)
  const { form, formRef } = useFormState<GroupDraft>(
    {
      name: initial?.name ?? "",
      description: initial?.description ?? "",
      owner: initial?.owner ?? ITEM_OWNERS[0],
      status: initial?.status ?? "active",
      expiresAt: toDateTimeInput(initial?.expiresAt),
      region: initial?.region ?? "ALL",
      serviceKinds: initial?.serviceKinds ?? ["api", "worker"],
      excludedServices: initial?.excludedServices ?? [],
      policyId:
        initial?.policyId ??
        policies.find((p) => p.isDefault)?.id ??
        policies[0]?.id ??
        "pol-base",
      channels: initial?.channels ?? ["#platform-alerts"],
    },
    {
      name: {
        label: "Name",
        check: (value) =>
          value.trim().length < 2 ? "Enter at least 2 characters" : null,
      },
      description: { label: "Description" },
      owner: { label: "Owner" },
      status: {
        label: "Status",
        show: (value) => GROUP_STATUS_MAP[value].label,
      },
      expiresAt: {
        label: "Expires (UTC)",
        show: (value) => (value ? slot(value, DEMO_NOW) : "empty"),
        check: () => expiresTimeError,
      },
      region: { label: "Region", show: regionLabel },
      serviceKinds: {
        label: "Service kinds",
        check: (value) => (value.length === 0 ? "Pick at least one" : null),
      },
      excludedServices: { label: "Excluded services" },
      policyId: {
        label: "Policy",
        show: (value) => policies.find((p) => p.id === value)?.name ?? value,
      },
      channels: {
        label: "Channels",
        check: (value) => (value.length === 0 ? "Pick at least one" : null),
      },
    },
    { isNew: !initial }
  )
  const [saving, setSaving] = useState(false)
  const guard = useLeaveGuard(form.dirty)
  const parent = initial ? `/demo/groups/${initial.id}` : "/demo/groups"
  const policy = policies.find((p) => p.id === form.draft.policyId)

  const policyOptions = useMemo(
    () =>
      policies.map((p) => ({
        value: p.id,
        label: p.name,
        detail: p.parentName ? `Inherits ${p.parentName}` : "Root policy",
      })),
    [policies]
  )

  const ownerOptions = useMemo(() => {
    const set = new Set<string>(ITEM_OWNERS)
    if (initial?.owner) set.add(initial.owner)
    return [...set].map((o) => ({
      value: o,
      label: o,
      detail: OWNER_ROLES[o],
    }))
  }, [initial])

  const channelOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_CHANNELS)
    for (const ch of initial?.channels ?? []) set.add(ch)
    return [...set].map((ch) => ({ value: ch, label: ch }))
  }, [initial])

  const excludedServiceOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_EXCLUDED_SERVICES)
    for (const svc of initial?.excludedServices ?? []) set.add(svc)
    return [...set].map((svc) => ({ value: svc, label: svc }))
  }, [initial])

  const statusOptions = useMemo(() => {
    const base: { value: GroupStatus; label: string; hint?: string }[] = [
      { value: "active", label: GROUP_STATUS_MAP.active.label },
      { value: "paused", label: GROUP_STATUS_MAP.paused.label },
    ]
    if (
      initial &&
      (initial.status === "expired" || initial.status === "evaluating")
    ) {
      base.push({
        value: initial.status,
        label: GROUP_STATUS_MAP[initial.status].label,
        hint: "Current",
      })
    }
    return base
  }, [initial])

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
        name: edits.name?.trim(),
        description: edits.description?.trim(),
        serviceKinds: edits.serviceKinds as ServiceKind[] | undefined,
        expiresAt:
          edits.expiresAt === undefined
            ? undefined
            : toIsoTimestamp(edits.expiresAt),
      }
      const saved = initial
        ? await fleetApi.updateGroup(initial.id, payload)
        : await fleetApi.createGroup(payload)
      toast.add({
        title: initial ? `Saved ${saved.name}` : `Created ${saved.name}`,
        type: "success",
      })
      guard.done(`/demo/groups/${saved.id}`)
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
        title={initial ? `Edit ${initial.name}` : "New alert group"}
        back={{ href: parent, label: initial ? initial.name : "Alert groups" }}
        meta={
          initial ? (
            <>
              <StatusBadge look={statusOf(GROUP_STATUS_MAP, initial.status)} />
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
            <FormCard title="General">
              <FormField form={form} name="name" id="group-name">
                {({ id, value, onChange, invalid }) => (
                  <Input
                    id={id}
                    name="name"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    aria-invalid={invalid}
                    autoComplete="off"
                  />
                )}
              </FormField>

              <FormField
                form={form}
                name="description"
                id="group-description"
                optional
              >
                {({ id, value, onChange, invalid }) => (
                  <Textarea
                    id={id}
                    name="description"
                    rows={3}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    aria-invalid={invalid}
                  />
                )}
              </FormField>

              <FieldRow>
                <FormField form={form} name="owner" id="group-owner">
                  {({ id, labelId, value, onChange, invalid }) => (
                    <SearchSelect
                      id={id}
                      labelledBy={labelId}
                      value={value}
                      onChange={onChange}
                      placeholder="Select owner"
                      noun="owners"
                      invalid={invalid}
                      options={ownerOptions}
                    />
                  )}
                </FormField>

                <FormField form={form} name="status" id="group-status">
                  {({ id, labelId, value, onChange, invalid }) => (
                    <SelectField
                      id={id}
                      labelledBy={labelId}
                      value={value}
                      onValueChange={onChange}
                      aria-invalid={invalid}
                      options={statusOptions}
                    />
                  )}
                </FormField>
              </FieldRow>

              <FormField
                form={form}
                name="expiresAt"
                id="group-expires-at"
                error={expiresTimeError}
                optional
              >
                {({ id, value, onChange, invalid }) => (
                  <DateTimeField
                    id={id}
                    label="Expires (UTC)"
                    placeholder="No date"
                    direction="future"
                    today={DEMO_NOW.slice(0, 10)}
                    clearable
                    value={value}
                    onChange={onChange}
                    onTimeErrorChange={setExpiresTimeError}
                    aria-invalid={invalid}
                  />
                )}
              </FormField>
            </FormCard>
          }
          right={
            <>
              <FormCard title="Scope">
                <FormField form={form} name="region" id="group-region">
                  {({ id, labelId, value, onChange, invalid }) => (
                    <SelectField
                      id={id}
                      labelledBy={labelId}
                      value={value}
                      onValueChange={onChange}
                      aria-invalid={invalid}
                      options={REGION_OPTIONS}
                    />
                  )}
                </FormField>
                <FormField
                  form={form}
                  name="serviceKinds"
                  id="group-service-kinds"
                >
                  {({ id, labelId, value, onChange, invalid }) => (
                    <MultiSelect
                      multiple
                      id={id}
                      labelledBy={labelId}
                      value={value}
                      onChange={onChange}
                      placeholder="Select service kinds"
                      invalid={invalid}
                      options={SERVICE_KIND_OPTIONS}
                    />
                  )}
                </FormField>
                <FormField
                  form={form}
                  name="excludedServices"
                  id="group-excluded-services"
                  optional
                >
                  {({ id, labelId, value, onChange, invalid }) => (
                    <MultiSelect
                      multiple
                      id={id}
                      labelledBy={labelId}
                      value={value}
                      onChange={onChange}
                      placeholder="No excluded services"
                      noun="services"
                      invalid={invalid}
                      options={excludedServiceOptions}
                    />
                  )}
                </FormField>
              </FormCard>

              <FormCard title="Alerting">
                <FormField
                  form={form}
                  name="policyId"
                  id="group-policy"
                  hint={
                    policy
                      ? `${plural(policy.enabledCount, "check")} on, ${num(policy.ownOverrides)} overridden`
                      : undefined
                  }
                >
                  {({ id, labelId, value, onChange, invalid }) => (
                    <SearchSelect
                      id={id}
                      labelledBy={labelId}
                      value={value}
                      onChange={onChange}
                      placeholder="Select policy"
                      noun="policies"
                      invalid={invalid}
                      options={policyOptions}
                    />
                  )}
                </FormField>
                <FormField form={form} name="channels" id="group-channels">
                  {({ id, labelId, value, onChange, invalid }) => (
                    <MultiSelect
                      multiple
                      id={id}
                      labelledBy={labelId}
                      value={value}
                      onChange={onChange}
                      placeholder="Select channels"
                      noun="channels"
                      invalid={invalid}
                      options={channelOptions}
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
            {initial ? "Save group" : "Create group"}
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
