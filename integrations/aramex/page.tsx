export default function AramexExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Aramex
        </h2>
        <p>
          Book cross-border and regional express shipments with Aramex across
          MENA, South Asia, Africa, and Europe with automated AWB generation.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Active Aramex Shipping API credentials.</li>
          <li>Account Number / Username, Password, Account Entity, and Pin.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Provide your Aramex account credentials and entity/pin in Configuration.</li>
          <li>Save and test AWB label creation in Sandbox mode.</li>
        </ol>
      </section>
    </article>
  );
}
