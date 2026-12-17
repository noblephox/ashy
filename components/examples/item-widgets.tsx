import { CreditCardIcon, HomeIcon, WifiIcon } from "lucide-react"

import { CardGrid } from "@/components/kit/layout"
import { ChartCard } from "@/components/widgets/chart-card"
import { ItemList } from "@/components/widgets/item-list"
import { QuoteCarousel } from "@/components/widgets/quote-carousel"

export function ItemWidgetsExample() {
  return (
    <CardGrid cols={2}>
      <ChartCard title="Upcoming bills" description="3 due this month">
        <ItemList
          label="Upcoming bills"
          items={[
            {
              key: "rent",
              icon: HomeIcon,
              title: "Office lease",
              detail: "Due 1 Jan",
              value: "$4,200",
              href: "/widgets",
            },
            {
              key: "net",
              icon: WifiIcon,
              title: "Network",
              detail: "Due 4 Jan",
              value: "$145",
              href: "/widgets",
            },
            {
              key: "card",
              icon: CreditCardIcon,
              title: "Card statement",
              detail: "Due 9 Jan",
              value: "$1,245",
            },
          ]}
        />
      </ChartCard>

      <ChartCard title="Reviews" description="4.6 average rating">
        <QuoteCarousel
          label="Customer reviews"
          quotes={[
            {
              key: "1",
              author: "Melody Macy",
              rating: 5,
              text: "The linen overshirt arrived faster than expected and the fit was exactly right.",
            },
            {
              key: "2",
              author: "Tomasz Kowalski",
              rating: 4,
              text: "Good quality for the price. The colour is a touch darker than the photos.",
            },
            {
              key: "3",
              author: "Hana Takahashi",
              rating: 5,
              text: "Second order this year. Support replaced a damaged tote within two days.",
            },
          ]}
        />
      </ChartCard>
    </CardGrid>
  )
}
