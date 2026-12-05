"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "@/components/ui/toast"

import { FormBar } from "@/components/kit/form-bar"
import { MainAside } from "@/components/kit/layout"
import { LeaveGuardDialog, useLeaveGuard } from "@/components/kit/leave-guard"
import { LinkButton } from "@/components/kit/link-button"
import { MultiSelect } from "@/components/kit/multi-select"
import { PageHeader } from "@/components/kit/page-header"
import { SelectField } from "@/components/kit/select-field"
import { StatusBadge, statusOf } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"
import { Time } from "@/components/kit/time"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { describeError, fieldErrors } from "@/lib/api"
import { demoApi } from "@/lib/demo-api"
import { ITEM_STATUS } from "@/lib/demo-filters"
import {
  ITEM_CATEGORIES,
  ITEM_OWNERS,
  ITEM_TAGS,
  type ItemCategory,
  type WorkspaceItem,
} from "@/lib/demo-store"

const FIELDS = ["name", "category", "owner", "description"] as const

const CATEGORY_OPTIONS = ITEM_CATEGORIES.map((c) => ({
  value: c,
  label: c[0].toUpperCase() + c.slice(1),
}))

const OWNER_OPTIONS = ITEM_OWNERS.map((o) => ({ value: o, label: o }))

const TAG_OPTIONS = ITEM_TAGS.map((t) => ({ value: t, label: t }))

function categoryLabel(value: ItemCategory): string {
  return value[0].toUpperCase() + value.slice(1)
}

function summarizeText(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return "None"
  return trimmed.length > 28 ? `${trimmed.slice(0, 27)}…` : trimmed
}

export function ItemFormScreen({ initial }: { initial?: WorkspaceItem }) {
  const router = useRouter()
  const isEdit = Boolean(initial)

  const [name, setName] = useState(initial?.name ?? "")
  const [category, setCategory] = useState<ItemCategory>(
    initial?.category ?? "sync"
  )
  const [owner, setOwner] = useState(initial?.owner ?? ITEM_OWNERS[0])
  const [tags, setTags] = useState<string[]>(initial?.tags ?? [])
  const [description, setDescription] = useState(initial?.description ?? "")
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
  }

  const dirty = isEdit
    ? changes.length > 0
    : Boolean(name.trim() || description.trim() || tags.length)

  const guard = useLeaveGuard(dirty && !saving)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setErrors({})
    setFormErrors([])
    try {
      const payload = { name, category, owner, tags, description }
      const saved =
        isEdit && initial
          ? await demoApi.updateItem(initial.id, payload)
          : await demoApi.createItem(payload)
      toast.add({
        title: isEdit ? `Saved ${saved.name}` : `Created ${saved.name}`,
        type: "success",
      })
      router.push(`/demo/items/${saved.id}`)
      router.refresh()
    } catch (err) {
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
          <Card>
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
                    <FieldLabel htmlFor="item-owner">Owner</FieldLabel>
                    <SelectField
                      id="item-owner"
                      value={owner}
                      onValueChange={(next) => {
                        if (next) setOwner(next)
                      }}
                      aria-invalid={Boolean(errors.owner) || undefined}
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
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Short operational summary"
                  />
                </Field>
              </FieldGroup>
            </CardContent>
          </Card>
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
            {saving ? "Saving…" : isEdit ? "Save changes" : "Create item"}
          </Button>
        </FormBar>
      </form>
      <LeaveGuardDialog guard={guard} />
    </div>
  )
}
