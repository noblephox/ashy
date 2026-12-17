import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"

import { LoginScreen } from "@/components/kit/login-screen"
import { kitConfig } from "@/kit.config"
import {
  buildLoginUrl,
  getAuthConfig,
  isAbsoluteHttpUrl,
  safeReturnUrl,
} from "@/lib/auth"

export const metadata: Metadata = {
  title: "Sign in",
}

/**
 * Built-in `/login` route for `AUTH_MODE=proxy` (single-host or SSO portal).
 *
 * - In `public` and `headers` modes: returns 404 (no login page).
 * - In `proxy` mode pointing at an external SSO portal (`AUTH_LOGIN_URL=https://auth.domain.com/login`):
 *   redirects to the portal with the validated `next` return URL.
 * - In `proxy` mode with local `/login`: renders `<LoginScreen>` posting to `AUTH_LOGIN_ENDPOINT`.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; expired?: string | string[] }>
}) {
  const auth = getAuthConfig()
  if (auth.mode !== "proxy") notFound()

  const params = await searchParams
  const rawNext = Array.isArray(params.next) ? params.next[0] : params.next
  const expired =
    (Array.isArray(params.expired) ? params.expired[0] : params.expired) === "1"

  if (isAbsoluteHttpUrl(auth.loginUrl)) {
    const safePath = safeReturnUrl(rawNext, { fallback: "/" })
    redirect(buildLoginUrl(auth.loginUrl, safePath))
  }

  return (
    <LoginScreen
      product={kitConfig.productName}
      logo={kitConfig.logo}
      endpoint={auth.loginEndpoint}
      scope={auth.scope}
      next={rawNext}
      notice={
        expired
          ? {
              title: "Session expired",
              description: "Sign in again to continue.",
            }
          : null
      }
    />
  )
}
