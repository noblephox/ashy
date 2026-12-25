import { createRequire } from "node:module"
import { expect, test } from "@playwright/test"

// Playwright cannot import the store itself ("next/link" has no extension): jiti can. No server is written to.
const root = process.cwd()
const load = async (file: string) => {
  const { createJiti } = createRequire(`${root}/package.json`)("jiti")
  return createJiti(`${root}/x.js`, { alias: { "@": root }, jsx: true }).import(`${root}/${file}`)
}

test("the audit log counts one group and one run as one", async () => {
  const store = await load("app/demo/_lib/fleet-store.ts")
  store.resetFleetStore()
  store.bulkGroupStatus(["grp-eu-payments"], "paused", "Elena Vance")
  store.bulkMarkExecutions(["run-0225"], "ack", "Elena Vance")
  store.bulkMarkExecutions(["run-0225"], "replay", "Elena Vance")
  const said = store.listSystemAudit({ sort: "-at" }).items.map((row: { summary: string }) => row.summary)
  expect(said.filter((text: string) => /\b1 (alert groups|executions)\b/.test(text))).toEqual([])
})

test("Resume on many items leaves those that were not paused", async () => {
  const store = await load("app/demo/_lib/store.ts")
  store.resetDemoStore()
  const res = store.bulkActionItems(["item-001", "item-010", "item-007"], "resume", "Elena Vance")
  expect(res.succeeded).toEqual(["item-007"])
  expect(store.getItem("item-010").status).toBe("failed")
})
