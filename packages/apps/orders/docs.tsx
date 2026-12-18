export function OrdersDocs() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Orders
        </h2>
        <p>
          Track and fulfill customer orders from creation to delivery, including
          courier booking, order statuses, and returns.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Key Capabilities</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Capture orders from storefront, social channels, or manual entry in
            one queue.
          </li>
          <li>
            Dispatch parcels with connected shipping and courier integrations.
          </li>
          <li>
            Handle partial fulfillments, cancellations, and customer returns
            cleanly.
          </li>
        </ul>
      </section>
    </article>
  );
}
