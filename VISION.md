# Vision

Where Ashy is going, read back from its own history: 92 commits, the changelog, the retired
planning notes (`TODO.md`, `ISSUES.md`, `COMPARE.md`, `RESEARCH.md`, still in git before `0a7d0a2`)
and the restyle merged on 2026-12-22. **It decides what the rulebooks leave open.** The rulebooks
(`docs/DESIGN_GUIDELINES.md`, `docs/COLOR.md`) say how things are; this says which way to lean.

Lines marked *(picked)* are choices the owner made and that were written down at the time. The
rest is inferred from what was changed, kept or undone, and is weaker: when the owner says
otherwise, this file is what changes.

## In one paragraph

Ashy is a tool for people who look at it all day. It is dense, calm and neutral; it stays still;
colour appears when something is wrong; and one thing looks and works one way everywhere. It
should feel finished to the pixel without ever drawing attention to itself. It is built so that an
agent who has never seen it still produces a good screen.

## What it is moving toward

Each of these moved the same way several times. The arrow is the direction; keep going.

1. **Louder → calmer.** Dark was reworked because it was tiring after a while *(picked)*. Accents
   were toned down, chart colour became grey, the healthy pill became quiet, tabs lost their
   raised pill, unread items lost their tint, selected rows lost their fill. The last restyle
   dimmed secondary text and hairlines again. When two options are equal, the quieter one wins.
2. **Decoration → meaning.** Colour is for states. Charts are neutral or a status, never the
   accent. An outline says "this can be clicked". An icon, a badge or a line that says nothing goes.
3. **Many options → few good ones.** 16 themes became 12, then generated scales; three modes became
   two; intensity and seven contrast steps became three levels; two table cores became one; `Any / All`,
   `StatusDot`, `VirtualTable`, side sheets and the select-all box were removed. Removing is progress.
4. **Hand-picked → generated and checked.** Colours come from numbers and rules, not from a picker.
   A value used twice becomes a token; a rule that can be checked becomes a check.
5. **Special cases → one rule.** One surface inset, one card gap, one divider, one easing, one date
   format, one behaviour per control. An exception needs a reason a user would notice.
6. **Moving → still.** Nothing jumps: not at load, not at hydration, not in Select Mode, not when a
   value is set, not when a page changes. More work went into this than into any feature.
7. **Boxes → space.** Page and cards part by lightness, and lines inside a card are quieter than the
   card's edge. Flat, no shadows on what does not float, no second frame inside a frame.
8. **Explaining → trusting.** Subtitles, helper lines, "e.g." placeholders, hint bars and repeated
   facts were cut in nearly every round. The operator knows the job.
9. **Fixing screens → fixing the owner.** A bug is fixed once, in the file whose job it is, and guarded.

## What good looks like

- **Calm at hour eight.** No glare and no pure black. Soft steps between page, card and popup. Text you
  read is clearly stronger than text that labels it.
- **Dense, not cramped.** 32px controls, 44px rows, 14px text, 24 / 16 / 12 spacing. A sparse wide card is
  as wrong as a crowded one. No holes under short cards, no lone card on a row.
- **Lined up.** Text edges, baselines and optical centres agree to the pixel, between a card and the table
  under it as well as inside a row. Numbers are tabular.
- **One family.** The older, quieter screens are the reference; new widgets join them, not the other way
  round *(picked)*.
- **Same thing, same look.** A status, a tag, a menu, a date looks and acts the same on every screen.
- **Quick and quiet motion.** 100 to 250ms, ease-out, from where it came. No bounce, no press
  movement *(tried and removed)*, no strobing skeletons. Reduced motion is a real mode.
- **Whole on a phone.** 40px targets, 16px inputs, lists instead of squeezed tables. Desktop is where the
  work happens and comes first when the two conflict.
- **Honest states.** Loading, empty, stale, failed and forbidden are designed, and say what happened.
- **Neutral by default.** Graphite and Ash. A theme is a tint over the same design, and every rule holds for
  every hue.

## Settled: do not reopen

Undoing one of these needs the owner, not an argument.

- Two modes; Light keeps its dark sidebar. Three contrast levels, `balanced` first.
- Hovering a row lights it. A selected row has no fill: the checkbox says it.
- Tables are paged, never scrolled inside or virtualized, and fit 1440px without sideways scroll.
- Filters are pills above their table. No tabs, toggles or segmented switches among them. Reset sits at the
  end of the first row, as an icon with a word *(picked)*, and keeps the sort *(picked)*.
- Actions on many rows live in one floating bar; the selection survives the action *(picked)*.
- Previews and quick edits are centred dialogs. No side sheets on desktop.
- Detail pages are read-only, with an Edit page beside them in the same order.
- A row has a menu or opens a page, not both, and never a button column.
- Buttons do not move or shrink when pressed. The hand cursor is for buttons, chips and rows that open.
- Tabs never sit in the page header. The top bar stays 50px and as narrow at its sides as it is *(picked)*.
- Status always has an icon or a word, never colour alone.
- Kickers (small capitals over a figure) are the one use of capitals.
- Three dots, not the ellipsis character. Sentence case. No full stop after an error or a label.
- Rule rows stay one line on a phone *(picked)*.
- Mono is for identifiers, never for dates or prose.

## Deciding an open question

Go down the list and stop at the first that separates the options.

1. **Safe and readable.** Contrast, focus, target size, keyboard, no lost work. Never traded away.
2. **Settled above, or a written rule.** Then it is not open.
3. **Nothing moves.** The option with less shift, less resizing, less re-ordering.
4. **One way.** The option that matches what the rest of the kit already does, even if another is slightly
   nicer on its own. If the better one should win everywhere, that is one change to the owner, everywhere.
5. **Fewer things.** The option that removes a line, a colour, a word, a size, a prop or a special case.
6. **Quieter.** Less contrast between parts that are not the point, as long as 1 holds.
7. **Denser, if it still breathes.** More of the answer on the first screen.
8. **Smaller change.** Still tied: leave it as it is.

Leave it as it is, too, when the gain needs explaining. A difference nobody would point at is not polish.

**Ask the owner** only when the answer would undo something settled, change what Ashy is for, remove a feature,
break a public prop, or when two options are both clearly good and look different on every screen.

## What it is not

- Not a marketing look: no gradients, glass, glow, large radii, big empty hero areas or accent-coloured panels.
- Not a component zoo: a part that no real screen needs does not belong.
- Not tied to one product: demo data and docs stay neutral. What only one panel needs stays in that panel.
- Not configurable for its own sake: a new option has to beat a good default.

## Known tensions

Real pulls in the history, with the current lean:

- **Quiet against readable.** Text was dimmed, then brightened, then dimmed. The rules' contrast floors are
  the limit; stay above them, and never dim the thing the user came to read.
- **Restyle against older rules.** The restyle (12px card gaps, 11px kickers, 15px card titles, 21px pills)
  is newer and wins where an older sentence disagrees. Correct the sentence.
- **Dense against roomy.** Neighbouring cards went from 24 to 8 to 12px. 12 is the answer; do not tune it again.
- **Rules against exceptions.** The guides are long because every bug left a sentence. Prefer a check or a
  token over a new sentence, and delete the sentence a fix makes unnecessary.

## Not there yet

Open wishes found in the notes: a proper time and date-time picker (`FIX-034`), status columns sized from
their widest label instead of a class (`FIX-007`), an audit at 1920 to 3440px, and fewer tests that assert
class names (`FIX-011`).
