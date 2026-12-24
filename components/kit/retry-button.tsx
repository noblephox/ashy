"use client"

import { RefreshCwIcon } from "lucide-react"

import { ActionButton } from "@/components/kit/action-button"
import { usePendingPhase } from "@/hooks/use-pending-phase"

/**
 * The Retry of an `ErrorState`. A press spins at once; a request that something
 * else started (`retrying`: a filter changed under the error) only past 150ms.
 */
export function RetryButton({
  retrying,
  onRetry,
}: {
  /** The request is running, as the hook says it: the wait is this button's. */
  retrying: boolean
  onRetry: () => Promise<unknown> | void
}) {
  const slow = usePendingPhase(retrying, { delayMs: 150, minVisibleMs: 0 }).show
  return (
    <ActionButton
      variant="outline"
      icon={<RefreshCwIcon />}
      busy={slow}
      onAction={onRetry}
    >
      Retry
    </ActionButton>
  )
}
