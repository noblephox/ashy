# Theme Guidelines (Dynamic Shadcn OKLCH Themes)

`ashy` ships with first-class dynamic shadcn v4 theming: **12 curated OKLCH accents (`data-theme`)** paired with **28 surface bases (`data-base`: Monochrome + 9 hue families in 3 tint strengths)** at **7 contrast steps (`data-contrast`)**, all on one shared lightness ladder — orthogonal to **Light / Dark / System** color mode, persisted with zero flash of unstyled content (FOUC) and full per-request CSP nonce compliance.

---

## 0. Looks first, axes underneath

The top bar's switcher opens on named **looks** (`LOOKS` in `lib/themes.ts`): Graphite / Paper (the default: ash, medium, mono, contrast 5), Night / Linen, Slate, High contrast. A look only sets the five axes below; "Customize accent, surface, contrast" opens them, and any other combination shows as "Custom". The first look must equal the defaults (`resolveDefaults(ashyMeta)`, `tests/themes.test.tsx`). `setLook()` and the ⌘K "Look: ..." actions apply one. Accents that read as status colours (copper, moss, coral, garnet; also saffron and marigold, close to Warning in dark) stay out of the looks.

**Everyday comfort (2026-12-12 colour round, `ISSUES.md` FIX-047):**
- Dark "Graphite": canvas 0.18, card 0.225, popover 0.268 at contrast 5; body text 0.92 (raised on 2026-12-12 from 0.875: the page read too grey), muted 0.705. Contrast steps run canvas 0.24 to 0.15 in even 0.015 gaps; body text follows them a little, muted text rises at the low steps so it stays 4.5:1 on fills.
- Light "Paper": canvas and sidebar 0.95 (one tone, the top bar too), card 0.975, popover 0.993; body text 0.235, muted 0.465. The card moves less than the canvas across the contrast steps.
- `--placeholder` is its own token (lighter than muted). The focus ring is clamped per mode (light at most L 0.56, dark at least 0.64), so it is at least 3:1 on any surface; ash light has a crisp dark ring with a 16% halo. Checkbox and radio edges are at least 3:1.
- States: a healthy state (Normal, Active, Enabled) is the neutral grey pill; Warning is amber (hue 70 to 80), lighter than Critical, so colour-blind readers tell them apart; solid warn and danger fills are calmer in dark. Meters above their warning level use `bg-warn`.
- Charts: ash's ink is a neutral (dark grey in light, light grey in dark); other accents use a calmed ink of their hue. Normal is `--chart-grey`; the grey steps are clean neutrals, at least 3:1 on cards. Show the ink and two greys at most, and fold the rest into "Other".

## 1. Architecture Overview

Theming is split into **five independent axes** on `<html>`:

| Axis | DOM Attribute | Owner | Persistence | Shortcut |
|---|---|---|---|---|
| **Color mode** | `class="dark"` (or absent) | `next-themes` (`components/theme-provider.tsx`) | `localStorage` (`theme`) | `D` (toggles light ↔ dark) |
| **Accent theme** | `data-theme="<id>"` | `useColorTheme()` (`components/theme-provider.tsx`) | Cookie (`ashy_theme`) + `localStorage` (`ashy:theme`) | Top bar `ThemeSwitcher` & `⌘K` |
| **Accent intensity** | `data-intensity="soft\|medium\|vivid"` | `useColorTheme()` (`colorIntensity`) | Cookie (`ashy_intensity`) + `localStorage` (`ashy:intensity`) | Top bar `ThemeSwitcher` (under Theme) |
| **Surface base** | `data-base="mono\|<family>-<tint>"` | `useColorTheme()` (`components/theme-provider.tsx`) | Cookie (`ashy_base`) + `localStorage` (`ashy:base`) | Top bar `ThemeSwitcher` (Base & Tint) |
| **Contrast** | `data-contrast="1".."7"` (5 standard) | `useColorTheme()` (`colorContrast`) | Cookie (`ashy_contrast`) + `localStorage` (`ashy:contrast`) | Top bar `ThemeSwitcher` (Contrast) |

### Why Zero-FOUC Works Under Strict CSP
1. `proxy.ts` generates a per-request CSP nonce (`lib/csp.ts`), making `app/layout.tsx` dynamic on every request.
2. `app/layout.tsx` reads the `ashy_theme`, `ashy_base`, `ashy_intensity` and `ashy_contrast` cookies on the server (`cookies()`) and stamps `data-theme`, `data-base`, `data-intensity` and `data-contrast` directly onto `<html>` in the SSR HTML — **no extra inline script required**.
3. `next-themes` receives the same CSP `nonce` for its dark-mode no-flash script.
4. Switching accents or bases sets `document.documentElement.dataset.theme` / `dataset.base`, briefly toggles `data-theme-switching` (suppressing CSS transitions for 1 frame so colors swap atomically without muddy mid-frame blends), writes cookies (`SameSite=Lax`, 1 year) and `localStorage` (for cross-tab `storage` sync), and updates `<meta name="theme-color">` from `getComputedStyle(document.body).backgroundColor`.

---

## 2. CSS Layering & Token Contract

