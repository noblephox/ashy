"use client"

import { useState } from "react"

import { ConfirmDialog } from "@/components/kit/confirm-dialog"
import { Definition, DefinitionList } from "@/components/kit/definition"
import { FieldRow } from "@/components/kit/form-layout"
import { NumberField } from "@/components/kit/number-field"
import { SelectField } from "@/components/kit/select-field"
import {
  defineStatuses,
  StatusBadge,
  statusOf,
} from "@/components/kit/status-badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"

const STATES = defineStatuses({
  delivered: { label: "Delivered", tone: "ok" },
  enabled: { label: "Enabled", tone: "ok" },
})

type DialogSize = "sm" | "default" | "lg" | "xl"

const DIALOG_SIZES: { value: DialogSize; label: string }[] = [
  { value: "sm", label: "sm (384px)" },
  { value: "default", label: "default (512px)" },
  { value: "lg", label: "lg (672px)" },
  { value: "xl", label: "xl (896px)" },
]

export function DialogsExample() {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState(false)

  return (
    <div className="flex flex-wrap gap-2">
      {/* Triggers are outline; only the confirm button inside is destructive. */}
      <Button variant="outline" onClick={() => setOpen(true)}>
        Delete schedule
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Delete schedule daily-sync?"
        description="The schedule stops running immediately. Existing synced records stay untouched."
        action="Delete schedule"
        onConfirm={async () => {
          await new Promise((resolve) => setTimeout(resolve, 800))
          toast.add({ title: "Deleted daily-sync", type: "success" })
        }}
      />

      <Button variant="outline" onClick={() => setTyped(true)}>
        Delete item
      </Button>
      <ConfirmDialog
        open={typed}
        onOpenChange={setTyped}
        title="Delete invoice-dispatcher?"
        description="Its sync history and webhook logs are deleted. This can’t be undone."
        action="Delete item"
        typeToConfirm="invoice-dispatcher"
        onConfirm={() => {
          toast.add({ title: "Deleted invoice-dispatcher", type: "success" })
        }}
      />

      <Dialog>
        <DialogTrigger render={<Button variant="outline" />}>
          Open dialog
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Webhook signing secret rotation</DialogTitle>
            <DialogDescription>
              Old signatures remain valid for 24 hours while consumers update.
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <p className="text-sm text-muted-foreground">
              Rotate the signing key when a downstream consumer is rebuilt or
              decommissioned. Both secrets verify incoming requests during the
              overlap window.
            </p>
          </DialogBody>
          <DialogFooter showCloseButton />
        </DialogContent>
      </Dialog>

      {/* A record is previewed in a centred 3-zone dialog, never a side sheet:
          read-only definitions first, its form (if any) under them. */}
      <Dialog>
        <DialogTrigger render={<Button variant="outline" />}>
          Preview record
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Event{" "}
              <span translate="no" className="font-mono text-sm">
                40129
              </span>
            </DialogTitle>
            <DialogDescription>
              Delivered to the billing webhook after one retry.
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <DefinitionList columns={3}>
              <Definition label="Status">
                <StatusBadge look={statusOf(STATES, "delivered")} />
              </Definition>
              <Definition label="Attempts">2</Definition>
              <Definition label="Owner">billing</Definition>
            </DefinitionList>
          </DialogBody>
          <DialogFooter showCloseButton />
        </DialogContent>
      </Dialog>
    </div>
  )
}

/**
 * Tall 3-zone form dialog showcase: pinned DialogHeader, dedicated scrollable
 * DialogBody (`scroll-fade-y`), and pinned DialogFooter wrapped in
 * `<form className="contents">`, plus width-preset triggers
 * (`sm` / `default` / `lg` / `xl`).
 */
