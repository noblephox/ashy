import { readFileSync } from "node:fs"
import path from "node:path"
import { useState } from "react"
import { openSearchPanel } from "@codemirror/search"
import { EditorView } from "@codemirror/view"
import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"

import { CodeBlockExample } from "@/components/examples/code-block"
import { FilterBarExample } from "@/components/examples/filter-bar"
import { FormControlsExample } from "@/components/examples/form-controls"
import { SearchInputExample } from "@/components/examples/search-input"
import CodeEditorImpl from "@/components/kit/code-editor-impl"
import { FormBar } from "@/components/kit/form-bar"
import { FormField } from "@/components/kit/form-layout"
import { useFormState } from "@/components/kit/form-state"
import { NumberField } from "@/components/kit/number-field"
import { QueryFilters, type QueryFilterField } from "@/components/kit/query-filters"
import { SearchInput } from "@/components/kit/search-input"
import type { FilterRule } from "@/lib/filter-engine"
import { Checkbox } from "@/components/ui/checkbox"
import { CodeBlockCopyButton } from "@/components/ui/code-block"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Switch } from "@/components/ui/switch"
import { toast } from "@/components/ui/toast"

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("r2/P3 regression guards", () => {
  it("P3-1: NumberField Undo focuses the input both above min and at min", () => {
    function Harness() {
      const { form, formRef } = useFormState(
        { refreshIntervalSec: 30 as number | null },
        { refreshIntervalSec: { label: "Refresh interval" } }
      )
      return (
        <form ref={formRef}>
          <FormField form={form} name="refreshIntervalSec" id="refresh-sec">
            {({ id, value, onChange, invalid }) => (
              <NumberField
                id={id}
                value={value}
                onValueChange={onChange}
                min={5}
                max={3600}
                step={5}
                unit="s"
                invalid={invalid}
              />
            )}
          </FormField>
        </form>
      )
    }

    render(<Harness />)
    const input = document.getElementById("refresh-sec") as HTMLInputElement
    expect(input).toHaveAttribute("data-slot", "number-field-input")

    // Above min (> 5)
    fireEvent.change(input, { target: { value: "60" } })
    fireEvent.blur(input)
    fireEvent.click(screen.getByRole("button", { name: "Undo Refresh interval" }))
    expect(document.activeElement).toBe(input)
    expect(input.value).toBe("30")

    // At min (=== 5, Decrement button disabled)
    fireEvent.change(input, { target: { value: "5" } })
    fireEvent.blur(input)
    const dec = document.querySelector<HTMLButtonElement>(
      "[data-slot=number-field-decrement]"
    )!
    expect(dec.disabled).toBe(true)
    fireEvent.click(screen.getByRole("button", { name: "Undo Refresh interval" }))
    expect(document.activeElement).toBe(input)
    expect(input.value).toBe("30")
  })

  it("P3-2: FormBar Cmd+S / Ctrl+S submits from CodeEditor without onSave, and yields when data-code-editor-save is set", () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault())
    render(
      <form onSubmit={onSubmit}>
        <div className="cm-editor">
          <div className="cm-content" contentEditable tabIndex={0} />
        </div>
        <div data-code-editor-save="true">
          <div className="cm-editor">
            <div className="cm-content" contentEditable tabIndex={0} />
          </div>
        </div>
        <FormBar status="1 change">
          <button type="submit">Save</button>
        </FormBar>
      </form>
    )

    const editors = document.querySelectorAll<HTMLElement>(".cm-content")
    fireEvent.keyDown(editors[0], { key: "s", metaKey: true })
    expect(onSubmit).toHaveBeenCalledTimes(1)

    fireEvent.keyDown(editors[0], { key: "s", ctrlKey: true })
    expect(onSubmit).toHaveBeenCalledTimes(2)

    // With data-code-editor-save="true" (custom onSave), FormBar does not intercept.
    fireEvent.keyDown(editors[1], { key: "s", metaKey: true })
    expect(onSubmit).toHaveBeenCalledTimes(2)
  })

  it("P3-3: NumberField keeps Alt+Arrow stepping integral when step is an integer", () => {
    const onChange = vi.fn()
    render(
      <NumberField
        id="retention-days"
        aria-label="Audit retention"
        defaultValue={90}
        min={7}
        max={365}
        step={1}
        onValueChange={onChange}
      />
    )
    const input = document.getElementById("retention-days") as HTMLInputElement
    input.focus()
    fireEvent.keyDown(input, { key: "ArrowUp", altKey: true })
    expect(input.value).toBe("91")
    expect(onChange).toHaveBeenLastCalledWith(91)
  })

  it("P3-4 & P3-11: RadioGroupItem, Checkbox, and Switch suppress inner card ring with higher specificity and guard hover when readOnly/disabled", () => {
    const { container } = render(
      <div>
        <RadioGroup defaultValue="a">
          <RadioGroupItem value="a" />
        </RadioGroup>
        <Checkbox aria-label="Check" />
        <Switch aria-label="Toggle" readOnly defaultChecked />
      </div>
    )
    const radio = container.querySelector("[data-slot=radio-group-item]")!
    const checkbox = container.querySelector("[data-slot=checkbox]")!
    const sw = container.querySelector("[data-slot=switch]")!

    for (const el of [radio, checkbox, sw]) {
      expect(el.className).toContain(
        "group-has-[:focus-visible]/field-label:focus-visible:ring-0"
      )
      expect(el.className).toContain("not-data-disabled:not-data-readonly:")
    }
  })

  it("P3-5 & P3-8: FormControlsExample uses NumberField for timeout and wires Slider label click; ItemFormScreen passes id to Slider", () => {
    render(<FormControlsExample />)
    const timeout = document.getElementById("ex-timeout") as HTMLInputElement
    expect(timeout).toHaveAttribute("data-slot", "number-field-input")
    expect(timeout).not.toHaveAttribute("type", "number")

    const label = document.getElementById("ex-concurrency-label")!
    expect(label).toHaveAttribute("for", "ex-concurrency")
    expect(document.getElementById("ex-concurrency")).not.toBeNull()
    fireEvent.click(label)
    expect(document.activeElement?.tagName).toBe("INPUT")
    expect(document.activeElement).toHaveAttribute("type", "range")

    const itemFormSrc = readFileSync(
      path.join(
        process.cwd(),
        "app/demo/(ashy)/_components/item-form-screen.tsx"
      ),
      "utf8"
    )
    expect(itemFormSrc).toMatch(
      /name="sampleRate"[\s\S]*?<Slider[\s\S]*?id=\{id\}/
    )
  })

  it("P3-6: SearchInputExample has an accessible name and SearchInput falls back to placeholder when id has no <label>", () => {
    render(
      <div>
        <SearchInputExample />
        <SearchInput
          id="unlabelled-search"
          value=""
          onChange={() => {}}
          placeholder="Find records"
        />
        <label htmlFor="labelled-search">Explicit label</label>
        <SearchInput
          id="labelled-search"
          value=""
          onChange={() => {}}
          placeholder="Ignored placeholder"
        />
      </div>
    )
    expect(document.getElementById("search-example")).toHaveAttribute(
      "aria-label",
      "Search by name"
    )
    expect(document.getElementById("unlabelled-search")).toHaveAttribute(
      "aria-label",
      "Find records"
    )
    const labelled = document.getElementById("labelled-search")!
    expect(labelled).not.toHaveAttribute("aria-label")
    expect(screen.getByRole("searchbox", { name: "Explicit label" })).toBe(
      labelled
    )
  })

  it("P3-7: CodeBlockCopyButton matches CopyButton (label, 1600ms reset, error toast on clipboard refusal)", async () => {
    vi.useFakeTimers()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    })
    const toastSpy = vi.spyOn(toast, "add")

    render(<CodeBlockExample />)
    const btn = screen.getByRole("button", { name: "Copy settings.json" })
    expect(btn).toHaveAttribute("data-slot", "code-block-copy-button")

    await act(async () => {
      fireEvent.click(btn)
      await Promise.resolve()
    })
    expect(writeText).toHaveBeenCalledTimes(1)
    expect(btn).toHaveAttribute("data-copied", "true")

    act(() => {
      vi.advanceTimersByTime(1599)
    })
    expect(btn).toHaveAttribute("data-copied", "true")

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(btn).not.toHaveAttribute("data-copied")

    // Clipboard refusal surfaces an error toast rather than failing silently.
    writeText.mockRejectedValueOnce(new Error("NotAllowedError"))
    await act(async () => {
      fireEvent.click(btn)
      await Promise.resolve()
    })
    expect(toastSpy).toHaveBeenCalledWith({
      title: "Could not copy settings.json",
      type: "error",
    })

    // Default label falls back to "code".
    render(<CodeBlockCopyButton value="const x = 1" />)
    expect(
      screen.getByRole("button", { name: "Copy code" })
    ).toBeInTheDocument()
  })

  it("P3-9: FilterBarExample supports slashShortcut={false} and /components/tables disables it on the second SearchInput", () => {
    render(<FilterBarExample slashShortcut={false} />)
    expect(document.getElementById("name")).not.toHaveAttribute(
      "aria-keyshortcuts"
    )
    const tablesSrc = readFileSync(
      path.join(process.cwd(), "app/(docs)/components/tables/page.tsx"),
      "utf8"
    )
    expect(tablesSrc).toContain("<FilterBarExample slashShortcut={false} />")
  })

  it("P3-12: CodeEditorImpl syncs external value changes immediately after typing with no stale overwrite", () => {
    vi.useFakeTimers()
    const orig = '{"retries": 3}'
    const support = { extensions: () => [], indent: 2 }
    let latestState = orig

    function Harness() {
      const [val, setVal] = useState(orig)
      latestState = val
      return (
        <div>
          <CodeEditorImpl
            label="Policy JSON"
            value={val}
            onChange={setVal}
            support={support}
          />
          <button type="button" onClick={() => setVal(orig)}>
            Undo
          </button>
        </div>
      )
    }

    const { container } = render(<Harness />)
    const cmRoot = container.querySelector<HTMLElement>(".cm-editor")!
    const view = EditorView.findFromDOM(cmRoot)!
    expect(view.state.doc.toString()).toBe(orig)

    // Simulate user typing into CodeMirror.
    act(() => {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: '{"edited": true}' },
      })
    })
    expect(latestState).toBe('{"edited": true}')

    // Immediately click Undo (<150ms): visible doc must revert synchronously.
    fireEvent.click(screen.getByRole("button", { name: "Undo" }))
    expect(view.state.doc.toString()).toBe(orig)
    expect(latestState).toBe(orig)

    // Immediately type again after Undo and wait past the old ~800ms latch.
    act(() => {
      view.dispatch({
        changes: { from: view.state.doc.length, insert: "XYZ" },
      })
    })
    expect(view.state.doc.toString()).toBe(`${orig}XYZ`)
    expect(latestState).toBe(`${orig}XYZ`)

    act(() => {
      vi.advanceTimersByTime(2000)
    })
    expect(view.state.doc.toString()).toBe(`${orig}XYZ`)
    expect(latestState).toBe(`${orig}XYZ`)
  })

  it("P3-13: CodeEditorImpl styles the search panel with theme tokens and kit touch sizes", () => {
    const src = readFileSync(
      path.join(process.cwd(), "components/kit/code-editor-impl.tsx"),
      "utf8"
    )
    expect(src).toContain('".cm-panels"')
    expect(src).toContain('".cm-panel.cm-search"')
    expect(src).toContain('backgroundColor: "var(--muted)"')
    expect(src).toContain('backgroundImage: "none"')
    expect(src).toContain('appearance: "none"')
    expect(src).toContain('"@media (max-width: 639px), (pointer: coarse)"')
    expect(src).toContain('width: "2.5rem"')
    expect(src).toContain('height: "2.5rem"')
  })

  it("P3-14: Integer-only NumberField rounds typed and pasted decimals while preserving fractional step/format fields", () => {
    const onIntChange = vi.fn()
    const onFracChange = vi.fn()
    const onFmtChange = vi.fn()
    render(
      <div>
        <NumberField
          id="int-days"
          aria-label="Audit retention"
          defaultValue={90}
          min={7}
          max={365}
          step={1}
          onValueChange={onIntChange}
        />
        <NumberField
          id="int-workers"
          aria-label="Workers"
          defaultValue={33}
          min={1}
          max={128}
          step={1}
          onValueChange={onIntChange}
        />
        <NumberField
          id="frac-pct"
          aria-label="Threshold percent"
          defaultValue={10}
          min={0}
          max={100}
          step={0.1}
          onValueChange={onFracChange}
        />
        <NumberField
          id="fmt-dec"
          aria-label="Custom decimals"
          defaultValue={10}
          step={1}
          format={{ maximumFractionDigits: 2 }}
          onValueChange={onFmtChange}
        />
        <NumberField
          id="standalone-width"
          aria-label="Width"
          defaultValue={840}
          min={200}
          max={1400}
          format={{ useGrouping: false }}
        />
      </div>
    )

    // Typed decimal into integer-only field rounds to integer.
    const days = document.getElementById("int-days") as HTMLInputElement
    fireEvent.focus(days)
    fireEvent.change(days, { target: { value: "90.5" } })
    expect(onIntChange).toHaveBeenLastCalledWith(91)
    fireEvent.blur(days)
    expect(days.value).toBe("91")

    // Pasted decimal into integer-only field rounds to integer.
    const workers = document.getElementById("int-workers") as HTMLInputElement
    fireEvent.focus(workers)
    workers.setSelectionRange(0, workers.value.length)
    fireEvent.paste(workers, {
      clipboardData: { getData: () => "12.5" },
    })
    expect(onIntChange).toHaveBeenLastCalledWith(13)
    fireEvent.blur(workers)
    expect(workers.value).toBe("13")

    // Fractional step field keeps decimals.
    const pct = document.getElementById("frac-pct") as HTMLInputElement
    fireEvent.focus(pct)
    fireEvent.change(pct, { target: { value: "12.5" } })
    fireEvent.blur(pct)
    expect(onFracChange).toHaveBeenLastCalledWith(12.5)
    expect(pct.value).toBe("12.5")

    // Explicit fractional format keeps decimals even with integer step.
    const fmt = document.getElementById("fmt-dec") as HTMLInputElement
    fireEvent.focus(fmt)
    fireEvent.change(fmt, { target: { value: "12.5" } })
    fireEvent.blur(fmt)
    expect(onFmtChange).toHaveBeenLastCalledWith(12.5)
    expect(fmt.value).toBe("12.5")

    // Standalone NumberField clamps & formats on Enter without grouping commas.
    const width = document.getElementById("standalone-width") as HTMLInputElement
    width.focus()
    fireEvent.change(width, { target: { value: "9999" } })
    fireEvent.keyDown(width, { key: "Enter" })
    expect(width.value).toBe("1400")
    expect(document.activeElement).toBe(width)
  })

  it("P3-15: TablesMatrixScreen uses kit NumberField for the lab width control", () => {
    const src = readFileSync(
      path.join(
        process.cwd(),
        "app/(docs)/components/tables/matrix/_components/tables-matrix-screen.tsx"
      ),
      "utf8"
    )
    expect(src).toContain("<NumberField")
    expect(src).toContain('id="lab-width-input"')
    expect(src).not.toContain('type="number"')
  })

  it("P3-16: CodeEditorImpl keeps Find/Replace open across replace, typing, sibling re-renders, and invalid toggles", () => {
    const support = { extensions: () => [], indent: 2 }

    function Harness() {
      const [code, setCode] = useState('{"maxAttempts": 3, "maxDelay": 500}')
      const [sibling, setSibling] = useState("item-018")
      const [invalid, setInvalid] = useState(false)
      return (
        <div>
          <input
            id="sibling-field"
            aria-label="Name"
            value={sibling}
            onChange={(e) => setSibling(e.target.value)}
          />
          <button type="button" onClick={() => setInvalid((v) => !v)}>
            Toggle invalid
          </button>
          <CodeEditorImpl
            label="Policy JSON"
            describedBy="policy-keys"
            invalid={invalid}
            value={code}
            onChange={setCode}
            support={support}
          />
        </div>
      )
    }

    const { container } = render(<Harness />)
    const cmRoot = container.querySelector<HTMLElement>(".cm-editor")!
    const cmContent = container.querySelector<HTMLElement>(".cm-content")!
    const view = EditorView.findFromDOM(cmRoot)!
    // Simulate FormField appending its own note id to aria-describedby.
    cmContent.setAttribute("aria-describedby", "policy-keys item-policy-note")

    act(() => {
      openSearchPanel(view)
    })
    const panel = container.querySelector<HTMLElement>(".cm-panel.cm-search")
    expect(panel).not.toBeNull()

    const searchInput = panel!.querySelector<HTMLInputElement>(
      'input[name="search"]'
    )!
    const replaceInput = panel!.querySelector<HTMLInputElement>(
      'input[name="replace"]'
    )!
    fireEvent.change(searchInput, { target: { value: "max" } })
    fireEvent.change(replaceInput, { target: { value: "min" } })
    fireEvent.click(panel!.querySelector<HTMLButtonElement>('button[name="next"]')!)
    const replaceBtn = panel!.querySelector<HTMLButtonElement>(
      'button[name="replace"]'
    )!
    replaceBtn.focus()
    fireEvent.click(replaceBtn)

    // Replace updated the doc without destroying the panel or dropping focus to body.
    expect(view.state.doc.toString()).toBe('{"minAttempts": 3, "maxDelay": 500}')
    expect(container.querySelector(".cm-panel.cm-search")).toBe(panel)
    expect(document.activeElement).not.toBe(document.body)

    // Typing in the editor keeps the panel open.
    act(() => {
      view.dispatch({ changes: { from: view.state.doc.length, insert: " " } })
    })
    expect(container.querySelector(".cm-panel.cm-search")).toBe(panel)

    // Editing a sibling input (parent re-render) keeps the panel open.
    fireEvent.change(document.getElementById("sibling-field")!, {
      target: { value: "item-019" },
    })
    expect(container.querySelector(".cm-panel.cm-search")).toBe(panel)

    // Flipping `invalid` updates aria-invalid via Compartment without closing the panel
    // or clobbering FormField's appended aria-describedby token.
    fireEvent.click(screen.getByRole("button", { name: "Toggle invalid" }))
    expect(container.querySelector(".cm-panel.cm-search")).toBe(panel)
    expect(cmContent).toHaveAttribute("aria-invalid", "true")
    expect(cmContent.getAttribute("aria-describedby")).toContain("item-policy-note")

    fireEvent.click(screen.getByRole("button", { name: "Toggle invalid" }))
    expect(container.querySelector(".cm-panel.cm-search")).toBe(panel)
    expect(cmContent).not.toHaveAttribute("aria-invalid")
    expect(cmContent.getAttribute("aria-describedby")).toContain("item-policy-note")
  })

  it("P3-17: NumberField without explicit integer step keeps decimals (QueryFilters Error rate & Duration), while explicit integer step/format rounds", () => {
    const onGenericChange = vi.fn()
    const onZeroFmtChange = vi.fn()

    const fields: QueryFilterField[] = [
      { id: "errorRate", label: "Error rate", kind: "number", unit: "%" },
    ]
    let latestRules: FilterRule[] = []
    function FilterHarness() {
      const [rules, setRules] = useState<FilterRule[]>([
        { id: "r1", field: "errorRate", operator: "gt", values: [] },
      ])
      latestRules = rules
      return <QueryFilters fields={fields} rules={rules} onChange={setRules} />
    }

    render(
      <div>
        <NumberField
          id="generic-rate"
          aria-label="Error rate"
          unit="%"
          onValueChange={onGenericChange}
        />
        <NumberField
          id="fmt-int"
          aria-label="Formatted integer"
          defaultValue={10}
          format={{ maximumFractionDigits: 0 }}
          onValueChange={onZeroFmtChange}
        />
        <FilterHarness />
      </div>
    )

    // Unconfigured NumberField (no explicit step) preserves decimals.
    const rate = document.getElementById("generic-rate") as HTMLInputElement
    fireEvent.focus(rate)
    fireEvent.change(rate, { target: { value: "0.5" } })
    fireEvent.blur(rate)
    expect(rate.value).toBe("0.5")
    expect(onGenericChange).toHaveBeenLastCalledWith(0.5)

    fireEvent.focus(rate)
    fireEvent.change(rate, { target: { value: "0.4" } })
    fireEvent.blur(rate)
    expect(rate.value).toBe("0.4")
    expect(onGenericChange).toHaveBeenLastCalledWith(0.4)

    // Explicit integer format keeps rounding and integral Alt+Arrow stepping.
    const fmtInt = document.getElementById("fmt-int") as HTMLInputElement
    fmtInt.focus()
    fireEvent.keyDown(fmtInt, { key: "ArrowUp", altKey: true })
    expect(fmtInt.value).toBe("11")
    expect(onZeroFmtChange).toHaveBeenLastCalledWith(11)

    // QueryFilters number editor keeps fractional Error rate values on blur & submit.
    fireEvent.click(screen.getByRole("button", { name: /^Error rate value:/ }))
    const qfInput = document.querySelector<HTMLInputElement>(
      '[data-slot="filter-editor"] [data-slot="number-field-input"]'
    )!
    fireEvent.focus(qfInput)
    fireEvent.change(qfInput, { target: { value: "1.5" } })
    fireEvent.blur(qfInput)
    expect(qfInput.value).toBe("1.5")
    fireEvent.submit(qfInput.closest("form")!)
    expect(latestRules[0].values).toEqual(["1.5"])
    expect(screen.getByRole("button", { name: /^Error rate value:/ })).toHaveTextContent(
      "1.5 %"
    )

    // Integer-only form fields declare step={1} explicitly.
    for (const rel of [
      "app/demo/(ashy)/_components/settings-screen.tsx",
      "app/demo/(ashy)/_components/item-form-screen.tsx",
      "components/examples/form-grid.tsx",
    ]) {
      const src = readFileSync(path.join(process.cwd(), rel), "utf8")
      expect(src).toContain("step={1}")
    }
  })

  it("P3-18: QueryFilters InputEditor applies consistent 40px / 16px coarse-pointer touch sizing to both NumberField and sibling Input", () => {
    const fields: QueryFilterField[] = [
      { id: "duration", label: "Duration", kind: "number", unit: "s" },
      { id: "service", label: "Service", kind: "text" },
    ]
    const rules: FilterRule[] = [
      { id: "r1", field: "duration", operator: "gt", values: [] },
      { id: "r2", field: "service", operator: "contains", values: [] },
    ]
    render(<QueryFilters fields={fields} rules={rules} onChange={() => {}} />)

    fireEvent.click(screen.getByRole("button", { name: /^Duration value:/ }))
    const numRoot = document.querySelector<HTMLElement>(
      '[data-slot="filter-editor"] [data-slot="number-field"]'
    )!
    expect(numRoot.className).toContain(
      "pointer-coarse:[&_[data-slot=number-field-group]]:h-10"
    )
    expect(numRoot.className).toContain(
      "pointer-coarse:[&_[data-slot=number-field-decrement]]:w-10"
    )
    expect(numRoot.className).toContain(
      "pointer-coarse:[&_[data-slot=number-field-increment]]:w-10"
    )
    expect(numRoot.className).toContain(
      "pointer-coarse:[&_[data-slot=number-field-input]]:text-base"
    )
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))

    fireEvent.click(screen.getByRole("button", { name: /^Service value:/ }))
    const textInput = document.querySelector<HTMLInputElement>(
      '[data-slot="filter-editor"] [data-slot="input"]'
    )!
    expect(textInput.className).toContain("pointer-coarse:h-10")
    expect(textInput.className).toContain("pointer-coarse:text-base")
  })
})
