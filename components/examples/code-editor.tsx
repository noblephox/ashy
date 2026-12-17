"use client"

import { useState } from "react"

import { CodeEditor } from "@/components/kit/code-editor"
import { CardGrid } from "@/components/kit/layout"

const SAMPLE = `def transform(record):
    # Drop empty prices, round the rest to cents.
    if record.get("price") is None:
        return None
    return {**record, "price": round(record["price"], 2)}
`

const CONFIG = `{
  "retries": 3,
  "timeout_s": 30,
  "regions": ["north", "south"]
}`

export function CodeEditorExample() {
  const [code, setCode] = useState(SAMPLE)
  return (
    <CardGrid cols={2}>
      <CodeEditor
        label="Transform (Python)"
        language="python"
        value={code}
        onChange={setCode}
        minHeight="8rem"
      />
      <CodeEditor
        label="Settings (JSON, read-only)"
        language="json"
        value={CONFIG}
        readOnly
        minHeight="8rem"
      />
    </CardGrid>
  )
}
