"use client"

import { useEffect, useId, useRef, useState } from "react"
import { SearchIcon, XIcon } from "lucide-react"

import { Input } from "@/components/ui/input"
import { isTypingTarget } from "@/lib/shortcuts"
import { cn } from "@/lib/utils"

/**
 * The list search box: a glob or substring (`acme_*`), debounced, `/` focuses it from anywhere on the page, Esc clears.
 * Keeps its own text while typing; `value` from the URL resyncs it.
 *
 *   <SearchInput id="name" value={params.name} onChange={(name) => setParams({ name })}
 *     placeholder="Name or glob" aria-describedby="name-hint" />
 */
export function SearchInput({
  id,
  value,
  onChange,
  placeholder = "Search",
  debounceMs = 250,
  slashShortcut = true,
  className,
  ...rest
}: {
  /** Optional DOM id (defaults via `useId()` for standalone toolbars). */
  id?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  debounceMs?: number
  /** `/` focuses this input (one per page). */
  slashShortcut?: boolean
  className?: string
  "aria-label"?: string
  "aria-describedby"?: string
}) {
  const autoId = useId()
  const inputId = id ?? autoId
  const [text, setText] = useState(value)
  const [seen, setSeen] = useState(value)
  const ref = useRef<HTMLInputElement>(null)
  const latest = useRef(onChange)
  const lastEmitted = useRef(value)
  useEffect(() => {
    latest.current = onChange
  })

  // The URL changed under us (Clear filters, Back): take its value.
  if (seen !== value) {
    setSeen(value)
    setText(value)
  }

  useEffect(() => {
    lastEmitted.current = value
  }, [value])

  const emit = (next: string) => {
    if (next === lastEmitted.current) return
    lastEmitted.current = next
    latest.current(next)
  }

  useEffect(() => {
    if (text === lastEmitted.current) return
    const timer = setTimeout(() => emit(text), debounceMs)
    const cancelOnNav = (event: MouseEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null
      if (target?.closest("a[href]")) {
        clearTimeout(timer)
        setText(lastEmitted.current)
      }
    }
    document.addEventListener("click", cancelOnNav, true)
    return () => {
      clearTimeout(timer)
      document.removeEventListener("click", cancelOnNav, true)
    }
  }, [text, value, debounceMs])

  useEffect(() => {
    if (!slashShortcut) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey)
        return
      // Not while typing, nor in a menu or dialog (the command palette).
      if (event.defaultPrevented || isTypingTarget(document.activeElement))
        return
      event.preventDefault()
      ref.current?.focus()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [slashShortcut])

  return (
    <div
      data-slot="search-input"
      className={cn("relative w-full sm:w-64", className)}
    >
      <SearchIcon
        className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <Input
        ref={ref}
        id={inputId}
        // eslint-disable-next-line no-restricted-syntax -- SearchInput primitive
        type="search"
        value={text}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && text) {
            event.preventDefault()
            setText("")
            emit("")
          } else if (event.key === "Enter") {
            emit(text)
          }
        }}
        aria-label={rest["aria-label"] ?? (!id ? placeholder : undefined)}
        aria-describedby={rest["aria-describedby"]}
        aria-keyshortcuts={slashShortcut ? "/" : undefined}
        // The clear button's room is only reserved while there is text, so
        // the placeholder gets the full width; a hint that still does not
        // fit ends in an ellipsis instead of a clipped glyph.
        data-active={text ? "true" : undefined}
        className={cn(
          "h-8 pl-8 text-ellipsis pointer-coarse:h-10 [&::-webkit-search-cancel-button]:hidden",
          text
            ? "border-foreground/30 bg-muted/60 pr-8 dark:border-foreground/30 dark:bg-input/55"
            : "pr-2.5"
        )}
      />
      {text ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setText("")
            emit("")
            ref.current?.focus()
          }}
          className="absolute top-1/2 right-[3px] flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-foreground/10 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:right-[5px] pointer-coarse:size-7"
        >
          <XIcon className="size-3.5" aria-hidden />
        </button>
      ) : null}
    </div>
  )
}
