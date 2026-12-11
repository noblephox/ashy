import { PageSkeleton } from "@/components/kit/states"
import { Skeleton } from "@/components/ui/skeleton"

/** How deep each row of the tree stands, as in the sample policies. */
const INDENT = [
  "pl-10",
  "pl-14 sm:pl-16",
  "pl-18 sm:pl-22",
  "pl-22 sm:pl-28",
  "pl-14 sm:pl-16",
  "pl-18 sm:pl-22",
  "pl-14 sm:pl-16",
  "pl-14 sm:pl-16",
  "pl-14 sm:pl-16",
]

export default function DemoPoliciesLoading() {
  return (
    <PageSkeleton>
      <div className="grid gap-2">
        <Skeleton className="h-8 w-full max-w-78 pointer-coarse:h-10" />
        <div className="divide-y overflow-clip surface">
          {INDENT.map((indent, index) => (
            // 68px with its hairline on a phone, 53px beside its figures.
            <div
              key={index}
              className={`flex h-17.25 items-center pr-4 sm:h-13.25 ${indent}`}
            >
              <Skeleton className="h-9 w-full max-w-80" />
            </div>
          ))}
        </div>
      </div>
    </PageSkeleton>
  )
}
