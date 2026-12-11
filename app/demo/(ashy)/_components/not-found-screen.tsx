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
          <div className="flex flex-wrap items-center justify-center gap-2">
            <LinkButton href={back.href} variant="default" size="default">
              Back to {back.label}
            </LinkButton>
            {back.href !== "/demo" ? (
              <LinkButton href="/demo" variant="outline" size="default">
                Back to overview
              </LinkButton>
            ) : null}
          </div>
        }
      />
    </>
  )
}
