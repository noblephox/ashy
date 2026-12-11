import { NotFoundScreen } from "@/app/demo/(ashy)/_components/not-found-screen"

export default function DemoPolicyNotFound() {
  return (
    <NotFoundScreen
      what="Policy"
      back={{ href: "/demo/policies", label: "policies" }}
    />
  )
}
