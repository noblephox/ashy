"use client"

import { useEffect, useMemo, useState } from "react"
import CodeMirror from "@uiw/react-codemirror"
import { autocompletion, type CompletionSource } from "@codemirror/autocomplete"
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language"
import type { Extension } from "@codemirror/state"
import {
  Decoration,
  type DecorationSet,
  EditorView,
  keymap,
  ViewPlugin,
  type ViewUpdate,
} from "@codemirror/view"
import { tags as t } from "@lezer/highlight"

import { useIsMobile } from "@/hooks/use-mobile"

/**
 * CodeEditor's body: CodeMirror 6, coloured from the panel's tokens (so it
 * follows light and dark). Never import it directly: CodeEditor loads it
 * through next/dynamic with one language (code-editor-python.tsx,
 * code-editor-json.tsx), so CodeMirror stays out of the shared bundle and an
 * editor downloads only its own grammar.
 */

export type CodeLanguage = "python" | "json"
export type { CompletionSource }

/** A language's CodeMirror support and its indent step (for wrapped lines). */
export type LanguageSupport = { extensions: () => Extension[]; indent: number }

export type CodeEditorImplProps = {
  value: string
  onChange?: (value: string) => void
  readOnly?: boolean
  label: string
  /** Id of the text that says which keys it takes. */
  describedBy?: string
  invalid?: boolean
  minHeight?: string
  /** ⌘S / Ctrl-S inside the editor. */
  onSave?: () => void
  completions?: CompletionSource
  /** Fired synchronously once CodeMirror mounts its EditorView into the DOM. */
  onReady?: () => void
}

const theme = EditorView.theme({
  "&": {
    color: "var(--foreground)",
    backgroundColor: "transparent",
    // On the type scale (mono identifiers and code are 12px), with a fixed
    // 20px line so CodeEditor can reserve the editor's height while it loads.
    fontSize: "12px",
  },
  ".cm-content, .cm-gutter": { lineHeight: "20px" },
  ".cm-content": {
    fontFamily: "var(--font-mono)",
    caretColor: "var(--foreground)",
    padding: "8px 0",
  },
  ".cm-gutters": {
    backgroundColor: "transparent",
    color: "var(--muted-foreground)",
    border: "none",
    borderRight: "1px solid var(--border)",
    fontFamily: "var(--font-mono)",
  },
  ".cm-activeLine": {
    backgroundColor: "color-mix(in oklch, var(--foreground) 5%, transparent)",
  },
  ".cm-activeLineGutter": {
    backgroundColor: "transparent",
    color: "var(--foreground)",
  },
  "&.cm-focused": { outline: "none" },
  "&.cm-focused .cm-cursor": { borderLeftColor: "var(--foreground)" },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection":
    {
      backgroundColor: "var(--code-selection) !important",
    },
  ".cm-matchingBracket": {
    backgroundColor: "var(--code-selection)",
    outline: "1px solid color-mix(in oklch, var(--ring) 45%, transparent)",
  },
  ".cm-tooltip": {
    backgroundColor: "var(--popover)",
    color: "var(--popover-foreground)",
    border:
      "1px solid color-mix(in oklch, var(--foreground) var(--popup-edge), transparent)",
    borderRadius: "var(--radius-lg)",
    boxShadow: "var(--popup-shadow)",
  },
  ".cm-tooltip-autocomplete > ul > li[aria-selected]": {
    backgroundColor:
      "color-mix(in oklch, var(--foreground) 9%, var(--popover))",
    color: "var(--foreground)",
  },
  ".cm-completionDetail": {
    color: "var(--muted-foreground)",
    fontStyle: "normal",
  },
})

const highlight = HighlightStyle.define([
  {
    tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword],
    color: "var(--info-fg)",
  },
  { tag: [t.string, t.special(t.string)], color: "var(--ok-fg)" },
  { tag: [t.number, t.bool, t.null], color: "var(--warn-fg)" },
  {
    tag: [t.comment, t.lineComment],
    color: "var(--muted-foreground)",
    fontStyle: "italic",
  },
  {
    tag: t.function(t.definition(t.variableName)),
    color: "var(--syntax-fn)",
    fontWeight: "600",
  },
  {
    tag: [t.function(t.variableName), t.function(t.propertyName)],
    color: "var(--syntax-fn)",
  },
  {
    tag: t.definition(t.className),
    color: "var(--foreground)",
    fontWeight: "600",
  },
  {
    tag: [t.operator, t.punctuation, t.bracket],
    color: "var(--muted-foreground)",
  },
  { tag: t.propertyName, color: "var(--foreground)" },
])

