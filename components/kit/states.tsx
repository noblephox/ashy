import { CircleAlertIcon, RefreshCwIcon, type LucideIcon } from "lucide-react"

import { CopyButton } from "@/components/kit/copy-button"
import { FormGrid } from "@/components/kit/form-layout"
import { CardStack } from "@/components/kit/layout"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { describeError } from "@/lib/api"
import { cn } from "@/lib/utils"

/*
 * The states, one component per role (docs/DESIGN_GUIDELINES.md › States):
 *
 *   first load of a page      PageSkeleton (or DataTable/ListTable `loading`)
 *   a pane loading later      LoadingState
 *   nothing exists yet        EmptyState (with the next action)
 *   filters exclude all rows  NoMatches (a table's empty row, or its own panel)
 *   a request failed          ErrorState (`onRetry` adds the Retry button)
 *   raw backend output        ErrorBlock
 */

/** Nothing here yet: say what would be here and offer the next action. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  titleAs: Title = "h2",
  className,
}: {
  icon: LucideIcon
  title: string
  /** Heading level. "h1" when the empty state is the whole page (404s). */
  titleAs?: "h1" | "h2" | "h3"
  description: React.ReactNode
  action?: React.ReactNode
  className?: string
}) {
  return (
    <Empty
      className={cn(
        "border border-dashed in-[td,.surface,[data-slot=card]]:border-0 in-[td,.surface,[data-slot=card]]:p-4",
        className
      )}
    >
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon aria-hidden />
        </EmptyMedia>
        <EmptyTitle>
          <Title
            tabIndex={Title === "h1" ? -1 : undefined}
            className={cn(
              Title === "h1"
                ? "text-lg font-semibold tracking-tight outline-none"
                : "text-sm font-medium"
            )}
          >
            {title}
          </Title>
        </EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {action ? <EmptyContent>{action}</EmptyContent> : null}
    </Empty>
  )
}

/**
 * A request failed: what failed, one line the operator can act on, and a
 * retry. Keeps whatever data was already on screen; render it above or
 * below, not instead.
 *
 *   {poll.error ? <ErrorState title="Couldn’t load jobs" message={poll.error} onRetry={poll.reload} /> : null}
 *
 * Pass `error` instead of `message` for a thrown value (an error boundary, a
 * caught ApiError): describeError (lib/api.ts) turns it into operator copy,
 * never a framework's own text. `reference` is shown small and copyable (an
 * error boundary's `digest`, to find the server log).
 */
export function ErrorState({
  title,
  message,
  error,
  reference,
  onRetry,
  retrying = false,
  action,
  className,
}: {
  title: string
  /** The line to show. Wins over `error`. */
  message?: string
  /** A thrown value, described with describeError when `message` is unset. */
  error?: unknown
  /** An id to quote when reporting it ("digest 3244499291"). */
  reference?: string | null
  /** Adds an outline "Retry" button. */
  onRetry?: () => void
  /** A retry is in flight: the button spins and waits (it keeps focus). */
  retrying?: boolean
  /** Any other control in the Retry slot (a reset, a link); wins over `onRetry`. */
  action?: React.ReactNode
  className?: string
}) {
  const text = message ?? describeError(error)
  const control =
    action ??
    (onRetry ? (
      <Button
        variant="outline"
        size="sm"
        onClick={onRetry}
        disabled={retrying}
        focusableWhenDisabled
        aria-busy={retrying || undefined}
      >
        <RefreshCwIcon
          data-slot={retrying ? "spinner" : undefined}
          data-icon="inline-start"
          className={cn(retrying && "animate-spin")}
          aria-hidden
        />
        {retrying ? "Retrying..." : "Retry"}
      </Button>
    ) : null)
  return (
    <div
      role="alert"
      className={cn(
        "grid gap-2 rounded-xl border border-destructive/25 bg-danger-bg p-4",
        className
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <CircleAlertIcon
            className="mt-0.5 size-4 shrink-0 text-danger-fg"
            aria-hidden
          />
          <div className="grid min-w-0 flex-1 gap-1">
            <p className="text-sm font-medium text-danger-fg">{title}</p>
            <p className="text-sm break-words text-foreground/80">{text}</p>
            {reference ? (
              <p className="inline-flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                <span>Reference</span>
                <span className="font-mono select-all" translate="no">
                  {reference}
                </span>
                <CopyButton
                  value={reference}
                  label="error reference"
                  size="icon-xs"
                />
              </p>
            ) : null}
          </div>
        </div>
        {control ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {control}
          </div>
        ) : null}
      </div>
    </div>
  )
}

/**
 * A pane or section still loading inside a page that has rendered: a
 * spinner and what is coming. First page loads use `PageSkeleton` /
 * the table's `loading` instead.
 */
export function LoadingState({
  label = "Loading...",
  className,
}: {
  label?: string
  className?: string
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-center gap-2 py-6 text-sm text-muted-foreground",
        className
      )}
    >
      <Spinner aria-hidden />
      {label}
    </div>
  )
}

