import { FormSkeleton } from "@/components/kit/form-layout"
import { PageSkeleton } from "@/components/kit/states"

export default function DemoSettingsLoading() {
  return (
    <PageSkeleton variant="form">
      <FormSkeleton left={["h-72", "h-53"]} right={["h-43", "h-80"]} />
    </PageSkeleton>
  )
}
