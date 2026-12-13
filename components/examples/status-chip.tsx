"use client"

import { useEffect, useRef, useState } from "react"
import { RefreshCwIcon } from "lucide-react"

import { ActionButton } from "@/components/kit/action-button"
import { StatusChip } from "@/components/kit/status-chip"

export function StatusChipExample() {
  const [syncing, setSyncing] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    []
  )
  return (
    <StatusChip
      tone={syncing ? "info" : "ok"}
      busy={syncing}
      label={syncing ? "Syncing" : "Synced"}
      detail={syncing ? "· step 2/5" : "09:40 UTC"}
      title="Catalogue sync"
      description="The catalogue is re-read from the source every hour."
      actions={
        <ActionButton
          variant="outline"
          size="sm"
          icon={<RefreshCwIcon />}
          busy={syncing}
          onClick={() => {
            if (syncing) return
            setSyncing(true)
            if (timer.current) clearTimeout(timer.current)
            timer.current = setTimeout(() => setSyncing(false), 2000)
          }}
        >
          Sync now
        </ActionButton>
      }
    >
      <p className="text-xs text-muted-foreground tabular-nums">
        Last complete sync 2026-11-21 09:40Z, 1,204 records, 3 changed.
      </p>
    </StatusChip>
  )
}
