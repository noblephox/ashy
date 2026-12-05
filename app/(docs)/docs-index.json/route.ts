import { NextResponse } from "next/server"

import { docsIndex } from "@/components/docs/docs-index"

export async function GET() {
  try {
    const entries = await docsIndex()
    return NextResponse.json(entries, {
      headers: {
        "Cache-Control": "public, max-age=300",
      },
    })
  } catch {
    return NextResponse.json([], { status: 500 })
  }
}
