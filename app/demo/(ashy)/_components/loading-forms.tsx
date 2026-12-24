import {
  FieldRow,
  FormCardSkeleton,
  FormGrid,
  SkeletonField,
} from "@/components/kit/form-layout"
import { ITEM_NAME_RULE } from "@/app/demo/_lib/field-checks"

/** The item form while it loads (`item-form-screen.tsx`): New, and Edit with its secret. */
export function ItemFormSkeleton({ edit = false }: { edit?: boolean }) {
  return (
    <FormGrid
      left={
        <>
          <FormCardSkeleton>
            <SkeletonField label="Name" hint={ITEM_NAME_RULE} />
            <FieldRow>
              <SkeletonField label="Category" />
              <SkeletonField label="Owner" />
            </FieldRow>
            <SkeletonField label="Tags" />
            <SkeletonField label="Description" control="textarea" />
          </FormCardSkeleton>
          <FormCardSkeleton>
            {edit ? (
              <SkeletonField control="secret" />
            ) : (
              <p className="text-sm">Made when you create the item</p>
            )}
          </FormCardSkeleton>
        </>
      }
      right={
        <>
          <FormCardSkeleton>
            <FieldRow>
              <SkeletonField label="Concurrency" />
              <SkeletonField label="Timeout" />
            </FieldRow>
            <SkeletonField label="Sample rate" />
            <SkeletonField
              label="Auto-retry"
              control="switch"
              hint="Runs a failed batch again, as the routing policy says"
            />
            <FieldRow wide>
              <SkeletonField label="Maintenance date" />
              <SkeletonField label="Next run (UTC)" />
            </FieldRow>
          </FormCardSkeleton>
          <FormCardSkeleton>
            {/* The editor at its least height, with its frame. */}
            <SkeletonField>
              <div className="h-40.5" />
            </SkeletonField>
          </FormCardSkeleton>
        </>
      }
    />
  )
}

/** The alert group form while it loads (`group-form-screen.tsx`), New and Edit. */
export function GroupFormSkeleton() {
  return (
    <FormGrid
      left={
        <FormCardSkeleton>
          <SkeletonField label="Name" />
          <SkeletonField label="Description" control="textarea" />
          <FieldRow>
            <SkeletonField label="Owner" />
            <SkeletonField label="Status" />
          </FieldRow>
          <SkeletonField label="Expires (UTC)" />
        </FormCardSkeleton>
      }
      right={
        <>
          <FormCardSkeleton>
            <SkeletonField label="Region" />
            <SkeletonField label="Service kinds" />
            <SkeletonField label="Excluded services" />
          </FormCardSkeleton>
          <FormCardSkeleton>
            <SkeletonField label="Policy" hint="10 checks on, 3 overridden" />
            <SkeletonField label="Channels" />
          </FormCardSkeleton>
        </>
      }
    />
  )
}
