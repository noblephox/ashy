# Theme Guidelines (Dynamic Shadcn OKLCH Themes)

`ashy` ships with **6 neutral scales (`data-gray`: gray, the default; slate; mauve; sage; olive; sand)** and **6 curated OKLCH accents (`data-theme`)** — all orthogonal to **Light / Dark / System** color mode, persisted with zero flash of unstyled content (FOUC) and full per-request CSP nonce compliance.

---

## 1. Architecture Overview

Theming has **three independent axes** on `<html>`:

| Axis | DOM Attribute | Owner | Persistence | Shortcut |
|---|---|---|---|---|
| **Color mode** | `class="dark"` (or absent) | `next-themes` (`components/theme-provider.tsx`) | `localStorage` (`theme`) | `D` (toggles light ↔ dark) |
| **Neutral** | `data-gray="<id>"` | `useColorTheme()` (`components/theme-provider.tsx`) | Cookie (`ashy_gray`) + `localStorage` (`ashy:gray`) | Top bar `ThemeSwitcher` & `⌘K` |
| **Accent** | `data-theme="<id>"` | `useColorTheme()` (`components/theme-provider.tsx`) | Cookie (`ashy_theme`) + `localStorage` (`ashy:theme`) | Top bar `ThemeSwitcher` & `⌘K` |

### Why Zero-FOUC Works Under Strict CSP
1. `proxy.ts` generates a per-request CSP nonce (`lib/csp.ts`), making `app/layout.tsx` dynamic on every request.
2. `app/layout.tsx` reads the `ashy_theme` and `ashy_gray` cookies on the server (`cookies()`) and stamps `data-theme` and `data-gray` directly onto `<html>` in the SSR HTML — **no extra inline script required**.
3. `next-themes` receives the same CSP `nonce` for its dark-mode no-flash script.
4. Switching accents sets `document.documentElement.dataset.theme`, briefly toggles `data-theme-switching` (suppressing CSS transitions for 1 frame so colors swap atomically), writes the cookie (`SameSite=Lax`, 1 year) and `localStorage` (for cross-tab sync), and updates `<meta name="theme-color">`.

---

## 2. CSS Layering & Token Contract

Loaded in strict order inside `app/globals.css`:

```
app/globals.css   → Tailwind v4 + tw-animate-css + Base UI state variants + @theme inline
  ├── ./themes.css  → 6 neutral scales ([data-gray]), semantic surface tokens + 6 accents ([data-theme])
  ├── ./kit.css     → Semantic status tones (ok/info/warn/danger), derived --primary-hover & --chart-value
  └── ./ashy.css    → Project-local overrides (loaded last)
```

### Neutral scales and how tokens use them

Every surface, border and text colour comes from one 12-step neutral scale, picked with `data-gray`. The six scales are [Radix Colors](https://www.radix-ui.com/colors) v3 (MIT, Copyright (c) 2021 Radix), converted to OKLCH in `app/themes.css` with the source hex beside each step:

| `data-gray` | Tint | Pairs well with |
|---|---|---|
| **`gray`** *(default)* | none | any accent (the neutral look) |
| `slate` | faint blue | blue, teal |
| `mauve` | faint purple | violet, rose |
| `sage` | faint green | teal |
| `olive` | faint lime | gold |
| `sand` | faint warm yellow | gold, rose |

The tints are tiny (chroma about 0.004 on backgrounds, 0.012 on borders): they read as cool or warm, not as colour. Each step has one job, and the semantic tokens follow it:

| Step | Job | Light | Dark |
|---|---|---|---|
| 1–2 | App background | `--background` (2), `--sidebar` (2) | `--background` (2) |
| 3 | UI element | `--muted`, `--accent`, `--secondary` | `--card`, `--popover`, `--sidebar` |
| 4 | Hover | `--sidebar-accent` | `--muted`, `--accent`, `--secondary` |
| 5 | Selected | | `--sidebar-accent` |
| 6 | Separators | `--border`, `--sidebar-border` | `--border`, `--sidebar-border` |
| 7 | Control borders | `--input` | `--input` |
| 10 | Placeholder | `--placeholder` | `--placeholder` |
| 11 | Low-contrast text | `--muted-foreground` | `--muted-foreground` |
| 12 | High-contrast text | `--foreground` | `--foreground` |

Light cards and popovers are white with a hairline (`--card-edge`); dark cards are one step above the canvas with no outline. The shell default is `ashyMeta.defaultGray`.

---

## 3. Built-in Accents

All **6 accents** are live-previewable side-by-side in Light and Dark mode at **`/foundations/themes`**. Each accent is a [Radix Colors](https://www.radix-ui.com/colors) scale, so it matches the neutrals in lightness and saturation:

| Accent (`data-theme`) | Radix scale | Button (Light / Dark) | Ink |
|---|---|---|---|
| **`ash`** *(default)* | the active neutral | step 12 | step 1 |
| **`gold`** | `amber` | step 9 / step 9 | dark (amber 12 / amber 1) |
| **`blue`** | `blue` | step 11 / step 9 | white / dark (blue 1) |
| **`teal`** | `teal` | step 11 / step 9 | white / dark (teal 1) |
| **`violet`** | `violet` | step 9 / step 9 | white |
| **`rose`** | `crimson` | step 11 / step 9 | white / dark (crimson 1) |

Rules: the button is step 9 (the scale's solid), except in Light where white text on step 9 would fall under 4.5:1, which takes step 11 instead. Bright solids take dark ink, as Radix pairs them; their Dark hover lightens instead of darkening (`app/kit.css`). The focus ring is step 11. Charts lead with the accent's step 9, then the other accents' step 9.

---

## 4. Adding a Custom Accent

1. **Add CSS blocks in `app/themes.css`** (`[data-theme="<id>"]` and `.dark[data-theme="<id>"]`) setting `--primary`, `--primary-foreground`, `--ring`, and `--chart-1..5`, ideally from a Radix scale by the rules above.
2. **Register metadata in `lib/themes.ts`**: append the id to `THEME_IDS` and its entry to `THEMES`.
3. **Verify**: run `npm test` (`tests/themes.test.tsx` checks CSS coverage and switcher behavior; `tests/theme-colours.test.ts` checks contrast, focus rings, chart-ink separation, and status-token isolation for every accent on every neutral scale in Light and Dark).

### Contrast Checklist
- `--primary-foreground` on `--primary` and `--primary-hover`: **>= 4.5:1** in both Light and Dark.
- `--ring` on `--card`, `--background`, `--muted`, and `--popover`: **>= 3.0:1** in both Light and Dark.
- `--muted-foreground` on all surfaces: **>= 4.5:1** (`--foreground`: **>= 7.0:1**).
- **Never override semantic status tones** (`--ok*`, `--info*`, `--warn*`, `--danger*`, `--destructive`) or `--chart-value` in accent blocks — status tones are owned by `app/kit.css` (identical in every accent) and `--chart-value` is set by the kit: one neutral grey in Light for every accent, derived from `--chart-1` in Dark.
