export default function SteadfastExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Steadfast Courier
        </h2>
        <p>
          Push confirmed orders to Steadfast in one click, receive tracking and
          consignment IDs automatically, sync COD status updates, and check
          customer delivery risk scores before dispatch.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Approved Steadfast merchant account (Packzy panel).</li>
          <li>API Key and Secret Key generated from your Steadfast API settings.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Open Configuration and paste your Steadfast API Key and Secret Key.</li>
          <li>Save the settings and verify parcel callback updates via the Webhook URL below.</li>
        </ol>
      </section>
    </article>
  );
}
