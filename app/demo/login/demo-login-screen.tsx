"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { LayoutGridIcon } from "lucide-react"

import {
  DEMO_OPERATOR_NAME,
  clearDemoSignedOut,
} from "@/app/demo/_lib/demo-auth"
import { LoginScreen } from "@/components/kit/login-screen"
import { toast } from "@/components/ui/toast"
import { kitConfig } from "@/kit.config"
import { safeReturnUrl } from "@/lib/auth"

export function DemoLoginScreen() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const next = searchParams.get("next")

  async function handleSubmit(_credentials: unknown, target: string) {
    await new Promise((resolve) => setTimeout(resolve, 250))
    clearDemoSignedOut()
    toast.add({
      title: `Signed in as ${DEMO_OPERATOR_NAME}`,
      type: "success",
    })
    const avoidPathname =
      pathname ??
      (typeof window !== "undefined" ? window.location.pathname : "/demo/login")
    const destination = safeReturnUrl(target, {
      fallback: "/demo",
      avoidPathname,
    })
    router.replace(destination)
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
