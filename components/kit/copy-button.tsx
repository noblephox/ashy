"use client"

import { useEffect, useRef, useState } from "react"
import { CheckIcon, CopyIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

/**
 * A copy button right behind the text it copies: a 20px square that begins
 * where the text ends, so its glyph is 5px from the last letter and it is plain
 * whose it is. What can be pressed stays 24px (40px on touch).
 */
export const COPY_BEHIND =
  "size-5 pointer-fine:after:absolute pointer-fine:after:-inset-0.5"

/**
 * A text with the button that copies it: an id in a line, a hash in a
 * `Definition`. Badges come after it, never between the two. A page's title
 * has its own (`PageHeader` `copy`).
 *
 *   <CopyText value={run.traceId} label="trace ID"><CutText>{run.traceId}</CutText></CopyText>
 */
export function CopyText({
  value,
  label,
  children,
}: {
  value: string
  /** What is copied, for the accessible name: "Copy {label}". */
  label: string
  /** How the text looks, when it is not just `value`. */
  children?: React.ReactNode
}) {
  return (
    <span
      data-slot="copy-text"
      className="inline-flex max-w-full min-w-0 items-center align-top"
    >
      {children ?? (
        <span className="min-w-0 [overflow-wrap:anywhere]">{value}</span>
      )}
      <CopyButton value={value} label={label} className={COPY_BEHIND} />
    </span>
  )
}

/** Copies `value`; the icon turns into a check for 1.6s. */
export function CopyButton({
  value,
  label,
  text,
  size,
  variant = "ghost",
  onCopy,
  className,
  "aria-label": ariaLabel,
}: {
  value: string
  /** What is copied, for the accessible name: "Copy {label}". */
  label: string
  /** Visible caption, when two copy buttons sit side by side. */
  text?: string
  size?: React.ComponentProps<typeof Button>["size"]
  variant?: React.ComponentProps<typeof Button>["variant"]
  /** Optional custom copy handler (e.g. secret clipboard auto-clear). Return `false` to skip copied tick. */
  onCopy?: (value: string) => Promise<boolean | void> | boolean | void
  className?: string
  "aria-label"?: string
}) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    []
  )

  async function copy() {
    if (onCopy) {
      const ok = await onCopy(value)
      if (ok === false) return
    } else {
      try {
        await navigator.clipboard.writeText(value)
      } catch {
        // No permission or an insecure context: say so rather than doing nothing.
        toast.add({ title: `Could not copy ${label}`, type: "error" })
        return
      }
    }
    setCopied(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 1600)
  }

  const isColoredVariant =
    variant === "default" ||
    variant === "destructive" ||
    variant === "outline-danger" ||
    variant === "ghost-danger"
  const iconAttr = text ? "inline-start" : undefined
  const button = (
    <Button
      variant={variant}
      size={size ?? (text ? "default" : "icon-xs")}
      className={className}
      onClick={copy}
      aria-label={ariaLabel ?? (text ? undefined : `Copy ${label}`)}
    >
      <span
        data-icon={iconAttr}
        aria-hidden
        className="inline-grid place-items-center"
      >
        <CopyIcon
          className={cn(
            "col-start-1 row-start-1 transition-[scale,opacity] duration-150 ease-out",
            copied ? "scale-50 opacity-0" : "scale-100 opacity-100"
          )}
        />
        <CheckIcon
          data-copy-tick=""
          className={cn(
            "col-start-1 row-start-1 transition-[scale,opacity] duration-150 ease-out",
            isColoredVariant ? "text-current" : "text-ok-icon",
            copied ? "scale-100 opacity-100" : "scale-50 opacity-0"
          )}
        />
      </span>
      {text ? (
        <span className="inline-grid text-left">
          <span
            aria-hidden={copied || undefined}
            className={cn(
              "col-start-1 row-start-1 transition-[opacity,visibility] duration-150 ease-out",
              copied && "invisible opacity-0"
            )}
          >
            {text}
          </span>
          <span
            aria-hidden={!copied || undefined}
            className={cn(
              "col-start-1 row-start-1 transition-[opacity,visibility] duration-150 ease-out",
              !copied && "invisible opacity-0"
            )}
          >
            Copied
          </span>
        </span>
      ) : null}
    </Button>
  )

  return (
    <>
      {text ? (
        button
      ) : (
        <Tooltip>
          <TooltipTrigger closeOnClick={false} render={button} />
          <TooltipContent>{copied ? "Copied" : `Copy ${label}`}</TooltipContent>
        </Tooltip>
      )}
      {/* Outside the button: a labelled button’s contents are not read. */}
      <span className="sr-only" aria-live="polite">
        {copied ? `Copied ${label}` : ""}
      </span>
    </>
  )
}
