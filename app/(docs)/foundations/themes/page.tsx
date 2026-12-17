import { Code } from "@/components/docs/code"
import { DocPage, DocSection, Example, Rules } from "@/components/docs/doc"
import { ThemeMatrix } from "@/components/docs/theme-matrix"
import { ThemeSwitcherExample } from "@/components/examples/theme-switcher"

export const metadata = { title: "Themes" }

const CUSTOM_THEME_SNIPPET = `// scripts/palette/spec.mjs: an accent is one degree on the accent curve
// (Tailwind v4's hues at ACCENT_STEP). The generator derives its fill,
// hover, text, edge and knob (focus rings stay neutral), checks every rule
// in docs/COLOR.md, and refuses to write a palette that breaks one.
export const ACCENTS = [
  // ...
  { id: "orchid", label: "Orchid", description: "Pink-violet.", hue: 310 },
]

// then: npm run palette && npm run palette:check`

export default function ThemesPage() {
  return (
    <DocPage
      title="Themes"
      lead="Two modes (Light with a collapsible night sidebar, and Dark), three contrast levels, eight bases and fourteen accents, generated from one geometric ladder that works for any hue, with zero-FOUC SSR cookies."
    >
      <DocSection
        id="switcher"
        title="Live switcher"
        description="The top-bar switcher opens on Light / Dark, the contrast level (Crisp / Balanced / Soft), 8 base swatches and 14 accent swatches. All are also in the command palette (⌘K), and D toggles Dark anywhere."
      >
        <Example file="components/examples/theme-switcher.tsx">
          <ThemeSwitcherExample />
        </Example>
      </DocSection>

      <DocSection
        id="matrix"
        title="Accent matrix"
        description="All 14 built-in accents rendered in Light (with its night sidebar) and Dark, on the active base and contrast level, showing surfaces, primary buttons, switch contrast, chart palettes, and semantic status tones. Click Apply to switch the workspace."
      >
        <ThemeMatrix />
      </DocSection>

      <DocSection
        id="architecture"
        title="How it works"
        description="Themes are pure CSS custom properties — zero runtime style injection, fully compatible with strict per-request CSP nonces."
      >
        <Rules
          items={[
            {
              rule: "Zero-FOUC SSR via cookie",
              why: "app/layout.tsx reads the ashy_mode, ashy_theme, ashy_gray and ashy_contrast cookies on the server and stamps data-mode, data-theme, data-gray and data-contrast onto <html> before first paint.",
            },
            {
              rule: "Generated, never hand-picked",
              why: "Every colour comes from scripts/palette/spec.mjs: each surface, outline and highlight is an offset from the card (contrast and tint) that holds for any hue, and an accent is a degree on one curve. npm run palette refuses to write anything that breaks a rule in docs/COLOR.md.",
            },
            {
              rule: "Orthogonal mode, contrast, base and accent",
              why: "useColorTheme() owns the mode (data-mode and the .light / .dark class, the D shortcut), data-theme, data-gray and data-contrast, cookie persistence, cross-tab sync, and browser theme-color.",
            },
            {
              rule: "Contrast-safe semantic tones",
              why: "Status tones (ok, warn, info, danger) stay semantic and identical across every accent, generated once per mode into app/themes.css from scripts/palette/spec.mjs.",
            },
            {
              rule: "Charts and code follow automatically",
              why: "Recharts reads --chart-1..6 and --chart-value, greys of the base in every accent; CodeMirror and Shiki bind directly to CSS custom properties.",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="custom"
        title="Adding a custom accent"
        description="Add a degree to the spec and regenerate; the switcher, command palette and this page pick it up. See docs/COLOR.md for the rules."
      >
        <Code code={CUSTOM_THEME_SNIPPET} lang="ts" caption="scripts/palette/spec.mjs" />
      </DocSection>
    </DocPage>
  )
}
