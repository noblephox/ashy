import { FormSkeleton } from "@/components/kit/form-layout"
import { PageSkeleton } from "@/components/kit/states"

export default function DemoItemEditLoading() {
  return (
    <PageSkeleton variant="form" back>
      <FormSkeleton left={["h-107", "h-26"]} right={["h-87", "h-58"]} />
    </PageSkeleton>
  )
}
