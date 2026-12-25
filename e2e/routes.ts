/**
 * Every route the app serves, once. Specs that sweep "all screens" (a11y,
 * cell geometry, visual diff) read this list, and tests/showcase/e2e-routes.test.ts
 * fails when an `app/**\/page.tsx` has no entry here: a new screen cannot skip
 * the guards. Dynamic segments carry a sample id from the mock backend.
 */
export const DOCS_ROUTES = [
  "/",
  "/start",
  "/foundations/color",
  "/foundations/themes",
  "/foundations/typography",
  "/foundations/layout",
  "/foundations/motion",
  "/foundations/icons",
  "/components/buttons",
  "/components/badges",
  "/components/inputs",
  "/components/selects",
  "/components/navigation",
  "/components/overlays",
  "/components/feedback",
  "/components/data-display",
  "/components/lists",
  "/components/tables",
  "/components/tables/matrix",
  "/components/charts",
  "/patterns/list-page",
  "/patterns/detail-page",
  "/widgets",
  "/patterns/create-edit",
  "/patterns/settings",
  "/patterns/dashboard",
  "/patterns/states",
  "/patterns/data",
  "/patterns/scale",
  "/patterns/copy",
  "/patterns/access",
  "/layouts",
] as const

export const DEMO_ROUTES = [
  "/demo",
  "/demo/items",
  "/demo/items/new",
  "/demo/items/item-001",
  "/demo/items/item-001/edit",
  "/demo/rules",
  "/demo/activity",
  "/demo/settings",
  "/demo/executions",
  "/demo/executions/US-EAST/run-0240",
  "/demo/reports",
  "/demo/reports/groups/grp-eu-payments",
  "/demo/reports/streams/str-001",
  "/demo/stream",
  "/demo/groups",
  "/demo/groups/new",
  "/demo/groups/grp-eu-payments",
  "/demo/groups/grp-eu-payments/edit",
  "/demo/policies",
  "/demo/policies/pol-eu-payments",
  "/demo/schedules",
  "/demo/system",
] as const

/** Standalone demo auth screen (outside AppShell). */
export const AUTH_ROUTES = ["/demo/login"] as const

/** Routes gated by runtime env flags (e.g. `/login` is only active in `AUTH_MODE=proxy`). */
export const CONDITIONAL_ROUTES = ["/login"] as const

/** The scratch page (components/studio/studio.tsx): empty in every commit. */
export const WORK_ROUTES = ["/studio"] as const

export const ALL_ROUTES: readonly string[] = [
  ...DOCS_ROUTES,
  ...DEMO_ROUTES,
  ...AUTH_ROUTES,
  ...WORK_ROUTES,
]
