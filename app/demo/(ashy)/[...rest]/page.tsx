import type { Metadata } from "next"

import DemoNotFound from "@/app/demo/(ashy)/not-found"

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
}

/**
 * Any wrong address under /demo, inside the shell. Drawn, not thrown with
 * notFound(): the section's loading.tsx has already streamed a 200 by then.
 */
export default function DemoUnknownPage() {
  return <DemoNotFound />
}
