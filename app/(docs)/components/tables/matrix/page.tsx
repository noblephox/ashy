import type { Metadata } from "next"

import { TablesMatrixScreen } from "./_components/tables-matrix-screen"

export const metadata: Metadata = { title: "Table layout matrix" }

export default function TablesMatrixPage() {
  return <TablesMatrixScreen />
}
