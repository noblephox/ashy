import { Fragment, isValidElement, Suspense } from "react"
import Link from "next/link"
import { ChevronLeftIcon } from "lucide-react"

import { CopyButton } from "@/components/kit/copy-button"
import { BackButton } from "@/components/kit/nav-trail"
import { PageActions, type PageAction } from "@/components/kit/page-actions"
import { cn } from "@/lib/utils"

/**
 * The top of every screen: an optional "← Back to <parent>" button (it
 * retraces the tab's journey; the breadcrumb's ancestors jump to a
 * section), a title, optional `meta` badges next to the title, an optional
 * `description` (omit by default unless communicating a non-obvious constraint
 * or live count), and actions on the right. Identifiers (project, pool, job
 * names) set `mono` so they read as the exact string the backend uses.
 *
 * The title line is 32px on every screen. `freshness` (a live `Freshness`
 * line; alias `status`) stands on its own line under the title, so its text,
 * which changes width every second, never pushes the title's badges or the
 * actions around. Never pass a `StatusBadge` to `freshness` — status badges
 * belong in `meta` beside the title or in a `Facts` / table cell.
 *
 * Tabs never stand in the header: a `TabsList` stands over what it switches,
 * in the page's content.
 */
export function PageHeader({
  title,
  description,
  back,
  actions,
  status,
  freshness,
  meta,
  copy,
  mono = false,
  className,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  back?: { href: string; label: string }
  /**
   * What the page can do, as a list: the header draws the buttons, holds the
   * others back while one runs, and on a phone folds what does not fit behind
   * the dots (`PageActions`). A single control of another kind is passed as is.
   */
  actions?: React.ReactNode | readonly PageAction[]
  /** Alias of `freshness`. */
  status?: React.ReactNode
  /** A live Freshness line, under the title. */
  freshness?: React.ReactNode
  /** What the title is ("name"), when it is worth copying: a copy button right after it. */
  copy?: string
  /**
   * Badges next to the title: status, category. A key among them has its own
   * copy button right behind it, in one span.
   */
  meta?: React.ReactNode
  mono?: boolean
  className?: string
}) {
  const liveLine = freshness ?? status
  const actionButtons = isActionList(actions) ? (
    actions.length > 0 ? (
      <PageActions actions={actions} />
    ) : null
  ) : (
    actions
  )
  const hasActions = Boolean(actionButtons)
  const hasMeta = Boolean(meta)
  // tabIndex -1 is rendered, not set later: route changes and the
  // skip link focus the h1, and an attribute added by script
  // before hydration is a mismatch.
  const heading = (
    <h1
      tabIndex={-1}
      // A mono title is an identifier (a slug, a key): never translated.
      translate={mono ? "no" : undefined}
      className={cn(
        // Every title line is a 32px line box, the actions' height, so a
        // wrapped (mono) title's first line shares the actions' centre.
        // `leading-8` follows the size, which sets its own line height.
        "max-w-full min-w-0 font-semibold text-balance [overflow-wrap:anywhere] outline-none",
        mono
          ? "font-mono text-xl leading-8 tracking-normal"
          : "font-heading text-2xl leading-8 tracking-tight"
      )}
    >
      {typeof title === "string" ? withBreaks(title) : title}
    </h1>
  )
  return (
    // Off-row badges (status, region, tags by the title) take the regular
    // size (docs/DESIGN_GUIDELINES.md §4 Badges). The back link (its only
    // direct link) gets the 40px touch hit area of a button.
    <header
      data-badge-size="regular"
      className={cn(
        "grid grid-cols-[minmax(0,1fr)] gap-2 pointer-coarse:gap-3 [&>a]:touch-hit [&>a]:relative",
        className
      )}
    >
      {back ? (
        // Retraces the journey (the page this tab came from, with its
        // filters); `back` is the fallback for a deep link or a reload.
        <Suspense fallback={<StaticBack back={back} />}>
          <BackButton fallback={back} />
        </Suspense>
      ) : null}
      {/* Title + meta left, actions right on the title's 32px line, liveLine
          and description under both (full width). Below 56rem (@container/page)
          two or more actions wrap cleanly below the description and drop col-2
          so row 1 keeps 100% width with no phantom gutter. On very narrow
          containers (< 28rem), a single action beside title + meta badges also
          wraps so the title and badges are never crushed. */}
      <div
        className={cn(
          "grid gap-x-3 gap-y-1 sm:gap-x-6",
          hasActions
            ? cn(
                "grid-cols-[minmax(0,1fr)_auto]",
                "@max-[56rem]/page:has-[>[data-slot=page-actions]>*:nth-child(2)]:grid-cols-[minmax(0,1fr)]",
                "@max-[56rem]/page:has-[>[data-slot=page-actions]>:only-child:not(button,a,[role=button])>*:nth-child(2)]:grid-cols-[minmax(0,1fr)]",
                hasMeta && "@max-[28rem]/page:grid-cols-[minmax(0,1fr)]"
              )
            : "grid-cols-[minmax(0,1fr)]"
        )}
      >
        <div className="col-start-1 row-start-1 flex min-h-8 min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 has-[[data-slot=page-meta]_[data-slot=badge],[data-slot=page-meta]_[data-slot=status-badge],[data-slot=page-meta]_[data-slot=tag],[data-slot=page-meta]_[data-slot=button],[data-slot=page-meta]_[data-slot=entity-chip]]:items-start">
          {copy !== undefined && typeof title === "string" ? (
            // The button stands at the end of the title's first line, never on a line of its own.
            <div className="flex max-w-full min-w-0 items-start gap-1">
              {heading}
              <span className="flex h-8 shrink-0 items-center">
                <CopyButton value={title} label={copy} />
              </span>
            </div>
          ) : (
            heading
          )}
          {meta ? (
            <div
              data-slot="page-meta"
              className="flex flex-wrap items-baseline gap-x-2 gap-y-1 has-[[data-slot=badge],[data-slot=status-badge],[data-slot=tag],[data-slot=button],[data-slot=entity-chip]]:min-h-8 has-[[data-slot=badge],[data-slot=status-badge],[data-slot=tag],[data-slot=button],[data-slot=entity-chip]]:items-center has-[[data-slot=badge],[data-slot=status-badge],[data-slot=tag],[data-slot=button],[data-slot=entity-chip]]:self-start"
            >
              {meta}
            </div>
          ) : null}
        </div>
        {liveLine ? (
          <div
            data-slot="page-status"
            className="col-span-full row-start-2 flex min-h-7 items-center text-sm"
          >
            {liveLine}
          </div>
        ) : null}
        {description ? (
          <p className="col-span-full max-w-3xl text-sm text-pretty text-muted-foreground">
            {description}
          </p>
        ) : null}
        {actionButtons ? (
          <div
            data-slot="page-actions"
            className={cn(
              "col-start-2 row-start-1 flex min-h-8 max-w-full flex-wrap items-center justify-end gap-2 self-start",
              // Beside the title a 40px touch button keeps the 32px line and its centre.
              "[--beside:0px] mt-(--beside) mb-(--beside) pointer-coarse:[--beside:-0.25rem]",
              "@max-[56rem]/page:has-[>*:nth-child(2)]:col-span-full @max-[56rem]/page:has-[>*:nth-child(2)]:col-start-1 @max-[56rem]/page:has-[>*:nth-child(2)]:row-start-auto @max-[56rem]/page:has-[>*:nth-child(2)]:mt-2 @max-[56rem]/page:has-[>*:nth-child(2)]:mb-0 @max-[56rem]/page:has-[>*:nth-child(2)]:justify-start",
              "@max-[56rem]/page:has-[>:only-child:not(button,a,[role=button])>*:nth-child(2)]:col-span-full @max-[56rem]/page:has-[>:only-child:not(button,a,[role=button])>*:nth-child(2)]:col-start-1 @max-[56rem]/page:has-[>:only-child:not(button,a,[role=button])>*:nth-child(2)]:row-start-auto @max-[56rem]/page:has-[>:only-child:not(button,a,[role=button])>*:nth-child(2)]:mt-2 @max-[56rem]/page:has-[>:only-child:not(button,a,[role=button])>*:nth-child(2)]:mb-0 @max-[56rem]/page:has-[>:only-child:not(button,a,[role=button])>*:nth-child(2)]:justify-start",
              hasMeta &&
                "@max-[28rem]/page:col-span-full @max-[28rem]/page:col-start-1 @max-[28rem]/page:row-start-auto @max-[28rem]/page:mt-2 @max-[28rem]/page:mb-0 @max-[28rem]/page:justify-start"
            )}
          >
            {actionButtons}
          </div>
        ) : null}
      </div>
    </header>
  )
}

