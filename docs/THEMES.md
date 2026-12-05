# Theme Guidelines (Dynamic Shadcn OKLCH Themes)

`panel` ships with first-class dynamic shadcn v4 theming: **10 curated OKLCH themes** — each combining a **Base Color** surface tint (canvas, sidebar, elevated card, muted fills, borders, ink), a **Primary Accent**, and a **5-stop Chart Palette** (matching shadcn's `ui.shadcn.com/create` three-axis model) — orthogonal to **Light / Dark / System** color mode, persisted with zero flash of unstyled content (FOUC) and full per-request CSP nonce compliance.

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
| Canvas vs. Card | Tinted canvas (`L=0.974`–`0.978`, `C=0.011`–`0.015`, or `L=1.0` for `neutral`) with crisp elevated cards (`L≈0.996`) and deeper tinted sidebar (`L≈0.955`) | Deep hue-tinted canvas (`L=0.142`–`0.150`, `C=0.016`–`0.032`), elevated tinted cards (`L=0.195`–`0.204`), harmonized sidebar (`L≈0.172`) |
| Borders & Inputs | Solid light neutral/tinted borders (`L≈0.90`–`0.915`) | Translucent luminance borders (`11%`–`12%` border, `16%`–`17%` input) |
| Primary Button | Dark or saturated mid-tone (`L≈0.20`–`0.55`) with light text (except `amber`, which uses `L=0.82` with dark brown `L=0.28` text) | Brighter luminous accent (`L≈0.62`–`0.92`) with dark foreground where `L > 0.65` |
| Switch Thumb | `data-checked:bg-primary-foreground` (guarantees ≥ 4.5:1 contrast even on light `amber` primary!) | Same token (`data-checked:bg-primary-foreground`), unchecked thumb uses `bg-foreground` |
| Status Text (`-fg`) | Darkened (`L=0.44`–`0.50`) over `10%` tint `-bg` (clears WCAG AA 4.5:1) | Lightened (`L=0.79`–`0.84`) over `15%`–`16%` tint `-bg` |
| Shadows & Backdrops | Subtle ambient shadow (`0.16` alpha), `backdrop` `0.22` | Deep grounded shadow (`0.65` alpha), `backdrop` `0.58` |
| Scrollbars | `color-scheme: light`, `20%` → `35%` foreground mix | `color-scheme: dark`, `20%` → `35%` foreground mix |

---

## 4. Built-in Theme Matrix

All 10 ready-to-use themes are live-previewable side-by-side in both Light and Dark mode at **`/foundations/themes`**. Every non-neutral theme tints the full surface stack (`--background`, `--card`, `--sidebar`, `--secondary`, `--muted`, `--accent`, `--border`, `--foreground`, `--muted-foreground`) alongside its primary accent and chart ramp.

| Theme (`data-theme`) | Base Surface (Light / Dark) | Light Primary (`--primary`) | Dark Primary (`--primary`) | Chart Palette (`--chart-1..5`) | Special Harmonization |
|---|---|---|---|---|---|
| **`neutral`** *(default)* | Pure neutral (`C=0`) | Charcoal `0.205` · white fg | Off-white `0.922` · dark fg | Multi-hue editorial spectrum | Pure zero-chroma shadcn baseline |
| **`amber`** | Sand parchment (`H=86`) / Espresso (`H=58`) | Golden amber `0.815` · espresso fg `0.24` | Luminous gold `0.80` · espresso fg `0.22` | Honey, marigold, sienna, ochre | `--chart-value` darkened to `L=0.58` in light |
| **`blue`** | Mist (`H=248`) / Midnight Navy (`H=258`) | Cobalt `0.52` · white fg | Sky-cobalt `0.705` · deep navy fg `0.15` | Cobalt, azure, sky, sapphire, cyan | Cool Mist base inspired by shadcn `mist` |
| **`emerald`** | Mint paper (`H=158`) / Deep Pine (`H=160`) | Emerald `0.495` · white fg | Mint emerald `0.705` · forest fg `0.165` | Emerald, teal, jade, seafoam | Fresh operational / telemetry atmosphere |
| **`violet`** | Mauve (`H=298`) / Aubergine (`H=296`) | Electric violet `0.525` · white fg | Lavender-violet `0.695` · dark plum fg `0.16` | Violet, orchid, indigo, fuchsia | Soft Mauve surfaces inspired by shadcn `mauve` |
| **`rose`** | Blush linen (`H=14`) / Velvet Wine (`H=12`) | Crimson rose `0.54` · white fg | Coral rose `0.68` · dark wine fg `0.165` | Rose, berry, coral, terracotta | Expressive warm editorial contrast |
| **`slate`** | Steel slate (`H=252`) / Midnight Slate (`H=262`) | Indigo `0.475` · white fg | Sky cyan `0.70` · slate fg `0.155` | Indigo, steel blue, cyan, periwinkle | Classic cool architectural slate |
| **`stone`** | Warm Taupe (`H=72`) / Umber (`H=54`) | Terracotta `0.535` · white fg | Warm orange `0.715` · umber fg `0.185` | Terracotta, ochre, sage, clay | Shifts `--warn` to golden yellow (`H=88–92`) |
| **`olive`** | Sage linen (`H=118`) / Dark Moss (`H=124`) | Forest moss `0.47` · white fg | Luminous olive `0.755` · moss fg `0.175` | Olive, moss, chartreuse, forest | Botanical Olive base inspired by shadcn `olive` |
| **`teal`** | Aqua mist (`H=198`) / Abyssal Teal (`H=204`) | Deep teal `0.49` · white fg | Luminous aqua `0.72` · abyss fg `0.16` | Teal, cyan, turquoise, marine | High-clarity maritime / analytics palette |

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
