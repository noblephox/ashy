import { DocPage, DocSection, NextLink, Rules } from "@/components/docs/doc"
import { RowLink } from "@/components/kit/row-link"

const SECTIONS = [
  {
    href: "/foundations/color",
    title: "Foundations",
    body: "Color, themes, typography, layout, motion, and icons: the tokens every screen is built from.",
  },
  {
    href: "/components/buttons",
    title: "Components",
    body: "Each kit component with when to use it, its states, its keyboard behavior, and its rules.",
  },
  {
    href: "/patterns/list-page",
    title: "Patterns",
    body: "Components composed into real screens: list, detail, forms, settings, dashboard, and data.",
  },
  {
    href: "/layouts",
    title: "Screens",
    body: "The Workspace demo panel running on a mock backend, built only from the kit.",
  },
]

export default function OverviewPage() {
  return (
    <DocPage
      title="Ashy"
      lead={
        <>
          <p>
            A self-contained Next.js 16, Tailwind CSS v4, and Base UI template
            for internal operations and admin consoles. It ships the shell,
            layouts, dynamic shadcn OKLCH themes, components, data hooks, and a
            full Operations Fleet demo out of the box.
          </p>
          <p className="mt-3">
            Start a new repository from this template, adjust{" "}
            <code className="font-mono text-sm">lib/ashy-meta.ts</code> and{" "}
            <code className="font-mono text-sm">kit.config.ts</code>, and build
            screens from{" "}
            <code className="font-mono text-sm">components/kit</code>,{" "}
            <code className="font-mono text-sm">lib</code>, and{" "}
            <code className="font-mono text-sm">hooks</code>. Everything shown
            here is the real component, not a picture of it.
          </p>
        </>
      }
    >
      <DocSection
        id="what-is-here"
        title="What is here"
        description="Four sections, in the order you need them when building a panel."
      >
        <ul className="surface-divided sm:grid-cols-2">
          {SECTIONS.map((section) => (
            <li key={section.href} className="h-full">
              <div className="row-host grid h-full gap-1 p-(--surface-pad)">
                <RowLink href={section.href} label={`Open ${section.title}`} />
                <span className="font-medium">{section.title}</span>
                <span className="text-sm text-muted-foreground">
                  {section.body}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </DocSection>

      <DocSection
        id="direction"
        title="Direction"
        description="An operator’s console: dense, factual, and calm. It shows what state things are in and how fresh that knowledge is."
      >
        <Rules
          items={[
            {
              rule: "Legible at a glance.",
              why: "State, age, and figures read before anything else: a badge with a word, “updated 12s ago”, and numbers that line up.",
            },
            {
              rule: "Never decorative.",
              why: "Semantic surfaces, one theme accent, and 1px rings over shadows. No gradients, no hero numbers, no card per fact.",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="how-to-start"
        title="How to start"
        description={
          <>
            Create a repo from this template, set your product name and default
            theme, point <code>BACKEND_URL</code> at your API, and build your
            first screen under <code>app/(app)/</code>. Explore the built-in{" "}
            <code>Themes</code> system or open the live Workspace demo to see
            every pattern wired together.
          </>
        }
      >
        <div className="flex flex-wrap gap-3">
          <NextLink href="/start" label="Quick start checklist" />
          <NextLink href="/foundations/themes" label="Explore themes" />
          <NextLink href="/demo" label="Open Workspace demo" />
        </div>
      </DocSection>

      <DocSection
        id="decisions"
        title="Decisions this template makes"
        description="Each rule settles a question once, so screens stay coherent as a panel grows."
      >
        <Rules
          items={[
            {
              rule: "Optional built-in auth flows, upstream-owned sessions.",
              why: "Ashy owns UI, safe redirects, and proxy-boundary trust (public, headers with X-Forwarded-User, proxy with /login and OperatorBadge Sign out, and scoped SSO via docs/AUTH.md); verification and cookies stay in your upstream gateway.",
            },
            {
              rule: "Dynamic shadcn OKLCH themes with orthogonal dark mode.",
              why: "Eight bases, three contrast levels and fourteen accents (app/themes.css, generated) switch at runtime with zero FOUC and zero runtime style injection, while keeping strict CSP compliance.",
            },
            {
              rule: "Status colors come from five semantic tones, never raw Tailwind palettes.",
              why: "Each project maps its own domain states onto ok, info, warn, danger, and neutral once with defineStatuses(), so status meaning stays legible in every theme.",
            },
            {
              rule: "One sidebar shell for panels and docs alike.",
              why: "AppShell holds grouped sections and attention counts, collapses to an icon rail, becomes a sheet on phones, and includes the top-bar ThemeSwitcher and ⌘K palette.",
            },
            {
              rule: (
                <>
                  Identifiers in <code>font-mono</code>, every number in{" "}
                  <code>tabular-nums</code>.
                </>
              ),
              why: "Item IDs, slugs, and keys must read as the exact string the API takes. Numbers in columns must line up.",
            },
            {
              rule: "Unknown is not zero.",
              why: "Formatters in lib/format.ts return “—” for missing values instead of inventing 0 or 0%.",
            },
          ]}
        />
      </DocSection>
    </DocPage>
  )
}