/**
 * Wrapped lines hang: a line that wraps continues one indent step to the
 * right of its own indentation, so the wrap reads as a continuation, not a
 * new line, and its line number stays alone on the first row (the gutter
 * row is the whole wrapped line, top-aligned on the 20px line).
 */
function hangingIndent(step: number): Extension {
  const cache = new Map<number, Decoration>()
  const lineDeco = (columns: number) => {
    let deco = cache.get(columns)
    if (!deco) {
      deco = Decoration.line({
        // .cm-line's own 6px left padding, plus the hang.
        attributes: {
          style: `padding-left: calc(6px + ${columns}ch); text-indent: -${columns}ch`,
        },
      })
      cache.set(columns, deco)
    }
    return deco
  }
  const build = (view: EditorView): DecorationSet => {
    const ranges = []
    for (const { from, to } of view.visibleRanges) {
      for (let pos = from; pos <= to;) {
        const line = view.state.doc.lineAt(pos)
        const indent = /^[ \t]*/.exec(line.text)?.[0].length ?? 0
        ranges.push(lineDeco(indent + step).range(line.from))
        pos = line.to + 1
      }
    }
    return Decoration.set(ranges)
  }
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet
      constructor(view: EditorView) {
        this.decorations = build(view)
      }
      update(update: ViewUpdate) {
        if (update.docChanged || update.viewportChanged)
          this.decorations = build(update.view)
      }
    },
    { decorations: (plugin) => plugin.decorations }
  )
}

type EditorHandlers = {
  onSave?: () => void
  completions?: CompletionSource
}

const editorHandlers = new WeakMap<object, EditorHandlers>()

export default function CodeEditorImpl({
  value,
  onChange,
  support,
  readOnly = false,
  label,
  describedBy,
  invalid = false,
  minHeight = "16rem",
  onSave,
  completions,
  onReady,
}: CodeEditorImplProps & { support: LanguageSupport }) {
  const mobile = useIsMobile()
  const [token] = useState(() => ({}))
  useEffect(() => {
    editorHandlers.set(token, { onSave, completions })
    return () => {
      editorHandlers.delete(token)
    }
  }, [token, onSave, completions])
  const hasSave = onSave !== undefined
  const hasCompletions = completions !== undefined
  const extensions = useMemo(
    () => [
      ...support.extensions(),
      theme,
      syntaxHighlighting(highlight),
      // Phones scroll a long line sideways inside the editor instead of
      // wrapping it mid-identifier (a gutter leaves ~250px for code).
      ...(mobile
        ? []
        : [EditorView.lineWrapping, hangingIndent(support.indent)]),
      EditorView.contentAttributes.of({
        "aria-label": label,
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
        ...(invalid ? { "aria-invalid": "true" } : {}),
        // An explicit tab stop: read-only content isn't focusable at all, and
        // axe doesn't count contenteditable as focusable, so the sideways
        // scrolling area on phones read as unreachable by keyboard
        // (scrollable-region-focusable).
        tabindex: "0",
      }),
      ...(hasCompletions
        ? [
            autocompletion({
              override: [
                (context) =>
                  editorHandlers.get(token)?.completions?.(context) ?? null,
              ],
            }),
          ]
        : []),
      keymap.of(
        hasSave
          ? [
              {
                key: "Mod-s",
                preventDefault: true,
                run: () => {
                  editorHandlers.get(token)?.onSave?.()
                  return true
                },
              },
            ]
          : []
      ),
    ],
    [support, label, describedBy, invalid, hasCompletions, hasSave, mobile, token]
  )
  return (
    <CodeMirror
      value={value}
      onChange={onChange}
      editable={!readOnly}
      readOnly={readOnly}
      theme="none"
      minHeight={minHeight}
      // Tab leaves, as from any field: indenting with it, the editor was a
      // place the keyboard couldn't get out of, and each try edited the code.
      indentWithTab={false}
      basicSetup={{
        foldGutter: false,
        highlightActiveLine: !readOnly,
        highlightActiveLineGutter: !readOnly,
        autocompletion: false,
        searchKeymap: true,
      }}
      onCreateEditor={onReady ? () => onReady() : undefined}
      extensions={extensions}
    />
  )
}
