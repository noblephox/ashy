import { skeletonRows } from "@/app/demo/(ashy)/_components/skeleton-rows"
import { PageSkeleton, type SkeletonSentence } from "@/components/kit/states"
import { DEFAULT_PAGE_SIZE } from "@/lib/page-size-prefs"

/** The events as the page first lists them. Beside them Level, Target, Time, Actor. */
const SENTENCE: SkeletonSentence = {
  widths: [
    429, 669, 678, 439, 323, 563, 415, 344, 427, 336, 315, 314, 358, 302, 308,
    407, 442, 293, 410, 342,
  ],
  beside: [112, 224, 124, 144],
  min: 240,
}

export default async function ActivityLoading() {
  const rows = await skeletonRows("demo-activity", DEFAULT_PAGE_SIZE)
  return (
    <PageSkeleton
      filters={5}
      rows={rows}
      sentence={SENTENCE}
      phoneList={{ lines: 3 }}
    />
  )
}
