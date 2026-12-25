import { createRequire } from "node:module"
import { expect, test } from "@playwright/test"

// Playwright cannot import the store itself: jiti can. No server is written to.
const root = process.cwd()
const load = async (file: string) => {
  const { createJiti } = createRequire(`${root}/package.json`)("jiti")
  return createJiti(`${root}/x.js`, { alias: { "@": root }, jsx: true }).import(`${root}/${file}`)
}
const ITEMS = "app/demo/_lib/store.ts"
const FLEET = "app/demo/_lib/fleet-store.ts"
const byRoute = async (method: string, path: string, body: object) => {
  const { NextRequest } = createRequire(`${root}/package.json`)("next/server")
  const { ashyMeta } = await load("lib/ashy-meta.ts")
  const route = await load("app/mock-backend/[...path]/route.ts")
  const request = new NextRequest(`http://localhost/mock-backend/${path}`, {
    method,
    headers: { [ashyMeta.operatorHeader]: "Salem Saberhagen", "content-type": "application/json" },
    body: JSON.stringify(body),
  })
  return route[method](request, { params: Promise.resolve({ path: path.split("/") }) })
}

test("an edited item's log names who edited it, not its owner", async () => {
  const store = await load(ITEMS)
  store.resetDemoStore()
  await byRoute("PATCH", "items/item-006", { concurrency: 20 })
  expect([store.listActivity({}).entries[0].actor, store.getItem("item-006").events[0].actor]).toEqual(["Salem Saberhagen", "Salem Saberhagen"])
})

test("a paused item is in Activity as on its own page", async () => {
  const store = await load(ITEMS)
  store.resetDemoStore()
  await byRoute("POST", "items/item-001/pause", {})
  expect(store.getItem("item-001").status).toBe("paused")
  const newest = store.getItem("item-001").events[0].at
  expect(store.listActivity({ pageSize: 200 }).entries.filter((e: { targetId: string; at: string }) => e.targetId === "item-001" && e.at >= newest)).not.toEqual([])
})

test("a renamed group and a renamed item have the new name everywhere", async () => {
  const [items, fleet] = [await load(ITEMS), await load(FLEET)]
  items.resetDemoStore()
  fleet.resetFleetStore()
  fleet.updateGroup("grp-us-ingest", { name: "US Orders Ingest" }, "Salem Saberhagen")
  items.updateItem("item-006", { name: "order-hooks" })
  expect(fleet.getStreamReport("str-002").groupName).toBe("US Orders Ingest")
  expect(fleet.listExecutions({ pageSize: 100 }).items.flatMap((e: { groupNames: string[] }) => e.groupNames)).not.toContain("US Core Ingest")
  expect(items.listRules().find((r: { targetItemId: string }) => r.targetItemId === "item-006").targetItemName).toBe("order-hooks")
})

test("a check inherited from a policy has that policy's limits after an edit", async () => {
  const fleet = await load(FLEET)
  fleet.resetFleetStore()
  fleet.updatePolicyEntry("pol-eu-core", "p95_latency", { warnThreshold: 700, criticalThreshold: 900 }, "Salem Saberhagen")
  const entry = (id: string) => fleet.getPolicy(id).entries.find((e: { checkSlug: string }) => e.checkSlug === "p95_latency")
  expect(entry("pol-eu-payments").inheritedFrom).toBe("EU Core SLA")
  expect(entry("pol-eu-payments").criticalThreshold).toBe(entry("pol-eu-core").criticalThreshold)
})

test("a rule's expression follows its threshold", async () => {
  const store = await load(ITEMS)
  store.resetDemoStore()
  const made = store.createRule({ name: "slow-orders", targetItemId: "item-006", thresholdMs: 350 }).rule
  expect(made.expression).toContain("350")
  store.updateRule(made.id, { thresholdMs: 500 })
  expect(store.listRules().find((r: { id: string }) => r.id === made.id).expression).toContain("500")
})
