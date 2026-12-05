"use client"

import { useState } from "react"
import { LayoutGridIcon, ListIcon, PinIcon, Table2Icon } from "lucide-react"

import { Toggle } from "@/components/ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

export function ToggleGroupExample() {
  const [view, setView] = useState<string[]>(["table"])
  const [pinned, setPinned] = useState(false)

  return (
    <div className="flex flex-wrap items-center gap-3">
      <ToggleGroup
        variant="outline"
        size="sm"
        value={view}
        onValueChange={(next) => {
          if (next.length > 0) setView(next)
        }}
        aria-label="Layout view"
      >
        <ToggleGroupItem value="table" aria-label="Table view">
          <Table2Icon aria-hidden />
          Table
        </ToggleGroupItem>
        <ToggleGroupItem value="list" aria-label="List view">
          <ListIcon aria-hidden />
          List
        </ToggleGroupItem>
        <ToggleGroupItem value="grid" aria-label="Grid view">
          <LayoutGridIcon aria-hidden />
          Grid
        </ToggleGroupItem>
      </ToggleGroup>

      <Toggle
        variant="outline"
        size="sm"
        pressed={pinned}
        onPressedChange={setPinned}
        aria-label="Pin toolbar"
      >
        <PinIcon aria-hidden />
        {pinned ? "Pinned" : "Pin"}
      </Toggle>
    </div>
  )
}
