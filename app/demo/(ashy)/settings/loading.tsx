import { FormSkeleton } from "@/components/kit/form-layout"
import { PageSkeleton } from "@/components/kit/states"

export default function DemoSettingsLoading() {
  return (
    <PageSkeleton variant="form">
      <FormSkeleton
        left={[
          "h-86.25 @min-[30rem]/page:h-68 @min-[55rem]/page:h-86.25 @min-[58rem]/page:h-68 max-sm:h-94.25",
          "h-63.5 max-sm:h-84",
        ]}
        right={[
          "h-86.25 @min-[30rem]/page:h-68 @min-[35rem]/page:h-50 @min-[55rem]/page:h-86.25 @min-[58rem]/page:h-68 @min-[63rem]/page:h-50 max-sm:h-94.25",
          "h-40.5 max-sm:h-45",
          "h-47.25",
        ]}
      />
    </PageSkeleton>
  )
}
