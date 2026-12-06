import type { Metadata } from "next"

import { TablesMatrixScreen } from "./_components/tables-matrix-screen"

export const metadata: Metadata = { title: "Table Layout Matrix" }

export default function TablesMatrixPage() {
  return <TablesMatrixScreen />
}
