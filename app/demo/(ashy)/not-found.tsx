import { SearchXIcon } from "lucide-react"

import { NotFoundCrumb } from "@/components/kit/crumbs"
import { LinkButton } from "@/components/kit/link-button"
import { EmptyState } from "@/components/kit/states"

export default function DemoNotFound() {
  return (
    <>
      <NotFoundCrumb />
      <EmptyState
        icon={SearchXIcon}
        title="Item not found"
        titleAs="h1"
        description="The requested workspace item does not exist or has been removed."
        action={
          <LinkButton href="/demo/items" variant="outline" size="sm">
            Back to items
          </LinkButton>
        }
      />
    </>
  )
}
