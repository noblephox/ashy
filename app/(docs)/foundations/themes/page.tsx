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
}

/* To let the accent follow Soft / Medium / Vivid, rename --primary, --ring and
   --chart-1..5 to --theme-primary, --theme-ring and --theme-chart-1..5. */

/* 2. Register "ocean" in lib/themes.ts (THEME_IDS + THEMES). */`

export default function ThemesPage() {
  return (
    <DocPage
      title="Themes"
      lead="Four named looks up front, each a tested preset of 12 curated OKLCH accents, 3 intensities, 28 surface bases and 7 contrast steps, built from one unified lightness ladder, orthogonal Light/Dark mode, and zero-FOUC SSR cookies."
    >
      <DocSection
        id="switcher"
        title="Live switcher"
        description="The top-bar switcher opens on Light / Dark / Device and four named looks; Customize opens the free accent, intensity, surface and contrast controls. Looks, modes and accents are also in the command palette (⌘K)."
      >
        <Example file="components/examples/theme-switcher.tsx">
          <ThemeSwitcherExample />
        </Example>
      </DocSection>

      <DocSection
        id="matrix"
        title="Theme matrix (light & dark)"
        description="All 12 built-in themes rendered side-by-side in Light and Dark mode, showing their subtle tinted surfaces, primary buttons, switch contrast, 5-stop chart palettes, and semantic status tones. Click Apply to switch the workspace."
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
              rule: "Zero-FOUC SSR via cookies",
              why: "app/layout.tsx reads the ashy_theme, ashy_base, ashy_intensity and ashy_contrast cookies on the server and stamps data-theme, data-base, data-intensity and data-contrast onto <html> before first paint — every base shares one unified OKLCH lightness ladder.",
            },
            {
              rule: "Named looks are presets, not a fifth axis",
              why: "A look (lib/themes.ts LOOKS) sets accent, intensity, surface and contrast at once through setLook(); it has a light and a dark name and follows the mode. The first look must equal the shell defaults (lib/ashy-meta.ts default*, Medium intensity). Any other combination reads Custom. A project changes its looks in that one list; keep status-like accents (copper, moss, coral, garnet, saffron, marigold) out of it.",
            },
            {
              rule: "Orthogonal mode, accent, and base",
              why: "next-themes owns the .dark class and the D shortcut; useColorTheme() owns data-theme, data-base, data-intensity, data-contrast, cookie persistence, cross-tab sync, and browser theme-color.",
            },
            {
              rule: "Accent intensity (Soft, Medium, Vivid)",
              why: "data-intensity scales the chroma of --primary, --ring and --chart-1..5 from each theme's raw --theme-* tokens, keeping lightness and hue, so button ink contrast holds; status tones are never scaled. Persisted in the ashy_intensity cookie.",
            },
            {
              rule: "Contrast-safe semantic tones",
              why: "Status tones (ok, warn, info, danger) stay semantic and identical across every theme, owned exclusively by app/kit.css.",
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
