import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import { NextRequest } from "next/server"
import { renderToString } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"

let mockPathname: string | null = null
let mockIncomingHeaders = new Headers()
const mockRedirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`)
})
const mockNotFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND")
})
const mockRouterReplace = vi.fn()
const mockRouterRefresh = vi.fn()
let mockSearchParams = new URLSearchParams()

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({
    replace: mockRouterReplace,
    refresh: mockRouterRefresh,
  }),
  useSearchParams: () => mockSearchParams,
  redirect: (url: string) => mockRedirect(url),
  notFound: () => mockNotFound(),
}))

vi.mock("next/headers", () => ({
  headers: async () => mockIncomingHeaders,
}))

import { GET as apiProxyGet } from "@/app/api/[...path]/route"
import { DemoLoginScreen } from "@/app/demo/login/demo-login-screen"
import LoginPage from "@/app/login/page"
import { AshyProvider } from "@/components/kit/ashy-context"
import { LoginScreen } from "@/components/kit/login-screen"
import { LeaveGuardDialog, useLeaveGuard } from "@/components/kit/leave-guard"
import { OperatorBadge } from "@/components/kit/operator"
import { ThemeProvider } from "@/components/theme-provider"
import { toast } from "@/components/ui/toast"
import { TooltipProvider } from "@/components/ui/tooltip"
import { ApiError, request, setUnauthorizedHandler } from "@/lib/api"
import { CANONICAL_OPERATOR_HEADER, ashyMeta } from "@/lib/ashy-meta"
import {
  authConnectOrigins,
  buildLoginUrl,
  getAuthConfig,
  returnHostOf,
  safeLoginUrl,
  safeReturnUrl,
  submitLogin,
  submitLogout,
} from "@/lib/auth"
import { contentSecurityPolicy, withCsp } from "@/lib/csp"
import { getOperator } from "@/lib/operator"
import { fromProxy, isIdentityHeader, operatorFrom } from "@/lib/proxy-trust"

const originalOperatorHeader = ashyMeta.operatorHeader

afterEach(() => {
  cleanup()
  setUnauthorizedHandler(null)
  mockPathname = null
  mockIncomingHeaders = new Headers()
  mockSearchParams = new URLSearchParams()
  mockRedirect.mockClear()
  mockNotFound.mockClear()
  mockRouterReplace.mockClear()
  mockRouterRefresh.mockClear()
  ashyMeta.operatorHeader = originalOperatorHeader
  delete process.env.AUTH_MODE
  delete process.env.AUTH_SCOPE
  delete process.env.AUTH_LOGIN_URL
  delete process.env.AUTH_LOGIN_ENDPOINT
  delete process.env.AUTH_LOGOUT_ENDPOINT
  delete process.env.AUTH_CONFIRM_LOGOUT
  delete process.env.AUTH_ALLOW_CROSS_ORIGIN
  delete process.env.BACKEND_URL
  delete process.env.PROXY_SECRET
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function stubLocation(url: string) {
  const parsed = new URL(url)
  const assign = vi.fn()
  const replace = vi.fn()
  vi.stubGlobal("location", {
    ...window.location,
    href: parsed.href,
    origin: parsed.origin,
    protocol: parsed.protocol,
    host: parsed.host,
    hostname: parsed.hostname,
    port: parsed.port,
    pathname: parsed.pathname,
    search: parsed.search,
    hash: parsed.hash,
    assign,
    replace,
  })
  return { assign, replace }
}

describe("auth flow contract & UI", () => {
  it("accepts strictly X-Forwarded-User (no wildcards)", () => {
    expect(CANONICAL_OPERATOR_HEADER).toBe("X-Forwarded-User")
    expect(isIdentityHeader("X-Forwarded-User")).toBe(true)
    expect(isIdentityHeader("x-forwarded-user")).toBe(true)
    expect(isIdentityHeader("X-Auth-Username")).toBe(false)
    expect(isIdentityHeader("X-mTLS-Auth-Username")).toBe(false)

    const headers = new Headers({ "X-Forwarded-User": "elena.vance" })
    expect(operatorFrom(headers)).toBe("elena.vance")
    expect(operatorFrom(new Headers({ "X-Auth-Username": "eve" }))).toBeNull()
  })

  it("validates return URLs strictly for single-host, control chars, creds, avoidPathname, and scoped SSO", () => {
    expect(safeReturnUrl("/demo/items?tab=logs")).toBe("/demo/items?tab=logs")
    expect(safeReturnUrl("//evil.com/phish")).toBe("/")
    expect(safeReturnUrl("///evil.com/phish")).toBe("/")
    expect(safeReturnUrl("javascript:alert(1)")).toBe("/")
    expect(safeReturnUrl("https://evil.com/demo")).toBe("/")
    expect(
      safeReturnUrl("https://app.domain.com/demo", { fallback: "/demo" })
    ).toBe("/demo")

    // Control characters and backslashes are rejected upfront
    expect(safeReturnUrl("/\t/evil.com")).toBe("/")
    expect(safeReturnUrl("/\n/evil.com")).toBe("/")
    expect(safeReturnUrl("/\r/evil.com")).toBe("/")
    expect(safeReturnUrl("\x00/demo")).toBe("/")
    expect(safeReturnUrl("/demo\x7f")).toBe("/")
    expect(safeReturnUrl("/\\evil.com")).toBe("/")
    expect(
      safeReturnUrl("https://app.domain.com/\\evil", { scope: ".domain.com" })
    ).toBe("/")

    // avoidPathname rejects self-redirects (with query, trailing slash, or dot segments)
    expect(
      safeReturnUrl("/login", { fallback: "/", avoidPathname: "/login" })
    ).toBe("/")
    expect(
      safeReturnUrl("/login/?next=/login", {
        fallback: "/",
        avoidPathname: "/login",
      })
    ).toBe("/")
    expect(
      safeReturnUrl("/items/../login?expired=1", {
        fallback: "/",
        avoidPathname: "/login/",
      })
    ).toBe("/")
    expect(
      safeReturnUrl("/demo/items?tab=1", {
        fallback: "/demo",
        avoidPathname: "/demo/login",
      })
    ).toBe("/demo/items?tab=1")

    // Scoped SSO permits apex and subdomains of .domain.com only, without embedded credentials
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
    expect(
      safeReturnUrl("https://user:pass@app.domain.com/demo", {
        scope: ".domain.com",
        fallback: "/demo",
      })
    ).toBe("/demo")
    expect(
      safeReturnUrl("https://user@app.domain.com/demo", {
        scope: ".domain.com",
      })
    ).toBe("/")
    expect(
      safeReturnUrl("https://:pass@app.domain.com/demo", {
        scope: ".domain.com",
      })
    ).toBe("/")

    expect(returnHostOf("https://app.domain.com/demo")).toBe("app.domain.com")
    expect(returnHostOf("/demo")).toBeNull()
    expect(buildLoginUrl("/demo/login", "/demo/items")).toBe(
      "/demo/login?next=%2Fdemo%2Fitems"
    )

    // safeLoginUrl blocks javascript:, protocol-relative, remote http://, and embedded credentials
    expect(safeLoginUrl("/login")).toBe("/login")
    expect(safeLoginUrl("https://auth.domain.com/login")).toBe(
      "https://auth.domain.com/login"
    )
    expect(safeLoginUrl("javascript:alert(1)")).toBe("/login")
    expect(safeLoginUrl("//evil.com/login")).toBe("/login")
    expect(safeLoginUrl("http://auth.domain.com/login")).toBe("/login")
    expect(safeLoginUrl("https://user:pass@auth.domain.com/login")).toBe(
      "/login"
    )
  })

  it("blocks cross-origin auth endpoints by default, allows them only when opted in, wires CSP connect-src, and rejects redirects", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => new Response(null, { status: 204 }))

    await submitLogin({ username: "alice", password: "pw" }, "/_auth/login")
    expect(fetchSpy).toHaveBeenLastCalledWith(
      "/_auth/login",
      expect.objectContaining({
        credentials: "same-origin",
        redirect: "manual",
      })
    )

    // Cross-origin endpoints are rejected by default
    await expect(
      submitLogin(
        { username: "alice", password: "pw" },
        "https://auth.domain.com/_auth/login"
      )
    ).rejects.toMatchObject({ status: 400 })
    await expect(
      submitLogout("https://auth.domain.com/_auth/logout")
    ).rejects.toMatchObject({ status: 400 })

    // Explicitly opted in: sends credentials: "include"
    await submitLogin(
      { username: "alice", password: "pw" },
      "https://auth.domain.com/_auth/login",
      { allowCrossOrigin: true }
    )
    expect(fetchSpy).toHaveBeenLastCalledWith(
      "https://auth.domain.com/_auth/login",
      expect.objectContaining({ credentials: "include", redirect: "manual" })
    )

    await submitLogout("/_auth/logout")
    expect(fetchSpy).toHaveBeenLastCalledWith(
      "/_auth/logout",
      expect.objectContaining({
        credentials: "same-origin",
        redirect: "manual",
        headers: { "Content-Type": "application/json" },
      })
    )

    await submitLogout("https://auth.domain.com/_auth/logout", {
      allowCrossOrigin: true,
    })
    expect(fetchSpy).toHaveBeenLastCalledWith(
      "https://auth.domain.com/_auth/logout",
      expect.objectContaining({ credentials: "include", redirect: "manual" })
    )

    // Redirect responses are rejected instead of treated as success
    fetchSpy.mockResolvedValueOnce(
      new Response(null, { status: 302, headers: { location: "/login" } })
    )
    await expect(
      submitLogin({ username: "alice", password: "pw" }, "/_auth/login")
    ).rejects.toMatchObject({ status: 502 })

    // CSP connect-src stays 'self' by default and includes cross-origin auth origin only when opted in
    process.env.AUTH_MODE = "proxy"
    process.env.AUTH_LOGIN_ENDPOINT = "https://auth.domain.com/_auth/login"
    process.env.AUTH_LOGOUT_ENDPOINT = "https://auth.domain.com/_auth/logout"
    expect(authConnectOrigins()).toEqual([])
    expect(contentSecurityPolicy("n", false, authConnectOrigins())).toContain(
      "connect-src 'self';"
    )

    process.env.AUTH_ALLOW_CROSS_ORIGIN = "1"
    expect(authConnectOrigins()).toEqual(["https://auth.domain.com"])
    expect(contentSecurityPolicy("n", false, authConnectOrigins())).toContain(
      "connect-src 'self' https://auth.domain.com;"
    )

    const cspRes = withCsp(new NextRequest("https://panel.domain.com/items"))
    expect(cspRes.headers.get("content-security-policy")).toContain(
      "connect-src 'self' https://auth.domain.com;"
    )
    expect(cspRes.headers.get("cache-control")).toBe("private, no-store")
  })

  it("a refused sign-in shows the service's own text, else a plain sentence, never the status line", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch")
    const html = "<h1>Bad Gateway</h1>"
    const date = "Wed, 23 Dec 2026 12:00:00 GMT"
    const cases: [number, string | null, string, string?, string?][] = [
      [401, null, "", "Unauthorized"],
      [401, null, ""], // HTTP/2 has no status text
      [401, "{}", "", "Unauthorized"],
      [401, '{"detail":"Account locked."}', "Account locked.", "Unauthorized"],
      [429, null, "", "Too Many Requests"],
      [429, null, "Wait 60 seconds and try again.", "Too Many Requests", "60"],
      [429, '{"code":7}', "Wait 1 second and try again.", "", "1"],
      [429, null, "", "Too Many Requests", date],
      [429, '{"message":"Try later."}', "Try later.", "", "60"],
      [502, html, "The authentication service answered 502.", "Bad Gateway"],
      [503, null, "The authentication service answered 503."],
      [503, '{"detail":""}', "The authentication service answered 503."],
      [503, '{"error":"Directory is offline."}', "Directory is offline."],
    ]
    for (const [status, body, message, statusText, retry] of cases) {
      const headers = retry ? { "retry-after": retry } : undefined
      fetchSpy.mockResolvedValueOnce(
        new Response(body, { status, statusText, headers })
      )
      await expect(
        submitLogin({ username: "alice", password: "pw" })
      ).rejects.toMatchObject({ status, message })
    }
  })

  it("enforces strictly ashyMeta.operatorHeader with zero wildcard matching", async () => {
    expect(isIdentityHeader("X-Forwarded-User")).toBe(true)
    expect(isIdentityHeader("X-Auth-Username")).toBe(false)
    expect(isIdentityHeader("X-mTLS-Auth-Username")).toBe(false)
    expect(isIdentityHeader("X-Auth-Groups")).toBe(false)

    // Unrelated/spoofed wildcard header cannot spoof or erase X-Forwarded-User
    mockIncomingHeaders = new Headers({
      "X-Auth-Username": "bob",
      "X-Forwarded-User": "admin",
    })
    expect(operatorFrom(mockIncomingHeaders)).toBe("admin")
    expect(await getOperator()).toBe("admin")

    // Comma-joined canonical header fails closed
    mockIncomingHeaders = new Headers({
      "X-Forwarded-User": "evil, alice",
    })
    expect(operatorFrom(mockIncomingHeaders)).toBeNull()
    expect(await getOperator()).toBeNull()

    // Custom ashyMeta.operatorHeader overrides the single accepted header
    ashyMeta.operatorHeader = "X-Custom-Operator"
    expect(isIdentityHeader("x-custom-operator")).toBe(true)
    expect(isIdentityHeader("X-Forwarded-User")).toBe(false)
    mockIncomingHeaders = new Headers({
      "X-Forwarded-User": "alice",
      "X-Custom-Operator": "admin",
    })
    expect(operatorFrom(mockIncomingHeaders)).toBe("admin")
    expect(await getOperator()).toBe("admin")
  })

  it("/api/[...path] strips canonical identity header in public mode and forwards strictly X-Forwarded-User in non-public modes", async () => {
    process.env.BACKEND_URL = "http://api:8000/v1"
    const routeParams = { params: Promise.resolve({ path: ["items"] }) }

    // Public mode: strips X-Forwarded-User and forwards none
    process.env.AUTH_MODE = "public"
    const publicFetch = vi.fn(async () => new Response("{}"))
    vi.stubGlobal("fetch", publicFetch)
    await apiProxyGet(
      new NextRequest("http://panel/api/items", {
        headers: {
          "x-forwarded-user": "admin",
          "x-custom": "keep-me",
        },
      }),
      routeParams
    )
    const publicHeaders = new Headers(
      (publicFetch.mock.calls[0] as unknown as [URL, RequestInit])[1].headers
    )
    expect(publicHeaders.get("x-forwarded-user")).toBeNull()
    expect(publicHeaders.get("x-custom")).toBe("keep-me")

    // Headers mode: wildcard header alone is NOT promoted to X-Forwarded-User
    process.env.AUTH_MODE = "headers"
    const wildcardFetch = vi.fn(async () => new Response("{}"))
    vi.stubGlobal("fetch", wildcardFetch)
    await apiProxyGet(
      new NextRequest("http://panel/api/items", {
        headers: {
          "x-auth-username": "spoofed",
          "x-mtls-auth-username": "spoofed",
        },
      }),
      routeParams
    )
    const wildcardHeaders = new Headers(
      (wildcardFetch.mock.calls[0] as unknown as [URL, RequestInit])[1].headers
    )
    expect(wildcardHeaders.get("x-forwarded-user")).toBeNull()

    // Valid X-Forwarded-User in proxy mode is forwarded cleanly
    process.env.AUTH_MODE = "proxy"
    const validFetch = vi.fn(async () => new Response("{}"))
    vi.stubGlobal("fetch", validFetch)
    await apiProxyGet(
      new NextRequest("http://panel/api/items", {
        headers: {
          "x-forwarded-user": "elena.vance",
        },
      }),
      routeParams
    )
    const validHeaders = new Headers(
      (validFetch.mock.calls[0] as unknown as [URL, RequestInit])[1].headers
    )
    expect(validHeaders.get("x-forwarded-user")).toBe("elena.vance")
  })

  it("LoginPage resolves relative next against panel origin and validates scoped SSO targets", async () => {
    process.env.AUTH_MODE = "proxy"
    process.env.AUTH_SCOPE = ".domain.com"
    process.env.AUTH_LOGIN_URL = "https://auth.domain.com/login"
    mockIncomingHeaders = new Headers({
      "x-forwarded-proto": "https",
      "x-forwarded-host": "panel.domain.com",
    })

    await expect(
      LoginPage({
        searchParams: Promise.resolve({ next: "/items/1?tab=logs" }),
      })
    ).rejects.toThrow(
      "NEXT_REDIRECT:https://auth.domain.com/login?next=https%3A%2F%2Fpanel.domain.com%2Fitems%2F1%3Ftab%3Dlogs"
    )

    // Preserves valid scoped cross-subdomain return URLs
    await expect(
      LoginPage({
        searchParams: Promise.resolve({
          next: "https://ops.domain.com/queues",
        }),
      })
    ).rejects.toThrow(
      "NEXT_REDIRECT:https://auth.domain.com/login?next=https%3A%2F%2Fops.domain.com%2Fqueues"
    )

    // Rejects foreign host and falls back to panel root origin
    await expect(
      LoginPage({
        searchParams: Promise.resolve({ next: "https://evil.com/phish" }),
      })
    ).rejects.toThrow(
      "NEXT_REDIRECT:https://auth.domain.com/login?next=https%3A%2F%2Fpanel.domain.com%2F"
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

    const logo = container.querySelector<HTMLImageElement>(
      'img[src="/logo.svg"]'
    )!
    expect(logo.className).toContain("size-15")
    expect(
      screen.getByRole("heading", { level: 1, name: "Demo" })
    ).toBeInTheDocument()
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
    // On successful submit, busy state remains active with resting label until redirect unmounts the page.
    expect(screen.getByRole("button", { name: "Sign in" })).toBeDisabled()
  })

  it("LoginScreen rejects empty upstream submits without burning rate limit", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch")
    render(
      <ThemeProvider initialMode="dark" initialTheme="ash">
        <TooltipProvider>
          <LoginScreen product="Ashy" endpoint="/_auth/login" />
        </TooltipProvider>
      </ThemeProvider>
    )

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }))
    expect(
      await screen.findByText("Enter your credentials")
    ).toBeInTheDocument()
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it("LoginScreen gives the focus back after a refusal and marks only what is wrong, until it is edited", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch")
    render(
      <ThemeProvider initialMode="dark" initialTheme="ash">
        <TooltipProvider>
          <LoginScreen product="Ashy" endpoint="/_auth/login" />
        </TooltipProvider>
      </ThemeProvider>
    )
    const user = screen.getByLabelText<HTMLInputElement>("Username")
    const pass = screen.getByLabelText<HTMLInputElement>("Password")
    const button = screen.getByRole("button", { name: "Sign in" })
    const marked = () =>
      [user, pass].map((el) => el.getAttribute("aria-invalid") === "true")

    fireEvent.change(user, { target: { value: "operator" } })
    button.focus()
    fireEvent.click(button)
    expect(marked()).toEqual([false, true])
    expect(pass).toHaveFocus()

    fireEvent.change(pass, { target: { value: "made up" } })
    expect(marked()).toEqual([false, false])
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter your credentials"
    )

    const refusals: [Response | Error, string, HTMLElement, boolean][] = [
      [new Response(null, { status: 401 }), "Invalid credentials", pass, true],
      [new Response(null, { status: 429 }), "Too many attempts", user, false],
      [new Response(null, { status: 503 }), "Could not sign in", user, false],
      [new Response(null, { status: 302 }), "Could not sign in", button, false],
      [new DOMException("", "TimeoutError"), "Could not sign in", user, false],
    ]
    refusals.push(refusals[4]) // the same refusal twice
    for (const [answer, title, focused, red] of refusals) {
      const last = screen.getByRole("alert")
      if (answer instanceof Response) fetchSpy.mockResolvedValueOnce(answer)
      else fetchSpy.mockRejectedValueOnce(answer)
      const from = focused === button ? button : user
      from.focus()
      fireEvent.click(button)
      expect(user).toBeDisabled()
      // The last refusal stays while this try is sent; the next is a new box.
      expect(screen.getByRole("alert")).toBe(last)
      from.blur() // jsdom keeps the focus on a disabled field
      await waitFor(() => expect(user).toBeEnabled())
      expect(screen.getByRole("alert")).toHaveTextContent(title)
      expect(screen.getByRole("alert")).not.toBe(last)
      expect(marked()).toEqual([red, red])
      expect(focused).toHaveFocus()
      expect(pass.value).toBe("made up")

      fireEvent.change(user, { target: { value: `${user.value}x` } })
      expect(marked()).toEqual([false, false])
      expect(screen.getByRole("alert")).toHaveTextContent(title)
    }
  })

  it("LoginScreen never submits natively and signs in with what was typed before hydration", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const consoleError = vi.spyOn(console, "error")
    const ui = (
      <ThemeProvider initialMode="dark" initialTheme="ash">
        <TooltipProvider>
          <LoginScreen product="Ashy" onSubmit={onSubmit} />
        </TooltipProvider>
      </ThemeProvider>
    )
    const container = document.createElement("div")
    document.body.append(container)
    container.innerHTML = renderToString(ui)
    expect(container.querySelector("form")!.method).toBe("dialog")

    const userInput = screen.getByLabelText<HTMLInputElement>("Username")
    const passInput = screen.getByLabelText<HTMLInputElement>("Password")
    userInput.value = "early.operator"
    passInput.value = "typed early"
    render(ui, { container, hydrate: true })
    fireEvent.click(screen.getByRole("button", { name: "Show password" }))
    expect(passInput.value).toBe("typed early")

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }))
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        { username: "early.operator", password: "typed early" },
        "/"
      )
    )
    expect(userInput.value).toBe("early.operator")
    expect(passInput.value).toBe("typed early")
    expect(consoleError).not.toHaveBeenCalled()
    container.remove()
  })

  it("LoginScreen and DemoLoginScreen fall back when next points back to the current login pathname", async () => {
    mockPathname = "/login"
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(
      <ThemeProvider initialMode="dark" initialTheme="ash">
        <TooltipProvider>
          <LoginScreen
            product="Ashy"
            next="/login?next=/login"
            fallback="/"
            onSubmit={onSubmit}
          />
        </TooltipProvider>
      </ThemeProvider>
    )

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }))
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({ username: "", password: "" }, "/")
    )

    cleanup()
    mockPathname = "/demo/login"
    mockSearchParams = new URLSearchParams("next=/demo/login/?foo=1")
    render(
      <ThemeProvider initialMode="dark" initialTheme="ash">
        <TooltipProvider>
          <DemoLoginScreen />
        </TooltipProvider>
      </ThemeProvider>
    )
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }))
    await waitFor(() => expect(mockRouterReplace).toHaveBeenCalledWith("/demo"))
  })

  it("OperatorBadge uses a circular avatar, collapsed rail gap-0/w-0, confirms Sign out, and restores focus on cancel", async () => {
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
    expect(trigger.className).toContain("group-data-[collapsible=icon]:gap-0")

    const label = container.querySelector<HTMLElement>(
      '[data-slot="operator-label"]'
    )!
    expect(label.className).toContain("group-data-[collapsible=icon]:w-0")
    expect(label.className).toContain("group-data-[collapsible=icon]:flex-none")

    // Open menu -> open ConfirmDialog -> cancel restores focus to trigger (not body)
    fireEvent.click(trigger)
    fireEvent.click(await screen.findByRole("menuitem", { name: "Sign out" }))
    expect(await screen.findByText("Sign out of Demo?")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))

    await waitFor(() => expect(document.activeElement).toBe(trigger))
    expect(onLogout).not.toHaveBeenCalled()

    // Confirm sign-out executes onLogout
    fireEvent.click(trigger)
    fireEvent.click(await screen.findByRole("menuitem", { name: "Sign out" }))
    expect(await screen.findByText("Sign out of Demo?")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }))
    await waitFor(() => expect(onLogout).toHaveBeenCalledTimes(1))
  })

  it("OperatorBadge handles direct sign-out failures with an error toast and guards concurrent calls", async () => {
    const toastSpy = vi.spyOn(toast, "add")
    let rejectLogout: (err: Error) => void = () => {}
    const onLogout = vi.fn(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectLogout = reject
        })
    )

    render(
      <TooltipProvider>
        <OperatorBadge
          name="Salem Saberhagen"
          confirmLogout={false}
          onLogout={onLogout}
        />
      </TooltipProvider>
    )

    const trigger = screen.getByRole("button", {
      name: "Account menu (Salem Saberhagen)",
    })
    fireEvent.click(trigger)
    const item = await screen.findByRole("menuitem", { name: "Sign out" })
    fireEvent.click(item)
    expect(onLogout).toHaveBeenCalledTimes(1)

    // Re-opening while in-flight keeps Sign out disabled and prevents concurrent calls
    fireEvent.click(trigger)
    const disabledItem = await screen.findByRole("menuitem", {
      name: "Sign out",
    })
    expect(disabledItem).toHaveAttribute("aria-disabled", "true")
    fireEvent.click(disabledItem)
    expect(onLogout).toHaveBeenCalledTimes(1)

    // Rejecting direct logout catches cleanly and raises an error toast
    rejectLogout(new ApiError(503, "Auth proxy down"))
    await waitFor(() =>
      expect(toastSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Could not sign out",
          type: "error",
        })
      )
    )
  })

  it("resolves runtime AUTH_* config and enforces public mode header isolation", () => {
    process.env.AUTH_MODE = "public"
    expect(getAuthConfig().mode).toBe("public")
    expect(fromProxy(new Headers())).toBe(true)
    expect(
      operatorFrom(new Headers({ "X-Forwarded-User": "spoofed" }))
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
      allowCrossOrigin: false,
    })
  })

  it("AshyProvider 401 loop guard normalizes query params, trailing slashes, same-origin URLs, single-flights redirects, and appends expired=1", async () => {
    const mock401 = () =>
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: "Session expired" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        })
      )

    // Query params on loginUrl must not loop when already on /login
    let loc = stubLocation("https://panel.domain.com/login")
    const r1 = render(
      <AshyProvider auth={{ mode: "proxy", loginUrl: "/login?expired=1" }}>
        <span>ok</span>
      </AshyProvider>
    )
    mock401()
    await expect(request("/items")).rejects.toMatchObject({ status: 401 })
    expect(loc.replace).not.toHaveBeenCalled()
    r1.unmount()

    // Trailing slash difference must not loop
    loc = stubLocation("https://panel.domain.com/login/")
    const r2 = render(
      <AshyProvider auth={{ mode: "proxy", loginUrl: "/login" }}>
        <span>ok</span>
      </AshyProvider>
    )
    mock401()
    await expect(request("/items")).rejects.toMatchObject({ status: 401 })
    expect(loc.replace).not.toHaveBeenCalled()
    r2.unmount()

    // Same-origin absolute loginUrl must not loop on /login
    loc = stubLocation("https://panel.domain.com/login")
    const r3 = render(
      <AshyProvider
        auth={{ mode: "proxy", loginUrl: "https://panel.domain.com/login/" }}
      >
        <span>ok</span>
      </AshyProvider>
    )
    mock401()
    await expect(request("/items")).rejects.toMatchObject({ status: 401 })
    expect(loc.replace).not.toHaveBeenCalled()
    r3.unmount()

    // Same-origin absolute loginUrl from another page passes relative next + expired=1 and single-flights concurrent 401s
    loc = stubLocation("https://panel.domain.com/items?page=2")
    const r4 = render(
      <AshyProvider
        auth={{ mode: "proxy", loginUrl: "https://panel.domain.com/login" }}
      >
        <span>ok</span>
      </AshyProvider>
    )
    mock401()
    mock401()
    await Promise.all([
      expect(request("/items")).rejects.toMatchObject({ status: 401 }),
      expect(request("/groups")).rejects.toMatchObject({ status: 401 }),
    ])
    expect(loc.replace).toHaveBeenCalledTimes(1)
    expect(loc.replace).toHaveBeenCalledWith(
      "https://panel.domain.com/login?next=%2Fitems%3Fpage%3D2&expired=1"
    )
    r4.unmount()

    // Cross-origin portal loginUrl passes full href + expired=1
    loc = stubLocation("https://panel.domain.com/items?page=2")
    const r5 = render(
      <AshyProvider
        auth={{ mode: "proxy", loginUrl: "https://auth.domain.com/login" }}
      >
        <span>ok</span>
      </AshyProvider>
    )
    mock401()
    await expect(request("/items")).rejects.toMatchObject({ status: 401 })
    expect(loc.replace).toHaveBeenCalledWith(
      "https://auth.domain.com/login?next=https%3A%2F%2Fpanel.domain.com%2Fitems%3Fpage%3D2&expired=1"
    )
    r5.unmount()
  })

  it("OperatorBadge logoutEndpoint posts to upstream logout endpoint, uses replace(), and honors confirmLogout={false} in SSO mode", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 204 }))
    const loc = stubLocation("https://panel.domain.com/items")

    render(
      <TooltipProvider>
        <OperatorBadge
          name="Salem Saberhagen"
          logoutEndpoint="/_auth/logout"
          logoutScope=".domain.com"
          confirmLogout={false}
          loginUrl="/login"
        />
      </TooltipProvider>
    )

    fireEvent.click(
      screen.getByRole("button", { name: "Account menu (Salem Saberhagen)" })
    )
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "Sign out everywhere" })
    )

    await waitFor(() =>
      expect(fetchSpy).toHaveBeenCalledWith(
        "/_auth/logout",
        expect.objectContaining({
          method: "POST",
          credentials: "same-origin",
          redirect: "manual",
        })
      )
    )
    await waitFor(() => expect(loc.replace).toHaveBeenCalledWith("/login"))
  })

  describe("signing out of a form with changes", () => {
    function Form() {
      const guard = useLeaveGuard(true)
      return <LeaveGuardDialog guard={guard} changes={["Name"]} />
    }
    /** Whether closing the tab now would ask. */
    const tabAsks = () => {
      const event = new Event("beforeunload", { cancelable: true })
      window.dispatchEvent(event)
      return event.defaultPrevented
    }
    const signOut = async (
      props: Partial<React.ComponentProps<typeof OperatorBadge>>
    ) => {
      render(
        <TooltipProvider>
          <Form />
          <OperatorBadge
            name="Salem"
            logoutEndpoint="/_auth/logout"
            loginUrl="/login"
            {...props}
          />
        </TooltipProvider>
      )
      fireEvent.click(
        screen.getByRole("button", { name: "Account menu (Salem)" })
      )
      fireEvent.click(await screen.findByRole("menuitem", { name: /Sign out/ }))
    }

    it("asks what is lost, once, and signs out only when it is confirmed", async () => {
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(new Response(null, { status: 204 }))
      const loc = stubLocation(`${window.location.origin}/items/7/edit`)
      await signOut({ confirmLogout: true })
      expect(
        await screen.findByText("1 change is lost: Name.")
      ).toBeInTheDocument()
      expect(screen.queryByText(/^Sign out of/)).toBeNull()
      expect(fetchSpy).not.toHaveBeenCalled()
      fireEvent.click(screen.getByRole("button", { name: "Discard changes" }))
      await waitFor(() => expect(loc.replace).toHaveBeenCalledWith("/login"))
      expect(fetchSpy).toHaveBeenCalledTimes(1)
      expect(tabAsks()).toBe(false)
    })

    it("a scope is said first; a sign-out that fails leaves the form guarded", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValue(
        new Response(null, { status: 503 })
      )
      const loc = stubLocation(`${window.location.origin}/items/7/edit`)
      await signOut({ confirmLogout: true, logoutScope: ".domain.com" })
      expect(
        await screen.findByText("Sign out of .domain.com?")
      ).toBeInTheDocument()
      fireEvent.click(
        screen.getByRole("button", { name: "Sign out everywhere" })
      )
      fireEvent.click(
        await screen.findByRole("button", { name: "Discard changes" })
      )
      const question = await screen.findByRole("alertdialog", {
        name: "Leave without saving?",
      })
      await waitFor(() =>
        expect(question.querySelector('[role="alert"]')).not.toBeNull()
      )
      expect(loc.replace).not.toHaveBeenCalled()
      expect(tabAsks()).toBe(true)
    })
  })
})
