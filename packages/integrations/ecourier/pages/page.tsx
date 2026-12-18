export default function EcourierExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About eCourier
        </h2>
        <p>
          Dispatch nationwide parcels with hub-level tracking, wallet-on-delivery
          support, and automated shipment status callbacks.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Registered eCourier merchant account with API credentials.</li>
          <li>API Key, API Secret, and Merchant User ID.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Open Configuration and enter your eCourier API Key, Secret, and User ID.</li>
          <li>Toggle Sandbox for staging tests or save directly for live parcels.</li>
        </ol>
      </section>
    </article>
  );
}
