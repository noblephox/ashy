"use client"

import { Freshness } from "@/components/kit/freshness"
import { Stat } from "@/components/kit/stat"
import { usePoll } from "@/hooks/use-poll"
import { num } from "@/lib/format"

// Stands in for `api.summary()`; a real panel passes its typed API call.
async function fakeSummary() {
  await new Promise((resolve) => setTimeout(resolve, 400))
  return { active: 40 + Math.round(Math.random() * 12) }
}

export function FreshnessExample() {
  const poll = usePoll(fakeSummary, { every: 15_000 })
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <Stat
        label="Active items"
        value={poll.initial ? "—" : num(poll.data?.active)}
        hint="polled every 15s, paused in a hidden tab"
      />
      <Freshness
        updatedAt={poll.updatedAt}
        loading={poll.loading}
        polling={poll.polling}
        onRefresh={poll.reload}
      />
    </div>
  )
}
