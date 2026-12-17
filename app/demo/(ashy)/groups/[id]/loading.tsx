import {
  BLANK_LINE,
  LoadingText,
} from "@/app/demo/(ashy)/_components/loading-figures"
import { Facts } from "@/components/kit/facts"
import { CardStack, MainAside } from "@/components/kit/layout"
import { Section } from "@/components/kit/page-header"
import { PageSkeleton, SkeletonCard } from "@/components/kit/states"
import { Skeleton } from "@/components/ui/skeleton"

export default function DemoGroupDetailLoading() {
  return (
    <PageSkeleton header={false}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 pointer-coarse:gap-4">
        <Skeleton className="h-5 w-24" />
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 sm:gap-x-6 @max-[56rem]/page:grid-cols-[minmax(0,1fr)]">
          <div className="flex min-h-8 min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <Skeleton className="h-8 w-56 max-w-full min-w-0" />
            <Skeleton
              data-slot="skeleton-header-meta"
              className="h-6 w-32 rounded-full"
            />
          </div>
          <div
            data-slot="skeleton-header-actions"
            className="flex min-h-8 max-w-full flex-wrap items-center justify-end gap-2 self-start @max-[56rem]/page:order-last @max-[56rem]/page:mt-2 @max-[56rem]/page:justify-start"
          >
            <Skeleton className="h-8 w-28 shrink-0 rounded-lg max-sm:hidden pointer-coarse:h-10" />
            <Skeleton className="h-8 w-28 shrink-0 rounded-lg max-sm:hidden pointer-coarse:h-10" />
            <Skeleton className="h-8 w-28 shrink-0 rounded-lg max-sm:hidden pointer-coarse:h-10" />
            <Skeleton className="size-8 shrink-0 rounded-lg sm:hidden pointer-coarse:size-10" />
            <Skeleton className="h-8 w-20 shrink-0 rounded-lg pointer-coarse:h-10" />
          </div>
        </div>
      </div>
      <CardStack>
        <Facts
          items={[
            { label: "Health", value: <LoadingText>94.2%</LoadingText> },
            {
              label: "Matched streams",
              value: <LoadingText>24</LoadingText>,
            },
            { label: "Open incidents", value: <LoadingText>2</LoadingText> },
            { label: "Updated", value: <LoadingText>18m ago</LoadingText> },
          ]}
        />
        <MainAside width="md" aside={<SkeletonCard className="h-59" />}>
          <SkeletonCard className="h-140 @min-[36rem]/page:h-81.5 @min-[70rem]/page:h-66.5" />
        </MainAside>
      </CardStack>
      <Section title="Matched streams" note={BLANK_LINE}>
        <SkeletonCard className="h-50" />
      </Section>
    </PageSkeleton>
  )
}
