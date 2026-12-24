import type { Metadata } from "next"
import {
  ActivityIcon,
  DatabaseIcon,
  LayersIcon,
  LayoutGridIcon,
  PanelsTopLeftIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  TerminalIcon,
} from "lucide-react"

import { Code, Source } from "@/components/docs/code"
import { DOC_ROW, DocPage, DocSection, Rules } from "@/components/docs/doc"
import { ProductMark } from "@/components/kit/app-shell"

export const metadata: Metadata = { title: "Icons" }

const PRODUCT_EXAMPLES: readonly {
  product: string
  icon: typeof PanelsTopLeftIcon
  logo?: string
  from: string
}[] = [
  {
    product: "Ashy",
    icon: PanelsTopLeftIcon,
    logo: "/logo.svg",
    from: "public/logo.svg · kitConfig.logo",
  },
  {
    product: "Workspace",
    icon: LayoutGridIcon,
    from: "lucide-react · LayoutGridIcon",
  },
  {
    product: "Catalog",
    icon: LayersIcon,
    from: "lucide-react · LayersIcon",
  },
  {
    product: "Data Hub",
    icon: DatabaseIcon,
    from: "lucide-react · DatabaseIcon",
  },
]

const SIZING = [
  {
    size: "size-3 (12px)",
    where: "Compact badges and tags in tables, EntityChip, xs buttons",
    sample: <ActivityIcon className="size-3" aria-hidden />,
  },
  {
    size: "size-3.5 (14px)",
    where: "Regular badges and tags, dense inline indicators",
    sample: <ActivityIcon className="size-3.5" aria-hidden />,
  },
  {
    size: "size-4 (16px)",
    where:
      "Buttons, inputs, menu items, sidebar links, section actions, disclosure chevrons",
    sample: <SlidersHorizontalIcon className="size-4" aria-hidden />,
  },
  {
    size: "size-5 (20px)",
    where: "EmptyState emblems and standalone card highlights",
    sample: <ShieldCheckIcon className="size-5" aria-hidden />,
  },
]

const CUSTOM_ICON_SNIPPET = `import type { ProductIcon } from "@/components/kit/app-shell"

export const BrandMarkIcon: ProductIcon = ({ className, ...props }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect width="18" height="18" x="3" y="3" rx="2" />
    <path d="M3 9h18" />
    <path d="M9 21V9" />
  </svg>
)

// kit.config.ts
export const kitConfig: KitConfig = {
  ...ashyMeta,
  icon: BrandMarkIcon,
}`

export default function IconsPage() {
  return (
    <DocPage
      title="Icons"
      lead={
        <p>
          Icons come from{" "}
          <code className="font-mono text-sm">lucide-react</code>, which ships
          with the template and shares a consistent 2px stroke weight on a
          24&times;24 grid. Every panel also declares one product mark in{" "}
          <code className="font-mono text-sm">kit.config.ts</code>; the favicon
          is a file in <code className="font-mono text-sm">app/</code>.
        </p>
      }
    >
      <DocSection
        id="product-mark"
        title="The product mark"
        description={
          <>
            The icon on a themed primary tile, followed by the product name on
            one line—no subtitle, version, or environment tag underneath.{" "}
            <code>ProductMark</code> is rendered automatically by{" "}
            <code>AppShell</code> from its <code>product</code> and{" "}
            <code>icon</code> props.
          </>
        }
      >
        <ul className="surface-divided sm:grid-cols-2">
          {PRODUCT_EXAMPLES.map((project) => (
            <li key={project.product} className="grid gap-1 p-3">
              <div
                data-sidebar-surface=""
                className="rounded-lg bg-sidebar px-3 py-2"
              >
                <ProductMark
                  product={project.product}
                  icon={project.icon}
                  logo={project.logo}
                />
              </div>
              <code className="px-2 font-mono text-xs text-muted-foreground">
                {project.from}
              </code>
            </li>
          ))}
        </ul>
      </DocSection>

      <DocSection
        id="sizing"
        title="Sizing and accessibility"
        description={
          <>
            Stick to the optical sizes below. Always pass <code>aria-hidden</code>{" "}
            on decorative icons next to visible text, and put an{" "}
            <code>aria-label</code> on icon-only buttons instead of the SVG.
          </>
        }
      >
        <dl className="surface-divided">
          {SIZING.map((item) => (
            <div key={item.size} className={DOC_ROW}>
              <dt className="flex items-center gap-2.5 text-sm font-medium">
                <span className="flex size-8 items-center justify-center rounded-md bg-muted text-foreground">
                  {item.sample}
                </span>
                <code className="font-mono text-xs">{item.size}</code>
              </dt>
              <dd className="flex items-center text-sm text-muted-foreground">
                {item.where}
              </dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap items-center gap-3 surface p-(--surface-pad) text-sm text-muted-foreground">
          <TerminalIcon className="size-4 text-foreground" aria-hidden />
          <span>
            Inside <code>Button</code>, add{" "}
            <code className="font-mono text-xs text-foreground">
              data-icon=&quot;inline-start&quot;
            </code>{" "}
            or{" "}
            <code className="font-mono text-xs text-foreground">
              data-icon=&quot;inline-end&quot;
            </code>{" "}
            so button padding balances automatically.
          </span>
        </div>
      </DocSection>

      <DocSection
        id="custom-mark"
        title="Custom SVG product mark and favicon"
        description={
          <>
            When you want a custom brand mark instead of a Lucide icon, export a
            component matching <code>ProductIcon</code> (accepting{" "}
            <code>className</code> and <code>aria-hidden</code>) and wire it
            into <code>kit.config.ts</code>. For the favicon and the Apple touch
            icon, replace <code>app/icon.svg</code> and{" "}
            <code>app/apple-icon.png</code>. To draw them in code from{" "}
            <code>ashyMeta.brand</code> instead, follow the comment in{" "}
            <code>lib/brand-mark.tsx</code>.
          </>
        }
      >
        <Code code={CUSTOM_ICON_SNIPPET} lang="tsx" />
        <Source file="lib/brand-mark.tsx" />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Import icons from lucide-react with the *Icon suffix.",
              why: "Consistent naming (PlusIcon, SettingsIcon) distinguishes icon components from domain types and keeps imports uniform.",
            },
            {
              rule: "Always add aria-hidden on decorative icons.",
              why: "Screen readers announce the button or badge text; reading raw SVG paths or titles adds noise.",
            },
            {
              rule: "Match stroke weight and use currentColor on custom SVGs.",
              why: "A 2px stroke on a 24×24 viewBox with currentColor blends seamlessly with Lucide and adapts to every light and dark theme.",
            },
            {
              rule: "No emoji in UI chrome.",
              why: "Emoji render differently across platforms and break the calm, monochrome geometry of the interface.",
            },
          ]}
        />
      </DocSection>
    </DocPage>
  )
}