Loaded in strict order inside `app/globals.css`:

```
app/globals.css   → Tailwind v4 + tw-animate-css + Base UI state variants + @theme inline
  ├── ./themes.css  → 7 contrast steps ([data-contrast]) + 28 bases ([data-base]) + 12 accents ([data-theme]) + intensity, in Light & Dark
  ├── ./kit.css     → Semantic status tones (ok/info/warn/danger), derived --chart-value & --popover
  └── ./ashy.css    → Project-local overrides (loaded last)
```

### Key Token Groups
1. **Surfaces & text (`data-base`)**: `--background`, `--foreground`, `--card`, `--card-foreground`, `--popover`, `--popover-foreground`, `--sidebar`, `--sidebar-foreground`, `--secondary`, `--muted`, `--accent`, `--border`, `--input`. Every base shares one lightness ladder parameterized by `--base-l` (from `data-contrast`, never from a base), `--base-h`, `--base-w`, and `--base-t`.
2. **Accent & focus (`data-theme` + `data-intensity`)**: a theme sets the raw `--theme-primary`, `--theme-ring` and `--primary-foreground`; one shared rule at the bottom of `app/themes.css` derives `--primary` and `--ring` from them at the current intensity (chroma scaled, lightness and hue kept) plus `--sidebar-primary`, `--sidebar-primary-foreground`, `--sidebar-ring`.
3. **Charts (`data-theme` + `data-intensity`)**: raw `--theme-chart-1`..`5`, derived into `--chart-1`..`--chart-5` (5 distinct, mode-adapted series colors) + `--chart-value`, the ink single-series charts are drawn in. A theme does not set `--chart-value`: `app/kit.css` derives it from `--chart-1` so it stays readable and never looks like a status colour.
4. **Semantic status tones (`app/kit.css`, identical in every theme; a theme must not set them)**: `--ok`/`--ok-fg`/`--ok-bg`, `--info`/`--info-fg`/`--info-bg`, `--warn`/`--warn-fg`/`--warn-bg`, `--danger-fg`/`--danger-bg`, plus `--destructive` on `:root`/`.dark`.
5. **Typography & shape**: `--radius`, `--theme-font-sans`, `--theme-font-heading`, `--theme-font-mono`, `--theme-font-serif`.

### Third-Party Components Follow Automatically
- **Recharts (`components/ui/chart.tsx`, `TimeSeries`)**: reads `var(--chart-1..5)` and `var(--chart-value)` directly; tooltips use `bg-popover text-popover-foreground shadow-popup`.
- **CodeMirror (`components/kit/code-editor-impl.tsx`)**: binds editor background, selection, cursor, gutter, and syntax tokens directly to CSS custom properties (`theme="none"`).
- **Shiki docs blocks (`components/docs/code.tsx`, `app/(docs)/docs.css`)**: uses `createCssVariablesTheme` mapped to `--foreground`, `--muted-foreground`, `--info-fg`, `--ok-fg`, `--danger-fg`, and `--chart-1`.

---

## 3. Light vs. Dark Mode Surface Ladder

| Visual Property | Light Mode (`:root`) | Dark Mode (`.dark`) |
|---|---|---|
| Elevation order | `Sidebar (-0.024)` < `Canvas (--base-l)` < `Card (0.995)` < `Popover (0.998)` | `Canvas (--base-l, darkest)` < `Sidebar (+0.024)` < `Card (+0.045)` < `Popover (+0.097)` |
| Contrast (canvas, every base) | `1 (0.912)`, `2 (0.922)`, `3 (0.932)`, `4 (0.946)`, `5 (0.960, default)`, `6 (0.970)`, `7 (0.980)` | `1 (0.225)`, `2 (0.2075)`, `3 (0.190)`, `4 (0.1725)`, `5 (0.155, default)`, `6 (0.1375)`, `7 (0.120)`: even 0.0175 steps |
| Tint strengths | `Mist (0.38)`, `Haze (0.68)`, `Deep (1.0)` across 9 hue families | Same 3 tint strengths at 0.4× the light chroma (background `≤ 0.0096 × weight`): in the dark a tint fills the eye for hours, so it stays near the edge of notice |
| Borders & Inputs | Solid light neutral/tinted borders (`-0.088` border, `-0.122` input) | Translucent luminance borders (`9%` border, `20%` input) |
| Primary Button | Every accent guarantees `>= 4.5:1` `--primary-foreground` on `--primary` | Luminous accents with dark ink (`>= 4.5:1`) |
| Accent intensity | `data-intensity`: Soft (accent chroma ×0.6, charts ×0.75), Medium (×0.8, ×0.875, default), Vivid (×1) | Same |
| Switch Thumb | `data-checked:bg-primary-foreground` | Same token (`data-checked:bg-primary-foreground`), unchecked thumb uses `bg-foreground` |
| Status Text (`-fg`) | Darkened (`L=0.44–0.50`) over `10%–13%` tint `-bg` (clears WCAG AA 4.5:1) | Lightened (`L=0.79–0.84`) over `15%–16%` tint `-bg` |

