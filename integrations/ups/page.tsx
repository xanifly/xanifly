export default function UpsExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About UPS
        </h2>
        <p>
          Connect UPS OAuth 2.0 shipping APIs to calculate rates, generate parcel
          labels, and track worldwide B2B and e-commerce deliveries.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>UPS Developer Portal app with Rating, Shipping, and Tracking scopes.</li>
          <li>Client ID, Client Secret, and 6-character Shipper Account Number.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Open Configuration and enter your UPS Client ID, Secret, and Shipper Number.</li>
          <li>Register the Webhook URL below for automated tracking events.</li>
        </ol>
      </section>
    </article>
  );
}
