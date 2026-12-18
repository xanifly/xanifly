export default function PathaoExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Pathao Courier
        </h2>
        <p>
          Book express and nationwide shipments with Pathao Courier, map
          branches to Pathao Store IDs, and track delivery milestones
          automatically.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Approved Pathao Merchant account with API access enabled.</li>
          <li>Client ID, Client Secret, and your default Pathao Store ID.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Enter your Client ID, Client Secret, and Store ID in Configuration.</li>
          <li>Set the Pathao Webhook URL below so parcel status updates sync in real time.</li>
        </ol>
      </section>
    </article>
  );
}
