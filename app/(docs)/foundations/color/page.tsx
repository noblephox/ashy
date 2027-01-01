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
    title: "Surfaces, overlays and outlines",
    description:
      "Tinted surfaces from the active base (data-gray), lifted on the surface ladder (LADDER), every fill one of three steps off them (STEPS), by mode (data-mode) and contrast level (data-contrast). Light cards sit on the background with --card-edge; Dark cards stand out by fill alone and restore --border when nested. Floating overlays step onto --popover with --popup-line, --overlay-band rails, and --tooltip / --tooltip-fg / --tooltip-edge bubbles. Outlines step by job (--border, --input, --control-set-line, --box-line, --ring, --halo). Values are resolved on each token's matching surface; translucent tokens show their composited hex and alpha.",
    names: [
      "background",
      "foreground",
      "muted-foreground",
      "placeholder",
      "card",
      "muted",
      "control-readonly",
      "popover",
      "floating-bar",
      "overlay-band",
      "popup-line",
      "tooltip",
      "tooltip-fg",
      "tooltip-edge",
      "card-edge",
      "border",
      "input",
      "control-set-line",
      "box-line",
      "ring",
      "halo",
    ],
  },
  {
    id: "controls",
    title: "Controls, chips, labels and tracks",
    description:
      "Surface-reactive control fills (resting, hovered, latched), interactive outlined chips, badge fills and edges (--pill-bg, --pill-line), stepped label fills (--label, --label-fg), tab tracks with their chosen part, and meter tracks.",
    names: [
      "control",
      "control-hover",
      "control-on",
      "chip",
      "pill-bg",
      "pill-line",
      "label",
      "label-fg",
      "label-hover",
      "segment-track",
      "segment-pill",
      "track",
    ],
  },
  {
    id: "brand",
    title: "Brand and accents",
    description:
      "Each theme defines one primary accent for the main action, selected indicators, and the product mark (plus --primary-edge for line-only marks like Slider thumbs and checked choice-card borders). Focus rings (--ring, --halo) stay neutral, and primary is never used to convey status meaning.",
    names: [
      "primary",
      "primary-foreground",
      "primary-hover",
      "primary-edge",
      "primary-knob",
      "secondary",
      "secondary-hover",
      "secondary-foreground",
      "accent",
      "sidebar-primary",
    ],
  },
  {
    id: "highlights",
    title: "Highlights and sidebar",
    description:
      "One hover fill for menus and controls, a calmer unified row and clickable-card hover (--table-hover, the quiet step), a stacked step (--press) for buttons inside lit rows, and one latched selection fill — always in the base's tint, never the accent. A clicked, open or ticked row wears no fill; a ticked choice card wears the quiet one. The sidebar comes with the mode: the base's dark night color in Light, and rung -0.83 off the card in Dark, framed by --sidebar-float-edge when floating or in a mobile sheet.",
    names: [
      "state-hover",
      "state-selected",
      "table-hover",
      "press",
      "sidebar",
      "sidebar-accent",
      "sidebar-action-hover",
      "sidebar-float-edge",
      "wash",
    ],
  },
  {
    id: "tones",
    title: "Status tones",
    description:
      "Semantic status tokens generated in app/themes.css and shared across every theme. Each tone provides a solid step (borders), a chart step for everything filled (bars, dots, meters), -fg on the tinted -bg wash (plus -edge; danger also adds -bg-hover, -button-edge, -line, and -ring), standalone -label and -icon steps, and --chart-{tone} for status meters and chart series.",
    names: [
      "ok",
      "ok-fg",
      "ok-bg",
      "ok-label",
      "ok-icon",
      "ok-edge",
      "warn",
      "warn-fg",
      "warn-bg",
      "warn-label",
      "warn-icon",
      "warn-edge",
      "info",
      "info-fg",
      "info-bg",
      "info-label",
      "info-icon",
      "info-edge",
      "danger",
      "danger-fg",
      "danger-bg",
      "danger-bg-hover",
      "danger-label",
      "danger-icon",
      "danger-edge",
      "danger-button-edge",
      "danger-line",
      "danger-ring",
      "chart-mark",
      "chart-ok",
      "chart-warn",
      "chart-info",
      "chart-danger",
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

const TOKEN_SURFACE: Record<
  string,
  "page" | "popover" | "sidebar" | "tooltip"
> = {
  background: "page",
  sidebar: "page",
  "sidebar-float-edge": "page",
  "overlay-band": "popover",
  "popup-line": "popover",
  "tooltip-fg": "tooltip",
  "tooltip-edge": "tooltip",
  "sidebar-accent": "sidebar",
  "sidebar-action-hover": "sidebar",
  "sidebar-primary": "sidebar",
}

/** One token: a regular 44px table row (the swatch is the 24px line). */
function TokenRow({ token }: { token: Token }) {
  const tokenName = `--${token.name}`
  const surface = TOKEN_SURFACE[token.name] ?? "card"
  const light =
    surface === "page"
      ? token.pageLight
      : surface === "popover"
        ? token.popoverLight
        : surface === "sidebar"
          ? token.sidebarLight
          : surface === "tooltip"
            ? token.tooltipLight
            : token.light
  const dark =
    surface === "page"
      ? token.pageDark
      : surface === "popover"
        ? token.popoverDark
        : surface === "sidebar"
          ? token.sidebarDark
          : surface === "tooltip"
            ? token.tooltipDark
            : token.dark
  const value = light === dark ? light : `${light} / ${dark}`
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
          surface={surface}
          label={`${token.name} light`}
        />
      </TableCell>
      <TableCell>
        <LiveSwatch
          token={token.name}
          mode="dark"
          surface={surface}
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
        description="Surfaces switch via data-gray and data-contrast, and accents switch via data-theme on <html>; focus rings (--ring, --halo) stay neutral, charts stay grey or show a status, and semantic status tones preserve clear contrast."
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
              className="grid grid-cols-[6rem_4rem_minmax(0,1fr)] items-start gap-x-4 bg-card px-(--surface-pad) py-3"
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
                  <TableHead className="w-16 sm:w-22">Light</TableHead>
                  <TableHead className="w-16 sm:w-22">Dark</TableHead>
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
              why: "Secondary actions are outline or ghost. Destructive buttons use bg-danger-bg text-danger-fg border-danger-button-edge and always confirm. An invalid field has border-danger-line at rest and a full 2px ring of --danger in focus.",
            },
            {
              rule: "Text on a tone background and 12–14px error prose use the -fg step; bare KPI/delta figures use -label.",
              why: "The solid step fails AA contrast as text on light surfaces. The -fg step clears 4.5:1 AA in both light and dark mode, while -label stays lighter for large or short bare status figures.",
            },
          ]}
        />
      </DocSection>
    </DocPage>
  )
}
