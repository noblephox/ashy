import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const routerRefresh = vi.fn()
let currentPathname = "/demo/policies/pol-eu-payments"

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
    refresh: routerRefresh,
  }),
  usePathname: () => currentPathname,
  useSearchParams: () => new URLSearchParams(),
}))

import { GroupDetailScreen } from "@/app/demo/(ashy)/_components/group-detail-screen"
import { GroupFormScreen } from "@/app/demo/(ashy)/_components/group-form-screen"
import { PolicyDetailScreen } from "@/app/demo/(ashy)/_components/policy-detail-screen"
import { fleetApi } from "@/app/demo/_lib/fleet-api"
import {
  getGroup,
  getPolicy,
  listPolicies,
  resetFleetStore,
  triggerGroupReEval,
  updateGroup,
  updatePolicyEntry,
} from "@/app/demo/_lib/fleet-store"
import { DateTimeField } from "@/components/kit/date-field"
import { Facts } from "@/components/kit/facts"
import { FormBar } from "@/components/kit/form-bar"
import { LinkButton } from "@/components/kit/link-button"
import { NavTrailRecorder } from "@/components/kit/nav-trail"
import { OverflowList } from "@/components/kit/overflow-list"
import { PageFrame } from "@/components/kit/page-frame"
import { FigureLine } from "@/components/kit/stat"
import { PageSkeleton } from "@/components/kit/states"
import { request } from "@/lib/api"

beforeEach(() => {
  resetFleetStore()
  routerRefresh.mockReset()
  currentPathname = "/demo/policies/pol-eu-payments"
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  resetFleetStore()
})

describe("S5-1-1: Re-evaluate preserves Paused status and blocks Expired groups", () => {
  it("preserves paused status, rejects expired with 409, and completes evaluating -> active", () => {
    const pausedRes = triggerGroupReEval("grp-legacy-replay", "tester")
    expect(pausedRes.ok).toBe(true)
    if (pausedRes.ok) {
      expect(pausedRes.group.status).toBe("paused")
      expect(pausedRes.group.reEvalJob.status).toBe("done")
    }

    const expiredRes = triggerGroupReEval("grp-black-friday", "tester")
    expect(expiredRes.ok).toBe(false)
    if (!expiredRes.ok) expect(expiredRes.status).toBe(409)
    expect(getGroup("grp-black-friday")?.status).toBe("expired")

    const evalRes = triggerGroupReEval("grp-canary-shadow", "tester")
    expect(evalRes.ok).toBe(true)
    if (evalRes.ok) expect(evalRes.group.status).toBe("active")
  })

  it("disables Re-evaluate on an expired group and enables it on a paused group", () => {
    const expired = getGroup("grp-black-friday")!
    const reEvalSpy = vi.spyOn(fleetApi, "reEvalGroup")
    const { rerender } = render(<GroupDetailScreen initial={expired} />)
    const reevalBtn = screen.getByRole("button", { name: "Re-evaluate" })
    const resumeBtn = screen.getByRole("button", { name: "Resume" })
    expect(reevalBtn).toHaveAttribute("aria-disabled", "true")
    expect(resumeBtn).toHaveAttribute("aria-disabled", "true")
    fireEvent.click(reevalBtn)
    expect(reEvalSpy).not.toHaveBeenCalled()

    const paused = getGroup("grp-legacy-replay")!
    rerender(<GroupDetailScreen initial={paused} />)
    expect(
      screen.getByRole("button", { name: "Re-evaluate" })
    ).not.toHaveAttribute("aria-disabled", "true")
  })
})

describe("S5-1-2: updatePolicyEntry returns current attached groups", () => {
  it("reflects moved groups immediately after overriding a check", () => {
    const moved = updateGroup(
      "grp-billing-close",
      { policyId: "pol-base" },
      "tester"
    )
    expect(moved.ok).toBe(true)

    const updated = updatePolicyEntry(
      "pol-eu-payments",
      "error_rate",
      { mode: "warn", warnThreshold: 0.4, criticalThreshold: 1.0 },
      "tester"
    )
    expect(updated).not.toBeNull()
    expect(updated!.groupIds).toEqual(["grp-eu-payments"])
    expect(updated!.groupNames).toEqual(["EU Tier-1 Payments"])
  })
})

