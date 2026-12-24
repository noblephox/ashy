/**
 * The polish loop's scopes, broadest first: a colour fix moves everything
 * after it, a motion fix moves nothing. Each names its rulebook, and the
 * subjects a researcher must look at. A subject is covered when it was seen in
 * every view of its scope and in each of its states (`npm run polish -- todo`).
 */
const BOTH = ["1440-light", "1440-dark", "390-light", "390-dark"]
const G = "docs/DESIGN_GUIDELINES.md"

const s = (id, routes, states = []) => ({ id, routes, states })

const FIRST = [
  {
    id: "color",
    title: "Colour, contrast and surfaces",
    rules: ["docs/COLOR.md", "docs/THEMES.md"],
    views: [...BOTH, "1440-light-crisp", "1440-dark-crisp", "1440-light-soft", "1440-dark-soft", "1440-light-tinted", "1440-dark-tinted"],
    subjects: [
      s("page, card, table and sidebar surfaces", ["/demo", "/demo/items"], ["hovered row", "selected row", "active sidebar item"]),
      s("text levels: body, muted, placeholder, disabled", ["/foundations/color", "/demo/settings"]),
      s("lines: borders, dividers, control outlines", ["/demo/items/item-001", "/components/inputs"]),
      s("status colours and boxes", ["/components/feedback", "/components/badges"]),
      s("popups on every surface", ["/components/overlays"], ["menu open", "dialog open", "tooltip open"]),
      s("chart greys, status lines, heat", ["/components/charts", "/demo/schedules"]),
    ],
  },
  {
    id: "type",
    title: "Type, icons and copy",
    rules: [G, "docs/KIT_MAP.md"],
    views: BOTH,
    subjects: [
      s("heading and card title hierarchy", ["/foundations/typography", "/demo/items/item-001"]),
      s("kickers, captions and figures", ["/demo", "/widgets"]),
      s("mono, numbers and units", ["/demo/items", "/components/data-display"]),
      s("icon size, weight and optical centre beside text", ["/foundations/icons", "/demo/system"]),
      s("truncation and wrapping of long text", ["/patterns/scale", "/demo/groups"], ["longest names"]),
      s("copy: labels, empty texts, errors", ["/patterns/copy", "/patterns/states"]),
    ],
  },
  {
    id: "shape",
    title: "Shape, spacing and alignment",
    rules: [G],
    views: [...BOTH, "820-dark"],
    subjects: [
      s("page margins and block gaps", ["/demo", "/demo/reports", "/layouts"]),
      s("insets inside cards, strips and tables", ["/demo/items/item-001", "/demo/executions/US-EAST/run-0240"]),
      s("radii, nested and stacked", ["/foundations/layout", "/components/overlays"]),
      s("edges that should line up do", ["/demo/groups/grp-eu-payments", "/demo/policies/pol-eu-payments"]),
      s("balance: no holes, no lone cards", ["/demo", "/demo/reports/groups/grp-eu-payments"]),
    ],
  },
  {
    id: "controls",
    title: "Buttons, badges and labels",
    rules: [G, "docs/KIT_MAP.md"],
    views: BOTH,
    subjects: [
      s("buttons: every variant and size", ["/components/buttons"], ["hover", "keyboard focus", "disabled", "busy"]),
      s("icon buttons and copy buttons", ["/components/buttons", "/demo/items/item-001"], ["hover", "copied"]),
      s("status badges", ["/components/badges", "/demo/items"]),
      s("tags and entity chips", ["/components/badges", "/demo/groups"], ["hover", "keyboard focus"]),
      s("folded lists of labels", ["/components/lists", "/demo/executions"], ["unfolded"]),
      s("segmented controls and toggles", ["/components/navigation", "/components/buttons"], ["hover", "selected", "keyboard focus"]),
    ],
  },
  {
    id: "forms",
    title: "Forms, fields and selects",
    rules: [G, "docs/KIT_MAP.md"],
    views: BOTH,
    subjects: [
      s("text, number and search fields", ["/components/inputs"], ["focus", "error", "read only", "disabled"]),
      s("selects, multi-selects and comboboxes", ["/components/selects"], ["open", "searching", "nothing found"]),
      s("date fields", ["/components/inputs", "/demo/activity"], ["open"]),
      s("checkboxes, radios, switches, sliders", ["/components/inputs"], ["keyboard focus", "disabled"]),
      s("form cards and the form bar", ["/demo/items/new", "/demo/settings"], ["edited", "submitted with errors"]),
      s("filter bars and query filters", ["/demo/items", "/patterns/list-page"], ["filter open", "filters set"]),
    ],
  },
  {
    id: "cards",
    title: "Cards and widgets",
    rules: [G, "docs/KIT_MAP.md"],
    views: [...BOTH, "820-dark"],
    subjects: [
      s("KPI cards and strips", ["/demo", "/widgets"]),
      s("chart cards", ["/demo", "/demo/reports", "/components/charts"], ["chart tooltip"]),
      s("facts, stats and definition lists", ["/demo/items/item-001", "/components/data-display"]),
      s("entity rows and ranked lists", ["/widgets", "/components/lists"], ["hover"]),
      s("link cards", ["/demo/groups", "/demo/policies"], ["hover", "keyboard focus"]),
      s("cards with actions, notes and footers", ["/patterns/settings", "/demo/system"]),
    ],
  },
  {
    id: "tables",
    title: "Tables and lists",
    rules: [G, "docs/KIT_MAP.md"],
    views: [...BOTH, "820-dark"],
    subjects: [
      s("rows, heads and column widths", ["/demo/items", "/components/tables", "/demo/executions"], ["hover", "sorted"]),
      s("select mode and the bulk bar", ["/demo/items"], ["some selected", "page selected"]),
      s("row menus", ["/demo/rules"], ["open", "right-clicked"]),
      s("pager and columns menu", ["/demo/items", "/demo/activity"], ["last page", "columns open"]),
      s("phone rows", ["/demo/items", "/demo/stream"]),
      s("tables inside cards", ["/demo/reports/groups/grp-eu-payments", "/demo/policies/pol-eu-payments"]),
    ],
  },
  {
    id: "overlays",
    title: "Modals, menus and toasts",
    rules: [G, "docs/KIT_MAP.md"],
    views: BOTH,
    subjects: [
      s("dialogs in every size", ["/components/overlays"], ["open", "scrolled body", "closed with Escape"]),
      s("confirm dialogs", ["/components/overlays", "/demo/items/item-001"], ["open", "busy"]),
      s("menus and context menus", ["/components/overlays", "/demo/rules"], ["open", "keyboard"]),
      s("sheets and drawers", ["/components/overlays", "/demo/items"], ["open"]),
      s("tooltips and popovers", ["/components/overlays"], ["open", "at a screen edge"]),
      s("toasts", ["/components/feedback"], ["shown", "stacked", "undo"]),
    ],
  },
  {
    id: "navigation",
    title: "Shell and navigation",
    rules: [G, "docs/KIT_MAP.md"],
    views: [...BOTH, "820-dark"],
    subjects: [
      s("sidebar", ["/demo"], ["collapsed", "hover", "keyboard focus", "open on a phone"]),
      s("top bar, trail and page header", ["/demo/items/item-001", "/demo/executions/US-EAST/run-0240"]),
      s("command palette", ["/demo"], ["open", "nothing found"]),
      s("tabs", ["/demo/schedules", "/demo/system"], ["hover", "keyboard focus"]),
      s("theme switcher, bell and account menu", ["/demo"], ["open"]),
      s("sign-in page", ["/demo/login"], ["error"]),
    ],
  },
  {
    id: "spacing",
    title: "Every distance: paddings, gaps and where things stand",
    rules: ["VISION.md", G],
    views: ["1440-dark", "820-dark", "390-light"],
    subjects: [
      s("section headings, notes and the card under them", ["/demo", "/demo/policies/pol-eu-payments", "/demo/executions/US-EAST/run-0240"]),
      s("filters, figures and data on list pages", ["/demo/schedules", "/demo/groups", "/demo/items"]),
      s("inside bars and boxes: same space on every side", ["/demo/items", "/components/overlays"], ["some selected", "popup open"]),
      s("fixed cards and entry cards", ["/demo", "/demo/groups", "/demo/policies"]),
      s("inside cards: content in the middle, no holes", ["/demo/stream", "/demo/reports", "/widgets"]),
    ],
  },
  {
    id: "align",
    title: "Lined up to the pixel",
    rules: ["VISION.md", G],
    views: ["1440-dark", "1440-light", "390-light"],
    subjects: [
      s("label, badge, tag and button in one row", ["/demo/items/item-001", "/demo/executions/US-EAST/run-0240", "/components/badges"]),
      s("title, meta and actions in every header", ["/demo/policies/pol-eu-payments", "/demo/groups/grp-eu-payments", "/demo/schedules"]),
      s("left and right edges down a whole page", ["/demo", "/demo/system", "/demo/settings"]),
      s("figures, units and icons in cards and strips", ["/demo", "/demo/stream", "/widgets"]),
    ],
  },
  {
    id: "family",
    title: "One set of rules on every page",
    rules: ["VISION.md", G, "docs/KIT_MAP.md"],
    views: ["1440-dark", "390-light"],
    subjects: [
      s("the same control has one size and one shape", ["/demo/items", "/demo/schedules", "/demo/rules", "/demo/system"]),
      s("the same kind of page has one layout", ["/demo/items/item-001", "/demo/groups/grp-eu-payments", "/demo/policies/pol-eu-payments", "/demo/executions/US-EAST/run-0240"]),
      s("closing, cancelling and confirming", ["/components/overlays", "/demo/activity", "/demo/policies/pol-eu-payments"], ["dialog open"]),
      s("the kit offers it, no screen builds it itself", ["/patterns/list-page", "/patterns/detail-page", "/layouts"]),
    ],
  },
  {
    id: "whole",
    title: "The page as one picture",
    rules: ["VISION.md", G, "docs/COLOR.md"],
    views: ["1440-dark", "1440-light", "390-dark"],
    subjects: [
      s("overview and reports", ["/demo", "/demo/reports", "/demo/system"]),
      s("list pages", ["/demo/items", "/demo/groups", "/demo/schedules", "/demo/stream"]),
      s("detail pages", ["/demo/items/item-001", "/demo/executions/US-EAST/run-0240", "/demo/policies/pol-eu-payments"]),
      s("forms and settings", ["/demo/items/new", "/demo/settings"]),
      s("colour: what stands out, and should it", ["/demo", "/demo/groups", "/demo/schedules"], ["hovered card", "open row"]),
    ],
  },
  {
    id: "flows",
    title: "Whole flows across screens",
    rules: [G, "docs/BUILDING_WITH_ASHY.md"],
    views: ["1440-dark", "390-light"],
    subjects: [
      s("find an item, open it, come back", ["/demo/items"], ["filters and scroll kept"]),
      s("create an item", ["/demo/items/new"], ["errors", "leave with changes", "saved"]),
      s("edit an item", ["/demo/items/item-001/edit"], ["cancelled", "saved"]),
      s("act on many rows and undo", ["/demo/rules"], ["done", "undone"]),
      s("from an alert to its cause", ["/demo", "/demo/executions"], ["every step"]),
      s("change settings", ["/demo/settings"], ["edited", "reset"]),
    ],
  },
  {
    id: "states",
    title: "Loading, empty and error states",
    rules: [G],
    views: BOTH,
    subjects: [
      s("skeletons match their page", ["/patterns/states", "/demo/items"], ["slow network"]),
      s("empty: nothing yet, and nothing found", ["/patterns/states", "/demo/items?q=zzzz"]),
      s("errors: whole page, card, inline, stale", ["/patterns/states", "/components/feedback"]),
      s("no access and not found", ["/patterns/access", "/demo/items/nope"]),
      s("busy actions", ["/components/feedback", "/components/buttons"], ["busy", "failed"]),
    ],
  },
  {
    id: "motion",
    title: "Motion",
    rules: [G],
    views: ["1440-dark", "390-light"],
    subjects: [
      s("popups opening and closing", ["/components/overlays"], ["enter", "exit", "reversed midway"]),
      s("sidebar, disclosure and accordion", ["/foundations/motion", "/demo"], ["enter", "exit"]),
      s("select mode and the bulk bar", ["/demo/items"], ["enter", "exit"]),
      s("hover and press", ["/components/buttons", "/demo/groups"], ["in", "out"]),
      s("reduced motion", ["/foundations/motion"], ["reduced"]),
      s("nothing jumps when a page loads", ["/demo", "/demo/items"], ["first paint"]),
    ],
  },
]

