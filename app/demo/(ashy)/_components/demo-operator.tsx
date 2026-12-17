"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"

import {
  DEMO_LOGIN_PATH,
  DEMO_OPERATOR_AVATAR,
  markDemoSignedOut,
} from "@/app/demo/_lib/demo-auth"
import { OperatorBadge } from "@/components/kit/operator"
import { buildLoginUrl } from "@/lib/auth"

export function DemoOperator({ name }: { name: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  async function handleLogout() {
    markDemoSignedOut()
    const query = searchParams.toString()
    const current = query ? `${pathname}?${query}` : pathname
    const next = current && current !== DEMO_LOGIN_PATH ? current : "/demo"
    router.push(buildLoginUrl(DEMO_LOGIN_PATH, next))
    router.refresh()
  }

  return (
    <OperatorBadge
      name={name}
      detail="Demo account"
      avatar={DEMO_OPERATOR_AVATAR}
      logoutProduct="Demo"
      confirmLogout
      onLogout={handleLogout}
    />
  )
}
