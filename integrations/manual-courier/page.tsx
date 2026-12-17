export default function ManualCourierExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Manual / Custom Courier
        </h2>
        <p>
          Record consignment or tracking numbers manually for regional freight
          services, transport agencies, or your organization&apos;s own delivery
          riders without requiring an external API.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Supported Features</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Custom carrier name shown on customer orders and packing slips.</li>
          <li>Optional tracking URL template to generate clickable tracking links.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Open Configuration and enter your carrier or fleet display name.</li>
          <li>Optionally provide a tracking URL pattern and save.</li>
        </ol>
      </section>
    </article>
  );
}
