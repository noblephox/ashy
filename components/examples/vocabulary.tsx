import { CircleSlashIcon } from "lucide-react"

import {
  defineStatuses,
  StatusBadge,
  UNKNOWN_STATUS,
} from "@/components/kit/status-badge"

// Two vocabularies from two panels (sync pipelines, alert checks), on the same five tones.
const PIPELINE = defineStatuses({
  active: { tone: "ok", label: "active" },
  syncing: { tone: "info", label: "syncing", busy: true },
  stale: { tone: "warn", label: "stale" },
  failing: { tone: "danger", label: "failing" },
  paused: { tone: "neutral", label: "paused" },
})

const CHECK = defineStatuses({
  passing: { tone: "ok", label: "passing" },
  firing: { tone: "danger", label: "firing" },
  unknown: { tone: "neutral", label: "not yet observed" },
  skipped: { tone: "neutral", label: "skipped", icon: CircleSlashIcon },
})

/** Whatever the backend sends, the badge never breaks. */
function pipelineLook(state: string) {
  return state in PIPELINE
    ? PIPELINE[state as keyof typeof PIPELINE]
    : UNKNOWN_STATUS
}

export function VocabularyExample() {
  return (
    <div className="grid items-start gap-4 sm:grid-cols-2">
      <div className="grid content-start gap-2">
        <span className="text-xs text-muted-foreground">Sync pipelines</span>
        <div className="flex flex-wrap gap-2">
          {[
            "active",
            "syncing",
            "stale",
            "failing",
            "paused",
            "unexpected",
          ].map((state) => (
            <StatusBadge key={state} look={pipelineLook(state)} />
          ))}
        </div>
      </div>
      <div className="grid content-start gap-2">
        <span className="text-xs text-muted-foreground">Alert checks</span>
        <div className="flex flex-wrap gap-2">
          {Object.values(CHECK).map((look) => (
            <StatusBadge key={look.label} look={look} />
          ))}
        </div>
      </div>
    </div>
  )
}
