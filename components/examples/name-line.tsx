import { NameLine } from "@/components/kit/name-line"
import { Tag } from "@/components/kit/tag"

/** Narrow the frame: the id gives way first, the name last, the tag never. */
export function NameLineExample() {
  return (
    <div className="grid max-w-64 resize-x gap-2 overflow-hidden rounded-lg border border-border p-3">
      <NameLine mono secondary="run-0239">
        checkout_core
      </NameLine>
      <NameLine trailing={<Tag>Default</Tag>}>Payments escalation</NameLine>
    </div>
  )
}
