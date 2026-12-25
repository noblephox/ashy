import { useState } from "react"
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"

type Props = React.ComponentProps<typeof Accordion> & {
  items?: string[]
  off?: string
}

function List({ items = ["one", "two", "three"], off, ...props }: Props) {
  return (
    <Accordion {...props}>
      {items.map((item) => (
        <AccordionItem key={item} value={item} disabled={item === off}>
          <AccordionTrigger>{item}</AccordionTrigger>
          <AccordionContent>about {item}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}

const open = () =>
  screen
    .getAllByRole("button")
    .filter((button) => button.getAttribute("aria-expanded") === "true")
    .map((button) => button.textContent)
const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }))

describe("Accordion: may all be closed?", () => {
  it("lets every item be closed unless told otherwise", () => {
    render(<List defaultValue={["one"]} />)
    press("two")
    expect(open()).toEqual(["two"])
    press("two")
    expect(open()).toEqual([])
  })

  it("with allClosed={false} opens the next as one is closed, after the last the first", () => {
    const onValueChange = vi.fn()
    render(
      <List
        allClosed={false}
        defaultValue={["one"]}
        onValueChange={onValueChange}
      />
    )
    for (const [name, then] of [
      ["one", "two"],
      ["two", "three"],
      ["three", "one"],
    ]) {
      press(name)
      expect(open()).toEqual([then])
      expect(onValueChange.mock.lastCall?.[0]).toEqual([then])
    }
  })

  it("passes over a disabled item, and leaves a lone one open", () => {
    const { unmount } = render(
      <List allClosed={false} off="two" defaultValue={["one"]} />
    )
    press("one")
    expect(open()).toEqual(["three"])
    unmount()
    render(<List allClosed={false} items={["one"]} defaultValue={["one"]} />)
    press("one")
    expect(open()).toEqual(["one"])
  })

  it("opens the first when none is given or the open one has left the list", () => {
    const { rerender } = render(<List allClosed={false} />)
    expect(open()).toEqual(["one"])
    press("two")
    rerender(<List allClosed={false} items={["one", "three"]} />)
    expect(open()).toEqual(["one"])
  })

  it("asks the owner of a controlled value", () => {
    function Owned() {
      const [value, setValue] = useState<string[]>(["three"])
      return <List allClosed={false} value={value} onValueChange={setValue} />
    }
    render(<Owned />)
    press("three")
    expect(open()).toEqual(["one"])
  })
})
