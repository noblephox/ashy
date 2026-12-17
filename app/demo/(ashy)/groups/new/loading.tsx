import { FormSkeleton } from "@/components/kit/form-layout"
import { PageSkeleton } from "@/components/kit/states"

export default function DemoNewGroupLoading() {
  return (
    <PageSkeleton variant="form" back>
      <FormSkeleton
        left={[
          "h-118.25 @min-[30rem]/page:h-100 @min-[55rem]/page:h-118.25 @min-[58rem]/page:h-100 max-sm:h-129",
        ]}
        right={["h-67.75 max-sm:h-75.5", "h-57.75 max-sm:h-61"]}
      />
    </PageSkeleton>
  )
}
