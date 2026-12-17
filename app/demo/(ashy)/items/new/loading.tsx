import { FormSkeleton } from "@/components/kit/form-layout"
import { PageSkeleton } from "@/components/kit/states"

export default function DemoItemNewLoading() {
  return (
    <PageSkeleton variant="form" back>
      <FormSkeleton
        left={[
          "h-122 @min-[30rem]/page:h-103.75 @min-[55rem]/page:h-122 @min-[58rem]/page:h-103.75 max-sm:h-135",
          "h-22 max-sm:h-23",
        ]}
        right={[
          "h-119 @min-[30rem]/page:h-100.75 @min-[35rem]/page:h-82.75 @min-[55rem]/page:h-119 @min-[58rem]/page:h-100.75 @min-[63rem]/page:h-82.75 max-sm:h-135",
          "h-57.5 max-sm:h-58.5",
        ]}
      />
    </PageSkeleton>
  )
}
