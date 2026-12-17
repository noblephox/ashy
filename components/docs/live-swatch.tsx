"use client"

import { useColorTheme } from "@/components/theme-provider"

/**
 * A token's swatch in a fixed mode, painted from the live variable inside a
 * container that carries the active base, accent and contrast level (a
 * container that sets one axis sets the mode and all three: app/themes.css).
 */
export function LiveSwatch({
  token,
  mode,
  label,
  surface = "card",
}: {
  token: string
  mode: "light" | "dark"
  label: string
  /** Calibrated ground the token evaluates on: card, page, popover, sidebar, or tooltip. */
  surface?: "page" | "card" | "popover" | "sidebar" | "tooltip"
}) {
  const { colorTheme, colorGray, colorContrast } = useColorTheme()
  const scheme = mode === "dark" ? "dark" : "light"
  const swatch = (
    <span
      className="block h-5 w-full rounded-sm ring-1 ring-swatch-line ring-inset"
      style={{ background: `var(--${token})` }}
      aria-label={label}
      role="img"
    />
  )
  if (surface === "sidebar") {
    return (
      <div
        className={scheme}
        data-mode={mode}
        data-theme={colorTheme}
        data-gray={colorGray}
        data-contrast={colorContrast}
      >
        <div
          data-sidebar-surface=""
          className="rounded-md bg-sidebar p-0.5"
        >
          {swatch}
        </div>
      </div>
    )
  }
  const bg =
    surface === "popover"
      ? "bg-popover"
      : surface === "page"
        ? "bg-background"
        : surface === "tooltip"
          ? "bg-tooltip"
          : "bg-card"
  return (
    <div
      className={`${scheme} rounded-md ${bg} p-0.5`}
      data-mode={mode}
      data-theme={colorTheme}
      data-gray={colorGray}
      data-contrast={colorContrast}
    >
      {swatch}
    </div>
  )
}
