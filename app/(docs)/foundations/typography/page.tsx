import type { Metadata } from "next"

import { DOC_ROW, DocPage, DocSection, Rules } from "@/components/docs/doc"
import { CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Typography" }

const SCALE = [
  {
    role: "Page title",
    className: "font-heading text-2xl leading-8 font-semibold tracking-tight",
    spec: "font-heading · text-2xl / leading-8 · 600 · tight",
    sample: "Items",
  },
  {
    role: "Identifier title",
    className: "font-mono text-xl leading-8 font-semibold tracking-normal",
    spec: 'font-mono · text-xl / leading-8 · 600 · translate="no"',
    sample: "catalog-sync",
    mono: true,
  },
  {
    role: "Section",
    className: "font-heading text-base leading-6 font-semibold tracking-tight",
    spec: "font-heading · text-base / leading-6 · 600 · tight",
    sample: "Activity",
  },
  {
    role: "Overlay title",
    className: "font-heading text-base leading-6 font-medium",
    spec: "font-heading · text-base / leading-6 · 500 (DialogTitle)",
    sample: "Delete item",
  },
  {
    role: "Card title",
    spec: 'CardTitle · 15px / 22px · 600 · -0.01em (Card size="sm": text-sm / leading-5)',
    node: <CardTitle as="div">Concurrency</CardTitle>,
  },
  {
    role: "Ring total",
    className: "text-3xl font-semibold tracking-tight tabular-nums",
    spec: "text-3xl · 600 · tabular-nums (DonutChart / GaugeChart)",
    sample: "1,420",
  },
  {
    role: "KPI figure",
    className:
      "text-(length:--kpi-figure) leading-7 font-semibold tracking-(--kpi-figure-ls) tabular-nums",
    spec: "--kpi-figure · 28px · 600 · -0.03em · tabular-nums (KpiCard)",
    sample: "1,831",
  },
  {
    role: "Stat value",
    className: "text-2xl font-medium tracking-tight tabular-nums",
    spec: "text-2xl · 500 · tight · tabular-nums (FIGURE: live counters, Countdown)",
    sample: "1,284,903",
  },
  {
    role: "Strip figure",
    className: "text-sm leading-6 font-medium tabular-nums",
    spec: "text-sm / leading-6 · 500 · tabular-nums (FigureLine)",
    sample: "99.4%",
  },
  {
    role: "Body / table",
    className: "text-sm leading-5",
    spec: "text-sm / leading-5 · 400 (16px on touch editable inputs)",
    sample: "Last run finished 4m ago with 12,840 items.",
  },
  {
    role: "Table head / group label",
    className: "text-xs leading-4 font-medium text-foreground",
    spec: "text-xs · 500 · text-foreground (TableHead)",
    sample: "Last run",
  },
  {
    role: "Kicker",
    className: "kicker",
    spec: "kicker · 11px / 16px · 500 · capitals · muted (over a figure or value)",
    sample: "Success rate",
  },
  {
    role: "Meta / label",
    className: "text-xs leading-4 text-muted-foreground",
    spec: "text-xs · 400 · muted (12px floor, kickers aside)",
    sample: "updated 12s ago",
  },
  {
    role: "Pill / tag",
    className: "text-xs leading-4 font-medium",
    spec: "--pill-text / --tag-text · 12px compact (tables) · 13px regular (14 containers)",
    sample: "Degraded",
  },
  {
    role: "Code / output",
    className: "font-mono text-xs leading-5",
    spec: 'font-mono · text-xs / leading-5 · translate="no" (CodeBlock size="lg": text-sm)',
    sample: "TimeoutError: upstream request exceeded 30000ms",
    mono: true,
  },
]

const DARK_WEIGHTS = [
  { token: "--font-weight-normal", light: "400", dark: "450", role: "Body copy, descriptions, table cells" },
  { token: "--font-weight-medium", light: "500", dark: "540", role: "Overlay titles, buttons, labels, stat values" },
  { token: "--font-weight-semibold", light: "600", dark: "630", role: "Page and card titles, Section headings, KPI figures, ring totals" },
  { token: "--font-weight-bold", light: "700", dark: "720", role: "Reserved heavy emphasis token" },
]

export default function TypographyPage() {
  return (
    <DocPage
      title="Typography"
      lead={
        <p>
          Inter (with variable optical sizing{" "}
          <code className="font-mono text-sm">opsz</code> and true italics) for
          everything people read, and JetBrains Mono (normal and italic) for
          what machines read (identifiers, slugs, tokens, error output)—both
          loaded with Latin and Cyrillic subsets in{" "}
          <code className="font-mono text-sm">app/layout.tsx</code>. The
          document root keeps browser default{" "}
          <code className="font-mono text-sm">16px</code> (
          <code className="font-mono text-sm">1rem</code>), while dense UI
          primitives (cards, tables, forms, dialogs) apply{" "}
          <code className="font-mono text-sm">text-sm</code> (14px) and editable
          inputs step up to 16px on phones and touch so iOS Safari never zooms.
          Custom themes override{" "}
          <code className="font-mono text-sm">--theme-font-sans</code>,{" "}
          <code className="font-mono text-sm">--theme-font-heading</code>,{" "}
          <code className="font-mono text-sm">--theme-font-mono</code>, and{" "}
          <code className="font-mono text-sm">--theme-font-serif</code> in{" "}
          <code className="font-mono text-sm">app/globals.css</code> (with{" "}
          <code className="font-mono text-sm">&quot;Ashy Lines&quot;</code> and{" "}
          <code className="font-mono text-sm">&quot;Ashy Dots&quot;</code>{" "}
          hoisted ahead of{" "}
          <code className="font-mono text-sm">--theme-font-mono</code> so line
          drawing keeps its cells and ellipsis glyphs stay crisp).
        </p>
      }
    >
      <DocSection
        id="scale"
        title="Scale"
        description={
          <>
            Every text surface maps onto this canonical scale with a strict{" "}
            <code>12px</code> (<code>text-xs</code>) floor, kickers aside.{" "}
            <code>tracking-tight</code> applies only to headings and figures{" "}
            <code>&gt;= 16px</code>, structural headings share{" "}
            <code>font-heading</code>, and JetBrains Mono steps down one visual
            step beside Inter (<code>text-xs leading-5</code> beside 14px sans;{" "}
            <code>text-xl</code> beside 24px <code>PageHeader</code>).
          </>
        }
      >
        <ul className="surface-divided">
          {SCALE.map((item) => (
            <li
              key={item.role}
              className={cn(DOC_ROW, "sm:items-baseline")}
            >
              <div className="grid gap-0.5">
                <span className="text-sm font-medium">{item.role}</span>
                <code className="font-mono text-xs text-muted-foreground">
                  {item.spec}
                </code>
              </div>
              {item.node ?? (
                <span
                  translate={item.mono ? "no" : undefined}
                  className={`${item.className} min-w-0 break-words`}
                >
                  {item.sample}
                </span>
              )}
            </li>
          ))}
        </ul>
      </DocSection>

      <DocSection
        id="dark-weights"
        title="Dark-mode weight compensation"
        description={
          <>
            Light glyphs on dark backgrounds look slightly thinner than dark
            glyphs on light surfaces. In <code>.dark</code> and Light’s night
            sidebar, <code>app/kit.css</code> automatically bumps Inter’s
            variable weight tokens so optical weight stays even across modes
            (and resets to <code>400 / 500 / 600 / 700</code> inside{" "}
            <code>.light</code>).
          </>
        }
      >
        <ul className="surface-divided">
          {DARK_WEIGHTS.map((row) => (
            <li
              key={row.token}
              className={cn(DOC_ROW, "sm:items-baseline")}
            >
              <div className="grid gap-0.5">
                <code className="font-mono text-xs font-medium" translate="no">
                  {row.token}
                </code>
                <span className="text-xs text-muted-foreground">
                  {row.role}
                </span>
              </div>
              <span className="text-sm tabular-nums">
                Light {row.light} → Dark / Night {row.dark}
              </span>
            </li>
          ))}
        </ul>
      </DocSection>

      <DocSection
        id="numbers"
        title="Numbers"
        description={
          <>
            Right-aligned table cells (<code>.text-right</code> /{" "}
            <code>.text-end</code>) and badges use tabular figures automatically
            (<code>app/kit.css</code>). Mixed string/number displays (
            <code>FigureLine</code>, <code>KpiCard</code>,{" "}
            <code>Definition</code>, <code>KeyValueGrid</code>,{" "}
            <code>LinkCard</code>, <code>Tag</code>) gate{" "}
            <code>tabular-nums</code> through <code>isNumericValue()</code> (
            <code>lib/format.ts</code>) so slugs like <code>item-018</code>{" "}
            never get widened hyphens.
          </>
        }
      >
        <div className="grid gap-4 surface p-(--surface-pad) sm:grid-cols-2">
          <div className="grid gap-1">
            <span className="text-xs text-muted-foreground">Proportional</span>
            <span className="text-lg">1,111 items</span>
            <span className="text-lg">8,808 items</span>
          </div>
          <div className="grid gap-1">
            <span className="text-xs text-muted-foreground">tabular-nums</span>
            <span className="text-lg tabular-nums">1,111 items</span>
            <span className="text-lg tabular-nums">8,808 items</span>
          </div>
        </div>
      </DocSection>

      <DocSection
        id="cyrillic"
        title="Cyrillic"
        description="Both Inter and JetBrains Mono ship with Cyrillic subsets, so multilingual record names, notes, and logs render without fallback-font jumps."
      >
        <p className="surface p-(--surface-pad) text-sm">
          Каталог товаров · Раздел «Электроника» · 4 310 записей ·{" "}
          <span className="font-mono text-xs" translate="no">
            catalog-sync_ru
          </span>
        </p>
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Sentence case everywhere.",
              why: "Buttons, titles, menu items, and table headers. No Title Case, and capitals only in a kicker, which the kit sets.",
            },
            {
              rule: "Mono only for strings someone might copy or grep.",
              why: "Item IDs, slugs, addresses, tokens, and error output—nothing else. Mono on prose or labels makes them read as values.",
            },
            {
              rule: "Say “never”, “—” or “no median yet”, not 0.",
              why: "Unknown and zero are different facts. Every formatter in lib/format.ts keeps them apart.",
            },
            {
              rule: "Buttons name the action and keep the name.",
              why: "“Delete item” opens a dialog whose button says “Delete item”, and the toast says “Deleted catalog-sync”.",
            },
          ]}
        />
      </DocSection>
    </DocPage>
  )
}
