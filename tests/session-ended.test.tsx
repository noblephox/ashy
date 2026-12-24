import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("next/navigation", () => ({
  usePathname: () => "/items/1/edit",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}))

import { AshyProvider } from "@/components/kit/ashy-context"
import { FormBar } from "@/components/kit/form-bar"
import { DialogError, useFormErrors } from "@/components/kit/form-errors"
import { useLeaveGuard } from "@/components/kit/leave-guard"
import {
  ApiError,
  describeError,
  request,
  setUnauthorizedHandler,
} from "@/lib/api"
import { signInAgainUrl } from "@/lib/auth"

const ORIGIN = window.location.origin

type Auth = React.ComponentProps<typeof AshyProvider>["auth"]

/** A form with changes (or none) whose save goes to the backend. */
function Form({ dirty }: { dirty: boolean }) {
  useLeaveGuard(dirty)
  const { otherErrors, fail } = useFormErrors([])
  return (
    <form method="dialog">
      <FormBar errors={otherErrors}>
        <button
          type="button"
          onClick={() => request("/items/1", { method: "PATCH" }).catch(fail)}
        >
          Save
        </button>
      </FormBar>
      <DialogError errors={otherErrors} />
    </form>
  )
}

async function save(auth: Auth, dirty: boolean, body = "{}") {
  const loc = {
    href: `${ORIGIN}/items/1/edit`,
    origin: ORIGIN,
    pathname: "/items/1/edit",
    search: "",
    replace: vi.fn(),
    reload: vi.fn(),
  }
  vi.stubGlobal("location", loc)
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(body, { status: 401 }))
  )
  render(
    <AshyProvider auth={auth}>
      <Form dirty={dirty} />
    </AshyProvider>
  )
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
  })
  return {
    left: loc.replace.mock.calls.length + loc.reload.mock.calls.length,
    links: screen
      .queryAllByText("Sign in")
      .map((el) => el.closest("a")?.getAttribute("href")),
  }
}

describe("signed out in the middle of an edit", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    setUnauthorizedHandler(null)
    window.sessionStorage.clear()
  })
  const SENTENCE = "Your session has ended. Sign in again, then save."

  it("proxy mode: a form with changes stays, and the bar and the dialog lead to the sign-in", async () => {
    const { left, links } = await save(
      { mode: "proxy", loginUrl: "/login" },
      true,
      '{"detail":"Authentication required."}'
    )
    expect(left).toBe(0)
    expect(screen.getAllByText(SENTENCE)).toHaveLength(2)
    expect(links).toEqual(["/login?expired=1", "/login?expired=1"])
    for (const el of screen.getAllByText("Sign in")) {
      expect(el.closest("a")).toHaveAttribute("target", "_blank")
      expect(el.closest("a")).toHaveAttribute("rel", "noopener noreferrer")
    }
  })

  it("an SSO session: the same, through the panel's start page", async () => {
    const auth = { mode: "headers", loginUrl: "/login", method: "sso" } as const
    const { left, links } = await save(auth, true)
    expect(left).toBe(0)
    expect(links[0]).toBe(`${ORIGIN}/`)
  })

  it("nothing typed: the panel goes to the sign-in, as before", async () => {
    const { left } = await save({ mode: "proxy", loginUrl: "/login" }, false)
    expect(left).toBe(1)
  })

  it("plain headers mode: the sentence alone, and a backend's own words stay", async () => {
    const { left, links } = await save(
      { mode: "headers", loginUrl: "/login" },
      true
    )
    expect(left).toBe(0)
    expect(links).toEqual([])
    expect(screen.getAllByText(SENTENCE)).toHaveLength(2)
    expect(describeError(new ApiError(401, "Wrong passphrase"))).toBe(
      "Wrong passphrase"
    )
  })

  it("only a portal elsewhere is told where to come back to", () => {
    const home = "https://panel.example.com/"
    const at = (loginUrl: string) =>
      signInAgainUrl({ mode: "proxy", loginUrl }, home)
    expect(at("https://auth.example.com/login")).toBe(
      "https://auth.example.com/login?next=https%3A%2F%2Fpanel.example.com%2F&expired=1"
    )
    expect(at("javascript:alert(1)")).toBe("/login?expired=1")
    expect(signInAgainUrl({ mode: "public", loginUrl: "/login" }, home)).toBe(
      null
    )
  })
})
