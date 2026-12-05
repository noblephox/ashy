import { defineConfig, globalIgnores } from "eslint/config"
import nextVitals from "eslint-config-next/core-web-vitals"
import nextTs from "eslint-config-next/typescript"

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Design rules as code (docs/DESIGN_GUIDELINES.md › Buttons & Navigation Links, › Forms).
  //
  // No clickable text: a bare <Link> renders words that navigate. A link is a
  // Button (`render={<Link … />}`), a LinkButton (components/kit/link-button.tsx), an EntityChip,
  // a whole row (RowLink, components/kit/row-link.tsx), a sidebar item or a
  // tab. The three link components are the only files allowed a bare <Link>.
  {
    files: ["**/*.tsx"],
    ignores: [
      "components/kit/entity-chip.tsx",
      "components/kit/link-button.tsx",
      "components/kit/row-link.tsx",
      "components/ui/**",
    ],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "JSXElement[openingElement.name.name=/^(Link|IntentLink)$/]:not(JSXAttribute[name.name='render'] JSXElement)",
          message:
            "No clickable text: use RowLink (a whole row), LinkButton or a Button with render={<Link … />} (docs/DESIGN_GUIDELINES.md).",
        },
        {
          selector:
            "JSXOpeningElement[name.name='a']:not(JSXAttribute[name.name='render'] JSXOpeningElement) > JSXAttribute[name.name='href']",
          message:
            "No clickable text: an <a href> needs to be a Button (render={<a … />}) or a LinkButton (docs/DESIGN_GUIDELINES.md).",
        },
        {
          selector:
            "JSXAttribute[name.name=/^(className)$/] Literal[value=/(^|\\s|\\S:)(hover:)?underline(\\s|$)/]",
          message:
            "No underlined text: links are LinkButtons or Buttons (docs/DESIGN_GUIDELINES.md §3).",
        },
        {
          selector:
            "JSXOpeningElement[name.name=/^(span|div|td|p|li)$/] > JSXAttribute[name.name=/^onClick(Capture)?$/]",
          message:
            "No clickable text: put the action on a Button, not a span/div/td/p/li (docs/DESIGN_GUIDELINES.md).",
        },
        // One dropdown / control family: no OS menus, pickers, or raw range sliders.
        {
          selector: "JSXOpeningElement[name.name=/^(select|datalist)$/]",
          message:
            "No native <select>/<datalist> (OS menu): use SelectField, SearchSelect or MultiSelect from components/kit (docs/DESIGN_GUIDELINES.md §5).",
        },
        {
          selector:
            "JSXAttribute[name.name='type'][value.value=/^(date|time|datetime-local|month|week|color)$/]",
          message:
            "No OS picker inputs: use DateField or DateTimeField from components/kit (docs/DESIGN_GUIDELINES.md §5).",
        },
        {
          selector:
            "JSXAttribute[name.name='type'][value.value='range']",
          message:
            "No raw range input: use Slider from components/ui/slider (docs/DESIGN_GUIDELINES.md §5).",
        },
        {
          selector:
            "JSXAttribute[name.name='type'][value.value='search']",
          message:
            "Use SearchInput from components/kit/search-input instead of a raw type=\"search\" input (docs/DESIGN_GUIDELINES.md §5).",
        },
        {
          selector:
            "Literal[value=/(^|\\s|\\S:)(bg|text|border)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-[0-9]|(^|\\s|\\S:)bg-black\\//]",
          message:
            "Semantic tokens only: never use raw Tailwind palette colors or bg-black/*; use theme/status tokens (docs/DESIGN_GUIDELINES.md §4).",
        },
        {
          selector:
            "Literal[value=/(^|\\s|\\S:)text-destructive(\\s|$)/]",
          message:
            "Use WCAG AA text-danger-fg instead of text-destructive for text/icons (docs/DESIGN_GUIDELINES.md §4).",
        },
      ],
    },
  },
  // Stock primitives under components/ui/** may wrap bare <a> or primitive elements,
  // but must still obey the no-underlined-text, semantic-color, and native-control rules.
  {
    files: ["components/ui/**/*.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "Literal[value=/(^|\\s|\\S:)(hover:)?underline(\\s|$)/]",
          message:
            "No underlined text in UI primitives (docs/DESIGN_GUIDELINES.md §3).",
        },
        {
          selector:
            "Literal[value=/(^|\\s|\\S:)(bg|text|border)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-[0-9]|(^|\\s|\\S:)bg-black\\//]",
          message:
            "Semantic tokens only in UI primitives: never use raw Tailwind palette colors or bg-black/* (docs/DESIGN_GUIDELINES.md §4).",
        },
        {
          selector:
            "Literal[value=/(^|\\s|\\S:)text-destructive(\\s|$)/]",
          message:
            "Use WCAG AA text-danger-fg instead of text-destructive in UI primitives (docs/DESIGN_GUIDELINES.md §4).",
        },
        {
          selector: "JSXOpeningElement[name.name=/^(select|datalist)$/]",
          message:
            "No native <select>/<datalist> in UI primitives (docs/DESIGN_GUIDELINES.md §5).",
        },
        {
          selector:
            "JSXAttribute[name.name='type'][value.value=/^(date|time|datetime-local|month|week|color|range)$/]",
          message:
            "No OS picker/range inputs in UI primitives (docs/DESIGN_GUIDELINES.md §5).",
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    // Builds into their own dist dir (NEXT_DIST_DIR, e.g. .next-serve, .next-check).
    ".next-*/**",
    "test-results/**",
    "playwright-report/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
])

export default eslintConfig
