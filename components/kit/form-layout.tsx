import { Undo2Icon } from "lucide-react"

import { focusField } from "@/components/kit/form-bar"
import type { FormState } from "@/components/kit/form-state"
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
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

/*
 * The one layout of every New, Edit and Settings page (docs: Create and edit):
 *
 *   <form ref={formRef} ...>
 *     <FormGrid
 *       left={<FormCard title="General">...</FormCard>}
 *       right={<FormCard title="Runtime">...</FormCard>}
 *     />
 *     <FormBar form={form}>...</FormBar>
 *   </form>
 *
 * What changed and what is wrong stand next to the field itself, so there is
 * no side card: the cards get the whole page.
 */

/**
 * A form's cards in two columns that fill the page, 8px apart like any block
 * of cards. The caller says which cards go left and which go right, so a card
 * never moves as fields grow, and Tab goes down the left column and then the
 * right one. One column when the PAGE AREA is narrow (the sidebar counts),
 * the left cards first: put what comes first on the left.
 *
 * Cards are as tall as their content; balance the two columns by what you put
 * in them. Anything wide (a code editor) is a card of its own.
 */
export function FormGrid({
  left,
  right,
  className,
}: {
  left: React.ReactNode
  right?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("@container/form min-w-0", className)}>
      {/* 60rem, not 64: a 1280px window keeps two columns with the sidebar
          open as well as folded, so opening it doesn't rebuild the form. */}
      <div
        data-slot="form-grid"
        className="grid min-w-0 grid-cols-1 items-start gap-2 @min-[60rem]/form:grid-cols-2"
      >
        <div className="grid min-w-0 grid-cols-1 gap-2">{left}</div>
        {right ? (
          <div className="grid min-w-0 grid-cols-1 gap-2">{right}</div>
        ) : null}
      </div>
    </div>
  )
}

/**
 * A form page still loading (`PageSkeleton variant="form"`'s children): its
 * cards at the heights they will have, so nothing jumps as they arrive.
 *
 *   <PageSkeleton variant="form" back>
 *     <FormSkeleton left={["h-107", "h-26"]} right={["h-87"]} />
 *   </PageSkeleton>
 */
export function FormSkeleton({
  left,
  right,
}: {
  left: readonly string[]
  right: readonly string[]
}) {
  const cards = (heights: readonly string[]) =>
    heights.map((height, index) => (
      <Skeleton key={index} className={cn("rounded-xl", height)} />
    ))
  return <FormGrid left={cards(left)} right={cards(right)} />
}

/** A card of fields in a FormGrid. */
export function FormCard({
  title,
  titleAs = "h2",
  children,
}: {
  title: string
  /** Heading level for the card title (default `"h2"`). */
  titleAs?: "h2" | "h3"
  children: React.ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle as={titleAs}>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <FieldGroup className="gap-3">{children}</FieldGroup>
      </CardContent>
    </Card>
  )
}

/**
 * Short fields side by side, while the card has room for both. `wide` for a
 * pair that needs more of it (a date with a time).
 */
export function FieldRow({
  wide = false,
  children,
}: {
  wide?: boolean
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "grid items-start gap-x-4 gap-y-3",
        wide
          ? "grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))]"
          : "grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))]"
      )}
    >
      {children}
    </div>
  )
}

/**
 * The line under a field: what is wrong, else what it was before the edit
 * (with the way back), else its hint. One takes the other's place, so an edit
 * or a mistake moves nothing below a field that has a hint.
 */
