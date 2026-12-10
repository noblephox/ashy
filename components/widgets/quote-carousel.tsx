"use client"

import { useState } from "react"
import { ArrowLeftIcon, ArrowRightIcon, StarIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * Reviews or comments, one at a time: the rating, who said it, what they
 * said, and arrows to step through. The text cross-fades (not under reduced
 * motion); the count is announced as it changes.
 */
export function QuoteCarousel({
  label,
  quotes,
  className,
}: {
  /** Names the region: "Customer reviews". */
  label: string
  quotes: readonly {
    key: string
    author: string
    text: string
    /** Out of five. */
    rating?: number
  }[]
  className?: string
}) {
  const [index, setIndex] = useState(0)
  const quote = quotes[index]
  if (!quote) return null
  const step = (by: number) =>
    setIndex((current) => (current + by + quotes.length) % quotes.length)
  return (
    <section
      aria-label={label}
      data-slot="quote-carousel"
      className={cn("rounded-lg bg-muted p-4", className)}
    >
      <div className="flex items-start justify-between gap-3">
        <div
          // Remounts on change, so the entrance animation replays.
          key={quote.key}
          className="flex min-w-0 animate-in flex-col gap-2 duration-300 fade-in-0 slide-in-from-right-2 motion-reduce:animate-none"
        >
          {quote.rating !== undefined ? (
            <div
              role="img"
              aria-label={`${quote.rating} out of 5`}
              className="flex gap-0.5"
            >
              {[1, 2, 3, 4, 5].map((star) => (
                <StarIcon
                  key={star}
                  aria-hidden
                  className={cn(
                    "size-3.5",
                    star <= quote.rating!
                      ? "fill-current"
                      : "text-muted-foreground/40"
                  )}
                />
              ))}
            </div>
          ) : null}
          <div className="text-sm font-medium">{quote.author}</div>
          <p className="line-clamp-3 min-h-[4.5em] text-sm text-muted-foreground">
            {quote.text}
          </p>
        </div>
        <div className="flex shrink-0 gap-1">
          <Button
            type="button"
            aria-label="Previous"
            size="icon-xs"
            variant="outline"
            onClick={() => step(-1)}
          >
            <ArrowLeftIcon aria-hidden />
          </Button>
          <Button
            type="button"
            aria-label="Next"
            size="icon-xs"
            variant="outline"
            onClick={() => step(1)}
          >
            <ArrowRightIcon aria-hidden />
          </Button>
        </div>
      </div>
      <p aria-live="polite" className="sr-only">
        {index + 1} of {quotes.length}
      </p>
    </section>
  )
}
