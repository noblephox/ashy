import { Suspense } from "react"
import type { Metadata } from "next"

import { DemoLoginScreen } from "./demo-login-screen"

export const metadata: Metadata = {
  title: "Sign in",
}

export default function DemoLoginPage() {
  return (
    <Suspense fallback={null}>
      <DemoLoginScreen />
    </Suspense>
  )
}
