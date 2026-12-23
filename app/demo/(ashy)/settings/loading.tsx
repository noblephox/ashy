import { FormSkeleton } from "@/components/kit/form-layout"
import { PageSkeleton } from "@/components/kit/states"

export default function DemoSettingsLoading() {
  return (
    <PageSkeleton variant="form">
      <FormSkeleton
        left={[
          "h-87.25 @min-[30rem]/page:h-69 @min-[55rem]/page:h-87.25 @min-[58rem]/page:h-69 max-sm:h-92.5",
          "h-64.5 max-sm:h-82",
        ]}
        right={[
          "h-87.25 @min-[30rem]/page:h-69 @min-[35rem]/page:h-50.5 @min-[55rem]/page:h-87.25 @min-[58rem]/page:h-69 @min-[63rem]/page:h-50.5 max-sm:h-92.5",
          "h-41.5 max-sm:h-38.5",
          "h-30.5 @min-[55rem]/page:h-45.5 @min-[83.5rem]/page:h-30.5 max-sm:h-46",
        ]}
      />
    </PageSkeleton>
  )
}
