import { NameStack } from "@/components/kit/name-stack"
import { Tag } from "@/components/kit/tag"

export function NameStackExample() {
  return (
    <div className="grid max-w-64 resize-x gap-3 overflow-hidden rounded-lg border border-border p-3">
      <NameStack mono note="Keeps the ledger in step with the bank">
        ledger-sync
      </NameStack>
      <NameStack note="Finance, Lisbon" trailing={<Tag>Owner</Tag>}>
        Grace Okafor
      </NameStack>
    </div>
  )
}
