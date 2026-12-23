import { FormSkeleton } from "@/components/kit/form-layout"
import { PageSkeleton } from "@/components/kit/states"

export default function DemoItemEditLoading() {
  return (
    <PageSkeleton variant="form" back meta={3}>
      <FormSkeleton
        left={[
          "h-105 @min-[55rem]/page:h-123.5 @min-[58rem]/page:h-105 max-sm:h-137.5 max-sm:@min-[25rem]/page:h-131.5 max-sm:@min-[28.5rem]/page:h-111",
          "h-25.5 max-sm:h-36.5",
        ]}
        right={[
          "h-83 @min-[55rem]/page:h-120 @min-[58rem]/page:h-101.5 @min-[63rem]/page:h-83 max-sm:h-131.5 max-sm:@min-[25rem]/page:h-127 max-sm:@min-[28.5rem]/page:h-86",
          "h-58 max-sm:h-55",
        ]}
      />
    </PageSkeleton>
  )
}