export function ScrollingFormDialogExample() {
  const [openSize, setOpenSize] = useState<DialogSize | null>(null)
  const [lastSize, setLastSize] = useState<DialogSize>("default")
  const [name, setName] = useState("webhook-5xx-burst")
  const [trigger, setTrigger] = useState("threshold")
  const [channel, setChannel] = useState("#ops-alerts")
  const [threshold, setThreshold] = useState<number | null>(500)
  const [cooldown, setCooldown] = useState<number | null>(15)
  const [notes, setNotes] = useState(
    "Page on-call immediately if 5xx error ratio exceeds 2% across two consecutive windows."
  )
  const [autoEscalate, setAutoEscalate] = useState(true)

  const activeSize = openSize ?? lastSize

  return (
    <div className="flex flex-wrap gap-2">
      {DIALOG_SIZES.map((preset) => (
        <Button
          key={preset.value}
          type="button"
          variant="outline"
          onClick={() => {
            setLastSize(preset.value)
            setOpenSize(preset.value)
          }}
        >
          Edit form ({preset.label})
        </Button>
      ))}

      <Dialog
        open={openSize !== null}
        onOpenChange={(next) => {
          if (!next) setOpenSize(null)
        }}
      >
        <DialogContent size={activeSize}>
          <form
            className="contents"
            onSubmit={(event) => {
              event.preventDefault()
              setOpenSize(null)
              toast.add({ title: `Saved ${name}`, type: "success" })
            }}
          >
            <DialogHeader>
              <DialogTitle>
                Edit{" "}
                <span translate="no" className="font-mono text-sm">
                  {name}
                </span>
              </DialogTitle>
              <DialogDescription>
                3-zone dialog ({activeSize}): header and footer stay pinned
                while the body scrolls on short viewports.
              </DialogDescription>
            </DialogHeader>
            <DialogBody>
              <DefinitionList columns={3}>
                <Definition label="Status">
                  <StatusBadge look={statusOf(STATES, "enabled")} />
                </Definition>
                <Definition label="Matches (24h)">42</Definition>
                <Definition label="Owner" span={activeSize === "sm"}>
                  Elena Rostova
                </Definition>
              </DefinitionList>
              <Separator />
              <FieldGroup className="gap-4">
                <Field>
                  <FieldLabel htmlFor="ex-dlg-name">Rule name</FieldLabel>
                  <Input
                    id="ex-dlg-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    translate="no"
                    className="font-mono"
                  />
                </Field>
                <FieldRow>
                  <Field>
                    <FieldLabel id="ex-dlg-trigger-label">Trigger</FieldLabel>
                    <SelectField
                      id="ex-dlg-trigger"
                      labelledBy="ex-dlg-trigger-label"
                      value={trigger}
                      onValueChange={(next) => {
                        if (next) setTrigger(next)
                      }}
                      options={[
                        { value: "threshold", label: "Threshold" },
                        { value: "anomaly", label: "Anomaly" },
                        { value: "heartbeat", label: "Heartbeat" },
                      ]}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="ex-dlg-channel">Channel</FieldLabel>
                    <Input
                      id="ex-dlg-channel"
                      value={channel}
                      onChange={(e) => setChannel(e.target.value)}
                      translate="no"
                      className="font-mono"
                    />
                  </Field>
                </FieldRow>
                <FieldRow>
                  <Field>
                    <FieldLabel htmlFor="ex-dlg-threshold">
                      Threshold
                    </FieldLabel>
                    <NumberField
                      id="ex-dlg-threshold"
                      value={threshold}
                      onValueChange={setThreshold}
                      min={50}
                      max={30_000}
                      step={50}
                      unit="ms"
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="ex-dlg-cooldown">Cooldown</FieldLabel>
                    <NumberField
                      id="ex-dlg-cooldown"
                      value={cooldown}
                      onValueChange={setCooldown}
                      min={1}
                      max={120}
                      step={1}
                      unit="min"
                    />
                  </Field>
                </FieldRow>
                <Field>
                  <FieldLabel htmlFor="ex-dlg-notes">Runbook note</FieldLabel>
                  <Textarea
                    id="ex-dlg-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </Field>
                <Field orientation="horizontal" className="items-start">
                  <FieldContent>
                    <FieldLabel
                      id="ex-dlg-escalate-label"
                      htmlFor="ex-dlg-escalate"
                    >
                      Auto-escalate
                    </FieldLabel>
                    <FieldDescription>
                      Notify the secondary on-call rotation if unacknowledged
                      after 10 minutes.
                    </FieldDescription>
                  </FieldContent>
                  <Switch
                    id="ex-dlg-escalate"
                    aria-labelledby="ex-dlg-escalate-label"
                    checked={autoEscalate}
                    onCheckedChange={setAutoEscalate}
                  />
                </Field>
              </FieldGroup>
            </DialogBody>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpenSize(null)}
              >
                Cancel
              </Button>
              <Button type="submit">Save rule</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
