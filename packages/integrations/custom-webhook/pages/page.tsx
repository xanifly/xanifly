export default function CustomWebhookExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Custom Channel Webhook
        </h2>
        <p>
          Integrate proprietary mobile apps, external marketplaces, or custom
          messaging tools using signed JSON webhooks.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Public HTTPS endpoint able to receive JSON webhook payloads.</li>
          <li>Shared signing secret for verifying outbound/inbound requests.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Provide your target endpoint URL and signing secret in Configuration.</li>
          <li>Send incoming channel events to the callback endpoint URL below.</li>
        </ol>
      </section>
    </article>
  );
}
