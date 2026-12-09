"use client"

/**
 * A native tooltip only when it tells you something: the element's full text
 * while that text is cut off (truncated), and nothing when it is readable.
 * A tooltip that repeats what is already on screen is noise.
 *
 * Pointer handler, for an element that already truncates:
 *
 *   <BreadcrumbPage className="truncate" onPointerEnter={titleWhenCut(label)}>
 */
export function titleWhenCut(text: string | undefined) {
  return (event: React.PointerEvent<HTMLElement>) => {
    const el = event.currentTarget
    if (text && el.scrollWidth > el.clientWidth + 1) el.title = text
    else el.removeAttribute("title")
  }
}

/**
 * One line of text that truncates, with its full text in a tooltip only while
 * it is cut. Server Components can render it (`as` is a tag name).
 *
 *   <CutText className="text-xs text-muted-foreground">{label}</CutText>
 *   <CutText as="dt" text={label}>{label}</CutText>
 */
export function CutText({
  as: Tag = "span",
  text,
  className,
  children,
  ...props
}: {
  as?: "span" | "dt" | "dd" | "p" | "div"
  /** The full text, when `children` is not a plain string. */
  text?: string
  className?: string
  children: React.ReactNode
} & Omit<React.HTMLAttributes<HTMLElement>, "title">) {
  const full = text ?? (typeof children === "string" ? children : undefined)
  return (
    <Tag
      data-slot="cut-text"
      className={className ? `truncate ${className}` : "truncate"}
      onPointerEnter={titleWhenCut(full)}
      {...props}
    >
      {children}
    </Tag>
  )
}
