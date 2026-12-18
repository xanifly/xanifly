export default function StripeExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Stripe
        </h2>
        <p>
          Accept global credit and debit cards, Apple Pay, Google Pay, and
          multi-currency invoice payments powered by Stripe Checkout &amp;
          Webhooks.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Active Stripe account (live or test mode).</li>
          <li>Publishable Key (<code>pk_...</code>) and Secret Key (<code>sk_...</code>).</li>
          <li>Webhook Signing Secret (<code>whsec_...</code>) for verified callbacks.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Enter your Stripe Publishable Key, Secret Key, and Signing Secret in Configuration.</li>
          <li>Add the Webhook Endpoint URL below in your Stripe Developers dashboard.</li>
          <li>Subscribe to <code>checkout.session.completed</code> and <code>payment_intent.succeeded</code>.</li>
        </ol>
      </section>
    </article>
  );
}
