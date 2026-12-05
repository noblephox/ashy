# Theme Guidelines (Dynamic Shadcn OKLCH Themes)

`panel` ships with first-class dynamic shadcn v4 theming: **8 curated OKLCH themes** orthogonal to **Light / Dark / System** color mode, persisted with zero flash of unstyled content (FOUC) and full per-request CSP nonce compliance.

---

## 1. Architecture Overview

Theming is split into **two independent axes** on `<html>`:

| Axis | DOM Attribute | Owner | Persistence | Shortcut |
|---|---|---|---|---|
| **Color mode** | `class="dark"` (or absent) | `next-themes` (`components/theme-provider.tsx`) | `localStorage` (`theme`) | `D` (toggles light ↔ dark) |
| **Color theme** | `data-theme="<id>"` | `useColorTheme()` (`components/theme-provider.tsx`) | Cookie (`panel_theme`) + `localStorage` (`panel:theme`) | Top bar `ThemeSwitcher` & `⌘K` |

### Why Zero-FOUC Works Under Strict CSP
1. `proxy.ts` generates a per-request CSP nonce (`lib/csp.ts`), making `app/layout.tsx` dynamic on every request.
2. `app/layout.tsx` reads the `panel_theme` cookie on the server (`cookies()`) and stamps `data-theme={initialTheme}` directly onto `<html>` in the SSR HTML — **no extra inline script required**.
3. `next-themes` receives the same CSP `nonce` for its dark-mode no-flash script.
4. Switching themes in the browser sets `document.documentElement.dataset.theme`, briefly toggles `data-theme-switching` (suppressing CSS transitions for 1 frame so colors swap atomically without muddy mid-frame blends), writes both cookie (`SameSite=Lax`, 1 year) and `localStorage` (for cross-tab `storage` sync), and updates `<meta name="theme-color">` from `getComputedStyle(document.body).backgroundColor`.

---

## 2. CSS Layering & Token Contract

Loaded in strict order inside `app/globals.css`:

```
app/globals.css   → Tailwind v4 + tw-animate-css + Base UI state variants + @theme inline
  ├── ./themes.css  → Light ([data-theme="..."]) & Dark (.dark[data-theme="..."]) palettes
  ├── ./kit.css     → Semantic status tones (ok/info/warn/danger), surfaces, rows, scrollbars
  └── ./panel.css   → Project-local overrides (loaded last)
```

### Key Token Groups
1. **Surfaces & text**: `--background`, `--foreground`, `--card`, `--card-foreground`, `--popover`, `--popover-foreground`, `--sidebar`, `--sidebar-foreground`.
2. **Interactive roles**: `--primary` / `--primary-foreground`, `--secondary` / `--secondary-foreground`, `--muted` / `--muted-foreground`, `--accent` / `--accent-foreground`, `--destructive`, `--border`, `--input`, `--ring`.
3. **Charts**: `--chart-1`..`--chart-5` (5 distinct, mode-adapted series colors) + `--chart-value` (guaranteed high-contrast line/dot stroke on both light and dark cards).
4. **Semantic status tones (`app/kit.css`)**: `--ok`/`--ok-fg`/`--ok-bg`, `--info`/`--info-fg`/`--info-bg`, `--warn`/`--warn-fg`/`--warn-bg`, `--danger-fg`/`--danger-bg`.
5. **Typography & shape**: `--radius`, `--theme-font-sans`, `--theme-font-heading`, `--theme-font-mono`, `--theme-font-serif`.

### Third-Party Components Follow Automatically
- **Recharts (`components/ui/chart.tsx`, `TimeSeries`)**: reads `var(--chart-1..5)` and `var(--chart-value)` directly; tooltips use `bg-popover text-popover-foreground shadow-popup`.
- **CodeMirror (`components/kit/code-editor-impl.tsx`)**: binds editor background, selection, cursor, gutter, and syntax tokens directly to CSS custom properties (`theme="none"`).
- **Shiki docs blocks (`components/docs/code.tsx`, `app/(docs)/docs.css`)**: uses `createCssVariablesTheme` mapped to `--foreground`, `--muted-foreground`, `--info-fg`, `--ok-fg`, `--danger-fg`, and `--chart-1`.

