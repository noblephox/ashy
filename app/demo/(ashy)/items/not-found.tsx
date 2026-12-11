import { NotFoundScreen } from "@/app/demo/(ashy)/_components/not-found-screen"

export default function DemoItemNotFound() {
  return (
    <NotFoundScreen
      what="Item"
      back={{ href: "/demo/items", label: "items" }}
    />
  )
}
