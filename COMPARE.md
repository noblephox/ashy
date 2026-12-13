# Visual, Color & Animation Comparison: Ashy vs. 6 Reference Shadcn Admin Panels

> **Scope:** Strictly **styles only** — visual design, surface depth, colors (Light & Dark), typography/spacing/radii, and animations/transitions/micro-interactions — limited exclusively to **shared UI elements present in both `ashy` and each reference panel** (shell/sidebar/topbar, cards/KPIs/charts, tables/filters/badges/buttons/inputs, popovers/menus/theme switching, and sidebar/tab/route motion). No feature comparisons.  
> **Viewport & Modes:** All 6 reference panels inspected live at `1280×800` in both **Light** and **Dark** modes.  
> **Ashy Baseline:** Read-only audit of `app/themes.css`, `app/globals.css`, `app/kit.css`, `components/ui/*`, `components/kit/*`, and `components/widgets/*` (Tailwind CSS v4, `@base-ui/react`, pure CSS OKLCH tokens, default `ash` + `mono` Contrast `5`).

---

## Ashy Visual & Motion Baseline (Reference Point)

| Dimension | Ashy Current Style |
|---|---|
| **Shell & Sidebar** | Hardcoded flat `variant="sidebar"` (`256px` → `49px` icon rail, `1px` `border-r`), `50px` sticky topbar (`--shell-bar`). Light sidebar (`L=0.942`) steps darker than canvas (`L=0.96`); Dark sidebar (`L=0.177`) steps lighter than canvas (`L=0.155`). Active nav item is a raised `bg-card shadow-control ring-1` pill (Light) / `bg-sidebar-accent` (Dark). |
| **Surfaces & Depth** | 4-tier OKLCH ladder: Canvas (`0.96` / `0.155`) → Card (`0.99` / `0.20`, `rounded-xl`, `ring-1 ring-surface-line`, micro `--surface-shadow` in Light, flat in Dark) → Popover (`0.994` / `0.243`, deep `--popup-shadow`, `--popup-edge` `8%` Light / `12%` Dark + dynamically lifted nested tokens in Dark). |
| **Colors & Semantics** | Theme-invariant OKLCH status tones (`ok`, `warn`, `info`, `danger`, `neutral`) with WCAG-verified Light & Dark foreground/background/border pairs; monochrome-first restrained chart ink (`--chart-value` + neutral greys). |
| **Typography & Controls** | `Inter` + `JetBrains Mono` (`tabular-nums` everywhere numeric, `text-box: trim-both` in cells). `h-8` (`32px`) controls, `--radius: 10px` (`rounded-lg` controls, `rounded-xl` cards). KPIs use calmer `text-2xl font-medium`. |
| **Tables & Badges** | `.surface` card (`border-separate`), `36px` tinted `bg-table-head`, `44px` rows (`--row-h`). Plain rows have **no hover**; clickable `.row-host` rows light up (`bg-table-tint`) but force **`cursor: default`**. Full-pill `StatusBadge` (`h-5`/`h-6`) with mandatory icon. |
| **Animations** | Unified `cubic-bezier(0.22, 1, 0.36, 1)` ease-out (`250ms cubic-bezier(0.32, 0.72, 0, 1)` on sheets/drawers). `DropdownMenu` `100ms` (`±6px`), `Popover`/`Select`/`Combobox` `150ms` (`±4px`), `Tabs` gliding indicator `150ms`, `Button` `150ms` with **zero `:active` press movement**, `withInstantThemeSwitch` (`transition: none !important`), `400ms` `PageFrame` skeleton dwell, and `ResizeObserver` + `getComputedStyle` column budget during `200ms` sidebar collapse. |

---

## At-a-Glance Style Matrix (Ashy vs. Reference Panels)

