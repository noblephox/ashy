"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { RefreshCwIcon } from "lucide-react"

import { ActionButton } from "@/components/kit/action-button"
import { LinkButton } from "@/components/kit/link-button"
import { ErrorState } from "@/components/kit/states"
import { useMinimumBusy } from "@/hooks/use-pending-phase"
import { describeError } from "@/lib/api"
import { MIN_ACTION_MS } from "@/lib/min-duration"

export default function DemoError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const router = useRouter()
  const [retrying, startTransition] = useTransition()
  const showRetrying = useMinimumBusy(retrying, MIN_ACTION_MS)
  return (
    <ErrorState
      title="Could not load workspace view"
      message={describeError(error)}
      reference={error.digest}
      action={
        <>
          <ActionButton
            variant="outline"
            size="sm"
            icon={<RefreshCwIcon />}
            busy={showRetrying}
            busyLabel="Retrying..."
            minBusyMs={MIN_ACTION_MS}
            onAction={() => {
              startTransition(() => {
                router.refresh()
                reset()
              })
            }}
          >
            Retry
          </ActionButton>
          <LinkButton href="/demo" variant="outline" size="sm">
            Back to overview
          </LinkButton>
        </>
      }
    />
  )
}
