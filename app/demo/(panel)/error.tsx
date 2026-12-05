"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"

import { ErrorState } from "@/components/kit/states"
import { describeError } from "@/lib/api"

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
      retrying={retrying}
      onRetry={() => {
        startTransition(() => {
          router.refresh()
          reset()
        })
      }}
    />
  )
}
