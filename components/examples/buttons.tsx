"use client"

import {
  ChevronRightIcon,
  PlayIcon,
  PlusIcon,
  RefreshCwIcon,
  SaveIcon,
  Trash2Icon,
} from "lucide-react"

import { previewOnly } from "@/components/docs/preview-only"
import { ActionButton } from "@/components/kit/action-button"
import { CopyButton } from "@/components/kit/copy-button"
import { LinkButton } from "@/components/kit/link-button"
import { Button } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"

export function ButtonsExample() {
  return (
    <div className="grid gap-4">
      {/* Variants: one default per view, for its main action. */}
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={previewOnly}>
          <PlusIcon data-icon="inline-start" aria-hidden />
          New item
        </Button>
        <Button variant="outline" onClick={previewOnly}>
          <RefreshCwIcon data-icon="inline-start" aria-hidden />
          Refresh
        </Button>
        {/* Ghost: icon buttons in rows and toolbars. */}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Delete item"
          onClick={previewOnly}
        >
          <Trash2Icon aria-hidden />
        </Button>
        {/* Destructive triggers: always open a ConfirmDialog before acting. */}
        <Button variant="destructive" onClick={previewOnly}>
          Delete item
        </Button>
        <Button variant="outline-danger" onClick={previewOnly}>
          Revoke key
        </Button>
        <Button variant="ghost-danger" onClick={previewOnly}>
          Remove
        </Button>
      </div>
      {/* Sizes: h-8 default, h-7 sm in rows and toolbars, h-6 xs in dense spots. */}
      <div className="flex flex-wrap items-center gap-2 pointer-coarse:gap-3">
        <Button variant="outline" onClick={previewOnly}>
          Default
        </Button>
        <Button variant="outline" size="sm" onClick={previewOnly}>
          Small
        </Button>
        <Button variant="outline" size="xs" onClick={previewOnly}>
          Extra small
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Run now"
          onClick={previewOnly}
        >
          <PlayIcon aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Refresh"
          onClick={previewOnly}
        >
          <RefreshCwIcon aria-hidden />
        </Button>
      </div>
      {/* States and companions. */}
      <div className="flex flex-wrap items-center gap-2">
        <ActionButton icon={<SaveIcon aria-hidden />} busy>
          Save
        </ActionButton>
        <ButtonGroup>
          <Button variant="outline" onClick={previewOnly}>
            Pause
          </Button>
          <Button variant="outline" onClick={previewOnly}>
            Resume
          </Button>
          <Button variant="outline" onClick={previewOnly}>
            Sync
          </Button>
        </ButtonGroup>
        <LinkButton href="/demo/items">
          All items
          <ChevronRightIcon data-icon="inline-end" aria-hidden />
        </LinkButton>
        <span className="inline-flex items-center gap-1 text-xs leading-5">
          <span translate="no" className="font-mono">
            item-0417
          </span>
          <CopyButton value="item-0417" label="item ID" size="icon-xs" />
        </span>
      </div>
    </div>
  )
}
