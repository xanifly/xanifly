export default function TikTokExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About TikTok Business Messaging
        </h2>
        <p>
          Respond to TikTok shoppers asking about product sizes, stock, or
          pricing and centralize social commerce inquiries alongside orders.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Approved TikTok Business Account in an eligible region.</li>
          <li>TikTok Business handle and Messaging API credential.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Open Configuration and paste your TikTok Business API credentials.</li>
          <li>Register the Webhook URL below in your TikTok Developer Portal.</li>
        </ol>
      </section>
    </article>
  );
}
