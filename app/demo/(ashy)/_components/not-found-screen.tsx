import { SearchXIcon } from "lucide-react"

import { NotFoundCrumb } from "@/components/kit/crumbs"
import { LinkButton } from "@/components/kit/link-button"
import { EmptyState } from "@/components/kit/states"

/** A dead link: names what is missing and goes back to its own list. */
export function NotFoundScreen({
  what,
  description = "It does not exist or has been removed.",
  back,
}: {
  /** "Alert group": the title reads "Alert group not found". */
  what: string
  description?: string
  back: { href: string; label: string }
}) {
  return (
    <>
      <NotFoundCrumb />
      <EmptyState
        icon={SearchXIcon}
        title={`${what} not found`}
        titleAs="h1"
        description={description}
        action={
          <LinkButton href={back.href} variant="outline" size="sm">
            Back to {back.label}
          </LinkButton>
        }
      />
    </>
  )
}