describe("S5-1-3: OverflowList fills FigureLine/Facts cell width without shrink-to-fit collapse", () => {
  it("gives non-string FigureLine values full width and puts w-full on OverflowList", () => {
    const { container } = render(
      <Facts
        items={[
          {
            label: "Attached groups",
            value: (
              <OverflowList noun="groups" lines={1}>
                <LinkButton key="a" href="/demo/groups/a" size="xs">
                  EU Tier-1 Payments
                </LinkButton>
                <LinkButton key="b" href="/demo/groups/b" size="xs">
                  Month-End Billing Close
                </LinkButton>
              </OverflowList>
            ),
          },
        ]}
      />
    )
    const wrap = container.querySelector('[data-slot="overflow-wrap"]')!
    expect(wrap).toHaveClass("w-full")
    expect(wrap.parentElement).toHaveClass("w-full")

    const { container: withNote } = render(
      <FigureLine
        value={
          <OverflowList noun="groups" lines={1}>
            <LinkButton key="a" href="/demo/groups/a" size="xs">
              Alpha
            </LinkButton>
          </OverflowList>
        }
        note="hint"
      />
    )
    const wrapWithNote = withNote.querySelector('[data-slot="overflow-wrap"]')!
    expect(wrapWithNote.parentElement).toHaveClass(
      "has-[[data-slot=overflow-wrap]]:flex-1"
    )
  })
})

describe("S5-1-4: PolicyDetailScreen exposes mobile Sort selector below 640px", () => {
  it("renders the Sort pill beside Select on phone viewports", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: !query.includes("min-width"),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    const policy = getPolicy("pol-eu-payments")!
    const { container } = render(<PolicyDetailScreen initial={policy} />)
    const strip = container.querySelector(
      '[data-slot="table-mobile-controls"]'
    ) as HTMLElement
    expect(strip).not.toBeNull()
    expect(within(strip).getByRole("button", { name: /^Sort/ })).toBeInTheDocument()
    expect(
      within(strip).getByRole("button", { name: "Select" })
    ).toBeInTheDocument()
  })
})

describe("S5-1-5: Partial bulk mode failure keeps already-saved check updates", () => {
  it("applies the first succeeded PATCH to policy state when a later PATCH fails", async () => {
    const policy = getPolicy("pol-eu-payments")!
    const spy = vi
      .spyOn(fleetApi, "updatePolicyEntry")
      .mockImplementationOnce(async (policyId, slug, body) => {
        const res = updatePolicyEntry(policyId, slug, body, "tester")
        if (!res) throw new Error("missing")
        return res
      })
      .mockRejectedValueOnce(new Error("Simulated 500"))

    const { container } = render(<PolicyDetailScreen initial={policy} />)
    // Enter select mode and pick the first two checks.
    fireEvent.click(screen.getByRole("button", { name: "Select" }))
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Error rate" }))
    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "Select Record volume drop",
      })
    )
    const bulkBar = container.querySelector(
      '[data-slot="bulk-bar"]'
    ) as HTMLElement
    fireEvent.click(within(bulkBar).getByRole("button", { name: "Disabled" }))

    await waitFor(() => {
      expect(spy).toHaveBeenCalledTimes(2)
      const firstRow = container.querySelector("tbody tr")!
      expect(firstRow).toHaveTextContent("Disabled")
      expect(container).toHaveTextContent("10 of 12")
    })
  })
})

describe("S5-1-6: DateTimeField invalid time message when no date is set", () => {
  it("does not claim 00:00 is set when value is empty, and keeps previous time when set", () => {
    const onTimeError = vi.fn()
    const { rerender } = render(
      <DateTimeField
        id="expires"
        label="Expires (UTC)"
        value=""
        today="2026-12-05"
        onChange={vi.fn()}
        onTimeErrorChange={onTimeError}
      />
    )
    const input = screen.getByRole("textbox", {
      name: "Expires (UTC) time, HH:MM",
    })
    fireEvent.change(input, { target: { value: "99:99" } })
    fireEvent.blur(input)
    expect(onTimeError).toHaveBeenLastCalledWith(
      "Enter a time from 00:00 to 23:59"
    )

    rerender(
      <DateTimeField
        id="expires"
        label="Expires (UTC)"
        value="2026-12-31T23:59"
        today="2026-12-05"
        onChange={vi.fn()}
        onTimeErrorChange={onTimeError}
      />
    )
    fireEvent.change(input, { target: { value: "99:99" } })
    fireEvent.blur(input)
    expect(onTimeError).toHaveBeenLastCalledWith(
      "A time from 00:00 to 23:59; 23:59 is still set"
    )
  })
})

