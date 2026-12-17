export default function EmailExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Business Email (SMTP / IMAP)
        </h2>
        <p>
          Connect your support or sales inbox to receive and reply to customer
          email threads directly from your branch workspace with order context.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Business email address (e.g. <code>support@yourcompany.com</code>).</li>
          <li>SMTP/IMAP app password or mailbox authentication secret.</li>
          <li>SPF and DKIM configured for reliable inbox delivery.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Enter your support email address and app password in Configuration.</li>
          <li>Assign the department branch and enable AI draft replies if desired.</li>
        </ol>
      </section>
    </article>
  );
}
