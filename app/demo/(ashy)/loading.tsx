import { PageSkeleton } from "@/components/kit/states"

/**
 * The fallback for every demo route while its own loading.tsx is still on
 * its way: the title only, so it never looks like one section. The
 * Overview's skeleton lives with its page in (overview)/.
 */
export default function DemoLoading() {
  return <PageSkeleton variant="title" />
}
