export default function ShippoExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Shippo (Multi-Carrier)
        </h2>
        <p>
          Access USPS, UPS, FedEx, DHL, Royal Mail, Canada Post, Australia Post,
          and 50+ global carriers through one Shippo API token with live rate
          comparison and unified tracking webhooks.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Shippo account with connected carrier accounts.</li>
          <li>Live or Test Shippo API Token (<code>shippo_live_...</code>).</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Paste your Shippo API Token in Configuration.</li>
          <li>Add the Webhook Endpoint URL below inside Shippo API -&gt; Webhooks.</li>
        </ol>
      </section>
    </article>
  );
}
