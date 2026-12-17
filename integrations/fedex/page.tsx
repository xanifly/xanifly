export default function FedexExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About FedEx
        </h2>
        <p>
          Integrate FedEx REST APIs for international priority shipping quotes,
          label generation, pickup requests, and end-to-end shipment tracking.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>FedEx Developer Portal project with Ship &amp; Track APIs enabled.</li>
          <li>Client ID, Client Secret, and FedEx Shipping Account Number.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Paste your FedEx Client ID, Secret, and Account Number in Configuration.</li>
          <li>Use FedEx Sandbox credentials first before switching to production.</li>
        </ol>
      </section>
    </article>
  );
}
