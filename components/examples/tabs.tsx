"use client"

import { useState } from "react"

import { Segmented } from "@/components/kit/segmented"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export function TabsExample() {
  const [mode, setMode] = useState<"strict" | "warn" | "off">("warn")
  return (
    <div className="grid gap-6">
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="text-sm text-muted-foreground">
          Tabs split one resource into views. They don’t navigate between
          resources.
        </TabsContent>
        <TabsContent value="activity" className="text-sm text-muted-foreground">
          Recent activity for this item.
        </TabsContent>
        <TabsContent value="settings" className="text-sm text-muted-foreground">
          Settings for this item.
        </TabsContent>
      </Tabs>
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          label="Check mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: "strict", label: "Strict" },
            { value: "warn", label: "Warn only" },
            { value: "off", label: "Off" },
          ]}
        />
        <span className="text-sm text-muted-foreground">
          Mode: <span className="font-medium text-foreground">{mode}</span>
        </span>
      </div>
    </div>
  )
}
