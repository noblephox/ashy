import { afterEach, describe, expect, it, vi } from "vitest"

import { fromProxy, operatorFrom, sameOriginWrite } from "@/lib/proxy-trust"

const h = (init: Record<string, string>) => new Headers(init)

describe("sameOriginWrite (S1, CSRF)", () => {
  it("lets reads through from anywhere", () => {
    expect(sameOriginWrite("GET", h({ "sec-fetch-site": "cross-site" }))).toBe(
      true
    )
    expect(sameOriginWrite("HEAD", h({ "sec-fetch-site": "cross-site" }))).toBe(
      true
    )
  })

  it("refuses a cross-site or same-site write, allows same-origin", () => {
    expect(sameOriginWrite("POST", h({ "sec-fetch-site": "cross-site" }))).toBe(
      false
    )
    expect(sameOriginWrite("POST", h({ "sec-fetch-site": "same-site" }))).toBe(
      false
    )
    expect(
      sameOriginWrite("DELETE", h({ "sec-fetch-site": "same-origin" }))
    ).toBe(true)
  })

  it("falls back to Origin against the forwarded host", () => {
    const host = { "x-forwarded-host": "panel.example.dev" }
    expect(
      sameOriginWrite(
        "POST",
        h({ ...host, origin: "https://panel.example.dev" })
      )
    ).toBe(true)
    expect(
      sameOriginWrite("POST", h({ ...host, origin: "https://evil.example" }))
    ).toBe(false)
    expect(sameOriginWrite("POST", h({ ...host, origin: "null" }))).toBe(false)
    expect(
      sameOriginWrite("POST", h({ ...host, origin: "ftp://panel.example.dev" }))
    ).toBe(false)
  })

  it("checks scheme against x-forwarded-proto when present", () => {
    const base = {
      "x-forwarded-host": "panel.example.dev",
      "x-forwarded-proto": "https",
    }
    expect(
      sameOriginWrite(
        "POST",
        h({ ...base, origin: "https://panel.example.dev" }),
        "http://127.0.0.1:3000/api/items"
      )
    ).toBe(true)
    expect(
      sameOriginWrite(
        "POST",
        h({ ...base, origin: "http://panel.example.dev" }),
        "http://127.0.0.1:3000/api/items"
      )
    ).toBe(false)
    expect(
      sameOriginWrite(
        "POST",
        h({
          "x-forwarded-host": "panel.example.dev",
          "x-forwarded-proto": "https, http",
          origin: "https://panel.example.dev",
        })
      )
    ).toBe(true)
    expect(
      sameOriginWrite(
        "POST",
        h({
          "x-forwarded-host": "panel.example.dev",
          "x-forwarded-proto": "http",
          origin: "http://panel.example.dev",
        })
      )
    ).toBe(true)
    expect(
      sameOriginWrite(
        "POST",
        h({
          "x-forwarded-host": "panel.example.dev",
          "x-forwarded-proto": "http",
          origin: "https://panel.example.dev",
        })
      )
    ).toBe(false)
  })

  it("falls back to request URL protocol when x-forwarded-proto is absent", () => {
    const host = { host: "panel.example.dev" }
    expect(
      sameOriginWrite(
        "POST",
        h({ ...host, origin: "https://panel.example.dev" }),
        "https://panel.example.dev/api/items"
      )
    ).toBe(true)
    expect(
      sameOriginWrite(
        "POST",
        h({ ...host, origin: "http://panel.example.dev" }),
        "https://panel.example.dev/api/items"
      )
    ).toBe(false)
    expect(
      sameOriginWrite(
        "POST",
        h({ ...host, origin: "http://panel.example.dev" }),
        "http://panel.example.dev/api/items"
      )
    ).toBe(true)
    expect(
      sameOriginWrite(
        "POST",
        h({ ...host, origin: "https://panel.example.dev" }),
        "http://panel.example.dev/api/items"
      )
    ).toBe(false)
  })

  it("lets a non-browser client (no Origin, no Sec-Fetch-Site) through", () => {
    expect(sameOriginWrite("POST", h({}))).toBe(true)
    expect(
      sameOriginWrite("POST", h({}), "https://panel.example.dev/api/items")
    ).toBe(true)
  })
})

describe("fromProxy and operatorFrom (S3)", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it("trusts requests in development when no secret is configured and warns", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    vi.stubEnv("NODE_ENV", "development")
    vi.stubEnv("PROXY_SECRET", "")
    expect(fromProxy(h({}))).toBe(true)
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it("fails CLOSED in production when PROXY_SECRET is unset", () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {})
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("PROXY_SECRET", "")
    vi.stubEnv("ALLOW_UNAUTHENTICATED_PROXY", "")
    expect(fromProxy(h({}))).toBe(false)
    expect(
      operatorFrom(h({ "x-client-identity": "alice" }), "x-client-identity")
    ).toBeNull()
    expect(err).toHaveBeenCalledTimes(1)
  })

  it("allows unauthenticated proxy in production only with explicit opt-out", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("PROXY_SECRET", "")
    vi.stubEnv("ALLOW_UNAUTHENTICATED_PROXY", "1")
    expect(fromProxy(h({}))).toBe(true)
    expect(
      operatorFrom(h({ "x-client-identity": "alice" }), "x-client-identity")
    ).toBe("alice")
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it("needs the exact secret when one is configured", () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("PROXY_SECRET", "s3cret-value")
    expect(fromProxy(h({}))).toBe(false)
    expect(fromProxy(h({ "x-proxy-secret": "wrong" }))).toBe(false)
    expect(fromProxy(h({ "x-proxy-secret": "s3cret-value" }))).toBe(true)
  })

  it("ignores the identity header without the secret, and refuses a joined value", () => {
    vi.stubEnv("PROXY_SECRET", "s3cret-value")
    const id = { "x-client-identity": "alice" }
    expect(operatorFrom(h(id), "x-client-identity")).toBeNull()
    const ok = { ...id, "x-proxy-secret": "s3cret-value" }
    expect(operatorFrom(h(ok), "x-client-identity")).toBe("alice")
    expect(
      operatorFrom(
        h({ ...ok, "x-client-identity": "evil, alice" }),
        "x-client-identity"
      )
    ).toBeNull()
  })
})
