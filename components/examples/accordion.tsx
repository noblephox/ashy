import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"

export function AccordionExample() {
  return (
    <Accordion defaultValue={["retries"]} className="max-w-lg">
      <AccordionItem value="retries">
        <AccordionTrigger>Retry policy</AccordionTrigger>
        <AccordionContent>
          Failed batches retry up to 3 times with exponential backoff starting
          at 30 seconds before marking the item degraded.
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="webhooks">
        <AccordionTrigger>Webhook signatures</AccordionTrigger>
        <AccordionContent>
          Outbound payloads include an HMAC-SHA256 digest header verified
          against the active workspace secret.
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="retention">
        <AccordionTrigger>Audit log retention</AccordionTrigger>
        <AccordionContent>
          Operator mutations and status transitions stay queryable for the
          configured retention window before archival.
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}
