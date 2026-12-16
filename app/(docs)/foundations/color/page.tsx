import type { Metadata } from "next"

import { DocPage, DocSection, NextLink, Rules } from "@/components/docs/doc"
import { CutText } from "@/components/kit/cut-text"
import { StatusBadge, type Tone } from "@/components/kit/status-badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { LiveSwatch } from "@/components/docs/live-swatch"
import { readTokens, type Token } from "@/components/docs/tokens"

export const metadata: Metadata = { title: "Color" }

const GROUPS: {
  id: string
  title: string
  description: string
  names: string[]
}[] = [
  {
    id: "surfaces",
    title: "Surfaces and text",
    description:
      "Tinted surfaces from the active base (data-gray), tinted and set apart by the mode (data-mode) and contrast level (data-contrast). Light cards sit on the background with a hairline; Dark cards stand out by their fill alone. Swatches show the active base, accent and contrast level.",
    names: [
      "background",
      "foreground",
      "card",
      "muted",
      "muted-foreground",
      "border",
      "input",
      "ring",
    ],
  },
  {
    id: "brand",
    title: "Brand and accents",
    description:
      "Each theme defines one primary accent for the main action, active focus states, and the product mark. Primary is never used to convey status meaning.",
    names: [
      "primary",
      "primary-foreground",
      "secondary",
      "secondary-foreground",
      "accent",
      "sidebar-primary",
    ],
  },
  {
    id: "highlights",
    title: "Highlights",
    description:
      "One hover fill for menus and controls, a paler one for wide table rows, and one pressed fill, always in the base's tint, never the accent. Selected rows and choice cards wear no background fill — the checkbox or outline carries selection. The sidebar comes with the mode: white in Light, the base's night color in Dual.",
    names: [
      "table-hover",
      "segment-track",
      "sidebar",
      "sidebar-accent",
      "wash",
    ],
  },
  {
    id: "tones",
    title: "Status tones",
    description:
      "Semantic status tokens shared across every theme. Each tone provides a solid step (dots, bars, meters), a -fg step for AA text on the tinted -bg surface, and -bg itself.",
    names: [
      "ok",
      "ok-fg",
      "ok-bg",
      "warn",
      "warn-fg",
      "warn-bg",
      "info",
      "info-fg",
      "info-bg",
      "destructive",
      "danger-fg",
      "danger-bg",
    ],
  },
  {
    id: "chart",
    title: "Chart scale",
    description:
      "Charts are neutral, or they show a status. These are greys of the base, strongest first (chart-1 is also --chart-value, for one measure alone), the same for every accent. A color in a chart always means a state.",
    names: [
      "chart-1",
      "chart-2",
      "chart-3",
      "chart-4",
      "chart-5",
      "chart-6",
    ],
  },
]

/** One token: a regular 44px table row (the swatch is the 24px line). */
function TokenRow({ token }: { token: Token }) {
  const tokenName = `--${token.name}`
  const value =
    token.light === token.dark ? token.light : `${token.light} / ${token.dark}`
  return (
    <TableRow>
      <TableCell>
        <CutText as="div" text={tokenName} className="font-mono text-xs">
          <code>{tokenName}</code>
        </CutText>
      </TableCell>
      <TableCell className="hidden sm:table-cell">
        <CutText
          as="div"
          text={value}
          className="font-mono text-xs text-muted-foreground"
        >
          <code>{value}</code>
        </CutText>
      </TableCell>
      <TableCell>
        <LiveSwatch
          token={token.name}
          mode="light"
          label={`${token.name} light`}
        />
      </TableCell>
      <TableCell>
        <LiveSwatch
          token={token.name}
          mode="dark"
          label={`${token.name} dark`}
        />
      </TableCell>
    </TableRow>
  )
}

