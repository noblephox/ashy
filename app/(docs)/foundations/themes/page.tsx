import { Code } from "@/components/docs/code"
import { DocPage, DocSection, Example, Rules } from "@/components/docs/doc"
import { ThemeMatrix } from "@/components/docs/theme-matrix"
import { ThemeSwitcherExample } from "@/components/examples/theme-switcher"

export const metadata = { title: "Themes" }

const CUSTOM_THEME_SNIPPET = `/* 1. Add Light and Dark accent tokens in app/themes.css under [data-theme="<id>"] and .dark[data-theme="<id>"]. */
.light[data-theme="ocean"],
[data-theme="ocean"] {
  --primary: oklch(0.52 0.16 215);
  --primary-foreground: oklch(0.995 0 0);
  --ring: oklch(0.52 0.14 215);
  --chart-1: oklch(0.56 0.16 215);
  --chart-2: oklch(0.64 0.14 76);
  --chart-3: oklch(0.58 0.19 258);
  --chart-4: oklch(0.57 0.19 285);
  --chart-5: oklch(0.6 0.185 355);
}

.dark[data-theme="ocean"] {
  --primary: oklch(0.58 0.15 215);
  --primary-foreground: oklch(0.995 0 0);
  --ring: oklch(0.68 0.14 215);
  --chart-1: oklch(0.68 0.15 215);
  --chart-2: oklch(0.82 0.15 80);
  --chart-3: oklch(0.67 0.17 258);
  --chart-4: oklch(0.68 0.17 285);
  --chart-5: oklch(0.69 0.165 355);
}

/* 2. Register "ocean" in lib/themes.ts (THEME_IDS + THEMES). */`

export default function ThemesPage() {
  return (
    <DocPage
      title="Themes"
      lead="Six Radix neutral scales and 6 Radix-based accents in Light and Dark mode, orthogonal to color mode, with zero-FOUC SSR cookies."
    >
      <DocSection
        id="switcher"
        title="Live switcher"
        description="The top-bar switcher opens on Light / Dark / Device, 6 neutral swatches and 6 accent swatches. All three are also in the command palette (⌘K), and D flips Light and Dark anywhere."
      >
        <Example file="components/examples/theme-switcher.tsx">
          <ThemeSwitcherExample />
        </Example>
      </DocSection>

      <DocSection
        id="matrix"
        title="Accent matrix (light & dark)"
        description="All 6 built-in accents rendered side-by-side in Light and Dark mode, on the active neutral scale, showing surfaces, primary buttons, switch contrast, chart palettes, and semantic status tones. Click Apply to switch the workspace."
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
              why: "app/layout.tsx reads the ashy_theme and ashy_gray cookies on the server and stamps data-theme and data-gray onto <html> before first paint.",
            },
            {
              rule: "One 12-step neutral scale, six to pick from",
              why: "Every surface, border and text colour is a step of one Radix neutral scale (gray, slate, mauve, sage, olive, sand), and each step has one job, so there are few, clearly separated levels and the faint tint never reads as colour.",
            },
            {
              rule: "Orthogonal mode, neutral and accent",
              why: "next-themes owns the .dark class and the D shortcut; useColorTheme() owns data-theme and data-gray, cookie persistence, cross-tab sync, and browser theme-color.",
            },
            {
              rule: "Contrast-safe semantic tones",
              why: "Status tones (ok, warn, info, danger) stay semantic and identical across every accent, owned exclusively by app/kit.css.",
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
        title="Adding a custom accent"
        description="Add Light and Dark blocks in app/themes.css and register the accent in lib/themes.ts."
      >
        <Code code={CUSTOM_THEME_SNIPPET} lang="css" caption="app/themes.css" />
      </DocSection>
    </DocPage>
  )
}
