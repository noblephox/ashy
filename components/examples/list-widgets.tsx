import {
  RocketIcon,
  ShieldAlertIcon,
  UserPlusIcon,
  WrenchIcon,
} from "lucide-react"

import { CardGrid } from "@/components/kit/layout"
import { ActivityFeed } from "@/components/widgets/activity-feed"
import { ChartCard } from "@/components/widgets/chart-card"
import { RankedList } from "@/components/widgets/ranked-list"
import { ShareBar } from "@/components/widgets/share-bar"

export function ListWidgetsExample() {
  return (
    <CardGrid cols={2}>
      <ChartCard title="Top products" description="73% of sales">
        <div className="flex flex-col gap-4">
          <ShareBar
            summary="Sales by category: apparel 46%, footwear 27%, accessories 17%, other 10%."
            parts={[
              { key: "apparel", label: "Apparel", share: 46 },
              { key: "footwear", label: "Footwear", share: 27 },
              { key: "accessories", label: "Accessories", share: 17 },
              { key: "other", label: "Other", share: 10 },
            ]}
          />
          <RankedList
            label="Product"
            columns={["Share", "Sales"]}
            rows={[
              {
                key: "1",
                name: "Linen overshirt",
                detail: "Apparel",
                share: 1.0,
                values: ["18%", "$8,740"],
                delta: { value: 12, text: "+12%" },
              },
              {
                key: "2",
                name: "Trail runner",
                detail: "Footwear",
                share: 0.78,
                values: ["14%", "$6,790"],
              },
              {
                key: "3",
                name: "Canvas tote",
                detail: "Accessories",
                share: 0.5,
                values: ["9%", "$4,370"],
                delta: { value: -4, text: "−4%" },
              },
              {
                key: "4",
                name: "Merino crew",
                detail: "Apparel",
                share: 0.39,
                values: ["7%", "$3,400"],
              },
            ]}
          />
        </div>
      </ChartCard>

      <ChartCard title="Recent activity">
        <ActivityFeed
          label="Recent activity"
          items={[
            {
              key: "1",
              icon: RocketIcon,
              title: "Deployed ledger_core v2.14",
              detail: "To EU-WEST by Elena Vance",
              when: "4m ago",
              tone: "ok",
            },
            {
              key: "2",
              icon: ShieldAlertIcon,
              title: "Error rate crossed 5%",
              detail: "checkout_worker in US-EAST",
              when: "18m ago",
              tone: "danger",
            },
            {
              key: "3",
              icon: WrenchIcon,
              title: "Maintenance window opened",
              detail: "AP-SOUTH nightly batch",
              when: "1h ago",
              tone: "warn",
            },
            {
              key: "4",
              icon: UserPlusIcon,
              title: "Priya Nair joined Payments",
              when: "3h ago",
            },
          ]}
        />
      </ChartCard>
    </CardGrid>
  )
}
