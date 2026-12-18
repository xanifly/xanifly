export default function EasypostExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About EasyPost (Multi-Carrier)
        </h2>
        <p>
          Connect 100+ global shipping carriers for address verification, best
          rate shopping, instant PDF/ZPL label generation, and real-time
          tracking trackers.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>EasyPost account with Production or Test API Key.</li>
          <li>Carrier accounts enabled inside your EasyPost Dashboard.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Enter your EasyPost API Key and optional Webhook Secret in Configuration.</li>
          <li>Register the Webhook URL below in EasyPost Webhooks for tracker updates.</li>
        </ol>
      </section>
    </article>
  );
}