/**
 * Filters exclude everything: one line. As a table's `empty` it sits in the
 * table's own panel; anywhere else (cards, a tree) it draws the same panel,
 * so every list says it the same way: 8px under the filter bar. The way
 * out is the filter bar itself (each set filter's own × and Reset stay on
 * screen above an empty table), so the row carries no second Clear button. `what` is the
 * plural as the panel spells it ("jobs", or "Projects" for a named entity).
 */
export function NoMatches({ what = "rows" }: { what?: string }) {
  return (
    <div
      data-slot="no-matches"
      className="flex h-28 items-center justify-center p-4 text-center text-sm text-muted-foreground surface in-[td,.surface,[data-slot=card]]:contents"
    >
      <span>No {what} match these filters.</span>
    </div>
  )
}

/**
 * Raw output from the backend (an exception, a response body). Monospace,
 * wrapped, height-capped, copyable.
 */
export function ErrorBlock({
  children,
  label = "error output",
  className,
}: {
  children: string
  label?: string
  className?: string
}) {
  return (
    <div className={cn("relative", className)}>
      <pre
        tabIndex={0}
        role="region"
        aria-label={label}
        translate="no"
        className="max-h-56 overflow-auto rounded-lg border bg-muted/50 p-3 pr-10 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {children}
      </pre>
      <div className="absolute top-1.5 right-1.5">
        <CopyButton value={children} label={label} size="icon-xs" />
      </div>
    </div>
  )
}

/** A figure still loading, for a KpiCard's or KpiStripItem's `value`: as tall
 *  as the text it stands in for. */
export function SkeletonFigure() {
  return <Skeleton className="h-[1em] w-20 max-w-full" />
}

/**
 * A card still loading: a title line and its body. Give it the real card's
 * height (`className="h-80"`); `children` replace the two bars.
 */
export function SkeletonCard({
  children,
  className,
}: {
  children?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-4 p-4 surface", className)}>
      {children ?? (
        <>
          <Skeleton className="h-5 w-2/5 shrink-0" />
          <Skeleton className="min-h-0 w-full flex-1" />
        </>
      )}
    </div>
  )
}

/** The filter row above a list. */
export function SkeletonFilters() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Skeleton className="h-8 w-[312px] max-w-full max-sm:flex-1 pointer-coarse:h-10" />
      <Skeleton className="h-8 w-20 sm:hidden pointer-coarse:h-10" />
      <Skeleton className="h-8 w-28 max-sm:hidden pointer-coarse:h-10" />
      <Skeleton className="h-8 w-28 max-sm:hidden pointer-coarse:h-10" />
    </div>
  )
}

/** A table still loading: its filter row, header, rows and pager. */
export function SkeletonTable({
  filters = true,
  rows = 6,
  rowHeight = "h-6",
}: {
  filters?: boolean
  rows?: number
  /** The content height inside each 44px row; two-line rows `h-9`. */
  rowHeight?: string
}) {
  return (
    <div className="grid gap-2">
      {filters ? <SkeletonFilters /> : null}
      <div className="overflow-clip surface">
        <div className="h-9 border-b bg-table-tint" />
        {Array.from({ length: rows }, (_, index) => (
          <div
            key={index}
            // 44px with its hairline, as a table's row.
            className="flex min-h-11 items-center border-b px-4 pt-2.5 pb-[9px] last:border-b-0"
          >
            <Skeleton className={cn("w-full", rowHeight)} />
          </div>
        ))}
      </div>
      <div className="min-w-0 @container/foot">
        <div
          data-slot="table-foot"
          className="flex min-h-8 min-w-0 flex-wrap items-center justify-between gap-2 @[520px]/foot:grid @[520px]/foot:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] @[520px]/foot:items-center"
        >
          <div className="flex min-w-0 items-center @[520px]/foot:col-start-1 @[520px]/foot:justify-self-start">
            <Skeleton className="h-4 w-24" />
          </div>
          <div className="flex shrink-0 items-center gap-1 @[520px]/foot:col-start-2 @[520px]/foot:justify-self-center">
            <Skeleton className="size-8 rounded-lg pointer-coarse:size-10" />
            <Skeleton className="h-8 w-24 rounded-lg pointer-coarse:h-10" />
            <Skeleton className="size-8 rounded-lg pointer-coarse:size-10" />
          </div>
          <div className="flex shrink-0 items-center @[520px]/foot:col-start-3 @[520px]/foot:justify-self-end">
            <Skeleton className="h-8 w-28 rounded-lg pointer-coarse:h-10" />
          </div>
        </div>
      </div>
    </div>
  )
}

/** A strip of four figures: one row, two by two on a phone. */
const STRIP = "h-34.25 rounded-xl sm:h-17"

