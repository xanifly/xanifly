export function InvoicesDocs() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Invoices
        </h2>
        <p>
          Create professional tax invoices, estimates, and shareable payment
          links with automated due reminders.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Key Capabilities</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Generate GST/VAT-ready invoices directly from orders or standalone
            billing.
          </li>
          <li>
            Convert approved quotes into invoices and record partial or full
            payments.
          </li>
          <li>
            Collect online payments using connected payment gateway integrations.
          </li>
        </ul>
      </section>
    </article>
  );
}