const TONES: { tone: Tone; label: string; use: string }[] = [
  {
    tone: "ok",
    label: "active",
    use: "Healthy, completed as expected, passing",
  },
  {
    tone: "info",
    label: "running",
    use: "In progress, scheduled, informational",
  },
  {
    tone: "warn",
    label: "degraded",
    use: "Working but needs attention: stale, missed, near a limit",
  },
  {
    tone: "danger",
    label: "failed",
    use: "Broken now: failed, erroring, unreachable",
  },
  {
    tone: "neutral",
    label: "paused",
    use: "No verdict: paused, pending, disabled, unknown",
  },
]

export default async function ColorPage() {
  const tokens = await readTokens()

  return (
    <DocPage
      title="Color"
      lead={
        <p>
          Every color in the kit is a semantic CSS variable defined in{" "}
          <code className="font-mono text-sm">app/themes.css</code> and{" "}
          <code className="font-mono text-sm">app/kit.css</code>. Components
          reference tokens rather than raw palette utilities so every built-in
          theme works automatically in light and dark mode. The default theme’s
          values below are read from the CSS files at render time so they never
          drift.
        </p>
      }
    >
      <DocSection
        id="dynamic-themes"
        title="Dynamic shadcn themes"
        description="Surfaces switch via data-gray and data-contrast, and accents and focus rings switch via data-theme on <html>; charts stay grey or show a status, while semantic status tones preserve clear contrast."
      >
        <NextLink href="/foundations/themes" label="Compare all themes" />
      </DocSection>

      <DocSection
        id="tones-in-use"
        title="Five semantic tones"
        description="Every domain status vocabulary maps onto these five tones. Pick by what the operator should do, not by what the backend calls the state."
      >
        <ul className="surface-divided">
          {TONES.map((item) => (
            <li
              key={item.tone}
              className="grid grid-cols-[6rem_4rem_minmax(0,1fr)] items-start gap-x-4 bg-card px-4 py-3"
            >
              <span className="cell-line">
                <StatusBadge look={{ tone: item.tone, label: item.label }} />
              </span>
              <code className="cell-line font-mono text-xs">{item.tone}</code>
              <span className="text-sm leading-6 text-muted-foreground">
                {item.use}
              </span>
            </li>
          ))}
        </ul>
      </DocSection>

      {GROUPS.map((group) => (
        <DocSection
          key={group.id}
          id={group.id}
          title={group.title}
          description={group.description}
        >
          <div className="overflow-clip surface">
            <Table aria-label={`${group.title} tokens`} className="table-fixed">
              <TableHeader>
                <TableRow>
                  <TableHead className="sm:w-48">Token</TableHead>
                  <TableHead className="hidden sm:table-cell">
                    Default value (light / dark)
                  </TableHead>
                  <TableHead className="w-20 sm:w-28">Light</TableHead>
                  <TableHead className="w-20 sm:w-28">Dark</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {group.names
                  .map((name) => tokens.get(name))
                  .filter((token): token is Token => Boolean(token))
                  .map((token) => (
                    <TokenRow key={token.name} token={token} />
                  ))}
              </TableBody>
            </Table>
          </div>
        </DocSection>
      ))}

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: (
                <>
                  Use semantic tokens: <code>bg-ok-bg text-ok-fg</code>, never{" "}
                  <code>bg-emerald-500/10</code>.
                </>
              ),
              why: "Raw Tailwind color scales break when themes switch and drift from screen to screen. Semantic tokens guarantee contrast in light and dark mode across every theme.",
            },
            {
              rule: "Color never carries meaning alone.",
              why: "Badges carry an icon and a word. In-progress states spin. Disabled controls state why.",
            },
            {
              rule: "Primary is for the one main action per view.",
              why: "Secondary actions are outline or ghost. Destructive actions use the destructive token and always confirm.",
            },
            {
              rule: "Text on a tone background uses the -fg step.",
              why: "The solid step fails AA contrast as text on light surfaces. The -fg step passes in both light and dark mode.",
            },
          ]}
        />
      </DocSection>
    </DocPage>
  )
}
