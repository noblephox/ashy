"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "@/components/ui/toast"

import { FormBar } from "@/components/kit/form-bar"
import { useLeaveGuard } from "@/components/kit/leave-guard"
import { LinkButton } from "@/components/kit/link-button"
import { MultiSelect } from "@/components/kit/multi-select"
import { PageHeader } from "@/components/kit/page-header"
import { SelectField } from "@/components/kit/select-field"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { describeError, fieldErrors } from "@/lib/api"
import { demoApi } from "@/lib/demo-api"
import {
  ITEM_CATEGORIES,
  ITEM_OWNERS,
  ITEM_TAGS,
  type ItemCategory,
  type WorkspaceItem,
} from "@/lib/demo-store"

const FIELDS = ["name", "category", "owner", "description"] as const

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

  const dirty = isEdit
    ? name !== initial?.name ||
      category !== initial?.category ||
      owner !== initial?.owner ||
      description !== initial?.description ||
      tags.join(",") !== (initial?.tags ?? []).join(",")
    : Boolean(name.trim() || description.trim() || tags.length)

  useLeaveGuard(dirty && !saving)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setErrors({})
    setFormErrors([])
    try {
      const payload = { name, category, owner, tags, description }
      const saved = isEdit && initial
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

  return (
    <div className="grid max-w-3xl gap-6">
      <PageHeader
        title={isEdit ? `Edit ${initial?.name}` : "New item"}
        description={
          isEdit
            ? "Update item metadata, ownership, and tags."
            : "Register a new item in the workspace catalog."
        }
        back={{
          href: isEdit && initial ? `/demo/items/${initial.id}` : "/demo/items",
          label: isEdit && initial ? initial.name : "Items",
        }}
      />

      <form onSubmit={onSubmit} noValidate>
        <Card>
          <CardContent className="pt-6">
            <FieldGroup>
              <Field data-invalid={Boolean(errors.name) || undefined}>
                <FieldLabel htmlFor="item-name">Name</FieldLabel>
                <Input
                  id="item-name"
                  name="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Lowercase slug, e.g. catalog-sync"
                  aria-invalid={Boolean(errors.name) || undefined}
                  className="font-mono"
                />
                <FieldDescription>
                  3–50 lowercase letters, digits, or hyphens.
                </FieldDescription>
                {errors.name ? <FieldError>{errors.name}</FieldError> : null}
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
                    options={ITEM_CATEGORIES.map((c) => ({
                      value: c,
                      label: c[0].toUpperCase() + c.slice(1),
                    }))}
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
                    options={ITEM_OWNERS.map((o) => ({ value: o, label: o }))}
                  />
                  {errors.owner ? (
                    <FieldError>{errors.owner}</FieldError>
                  ) : null}
                </Field>
              </div>

              <Field>
                <FieldLabel id="item-tags-label">Tags</FieldLabel>
                <MultiSelect
                  labelledBy="item-tags-label"
                  value={tags}
                  onChange={setTags}
                  placeholder="Select tags"
                  options={ITEM_TAGS.map((t) => ({ value: t, label: t }))}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="item-description">Description</FieldLabel>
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

        <FormBar
          contentClassName="max-w-3xl"
          status={dirty ? "Unsaved changes" : "No changes yet"}
          errors={formErrors}
        >
          <LinkButton
            href={isEdit && initial ? `/demo/items/${initial.id}` : "/demo/items"}
            variant="outline"
          >
            Cancel
          </LinkButton>
          <Button type="submit" disabled={!dirty || saving}>
            {saving ? "Saving…" : isEdit ? "Save changes" : "Create item"}
          </Button>
        </FormBar>
      </form>
    </div>
  )
}
