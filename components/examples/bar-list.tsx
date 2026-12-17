import { BarList } from "@/components/kit/bar-list"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { dur } from "@/lib/format"

const STEPS = [
  { name: "Fetch", seconds: 812 },
  { name: "Parse", seconds: 304 },
  { name: "Validate", seconds: 96 },
  { name: "Upload", seconds: 41 },
  { name: "Notify", seconds: 2 },
]

export function BarListExample() {
  const max = Math.max(...STEPS.map((s) => s.seconds))
  return (
    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle as="h3" id="bar-list-steps">
          Time per step
        </CardTitle>
      </CardHeader>
      <CardContent>
        <BarList
          labelledBy="bar-list-steps"
          bars={STEPS.map((s) => ({
            key: s.name,
            label: s.name,
            share: s.seconds / max,
            value: dur(s.seconds),
          }))}
        />
      </CardContent>
    </Card>
  )
}
