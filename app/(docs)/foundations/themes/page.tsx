import { Code } from "@/components/docs/code"
import { DocPage, DocSection, Example, Rules } from "@/components/docs/doc"
import { ThemeMatrix } from "@/components/docs/theme-matrix"
import { ThemeSwitcherExample } from "@/components/examples/theme-switcher"

export const metadata = { title: "Themes" }

const CUSTOM_THEME_SNIPPET = `/* 1. Paste a preset from https://ui.shadcn.com/create (Base Color + Theme + Chart Color)
   into app/themes.css under [data-theme="<id>"] / .light[data-theme="<id>"] and .dark[data-theme="<id>"]. */
.light[data-theme="ocean"],
[data-theme="ocean"] {
  --background: oklch(0.976 0.014 218);
  --foreground: oklch(0.175 0.032 222);
  --card: oklch(0.996 0.004 218);
  --sidebar: oklch(0.956 0.02 218);
  --muted: oklch(0.938 0.022 218);
  --border: oklch(0.88 0.026 218);
  --primary: oklch(0.5 0.16 215);
  --primary-foreground: oklch(0.985 0.01 215);
  --ring: oklch(0.6 0.15 215);
  --chart-1: oklch(0.5 0.16 215);
  --chart-value: oklch(0.5 0.16 215);
}

.dark[data-theme="ocean"] {
  --background: oklch(0.142 0.028 222);
  --foreground: oklch(0.972 0.01 218);
  --card: oklch(0.196 0.036 222);
  --sidebar: oklch(0.168 0.032 222);
  --muted: oklch(0.255 0.04 222);
  --border: oklch(0.86 0.045 218 / 14%);
  --primary: oklch(0.72 0.15 210);
  --primary-foreground: oklch(0.16 0.035 218);
  --ring: oklch(0.62 0.14 210);
  --chart-1: oklch(0.72 0.15 210);
  --chart-value: oklch(0.72 0.15 210);
}

/* 2. Register "ocean" in lib/themes.ts (THEME_IDS + THEMES). */`

export default function ThemesPage() {
  return (
    <DocPage
      title="Themes"
      lead="16 curated shadcn v4 OKLCH themes (8 Base + 8 Color) with per-theme Background Tint, Surface Contrast, and Radius controls — orthogonal to Light/Dark mode with zero-FOUC SSR cookies."
    >
      <DocSection
        id="switcher"
        title="Live switcher"
        description="Color mode (Light / Dark / System via next-themes), 16 curated themes (8 Base + 8 Color), and per-theme Background tint (None / Subtle / Medium / Vivid), Surface contrast (Flat / Default / High), and Radius (Sharp / Default / Round) switch live from the top bar or ⌘K."
      >
        <Example file="components/examples/theme-switcher.tsx">
          <ThemeSwitcherExample />
        </Example>
      </DocSection>

      <DocSection
        id="matrix"
        title="Theme matrix (light & dark)"
        description="All 16 built-in themes rendered side-by-side in Light and Dark mode. Use the preview bar to compare Bg tint (None / Subtle / Medium / Vivid), Contrast (Flat / Default / High), and Radius (Sharp / Default / Round) live across every palette."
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
              rule: "Per-theme tint, contrast, and radius",
              why: "Default Subtle tint adds only a restrained shadcn-grade undertone (C ≈ 0.005–0.007). Each theme independently remembers its own None/Subtle/Medium/Vivid tint, Flat/Default/High contrast, and Sharp/Default/Round radius via cookie.",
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
