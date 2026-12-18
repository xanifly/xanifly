export default function PaddleExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Paddle
        </h2>
        <p>
          Use Paddle as a global Merchant of Record to sell digital products,
          subscriptions, and services worldwide with automated VAT and sales tax
          compliance.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Verified Paddle Billing vendor account.</li>
          <li>Client-side Token / Vendor ID, API Key, and Notification Secret.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Enter your Paddle credentials in the Configuration tab.</li>
          <li>Configure Paddle notification webhooks with the URL below.</li>
        </ol>
      </section>
    </article>
  );
}
