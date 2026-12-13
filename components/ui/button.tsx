import * as React from "react"
import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { mergeProps } from "@base-ui/react/merge-props"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

// Touch: `touch-hit` gives every button under 40px a 40px hit area, same
// look (app/kit.css); `relative` places it (a className's position wins).
const buttonVariants = cva(
  "group/button touch-hit relative inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "border-primary-edge bg-primary text-primary-foreground not-disabled:not-aria-disabled:hover:bg-primary-hover focus-visible:border-primary-edge focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-foreground focus-visible:ring-0 disabled:border-transparent disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100 aria-disabled:border-transparent aria-disabled:bg-muted aria-disabled:text-muted-foreground aria-disabled:opacity-100",
        outline:
          "border-input bg-card shadow-control not-disabled:not-aria-disabled:hover:bg-table-tint not-disabled:not-aria-disabled:hover:text-foreground aria-expanded:bg-table-tint aria-expanded:text-foreground dark:border-input dark:bg-input/30 dark:not-disabled:not-aria-disabled:hover:bg-input/50 dark:aria-expanded:bg-input/50",
        secondary:
          "bg-secondary text-secondary-foreground not-disabled:not-aria-disabled:hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "not-disabled:not-aria-disabled:hover:bg-(--ghost-hover) not-disabled:not-aria-disabled:hover:text-foreground aria-expanded:bg-(--ghost-hover) aria-expanded:text-foreground",
        destructive:
          "bg-destructive/10 text-danger-fg not-disabled:not-aria-disabled:hover:bg-destructive/15 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100 aria-disabled:bg-muted aria-disabled:text-muted-foreground aria-disabled:opacity-100 dark:bg-destructive/15 dark:not-disabled:not-aria-disabled:hover:bg-destructive/21 dark:focus-visible:ring-destructive/40",
      },
      size: {
        default:
          "h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 has-[>svg:first-child:not(:last-child)]:pl-2 has-[>svg:last-child:not(:first-child)]:pr-2",
        xs: "h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 has-[>svg:first-child:not(:last-child)]:pl-1.5 has-[>svg:last-child:not(:first-child)]:pr-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-sm in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 has-[>svg:first-child:not(:last-child)]:pl-1.5 has-[>svg:last-child:not(:first-child)]:pr-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 has-[>svg:first-child:not(:last-child)]:pl-2.5 has-[>svg:last-child:not(:first-child)]:pr-2.5",
        icon: "size-8",
        "icon-xs":
          "size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-7 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg",
        "icon-lg": "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function isLinkRender(
  render: ButtonPrimitive.Props["render"]
): render is React.ReactElement<Record<string, unknown>> {
  if (!React.isValidElement(render)) return false
  const renderProps = render.props
  if (typeof renderProps !== "object" || renderProps === null) return false
  const href = (renderProps as { href?: unknown }).href
  return typeof href === "string" || (typeof href === "object" && href !== null)
}

function mergeRefs<T>(
  a: React.Ref<T> | undefined,
  b: React.Ref<T> | undefined
): React.Ref<T> | undefined {
  if (!a) return b
  if (!b) return a
  return (value: T | null) => {
    const cleanA =
      typeof a === "function" ? a(value) : ((a.current = value), undefined)
    const cleanB =
      typeof b === "function" ? b(value) : ((b.current = value), undefined)
    if (typeof cleanA === "function" || typeof cleanB === "function") {
      return () => {
        if (typeof cleanA === "function") cleanA()
        if (typeof cleanB === "function") cleanB()
      }
    }
  }
}

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  // Base UI ButtonPrimitive with nativeButton={false} stamps role="button" and
  // intercepts Space on <a> links. Preserve real link semantics when rendering
  // a link element (`render={<Link href="..." />}` or `render={<a href="..." />}`).
  if (props.nativeButton === false && isLinkRender(props.render)) {
    const {
      render,
      nativeButton: _nativeButton,
      focusableWhenDisabled,
      disabled,
      children,
      ...rest
    } = props
    void _nativeButton
    const { ref, ...elementRest } = rest as typeof rest & {
      ref?: React.Ref<unknown>
    }
    const {
      className: renderClassName,
      children: renderChildren,
      ref: renderRef,
      ...otherRenderProps
    } = render.props as Record<string, unknown> & {
      className?: string
      children?: React.ReactNode
      ref?: React.Ref<unknown>
    }
    const baseProps: Record<string, unknown> = {
      "data-slot": "button",
      "data-variant": variant,
      ...elementRest,
      ...(disabled
        ? {
            "aria-disabled": true,
            "data-disabled": "",
            tabIndex: focusableWhenDisabled ? (elementRest.tabIndex ?? 0) : -1,
          }
        : undefined),
    }
    const merged = mergeProps(baseProps, otherRenderProps) as Record<
      string,
      unknown
    >
    const resolvedClassName =
      typeof className === "function"
        ? className({ disabled: Boolean(disabled) })
        : className
    merged.className = cn(
      buttonVariants({ variant, size }),
      disabled && !focusableWhenDisabled && "pointer-events-none",
      resolvedClassName,
      renderClassName
    )
    const combinedRef = mergeRefs(ref, renderRef)
    if (combinedRef !== undefined) merged.ref = combinedRef
    return React.cloneElement(render, merged, renderChildren ?? children)
  }

  return (
    <ButtonPrimitive
      data-slot="button"
      // Local edit: the variant as an attribute, so a context (a table cell)
      // can restyle a kind of button without matching class names.
      data-variant={variant}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
