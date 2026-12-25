import type { Metadata } from "next"

import {
  DesignRef,
  DocPage,
  DocSection,
  Example,
  Keys,
  NextLink,
  Rules,
  StateList,
  UseWhen,
} from "@/components/docs/doc"
import { AlertsExample } from "@/components/examples/alerts"
import { ErrorOutputExample } from "@/components/examples/error-output"
import { FreshnessExample } from "@/components/examples/freshness"
import { NotificationsBellExample } from "@/components/examples/notifications-bell"
import { PageFreshness } from "@/components/examples/page-freshness"
import {
  EmptyExample,
  ErrorExample,
  LoadingExample,
  NoMatchesExample,
  StaleErrorExample,
} from "@/components/examples/states"
import { StatusChipExample } from "@/components/examples/status-chip"
import { ToastsExample } from "@/components/examples/toasts"
import { UndoToastExample } from "@/components/examples/undo-toast"

export const metadata: Metadata = { title: "Feedback" }

export default function FeedbackPage() {
  return (
    <DocPage
      title="Feedback"
      lead="How the panel answers: toasts for action results, alerts for persistent conditions, Freshness for data age, empty/error states for screens, and shell-level status widgets in the top bar."
    >
      <DocSection id="when" title="When to use">
        <UseWhen
          use={[
            <>
              The result of something the operator just did: a toast (with{" "}
              <code>toastUndo</code> after a delete).
            </>,
            <>
              A condition that holds while it is true (stale data, an upstream
              degradation): <code>Alert</code>.
            </>,
            <>
              Every polled or refreshable screen: <code>Freshness</code> in the
              header.
            </>,
            <>
              Shell-wide state with details (sync, health):{" "}
              <code>StatusChip</code>; recent events:{" "}
              <code>NotificationsBell</code>.
            </>,
            <>
              Empty, failed, or raw error states: <code>EmptyState</code>,{" "}
              <code>NoMatches</code>, <code>ErrorState</code>, and{" "}
              <code>ErrorBlock</code>.
            </>,
          ]}
          avoid={[
            {
              when: "A form field the server refused with 422.",
              instead: "the field’s own FieldError",
              href: "/patterns/create-edit",
            },
            {
              when: "Confirming a destructive or irreversible action.",
              instead: "ConfirmDialog",
              href: "/components/overlays#dialogs",
            },
            {
              when: "A record’s current status in a table or header.",
              instead: "StatusBadge",
              href: "/components/badges#status-badge",
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="toasts"
        title="Toasts"
        description={
          <>
            Base UI’s toast manager, mounted once in the root layout; call{" "}
            <code>toast.add({"{ title, description, type }"})</code> from
            anywhere. The title is the verb in the past tense, then the name or
            the count; details go in the description, no links. Toasts lift
            automatically above a pinned FormBar or BulkBar.
          </>
        }
      >
        <Example file="components/examples/toasts.tsx">
          <ToastsExample />
        </Example>
      </DocSection>

      <DocSection
        id="undo-toast"
        title="toastUndo"
        description="After a delete, an Undo button in the toast for six seconds. Its onUndo restores exactly what that action removed, never “the last change”: the toast outlives later edits."
      >
        <Example file="components/examples/undo-toast.tsx">
          <UndoToastExample />
        </Example>
      </DocSection>

      <DocSection
        id="alerts"
        title="Alert, Spinner, Progress, Skeleton"
        description="Alerts are for conditions that persist on a page; destructive uses the danger tone like ErrorState. One-off results go in a toast."
      >
        <Example file="components/examples/alerts.tsx">
          <AlertsExample />
        </Example>
      </DocSection>

      <DocSection
        id="freshness"
        title="Freshness and PageFreshness"
        description={
          <>
            “updated 12s ago” and a refresh button. It ticks on its own and
            turns to the warning tone after <code>staleAfter</code> (60 s), so a
            frozen screen cannot pass for a live one. Pair it with{" "}
            <code>usePoll</code> on client views, or copy the{" "}
            <code>PageFreshness</code> reference pattern (
            <code>components/examples/page-freshness.tsx</code>) with{" "}
            <code>router.refresh()</code> on Server Component pages.
          </>
        }
      >
        <Example file="components/examples/freshness.tsx">
          <FreshnessExample />
        </Example>
        <Example file="components/examples/page-freshness.tsx">
          <PageFreshness />
        </Example>
      </DocSection>

      <DocSection
        id="status-chip"
        title="StatusChip"
        description="A header chip: a dot in the state’s tone, one word, an optional detail from sm, and a popover with details and actions. Outline with a chevron, because it opens something."
      >
        <Example file="components/examples/status-chip.tsx">
          <StatusChipExample />
        </Example>
      </DocSection>

      <DocSection
        id="notifications-bell"
        title="NotificationsBell"
        description="Props-driven: the caller owns fetching and read state. Unread items are marked; each can carry a detail line (body) and an href so clicking the row opens where the change is. A backend that can only mark read passes markUnread={false}."
      >
        <Example file="components/examples/notifications-bell.tsx">
          <NotificationsBellExample />
        </Example>
        <NextLink
          href="/demo"
          label="See the live bell in the Workspace demo header"
        />
      </DocSection>

      <DocSection
        id="screen-states"
        title="Empty, error, and loading states"
        description="Dedicated components for screens with nothing yet, filtered tables with zero matches, failed requests, inline pane loads, and copyable raw error output."
      >
        <Example file="components/examples/states.tsx">
          <div className="grid gap-6">
            <EmptyExample />
            <NoMatchesExample />
            <ErrorExample />
            <StaleErrorExample />
            <LoadingExample />
          </div>
        </Example>
        <Example file="components/examples/error-output.tsx">
          <ErrorOutputExample />
        </Example>
        <NextLink href="/patterns/states" label="Full states pattern" />
      </DocSection>

      <DocSection id="states" title="States">
        <StateList
          items={[
            {
              state: "Loading",
              what: (
                <>
                  Freshness says “loading...” until the first answer; its icon
                  spins during a refresh while the data stays on screen.
                </>
              ),
            },
            {
              state: "Stale",
              what: (
                <>
                  Freshness shifts to the warning tone past{" "}
                  <code>staleAfter</code>. Keep the old figures; never blank
                  them.
                </>
              ),
            },
            {
              state: "Update failed",
              what: (
                <>
                  Freshness reports “update failed” with the age of the last
                  successful response, and <code>ErrorState stale</code>{" "}
                  says why at the page’s foot.
                </>
              ),
            },
            {
              state: "Unread notifications",
              what: (
                <>
                  NotificationsBell shows an unread dot on the trigger (with the
                  count in its accessible label and the popover header) and
                  highlights unread entries until marked read.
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
              "Tab",
              "Reaches a toast’s action (Undo) and close buttons, the Freshness refresh, and the chip and bell triggers.",
            ],
            ["F6", "Jumps directly to the active toast viewport."],
            ["Esc", "Closes the StatusChip and NotificationsBell popovers."],
          ]}
        />
      </DocSection>

      <DocSection id="rules" title="Rules">
        <Rules
          items={[
            {
              rule: "Errors don’t apologise and aren’t vague.",
              why: "“502 from upstream: request timed out”, not “Something went wrong”.",
            },
            {
              rule: "Toast titles start with the verb, in the past tense.",
              why: "“Paused catalog-sync”, “Deleted 3 items”, “Saved settings”. Details go in the description.",
            },
            {
              rule: "Never blank good data on a failed refresh.",
              why: "Give ErrorState stale beside the previous rows and mark Freshness stale so the operator can still work.",
            },
            {
              rule: "401 redirects in proxy mode; otherwise it is a normal error.",
              why: "In proxy / SSO mode, AshyProvider redirects browser 401 responses to loginUrl. In public or headers mode, a backend 401 is surfaced directly and usually means BACKEND_TOKEN needs attention.",
            },
          ]}
        />
        <DesignRef section="§7 Required Screen States & Motion · §8 Copy Restraint & Operator Density" />
      </DocSection>
    </DocPage>
  )
}