---

## 3. Light vs. Dark Mode Behavior

| Visual Property | Light Mode (`:root`) | Dark Mode (`.dark`) |
|---|---|---|
| Canvas vs. Card | Both white (`L=1.0`) or subtle warm/cool paper (`L=0.992`); cards framed by `ring-foreground/10` | Deep canvas (`L=0.145`–`0.155`), elevated cards/popovers (`L=0.195`–`0.208`) |
| Borders & Inputs | Solid light neutral/tinted borders (`L≈0.90`–`0.915`) | Translucent luminance borders (`11%`–`12%` border, `16%`–`17%` input) |
| Primary Button | Dark or saturated mid-tone (`L≈0.20`–`0.55`) with light text (except `amber`, which uses `L=0.82` with dark brown `L=0.28` text) | Brighter luminous accent (`L≈0.62`–`0.92`) with dark foreground where `L > 0.65` |
| Switch Thumb | `data-checked:bg-primary-foreground` (guarantees ≥ 4.5:1 contrast even on light `amber` primary!) | Same token (`data-checked:bg-primary-foreground`), unchecked thumb uses `bg-foreground` |
| Status Text (`-fg`) | Darkened (`L=0.44`–`0.50`) over `10%` tint `-bg` (clears WCAG AA 4.5:1) | Lightened (`L=0.79`–`0.84`) over `15%`–`16%` tint `-bg` |
| Shadows & Backdrops | Subtle ambient shadow (`0.16` alpha), `backdrop` `0.22` | Deep grounded shadow (`0.65` alpha), `backdrop` `0.58` |
| Scrollbars | `color-scheme: light`, `20%` → `35%` foreground mix | `color-scheme: dark`, `20%` → `35%` foreground mix |

---

## 4. Built-in Theme Matrix

All 8 themes are live-previewable side-by-side in both Light and Dark mode at **`/foundations/themes`**.

| Theme (`data-theme`) | Surface Tone | Light Primary (`--primary`) | Dark Primary (`--primary`) | Chart Character (`--chart-1..5`) | Special Harmonization |
|---|---|---|---|---|---|
| **`neutral`** *(default)* | Pure neutral (`C=0`) | Charcoal `oklch(0.205 0 0)` · white fg | Off-white `oklch(0.922 0 0)` · dark fg | Multi-hue balanced spectrum (blue, emerald, amber, violet, rose) | Classic monochrome shadcn baseline |
| **`amber`** | Pure neutral (`C=0`) | Golden amber `oklch(0.82 0.185 84.4)` · espresso fg `0.279` | Luminous gold `oklch(0.795 0.184 86.0)` · espresso fg `0.279` | Warm honey-to-ochre gradient (`H=46–91`) | `--chart-value` darkened to `L=0.62` in light so 2px lines read clearly |
| **`blue`** | Pure neutral (`C=0`) | Cobalt `oklch(0.546 0.245 262.9)` · crisp white fg | Luminous sky-cobalt `oklch(0.70 0.17 254)` · deep navy fg `0.16` | Cobalt → azure → cyan → indigo (`H=211–277`) | High-clarity corporate & engineering default |
| **`emerald`** | Pure neutral (`C=0`) | Deep emerald `oklch(0.508 0.148 152.5)` · white fg | Mint emerald `oklch(0.696 0.17 162.5)` · forest fg `0.18` | Emerald → teal → seafoam (`H=148–195`) | Crisp operational / telemetry look |
| **`violet`** | Pure neutral (`C=0`) | Deep violet `oklch(0.541 0.245 293.0)` · white fg | Soft lavender-violet `oklch(0.675 0.205 293.5)` · dark plum fg | Violet → purple → indigo → orchid (`H=277–323`) | Modern analytics & creative workspaces |
| **`rose`** | Pure neutral (`C=0`) | Crimson rose `oklch(0.556 0.228 16.4)` · white fg | Coral rose `oklch(0.665 0.225 16.4)` · dark wine fg | Rose → pink → warm coral (`H=11–56, 350`) | Expressive editorial contrast |
| **`slate`** | Cool blue-tinted (`H≈248–265`) | Indigo `oklch(0.488 0.217 264.4)` on cool mist canvas `0.992` | Sky cyan `oklch(0.685 0.169 237.3)` on deep navy slate `0.149` | Indigo → sky → cyan → cool steel (`H=211–280`) | Entire surface & sidebar stack shifts cool (`--shell-line` adapts automatically) |
| **`stone`** | Warm paper-tinted (`H≈50–85`) | Terracotta `oklch(0.553 0.195 38.4)` on warm paper `0.993` | Warm orange `oklch(0.705 0.185 47.6)` on warm charcoal `0.155` | Terracotta → ochre → olive → stone (`H=24–152`) | Shifts `--warn` to golden yellow (`H=88–92`) so warnings never collide with terracotta primary |

