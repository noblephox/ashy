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
}: {
  token: string
  mode: "light" | "dark"
  label: string
}) {
  const { colorTheme, colorGray, colorContrast } = useColorTheme()
  return (
    <div
      className={`${mode} rounded-md bg-background p-0.5`}
      data-mode={mode}
      data-theme={colorTheme}
      data-gray={colorGray}
      data-contrast={colorContrast}
    >
      <span
        className="block h-5 w-full rounded-sm ring-1 ring-swatch-line ring-inset"
        style={{ background: `var(--${token})` }}
        aria-label={label}
        role="img"
      />
    </div>
  )
}
