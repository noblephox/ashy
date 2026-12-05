import { Code } from "@/components/docs/code"
import { DocPage, DocSection, Example, Rules } from "@/components/docs/doc"
import { ThemeMatrix } from "@/components/docs/theme-matrix"
import { ThemeSwitcherExample } from "@/components/examples/theme-switcher"

export const metadata = { title: "Themes" }

const CUSTOM_THEME_SNIPPET = `/* 1. Add light + dark OKLCH blocks in app/themes.css */
[data-theme="ocean"] {
  --primary: oklch(0.52 0.16 215);
  --primary-foreground: oklch(0.985 0.01 215);
  --ring: oklch(0.62 0.14 215);
  --chart-1: oklch(0.52 0.16 215);
  --chart-value: oklch(0.52 0.16 215);
}

.dark[data-theme="ocean"] {
  --primary: oklch(0.72 0.15 210);
  --primary-foreground: oklch(0.16 0.03 215);
  --ring: oklch(0.62 0.14 210);
  --chart-1: oklch(0.72 0.15 210);
  --chart-value: oklch(0.72 0.15 210);
}

/* 2. Register "ocean" in lib/themes.ts (THEME_IDS + THEMES). */`

export default function ThemesPage() {
  return (
    <DocPage
      title="Themes"
      lead="Dynamic shadcn v4 OKLCH themes with orthogonal light/dark mode, zero-FOUC SSR cookies, and harmonized chart and status palettes."
    >
      <DocSection
        id="switcher"
        title="Live switcher"
        description="Color mode (Light / Dark / System via next-themes) and color theme (data-theme on <html>) switch independently from the top bar or the command palette (⌘K)."
      >
        <Example file="components/examples/theme-switcher.tsx">
          <ThemeSwitcherExample />
        </Example>
      </DocSection>

      <DocSection
        id="matrix"
        title="Theme matrix (light & dark)"
        description="Every built-in theme rendered side-by-side in both light and dark mode, showing core surfaces, primary buttons, switch contrast, 5-stop chart palettes, and semantic status tones. Click Apply to switch the entire workspace."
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
              why: "app/layout.tsx reads the panel_theme cookie on the server and stamps data-theme onto <html> before first paint.",
            },
            {
              rule: "Orthogonal light/dark mode",
              why: "next-themes owns the .dark class and the D shortcut; useColorTheme() owns data-theme, cookie persistence, cross-tab sync, and browser theme-color.",
            },
            {
              rule: "Contrast-safe semantic tones",
              why: "Status tones (ok, warn, info, danger) stay semantic across every theme; warm themes like stone shift --warn so warnings never collide with the brand accent.",
            },
            {
              rule: "Charts and code follow automatically",
              why: "Recharts reads --chart-1..5 and --chart-value; CodeMirror and Shiki bind directly to CSS custom properties.",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="custom"
        title="Adding a custom theme"
        description="Paste any standard shadcn/ui or tweakcn Tailwind v4 OKLCH block into app/themes.css and add its metadata entry in lib/themes.ts."
      >
        <Code code={CUSTOM_THEME_SNIPPET} lang="css" caption="app/themes.css" />
      </DocSection>
    </DocPage>
  )
}
