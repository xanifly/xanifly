export default function WhatsAppExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About WhatsApp Business API
        </h2>
        <p>
          Integrate Meta&apos;s official WhatsApp Cloud API to manage customer
          chats, Business Voice Calling, order confirmations, invoices, and
          automated AI replies from a single connection.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Verified Meta Business Manager account.</li>
          <li>Dedicated phone number not linked to the standard WhatsApp app.</li>
          <li>WhatsApp Phone Number ID and permanent Cloud API access token.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>
            Click <strong>Get started</strong> or go to Configuration to select
            the target branch.
          </li>
          <li>Enter your WhatsApp Phone Number ID and permanent API token.</li>
          <li>Configure the webhook URL below inside Meta App Dashboard.</li>
        </ol>
      </section>
    </article>
  );
}
