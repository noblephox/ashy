"use client"

import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
} from "@/components/ui/code-block"

const SAMPLE = `{
  "workspace": "Northwind Ops",
  "refreshIntervalSec": 30,
  "retentionDays": 90
}`

export function CodeBlockExample() {
  return (
    <CodeBlock className="max-w-lg">
      <CodeBlockHeader>
        <CodeBlockTitle>settings.json</CodeBlockTitle>
        <CodeBlockActions>
          <CodeBlockCopyButton value={SAMPLE} label="settings.json" />
        </CodeBlockActions>
      </CodeBlockHeader>
      <CodeBlockContent lineNumbers>
        <CodeBlockLine>{"{"}</CodeBlockLine>
        <CodeBlockLine>{'  "workspace": "Northwind Ops",'}</CodeBlockLine>
        <CodeBlockLine variant="removed">
          {'  "refreshIntervalSec": 60,'}
        </CodeBlockLine>
        <CodeBlockLine variant="added">
          {'  "refreshIntervalSec": 30,'}
        </CodeBlockLine>
        <CodeBlockLine>{'  "retentionDays": 90'}</CodeBlockLine>
        <CodeBlockLine>{"}"}</CodeBlockLine>
      </CodeBlockContent>
    </CodeBlock>
  )
}
