export default function SmsGatewayExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Bulk SMS Gateway
        </h2>
        <p>
          Deliver automated SMS notifications for OTP verification, order
          confirmations, invoice reminders, and courier dispatch updates using
          your regional or global SMS provider.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Bulk SMS provider account with API Key / Token.</li>
          <li>Approved Sender ID / Masking name for transactional messaging.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Open Configuration and enter your Sender ID and API key/secret.</li>
          <li>Assign the default branch for automated transactional alerts.</li>
        </ol>
      </section>
    </article>
  );
}