/**
 * First-load skeletons, shaped like the screen they stand in for. Pass the
 * parts the screen really has, so nothing jumps when the data arrives:
 * every block has the final element's height (title 32px, controls 32px,
 * table header 36px, rows 44px, a facts strip 68px) and blocks are 24px
 * apart (16px on phones), as on a page. A dashboard passes its own blocks as `children`, in the
 * page's own grids and widgets (a KpiCard with a SkeletonFigure, a ChartCard
 * with a Skeleton), or as a SkeletonCard or SkeletonTable.
 */
export function PageSkeleton({
  header = true,
  back,
  actions = false,
  views = false,
  filters,
  stats = false,
  rows = 6,
  rowHeight = "h-6",
  variant = "list",
  delay = 150,
  children,
}: {
  /** A title block. Off when the page already rendered its PageHeader. */
  header?: boolean
  /** The "← Back to ..." link above the title (default: on for `detail`). */
  back?: boolean
  /** A button at the title row's right. */
  actions?: boolean
  /** Tabs beside the title (`PageHeader views`). */
  views?: boolean
  /** A filter row (default: on for a `list` without `children`). */
  filters?: boolean
  /** A strip of four figures. */
  stats?: boolean
  rows?: number
  /** The content height inside each 44px row; two-line rows `h-9`. */
  rowHeight?: string
  /** list: a table. detail: a facts strip plus a card. form: two-column FormGrid of form cards. */
  variant?: "list" | "detail" | "form"
  /**
   * CSS reveal delay in ms before fading in (default 150ms so warm/fast
   * navigations under 150ms never flash a skeleton frame). Pass `0` for
   * static showcase demos.
   */
  delay?: number
  /** The page's own blocks, instead of the variant's. */
  children?: React.ReactNode
}) {
  const showBack = back ?? variant === "detail"
  const showFilters = filters ?? (variant === "list" && !children)
  return (
    <div
      data-slot="page-skeleton"
      data-variant={variant}
      className={cn("grid gap-6 *:min-w-0", delay > 0 && "animate-skeleton-in")}
      style={
        delay > 0 && delay !== 150
          ? ({ "--skeleton-delay": `${delay}ms` } as React.CSSProperties)
          : undefined
      }
      role="status"
      aria-busy="true"
      aria-label="Loading..."
    >
      {header ? (
        <div className="grid gap-3">
          {showBack ? <Skeleton className="h-5 w-24" /> : null}
          {/* Widths as w-full + max-w, so the bars give way on a phone:
              a fixed width counts in the min-content, and a skeleton in an
              auto-sized column (a grid, a figure) would widen the page. */}
          <div className="flex items-start justify-between gap-3 sm:gap-6">
            {views ? (
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2">
                <Skeleton className="h-8 w-28" />
                <div className="max-sm:basis-full sm:pointer-coarse:-my-1">
                  <Skeleton className="h-8 w-48 pointer-coarse:h-10" />
                </div>
              </div>
            ) : (
              <Skeleton className="h-8 w-full max-w-56 min-w-0" />
            )}
            {actions ? <Skeleton className="h-8 w-28 shrink-0" /> : null}
          </div>
        </div>
      ) : null}
      {stats ? <Skeleton className={STRIP} /> : null}
      {children ? (
        showFilters ? (
          // A filter row stands 8px over what it filters.
          <div className="grid gap-2 *:min-w-0">
            <SkeletonFilters />
            <div className="grid gap-6 *:min-w-0">{children}</div>
          </div>
        ) : (
          children
        )
      ) : variant === "list" ? (
        <SkeletonTable
          filters={showFilters}
          rows={rows}
          rowHeight={rowHeight}
        />
      ) : variant === "detail" ? (
        <CardStack>
          {!stats ? <Skeleton className={STRIP} /> : null}
          <Skeleton className="h-64 rounded-xl" />
        </CardStack>
      ) : (
        <FormGrid
          left={
            <div className="grid gap-3 p-4 surface">
              {Array.from({ length: Math.ceil(rows / 2) }, (_, index) => (
                <div key={index} className="grid gap-1.5">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-8 w-full" />
                </div>
              ))}
            </div>
          }
          right={
            <div className="grid gap-3 p-4 surface">
              {Array.from(
                { length: Math.max(1, Math.floor(rows / 2)) },
                (_, index) => (
                  <div key={index} className="grid gap-1.5">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-8 w-full" />
                  </div>
                )
              )}
            </div>
          }
        />
      )}
      {variant === "form" ? (
        <div
          data-slot="form-bar-skeleton"
          className="flex h-14 items-center justify-between gap-3 border-t border-border/60"
        >
          <Skeleton className="h-4 w-28" />
          <div className="ml-auto flex items-center gap-2">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-8 w-24" />
          </div>
        </div>
      ) : null}
    </div>
  )
}
