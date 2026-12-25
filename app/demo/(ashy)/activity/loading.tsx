import { skeletonRows } from "@/app/demo/(ashy)/_components/skeleton-rows"
import { PageSkeleton, type SkeletonSentence } from "@/components/kit/states"
import { DEFAULT_PAGE_SIZE } from "@/lib/page-size-prefs"

/** The events as the page first lists them. Beside them Level, Target, Time, Actor. */
const SENTENCE: SkeletonSentence = {
  widths: [
    413, 640, 647, 418, 309, 535, 398, 329, 409, 322, 301, 298, 340, 287, 294,
    388, 425, 279, 394, 326,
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