---

## 5. Adding a Custom Theme (shadcn / tweakcn)

1. **Add CSS blocks in `app/themes.css`**:
   ```css
   [data-theme="ocean"] {
     --primary: oklch(0.52 0.16 215);
     --primary-foreground: oklch(0.985 0.01 215);
     --ring: oklch(0.62 0.14 215);
     --chart-1: oklch(0.52 0.16 215);
     --chart-2: oklch(0.62 0.14 195);
     --chart-3: oklch(0.58 0.15 245);
     --chart-4: oklch(0.46 0.13 215);
     --chart-5: oklch(0.72 0.12 185);
     --chart-value: oklch(0.52 0.16 215);
     --sidebar-primary: oklch(0.52 0.16 215);
     --sidebar-primary-foreground: oklch(0.985 0.01 215);
     --sidebar-ring: oklch(0.62 0.14 215);
   }

   .dark[data-theme="ocean"] {
     --primary: oklch(0.72 0.15 210);
     --primary-foreground: oklch(0.16 0.03 215);
     --ring: oklch(0.62 0.14 210);
     --chart-1: oklch(0.74 0.15 210);
     --chart-2: oklch(0.78 0.14 185);
     --chart-3: oklch(0.68 0.16 245);
     --chart-4: oklch(0.82 0.11 200);
     --chart-5: oklch(0.64 0.14 230);
     --chart-value: oklch(0.74 0.15 210);
     --sidebar-primary: oklch(0.72 0.15 210);
     --sidebar-primary-foreground: oklch(0.16 0.03 215);
     --sidebar-ring: oklch(0.62 0.14 210);
   }
   ```
2. **Register metadata in `lib/themes.ts`**: append `"ocean"` to `THEME_IDS` and its `{ id, label, description, surface, swatch }` entry to `THEMES`.
3. **Optional custom fonts or radius**: override `--theme-font-sans`, `--theme-font-heading`, `--theme-font-mono`, or `--radius` inside `[data-theme="ocean"]`.
4. **Verify**: run `npm test` (`tests/themes.test.tsx` validates every registered theme has both light and dark CSS blocks) and inspect `/foundations/themes` in both Light and Dark mode.

### Contrast Checklist for Custom Themes
- `--primary-foreground` on `--primary`: **≥ 4.5:1** in both Light and Dark (also powers `Switch` thumb!).
- `--muted-foreground` on `--muted` and `--card`: **≥ 4.5:1** (keep light `L ≤ 0.54`, dark `L ≥ 0.70`).
- `--chart-value` on `--card`: clearly legible as a 2px line (avoid light `L > 0.72` on white cards).
- If `--primary` sits in the orange range (`H ≈ 30–55`), override `--warn` / `--warn-fg` / `--warn-bg` to a distinct yellow (`H ≈ 88–92`), as `stone` does.