**Legacy base ids.** Before contrast was its own control, the neutrals were bases: `smoke`, `flint` and `carbon`. `readBase()` in `lib/themes.ts` still reads them (cookies, `ashyMeta.defaultBase`) as `mono` at contrast 3, 5 and 7; `readContrast()` reads the three-level names `low` / `standard` / `high` as 3 / 5 / 7 (the same canvases). Light step 1 stops at 0.912: below that, muted text on the light sidebar hover falls under AA.

---

## 4. Built-in Accents & Suggested Bases

All **12 accents** are live-previewable side-by-side in both Light and Dark mode at **`/foundations/themes`**. Every accent offers **all 28 bases** (`mono` plus all 9 tinted families in `mist`, `haze`, `deep`), each at any of the 7 contrast steps; every pairing clears the contrast checks at every contrast and intensity (`tests/theme-colours.test.ts`). The switcher lists Monochrome and each accent's **3 suggested families** first, then the other six under "Other bases":

| Accent (`data-theme`) | Suggested Base Families | Primary Character |
|---|---|---|
| **`ash`** *(default)* | `nord`, `stone`, `dusk` | Pure charcoal / alabaster monochrome |
| **`frost`** | `nord`, `stone`, `sage` | Icy steel blue (`H=234–240`) |
| **`lagoon`** | `tide`, `midnight`, `clay` | Coastal teal-cyan (`H=205–212`) |
| **`spearmint`** | `sage`, `midnight`, `stone` | Crisp seafoam-mint (`H=176–178`) |
| **`moss`** | `olive`, `tide`, `clay` | Clean leaf green (`H=126–132`) |
| **`marigold`** | `midnight`, `olive`, `rosewood` | Saturated golden yellow (`H=90–92`) |
| **`saffron`** | `nord`, `stone`, `rosewood` | Warm honey-amber (`H=74–76`) |
| **`copper`** | `stone`, `tide`, `rosewood` | Burnished bronze-copper (`H=40–42`) |
| **`coral`** | `rosewood`, `midnight`, `stone` | Sunset pink-orange (`H=20–22`) |
| **`garnet`** | `clay`, `dusk`, `nord` | Deep wine / luminous ruby (`H=8–13`) |
| **`peony`** | `dusk`, `rosewood`, `nord` | Modern rose-pink (`H=352–355`) |
| **`ultraviolet`** | `midnight`, `tide`, `rosewood` | High-voltage studio violet (`H=295`) |

---

## 5. Adding a Custom Theme (shadcn / tweakcn)

1. **Add CSS blocks in `app/themes.css`** (raw `--theme-*` tokens; the shared intensity rule derives `--primary`, `--ring`, `--chart-*` and the sidebar copies):
   ```css
   .light[data-theme="ocean"],
   [data-theme="ocean"] {
     --theme-primary: oklch(0.52 0.16 215);
     --primary-foreground: oklch(0.99 0.004 215);
     --theme-ring: oklch(0.6 0.14 215);
     --theme-chart-1: oklch(0.56 0.16 215);
     --theme-chart-2: oklch(0.68 0.12 195);
     --theme-chart-3: oklch(0.62 0.18 255);
     --theme-chart-4: oklch(0.73 0.15 76);
     --theme-chart-5: oklch(0.62 0.21 295);
   }

   .dark[data-theme="ocean"] {
     --theme-primary: oklch(0.74 0.14 210);
     --primary-foreground: oklch(0.16 0.03 215);
     --theme-ring: oklch(0.66 0.13 210);
     --theme-chart-1: oklch(0.74 0.14 210);
     --theme-chart-2: oklch(0.78 0.14 185);
     --theme-chart-3: oklch(0.7 0.16 250);
     --theme-chart-4: oklch(0.8 0.14 80);
     --theme-chart-5: oklch(0.72 0.17 295);
   }
   ```
2. **Register metadata in `lib/themes.ts`**: append `"ocean"` to `THEME_IDS` and its entry (including the 3 suggested `families`) to `THEMES`.
3. **Optional custom fonts or radius**: override `--theme-font-sans`, `--theme-font-heading`, `--theme-font-mono`, or `--radius` inside `[data-theme="ocean"]`.
4. **Verify**: run `npm test` (`tests/themes.test.tsx` validates CSS coverage for every accent and base, and `tests/theme-colours.test.ts` checks contrast, focus rings, chart-ink separation, and status-token isolation for every accent on all 28 bases × 7 contrast steps × 3 intensities × 2 modes).

### Contrast Checklist for Custom Themes
- `--primary-foreground` on `--primary`: **>= 4.5:1** in both Light and Dark (also powers `Switch` thumb).
- `--ring` on `--card`: **>= 3.0:1** in both Light and Dark.
- `--muted-foreground` on all base surfaces: **>= 4.5:1** (`--foreground`: **>= 7.0:1**).
- **Never override semantic status tones** (`--ok*`, `--info*`, `--warn*`, `--danger*`, `--destructive`) or `--chart-value` in theme or base blocks — status tones are owned by `app/kit.css` (identical in every theme) and `--chart-value` is derived automatically from `--chart-1`.
