import { FormSkeleton } from "@/components/kit/form-layout"
import { PageSkeleton } from "@/components/kit/states"

export default function DemoEditGroupLoading() {
  return (
    <PageSkeleton variant="form" back meta>
      <FormSkeleton
        left={[
          "h-118.25 @min-[30rem]/page:h-100 @min-[55rem]/page:h-118.25 @min-[58rem]/page:h-100 max-sm:h-126.25",
        ]}
        right={["h-67.75 max-sm:h-73.75", "h-57.75 max-sm:h-61.75"]}
      />
    </PageSkeleton>
  )
}
