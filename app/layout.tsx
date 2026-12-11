import type { Metadata, Viewport } from "next"
import { cookies, headers } from "next/headers"
import { CSPProvider } from "@base-ui/react/csp-provider"
import { Inter, JetBrains_Mono } from "next/font/google"

import "./globals.css"
import { TablePrefsProvider } from "@/components/kit/table-prefs-provider"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/toast"
import { TooltipProvider } from "@/components/ui/tooltip"
import { COLUMN_PREFS_COOKIE, parseColumnPrefsCookie } from "@/lib/column-prefs"
import { NONCE_HEADER } from "@/lib/csp"
import { foldBeforePaintScript } from "@/lib/fold"
import {
  PAGE_SIZE_PREFS_COOKIE,
  parsePageSizePrefsCookie,
} from "@/lib/page-size-prefs"
import { ashyMeta } from "@/lib/ashy-meta"
import { DEFAULT_THEME, THEME_COOKIE, isThemeId } from "@/lib/themes"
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
    default: ashyMeta.productName,
    template: `%s · ${ashyMeta.productName}`,
  },
  description: ashyMeta.description,
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
}

const SIDEBAR_AUTO_FOLD_SCRIPT =
  "(function(){try{var w=window.innerWidth;if(w>=768&&w<1280&&!/(?:^|;\\s*)sidebar_state=false(?:;|$)/.test(document.cookie)){document.documentElement.dataset.sidebarAutoFold='1'}}catch(e){}})()"

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // Per-request CSP nonce for next-themes' no-flash script and Base UI styles.
  const nonce = (await headers()).get(NONCE_HEADER) ?? undefined
  const cookieStore = await cookies()
  const cookieTheme = cookieStore.get(THEME_COOKIE)?.value
  const fallbackTheme = isThemeId(ashyMeta.defaultTheme)
    ? ashyMeta.defaultTheme
    : DEFAULT_THEME
  const initialTheme = isThemeId(cookieTheme) ? cookieTheme : fallbackTheme
  const initialColumns = parseColumnPrefsCookie(
    cookieStore.get(COLUMN_PREFS_COOKIE)?.value
  )
  const initialPageSizes = parsePageSizePrefsCookie(
    cookieStore.get(PAGE_SIZE_PREFS_COOKIE)?.value
  )

  return (
    <html
      lang="en"
      data-theme={initialTheme}
      suppressHydrationWarning
      className={cn(
        "antialiased",
        fontInter.variable,
        fontJetBrainsMono.variable,
        "font-sans"
      )}
    >
      <body>
        {/* Marks narrow-desktop viewports (768..1279px) before first paint so
            auto-collapsing sidebars start at rail width and foldBeforePaint
            measures against the real content column width. */}
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: SIDEBAR_AUTO_FOLD_SCRIPT }}
        />
        {/* Folds server-rendered chip lists before their first paint
            (components/kit/overflow-list.tsx), so they never collapse
            when the scripts arrive. */}
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: foldBeforePaintScript() }}
        />
        <CSPProvider nonce={nonce}>
          <ThemeProvider nonce={nonce} initialTheme={initialTheme}>
            <TablePrefsProvider
              initialColumns={initialColumns}
              initialPageSizes={initialPageSizes}
            >
              <TooltipProvider>
                <Toaster>{children}</Toaster>
              </TooltipProvider>
            </TablePrefsProvider>
          </ThemeProvider>
        </CSPProvider>
      </body>
    </html>
  )
}
