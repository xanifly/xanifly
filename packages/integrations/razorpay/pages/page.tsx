export default function RazorpayExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Razorpay
        </h2>
        <p>
          Accept UPI, domestic and international cards, wallets, and
          netbanking with Razorpay Payment Links and Checkout.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Active Razorpay merchant account.</li>
          <li>Key ID, Key Secret, and Webhook Secret.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Copy Key ID &amp; Secret from Razorpay Settings -&gt; API Keys into Configuration.</li>
          <li>Add the Webhook URL below in Razorpay Webhooks for <code>payment.captured</code>.</li>
        </ol>
      </section>
    </article>
  );
}
