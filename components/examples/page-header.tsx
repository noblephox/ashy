"use client"

import { useState } from "react"
import { PauseIcon, PencilIcon, PlayIcon, Trash2Icon } from "lucide-react"

import { PageHeader } from "@/components/kit/page-header"
import { StatusBadge, defineStatuses } from "@/components/kit/status-badge"
import { Tag } from "@/components/kit/tag"

const STATUS = defineStatuses({
  active: { tone: "ok", label: "Active" },
  paused: { tone: "neutral", label: "Paused" },
})

/**
 * The top of a detail page. `actions` is a list: the header draws the buttons,
 * the main one last, and folds them behind the dots where a phone has no room.
 */
export function PageHeaderExample() {
  const [paused, setPaused] = useState(false)
  return (
    <PageHeader
      mono
      copy="name"
      back={{ href: "/demo/items", label: "All items" }}
      title="catalog-sync"
      meta={
        <>
          <StatusBadge look={STATUS[paused ? "paused" : "active"]} />
          <Tag>sync</Tag>
        </>
      }
      actions={[
        {
          label: paused ? "Resume" : "Pause",
          icon: paused ? PlayIcon : PauseIcon,
          onSelect: () => setPaused(!paused),
        },
        {
          label: "Delete",
          icon: Trash2Icon,
          destructive: true,
          // Opens a ConfirmDialog in a real screen.
          onSelect: () => {},
        },
        { label: "Edit", icon: PencilIcon, href: "/demo/items", main: true },
      ]}
    />
  )
}
