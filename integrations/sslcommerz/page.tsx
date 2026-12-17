export default function SslCommerzExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About SSLCommerz
        </h2>
        <p>
          Process Visa, Mastercard, mobile wallets, and internet banking
          transactions securely with automated IPN payment verification.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Active SSLCommerz merchant account.</li>
          <li>Store ID and Store Password (or Sandbox Store credentials).</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Enter your SSLCommerz Store ID and Store Password in Configuration.</li>
          <li>Set the IPN / Webhook URL below in your SSLCommerz merchant panel.</li>
        </ol>
      </section>
    </article>
  );
}
