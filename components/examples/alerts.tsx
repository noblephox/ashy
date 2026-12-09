import { InfoIcon, OctagonXIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Kbd, KbdGroup } from "@/components/ui/kbd"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"

export function AlertsExample() {
  return (
    <div className="grid gap-4">
      <Alert>
        <InfoIcon aria-hidden />
        <AlertTitle>Catalog reindex in progress</AlertTitle>
        <AlertDescription>
          Search counts update when it finishes, in about two minutes.
        </AlertDescription>
      </Alert>
      <Alert variant="destructive">
        <OctagonXIcon aria-hidden />
        <AlertTitle>Billing sync worker is unreachable</AlertTitle>
        <AlertDescription>
          Showing data from 14 minutes ago. Active jobs keep running; only their
          figures are stale.
        </AlertDescription>
      </Alert>
      <div className="flex flex-wrap items-center gap-6 text-sm">
        <span className="flex items-center gap-2">
          <Spinner /> Loading...
        </span>
        <Progress value={62} className="w-40" aria-label="Reindex progress" />
        <span className="flex items-center gap-2 text-muted-foreground">
          <KbdGroup>
            <Kbd>D</Kbd>
          </KbdGroup>
          toggles dark mode
        </span>
      </div>
      <div className="grid gap-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
    </div>
  )
}