function isActionList(
  actions: React.ReactNode | readonly PageAction[]
): actions is readonly PageAction[] {
  return (
    Array.isArray(actions) &&
    actions.every(
      (action) =>
        typeof action === "object" &&
        action !== null &&
        "label" in action &&
        !isValidElement(action)
    )
  )
}

function StaticBack({ back }: { back: { href: string; label: string } }) {
  return (
    // Match BackButton's quiet link markup so Suspense hydration never flashes
    // an outline button before BackButton resolves.
    // eslint-disable-next-line no-restricted-syntax -- the back link is the documented exception to "no clickable text"
    <Link
      href={back.href}
      aria-label={`Back to ${back.label}`}
      title={`Back to ${back.label}`}
      className="-ml-1 inline-flex w-fit max-w-full min-w-0 items-center gap-0.5 rounded-md px-1 text-sm text-muted-foreground transition-colors duration-150 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-halo"
    >
      <ChevronLeftIcon className="-ml-1 size-4 shrink-0" aria-hidden />
      <span className="min-w-0 truncate">{back.label}</span>
    </Link>
  )
}

/**
 * A name wraps between its words: one like "Tier-1" stays whole (it breaks
 * inside only when wider than the line). An identifier has no spaces, so it
 * wraps after `_ . - &` first (never inside a "14:00").
 */
