"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { RefreshCwIcon } from "lucide-react"

import { LinkButton } from "@/components/kit/link-button"
import { ErrorState } from "@/components/kit/states"
import { Button } from "@/components/ui/button"
import { describeError } from "@/lib/api"
import { cn } from "@/lib/utils"

export default function DemoError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const router = useRouter()
  const [retrying, startTransition] = useTransition()
  return (
    <ErrorState
      title="Could not load workspace view"
      message={describeError(error)}
      reference={error.digest}
      action={
        <>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              startTransition(() => {
                router.refresh()
                reset()
              })
            }}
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
          <LinkButton href="/demo" variant="outline" size="sm">
            Back to overview
          </LinkButton>
        </>
      }
    />
  )
}
