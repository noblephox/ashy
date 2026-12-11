import { NotFoundScreen } from "@/app/demo/(ashy)/_components/not-found-screen"

export default function DemoNotFound() {
  return (
    <NotFoundScreen
      what="Page"
      description="There is nothing at this address."
      back={{ href: "/demo", label: "overview" }}
    />
  )
}
