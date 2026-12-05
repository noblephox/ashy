import { OperatorBadge } from "@/components/kit/operator"

export function OperatorBadgeExample() {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="surface w-60 p-1">
        <OperatorBadge name="Amina Okafor" detail="Production" />
      </div>
      <div className="surface w-60 p-1">
        <OperatorBadge />
      </div>
    </div>
  )
}
