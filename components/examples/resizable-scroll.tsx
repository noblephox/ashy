"use client"

import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import { ScrollArea } from "@/components/ui/scroll-area"

const LOG_LINES = Array.from({ length: 18 }, (_, i) => ({
  id: i + 1,
  time: `09:${String(12 + i).padStart(2, "0")}:04`,
  text:
    i % 5 === 0
      ? "WARN  retry queued (attempt 2/3)"
      : "INFO  processed 128 records in 42ms",
}))

export function ResizableScrollExample() {
  return (
    <div className="surface h-56 overflow-clip">
      <ResizablePanelGroup orientation="horizontal">
        <ResizablePanel defaultSize="38%" minSize="25%">
          <div className="flex h-full flex-col justify-between p-4">
            <div className="space-y-1">
              <p className="text-sm font-medium">Inspector</p>
              <p className="text-xs text-muted-foreground">
                Drag the divider to resize the split panes.
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              <span translate="no" className="font-mono">
                batch-4092
              </span>{" "}
              · 18 lines
            </p>
          </div>
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize="62%" minSize="35%">
          <ScrollArea className="h-full">
            <div
              translate="no"
              className="space-y-1.5 p-4 font-mono text-xs leading-5"
            >
              {LOG_LINES.map((line) => (
                <div key={line.id} className="flex gap-3">
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    {line.time}
                  </span>
                  <span>{line.text}</span>
                </div>
              ))}
            </div>
          </ScrollArea>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}
