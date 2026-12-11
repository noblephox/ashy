import { NotFoundScreen } from "@/app/demo/(ashy)/_components/not-found-screen"

export default function DemoExecutionNotFound() {
  return (
    <NotFoundScreen
      what="Execution"
      back={{ href: "/demo/executions", label: "executions" }}
    />
  )
}