describe("S5-2-1 & S5-2-2: Router Cache refresh on detail mutations and kit-level API writes", () => {
  it("GroupDetailScreen refreshes router cache after Pause and Re-evaluate", async () => {
    const group = getGroup("grp-eu-payments")!
    const paused = { ...group, status: "paused" as const }
    vi.spyOn(fleetApi, "bulkGroups").mockResolvedValueOnce({ updated: 1 })
    vi.spyOn(fleetApi, "group").mockResolvedValueOnce(paused)
    vi.spyOn(fleetApi, "reEvalGroup").mockResolvedValueOnce({
      ...paused,
      reEvalJob: { ...paused.reEvalJob, status: "done" },
    })

    render(<GroupDetailScreen initial={group} />)

    fireEvent.click(screen.getByRole("button", { name: "Pause" }))
    await waitFor(() => {
      expect(routerRefresh).toHaveBeenCalledTimes(1)
      expect(
        screen.getByRole("button", { name: "Resume" })
      ).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole("button", { name: "Re-evaluate" }))
    await waitFor(() => {
      expect(routerRefresh).toHaveBeenCalledTimes(2)
    })
  })

  it("PolicyDetailScreen refreshes router cache after override save and bulk mode update", async () => {
    const updated = updatePolicyEntry(
      "pol-eu-payments",
      "error_rate",
      { mode: "disabled", warnThreshold: 0.4, criticalThreshold: 1.0 },
      "tester"
    )!
    resetFleetStore()
    const policy = getPolicy("pol-eu-payments")!
    vi.spyOn(fleetApi, "updatePolicyEntry").mockResolvedValue(updated)

    const { container } = render(<PolicyDetailScreen initial={policy} />)

    fireEvent.click(screen.getByRole("button", { name: "Actions for Error rate" }))
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "Override threshold" })
    )
    fireEvent.click(screen.getByRole("radio", { name: "Disabled" }))
    const saveBtn = screen.getByRole("button", { name: "Save override" })
    expect(saveBtn).not.toHaveAttribute("aria-disabled", "true")
    fireEvent.submit(saveBtn.closest("form")!)

    await waitFor(() => {
      expect(routerRefresh).toHaveBeenCalledTimes(1)
    })

    fireEvent.click(screen.getByRole("button", { name: "Select" }))
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Error rate" }))
    const bulkBar = container.querySelector(
      '[data-slot="bulk-bar"]'
    ) as HTMLElement
    fireEvent.click(within(bulkBar).getByRole("button", { name: "Strict" }))

    await waitFor(() => {
      expect(routerRefresh).toHaveBeenCalledTimes(2)
    })
  })

  it("NavTrailRecorder refreshes router cache on route change after any API write (not GET)", async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
    )
    vi.stubGlobal("fetch", fetchMock)

    currentPathname = "/demo/groups/grp-eu-payments"
    const { rerender } = render(<NavTrailRecorder />)

    // A GET request does not trigger refresh on navigation.
    await request("/fleet/groups")
    currentPathname = "/demo/groups"
    rerender(<NavTrailRecorder />)
    expect(routerRefresh).not.toHaveBeenCalled()

    // A write (POST/PATCH) triggers router.refresh() on the next route change.
    currentPathname = "/demo/groups/grp-eu-payments"
    rerender(<NavTrailRecorder />)
    await request("/fleet/groups/bulk", {
      method: "POST",
      body: JSON.stringify({ ids: ["grp-eu-payments"], action: "paused" }),
    })
    currentPathname = "/demo/groups"
    rerender(<NavTrailRecorder />)
    expect(routerRefresh).toHaveBeenCalledTimes(1)

    // Subsequent navigation without another write does not refresh again.
    currentPathname = "/demo/policies"
    rerender(<NavTrailRecorder />)
    expect(routerRefresh).toHaveBeenCalledTimes(1)
  })
})

