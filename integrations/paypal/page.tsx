export default function PaypalExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About PayPal Checkout
        </h2>
        <p>
          Let international buyers pay quickly using PayPal balances, linked
          cards, and Pay Later options with instant order capture.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>PayPal Business account and REST API app in PayPal Developer Portal.</li>
          <li>Client ID, Client Secret, and optional Webhook ID.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Paste your PayPal Client ID and Secret in Configuration.</li>
          <li>Register the Webhook URL below in your PayPal REST app settings.</li>
        </ol>
      </section>
    </article>
  );
}
