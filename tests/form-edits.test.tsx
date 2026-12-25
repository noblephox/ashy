import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"

import {
  getGroup,
  resetFleetStore,
  updateGroup,
} from "@/app/demo/_lib/fleet-store"
import {
  editsOf,
  useFormState,
  type Edits,
} from "@/components/kit/form-state"

type Group = { name: string; status: string; tags: string[]; limit: number }

const GROUP: Group = {
  name: "payments",
  status: "active",
  tags: ["eu", "prod"],
  limit: 5,
}
const FIELDS = {
  name: { label: "Name" },
  status: { label: "Status" },
  tags: { label: "Tags" },
  limit: { label: "Limit" },
}

describe("what a save sends", () => {
  it("is the changed fields by name, the ones the bar counts", () => {
    const { result } = renderHook(() => useFormState(GROUP, FIELDS))
    expect(result.current.form.edits).toEqual({})

    act(() => {
      result.current.form.set("name", "payouts")
      result.current.form.set("limit", 9)
      // The same tags in another order are no change.
      result.current.form.set("tags", ["prod", "eu"])
    })
    expect(result.current.form.edits).toEqual({ name: "payouts", limit: 9 })
    expect(Object.keys(result.current.form.edits)).toEqual(
      result.current.form.changes.map((change) => change.name)
    )

    act(() => result.current.form.undo("limit"))
    expect(result.current.form.edits).toEqual({ name: "payouts" })

    // The backend's answer holds what someone else changed meanwhile.
    act(() =>
      result.current.form.saveAs({
        ...GROUP,
        name: "payouts",
        status: "paused",
      })
    )
    expect(result.current.form.edits).toEqual({})
    expect(result.current.form.draft.status).toBe("paused")
  })

  it("is every field on a New page", () => {
    const { result } = renderHook(() =>
      useFormState(GROUP, FIELDS, { isNew: true })
    )
    act(() => result.current.form.set("name", "payouts"))
    expect(result.current.form.edits).toEqual({ ...GROUP, name: "payouts" })
  })

  it("an update call typed with Edits takes the edits, not the draft", () => {
    const { result } = renderHook(() => useFormState(GROUP, FIELDS))
    const { form } = result.current
    const update = (edits: Edits<Group>) => edits
    const older = (group: Partial<Group>) => group

    update(form.edits)
    update({ ...form.edits, name: form.edits.name?.trim() })
    update({ status: "paused" })
    // @ts-expect-error the whole draft
    update(form.draft)
    // @ts-expect-error nor a copy of it
    update({ ...form.draft, name: form.draft.name.trim() })
    // Projects that send the draft still compile.
    older(form.draft)
    const whole: Group = form.draft
    expect(whole).toEqual(GROUP)
  })
})

describe("two people on one group", () => {
  beforeEach(resetFleetStore)

  it("a group paused meanwhile stays paused", () => {
    const opened = { ...getGroup("grp-eu-payments")! }
    updateGroup(opened.id, { status: "paused" }, "Someone else")
    const edits = editsOf({ ...opened, description: "New words" }, opened)
    updateGroup(opened.id, edits, "Reader")
    const now = getGroup(opened.id)!
    expect(now.description).toBe("New words")
    expect(now.status).toBe("paused")
    expect(now.channels).toEqual(opened.channels)
  })
})
