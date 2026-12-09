"use client"

import { useMemo, useState } from "react"
import { XIcon } from "lucide-react"

import { fleetApi } from "@/app/demo/_lib/fleet-api"
import { fleetEntities, GROUP_STATUS_MAP } from "@/app/demo/_lib/fleet-entities"
import {
  FLEET_REGIONS,
  SERVICE_KINDS,
  type AlertGroup,
  type FleetPolicy,
  type FleetRegion,
  type GroupStatus,
  type ServiceKind,
} from "@/app/demo/_lib/fleet-types"
import { ITEM_OWNERS } from "@/app/demo/_lib/store"
import { DateTimeField } from "@/components/kit/date-field"
import { Definition, DefinitionList } from "@/components/kit/definition"
import { FormBar } from "@/components/kit/form-bar"
import { MainAside } from "@/components/kit/layout"
import { LeaveGuardDialog, useLeaveGuard } from "@/components/kit/leave-guard"
import { LinkButton } from "@/components/kit/link-button"
import { MultiSelect } from "@/components/kit/multi-select"
import { PageHeader } from "@/components/kit/page-header"
import { SearchSelect } from "@/components/kit/search-select"
import { SelectField } from "@/components/kit/select-field"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { describeError, fieldErrors } from "@/lib/api"
import { DASH } from "@/lib/format"

const FIELDS = [
  "name",
  "description",
  "region",
  "status",
  "policyId",
  "owner",
  "serviceKinds",
  "channels",
  "expiresAt",
] as const

const DEFAULT_CHANNELS = [
  "#ops-critical",
  "#platform-alerts",
  "#billing-oncall",
  "#data-pipelines",
  "#edge-reliability",
  "pagerduty-primary",
] as const

const REGION_OPTIONS: { value: FleetRegion | "ALL"; label: string }[] = [
  { value: "ALL", label: "All regions" },
  ...FLEET_REGIONS.map((r) => ({ value: r, label: r })),
]

const SERVICE_KIND_OPTIONS = SERVICE_KINDS.map((k) => ({
  value: k,
  label: k,
}))

function toDateTimeInput(iso: string | null | undefined): string {
  if (!iso) return ""
  return iso.length >= 16 ? iso.slice(0, 16) : ""
}

function toIsoTimestamp(value: string): string | null {
  if (!value) return null
  return value.length === 16 ? `${value}:00.000Z` : value
}

function sameList(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false
  const sortedA = [...a].sort()
  const sortedB = [...b].sort()
  return sortedA.every((item, idx) => item === sortedB[idx])
}

/**
 * Shared Create & Edit screen (`/demo/groups/new`, `/demo/groups/[id]/edit`)
 * mirroring `GroupDetailScreen`'s exact section structure and field order.
 */
