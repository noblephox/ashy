"use client"

import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import { usePressAction } from "@/hooks/use-press-action"
import { safeHref } from "@/lib/safe-href"
import { cn } from "@/lib/utils"

/**
 * A link drawn as a Button (a real <a>, so it is announced as a link and
 * middle-click works). Use it for "Open …", "View all …" and other
 * navigation that reads as an action, not as words in a sentence: nothing
 * that looks like plain text is ever clickable (docs/DESIGN_GUIDELINES.md › No clickable
 * text). Same variants and sizes as Button; default outline `sm`.
 *
 *   <LinkButton href="/jobs/new">New job</LinkButton>
 *
 * Equivalent to `<Button nativeButton={false} render={<Link href=… />}>`;
 * this is the shorter form for a link with no button behaviour of its own.
 */
export function LinkButton({
  href: target,
  children,
  variant = "outline",
  size = "sm",
  className,
  ...rest
}: {
  href: string
  children: React.ReactNode
  variant?: "default" | "outline" | "secondary" | "ghost" | "destructive"
  size?: "default" | "xs" | "sm" | "lg" | "icon" | "icon-xs" | "icon-sm"
  className?: string
  "aria-label"?: string
  title?: string
  /** next/link `scroll` (false: a same-page URL that keeps the scroll). */
  scroll?: boolean
}) {
  const press = usePressAction<HTMLAnchorElement>({})
  const safe = safeHref(target)
  if (!safe) {
    return (
      <span
        data-slot="button"
        aria-disabled="true"
        aria-label={rest["aria-label"]}
        title={rest.title}
        className={cn(
          buttonVariants({ variant, size }),
          "pointer-events-none opacity-50",
          className
        )}
      >
        {children}
      </span>
    )
  }
  return (
    <Link
      href={safe}
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      onPointerDown={press.onPointerDown}
      onClickCapture={press.onClickCapture}
      {...rest}
    >
      {children}
    </Link>
  )
}
