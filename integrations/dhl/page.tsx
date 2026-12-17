export default function DhlExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About DHL Express
        </h2>
        <p>
          Connect MyDHL API for international air express rate quotes, automated
          waybills and commercial invoices, and cross-border customs tracking.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>DHL Express business account with MyDHL API credentials.</li>
          <li>API Key, API Secret, and DHL Express Shipper Account Number.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Enter your MyDHL API Key, Secret, and Account Number in Configuration.</li>
          <li>Verify test labels in Sandbox mode before enabling live shipments.</li>
        </ol>
      </section>
    </article>
  );
}