| Reference Panel | Shell Framing | Light / Dark Depth | Color & Badge Discipline | Typography & Density | Table & Control Feel | Animations & Motion |
|---|---|---|---|---|---|---|
| **1. Studio Admin** | Flat `sidebar` (`272px`) + glass sticky header | Calm neutral OKLCH; flat white-on-white Light cards | Good badges, but solid-black topbar icons & low-contrast chart grays | Crisp `Geist`, but misaligned KPI row & missing KPI `tabular-nums` | Invisible Light-mode row hover (`bg-white/2.5`); clean `h-7` toolbar + `:active` press | Snappy `100ms` overlays; `200ms` linear sidebar; staggered theme-switch controls |
| **2. Shadcn Admin (Netlify)** | `inset` (`256px` → `66px`) | Great Light `inset`; weak Dark `inset` & flat Dark cards | Dark Users badge borders lack `dark:` overrides | Clean `Inter`, airy cards, missing `tabular-nums` on KPIs/amounts | Circular checkboxes (`rounded-lg`), unshaded hovering `<thead>`, no `:active` press | Crisp `150ms` popovers, smooth `500/300ms` sheet; static `Tabs`, non-interactive bar chart |
| **3. Next.js Ecommerce Admin** | Flat `sidebar` (`256px`) + frosted `backdrop-blur` header | Ultra-soft `rounded-4xl` organic look; clean Dark depth | `/orders` status pills break in Dark (light pastels) | Soft `DM Sans`, zero `tabular-nums`, tight KPI label wraps | Spacious `65px` rows, shaded `h-12` `<thead>`, `:active` press; borderless checkboxes | Snappy `100ms` menus; signature **blur-in** route reveal; collapsed `"Apps"` label bug |
| **4. Shadcnblocks Admin** | Flat `sidebar` (`256px`) + redundant double header on lists | Good Dark depth; flat white-on-white Light cards | **Severe Dark bug:** light-pastel status pills (`bg-emerald-50`) on dark rows | Clean `Inter` + monochrome Recharts; missing `tabular-nums`, mixed `md`/`lg` radii | Clean `h-10` controls & underline tabs; `min-w-[1040px]` clips actions at `1280px` | Crisp popovers; `transition-[margin,opa]` typo breaks label fade; chart lags sidebar collapse |
| **5. Marmelab Admin Kit** | **`floating`** (`240px` card inset `8px`) + non-sticky topbar | Crisp `ring-1` floating sidebar & cards in both modes | `text-gray-600` dim in Dark; light-only SVG in Dark | Bold system sans, zero `tabular-nums`, 0px sharp thumbs & KPI circle overlap | Ultra-dense `33px` rows, `cursor-pointer`, `:active` press; broken row selected fill | Snappy `100ms` menus; **clipped text (`"Da"`, `"Po"`)** during `200ms` linear sidebar collapse |
| **6. Shadcn UI Kit (Default)** | **`inset`** (`256px` → `66px`) + sticky `backdrop-blur` header | Best Dark 3-tier depth; flat white-on-white Light cards | Very clean monochrome + bordered dot pills (except pulsing gradient link) | Sharp `Geist` + `tabular-nums` KPIs; `table-fixed` cuts names; tooltip missing `gap` | Uniform `h-8` controls + `:active` press, universal row hover, clean `53px` rows | Best overall smoothness: `100ms` popovers, `#nprogress`, 60fps sidebar; slow `500ms` Vaul drawer |

---

## 1. Studio Admin — `https://studio-admin.arhamkhnz.com/dashboard/academy`

