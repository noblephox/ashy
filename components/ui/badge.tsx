import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const badgeVariants = cva(
  "group/badge inline-flex h-(--pill-h) w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-4xl border border-transparent px-(--pill-px) text-(length:--pill-text) leading-(--pill-leading) font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-(--pill-icon)!",
  {
    variants: {
      variant: {
        default:
          "border-primary-edge bg-primary text-primary-foreground [a]:hover:bg-primary-hover",
        secondary:
          "bg-label text-label-fg [a]:hover:bg-foreground/14 [a]:hover:text-foreground",
        destructive:
          "bg-danger-bg text-danger-fg focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 [a]:hover:bg-destructive/20",
        outline:
          "border-action-line text-foreground [a]:hover:bg-wash [a]:hover:text-foreground",
        ghost:
          "text-muted-foreground hover:bg-wash hover:text-foreground",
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
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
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
    },
  })
}

export { Badge, badgeVariants }