const V = "VISION.md"
const K = "docs/KIT_MAP.md"
const C = "docs/COLOR.md"
const ITEM = "/demo/items/item-001"
const RUN = "/demo/executions/US-EAST/run-0240"
const POLICY = "/demo/policies/pol-eu-payments"
const GROUP = "/demo/groups/grp-eu-payments"
const REPORT = "/demo/reports/groups/grp-eu-payments"

/**
 * The confirming pass, once every scope above was worked on: rules changed on
 * the way, so what was right by an older one is looked at again. "final-owner"
 * goes through VISION.md's looks of the owner line by line; the others take the
 * first scopes together where one eye should judge them together.
 */
const FINAL = [
  {
    id: "final-owner",
    title: "Every point the owner raised, one by one",
    rules: [V, G],
    views: ["1440-dark", "1440-light", "390-dark"],
    subjects: [
      s("the review: roundness, edges, middle, even padding", ["/demo", "/demo/items", "/demo/groups", ITEM], ["popup open", "bulk bar open"]),
      s("the review: cards, fullness, tabs, filters, closing, icons", ["/demo/schedules", "/demo/groups", POLICY, "/demo/reports"], ["dialog open", "hour picked"]),
      s("the second look: columns, hover, switches, badges on lit rows", [ITEM, "/demo/settings", "/demo/items", POLICY], ["hovered row", "some selected"]),
      s("the third look: no fill after a click, button and popup corners", ["/demo/stream", "/demo/rules", "/demo/items"], ["row clicked", "popup open"]),
      s("the fourth look: inspector, no fades, rail, button edges, menus", ["/demo/stream", "/demo/schedules", "/demo/items"], ["scrolled", "menu open", "hour hovered"]),
    ],
  },
  {
    id: "final-color",
    title: "Colour in every theme",
    rules: [C, "docs/THEMES.md", V],
    views: ["1440-light", "1440-dark", "390-dark", "1440-light-crisp", "1440-dark-crisp", "1440-light-soft", "1440-dark-soft", "1440-light-tinted", "1440-dark-tinted"],
    subjects: [
      s("surfaces, lines and lit rows", ["/demo", "/demo/items", "/demo/stream"], ["hovered row"]),
      s("filled buttons, rails and chosen tabs beside outlined controls", ["/demo/items", "/demo/schedules", "/components/buttons"], ["hover", "keyboard focus", "disabled"]),
      s("badges, tags and status boxes on every ground", ["/components/badges", "/components/feedback", "/demo/groups"], ["hovered card"]),
      s("charts, heat and meters", ["/demo", "/demo/reports", "/demo/schedules"]),
      s("what stands out on a page, and should it", ["/demo", "/demo/system", "/demo/settings"]),
    ],
  },
  {
    id: "final-type",
    title: "Words, numbers and icons",
    rules: [G, K, V],
    views: BOTH,
    subjects: [
      s("titles, headings, kickers and notes", ["/demo", ITEM, REPORT]),
      s("mono beside sans: one middle, one weight", [RUN, "/demo/stream", "/demo/schedules"]),
      s("numbers, units, times and money", ["/demo", "/demo/reports", "/widgets"]),
      s("icons beside text", ["/foundations/icons", "/demo/system", "/demo/activity"]),
      s("long names: cut, wrapped or folded", ["/patterns/scale", "/demo/executions", "/demo/policies"]),
      s("what buttons, empty texts and errors say", ["/patterns/copy", "/patterns/states", "/demo/settings"]),
    ],
  },
  {
    id: "final-space",
    title: "Distances, corners and lines that meet",
    rules: [G, V],
    views: ["1440-dark", "1440-light", "820-dark", "390-light"],
    subjects: [
      s("corners: 10, 8, 6 and what holds them", ["/demo/items", "/components/overlays", "/components/buttons"], ["popup open", "dialog open"]),
      s("room inside cards, bars, panels and popups", ["/demo", "/demo/items", ITEM], ["some selected", "popup open"]),
      s("gaps between blocks, headings and data", ["/demo", "/demo/schedules", POLICY]),
      s("left and right edges down a page", ["/demo/system", "/demo/settings", RUN]),
      s("columns end on one line, nothing has a hole", [ITEM, GROUP, "/demo/stream", REPORT], ["scrolled"]),
    ],
  },
  {
    id: "final-controls",
    title: "Buttons, fields, badges and filters",
    rules: [G, K, V],
    views: BOTH,
    subjects: [
      s("buttons and icon buttons: size, lit area, edge", ["/components/buttons", "/demo/items", ITEM], ["hover", "keyboard focus", "disabled", "busy"]),
      s("copy, reveal and close buttons", [ITEM, "/demo/settings", "/demo/stream"], ["hover", "copied"]),
      s("badges, tags, chips and folded lists", ["/components/badges", "/demo/executions", "/demo/groups"], ["hover", "unfolded"]),
      s("tabs, segmented switches, toggles", ["/demo/schedules", "/demo/system", "/components/navigation"], ["hover", "keyboard focus"]),
      s("text, number, date and select fields", ["/components/inputs", "/components/selects"], ["focus", "error", "read only", "open"]),
      s("switches, checkboxes, radios, sliders", ["/demo/settings", "/components/inputs"], ["keyboard focus", "disabled"]),
      s("filter bars", ["/demo/items", "/demo/activity", "/demo/executions"], ["filter open", "filters set"]),
      s("form cards and the form bar", ["/demo/items/new", "/demo/items/item-001/edit"], ["edited", "submitted with errors"]),
    ],
  },
  {
    id: "final-data",
    title: "Tables, lists, cards and charts",
    rules: [G, K, V],
    views: [...BOTH, "820-dark"],
    subjects: [
      s("columns, heads and rows", ["/demo/items", "/demo/executions", "/demo/rules"], ["hover", "sorted"]),
      s("select mode, bulk bar, row menus", ["/demo/items", "/demo/rules"], ["some selected", "menu open"]),
      s("pager, columns menu, foot", ["/demo/items", "/demo/activity"], ["last page", "columns open"]),
      s("phone rows and entry cards", ["/demo/items", "/demo/groups", "/demo/policies"]),
      s("figures and strips", ["/demo", "/demo/schedules", POLICY]),
      s("charts and opened marks", ["/demo", "/demo/reports", REPORT], ["chart tooltip", "mark opened"]),
      s("details, facts and ranked lists", [ITEM, RUN, "/widgets"]),
    ],
  },
  {
    id: "final-shell",
    title: "Popups, dialogs and the frame around the page",
    rules: [G, K, V],
    views: [...BOTH, "820-dark"],
    subjects: [
      s("dialogs and confirms", ["/components/overlays", "/demo/rules", "/demo/activity"], ["open", "scrolled body", "keyboard"]),
      s("menus, selects and popovers", ["/components/overlays", "/demo/rules", "/demo/items"], ["open", "keyboard", "at a screen edge"]),
      s("toasts and tooltips", ["/components/feedback", ITEM], ["shown", "stacked"]),
      s("sidebar and top bar", ["/demo", RUN], ["collapsed", "hover", "open on a phone"]),
      s("palette, bell, theme and account", ["/demo"], ["open", "nothing found"]),
      s("sign-in", ["/demo/login"], ["error"]),
    ],
  },
  {
    id: "final-flows",
    title: "Getting around: flows, places kept, keyboard",
    rules: [G, "docs/BUILDING_WITH_ASHY.md", K, V],
    views: ["1440-dark", "390-light"],
    subjects: [
      s("open a row and come back, from every list", ["/demo/items", "/demo/executions", "/demo/rules", "/demo/reports"], ["after a sort", "after a page turn", "after a reload"]),
      s("nothing scrolls unasked", ["/demo/stream", "/demo/items", "/demo/schedules"], ["filter set", "row clicked"]),
      s("create, edit, leave, save", ["/demo/items/new", "/demo/items/item-001/edit", "/demo/settings"], ["errors", "leave with changes", "saved"]),
      s("act on many rows and undo", ["/demo/items", "/demo/rules"], ["done", "undone"]),
      s("the keyboard alone", ["/demo/items", "/demo/rules", "/demo/settings"], ["every stop visible", "focus comes back"]),
    ],
  },
  {
    id: "final-states",
    title: "Loading, empty, failed, and what moves",
    rules: [G, V],
    views: BOTH,
    subjects: [
      s("skeletons stand where the page stands", ["/demo", "/demo/items", ITEM, "/demo/stream"], ["slow network"]),
      s("empty and nothing found", ["/demo/items?q=zzzz", "/patterns/states"]),
      s("failed, stale, forbidden, gone", ["/patterns/states", "/patterns/access", "/demo/items/nope"]),
      s("popups, tabs, disclosures and select mode in motion", ["/components/overlays", "/demo/items", "/demo/schedules"], ["enter", "exit"]),
      s("hover: one clean step, nothing blinks", ["/demo/items", "/demo/groups", "/components/buttons"], ["in", "out"]),
      s("reduced motion", ["/foundations/motion", "/demo"], ["reduced"]),
    ],
  },
  {
    id: "final-whole",
    title: "Every page as one picture, one family",
    rules: [V, G, C, K],
    views: ["1440-dark", "1440-light", "820-dark", "390-dark"],
    subjects: [
      s("overview, reports and system", ["/demo", "/demo/reports", "/demo/system", REPORT]),
      s("list pages", ["/demo/items", "/demo/groups", "/demo/rules", "/demo/executions", "/demo/schedules", "/demo/policies", "/demo/activity", "/demo/stream"]),
      s("detail pages", [ITEM, RUN, POLICY, GROUP]),
      s("forms, settings and sign-in", ["/demo/items/new", "/demo/settings", "/demo/login"]),
      s("the docs show what the kit does today", ["/", "/foundations/layout", "/foundations/color", "/components/navigation", "/patterns/list-page", "/layouts"]),
    ],
  },
]

export const SCOPES = [...FIRST, ...FINAL]

/** Files whose change may show on every page (`--reach "*"`). */
export const WIDE_OWNERS = [/^scripts\/palette\//, /^app\/(kit|themes|globals)\.css$/, /^components\/kit\/(app-shell|shell-nav|page-frame)\.tsx$/, /^components\/ui\/sidebar\.tsx$/]
