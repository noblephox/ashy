import { NotFoundScreen } from "@/app/demo/(ashy)/_components/not-found-screen"

export default function DemoGroupNotFound() {
  return (
    <NotFoundScreen
      what="Alert group"
      back={{ href: "/demo/groups", label: "alert groups" }}
    />
  )
}
