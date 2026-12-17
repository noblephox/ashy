import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const badgeVariants = cva(
  "group/badge inline-flex h-(--pill-h) w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-(--pill-px) text-(length:--pill-text) leading-(--pill-leading) font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-halo has-data-[icon=inline-end]:pr-[calc(var(--pill-px)-0.125rem)] has-data-[icon=inline-start]:pl-[calc(var(--pill-px)-0.125rem)] has-[>svg:first-child:not(:last-child)]:pl-[calc(var(--pill-px)-0.125rem)] has-[>svg:last-child:not(:first-child)]:pr-[calc(var(--pill-px)-0.125rem)] aria-invalid:border-danger-line [&>svg]:pointer-events-none [&>svg]:size-(--pill-icon)!",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground [a]:hover:bg-primary-hover focus-visible:border-transparent focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground focus-visible:outline-solid",
        secondary:
          "border-border bg-pill bg-clip-border text-label-fg [a]:hover:bg-hover [a]:hover:text-foreground",
        destructive:
          "border-danger-edge bg-danger-bg bg-clip-border text-danger-fg focus-visible:border-danger-line focus-visible:ring-danger-ring [a]:hover:bg-danger-bg-hover",
        outline:
          "border-input bg-transparent text-foreground [a]:hover:bg-hover [a]:hover:text-foreground",
        ghost:
          "text-muted-foreground [a]:hover:bg-hover [a]:hover:text-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  size,
  render,
  ...props
}: useRender.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & {
    size?: "compact" | "regular"
  }) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
      "badge-size": size,
    },
  })
}

export { Badge, badgeVariants }