### What Differs
- **Shell & Top Bar**: Wider `272px` flat `sidebar` (`--sidebar-width: calc(var(--spacing) * 68)`) with a `48px` sticky glassmorphic header (`bg-background/50 backdrop-blur-md`) and solid high-contrast `bg-primary` icon buttons on the top right (Preferences, Theme, GitHub).
- **Typography & Cards**: Uses `Geist` with larger display numerals (`text-3xl` page `h1` and KPI values vs. `ashy`'s `text-2xl`), flat `ring-1 ring-foreground/10` cards (`shadow-none`) over pure-white `#fff` Light canvas, and pill-framed green KPI deltas (`↑ 2.8%`).
- **Charts**: Uses SVG dot-pattern fills on Recharts bars and thick `32px` horizontal rounded-pill progress tracks.
- **Tables & Controls (`/dashboard/users`)**: Compact `h-7` (`28px`) toolbar controls with `active:not-aria-[haspopup]:translate-y-px` press feedback, unshaded bordered `53px` `<thead>`, tall `73px` rows with `hover:bg-white/2.5`.
- **Animations**: Uniform `100ms` enter/exit popovers/menus/selects (`zoom-in-95` + `slide-in-from-*-2`), `200ms ease-linear` sidebar collapse, `400ms` Recharts tooltip glide, and standard non-suppressed theme toggling (static surfaces snap while interactive controls transition over `150ms`).

### Where Ashy Is Better (and Why)
1. **Light-mode surface separation & hover consistency**: Studio Admin puts pure-white cards on a pure-white Light canvas and uses `hover:bg-white/2.5` on table rows — making row hover **completely invisible in Light mode**. `ashy`'s stepped Light canvas (`L=0.96`) vs. card (`L=0.99`) + micro-shadow + opaque `--table-tint` (`3.2%` fg Light / `5%` Dark) works predictably in both modes.
2. **Top-bar visual hierarchy**: Studio Admin styles secondary utility icons (gear, theme, GitHub) as solid `bg-primary` blocks, overpowering the page's real primary CTA. `ashy` keeps top-bar chrome quiet (`ghost` buttons) so primary emphasis stays in the workspace.
3. **Chart & dark-mode legibility**: Studio Admin's `Assignment Status` uses two nearly indistinguishable neutral grays (`--chart-2` vs `--chart-3`) in Light mode, and `Performance Highlights` inner bar labels (`fill-primary-foreground`) turn dark-on-medium-gray low contrast in Dark mode. `ashy`'s OKLCH chart ink ramp and tested contrast bounds prevent this completely.
4. **Alignment, `tabular-nums`, and layout precision**: On `/dashboard/academy`, header buttons push the right two KPI cards `19.5px` lower than the left two, avatar chips smash together, and KPI values omit `tabular-nums`. `ashy` enforces aligned card grids (`gap-2`), universal `tabular-nums`, and optical cell alignment.
5. **Atomic theme swaps & sidebar collapse easing**: Studio Admin's `150ms` button/row transitions lag behind instant card-background swaps on Light/Dark toggle, and its `200ms ease-linear` sidebar collapse feels mechanical (and pushes the `Inbox` button offscreen). `ashy`'s `withInstantThemeSwitch` swaps every pixel in 1 frame, and its `cubic-bezier(0.22, 1, 0.36, 1)` curve + asymmetric label fade-out (`75ms`) looks far cleaner.

### Where Ashy Is Worse (and Why)
1. **Popover & select snappiness**: Studio Admin runs *all* popovers, dropdowns, and selects at **`100ms`** with `8px` directional slide (`slide-in-from-*-2`). `ashy` only moved `DropdownMenu` to `100ms` while leaving `Popover`, `Select`, and `Combobox` at `150ms` + `4px`, making filter/select menus feel slightly softer/slower.
2. **Tactile button press (`:active`)**: Studio Admin's `active:not-aria-[haspopup]:translate-y-px` gives crisp physical confirmation on button clicks without jittering popup triggers; `ashy` suppresses all `:active` movement on buttons.
3. **Typography warmth & frosted topbar**: `Geist` + `text-3xl` KPI figures + optional `backdrop-blur-md` sticky topbar give Studio Admin a fresher editorial hierarchy than `ashy`'s flatter `text-2xl font-medium` KPIs and opaque `--shell-bar`.

---

## 2. Shadcn Admin (Netlify) — `https://shadcn-admin.netlify.app/`

### What Differs
- **Shell & Top Bar**: Uses `variant="inset"` (`256px` → `66px` icon rail) wrapping a rounded main panel (`m-2 ms-0 rounded-xl shadow-sm`) with a spacious `64px` (`h-16`) borderless header and circular `size-9 rounded-full` utility icon buttons.
- **Color & Surface Feel**: Cool navy-slate monochrome palette (defaults to Dark). Cards use generous `p-6` (`24px`) padding, `border`, and `shadow-sm`.
- **Typography & Controls**: `Inter` + `Manrope`, bold KPI figures (`text-2xl font-bold`), `h-8` dashed filter pills (`+ Status`, `+ Priority`) beside `h-9` header CTAs, and `h-9` pill-track `TabsList` (`bg-muted`).
- **Tables**: `overflow-hidden rounded-md border`, `40px` `<thead>` with no background fill, `49px` rows (`hover:bg-muted/50`), circular checkboxes (`rounded-lg` on `size-4`), and a centered `fixed bottom-6` bulk bar with `hover:scale-105`.
- **Animations**: Radix `~150ms` popovers, `200ms` centered Command Palette, asymmetric `500ms` open / `300ms` close right settings `Sheet`, `200ms ease-linear` sidebar collapse, static (non-gliding) `Tabs`, and instant theme toggle.

### Where Ashy Is Better (and Why)
1. **Dark-mode surface hierarchy & semantic badges**: Shadcn Admin's `inset` framing vanishes in Dark mode (sidebar and inset share nearly identical dark navy-slate luminance and `shadow-sm` disappears without a hairline ring), and its Users status pills (`border-teal-200`, `border-sky-300`) forget `dark:border-*` overrides, creating harsh bright borders on dark cards. `ashy`'s 4-tier Dark lightness ladder (`0.155 → 0.177 → 0.20 → 0.243`) and token-matched Dark badge borders hold clean separation everywhere.
2. **Table craft & bulk bar clearance**: Shadcn Admin has unshaded `<thead>` rows that hover like data rows, circular checkboxes that look like radio buttons, and a floating bulk bar that physically overlaps row 10 at `1280×800`. `ashy` tints `bg-table-head`, keeps proper square checkboxes, and transitions `[data-slot="main-scroll"]` `padding-bottom` so `BulkBar` never covers the bottom row.
3. **Interactive charts & smooth tabs**: Shadcn Admin's Overview `BarChart` has **no hover state or tooltip** (and suffers temporary bar/tick desync on resize), and its `Tabs` snap without an indicator glide. `ashy` has warm-window `120ms` chart tooltips, horizontal subtle gridlines, `useChartAnimateOnce`, and a composited `150ms` gliding `TabsPrimitive.Indicator`.
4. **Typography precision**: `ashy` loads `Inter` via `next/font` (zero serif flash) and enforces `tabular-nums` on every KPI and numeric column; Shadcn Admin briefly flashes a serif fallback and omits `tabular-nums` on `$45,231.89` and `Recent Sales`.

### Where Ashy Is Worse (and Why)
1. **Light-mode shell framing (`inset` vs. flat `sidebar`)**: In Light mode, Shadcn Admin's cool-tinted `bg-sidebar` framing a rounded white `rounded-xl shadow-sm` workspace card immediately looks more cohesive and modern than `ashy`'s flush edge-to-edge `border-r` split.
2. **Card breathing room & KPI punch**: `p-6` card padding and `font-bold` KPI figures give Shadcn Admin's dashboard cards a stronger visual focal point than `ashy`'s tighter `16px` (`--card-spacing: 1rem`) + `font-medium` KPIs.
3. **Universal table row hover**: Shadcn Admin highlights every hovered row (`hover:bg-muted/50`), aiding horizontal scanning across columns; `ashy` leaves non-link table rows completely unreactive on hover.
4. **Smooth sidebar collapse without table observer jank**: Shadcn Admin's sidebar collapse never runs per-frame `getComputedStyle` column-budget recalculations mid-slide.

---

## 3. Next.js Ecommerce Dashboard — `https://nextjs-ecommerce-dashboard.shadcnadmin.com/customers`

### What Differs
- **Aesthetic Language (Soft Organic / Ultra-Rounded)**: Uses **`DM Sans`** and dramatically larger radii everywhere — `rounded-4xl` cards and pill buttons, `rounded-3xl` search inputs and popovers, `rounded-2xl` menu items and bulk bar, and `h-9` (`36px`) `rounded-xl` sidebar items.
- **Shell & Top Bar**: Flat `sidebar` (`256px` → `48px`) with a `56px` sticky **frosted-glass** top bar (`bg-sidebar-inset/20 backdrop-blur-md border-b`) that visibly blurs scrolling table rows underneath.
- **Surfaces & Table (`/customers`)**: Extremely subtle card rings (`ring-1 ring-foreground/5` Light, `/10` Dark), full-bleed `bg-muted` `48px` (`h-12`) uppercase table header (`text-xs tracking-wider uppercase`), airy **`65px` body rows** (`py-4`, `hover:bg-muted/50`), borderless filled checkboxes (`bg-input/90`) with generous hit-slop (`after:-inset-x-3 after:-inset-y-2`), and a single `rounded-4xl` card framing search + filter + table + pagination.
- **Animations**: `100ms` menus/popovers, `active:not-aria-[haspopup]:translate-y-px` button press, instant 1-click Light/Dark toggle, and a distinctive **main-content blur-in reveal transition** on route navigation while sidebar and header remain locked.

### Where Ashy Is Better (and Why)
1. **Dark-mode badge discipline**: On `/orders`, status pills (`bg-green-100 text-green-700`, `bg-yellow-100 text-yellow-700`) completely lack `dark:` variants, flashing bright pastel blocks on dark rows. `ashy`'s semantic `--ok-bg`/`--warn-bg` tokens stay calibrated across every dark base.
2. **Sidebar collapse & form control clarity**: Next.js Ecommerce's collapsed `48px` rail bugs out and leaves the `"Apps"` group label visibly sticking out beneath the icon; its unchecked checkboxes omit a border stroke (hard to see at low contrast); and its promo toast collides with table pagination. `ashy` cleanly hides group labels (`opacity-0`), maintains clear 4-tier control borders (`border-input`), and offsets `ToastViewport` automatically above footer bars.
3. **Numeric alignment & anti-wrapping**: Next.js Ecommerce has **zero `tabular-nums`** across KPIs, phone numbers, and currency totals, and `"vs last month"` wraps awkwardly on Dashboard KPIs at `1280px`. `ashy` aligns every numeric column and figure cleanly.
4. **Crisp operational route transitions vs. decorative blur**: While the blur-in route transition looks eye-catching once, repeatedly blurring text on every page switch adds visual haze and sluggishness for power users. (Though `ashy` still needs to trim its own `400ms` `PageFrame` dwell!)

### Where Ashy Is Worse (and Why)
1. **Table spaciousness & unified card framing**: Wrapping the search bar, filter trigger, shaded `thead`, airy `65px` rows, and pagination inside **one cohesive card** gives `/customers` strong visual calm compared to `ashy`'s tighter `44px` rows with separate `TableStrip` floating above and `TableFooter` floating below.
2. **Frosted-glass sticky header & tactile micro-interactions**: The `backdrop-blur-md` sticky topbar gives subtle depth when scrolling tables; `100ms` popovers + `1px` `:active` press feedback + universal row hover + expanded checkbox hit-slop make every touchpoint feel noticeably more responsive than `ashy`'s stiffer controls.
3. **Visual warmth & softness**: Even if `rounded-4xl` is too soft for dense ops tools, `ashy`'s rigid `10px` radius + flat `sidebar` + `Inter` everywhere can read slightly sterile next to `DM Sans` + softer surface rings (`ring-foreground/5`–`/10`).

---

## 4. Shadcnblocks Admin — `https://shadcnblocks-admin.vercel.app/ecommerce/dashboard-1`

### What Differs
- **Shell & Top Bar**: Flat `sidebar` (`256px` → `48px` icon rail) with a `1px` edge resize rail (`sidebar-rail`), `56px` header (`shadow-[inset_0_-1px_0_var(--border)]`), and a `h-14 → h-24` animated header stack when collapsing the sidebar. On list views (`/ecommerce/order-list-1`), it injects a **second `73px` sub-header** with breadcrumbs and a duplicate `⌘K` search bar.
- **Color & Surface Depth**: Defaults to Dark mode with strong contrast between near-black canvas, lifted charcoal sidebar, and lifted cards (`1px` `border`, zero shadow). In Light mode, canvas and cards are both pure `#fff` separated only by `1px` borders. Monochrome primary + grayscale Recharts.
- **Typography, KPIs & Tables**: `Inter`, `28px` (`lg:text-[28px] font-semibold`) KPI headlines inside one 4-column `w-px`-divided card; `40px` (`h-10`) toolbar controls; crisp underline tabs (`border-b-2 data-[state=active]:border-foreground`); unboxed `49px`-row table (`bg-muted/40` header, `hover:bg-muted/50`).
- **Animations**: Radix/tw-animate `fade + zoom-95 + slide-in-from-top-2` popovers, `200ms ease-linear` sidebar collapse, instant Light/Dark swap, and ~0.5–1s Recharts entrance animation.

### Where Ashy Is Better (and Why)
1. **Dark-mode status badges & delta contrast (decisive win)**: Shadcnblocks' `/ecommerce/order-list-1` renders light-only pastel pills (`bg-emerald-50`, `bg-rose-50`, `bg-amber-50`, `bg-slate-100`) on dark charcoal rows — visibly glaring and broken in Dark mode — and uses unbrightened `text-emerald-600` / `text-red-600` KPI deltas on dark cards. `ashy`'s Dark semantic tones (`--ok-bg` `15%`, `--ok-fg` `L=0.84`) look miles cleaner and pass AA contrast.
2. **Light-mode depth & single consistent shell header**: Shadcnblocks' Light mode is flat white-on-white, and switching from `Dashboard 1` to `Order List 1` causes a jarring top-area jump by injecting a second `73px` breadcrumb+search header. `ashy` has stepped Light canvas/card elevation and keeps one unwavering `50px` top bar across every screen.
3. **Animation & CSS polish hygiene**: Shadcnblocks has a literal CSS typo (`transition-[margin,opa]`) that makes sidebar group labels snap instead of fade, Recharts lines lag visibly behind the widening canvas on sidebar collapse, card `...` buttons have empty class strings with zero hover/focus styling, and `Order List 1` mixes `rounded-md` and `rounded-lg` across adjacent `h-10` toolbar buttons. `ashy`'s radius tokens, focus rings, and sidebar label fade choreography are far more disciplined.
4. **Table fit & numeric alignment**: Shadcnblocks' `min-w-[1040px]` clips the row actions column off-screen at `1280px` and omits `tabular-nums` on KPIs and `$1,248.50` totals. `ashy` keeps columns visible and numbers aligned.

### Where Ashy Is Worse (and Why)
1. **Dark-mode canvas-to-card punch**: Shadcnblocks' deeper near-black Dark canvas makes lifted charcoal cards and monochrome charts pop immediately; `ashy`'s default Contrast `5` (`L=0.155` canvas → `L=0.20` card) is calmer but slightly flatter at first glance (more akin to Shadcnblocks only when `ashy` is bumped to Contrast `6`–`7`).
2. **Chart visual elegance & underline tab clarity**: Rounded bar caps paired with subtle dashed average reference lines and clean underline tabs (`All Orders | Unfulfilled | Paid`) read cleaner for page-level filtering/views than `ashy`'s single boxed segmented-pill style everywhere.
3. **Table row hover & spacious `49px` density**: Every row hovers softly (`hover:bg-muted/50`) with generous padding compared to `ashy`'s `44px` unhovered plain rows.

---

## 5. Marmelab Shadcn Admin Kit — `https://marmelab.com/shadcn-admin-kit/demo/#/products`

### What Differs
- **Shell & Top Bar**: Uses **`variant="floating"`** — a rounded sidebar card (`rounded-lg shadow-sm ring-1 ring-sidebar-border`) floating `8px` inside the viewport edges (`240px` expanded → `50px` collapsed). Its `48px` top bar has **no bottom border** and is **not sticky** (scrolls off-screen).
- **Color & Surface Depth**: Restrained monochrome palette (`ring-1 ring-foreground/10` + `shadow-xs`). On `#/reviews`, row status is encoded as a `5px` colored left border stripe (`border-l-5`) rather than a pill badge.
- **Typography & Density**: System sans-serif stack (`ui-sans-serif, system-ui`), bold headings (`font-bold`), very compact **`33px` table rows** (`py-1`) on `#/orders` with `cursor-pointer` and `hover:bg-muted/50`, `h-9` (`36px`) toolbar/pagination controls with `active:not-aria-[haspopup]:translate-y-px` press feedback, and hover-zooming (`scale-125`, `300ms`) borderless sharp-cornered product cards.
- **Animations**: Snappy `100ms` popovers/dropdowns (`zoom-in-95` + `slide-in-from-top-2`), `200ms ease-linear` sidebar collapse, instant Light/Dark swap, and subtle spinning refresh indicator on async loads.

### Where Ashy Is Better (and Why)
1. **Sidebar collapse polish (huge win)**: During Marmelab's `200ms` collapse, the active nav pill snaps immediately to `32×32px` while labels stay visible, causing clipped text fragments (`"Da"`, `"Or"`, `"Po"`) to poke outside the active pill mid-slide. `ashy`'s asymmetric collapse choreography (`duration-75 delay-0` text fade-out + `text-clip!`) avoids this completely.
2. **Dark-mode token consistency**: Marmelab hardcodes `text-gray-600` on product descriptions (murky/low-contrast on Dark's near-black canvas) and displays a bright white light-mode SVG illustration on the Dark Dashboard. `ashy` enforces semantic tokens everywhere via ESLint and contrast tests.
3. **Card, KPI & Table visual craft**: Marmelab's KPI cards have a decorative quarter-circle icon backdrop that collides with the left side of the card titles; `#/products` cards have sharp `0px` image corners and misaligned 2-line titles; `#/orders` tables sit unframed with a `<thead>` that hovers like a body row, broken row selection styling (`data-[state=selected]` never toggles), and horizontal overflow at `1280px`; and its non-sticky top bar disappears on scroll. `ashy`'s sticky shell, framed `.surface` tables, clean `KpiCard` geometry, and `tabular-nums` are far stronger.
4. **Typography polish**: `Inter` + `JetBrains Mono` + `tabular-nums` in `ashy` looks significantly sharper than Marmelab's unaligned system font stack.

### Where Ashy Is Worse (and Why)
1. **Floating sidebar elegance (`variant="floating"`)**: Marmelab's floating rounded sidebar in Dark mode (`ring-1 ring-sidebar-border` inset `8px` from edges) feels distinctly sleeker and more sculpted than `ashy`'s flat full-bleed `variant="sidebar"`. (Notably, `ashy`'s `components/ui/sidebar.tsx` *already* has `variant="floating"` CSS implemented but never exposed!)
2. **Tactile controls & table responsiveness**: Marmelab's `100ms` popovers, `active:not-aria-[haspopup]:translate-y-px` button press, `cursor-pointer` + `hover:bg-muted/50` on clickable table rows, and zero table-observer jank during route/sidebar changes feel snappier to click around than `ashy`'s `cursor: default` rows and zero-press buttons.

---

## 6. Shadcn UI Kit (Default Dashboard) — `https://shadcnuikit.com/dashboard/default`

### What Differs
- **Shell & Top Bar**: Uses **`variant="inset"`** (`256px` → `66px` icon rail) wrapping a rounded main card (`m-2 ml-0 rounded-xl border`) with a sticky `48px` frosted header (`bg-background/80 backdrop-blur-md md:rounded-t-xl`) inside the inset. Collapsible nested sidebar groups use a clean `border-l border-sidebar-border` guide line.
- **Color & Surface Depth**: Defaults to Dark with a **textbook 3-tier monochrome ladder**: near-black `bg-sidebar` → recessed `bg-background` inset → elevated charcoal `bg-card` with crisp `ring-1 ring-foreground/10` hairlines (zero card shadows). Light mode puts white cards on white inset separated by `ring-foreground/10`. Table statuses use compact neutral bordered pills with `6px` semantic dots (`bg-emerald-500`, `bg-sky-500`, `bg-red-500`).
- **Typography, Charts & Tables**: `Geist` + `font-display text-2xl tabular-nums` KPIs; `16px` (`--card-spacing`) cards; Recharts with subtle `0.12 → 0` vertical area gradient fills, dashed `stroke-border/50` gridlines, and high-contrast focal bar highlighting; uniform `h-8` (`32px`) controls with `active:not-aria-[haspopup]:translate-y-px`; `53px` table rows (`hover:bg-muted/50`).
- **Animations**: Snappy `100ms` popovers/menus (`zoom-in-95` + `slide-in-from-top-2`), smooth `200ms` sidebar collapse (`256px → 66px`) with zero mid-slide table jank, **`2px` `#nprogress` top bar** on route transitions, `400ms` smooth tooltip slide, and a `500ms cubic-bezier(.32, .72, 0, 1)` Vaul Customize drawer.

### Where Ashy Is Better (and Why)
1. **Light-mode canvas-vs-card contrast**: Shadcn UI Kit's Light mode puts pure-white cards on a pure-white inset canvas (relying solely on `ring-foreground/10`), whereas `ashy`'s tinted Light canvas (`L=0.96`) behind lifted `L=0.99` cards + subtle `--surface-shadow` gives clearer figure-ground separation.
2. **Chart & table detail bugs**: Shadcn UI Kit's chart tooltip misses a `gap-*` class so labels collide with values (`Revenue12,610`); its charts replay blank-to-drawn entrance sweeps on *every* route switch (`ashy`'s `useChartAnimateOnce` + smooth tooltips avoid both); its `Latest Payments` `table-fixed` equal columns truncate customer names (`Kenneth Thom...`) while leaving wide empty voids in `Amount`/`Status` and left-aligning currency (`ashy`'s content-weighted widths + right-aligned `tabular-nums` beat this cleanly).
3. **Visual restraint & semantic token purity**: Shadcn UI Kit's pulsing rainbow gradient `"Download"` link and magenta promo modal break its monochrome craft, and its raw Tailwind semantic classes (`bg-emerald-500`, `text-red-400`) lack `ashy`'s contrast-tested OKLCH token system. Its bottom sidebar link (`Website Analytics`) also clips behind the sticky promo card, and its `500ms` Vaul drawer feels sluggish next to `ashy`'s crisp `250ms` sheet/drawer glide.

### Where Ashy Is Worse (and Why)
1. **Dark-mode shell depth & framing (`inset` + frosted topbar)**: Shadcn UI Kit's `inset` shell (`rounded-xl border` main workspace nested inside `bg-sidebar`) + sticky `backdrop-blur-md` header looks unmistakably more premium and cohesive than `ashy`'s flat flush `variant="sidebar"` + opaque topbar.
2. **Micro-interaction snappiness & tactility**: `100ms` popovers/selects across the board, `active:not-aria-[haspopup]:translate-y-px` button press feedback, universal `hover:bg-muted/50` table rows, and subtle `0.12 → 0` chart area gradients (vs. `ashy`'s flat `fillOpacity={0.12}`) make Shadcn UI Kit feel livelier and more crafted.
3. **Sidebar collapse & route switching smoothness**: Shadcn UI Kit's `200ms` sidebar collapse never thrashes `ResizeObserver`/`getComputedStyle` or pops table columns mid-slide, and its `2px` `#nprogress` route bar gives immediate motion feedback without `ashy`'s `400ms` `PageFrame` skeleton dwell penalty or `IntentLink` cold sidebar clicks.
4. **Compact, calm status dot pills**: Neutral bordered pills with a `6px` colored dot read cleaner and quieter inside dense dark tables than fully tinted badge washes.

---

## Summary: Where Ashy Consistently Wins vs. Consistently Loses

### Where Ashy Consistently Beats the Field (Keep & Protect)
1. **Color science & Dark-mode reliability**: **4 of 6** reference panels have visible Dark-mode color/contrast bugs (unadapted light-pastel status badges on Shadcnblocks & Next.js Ecommerce, bright light-mode badge borders on Shadcn Admin Netlify, dim `text-gray-600` & light-only SVG on Marmelab, low-contrast Dark bar labels on Studio Admin). `ashy`'s OKLCH ladder and token-only discipline beat every single one of them.
2. **Light-mode depth**: **4 of 6** panels put pure `#fff` cards on a `#fff` canvas in Light mode. `ashy`'s `L=0.96` canvas → `L=0.99` card + `--surface-shadow` reads noticeably better in Light mode.
3. **Typography & numeric precision**: **5 of 6** panels omit `tabular-nums` on KPIs or currency columns (only Shadcn UI Kit gets KPIs right, and even it left-aligns `Amount` in tables). `ashy` is the cleanest on numeric alignment and optical cell centering.
4. **Motion discipline on hard edge cases**: `ashy`'s asymmetric sidebar label collapse (`75ms` fade-out), atomic `withInstantThemeSwitch`, `TabsPrimitive.Indicator` composited glide, `250ms` sheet curve, `useChartAnimateOnce`, and `BulkBar` scroll-clearance padding solve real polish bugs that multiple reference panels visibly fail on.

### Where Ashy Consistently Loses (Highest-Leverage Style Fixes)
1. **Shell framing (`variant="inset"` / `floating` + frosted sticky topbar)**: The top-feeling panels (`Shadcn UI Kit`, `Shadcn Admin` Light, `Marmelab` Dark) all use framed `inset` or `floating` shells (and `Studio Admin`, `Next.js Ecommerce`, `Shadcn UI Kit` add subtle `backdrop-blur-md` sticky headers). `ashy` already has `inset`/`floating` CSS in `components/ui/sidebar.tsx` — exposing `inset` as default/optional immediately elevates the whole shell.
2. **Tactile micro-feedback (`1px` button press + universal row hover + `cursor: pointer`)**: **4 of 6** panels use `active:not-aria-[haspopup]:translate-y-px` on buttons and **6 of 6** highlight hovered table rows (`hover:bg-muted/50`). `ashy`'s zero-press buttons, unhovered plain rows, and `cursor: default` on clickable rows make it feel colder/flatter than the field.
3. **Uniform `100ms` overlay snappiness**: The snappiest panels (`Shadcn UI Kit`, `Studio Admin`, `Next.js Ecommerce`, `Marmelab`) run **all** popovers, selects, and dropdowns at `100ms` + `8px` slide. `ashy` already upgraded `DropdownMenu` to `100ms` — aligning `Popover`, `Select`, and `Combobox` to `100ms` removes the remaining sluggishness.
4. **60fps sidebar collapse & frictionless route motion**: Caching `rootFontPx` and pausing `useTableColumnBudget` column shedding during the `200ms` sidebar slide, enabling viewport prefetch on `ShellNav` links, trimming `PageFrame`'s `400ms` dwell, and adding a `2px` `--primary` route progress bar will make `ashy`'s shell feel as effortless as `Shadcn UI Kit` while keeping `ashy`'s superior easing curve.
5. **Card/Table visual warmth & chart subtlety**: Adding optional soft vertical area-chart gradients (`0.14 → 0` opacity), breathable row density (`48–56px` option), neutral-bordered dot status style option, and unified card-framed table toolbars closes the remaining aesthetic gap without compromising `ashy`'s operator clarity.
