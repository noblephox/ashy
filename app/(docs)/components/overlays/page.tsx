import type { Metadata } from "next"

import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  Keys,
  Rules,
  StateList,
  UseWhen,
} from "@/components/docs/doc"
import { CommandPaletteExample } from "@/components/examples/command-palette"
import { ContextMenuExample } from "@/components/examples/context-menu"
import {
  DialogsExample,
  ScrollingFormDialogExample,
} from "@/components/examples/dialogs"
import { DrawerExample } from "@/components/examples/drawer"
import { MenusExample } from "@/components/examples/menus"
import { RowMenuExample } from "@/components/examples/row-menu"

export const metadata: Metadata = { title: "Overlays" }

export default function OverlaysPage() {
  return (
    <DocPage
      title="Overlays"
      lead="Things that float above the page: dialogs, menus, tooltips and the command palette. Each one is a portal with focus trapped inside and Esc to leave."
    >
      <DocSection id="when" title="When to use">
        <UseWhen
          use={[
            <>
              Confirming something destructive or irreversible:{" "}
              <code>ConfirmDialog</code>.
            </>,
            <>
              Reading a record or running a focused quick edit without leaving
              the list: a centred 3-zone <code>Dialog</code> (never a side
              sheet).
            </>,
            <>
              A row’s or card’s actions: <code>RowMenu</code> (⋯).
            </>,
            <>
              Explaining an icon or a figure: <code>Tooltip</code>.
            </>,
            <>
              Jumping anywhere or running a page action by name: the command
              palette.
            </>,
          ]}
          avoid={[
            {
              when: "Multi-section create and edit forms.",
              instead: "a page of its own",
              href: "/patterns/create-edit",
            },
            {
              when: "The result of an action.",
              instead: "a toast",
              href: "/components/feedback#toasts",
            },
            {
              when: "The only copy of a fact.",
              instead: "text on the page",
              href: "/components/data-display#definition",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="dialogs"
        title="ConfirmDialog and Dialog"
        description={
          <>
            ConfirmDialog names the thing in the title, says what happens, and
            repeats the verb on the button. It stays open and busy until{" "}
            <code>onConfirm</code> resolves; if it throws, the server’s message
            shows inside and the dialog stays. <code>typeToConfirm</code> asks
            for the name before a delete that can’t be undone.{" "}
            <code>destructive={"{false}"}</code> for a review-and-save.{" "}
            <code>ConfirmDialog</code> uses <code>AlertDialogBody</code> (
            <code>py-4</code>, left-aligned <code>AlertDialogHeader</code> with{" "}
            <code>border-b py-3</code>) so long change lists scroll cleanly in
            a single region while title and buttons stay pinned. Centred{" "}
            <code>Dialog</code>s support{" "}
            <code>size=&quot;sm&quot; | &quot;default&quot; | &quot;lg&quot; | &quot;xl&quot;</code>{" "}
            (clamped with <code>min(..., calc(100%-2rem))</code>) and compose
            into 3 zones: pinned <code>DialogHeader</code> (
            <code>border-b border-border py-3</code>), dedicated scrollable{" "}
            <code>DialogBody</code> (keyboard-focusable via{" "}
            <code>tabIndex={"{0}"}</code> with <code>scroll-fade-y</code> edge
            cues; pass <code>scrollable={"{false}"}</code> when a child surface
            like <code>CodeBlockContent</code> owns scrolling instead of
            overriding with <code>overflow-hidden</code>), and pinned{" "}
            <code>DialogFooter</code> with Cancel and the action. The footer
            takes the place of the cross; a dialog that only shows something has
            the cross and no footer. Wrap dialog forms in{" "}
            <code>&lt;form className=&quot;contents&quot;&gt;</code> around all
            three zones (or attach footer buttons via{" "}
            <code>form=&quot;...&quot;</code>) without padding hacks on{" "}
            <code>DialogBody</code>, render dialog-level{" "}
            <code>otherErrors</code> in <code>DialogError</code> (framed{" "}
            <code>role=&quot;alert&quot;</code> box with{" "}
            <code>data-slot=&quot;dialog-error&quot;</code>), and set safe{" "}
            <code>initialFocus</code> (never an icon-only{" "}
            <code>CopyButton</code> with a tooltip). A dialog with a form needs
            none: it starts in its first field, on touch on the dialog itself.
            Nested popups (<code>SelectField</code>, <code>SearchSelect</code>,{" "}
            <code>DateField</code>) automatically bind to{" "}
            <code>DialogBody</code> and ignore background{" "}
            <code>#shell-foot</code> bars.
          </>
        }
      >
        <Example file="components/examples/dialogs.tsx">
          <DialogsExample />
        </Example>
        <Example file="components/examples/dialogs.tsx">
          <ScrollingFormDialogExample />
        </Example>
      </DocSection>

      <DocSection
        id="menus"
        title="DropdownMenu and Tooltip"
        description="The ui primitives under RowMenu. Actions first, a separator, then the destructive one. No ellipsis on labels. Shortcuts sit right-aligned."
      >
        <Example file="components/examples/menus.tsx">
          <MenusExample />
        </Example>
      </DocSection>

      <DocSection
        id="row-menu"
        title="RowMenu"
        description={
          <>
            The ⋯ menu (☰ means navigation, never actions): a ghost{" "}
            <code>icon-sm</code> button named “Actions for ...”. Items take an
            icon, a shortcut, an <code>href</code>; <code>destructive</code>{" "}
            items move after a separator, turn red and are followed by an Undo
            toast that restores exactly that record. <code>rowMenuOpeners</code>{" "}
            lets the row open it too: a right-click at the pointer, Shift+F10
            under the button.
          </>
        }
      >
        <Example file="components/examples/row-menu.tsx">
          <RowMenuExample />
        </Example>
      </DocSection>

      <DocSection
        id="command-palette"
        title="Command palette"
        description={
          <>
            <code>AppShell commandPalette</code> mounts it: the nav, recent
            pages from this tab, the theme, and the page’s own commands from{" "}
            <code>useCommands</code> while the page is mounted. Every word typed
            must appear in a label or its keywords. Commands run after the
            dialog closes, so one that opens a dialog keeps focus.
          </>
        }
      >
        <Example file="components/examples/command-palette.tsx">
          <CommandPaletteExample />
        </Example>
      </DocSection>

      <DocSection
        id="drawer"
        title="Drawer"
        description="Base UI swipe-to-dismiss drawer for touch-friendly bottom sheets (used by FilterBar on mobile viewports)."
      >
        <Example file="components/examples/drawer.tsx">
          <DrawerExample />
        </Example>
      </DocSection>

      <DocSection
        id="context-menu"
        title="ContextMenu"
        description="Right-click context actions for power-user rows, inspectors, or canvas surfaces."
      >
        <Example file="components/examples/context-menu.tsx">
          <ContextMenuExample />
        </Example>
      </DocSection>

      <DocSection id="states" title="States">
        <StateList
          items={[
            {
              state: "Busy",
              what: (
                <>
                  ConfirmDialog’s button spins and both buttons are disabled
                  until the request returns.
                </>
              ),
            },
            {
              state: "Error",
              what: (
                <>
                  The server’s words inside the dialog, above the buttons. Retry
                  or cancel without losing context.
                </>
              ),
            },
            {
              state: "Disabled item",
              what: (
                <>
                  A menu item that can’t run now is disabled, not hidden, so the
                  menu keeps its shape.
                </>
              ),
            },
            {
              state: "Closing",
              what: (
                <>
                  The dialog’s copy is frozen while it animates out, so the
                  title never flips to a fallback.
                </>
              ),
            },
          ]}
        />
      </DocSection>

      <DocSection id="keyboard" title="Keyboard">
        <Keys
          items={[
            [
              "Esc",
              "Closes the dialog, sheet, menu or palette and returns focus to what opened it.",
            ],
            [
              "↑ / ↓",
              "Move through menu items and palette rows; Enter runs one.",
            ],
            [
              "Shift+F10 / ContextMenu",
              <>
                Opens a row’s menu where the row uses{" "}
                <code>rowMenuOpeners</code>.
              </>,
            ],
            [
              "⌘+K / Ctrl+K",
              "Opens or closes the palette, even from inside an input; does nothing while a modal dialog is open.",
            ],
          ]}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "One verb through the flow.",
              why: "“Delete item” → “Delete item” → “Deleted catalog-sync”: one verb, no ellipsis.",
            },
            {
              rule: "Focused edits fit a 3-zone Dialog; multi-section forms get their own page.",
              why: "Use DialogHeader + DialogBody + DialogFooter (with useCloseGuard) for quick single-focus edits, and a dedicated FormGrid route for large forms that benefit from deep links and FormBar.",
            },
            {
              rule: "Tooltips explain; they never hold the only copy of a fact.",
              why: "Touch screens and screen readers may never see them.",
            },
            {
              rule: "The palette is for panels with more than a handful of pages.",
              why: "A three-page panel doesn’t need it; one with repeated page actions does.",
            },
          ]}
        />
        <DesignRef section="§2 Surfaces & Elevation · §7 Motion Budget" />
      </DocSection>
    </DocPage>
  )
}
