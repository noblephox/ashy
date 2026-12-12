import { FormSkeleton } from "@/components/kit/form-layout"
import { PageSkeleton } from "@/components/kit/states"

export default function DemoSettingsLoading() {
  return (
    <PageSkeleton variant="form">
      <FormSkeleton
        left={["h-85", "h-85 @min-[68rem]/page:h-61.75"]}
        right={["h-40.75", "h-85.5"]}
      />
    </PageSkeleton>
  )
}
