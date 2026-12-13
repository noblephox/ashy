import { FormSkeleton } from "@/components/kit/form-layout"
import { PageSkeleton } from "@/components/kit/states"

export default function DemoItemEditLoading() {
  return (
    <PageSkeleton variant="form" back meta>
      <FormSkeleton
        left={["h-116.25", "h-32"]}
        right={["h-121 @min-[68rem]/page:h-97.75", "h-64.5"]}
      />
    </PageSkeleton>
  )
}
