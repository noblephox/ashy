"use client"

import type * as React from "react"

import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"

export const PREVIEW_ONLY_MESSAGE = "Preview only"

/** Shared handler for non-wired preview buttons in docs examples. */
export function previewOnly(): void {
  toast.add({ title: PREVIEW_ONLY_MESSAGE, type: "info" })
}

/** Client Button wrapper for Server Component docs pages that shows the shared "Preview only" toast. */
export function PreviewButton({
  onClick,
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <Button
      {...props}
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) previewOnly()
      }}
    />
  )
}
