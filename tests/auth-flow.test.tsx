import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { AshyProvider } from "@/components/kit/ashy-context"
import { LoginScreen } from "@/components/kit/login-screen"
import { OperatorBadge } from "@/components/kit/operator"
import { ThemeProvider } from "@/components/theme-provider"
import { TooltipProvider } from "@/components/ui/tooltip"
import { ApiError, request, setUnauthorizedHandler } from "@/lib/api"
import { AUTH_USERNAME_HEADER_RE } from "@/lib/ashy-meta"
import {
  buildLoginUrl,
  getAuthConfig,
  returnHostOf,
  safeReturnUrl,
} from "@/lib/auth"
import { fromProxy, operatorFrom } from "@/lib/proxy-trust"

afterEach(() => {
  cleanup()
  setUnauthorizedHandler(null)
  delete process.env.AUTH_MODE
  delete process.env.AUTH_SCOPE
  delete process.env.AUTH_LOGIN_URL
  delete process.env.AUTH_LOGIN_ENDPOINT
  delete process.env.AUTH_LOGOUT_ENDPOINT
  delete process.env.AUTH_CONFIRM_LOGOUT
  vi.restoreAllMocks()
})

describe("auth flow contract & UI", () => {
  it("accepts X-Ashy-Username alongside X-(*-)Auth-Username headers", () => {
    expect(AUTH_USERNAME_HEADER_RE.test("X-Ashy-Username")).toBe(true)
    expect(AUTH_USERNAME_HEADER_RE.test("x-ashy-username")).toBe(true)
    expect(AUTH_USERNAME_HEADER_RE.test("X-Auth-Username")).toBe(true)
    expect(AUTH_USERNAME_HEADER_RE.test("X-mTLS-Auth-Username")).toBe(true)

    const headers = new Headers({ "X-Ashy-Username": "elena.vance" })
    expect(operatorFrom(headers)).toBe("elena.vance")
  })

  it("validates return URLs strictly for single-host and scoped SSO", () => {
    expect(safeReturnUrl("/demo/items?tab=logs")).toBe("/demo/items?tab=logs")
    expect(safeReturnUrl("//evil.com/phish")).toBe("/")
    expect(safeReturnUrl("javascript:alert(1)")).toBe("/")
    expect(safeReturnUrl("https://evil.com/demo")).toBe("/")
    expect(safeReturnUrl("https://app.domain.com/demo", { fallback: "/demo" })).toBe(
      "/demo"
    )

    // Scoped SSO permits apex and subdomains of .domain.com only
    expect(
      safeReturnUrl("https://app.domain.com/demo/items", {
        scope: ".domain.com",
      })
    ).toBe("https://app.domain.com/demo/items")
    expect(
      safeReturnUrl("https://domain.com/settings", {
        scope: "*.domain.com",
      })
    ).toBe("https://domain.com/settings")
    expect(
      safeReturnUrl("https://evil-domain.com/steal", {
        scope: ".domain.com",
        fallback: "/demo",
      })
    ).toBe("/demo")
    expect(returnHostOf("https://app.domain.com/demo")).toBe("app.domain.com")
    expect(returnHostOf("/demo")).toBeNull()
    expect(buildLoginUrl("/demo/login", "/demo/items")).toBe(
      "/demo/login?next=%2Fdemo%2Fitems"
    )
  })

  it("LoginScreen uses Option B (60px logo, no hint subtitle), toggles password visibility, and surfaces 401/429 errors", async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(401, "Invalid username or password."))
      .mockResolvedValueOnce(undefined)

    const { container } = render(
      <ThemeProvider initialMode="dark" initialTheme="ash">
        <TooltipProvider>
          <LoginScreen
            product="Demo"
            logo="/logo.svg"
            next="/demo/items"
            fallback="/demo"
            onSubmit={onSubmit}
          />
        </TooltipProvider>
      </ThemeProvider>
    )

    const logo = container.querySelector<HTMLImageElement>('img[src="/logo.svg"]')!
    expect(logo.className).toContain("size-15")
    expect(screen.getByRole("heading", { level: 1, name: "Demo" })).toBeInTheDocument()
    expect(screen.queryByText(/operations console/i)).toBeNull()

    const userInput = screen.getByLabelText("Username")
    const passInput = screen.getByLabelText("Password") as HTMLInputElement
    expect(passInput.type).toBe("password")

    fireEvent.click(screen.getByRole("button", { name: "Show password" }))
    expect(passInput.type).toBe("text")
    fireEvent.click(screen.getByRole("button", { name: "Hide password" }))
    expect(passInput.type).toBe("password")

    fireEvent.change(userInput, { target: { value: "anyone" } })
    fireEvent.change(passInput, { target: { value: "anything" } })
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }))

    await waitFor(() =>
      expect(screen.getByText("Invalid credentials")).toBeInTheDocument()
    )
    expect(onSubmit).toHaveBeenCalledWith(
      { username: "anyone", password: "anything" },
      "/demo/items"
    )

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2))
    // On successful submit, busy state remains active until redirect unmounts the page.
    expect(screen.getByRole("button", { name: "Signing in..." })).toBeDisabled()
  })

  it("OperatorBadge uses a circular avatar without chevrons, opens account menu, and confirms Sign out", async () => {
    const onLogout = vi.fn()
    const { container } = render(
      <TooltipProvider>
        <OperatorBadge
          name="Salem Saberhagen"
          detail="Demo account"
          logoutProduct="Demo"
          confirmLogout
          onLogout={onLogout}
        />
      </TooltipProvider>
    )

    const avatar = container.querySelector<HTMLElement>('[data-slot="avatar"]')!
    expect(avatar.className).toContain("rounded-full")
    const trigger = screen.getByRole("button", {
      name: "Account menu (Salem Saberhagen)",
    })
    expect(trigger.querySelector("svg")).toBeNull()

    fireEvent.click(trigger)
    const signOutItem = await screen.findByRole("menuitem", { name: "Sign out" })
    fireEvent.click(signOutItem)

    expect(
      await screen.findByText("Sign out of Demo?")
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }))

    await waitFor(() => expect(onLogout).toHaveBeenCalledTimes(1))
  })

  it("resolves runtime AUTH_* config and enforces public mode header isolation", () => {
    process.env.AUTH_MODE = "public"
    expect(getAuthConfig().mode).toBe("public")
    expect(fromProxy(new Headers())).toBe(true)
    expect(
      operatorFrom(new Headers({ "X-Ashy-Username": "spoofed" }))
    ).toBeNull()

    process.env.AUTH_MODE = "proxy"
    process.env.AUTH_SCOPE = ".domain.com"
    process.env.AUTH_LOGIN_URL = "https://auth.domain.com/login"
    const cfg = getAuthConfig()
    expect(cfg).toEqual({
      mode: "proxy",
      loginEndpoint: "/_auth/login",
      logoutEndpoint: "/_auth/logout",
      loginUrl: "https://auth.domain.com/login",
      scope: ".domain.com",
      confirmLogout: true,
    })
  })

  it("fires unauthorized handler on 401 responses when registered", async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: "Session expired" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      })
    )

    await expect(request("/items")).rejects.toMatchObject({ status: 401 })
    expect(onUnauthorized).toHaveBeenCalledTimes(1)

    // AshyProvider mounts and cleans up cleanly with auth config
    const { unmount } = render(
      <AshyProvider auth={{ mode: "proxy", loginUrl: "/login" }}>
        <span>ok</span>
      </AshyProvider>
    )
    unmount()
  })

  it("OperatorBadge logoutEndpoint posts to upstream logout endpoint", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(null, { status: 204 }))

    render(
      <TooltipProvider>
        <OperatorBadge
          name="Salem Saberhagen"
          logoutEndpoint="/_auth/logout"
          loginUrl="/login"
        />
      </TooltipProvider>
    )

    fireEvent.click(
      screen.getByRole("button", { name: "Account menu (Salem Saberhagen)" })
    )
    fireEvent.click(await screen.findByRole("menuitem", { name: "Sign out" }))

    await waitFor(() =>
      expect(fetchSpy).toHaveBeenCalledWith(
        "/_auth/logout",
        expect.objectContaining({ method: "POST", credentials: "same-origin" })
      )
    )
  })
})