export function FieldNote({
  error,
  was,
  onUndo,
  undoLabel,
  hint,
}: {
  error?: React.ReactNode
  was?: React.ReactNode
  onUndo?: () => void
  /** "Undo Timeout". */
  undoLabel?: string
  hint?: React.ReactNode
}) {
  if (error)
    return (
      <FieldError
        key={typeof error === "string" ? error : "error"}
        className="animate-in duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] fade-in-0 slide-in-from-top-1 motion-reduce:animate-none"
      >
        {error}
      </FieldError>
    )
  if (was)
    return (
      <div
        key={typeof was === "string" ? was : "was"}
        data-slot="field-was"
        className="flex min-w-0 animate-in items-center gap-1 text-xs leading-normal font-normal text-muted-foreground duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] fade-in-0 slide-in-from-top-1 motion-reduce:animate-none"
      >
        <span
          className="min-w-0 truncate"
          title={typeof was === "string" ? was : undefined}
        >
          {was}
        </span>
        {onUndo ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            data-slot="field-undo"
            aria-label={undoLabel ?? "Undo"}
            title={undoLabel ?? "Undo"}
            // Taller than its line, which it must not stretch.
            className="relative -my-1 after:absolute after:-inset-1.5"
            onClick={(event) => {
              // The button goes away with the change: the cursor goes to the field.
              focusField(
                event.currentTarget.closest<HTMLElement>("[data-slot=field]")
              )
              onUndo()
            }}
          >
            <Undo2Icon aria-hidden />
          </Button>
        ) : null}
      </div>
    )
  return hint ? <FieldDescription>{hint}</FieldDescription> : null
}

/** What a FormField hands its control. */
export type FieldControl<V> = {
  id: string
  /** The label's id, for a control named by `labelledBy`. */
  labelId: string
  value: V
  onChange: (value: V) => void
  invalid: true | undefined
}

/**
 * One value of a form: its label, its control and the line under it
 * (`FieldNote`), all from the form's state.
 *
 *   <FormField form={form} name="timeoutMs" id="item-timeout">
 *     {({ id, value, onChange, invalid }) => (
 *       <NumberField id={id} value={value} onValueChange={onChange} invalid={invalid} />
 *     )}
 *   </FormField>
 *
 * - `optional`: says so beside the label. A required field says nothing.
 * - `layout="switch"`: label and line left, the control right.
 * - `hideLabel`: the card's title already says it (a card of one field); the
 *   control names itself.
 * - `was`: the line for an edited value that has no old value to show
 *   ("Edited"); `undo={false}` when the control has its own way back.
 */
export function FormField<T extends object, K extends keyof T & string>({
  form,
  name,
  id,
  hint,
  error: errorOverride,
  optional,
  layout = "stack",
  hideLabel = false,
  was,
  undo = true,
  children,
}: {
  form: FormState<T>
  name: K
  id: string
  hint?: React.ReactNode
  /** External control error (e.g. DateTimeField invalid time) shown in the note slot. */
  error?: string | null
  optional?: boolean
  layout?: "stack" | "switch"
  hideLabel?: boolean
  was?: string
  undo?: boolean
  children: (field: FieldControl<T[K]>) => React.ReactNode
}) {
  const { label } = form.fields[name]
  const error = errorOverride ?? form.errors[name]
  const before = form.was(name)
  const labelId = `${id}-label`
  const labelNode = hideLabel ? null : (
    <FieldLabel id={labelId} htmlFor={id} optional={optional}>
      {label}
    </FieldLabel>
  )
  const note = (
    <FieldNote
      error={error}
      was={before === null ? null : (was ?? `Was ${before}`)}
      onUndo={undo ? () => form.undo(name) : undefined}
      undoLabel={`Undo ${label}`}
      hint={hint}
    />
  )
  const control = children({
    id,
    labelId,
    value: form.draft[name],
    onChange: (value) => form.set(name, value),
    invalid: error ? true : undefined,
  })
  return layout === "switch" ? (
    <Field
      data-name={name}
      data-invalid={error ? true : undefined}
      orientation="horizontal"
    >
      <FieldContent>
        {labelNode}
        <div data-slot="field-note" className="min-h-[1.125rem]">
          {note}
        </div>
      </FieldContent>
      {control}
    </Field>
  ) : (
    <Field
      data-name={name}
      data-invalid={error ? true : undefined}
      // In one wide column a line of text stops where a FieldRow's first
      // field does, not 900px away.
      className="@min-[52rem]/form:@max-[60rem]/form:*:data-[slot=input]:max-w-[calc(50%-0.5rem)] @min-[52rem]/form:@max-[60rem]/form:*:data-[slot=select-trigger]:max-w-[calc(50%-0.5rem)] @min-[52rem]/form:@max-[60rem]/form:*:data-[slot=input-group]:max-w-[calc(50%-0.5rem)]"
    >
      {labelNode}
      {control}
      <div data-slot="field-note" className="min-h-[1.125rem]">
        {note}
      </div>
    </Field>
  )
}