describe("S5-2-3: Clearing invalid DateTimeField time clears error and allows Enter submit", () => {
  it("clears timeError immediately when HH:MM input is cleared to empty", () => {
    const onTimeError = vi.fn()
    render(
      <DateTimeField
        id="expires"
        label="Expires (UTC)"
        value=""
        today="2026-12-05"
        onChange={vi.fn()}
        onTimeErrorChange={onTimeError}
      />
    )
    const input = screen.getByRole("textbox", {
      name: "Expires (UTC) time, HH:MM",
    })
    fireEvent.change(input, { target: { value: "99:99" } })
    fireEvent.blur(input)
    expect(onTimeError).toHaveBeenLastCalledWith(
      "Enter a time from 00:00 to 23:59"
    )
    expect(input).toHaveAttribute("aria-invalid", "true")

    fireEvent.change(input, { target: { value: "" } })
    expect(onTimeError).toHaveBeenLastCalledWith(null)
    expect(input).not.toHaveAttribute("aria-invalid")
  })

  it("allows submitting GroupFormScreen after clearing an invalid Expires time", async () => {
    const created = getGroup("grp-eu-payments")!
    const createSpy = vi
      .spyOn(fleetApi, "createGroup")
      .mockResolvedValueOnce(created)

    render(<GroupFormScreen policies={listPolicies()} />)

    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Valid Group" },
    })
    const timeInput = screen.getByRole("textbox", {
      name: "Expires (UTC) time, HH:MM",
    })
    fireEvent.change(timeInput, { target: { value: "99:99" } })
    fireEvent.blur(timeInput)
    expect(
      screen.getByText("Enter a time from 00:00 to 23:59")
    ).toBeInTheDocument()

    fireEvent.change(timeInput, { target: { value: "" } })
    expect(
      screen.queryByText("Enter a time from 00:00 to 23:59")
    ).not.toBeInTheDocument()

    fireEvent.submit(timeInput.closest("form")!)
    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Valid Group", expiresAt: null })
      )
    })
  })
})

describe("S5-3-1: Form skeleton ghost hides inline form-bar-skeleton and coordinates portaled FormBar", () => {
  it("kit.css hides form-bar-skeleton inside page-skeleton-ghost and syncs #shell-foot FormBar with route phases", () => {
    const css = readFileSync(resolve(process.cwd(), "app/kit.css"), "utf8")
    expect(css).toMatch(
      /\[data-slot="page-skeleton-ghost"\][\s\S]*?\[data-variant="form"\][\s\S]*?\[data-slot="form-bar-skeleton"\][\s\S]*?display:\s*none/
    )
    expect(css).toMatch(
      /\[data-route-phase="holding"\][\s\S]*?\[data-slot="page-skeleton-ghost"\]\[data-variant="form"\][\s\S]*?\[data-slot="shell-foot"\][\s\S]*?\[data-slot="form-bar"\][\s\S]*?>\s*\*[\s\S]*?opacity:\s*0/
    )
    expect(css).toMatch(
      /\[data-route-phase="exiting"\][\s\S]*?\[data-slot="page-skeleton-ghost"\]\[data-variant="form"\][\s\S]*?\[data-slot="shell-foot"\][\s\S]*?\[data-slot="form-bar"\][\s\S]*?>\s*\*[\s\S]*?opacity:\s*1/
    )
  })

  it("blocks Cmd+S submission during PageFrame holding phase and allows it once settled", () => {
    vi.useFakeTimers()
    try {
      const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault())
      function Shell({ loading }: { loading: boolean }) {
        return (
          <div data-slot="sidebar-inset">
            <div data-slot="main-scroll">
              <PageFrame contained>
                {loading ? (
                  <PageSkeleton variant="form" delay={150} />
                ) : (
                  <form onSubmit={onSubmit}>
                    <input aria-label="Name" defaultValue="Test" />
                    <FormBar status="1 change">
                      <button type="submit">Save</button>
                    </FormBar>
                  </form>
                )}
              </PageFrame>
            </div>
            <div id="shell-foot" data-slot="shell-foot" />
          </div>
        )
      }

      const { container, rerender } = render(<Shell loading={true} />)
      // Advance past the 150ms reveal threshold so unmount enters ghost-hold.
      act(() => {
        vi.advanceTimersByTime(200)
      })
      rerender(<Shell loading={false} />)

      const frame = container.querySelector('[data-slot="page"]')!
      expect(frame).toHaveAttribute("data-route-phase", "holding")
      expect(
        container.querySelector(
          '[data-slot="page-ghost"] [data-slot="page-skeleton-ghost"][data-variant="form"]'
        )
      ).not.toBeNull()
      expect(
        container.querySelector('#shell-foot > [data-slot="form-bar"]')
      ).not.toBeNull()

      const input = screen.getByLabelText("Name")
      // Cmd+S must not submit the form while PageFrame is still holding the skeleton ghost.
      fireEvent.keyDown(input, { key: "s", metaKey: true })
      expect(onSubmit).not.toHaveBeenCalled()

      // Finish 500ms dwell (450ms remaining) + 200ms cross-fade + paint cushion, then Cmd+S submits cleanly.
      act(() => {
        vi.advanceTimersByTime(750)
      })
      expect(frame).not.toHaveAttribute("data-route-phase")
      fireEvent.keyDown(input, { key: "s", metaKey: true })
      expect(onSubmit).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })
})
