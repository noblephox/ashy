import { FormSkeleton } from "@/components/kit/form-layout"
import { PageSkeleton } from "@/components/kit/states"

export default function DemoEditGroupLoading() {
  return (
    <PageSkeleton variant="form" back meta={3}>
      <FormSkeleton
        left={[
          "h-99 @min-[55rem]/page:h-117.5 @min-[58rem]/page:h-99 max-sm:h-125.5 max-sm:@min-[28.5rem]/page:h-105",
        ]}
        right={["h-69 max-sm:h-72", "h-57"]}
      />
    </PageSkeleton>
  )
}
