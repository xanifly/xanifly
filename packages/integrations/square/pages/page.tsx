export default function SquareExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Square
        </h2>
        <p>
          Process in-person POS card payments and online orders seamlessly across
          supported regions with unified Square Location syncing.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Square Developer account and business Location ID.</li>
          <li>Application ID and OAuth / Access Token.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Provide your Square Application ID, Access Token, and Location ID in Configuration.</li>
          <li>Configure Square Webhooks to point to the endpoint URL below.</li>
        </ol>
      </section>
    </article>
  );
}
