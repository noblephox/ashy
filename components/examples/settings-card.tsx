"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { toast } from "@/components/ui/toast"
import { cn } from "@/lib/utils"

const SAVED = { keepDays: "30", workers: "16", alerts: true }

/** One settings card: its own Save, enabled only when dirty, inline validation. */
export function SettingsCardExample() {
  const [saved, setSaved] = useState(SAVED)
  const [draft, setDraft] = useState(SAVED)
  const [busy, setBusy] = useState(false)

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)
  const keepDays = Number(draft.keepDays)
  const keepError = !Number.isInteger(keepDays) || keepDays < 1 || keepDays > 365 ? "Between 1 and 365 days." : null
  const workers = Number(draft.workers)
  const workersError = !Number.isInteger(workers) || workers < 1 || workers > 64 ? "Between 1 and 64." : null
  const invalid = Boolean(keepError || workersError)

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (invalid) return
    setBusy(true)
    await new Promise((resolve) => setTimeout(resolve, 700))
    setSaved(draft)
    setBusy(false)
    toast.add({ title: "Retention saved", type: "success" })
  }

  return (
    <Card className="max-w-3xl">
      <form onSubmit={save} noValidate className="contents">
        <CardHeader>
          <CardTitle>Retention</CardTitle>
          <CardDescription>How long sync history is kept, and when the workspace alerts.</CardDescription>
        </CardHeader>
        <CardContent className="@container divide-y border-t px-0">
          <SettingRow id="keep-days" label="Keep history for" help="Older records are pruned nightly." note="1–365 days · default 30" error={keepError}>
            <InputGroup className="w-36">
              <InputGroupInput id="keep-days" inputMode="numeric" className="tabular-nums" value={draft.keepDays} aria-invalid={keepError ? true : undefined} aria-describedby="keep-days-help keep-days-note" onChange={(e) => setDraft({ ...draft, keepDays: e.target.value })} />
              <InputGroupAddon align="inline-end"><InputGroupText>days</InputGroupText></InputGroupAddon>
            </InputGroup>
          </SettingRow>
          <SettingRow id="workers" label="Worker concurrency" help="Maximum sync jobs running at once." note="1–64 · default 16" error={workersError}>
            <InputGroup className="w-36">
              <InputGroupInput id="workers" inputMode="numeric" className="tabular-nums" value={draft.workers} aria-invalid={workersError ? true : undefined} aria-describedby="workers-help workers-note" onChange={(e) => setDraft({ ...draft, workers: e.target.value })} />
              <InputGroupAddon align="inline-end"><InputGroupText>slots</InputGroupText></InputGroupAddon>
            </InputGroup>
          </SettingRow>
          <SettingRow id="alerts" label="Failure alerts" help="Send a webhook notification when a sync fails." note="Default on.">
            <Switch id="alerts" checked={draft.alerts} aria-labelledby="alerts-label" aria-describedby="alerts-help alerts-note" onCheckedChange={(checked) => setDraft({ ...draft, alerts: checked })} />
          </SettingRow>
        </CardContent>
        <CardFooter className="justify-end gap-2 py-3">
          <Button type="button" variant="outline" disabled={!dirty || busy} onClick={() => setDraft(saved)}>Discard</Button>
          <Button type="submit" variant={dirty ? "default" : "outline"} disabled={!dirty || busy || invalid}>
            {busy ? <Spinner data-icon="inline-start" /> : null}
            Save retention
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}

function SettingRow({
  id,
  label,
  help,
  note,
  error,
  children,
}: {
  id: string
  label: string
  help: string
  note: string
  error?: string | null
  children: React.ReactNode
}) {
  return (
    <div className="grid gap-2 px-4 py-3 @lg:grid-cols-[minmax(0,1fr)_20rem] @lg:items-start @lg:gap-6">
      <div className="grid gap-0.5">
        <label id={`${id}-label`} htmlFor={id} className="text-sm font-medium">{label}</label>
        <p id={`${id}-help`} className="text-xs text-muted-foreground">{help}</p>
      </div>
      <div className="grid justify-items-start gap-1">
        {children}
        <p id={`${id}-note`} aria-live="polite" className={cn("min-h-4 text-xs leading-4 tabular-nums", error ? "text-danger-label" : "text-muted-foreground")}>
          {error ?? note}
        </p>
      </div>
    </div>
  )
}
