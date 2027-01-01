import { picksOf } from "@/lib/facets"

/** The activity scopes in an address: an unknown one is as if it was not there. */
export const activityScopes = (value: string | undefined) =>
  picksOf(value).filter((scope) => scope === "errors" || scope === "changes")
