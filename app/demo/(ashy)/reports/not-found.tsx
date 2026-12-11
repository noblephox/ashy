import { NotFoundScreen } from "@/app/demo/(ashy)/_components/not-found-screen"

export default function DemoReportNotFound() {
  return (
    <NotFoundScreen
      what="Report"
      back={{ href: "/demo/reports", label: "reports" }}
    />
  )
}
