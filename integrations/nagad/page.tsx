export default function NagadExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Nagad Merchant
        </h2>
        <p>
          Collect mobile wallet payments via Nagad Online Payment Gateway across
          POS bills, invoices, and online storefronts.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Registered Nagad Merchant account with PGW API access.</li>
          <li>Merchant ID, Merchant Private Key, and Nagad Public Key.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Enter your Merchant ID, Private Key, and PG Public Key in Configuration.</li>
          <li>Use Sandbox mode first before switching to production credentials.</li>
        </ol>
      </section>
    </article>
  );
}
