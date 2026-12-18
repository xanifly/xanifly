export default function CodExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Cash on Delivery (COD)
        </h2>
        <p>
          Enable pay-on-delivery orders with custom checkout policy labels,
          optional maximum order thresholds, and courier COD settlement tracking.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Supported Features</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Custom payment method label shown at checkout and on invoices.</li>
          <li>Optional order value cap to reduce high-value return risk.</li>
          <li>Automatic reconciliation with connected courier COD reports.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Open Configuration and enter a display label (e.g. Cash on Delivery).</li>
          <li>Optionally specify a maximum order limit before saving.</li>
        </ol>
      </section>
    </article>
  );
}
