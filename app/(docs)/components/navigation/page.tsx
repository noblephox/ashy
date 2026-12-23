import type { Metadata } from "next"
import { PauseIcon } from "lucide-react"

import { Source } from "@/components/docs/code"
import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  Keys,
  NextLink,
  Rules,
  UseWhen,
} from "@/components/docs/doc"
import { PreviewButton } from "@/components/docs/preview-only"
import { ProjectCrumbs, ProjectPage } from "@/components/examples/crumbs"
import { EntityChipExample } from "@/components/examples/entity-chip"
import { OperatorBadgeExample } from "@/components/examples/operator-badge"
import { TabsExample } from "@/components/examples/tabs"
import { ThemeSwitcherExample } from "@/components/examples/theme-switcher"
import { PageHeader, Section } from "@/components/kit/page-header"
import { StatusBadge } from "@/components/kit/status-badge"

export const metadata: Metadata = { title: "Navigation" }

export default function NavigationPage() {
  return (
    <DocPage
      title="Navigation"
      lead="How an operator moves: the shell’s sidebar and breadcrumb between sections, PageHeader’s back button up a level, tabs and segmented controls inside a page, entity chips across to related records, and theme switching in the top bar."
    >
      <DocSection id="when" title="When to use">
        <UseWhen
          use={[
            <>
              Sections of the panel: <code>AppShell</code> nav groups (about
              eight links).
            </>,
            <>
              Views of one record: <code>Tabs</code>. A parameter of one view:{" "}
              <code>Segmented</code>.
            </>,
            <>
              A link to another record inside text, a cell, or a card:{" "}
              <code>EntityChip</code>.
            </>,
            <>
              Color mode and color theme switching in the top bar:{" "}
              <code>ThemeSwitcher</code> (or compact <code>ThemeToggle</code>).
            </>,
          ]}
          avoid={[
            {
              when: "Create, edit, or detail pages as sidebar links.",
              instead: "a button on the section page",
              href: "/components/buttons#when",
            },
            {
              when: "Opening a whole row of a list.",
              instead: "RowLink in a table",
              href: "/components/tables#list-table",
            },
            {
              when: "Filtering a list.",
              instead: "FilterBar",
              href: "/components/tables#filter-bar",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="shell"
        title="AppShell"
        description={
          <>
            The sidebar (product icon and name on one line, grouped nav, an
            optional footer such as <code>OperatorBadge</code>) and a sticky
            50px top bar (<code>h-(--shell-bar-h)</code>) with the toggle, the
            breadcrumb, page actions, and <code>ThemeSwitcher</code>. It folds
            to an icon rail on desktop (⌘B) and on tablets, and becomes a sheet
            below md. Props worth knowing: <code>crumbs</code> renames path
            segments, <code>breadcrumb</code> replaces the breadcrumb (with{" "}
            <code>AshyBreadcrumb</code> so pages can name ids through{" "}
            <code>SetCrumb</code>), <code>autoCollapse</code> folds to the rail
            between md and xl (on by default with the icon rail),{" "}
            <code>commandPalette</code> adds ⌘K.
          </>
        }
      >
        <Source file="components/examples/sidebar-auto-collapse.tsx" />
      </DocSection>

      <DocSection
        id="page-header"
        title="PageHeader and Section"
        description={
          <>
            Every page starts with a PageHeader: <code>back</code> retraces the
            tab’s journey (with its filters) and falls back to the link given;{" "}
            <code>mono</code> for identifier titles, <code>copy</code> for a
            copy button right after them; <code>meta</code> for
            badges beside the title; <code>actions</code> as a list on the title
            line, folded behind dots on a phone;{" "}
            <code>freshness</code> for a live line such as Freshness, under the
            title. Tabs never go in the header. <code>Section</code> is a titled
            block with an anchor id that labels its region.
          </>
        }
      >
        <Example>
          <div className="grid gap-6">
            <PageHeader
              mono
              back={{ href: "/demo/items", label: "All items" }}
              title="catalog-sync"
              meta={<StatusBadge look={{ tone: "ok", label: "Active" }} />}
              description="Pipeline · owner core-ops · updated 4m ago"
              actions={
                <PreviewButton variant="outline">
                  <PauseIcon data-icon="inline-start" aria-hidden />
                  Pause
                </PreviewButton>
              }
            />
            <Section
              id="nav-section-sample"
              title="Activity"
              description="Recent runs and state transitions for this item."
            >
              <p className="text-sm text-muted-foreground">Section content.</p>
            </Section>
          </div>
        </Example>
      </DocSection>

      <DocSection
        id="crumbs"
        title="Breadcrumb names"
        description={
          <>
            The group is a label, ancestors are muted links that brighten on
            hover and show a focus ring for the keyboard (never underlined
            text), and the current page is a label. Phones show the last crumb,
            sm adds the first, lg the rest. Path segments show decoded; a detail
            page whose segment is an id names itself with <code>SetCrumb</code>{" "}
            (and <code>NotFoundCrumb</code> on its 404).
          </>
        }
      >
        <Example file="components/examples/crumbs.tsx" bleed>
          {/* The top bar as /projects/1042 shows it, then the page. */}
          <div className="flex h-(--shell-bar-h) items-center border-b px-3">
            <ProjectCrumbs />
          </div>
          <div className="p-4 sm:p-6">
            <ProjectPage />
          </div>
        </Example>
      </DocSection>

      <DocSection
        id="tabs"
        title="Tabs and Segmented"
        description={
          <>
            <code>Tabs</code> split one record into views; they never move
            between records. <code>Segmented</code> switches a parameter such as
            the time range: a radiogroup with a roving tab stop. Both share one
            look: an outlined button with the chosen part pressed, hover only
            brightening the text.
          </>
        }
      >
        <Example file="components/examples/tabs.tsx">
          <TabsExample />
        </Example>
      </DocSection>

      <DocSection
        id="theme-switcher"
        title="ThemeSwitcher and ThemeToggle"
        description={
          <>
            <code>AppShell</code> mounts <code>ThemeSwitcher</code> in the top
            bar so operators can switch color mode (Light / Dark), neutral base,
            contrast level (Crisp / Balanced / Soft), and accent independently.
            Use <code>ThemeToggle</code> where you only need a compact mode
            button that toggles Light and Dark.
          </>
        }
      >
        <Example file="components/examples/theme-switcher.tsx">
          <ThemeSwitcherExample />
        </Example>
        <NextLink href="/foundations/themes" label="Explore all themes" />
      </DocSection>

      <DocSection
        id="entity-chip"
        title="EntityChip"
        description={
          <>
            A bordered h-6 pill with the kind’s icon, the name, and an arrow:
            always one line, the full name in the tooltip. Declare the kinds
            once with <code>defineEntities</code>, then{" "}
            <code>{"<Chip to={{ kind, ...params }} />"}</code> builds the URL.{" "}
            <code>muted</code> for an archived target, <code>trailing</code> for
            a short count.
          </>
        }
      >
        <Example file="components/examples/entity-chip.tsx">
          <EntityChipExample />
        </Example>
      </DocSection>

      <DocSection
        id="operator-badge"
        title="OperatorBadge"
        description="Sidebar footer identity resolved from X-Forwarded-User (falling back to Anonymous when absent) with a circular avatar and no chevrons. Display-only in headers mode; opens a clickable account / Sign out menu when logoutEndpoint or onLogout is wired."
      >
        <Example file="components/examples/operator-badge.tsx">
          <OperatorBadgeExample />
        </Example>
      </DocSection>

      <DocSection id="keyboard" title="Keyboard">
        <Keys
          items={[
            ["⌘+B / Ctrl+B", "Folds or unfolds the sidebar."],
            [
              "⌘+K / Ctrl+K",
              "Opens the command palette, when the shell has one; does nothing while a modal dialog is open.",
            ],
            ["D", "Toggles light and dark mode outside text inputs."],
            ["Tab", "The skip link comes first and jumps to the content."],
            [
              "← / →",
              "Move focus inside horizontal Tabs (↑ / ↓ for vertical Tabs; Enter or Space selects; Home and End jump to the ends).",
            ],
            [
              "← / → / ↑ / ↓",
              "Move and select inside Segmented (Home and End jump to the ends).",
            ],
          ]}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Sidebar links are sections, never actions or sub-pages.",
              why: "“New item” lives at /items/new, reached from the Items page. Items stays lit and the breadcrumb shows the chain.",
            },
            {
              rule: "Sidebar badges are counts that need action.",
              why: "Failed or degraded items needing review. A total is a stat on the page, not a badge.",
            },
            {
              rule: "Group the sidebar, about eight links.",
              why: "Separate what the operator manages (Workspace) from how the panel runs (Settings). A panel that needs a tree is two panels.",
            },
            {
              rule: "Tabs never navigate between records.",
              why: "A tab that changes which record is shown is a link; use the list or an EntityChip.",
            },
          ]}
        />
        <DesignRef section="§2 Shell Structure · §3 Buttons & Navigation Links" />
      </DocSection>
    </DocPage>
  )
}
