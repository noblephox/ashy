import {
  FieldRow,
  FormCardSkeleton,
  FormGrid,
  SkeletonField,
} from "@/components/kit/form-layout"
import { KeyValueGrid } from "@/components/kit/key-value-grid"
import { PageSkeleton } from "@/components/kit/states"

export default function DemoSettingsLoading() {
  return (
    <PageSkeleton variant="form">
      <FormGrid
        left={
          <>
            <FormCardSkeleton>
              <SkeletonField label="Workspace name" />
              <FieldRow>
                <SkeletonField label="Refresh interval" />
                <SkeletonField label="Audit retention" />
              </FieldRow>
              <SkeletonField label="Default category" />
            </FormCardSkeleton>
            <FormCardSkeleton>
              <SkeletonField label="Alert webhook URL" />
              <SkeletonField label="Webhook signing key" control="secret" />
              <SkeletonField
                label="Workspace maintenance mode"
                control="switch"
                hint="Pause background dispatchers while you change the setup"
              />
            </FormCardSkeleton>
          </>
        }
        right={
          <>
            <FormCardSkeleton>
              <FieldRow>
                <SkeletonField label="Export batch limit" />
                <SkeletonField label="Alert sampling threshold" />
              </FieldRow>
              <FieldRow wide>
                <SkeletonField label="Maintenance" />
                <SkeletonField label="Freeze (UTC)" />
              </FieldRow>
            </FormCardSkeleton>
            <FormCardSkeleton>
              <SkeletonField
                label="Daily summary digest"
                control="switch"
                hint="Send one daily rollup of degraded or failed items"
              />
              <SkeletonField
                label="Strict slug validation"
                control="switch"
                hint="Reject names that are not a plain slug"
              />
            </FormCardSkeleton>
            {/* Environment overrides: four values, not fields. */}
            <FormCardSkeleton>
              <KeyValueGrid
                values={{
                  Region: "eu-west-1",
                  "Proxy trust": "header-verified",
                  "Retention floor (days)": 7,
                  "Max batch rows": 10000,
                }}
              />
            </FormCardSkeleton>
          </>
        }
      />
    </PageSkeleton>
  )
}
