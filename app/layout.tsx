import type { Metadata, Viewport } from "next"
import { cookies, headers } from "next/headers"
import { CSPProvider } from "@base-ui/react/csp-provider"
import { Inter, JetBrains_Mono } from "next/font/google"

import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/toast"
import { TooltipProvider } from "@/components/ui/tooltip"
import { NONCE_HEADER } from "@/lib/csp"
import { panelMeta } from "@/lib/panel-meta"
import {
  DEFAULT_THEME,
  THEME_COOKIE,
  THEME_PREFS_COOKIE,
  isThemeId,
  parseThemePrefs,
  resolveThemeControls,
} from "@/lib/themes"
import { cn } from "@/lib/utils"

// Cyrillic is loaded alongside Latin for international names, logs, and notes.
const fontInter = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-inter",
})

const fontJetBrainsMono = JetBrains_Mono({
  subsets: ["latin", "cyrillic"],
  variable: "--font-jetbrains-mono",
})

export const metadata: Metadata = {
  title: {
    default: panelMeta.productName,
    template: `%s · ${panelMeta.productName}`,
  },
  description: panelMeta.description,
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // Per-request CSP nonce for next-themes' no-flash script and Base UI styles.
  const nonce = (await headers()).get(NONCE_HEADER) ?? undefined
  const cookieStore = await cookies()
  const cookieTheme = cookieStore.get(THEME_COOKIE)?.value
  const fallbackTheme = isThemeId(panelMeta.defaultTheme)
    ? panelMeta.defaultTheme
    : DEFAULT_THEME
  const initialTheme = isThemeId(cookieTheme) ? cookieTheme : fallbackTheme
  const initialPrefs = parseThemePrefs(
    cookieStore.get(THEME_PREFS_COOKIE)?.value
  )
  const initialControls = resolveThemeControls(initialPrefs, initialTheme)

  return (
    <html
      lang="en"
      data-theme={initialTheme}
      data-tint={initialControls.tint}
      data-elevation={initialControls.elevation}
      data-radius={initialControls.radius}
      suppressHydrationWarning
      className={cn(
        "antialiased",
        fontInter.variable,
        fontJetBrainsMono.variable,
        "font-sans"
      )}
    >
      <body>
        <CSPProvider nonce={nonce}>
          <ThemeProvider
            nonce={nonce}
            initialTheme={initialTheme}
            initialPrefs={initialPrefs}
          >
            <TooltipProvider>
              <Toaster>{children}</Toaster>
            </TooltipProvider>
          </ThemeProvider>
        </CSPProvider>
      </body>
    </html>
  )
}
