"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { LayoutGridIcon } from "lucide-react"

import {
  DEMO_OPERATOR_NAME,
  clearDemoSignedOut,
} from "@/app/demo/_lib/demo-auth"
import { LoginScreen } from "@/components/kit/login-screen"
import { toast } from "@/components/ui/toast"
import { kitConfig } from "@/kit.config"

export function DemoLoginScreen() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const next = searchParams.get("next")

  async function handleSubmit(_credentials: unknown, target: string) {
    await new Promise((resolve) => setTimeout(resolve, 250))
    clearDemoSignedOut()
    toast.add({
      title: `Signed in as ${DEMO_OPERATOR_NAME}`,
      type: "success",
    })
    router.replace(target)
    router.refresh()
  }

  return (
    <LoginScreen
      product="Demo"
      logo={kitConfig.logo}
      icon={LayoutGridIcon}
      next={next}
      fallback="/demo"
      usernamePlaceholder="salem.saberhagen"
      onSubmit={handleSubmit}
    />
  )
}
