import { CardGrid, CardStack, MainAside } from "@/components/kit/layout"

const box = "surface p-(--surface-pad) text-sm text-muted-foreground"

export function MainAsideExample() {
  return (
    <MainAside
      label="Summary"
      width="md"
      aside={
        <div className={box}>
          <p className="font-medium text-foreground">Aside</p>
          <p className="mt-1">
            Stays in document flow by default; pass{" "}
            <code translate="no" className="font-mono text-xs leading-5">
              sticky
            </code>{" "}
            for live
            interactive companion panels.
          </p>
        </div>
      }
    >
      <div className={box}>
        <p className="font-medium text-foreground">Main column</p>
        <p className="mt-1">
          Scrolls with the page. Below 56rem the aside stacks underneath (or
          above with{" "}
          <code translate="no" className="font-mono text-xs leading-5">
            asideFirst
          </code>
          ).
        </p>
      </div>
    </MainAside>
  )
}

export function CardGridExample() {
  return (
    <CardGrid min="16rem">
      {["Requests", "Errors", "Latency", "Queue"].map((name) => (
        <div key={name} className={box}>
          {name}
        </div>
      ))}
    </CardGrid>
  )
}

export function CardStackExample() {
  return (
    <CardStack>
      <div className={box}>Summary strip</div>
      <CardGrid cols={2} min="16rem">
        <div className={box}>Left card</div>
        <div className={box}>Right card</div>
      </CardGrid>
    </CardStack>
  )
}
