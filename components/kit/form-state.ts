"use client"

import { useState } from "react"

import type { Change } from "@/components/kit/change-list"
import { useFormErrors } from "@/components/kit/form-errors"
import { num } from "@/lib/format"

/** What a form knows about one value: its name, how to say it, when it is wrong. */
export type FormFieldSpec<V> = {
  /** The field's label, and its name in the bar and the leave question. */
  label: string
  /** A value in words ("4 workers"): what "Was ..." and the change list say. */
  show?: (value: V) => string
  /** What is wrong with a value, or nothing. Every field's runs on one press of Save. */
  check?: (value: V) => string | null | undefined
}

/** One per value, in the order the page shows them (the bar names them in it). */
export type FormSpec<T> = { [K in keyof T]: FormFieldSpec<T[K]> }

/** Lists compare as sets: picking the same tags in another order is no change. */
function same(a: unknown, b: unknown): boolean {
  return Array.isArray(a) && Array.isArray(b)
    ? a.length === b.length && a.every((item) => b.includes(item))
    : Object.is(a, b)
}

function say(value: unknown): string {
  if (typeof value === "boolean") return value ? "on" : "off"
  if (typeof value === "number") return num(value)
  const text = Array.isArray(value) ? value.join(", ") : String(value ?? "")
  return text.trim() || "empty"
}

/**
 * A form's draft (docs: Create and edit). It knows what is saved, what is
 * typed, what differs and what is wrong, so each `FormField` can say so next
 * to itself and the `FormBar` can count it.
 *
 *   const { form, formRef } = useFormState(item, {
 *     name: { label: "Name", check: nameIssue },
 *     timeoutMs: { label: "Timeout", show: (v) => `${num(v)} ms` },
 *   })
 *   <form ref={formRef} noValidate onSubmit={(e) => {
 *     e.preventDefault()
 *     if (!form.check()) return       // marks EVERY wrong field, in one go
 *     try { await save(form.draft) } catch (error) { form.fail(error) }
 *   }}>
 *     <FormGrid left={...} right={...} />
 *     <FormBar form={form}>...</FormBar>
 *
 * - `isNew`: a New page. Nothing is saved yet, so no field says "Was".
 * - `changes`: `{ label, from, to }` for each edited value; their labels go
 *   to `LeaveGuardDialog`, the list itself to a confirm.
 * - `check()`: runs every field's check; `fail(error)`: a refused save (a
 *   422 lands on its fields, the rest in the bar).
 * - `saveAs(next)`: saved, and staying on the page. `discard()`: back to
 *   what is saved.
 */
export function useFormState<T extends object>(
  initial: T,
  fields: FormSpec<T>,
  { isNew = false }: { isNew?: boolean } = {}
) {
  type K = keyof T & string
  const names = Object.keys(fields) as K[]
  const [saved, setSaved] = useState(initial)
  const [draft, setDraft] = useState(initial)
  const { formRef, errors, otherErrors, refuse, fail, clear, reset } =
    useFormErrors(names)

  const inWords = <N extends K>(name: N, value: T[N]) =>
    (fields[name].show ?? say)(value)
  const changed = (name: K) => !same(draft[name], saved[name])
  const changes: (Change & { name: K })[] = names
    .filter(changed)
    .map((name) => ({
      name,
      label: fields[name].label,
      from: inWords(name, saved[name]),
      to: inWords(name, draft[name]),
    }))

  const set = <N extends K>(name: N, value: T[N]) => {
    clear(name)
    setDraft((prev) => ({ ...prev, [name]: value }))
  }

  const form = {
    fields,
    isNew,
    draft,
    saved,
    errors,
    otherErrors,
    changes,
    dirty: changes.length > 0,
    /** The wrong fields, in page order. */
    problems: names
      .filter((name) => errors[name])
      .map((name) => ({ name, label: fields[name].label })),
    set,
    undo: (name: K) => set(name, saved[name]),
    /** The saved value in words when the field was edited; never on a New page. */
    was: (name: K) =>
      !isNew && changed(name) ? inWords(name, saved[name]) : null,
    /** False, with every wrong field marked, when something is wrong. */
    check: () => {
      const found: Partial<Record<K, string>> = {}
      for (const name of names) {
        const issue = fields[name].check?.(draft[name])
        if (issue) found[name] = issue
      }
      if (Object.keys(found).length > 0) {
        refuse(found)
        return false
      }
      reset()
      return true
    },
    refuse,
    fail,
    discard: () => {
      setDraft(saved)
      reset()
    },
    saveAs: (next: T) => {
      setSaved(next)
      setDraft(next)
      reset()
    },
  }
  return { form, formRef }
}

export type FormState<T extends object> = ReturnType<
  typeof useFormState<T>
>["form"]
