export default function RedxExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About RedX Logistics
        </h2>
        <p>
          Automate parcel creation, pickup scheduling, and live tracking
          synchronization using RedX&apos;s REST API and status webhooks.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Active RedX merchant account with Open API enabled.</li>
          <li>API Access Token and Pickup Store ID.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Paste your RedX Access Token and Pickup Store ID in Configuration.</li>
          <li>Configure RedX status callbacks using the Webhook Endpoint below.</li>
        </ol>
      </section>
    </article>
  );
}
