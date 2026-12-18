export default function PaperflyExtensionReadmePage() {
  return (
    <article className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          About Paperfly
        </h2>
        <p>
          Book doorstep cash-on-delivery shipments through Paperfly and receive
          automated delivery and return status updates on your orders.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Prerequisites</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>Approved Paperfly merchant account with API integration access.</li>
          <li>Merchant Username and API Password / Key.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-medium text-foreground">Setup Steps</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Enter your Paperfly Username and API Password in Configuration.</li>
          <li>Set the callback URL below in your Paperfly merchant configuration.</li>
        </ol>
      </section>
    </article>
  );
}