export function GroupFormScreen({
  initial,
  policies,
}: {
  initial?: AlertGroup
  policies: FleetPolicy[]
}) {
  const isEdit = Boolean(initial)
  const defaultPolicyId =
    initial?.policyId ??
    policies.find((p) => p.isDefault)?.id ??
    policies[0]?.id ??
    "pol-base"
  const defaultOwner = initial?.owner ?? ITEM_OWNERS[0]
  const initialExpiry = toDateTimeInput(initial?.expiresAt)

  const [name, setName] = useState(initial?.name ?? "")
  const [description, setDescription] = useState(initial?.description ?? "")
  const [region, setRegion] = useState<FleetRegion | "ALL">(
    initial?.region ?? "ALL"
  )
  const [status, setStatus] = useState<GroupStatus>(initial?.status ?? "active")
  const [policyId, setPolicyId] = useState<string>(defaultPolicyId)
  const [owner, setOwner] = useState<string>(defaultOwner)
  const [serviceKinds, setServiceKinds] = useState<ServiceKind[]>(
    initial?.serviceKinds ?? ["api", "worker"]
  )
  const [channels, setChannels] = useState<string[]>(
    initial?.channels ?? ["#platform-alerts"]
  )
  const [expiresAt, setExpiresAt] = useState<string>(initialExpiry)

  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formErrors, setFormErrors] = useState<string[]>([])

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
    return [...set].map((o) => ({ value: o, label: o }))
  }, [initial])

  const channelOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_CHANNELS)
    for (const ch of initial?.channels ?? []) set.add(ch)
    return [...set].map((ch) => ({ value: ch, label: ch }))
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

  const selectedPolicy = useMemo(
    () => policies.find((p) => p.id === policyId) ?? null,
    [policies, policyId]
  )

  const changes: Array<{ label: string; from: string; to: string }> = []
  if (isEdit && initial) {
    if (name !== initial.name) {
      changes.push({ label: "Name", from: initial.name, to: name || DASH })
    }
    if (description !== initial.description) {
      changes.push({
        label: "Description",
        from: initial.description ? "Set" : "None",
        to: description.trim() ? "Updated" : "None",
      })
    }
    if (region !== initial.region) {
      changes.push({ label: "Region", from: initial.region, to: region })
    }
    if (status !== initial.status) {
      changes.push({
        label: "Status",
        from: GROUP_STATUS_MAP[initial.status].label,
        to: GROUP_STATUS_MAP[status].label,
      })
    }
    if (policyId !== initial.policyId) {
      changes.push({
        label: "Policy",
        from: initial.policyName,
        to: selectedPolicy?.name ?? policyId,
      })
    }
    if (owner !== initial.owner) {
      changes.push({ label: "Owner", from: initial.owner, to: owner })
    }
    if (!sameList(serviceKinds, initial.serviceKinds)) {
      changes.push({
        label: "Service kinds",
        from: initial.serviceKinds.join(", ") || "None",
        to: serviceKinds.join(", ") || "None",
      })
    }
    if (!sameList(channels, initial.channels)) {
      changes.push({
        label: "Channels",
        from: initial.channels.join(", ") || "None",
        to: channels.join(", ") || "None",
      })
    }
    if (expiresAt !== initialExpiry) {
      changes.push({
        label: "Expiry",
        from: initialExpiry || "No expiry",
        to: expiresAt || "No expiry",
      })
    }
  }

  // Track EVERY editable control in dirty (SKILL.md §5 #2).
  const dirty = isEdit
    ? changes.length > 0
    : Boolean(
        name.trim() ||
          description.trim() ||
          region !== "ALL" ||
          status !== "active" ||
          policyId !== defaultPolicyId ||
          owner !== defaultOwner ||
          !sameList(serviceKinds, ["api", "worker"]) ||
          !sameList(channels, ["#platform-alerts"]) ||
          expiresAt !== ""
      )

  const guard = useLeaveGuard(dirty)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const clientIssues: Record<string, string> = {}
    if (name.trim().length < 2) {
      clientIssues.name = "Group name must be at least 2 characters."
    }
    if (serviceKinds.length === 0) {
      clientIssues.serviceKinds = "Select at least one service kind."
    }
    if (channels.length === 0) {
      clientIssues.channels = "Select at least one notification channel."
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
        name: name.trim(),
        description: description.trim(),
        region,
        status,
        policyId,
        owner,
        serviceKinds,
        channels,
        expiresAt: toIsoTimestamp(expiresAt),
      }
      const saved =
        isEdit && initial
          ? await fleetApi.updateGroup(initial.id, payload)
          : await fleetApi.createGroup(payload)
      toast.add({
        title: isEdit ? `Saved ${saved.name}` : `Created ${saved.name}`,
        type: "success",
      })
      guard.done(`/demo/groups/${saved.id}`)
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

  const expiryPreviewIso = toIsoTimestamp(expiresAt)

  // Sticky live Summary & Rule Preview card populated in BOTH create AND edit modes.
  const aside = (
    <Card>
      <CardHeader>
        <CardTitle>Summary &amp; rule preview</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <DefinitionList columns={1}>
          <Definition label="Group">
            <span className="font-medium">{name.trim() || DASH}</span>
          </Definition>
          <Definition label="Status">
            <StatusBadge look={statusOf(GROUP_STATUS_MAP, status)} />
          </Definition>
          <Definition label="Region">
            <Tag className="font-mono">
              {region === "ALL" ? "All regions" : region}
            </Tag>
          </Definition>
          <Definition label="Policy">
            {selectedPolicy ? (
              <div className="grid gap-1">
                <fleetEntities.Chip
                  to={{ kind: "policy", id: selectedPolicy.id }}
                >
                  {selectedPolicy.name}
                </fleetEntities.Chip>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {selectedPolicy.enabledCount} enabled ·{" "}
                  {selectedPolicy.ownOverrides} overrides
                </span>
              </div>
            ) : (
              DASH
            )}
          </Definition>
          <Definition label="Service kinds">
            {serviceKinds.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {serviceKinds.map((kind) => (
                  <Tag key={kind} className="font-mono">
                    {kind}
                  </Tag>
                ))}
              </div>
            ) : (
              <span className="text-muted-foreground">None</span>
            )}
          </Definition>
          <Definition label="Channels">
            {channels.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {channels.map((ch) => (
                  <Tag key={ch} className="font-mono">
                    {ch}
                  </Tag>
                ))}
              </div>
            ) : (
              <span className="text-muted-foreground">None</span>
            )}
          </Definition>
          <Definition label="Expiry (UTC)">
            {expiryPreviewIso ? (
              <Time iso={expiryPreviewIso} mode="stamp" />
            ) : (
              <span className="text-muted-foreground">No expiry</span>
            )}
          </Definition>
        </DefinitionList>

        {isEdit ? (
          <>
            <Separator />
            {changes.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No unsaved edits. Field changes appear here before you save.
              </p>
            ) : (
              <dl className="grid gap-2.5">
                {changes.map((c) => (
                  <div key={c.label} className="grid gap-0.5">
                    <dt className="text-xs text-muted-foreground">{c.label}</dt>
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
          </>
        ) : null}
      </CardContent>
    </Card>
  )

  return (
    <div className="grid gap-6">
      <PageHeader
        title={isEdit && initial ? `Edit ${initial.name}` : "New alert group"}
        back={{
          href:
            isEdit && initial ? `/demo/groups/${initial.id}` : "/demo/groups",
          label: isEdit && initial ? initial.name : "Alert groups",
        }}
      />

      <form onSubmit={onSubmit} noValidate>
        <MainAside width="sm" aside={aside} label="Summary and rule preview">
          <div className="grid gap-6">
            {/* Card 1: Scope & routing (matches GroupDetailScreen Card 1) */}
            <Card>
              <CardHeader>
                <CardTitle>Scope &amp; routing</CardTitle>
              </CardHeader>
              <CardContent>
                <FieldGroup>
                  <Field data-invalid={Boolean(errors.name) || undefined}>
                    <FieldLabel htmlFor="group-name">Name</FieldLabel>
                    <Input
                      id="group-name"
                      name="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alert group name"
                      aria-invalid={Boolean(errors.name) || undefined}
                    />
                    {errors.name ? (
                      <FieldError>{errors.name}</FieldError>
                    ) : null}
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="group-description">
                      Description
                    </FieldLabel>
                    <Textarea
                      id="group-description"
                      name="description"
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Scope and routing intent"
                    />
                  </Field>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field data-invalid={Boolean(errors.region) || undefined}>
                      <FieldLabel htmlFor="group-region">Region</FieldLabel>
                      <SelectField
                        id="group-region"
                        value={region}
                        onValueChange={(next) =>
                          setRegion(next as FleetRegion | "ALL")
                        }
                        aria-invalid={Boolean(errors.region) || undefined}
                        options={REGION_OPTIONS}
                      />
                      {errors.region ? (
                        <FieldError>{errors.region}</FieldError>
                      ) : null}
                    </Field>

                    <Field data-invalid={Boolean(errors.status) || undefined}>
                      <FieldLabel htmlFor="group-status">Status</FieldLabel>
                      <SelectField
                        id="group-status"
                        value={status}
                        onValueChange={(next) => setStatus(next as GroupStatus)}
                        aria-invalid={Boolean(errors.status) || undefined}
                        options={statusOptions}
                      />
                      {errors.status ? (
                        <FieldError>{errors.status}</FieldError>
                      ) : null}
                    </Field>
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field data-invalid={Boolean(errors.policyId) || undefined}>
                      <FieldLabel
                        id="group-policy-label"
                        htmlFor="group-policy"
                      >
                        Policy
                      </FieldLabel>
                      <SearchSelect
                        id="group-policy"
                        labelledBy="group-policy-label"
                        value={policyId}
                        onChange={setPolicyId}
                        placeholder="Select policy"
                        noun="policies"
                        invalid={Boolean(errors.policyId)}
                        options={policyOptions}
                      />
                      {errors.policyId ? (
                        <FieldError>{errors.policyId}</FieldError>
                      ) : null}
                    </Field>

                    <Field data-invalid={Boolean(errors.owner) || undefined}>
                      <FieldLabel htmlFor="group-owner">Owner</FieldLabel>
                      <SelectField
                        id="group-owner"
                        value={owner}
                        onValueChange={setOwner}
                        aria-invalid={Boolean(errors.owner) || undefined}
                        options={ownerOptions}
                      />
                      {errors.owner ? (
                        <FieldError>{errors.owner}</FieldError>
                      ) : null}
                    </Field>
                  </div>

                  <Field
                    data-invalid={Boolean(errors.serviceKinds) || undefined}
                  >
                    <FieldLabel id="group-service-kinds-label">
                      Service kinds
                    </FieldLabel>
                    <MultiSelect
                      multiple
                      id="group-service-kinds"
                      labelledBy="group-service-kinds-label"
                      value={serviceKinds}
                      onChange={(next) =>
                        setServiceKinds(next as ServiceKind[])
                      }
                      placeholder="Select service kinds"
                      invalid={Boolean(errors.serviceKinds)}
                      options={SERVICE_KIND_OPTIONS}
                    />
                    {errors.serviceKinds ? (
                      <FieldError>{errors.serviceKinds}</FieldError>
                    ) : null}
                  </Field>

                  <Field data-invalid={Boolean(errors.channels) || undefined}>
                    <FieldLabel id="group-channels-label">Channels</FieldLabel>
                    <MultiSelect
                      multiple
                      id="group-channels"
                      labelledBy="group-channels-label"
                      value={channels}
                      onChange={setChannels}
                      placeholder="Select channels"
                      invalid={Boolean(errors.channels)}
                      options={channelOptions}
                    />
                    {errors.channels ? (
                      <FieldError>{errors.channels}</FieldError>
                    ) : null}
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="group-expires-at">
                      Expiry (UTC)
                    </FieldLabel>
                    <div className="flex items-center gap-1.5">
                      <DateTimeField
                        id="group-expires-at"
                        label="Expiry (UTC)"
                        direction="future"
                        clearable={false}
                        value={expiresAt}
                        onChange={setExpiresAt}
                      />
                      {expiresAt ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label="Clear expiry"
                          onClick={() => setExpiresAt("")}
                        >
                          <XIcon aria-hidden />
                        </Button>
                      ) : null}
                    </div>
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
              isEdit && initial ? `/demo/groups/${initial.id}` : "/demo/groups"
            }
            variant="outline"
            size="default"
          >
            Cancel
          </LinkButton>
          <Button type="submit" disabled={!dirty || saving}>
            {saving
              ? "Saving..."
              : isEdit
                ? "Save changes"
                : "Create group"}
          </Button>
        </FormBar>
      </form>
      <LeaveGuardDialog guard={guard} />
    </div>
  )
}