function withBreaks(text: string): React.ReactNode {
  if (text.includes(" ")) {
    // Every second part is a word with more than letters and digits in it.
    return text.split(/([^ ]*[^\p{L}\p{N} ][^ ]*)/u).map((part, i) =>
      i % 2 ? (
        <span key={i} className="inline-block max-w-full">
          {withBreaks(part)}
        </span>
      ) : (
        part
      )
    )
  }
  const parts = text.split(/(?<=[_.\-&])/)
  return parts.map((part, i) => (
    <Fragment key={i}>
      {part}
      {i < parts.length - 1 ? <wbr /> : null}
    </Fragment>
  ))
}

/**
 * A titled block inside a page, for content that doesn't need a Card. The
 * heading, its note and its actions share the edges of what they stand over,
 * 8px above it: the gap between filters and their table.
 */
export function Section({
  id,
  title,
  description,
  note,
  actions,
  children,
  className,
}: {
  /** Anchor id for the section; its h2 gets `<id>-title` and labels the region. */
  id?: string
  title: string
  description?: React.ReactNode
  /** Quiet metadata on the title row (count, cadence, range). */
  note?: React.ReactNode
  actions?: React.ReactNode
  /** @deprecated Has no effect: a heading is never moved in. */
  inset?: boolean
  children: React.ReactNode
  className?: string
}) {
  const titleId = id ? `${id}-title` : undefined
  return (
    <section
      id={id}
      data-slot="section"
      aria-labelledby={titleId}
      className={cn(
        "group/section grid grid-cols-[minmax(0,1fr)] content-start gap-2",
        className
      )}
    >
      {/* Title left, actions right. With a description the title claims only
          12rem, so the text never pushes actions down; without one it takes
          its own width, so a short note stays beside it. Wide actions drop
          onto their own line instead of overflowing the page. */}
      <div
        data-slot="section-header"
        data-badge-size="regular"
        className={cn(
          "flex flex-wrap justify-between gap-x-4 gap-y-2",
          actions
            ? description
              ? "items-start"
              : "items-center"
            : "items-baseline"
        )}
      >
        <div
          className={cn(
            "grid min-w-0 gap-0.5",
            description ? "flex-[1_1_12rem]" : "flex-auto"
          )}
        >
          <h2
            id={titleId}
            className="font-heading text-base leading-6 font-semibold tracking-tight text-balance [overflow-wrap:anywhere]"
          >
            {title}
          </h2>
          {description ? (
            <p className="max-w-3xl text-sm text-pretty text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
        {note && actions ? (
          <div
            className={cn(
              "flex min-h-8 max-w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-1",
              description && "-my-1"
            )}
          >
            <span className="text-xs leading-4 text-muted-foreground tabular-nums">
              {note}
            </span>
            <div className="flex min-h-8 max-w-full min-w-0 flex-wrap items-center gap-2">
              {actions}
            </div>
          </div>
        ) : note ? (
          <span className="text-xs leading-4 text-muted-foreground tabular-nums sm:shrink-0">
            {note}
          </span>
        ) : actions ? (
          <div
            className={cn(
              "flex min-h-8 max-w-full min-w-0 flex-wrap items-center gap-2",
              description && "-my-1"
            )}
          >
            {actions}
          </div>
        ) : null}
      </div>
      {children}
    </section>
  )
}
