export default function BkashExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About bKash Merchant
        </h2>
        <p>
          Accept instant tokenized bKash mobile wallet payments directly on
          invoices, payment links, and online checkout flows.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Approved bKash PGW / Tokenized Checkout merchant account.</li>
          <li>Merchant App Key, App Secret, Username, and Password.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Open Configuration and enter your bKash App Key &amp; App Secret.</li>
          <li>Add your merchant wallet number and toggle Sandbox for staging tests.</li>
          <li>Register the Callback URL below with your bKash merchant integration.</li>
        </ol>
      </section>
    </article>
  );
}
